import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Menu,
  X,
  Globe,
  MessageSquare,
  QrCode,
  FileSearch,
  KeyRound,
  Lock,
  Code2,
  Bot,
  LayoutDashboard,
  FileBarChart2,
  CheckCircle2,
  Cpu,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';
import { LandingAccountMenu } from '../components/common/LandingAccountMenu';
import {
  PlanetaryHorizonVisual,
  OrbitalReconVisual,
  CapabilitiesOrbitalCore,
  StarfieldLayer,
} from '../components/space/SpaceEnvironment';

const INTRO_SESSION_KEY = 'cs_space_intro_v3';

export const LandingPage: React.FC = () => {
  const { isAuthenticated, guestMode, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const appReducedMotion =
    typeof window !== 'undefined' && localStorage.getItem('cfg_motion') === 'true';
  const effectiveReducedMotion = Boolean(prefersReducedMotion || appReducedMotion);

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const seen = sessionStorage.getItem(INTRO_SESSION_KEY) === 'true';
    const userReduced = localStorage.getItem('cfg_motion') === 'true';
    return !seen && !userReduced;
  });
  const [introExiting, setIntroExiting] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!showIntro) return;
    if (effectiveReducedMotion) {
      sessionStorage.setItem(INTRO_SESSION_KEY, 'true');
      setShowIntro(false);
      return;
    }

    const fadeTimer = setTimeout(() => setIntroExiting(true), 1500);
    const doneTimer = setTimeout(() => {
      sessionStorage.setItem(INTRO_SESSION_KEY, 'true');
      setShowIntro(false);
    }, 2200);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [showIntro, effectiveReducedMotion]);

  const handleOpenSecurityHub = () => {
    setMobileMenuOpen(false);
    if (isAuthenticated) {
      navigate('/hub');
    } else {
      navigate('/auth', { state: { from: { pathname: '/hub' } } });
    }
  };

  const handleLaunchTool = (path: string) => {
    if (isAuthenticated) {
      navigate(path);
    } else {
      navigate('/auth', { state: { from: { pathname: path } } });
    }
  };

  const leftCapabilities = [
    {
      code: 'MOD // 01',
      name: 'URL Safety Analyzer',
      path: '/url-analyzer',
      tag: 'LOCAL + VIRUSTOTAL',
      desc: 'Inspects domain hierarchy, Punycode IDNs, raw IP hosts, embedded auth tokens, and open redirects without opening the URL.',
      icon: <Globe className="h-4 w-4 text-[#A8A0C8]" />,
    },
    {
      code: 'MOD // 02',
      name: 'Phishing & Scam Detector',
      path: '/phishing-detector',
      tag: 'HEURISTICS + AI',
      desc: 'Flags credential lures, coercive urgency, impersonation claims, and extracted phishing links across SMS, email, and chat.',
      icon: <MessageSquare className="h-4 w-4 text-[#8B9DB4]" />,
    },
    {
      code: 'MOD // 03',
      name: 'QR Code Safety Checker',
      path: '/qr-scanner',
      tag: 'OPTICAL DECODE',
      desc: 'Decodes QR images and camera streams locally via jsQR and audits embedded URL destinations prior to visiting.',
      icon: <QrCode className="h-4 w-4 text-[#A8A0C8]" />,
    },
    {
      code: 'MOD // 04',
      name: 'File Safety Analyzer',
      path: '/file-analyzer',
      tag: 'SHA-256 + MAGIC BYTES',
      desc: 'Hashes files locally via Web Crypto, inspects magic bytes and PDF tokens, and checks VirusTotal by SHA-256 hash only.',
      icon: <FileSearch className="h-4 w-4 text-[#78B69A]" />,
    },
    {
      code: 'MOD // 05',
      name: 'Password Health Checker',
      path: '/password-checker',
      tag: 'CLIENT MEMORY ONLY',
      desc: 'Evaluates bit entropy, sequence patterns, and wordlist similarity completely offline—raw passwords never leave your browser.',
      icon: <KeyRound className="h-4 w-4 text-[#D9B16F]" />,
    },
  ];

  const rightCapabilities = [
    {
      code: 'MOD // 06',
      name: 'Secure Password Generator',
      path: '/password-generator',
      tag: 'CSPRNG PRNG',
      desc: 'Generates high-entropy passkeys using crypto.getRandomValues() with character-pool controls and zero storage.',
      icon: <Lock className="h-4 w-4 text-[#78B69A]" />,
    },
    {
      code: 'MOD // 07',
      name: 'API Key & Secret Detector',
      path: '/secret-detector',
      tag: 'ZERO-LEAK LOCAL',
      desc: 'Locates exposed tokens, private keys, JWTs, and database URIs in source snippets with masked line references.',
      icon: <Code2 className="h-4 w-4 text-[#D97878]" />,
    },
    {
      code: 'MOD // 08',
      name: 'ShieldAI Assistant',
      path: '/shield-ai',
      tag: 'OPTIONAL EXPLANATION',
      desc: 'Context-aware AI assistant available across the workspace to translate findings without overriding deterministic risk scores.',
      icon: <Bot className="h-4 w-4 text-[#A8A0C8]" />,
    },
    {
      code: 'MOD // 09',
      name: 'Security Hub',
      path: '/hub',
      tag: 'OPERATIONS TELEMETRY',
      desc: 'Unified operations overview tracking real completed scans, risk distributions, high-risk signals, and quick launch controls.',
      icon: <LayoutDashboard className="h-4 w-4 text-[#8B9DB4]" />,
    },
    {
      code: 'MOD // 10',
      name: 'Security Reports & History',
      path: '/reports',
      tag: 'FORENSIC ARCHIVE',
      desc: 'Filterable Firestore-backed audit dossier displaying evidence, external lookup statuses, limitations, and printable PDF export.',
      icon: <FileBarChart2 className="h-4 w-4 text-[#A8A0C8]" />,
    },
  ];

  const workflowStages = [
    {
      step: '01',
      label: 'USER INPUT',
      title: 'Submit Artifact',
      desc: 'Provide a suspicious link, message, QR image, binary file, password, or code config.',
    },
    {
      step: '02',
      label: 'SECURITY ANALYSIS',
      title: 'Deterministic Inspection',
      desc: 'Local parsers extract structural indicators; VirusTotal proxies optionally query URLs and hashes.',
    },
    {
      step: '03',
      label: 'EVIDENCE COLLECTION',
      title: 'Traceable Signals',
      desc: 'Matched patterns, line locations, byte mismatches, and engine counts are logged explicitly.',
    },
    {
      step: '04',
      label: 'RISK ASSESSMENT',
      title: 'Weighted Engine',
      desc: 'Critical threats are preserved cleanly, and missing external data never turns into false safety.',
    },
    {
      step: '05',
      label: 'RESULTS & ACTIONS',
      title: 'Clear Remediation',
      desc: 'Review risk classification, explicit limitations, redacted reports, and concrete next steps.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#101114] text-[#F2F2F3] relative overflow-x-hidden">
      {/* OPENING SCREEN — REFERENCE IMAGE 1 PLANETARY INTRODUCTION */}
      <AnimatePresence>
        {showIntro && (
          <motion.div
            key="cybershield-space-intro"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
            className="fixed inset-0 z-50 bg-[#101114] flex flex-col items-center justify-center overflow-hidden"
          >
            <StarfieldLayer className="absolute inset-0 opacity-90" />

            {/* Curved Planetary Horizon along bottom viewport */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={introExiting ? { opacity: 0.2, y: 12, scale: 1.03 } : { opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-x-0 bottom-0 h-[48vh] min-h-[260px]"
            >
              <PlanetaryHorizonVisual className="w-full h-full" />
            </motion.div>

            {/* Central Emblem + Rotating Orbital Rings above Horizon */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 8 }}
              animate={introExiting ? { opacity: 0, scale: 0.96, y: -10 } : { opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              className="relative z-10 flex flex-col items-center text-center -mt-20 px-6"
            >
              <div className="relative flex items-center justify-center mb-5">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
                  className="absolute h-36 w-36 rounded-full border border-dashed border-[#A8A0C8]/35 pointer-events-none"
                />
                <CyberShieldLogo size="hero" />
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.26em] uppercase text-[#F2F2F3]">
                CYBER<span className="text-[#A8A0C8]">SHIELD</span>
              </h1>
              <p className="font-mono text-[11px] tracking-[0.24em] uppercase text-[#747982] mt-2.5">
                ORBITAL SECURITY OPERATIONS
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MINIMAL STICKY SPACE HEADER */}
      <header className="sticky top-0 z-30 border-b border-[#343840]/80 bg-[#101114]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#hero" className="flex items-center shrink-0">
            <CyberShieldLogo size="sm" showText />
          </a>

          <nav
            aria-label="Primary landing navigation"
            className="hidden md:flex items-center gap-7 text-xs sm:text-sm font-medium text-[#A3A6AD]"
          >
            <a href="#hero" className="hover:text-[#F2F2F3] transition-colors">
              Home
            </a>
            <a href="#about" className="hover:text-[#F2F2F3] transition-colors">
              About
            </a>
            <a href="#capabilities" className="hover:text-[#F2F2F3] transition-colors">
              Capabilities
            </a>
            <a href="#how-it-works" className="hover:text-[#F2F2F3] transition-colors">
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <LandingAccountMenu />

            <button
              type="button"
              onClick={handleOpenSecurityHub}
              className="h-9 px-4 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>Security Hub</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle mobile navigation"
              className="md:hidden p-2 rounded border border-[#343840] bg-[#17191D] text-[#F2F2F3] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden border-t border-[#343840] bg-[#17191D] px-4 py-4 space-y-1.5 overflow-hidden"
            >
              {[
                { label: 'Home', href: '#hero' },
                { label: 'About', href: '#about' },
                { label: 'Capabilities', href: '#capabilities' },
                { label: 'How It Works', href: '#how-it-works' },
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 rounded text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D]"
                >
                  {link.label}
                </a>
              ))}
              {isAuthenticated && !guestMode ? (
                <>
                  <Link
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2.5 rounded text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D]"
                  >
                    Profile
                  </Link>
                  <Link
                    to="/settings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2.5 rounded text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D]"
                  >
                    Settings
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      setMobileMenuOpen(false);
                      await logout();
                      showToast('Signed Out', 'Your session has ended securely.', 'info');
                    }}
                    className="w-full text-left block px-3 py-2.5 rounded text-sm font-semibold text-[#D97878] hover:bg-[#D97878]/10 cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : isAuthenticated && guestMode ? (
                <>
                  <Link
                    to="/auth"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2.5 rounded text-sm font-semibold text-[#A8A0C8] hover:bg-[#24272D]"
                  >
                    Sign In
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      setMobileMenuOpen(false);
                      await logout();
                    }}
                    className="w-full text-left block px-3 py-2.5 rounded text-sm font-semibold text-[#D97878] hover:bg-[#D97878]/10 cursor-pointer"
                  >
                    End Guest Session
                  </button>
                </>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 rounded text-sm font-semibold text-[#A8A0C8] hover:bg-[#24272D]"
                >
                  Sign In
                </Link>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* HERO SECTION — PLANETARY HORIZON + ORBITAL CENTERPIECE */}
        <section
          id="hero"
          className="relative min-h-[calc(100vh-4rem)] flex flex-col justify-between pt-14 sm:pt-20 pb-12 border-b border-[#343840] overflow-hidden"
        >
          <StarfieldLayer className="absolute inset-0 opacity-85" />

          {/* Planetary Horizon Curvature anchored across lower half */}
          <div className="absolute inset-x-0 bottom-0 h-[56%] min-h-[300px] pointer-events-none">
            <PlanetaryHorizonVisual className="w-full h-full" />
          </div>

          <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-7">
            {/* Orbital Emblem + Telemetry Tag */}
            <motion.div
              initial={effectiveReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="flex flex-col items-center gap-4"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded border border-[#343840] bg-[#17191D]/90 font-mono text-[11px] uppercase tracking-[0.2em] text-[#A3A6AD]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#A8A0C8]" />
                <span>SYS // CYBERSHIELD SECURITY PLATFORM</span>
              </div>

              <div className="relative flex items-center justify-center my-2">
                {!effectiveReducedMotion && (
                  <motion.div
                    animate={{ rotate: -360 }}
                    transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
                    className="absolute h-40 w-40 rounded-full border border-dashed border-[#343840] pointer-events-none"
                  />
                )}
                <CyberShieldLogo size="hero" />
              </div>
            </motion.div>

            {/* Primary Hero Headline & Description */}
            <motion.div
              initial={effectiveReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.08, ease: 'easeOut' }}
              className="space-y-5"
            >
              <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-[#F2F2F3] leading-[1.08]">
                See Beyond the Threat.
              </h1>

              <p className="text-base sm:text-lg text-[#A3A6AD] max-w-2xl mx-auto leading-relaxed">
                An integrated cybersecurity platform that helps identify suspicious digital activity through evidence-based security analysis, risk assessment and intelligent assistance.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
                <a
                  href="#capabilities"
                  className="h-11 px-6 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-sm font-semibold transition-colors inline-flex items-center gap-2"
                >
                  <span>Explore Cyber Shield</span>
                  <ArrowRight className="h-4 w-4" />
                </a>

                <button
                  type="button"
                  onClick={handleOpenSecurityHub}
                  className="h-11 px-6 rounded border border-[#343840] bg-[#1D2025]/95 hover:bg-[#24272D] hover:border-[#A8A0C8]/60 text-[#F2F2F3] text-sm font-semibold transition-colors cursor-pointer"
                >
                  Open Security Hub
                </button>
              </div>
            </motion.div>
          </div>

          {/* Orbital Telemetry Horizon Bar */}
          <div className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-16">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
              {[
                { label: 'ENGINE // 01', value: 'Deterministic Parsing & Local Rules' },
                { label: 'REPUTATION // 02', value: 'VirusTotal URL & Hash Telemetry' },
                { label: 'ASSIST // 03', value: 'Optional AI Explanation Layer' },
              ].map((m) => (
                <div
                  key={m.label}
                  className="px-4 py-3 rounded border border-[#343840]/90 bg-[#101114]/85 backdrop-blur-sm flex flex-col gap-0.5"
                >
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#747982]">
                    {m.label}
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-[#F2F2F3]">{m.value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION A: ABOUT CYBER SHIELD — INTEGRATED ATMOSPHERIC ORBITAL ENVIRONMENT */}
        <section id="about" className="relative overflow-hidden py-20 sm:py-28">
          {/* Desktop Integrated Full-Bleed Orbital Illustration (No Rectangular Container) */}
          <div
            className="hidden lg:block absolute inset-y-0 right-0 w-[68%] pointer-events-none select-none z-0"
            aria-hidden="true"
          >
            <OrbitalReconVisual reducedMotion={effectiveReducedMotion} />
          </div>

          {/* Left-side gradient scrim ensuring high contrast behind foreground copy */}
          <div
            className="hidden lg:block absolute inset-0 pointer-events-none z-0"
            aria-hidden="true"
            style={{
              background:
                'linear-gradient(90deg, #101114 0%, rgba(16,17,20,0.92) 34%, rgba(16,17,20,0.45) 55%, rgba(16,17,20,0) 78%)',
            }}
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={effectiveReducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45 }}
              className="lg:max-w-[510px] space-y-5 text-left"
            >
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#A8A0C8]">
                01 // ABOUT CYBERSHIELD
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2F2F3] tracking-tight leading-tight">
                Structured Security Analysis Over Blind Trust
              </h2>
              <p className="text-sm sm:text-base text-[#A3A6AD] leading-relaxed">
                Everyday users and developers routinely confront unfamiliar links, coercive emails, QR codes, attachments, passwords, and leaked API secrets. Cyber Shield brings inspection tools into one coherent operations environment where every verdict is backed by traceable evidence.
              </p>

              <div className="space-y-3 pt-2 border-t border-[#343840]/85">
                {[
                  {
                    code: 'A1',
                    title: 'Evidence-Traceable Signals',
                    text: 'Shows the exact hostname, phrase pattern, binary mismatch, or engine count behind every risk score.',
                  },
                  {
                    code: 'A2',
                    title: 'Strict Credential Isolation',
                    text: 'Passwords and API secrets stay inside local browser memory and are never transmitted to AI or saved raw.',
                  },
                  {
                    code: 'A3',
                    title: 'Honest Scope & Limitations',
                    text: 'Unavailable external checks or unknown files never fabricate clean or safe verdicts.',
                  },
                ].map((item) => (
                  <div key={item.code} className="flex items-start gap-3">
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#1D2025]/90 border border-[#343840] text-[#A8A0C8] shrink-0 mt-0.5">
                      {item.code}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-[#F2F2F3]">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-[#A3A6AD] leading-relaxed">{item.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Mobile/Tablet Atmospheric Illustration without Card Borders */}
            <div className="lg:hidden mt-10 h-56 sm:h-72 -mx-4 sm:-mx-6 pointer-events-none select-none overflow-hidden">
              <OrbitalReconVisual reducedMotion={effectiveReducedMotion} />
            </div>
          </div>
        </section>

        {/* SECTION B: SECURITY CAPABILITIES SCHEMATIC (REFERENCE IMAGE 3 HUD LAYOUT) */}
        <section id="capabilities" className="border-y border-[#343840] bg-[#17191D]/60 cs-tech-grid py-20 sm:py-28 overflow-x-clip">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-2.5 text-left">
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#A8A0C8]">
                02 // INTEGRATED CAPABILITIES MATRIX
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2F2F3] tracking-tight">
                Ten Connected Security Modules
              </h2>
              <p className="text-sm sm:text-base text-[#A3A6AD] leading-relaxed">
                Select any module to run deterministic inspection, gather evidence, and persist redacted audit dossiers.
              </p>
            </div>

            {/* Connected Schematic Layout: Left Stack -> Central Orbital Ring -> Right Stack */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
              {/* Left 5 Modules */}
              <div className="xl:col-span-4 space-y-3">
                {leftCapabilities.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleLaunchTool(item.path)}
                    className="group w-full cs-panel hover:cs-panel-elevated hover:border-[#A8A0C8]/55 rounded p-4 text-left transition-all cursor-pointer flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] tracking-[0.16em] text-[#747982] flex items-center gap-2">
                        {item.icon}
                        <span>{item.code}</span>
                      </span>
                      <span className="font-mono text-[10px] text-[#8B9DB4] border border-[#343840] px-2 py-0.5 rounded bg-[#17191D]">
                        {item.tag}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-[#F2F2F3] group-hover:text-[#A8A0C8] transition-colors">
                        {item.name}
                      </h3>
                      <ArrowRight className="h-3.5 w-3.5 text-[#747982] group-hover:text-[#F2F2F3] shrink-0" />
                    </div>
                    <p className="text-xs text-[#A3A6AD] leading-relaxed">{item.desc}</p>
                  </button>
                ))}
              </div>

              {/* Center Orbital Core Hub Schematic */}
              <div className="xl:col-span-4 flex flex-col items-center justify-center py-6 relative">
                {/* Horizontal hairline traces connecting left & right nodes on wide screens */}
                <div className="hidden xl:block absolute inset-x-0 top-1/2 h-px bg-[#343840] -z-0" />

                <CapabilitiesOrbitalCore reducedMotion={effectiveReducedMotion}>
                  <CyberShieldLogo size="lg" className="mb-3" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#A8A0C8]">
                    CORE // RISK ENGINE
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#F2F2F3] mt-1">
                    Unified Telemetry
                  </h3>
                  <p className="text-xs text-[#747982] mt-1.5 max-w-[180px] leading-relaxed">
                    Standardized scoring, evidence logs, and redacted persistence across all tools.
                  </p>
                </CapabilitiesOrbitalCore>
              </div>

              {/* Right 5 Modules */}
              <div className="xl:col-span-4 space-y-3">
                {rightCapabilities.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleLaunchTool(item.path)}
                    className="group w-full cs-panel hover:cs-panel-elevated hover:border-[#A8A0C8]/55 rounded p-4 text-left transition-all cursor-pointer flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] tracking-[0.16em] text-[#747982] flex items-center gap-2">
                        {item.icon}
                        <span>{item.code}</span>
                      </span>
                      <span className="font-mono text-[10px] text-[#8B9DB4] border border-[#343840] px-2 py-0.5 rounded bg-[#17191D]">
                        {item.tag}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-[#F2F2F3] group-hover:text-[#A8A0C8] transition-colors">
                        {item.name}
                      </h3>
                      <ArrowRight className="h-3.5 w-3.5 text-[#747982] group-hover:text-[#F2F2F3] shrink-0" />
                    </div>
                    <p className="text-xs text-[#A3A6AD] leading-relaxed">{item.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION C: HOW IT WORKS (5-STAGE PIPELINE + SEPARATE AI LAYER) */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 text-left">
            <div className="space-y-2.5 max-w-2xl">
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#A8A0C8]">
                03 // INSPECTION WORKFLOW
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2F2F3] tracking-tight">
                Deterministic Pipeline, Optional AI Assistance
              </h2>
            </div>
            <div className="px-3.5 py-2 rounded border border-[#343840] bg-[#17191D] font-mono text-xs text-[#A3A6AD]">
              STATUS: AI-ASSISTED // NOT AI-DEPENDENT
            </div>
          </div>

          <div className="relative">
            {/* Horizontal connecting telemetry rail on desktop */}
            <div className="hidden lg:block absolute top-11 left-12 right-12 h-px bg-[#343840]" />

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative z-10">
              {workflowStages.map((stage, idx) => (
                <motion.div
                  key={stage.step}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.06 }}
                  className="cs-panel rounded p-5 flex flex-col gap-3 text-left"
                >
                  <div className="flex items-center justify-between">
                    <span className="h-7 w-7 rounded-full border border-[#A8A0C8]/50 bg-[#101114] font-mono text-xs text-[#F2F2F3] flex items-center justify-center">
                      {stage.step}
                    </span>
                    <span className="font-mono text-[10px] tracking-[0.16em] text-[#747982]">
                      {stage.label}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
                    {stage.title}
                  </h3>
                  <p className="text-xs text-[#A3A6AD] leading-relaxed">{stage.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Separate Optional AI Layer */}
          <div className="cs-hud-frame rounded p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 text-left">
            <div className="flex items-start gap-4">
              <div className="h-10 w-10 rounded border border-[#A8A0C8]/40 bg-[#24272D] text-[#A8A0C8] flex items-center justify-center shrink-0">
                <Cpu className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A8A0C8]">
                  SUPPORTING ORBITAL LAYER // SHIELDAI ADVISORY
                </span>
                <h3 className="font-display text-lg font-bold text-[#F2F2F3]">
                  Optional AI Explanation &amp; ShieldAI Guidance
                </h3>
                <p className="text-xs sm:text-sm text-[#A3A6AD] max-w-3xl leading-relaxed">
                  After deterministic scoring finishes, ShieldAI optionally summarizes technical findings in plain language via secure cloud functions. If ShieldAI is unavailable, core inspections and local guidance continue operating normally.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-[#78B69A] border border-[#78B69A]/35 bg-[#78B69A]/10 px-3 py-1.5 rounded shrink-0">
              NON-BLOCKING LAYER
            </span>
          </div>
        </section>

        {/* SECTION D: WHY CYBER SHIELD */}
        <section className="border-t border-[#343840] bg-[#17191D]/45 py-20 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="space-y-2 text-left max-w-2xl">
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#A8A0C8]">
                04 // DESIGN &amp; ENGINEERING PRINCIPLES
              </span>
              <h2 className="font-display text-3xl font-bold text-[#F2F2F3] tracking-tight">
                Why Cyber Shield
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-left">
              {[
                {
                  title: 'Evidence-Based Risk Model',
                  desc: 'Weighted risk assessment prevents critical indicators from disappearing via averages and never treats missing information as proof of safety.',
                },
                {
                  title: 'All Key Checks in One Place',
                  desc: 'Inspect links, messages, QR codes, files, passwords, and configuration secrets within a single authenticated workspace.',
                },
                {
                  title: 'AI-Assisted Explanations',
                  desc: 'ShieldAI translates findings into understandable steps using scan evidence instead of generic guesswork.',
                },
                {
                  title: 'AI-Independent Core Engine',
                  desc: 'Every primary parser, regex rule, Web Crypto hash, and threshold scoring check runs deterministically even if AI is offline.',
                },
                {
                  title: 'Clear, Readable Verdicts',
                  desc: 'Distinct severity classes, analysis limitations, redacted summaries, and printable PDF reports keep audits transparent.',
                },
                {
                  title: 'Per-User Firestore Isolation',
                  desc: 'Firebase Authentication and user-scoped Firestore rules keep scan history strictly bound to each account.',
                },
              ].map((item) => (
                <div key={item.title} className="cs-panel rounded p-5 space-y-2">
                  <div className="flex items-center gap-2 text-[#78B69A]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-[#A3A6AD] leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION E: FINAL CTA */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-24">
          <div className="cs-hud-frame rounded p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 text-left">
            <div className="space-y-2.5 max-w-2xl">
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#A8A0C8]">
                05 // ENTER OPERATIONS WORKSPACE
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F2F3]">
                Launch the CyberShield Security Hub
              </h2>
              <p className="text-sm sm:text-base text-[#A3A6AD]">
                Authenticate to inspect suspicious URLs, phishing texts, QR codes, files, and exposed credentials with persisted audit reports.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleOpenSecurityHub}
                className="h-11 px-6 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span>Open Security Hub</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {!isAuthenticated && (
                <Link
                  to="/auth?mode=signup"
                  className="h-11 px-6 rounded border border-[#343840] bg-[#1D2025] hover:bg-[#24272D] text-[#F2F2F3] text-sm font-semibold transition-colors inline-flex items-center"
                >
                  Create Account
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* MINIMAL SPACE FOOTER */}
      <footer className="border-t border-[#343840] bg-[#101114] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#747982]">
          <div className="flex items-center gap-3">
            <CyberShieldLogo size="sm" showText />
            <span className="hidden sm:inline text-[#343840]">|</span>
            <span className="font-mono uppercase tracking-wider text-[11px]">
              Evidence-Based Security Analysis
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <a href="#about" className="hover:text-[#F2F2F3] transition-colors">
              About
            </a>
            <a href="#capabilities" className="hover:text-[#F2F2F3] transition-colors">
              Capabilities
            </a>
            <a href="#how-it-works" className="hover:text-[#F2F2F3] transition-colors">
              How It Works
            </a>
            <Link to="/auth" className="hover:text-[#A8A0C8] transition-colors">
              Sign In
            </Link>
            <span className="font-mono text-[11px]">© {new Date().getFullYear()} CYBERSHIELD</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
