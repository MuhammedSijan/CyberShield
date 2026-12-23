import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();

function readEnvFlag(name) {
  if (process.env[name]) return process.env[name].trim();
  for (const file of ['.env.local', '.env']) {
    const p = path.join(ROOT, file);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq > 0 && trimmed.slice(0, eq).trim() === name) {
        return trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      }
    }
  }
  return '';
}

function isPortListening(host, port, timeoutMs = 500) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, timeoutMs);
    socket.once('connect', () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

function findFirebaseCli() {
  const isWin = process.platform === 'win32';
  const binName = isWin ? 'firebase.cmd' : 'firebase';

  // Check PATH directories
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    const candidate = path.join(dir, binName);
    if (fs.existsSync(candidate)) return candidate;
  }

  // Check npm _npx cache on Windows/macOS/Linux so offline dev still starts emulators cleanly
  const npxRoots = isWin
    ? [path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx')]
    : [path.join(os.homedir(), '.npm', '_npx')];

  for (const npxRoot of npxRoots) {
    if (!npxRoot || !fs.existsSync(npxRoot)) continue;
    for (const entry of fs.readdirSync(npxRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const candidate = path.join(npxRoot, entry.name, 'node_modules', '.bin', binName);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function waitForPort(host, port, maxWaitMs = 35_000) {
  const startedAt = Date.now();
  return new Promise((resolve) => {
    const check = async () => {
      if (await isPortListening(host, port)) {
        resolve(true);
        return;
      }
      if (Date.now() - startedAt >= maxWaitMs) {
        resolve(false);
        return;
      }
      setTimeout(check, 500);
    };
    void check();
  });
}

async function main() {
  const viteArgs = process.argv.slice(2);
  const useEmulator = readEnvFlag('VITE_USE_FIREBASE_EMULATOR') === 'true';
  let emulatorProc = null;

  if (useEmulator) {
    const functionsUp = await isPortListening('127.0.0.1', 5001);
    if (functionsUp) {
      console.log('[cybershield] Firebase Functions Emulator already listening on 127.0.0.1:5001');
    } else {
      const firebaseBin = findFirebaseCli();
      if (firebaseBin) {
        const projectId = readEnvFlag('VITE_FIREBASE_PROJECT_ID') || 'cybershield-io';
        console.log('[cybershield] Starting Firebase Functions Emulator on 127.0.0.1:5001...');
        const existingNodeOpts = process.env.NODE_OPTIONS ? `${process.env.NODE_OPTIONS} ` : '';
        emulatorProc = spawn(
          firebaseBin,
          ['emulators:start', '--only', 'functions', '--project', projectId],
          {
            cwd: ROOT,
            stdio: 'inherit',
            shell: process.platform === 'win32',
            env: {
              ...process.env,
              NODE_OPTIONS: `${existingNodeOpts}--dns-result-order=ipv4first`,
            },
          }
        );
        emulatorProc.on('error', (err) => {
          console.warn('[cybershield] Could not start Functions Emulator:', err.message);
        });
        console.log('[cybershield] Waiting for Functions Emulator on 127.0.0.1:5001 before starting Vite...');
        const ready = await waitForPort('127.0.0.1', 5001, 35_000);
        if (ready) {
          console.log('[cybershield] Functions Emulator ready on 127.0.0.1:5001.');
        } else {
          console.warn('[cybershield] Functions Emulator still starting; launching Vite anyway.');
        }
      } else {
        console.warn(
          '[cybershield] Firebase CLI not found locally; run "npx firebase-tools emulators:start --only functions" in a separate terminal for live ShieldAI.'
        );
      }
    }
  }

  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const viteProc = spawn(process.execPath, [viteBin, ...viteArgs], {
    cwd: ROOT,
    stdio: 'inherit',
  });

  const shutdown = (signal) => {
    if (viteProc && !viteProc.killed) viteProc.kill(signal);
    if (emulatorProc && !emulatorProc.killed) emulatorProc.kill(signal);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  viteProc.on('exit', (code) => {
    if (emulatorProc && !emulatorProc.killed) emulatorProc.kill();
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error('[cybershield] Dev launcher error:', err);
  process.exit(1);
});
