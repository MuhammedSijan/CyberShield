import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CyberShieldLogo } from './CyberShieldLogo';

export const SPLASH_SESSION_KEY = 'cs_splash_completed_v1';
export const GOOGLE_REDIRECT_SESSION_KEY = 'cs_google_redirect_pending';
export const SPLASH_DURATION_MS = 2000;

export interface SplashEligibilityInput {
  pathname: string;
  hasSeenInSession: boolean;
  reducedMotion: boolean;
  googleRedirectPending: boolean;
}

/**
 * Determines whether the standalone initial CyberShield brand introduction
 * should play on entry. Never replays during internal routes, protected workspaces,
 * auth callbacks, or when reduced-motion is preferred.
 */
export function shouldDisplayInitialSplash(input: SplashEligibilityInput): boolean {
  if (input.pathname !== '/') return false;
  if (input.hasSeenInSession) return false;
  if (input.reducedMotion) return false;
  if (input.googleRedirectPending) return false;
  return true;
}

export function readReducedMotionPreference(): boolean {
  if (typeof window === 'undefined') return false;
  const localPref = window.localStorage?.getItem('cfg_motion') === 'true';
  const mediaPref =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return Boolean(localPref || mediaPref);
}

interface CyberShieldSplashProps {
  onBeginExit?: () => void;
  onComplete: () => void;
}

/**
 * Standalone full-viewport CyberShield brand introduction (approx. 2 seconds).
 * Deliberately excludes landing-page imagery (such as the lunar horizon),
 * navigation bars, headlines, forms, and loading percentages.
 */
export const CyberShieldSplash: React.FC<CyberShieldSplashProps> = ({
  onBeginExit,
  onComplete,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<'reveal' | 'hold' | 'exit'>('reveal');

  useEffect(() => {
    const reduced = Boolean(prefersReducedMotion) || readReducedMotionPreference();
    if (reduced) {
      if (typeof window !== 'undefined') {
        window.sessionStorage?.setItem(SPLASH_SESSION_KEY, 'true');
      }
      onBeginExit?.();
      onComplete();
      return;
    }

    const holdTimer = setTimeout(() => setPhase('hold'), 300);
    const exitTimer = setTimeout(() => {
      setPhase('exit');
      onBeginExit?.();
    }, 1400);
    const completeTimer = setTimeout(() => {
      if (typeof window !== 'undefined') {
        window.sessionStorage?.setItem(SPLASH_SESSION_KEY, 'true');
      }
      onComplete();
    }, SPLASH_DURATION_MS);

    // Safety backstop ensuring the splash screen can never remain stuck indefinitely
    const safetyTimer = setTimeout(() => {
      if (typeof window !== 'undefined') {
        window.sessionStorage?.setItem(SPLASH_SESSION_KEY, 'true');
      }
      onComplete();
    }, SPLASH_DURATION_MS + 400);

    return () => {
      clearTimeout(holdTimer);
      clearTimeout(exitTimer);
      clearTimeout(completeTimer);
      clearTimeout(safetyTimer);
    };
  }, [prefersReducedMotion, onBeginExit, onComplete]);

  return (
    <motion.div
      data-testid="cybershield-splash"
      role="status"
      aria-label="CyberShield initialization"
      initial={{ opacity: 1 }}
      animate={{ opacity: phase === 'exit' ? 0 : 1 }}
      transition={{ duration: 0.55, ease: 'easeInOut' }}
      className="fixed inset-0 z-[100] bg-[#101114] flex items-center justify-center overflow-hidden select-none"
    >
      {/* Hidden preload guarantee for the crisp local vector mark */}
      <img src="/favicon.svg" alt="" className="sr-only" aria-hidden="true" />

      {/* Restrained ambient monochrome/violet illumination strictly behind centered logo */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.78 }}
        animate={
          phase === 'exit'
            ? { opacity: 0, scale: 1.08 }
            : phase === 'hold'
              ? { opacity: 0.85, scale: 1.02 }
              : { opacity: 0.55, scale: 0.94 }
        }
        transition={{ duration: phase === 'exit' ? 0.55 : 0.9, ease: 'easeOut' }}
        className="absolute w-72 h-72 sm:w-80 sm:h-80 rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(168,160,200,0.16) 0%, rgba(242,242,243,0.06) 38%, rgba(16,17,20,0) 72%)',
        }}
      />

      {/* Centered Official CyberShield Logo Emblem + Wordmark */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={
          phase === 'exit'
            ? { opacity: 0, scale: 0.96 }
            : { opacity: 1, scale: 1 }
        }
        transition={{
          duration: phase === 'exit' ? 0.5 : 0.35,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="relative z-10 flex flex-col items-center justify-center gap-5"
      >
        <div className="relative flex items-center justify-center p-2">
          <CyberShieldLogo size="hero" className="scale-110 sm:scale-125" />
        </div>
        <span className="font-display text-lg sm:text-xl font-bold tracking-[0.26em] uppercase text-[#F2F2F3]">
          Cyber<span className="text-[#A8A0C8]">Shield</span>
        </span>
      </motion.div>
    </motion.div>
  );
};

export default CyberShieldSplash;
