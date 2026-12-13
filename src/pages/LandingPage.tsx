import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowRight,
  Sun,
  Moon,
  Menu,
  X,
  ShieldCheck,
  CheckCircle2,
  Cpu,
  Search,
  Scale,
  FileCheck2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';
import {
  UrlIllustration,
  PhishingIllustration,
  QrIllustration,
  FileIllustration,
  PasswordCheckIllustration,
  PasswordGenIllustration,
  SecretDetectorIllustration,
  ShieldAiIllustration,
  HubIllustration,
  ReportsIllustration,
} from '../components/illustrations/CyberIllustrations';

const INTRO_SESSION_KEY = 'cs_brand_intro_seen_v2';

export const LandingPage: React.FC = () => {
  const { isAuthenticated, user, guestMode } = useAuth();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const seen = sessionStorage.getItem(INTRO_SESSION_KEY) === 'true';
    const userReduced = localStorage.getItem('cfg_motion') === 'true';
    return !seen && !userReduced;
  });
  const [introPhase, setIntroPhase] = useState<'enter' | 'zoomOut'>('enter');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  // Pointer-responsive parallax values for Intro & Hero Emblem
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 20 });
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 20 });

  const emblemRotateX = useTransform(smoothY, [-0.5, 0.5], [8, -8]);
  const emblemRotateY = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);
  const cardOffsetX = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);
  const cardOffsetY = useTransform(smoothY, [-0.5, 0.5], [-8, 8]);
  const accentOffsetX = useTransform(smoothX, [-0.5, 0.5], [14, -14]);
  const accentOffsetY = useTransform(smoothY, [-0.5, 0.5], [10, -10]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!showIntro) return;
    if (prefersReducedMotion) {
      sessionStorage.setItem(INTRO_SESSION_KEY, 'true');
      setShowIntro(false);
      return;
    }

    const phaseTimer = setTimeout(() => setIntroPhase('zoomOut'), 1400);
    const doneTimer = setTimeout(() => {
      sessionStorage.setItem(INTRO_SESSION_KEY, 'true');
      setShowIntro(false);
    }, 2200);

    return () => {
      clearTimeout(phaseTimer);
      clearTimeout(doneTimer);
    };
  }, [showIntro, prefersReducedMotion]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pointerX.set(nx);
    pointerY.set(ny);
  };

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

  const workflowSteps = [
    {
      label: 'INPUT',
      title: 'Submit Suspect Asset',
      desc: 'Paste a URL, message, config snippet, upload a QR image or file, or check a password locally.',
      icon: <Search className="h-4 w-4 text-cs-cobalt" />,
      bg: 'bg-cs-lavender',
    },
    {
      label: 'ANALYSIS',
      title: 'Local & Reputation Checks',
      desc: 'Deterministic parsers run in browser memory; URLs and file SHA-256 hashes optionally query VirusTotal.',
      icon: <Cpu className="h-4 w-4 text-cs-teal" />,
      bg: 'bg-cs-surface',
    },
    {
      label: 'EVIDENCE',
      title: 'Collect Traceable Signals',
      desc: 'Every matched rule, header mismatch, or external engine count is recorded with clear limitations.',
      icon: <ShieldCheck className="h-4 w-4 text-cs-cobalt" />,
      bg: 'bg-cs-surface',
    },
    {
      label: 'RISK ASSESSMENT',
      title: 'Weighted Risk Engine',
      desc: 'Critical indicators are never averaged away, and unavailable external lookups never count as clean.',
      icon: <Scale className="h-4 w-4 text-cs-coral" />,
      bg: 'bg-cs-surface',
    },
    {
      label: 'RESULT',
      title: 'Clear Result & Guidance',
      desc: 'Receive an explainable risk category, optional Gemini AI summary, and actionable next steps.',
      icon: <FileCheck2 className="h-4 w-4 text-cs-teal" />,
      bg: 'bg-cs-lavender',
    },
  ];

  return (
    <div
      className="min-h-screen bg-cs-bg text-cs-ink transition-colors"
      onPointerMove={handlePointerMove}
    >
      {/* SECTION 4: ANIMATED BRAND INTRODUCTION */}
      <AnimatePresence>
        {showIntro && (
          <motion.div
            key="cybershield-brand-intro"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="fixed inset-0 z-50 bg-cs-bg flex flex-col items-center justify-center overflow-hidden"
            style={{ perspective: '1100px' }}
          >
            {/* Expressive geometric backdrop shapes */}
            <div className="absolute w-80 h-80 rounded-full bg-cs-lavender/70 -translate-x-24 -translate-y-16 blur-sm pointer-events-none" />
            <div className="absolute w-64 h-64 rounded-full bg-cs-teal/15 translate-x-28 translate-y-20 blur-sm pointer-events-none" />

            <motion.div
              initial={{ opacity: 0, scale: 0.72, rotateX: 14 }}
              animate={
                introPhase === 'enter'
                  ? { opacity: 1, scale: 1, rotateX: 0 }
                  : { opacity: 0, scale: 0.45, rotateX: -8, z: -420 }
              }
              transition={
                introPhase === 'enter'
                  ? { duration: 0.75, ease: [0.16, 1, 0.3, 1] }
                  : { duration: 0.75, ease: [0.4, 0, 0.2, 1] }
              }
              style={{
                rotateX: introPhase === 'enter' ? emblemRotateX : undefined,
                rotateY: introPhase === 'enter' ? emblemRotateY : undefined,
                transformStyle: 'preserve-3d',
              }}
              className="relative flex flex-col items-center gap-5 text-center px-6"
            >
              <div className="p-6 rounded-3xl bg-cs-surface border border-cs-border shadow-cs-md">
                <CyberShieldLogo size="hero" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-cs-ink">
                  Cyber<span className="text-cs-cobalt">Shield</span>
                </p>
                <p className="text-xs font-semibold tracking-[0.18em] uppercase text-cs-inkMuted">
                  Evidence-Based Security
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* STICKY TOP NAVIGATION */}
      <header className="sticky top-0 z-30 border-b border-cs-border bg-cs-bg/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#hero" className="flex items-center shrink-0">
            <CyberShieldLogo size="sm" showText />
          </a>

          <nav aria-label="Landing page navigation" className="hidden md:flex items-center gap-6 text-xs sm:text-sm font-semibold text-cs-inkMuted">
            <a href="#hero" className="hover:text-cs-ink transition-colors">
              Home
            </a>
            <a href="#tools" className="hover:text-cs-ink transition-colors">
              Security Tools
            </a>
            <a href="#how-it-works" className="hover:text-cs-ink transition-colors">
              How It Works
            </a>
            <a href="#about" className="hover:text-cs-ink transition-colors">
              About
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl border border-cs-border bg-cs-surface hover:bg-cs-surfaceAlt text-cs-inkMuted transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/auth"
              className="hidden sm:inline-flex px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-cs-ink hover:bg-cs-surfaceAlt transition-colors"
            >
              {isAuthenticated
                ? guestMode
                  ? 'Guest Session'
                  : user?.firstName || 'Account'
                : 'Sign In'}
            </Link>

            <button
              type="button"
              onClick={handleOpenSecurityHub}
              className="px-4 py-2 rounded-xl bg-cs-cobalt hover:bg-cs-cobaltHover text-white text-xs sm:text-sm font-semibold transition-colors shadow-cs-tactile flex items-center gap-1.5 cursor-pointer"
            >
              <span>Security Hub</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle mobile navigation"
              className="md:hidden p-2 rounded-xl border border-cs-border bg-cs-surface text-cs-ink cursor-pointer"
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
              className="md:hidden border-t border-cs-border bg-cs-surface px-4 py-4 space-y-2 overflow-hidden"
            >
              {[
                { label: 'Home', href: '#hero' },
                { label: 'Security Tools', href: '#tools' },
                { label: 'How It Works', href: '#how-it-works' },
                { label: 'About', href: '#about' },
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-xl text-sm font-semibold text-cs-ink hover:bg-cs-surfaceAlt"
                >
                  {link.label}
                </a>
              ))}
              <Link
                to="/auth"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-xl text-sm font-semibold text-cs-cobalt hover:bg-cs-lavender/50"
              >
                {isAuthenticated ? 'Account Active' : 'Sign In / Register'}
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="overflow-x-hidden">
        {/* HERO SECTION — SPLIT COMPOSITION */}
        <section id="hero" className="relative cs-paper-dots border-b border-cs-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* LEFT SIDE: Emblem + Expressive Vector Scene with Pointer Parallax */}
            <div className="lg:col-span-6 flex items-center justify-center">
              <div
                className="relative w-full max-w-[460px] aspect-square flex items-center justify-center"
                style={{ perspective: '900px' }}
              >
                {/* Expressive Geometric Shapes */}
                <motion.div
                  style={{ x: accentOffsetX, y: accentOffsetY }}
                  className="absolute inset-6 rounded-[44px] bg-cs-lavender border border-cs-border/70 -rotate-3 pointer-events-none"
                />
                <motion.div
                  style={{ x: cardOffsetX, y: cardOffsetY }}
                  className="absolute top-6 right-6 w-24 h-24 rounded-full bg-cs-coral/25 border border-cs-coral/40 pointer-events-none"
                />
                <motion.div
                  style={{ x: accentOffsetX, y: accentOffsetY }}
                  className="absolute bottom-8 left-6 w-28 h-16 rounded-2xl bg-cs-teal/20 border border-cs-teal/40 rotate-6 pointer-events-none"
                />

                {/* Central Interactive CyberShield Emblem */}
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                  style={{
                    rotateX: prefersReducedMotion ? 0 : emblemRotateX,
                    rotateY: prefersReducedMotion ? 0 : emblemRotateY,
                    transformStyle: 'preserve-3d',
                  }}
                  className="relative z-10 p-7 sm:p-8 rounded-[32px] bg-cs-surface border-2 border-cs-ink/10 dark:border-cs-border shadow-cs-md"
                >
                  <CyberShieldLogo size="hero" />
                </motion.div>

                {/* Surrounding Illustrated Security Badges */}
                <motion.div
                  style={{ x: cardOffsetX, y: cardOffsetY }}
                  className="hidden sm:flex absolute top-8 left-4 z-20 items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-cs-surface border border-cs-border shadow-cs-sm"
                >
                  <UrlIllustration className="w-8 h-8" />
                  <div className="text-left">
                    <p className="text-[11px] font-bold text-cs-ink">URL & QR Check</p>
                    <p className="text-[10px] text-cs-teal font-semibold">Local + VirusTotal</p>
                  </div>
                </motion.div>

                <motion.div
                  style={{ x: accentOffsetX, y: accentOffsetY }}
                  className="hidden sm:flex absolute bottom-8 right-2 z-20 items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-cs-surface border border-cs-border shadow-cs-sm"
                >
                  <SecretDetectorIllustration className="w-8 h-8" />
                  <div className="text-left">
                    <p className="text-[11px] font-bold text-cs-ink">Zero-Leak Secrets</p>
                    <p className="text-[10px] text-cs-coral font-semibold">Masked Locally</p>
                  </div>
                </motion.div>

                <motion.div
                  style={{ x: cardOffsetX, y: accentOffsetY }}
                  className="hidden sm:flex absolute bottom-16 left-2 z-20 items-center gap-2 px-3 py-2 rounded-xl bg-cs-surface border border-cs-border shadow-cs-sm"
                >
                  <ShieldAiIllustration className="w-7 h-7" />
                  <span className="text-[11px] font-bold text-cs-ink">ShieldAI Ready</span>
                </motion.div>
              </div>
            </div>

            {/* RIGHT SIDE: Editorial Copy & Actions */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="lg:col-span-6 space-y-6 text-left"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cs-lavender border border-cs-border text-xs font-bold text-cs-ink">
                <Sparkles className="h-3.5 w-3.5 text-cs-cobalt" />
                <span>Practical, Illustrated Cybersecurity Workspace</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-cs-ink leading-[1.08]">
                Your Digital World.{' '}
                <span className="text-cs-cobalt">A Little More Secure.</span>
              </h1>

              <p className="text-base sm:text-lg text-cs-inkMuted leading-relaxed max-w-xl">
                Cyber Shield brings practical cybersecurity tools together to help you inspect suspicious links, messages, QR codes, files and exposed credentials through evidence-based analysis and AI assistance.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <a
                  href="#tools"
                  className="px-6 py-3.5 rounded-2xl bg-cs-cobalt hover:bg-cs-cobaltHover text-white text-sm font-bold transition-colors shadow-cs-tactile inline-flex items-center gap-2"
                >
                  <span>Explore Cyber Shield</span>
                  <ArrowRight className="h-4 w-4" />
                </a>

                <button
                  type="button"
                  onClick={handleOpenSecurityHub}
                  className="px-6 py-3.5 rounded-2xl bg-cs-surface hover:bg-cs-surfaceAlt text-cs-ink border border-cs-border text-sm font-bold transition-colors shadow-cs-sm cursor-pointer"
                >
                  Open Security Hub
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-cs-inkMuted">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-cs-teal" />
                  Client-side local checks
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-cs-teal" />
                  Evidence-backed risk levels
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-cs-teal" />
                  AI-assisted explanations
                </span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* SECTION 6: SECURITY TOOLS SHOWCASE (VARIED LAYOUTS, CUSTOM ILLUSTRATIONS) */}
        <section id="tools" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-12">
          <div className="max-w-2xl space-y-2.5 text-left">
            <span className="inline-block px-3 py-1 rounded-full bg-cs-lavender text-xs font-bold uppercase tracking-wider text-cs-cobalt">
              Ten Integrated Capabilities
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-cs-ink">
              Focused Security Tools Without Guesswork
            </h2>
            <p className="text-sm sm:text-base text-cs-inkMuted leading-relaxed">
              Every module runs real deterministic inspection first, reports clear limitations, and keeps sensitive credentials local to your browser.
            </p>
          </div>

          {/* Band 1: Featured 2-Column Editorial Spotlight (URL + Phishing) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-7 cs-card rounded-3xl p-7 sm:p-8 flex flex-col sm:flex-row items-start gap-6 text-left"
            >
              <div className="p-4 rounded-2xl bg-cs-lavender/70 border border-cs-border shrink-0">
                <UrlIllustration className="w-16 h-16" />
              </div>
              <div className="space-y-3 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl font-bold text-cs-ink">URL Safety Analyzer</h3>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cs-teal/15 text-cs-ink">
                    Local + VirusTotal
                  </span>
                </div>
                <p className="text-sm text-cs-inkMuted leading-relaxed">
                  Parses hostname structure, deceptive brand subdomains, Punycode IDNs, direct numeric IPs, embedded credentials, and redirect parameters—then optionally checks VirusTotal via backend proxy without ever opening the link.
                </p>
                <button
                  type="button"
                  onClick={() => handleLaunchTool('/url-analyzer')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-cs-cobalt hover:underline cursor-pointer"
                >
                  <span>Inspect a URL</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: 0.06 }}
              className="lg:col-span-5 bg-cs-lavender/60 dark:bg-cs-lavender border border-cs-border rounded-3xl p-7 flex flex-col justify-between gap-5 text-left"
            >
              <div className="flex items-start justify-between gap-4">
                <PhishingIllustration className="w-14 h-14 shrink-0" />
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cs-surface text-cs-ink border border-cs-border">
                  Heuristic + Gemini
                </span>
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-lg font-bold text-cs-ink">Phishing &amp; Scam Detector</h3>
                <p className="text-xs sm:text-sm text-cs-inkMuted leading-relaxed">
                  Detects credential harvesting, urgency coercion, payment lures, job/delivery scams, and suspicious embedded URLs across emails, SMS, and chats.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleLaunchTool('/phishing-detector')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-cs-cobalt hover:underline cursor-pointer w-fit"
              >
                <span>Analyze a Message</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          </div>

          {/* Band 2: Asymmetric Trio (QR + File + Secret Detector) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: 'QR Code Safety Checker',
                badge: 'Local Optical Decode',
                desc: 'Decodes QR images and camera feeds locally via jsQR, extracts destinations safely without auto-opening, and audits embedded URLs.',
                path: '/qr-scanner',
                action: 'Check a QR Code',
                illustration: <QrIllustration className="w-14 h-14" />,
              },
              {
                name: 'File Safety Analyzer',
                badge: 'SHA-256 + Magic Bytes',
                desc: 'Computes Web Crypto SHA-256 hashes, verifies magic bytes vs MIME/extensions, inspects PDF active tokens, and queries VirusTotal by hash only.',
                path: '/file-analyzer',
                action: 'Inspect a File',
                illustration: <FileIllustration className="w-14 h-14" />,
              },
              {
                name: 'API Key & Secret Detector',
                badge: '100% Local Only',
                desc: 'Scans code snippets and .env configs for exposed API keys, tokens, private keys, and DB URIs with line numbers and strict masking.',
                path: '/secret-detector',
                action: 'Scan Snippet',
                illustration: <SecretDetectorIllustration className="w-14 h-14" />,
              },
            ].map((item, idx) => (
              <motion.div
                key={item.name}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
                className="cs-card rounded-3xl p-6 flex flex-col justify-between gap-5 text-left"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    {item.illustration}
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-cs-surfaceAlt text-cs-inkMuted">
                      {item.badge}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-cs-ink">{item.name}</h3>
                    <p className="text-xs sm:text-sm text-cs-inkMuted leading-relaxed">{item.desc}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleLaunchTool(item.path)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-cs-cobalt hover:underline cursor-pointer w-fit"
                >
                  <span>{item.action}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            ))}
          </div>

          {/* Band 3: Credential Hygiene Strip (Password Checker + Password Generator) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="cs-card rounded-3xl p-6 sm:p-7 flex items-start gap-5 text-left">
              <PasswordCheckIllustration className="w-14 h-14 shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-cs-ink">Password Health Checker</h3>
                  <span className="text-[11px] font-semibold text-cs-teal">Never Leaves Browser</span>
                </div>
                <p className="text-xs sm:text-sm text-cs-inkMuted leading-relaxed">
                  Measures entropy, character variety, dictionary/l33tspeak patterns, sequences, and year appendages strictly in memory.
                </p>
                <button
                  type="button"
                  onClick={() => handleLaunchTool('/password-checker')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-cs-cobalt hover:underline cursor-pointer pt-1"
                >
                  <span>Check Password Strength</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="cs-card rounded-3xl p-6 sm:p-7 flex items-start gap-5 text-left">
              <PasswordGenIllustration className="w-14 h-14 shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-cs-ink">Secure Password Generator</h3>
                  <span className="text-[11px] font-semibold text-cs-teal">Web Crypto PRNG</span>
                </div>
                <p className="text-xs sm:text-sm text-cs-inkMuted leading-relaxed">
                  Generates unpredictable passwords using crypto.getRandomValues() with custom character sets, masking controls, and zero storage.
                </p>
                <button
                  type="button"
                  onClick={() => handleLaunchTool('/password-generator')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-cs-cobalt hover:underline cursor-pointer pt-1"
                >
                  <span>Generate Passwords</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Band 4: Platform Workspace Trio (ShieldAI + Security Hub + Security Reports) */}
          <div className="bg-cs-surfaceAlt/80 border border-cs-border rounded-3xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: 'ShieldAI Assistant',
                desc: 'Floating Gemini-powered assistant available across all workspace pages to explain findings from your active scan without overriding the risk engine.',
                path: '/shield-ai',
                action: 'Open ShieldAI',
                illustration: <ShieldAiIllustration className="w-12 h-12" />,
              },
              {
                name: 'Security Hub',
                desc: 'Central workspace displaying real scan counts, risk distribution, recent findings, and quick launch actions.',
                path: '/hub',
                action: 'Open Security Hub',
                illustration: <HubIllustration className="w-12 h-12" />,
              },
              {
                name: 'Security Reports & History',
                desc: 'Searchable Firestore-backed report archive with evidence details, limitation notices, and printable PDF export.',
                path: '/reports',
                action: 'View Reports',
                illustration: <ReportsIllustration className="w-12 h-12" />,
              },
            ].map((item) => (
              <div key={item.name} className="space-y-3 text-left">
                {item.illustration}
                <h3 className="font-display text-base font-bold text-cs-ink">{item.name}</h3>
                <p className="text-xs text-cs-inkMuted leading-relaxed">{item.desc}</p>
                <button
                  type="button"
                  onClick={() => handleLaunchTool(item.path)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-cs-cobalt hover:underline cursor-pointer"
                >
                  <span>{item.action}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 7: HOW CYBER SHIELD WORKS */}
        <section id="how-it-works" className="border-y border-cs-border bg-cs-surface py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 text-left">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-block px-3 py-1 rounded-full bg-cs-teal/15 text-xs font-bold uppercase tracking-wider text-cs-ink">
                  How Cyber Shield Works
                </span>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-cs-ink">
                  From Raw Input to Explainable Results
                </h2>
              </div>

              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-cs-ink text-white dark:bg-cs-cobalt text-xs font-extrabold tracking-wider uppercase w-fit">
                <span>AI-ASSISTED. NOT AI-DEPENDENT.</span>
              </div>
            </div>

            {/* Animated 5-Stage Pipeline */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {workflowSteps.map((step, idx) => (
                <motion.div
                  key={step.label}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.35, delay: idx * 0.08 }}
                  className={`${step.bg} border border-cs-border rounded-2xl p-5 flex flex-col justify-between gap-4 text-left relative`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold tracking-wider text-cs-cobalt">
                      {step.label}
                    </span>
                    <div className="p-2 rounded-xl bg-cs-bg border border-cs-border">{step.icon}</div>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-sm font-bold text-cs-ink">{step.title}</h3>
                    <p className="text-xs text-cs-inkMuted leading-relaxed">{step.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 8: ABOUT CYBER SHIELD + CTA */}
        <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4 text-left">
              <span className="inline-block px-3 py-1 rounded-full bg-cs-coral/20 text-xs font-bold uppercase tracking-wider text-cs-ink">
                About Cyber Shield
              </span>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-cs-ink">
                Built for Clear, Practical Everyday Verification
              </h2>
              <p className="text-sm text-cs-inkMuted leading-relaxed">
                Cyber Shield was developed to bridge the gap between complex security tooling and everyday digital decisions—helping users check unfamiliar links, phishing texts, QR codes, attachments, passwords, and leaked API secrets before trusting them.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5 text-left">
              {[
                {
                  title: 'Evidence Over Black-Box Claims',
                  text: 'Every risk category is traced back to explicit rules, structural indicators, or external engine counts. Missing data or unreachable external services never turn into false "safe" badges.',
                },
                {
                  title: 'Privacy-Minded Local Processing',
                  text: 'Passwords, generated credentials, raw file bytes, and detected API secrets stay in browser memory. Only URLs, SHA-256 hashes, and redacted metadata cross into backend lookups.',
                },
                {
                  title: 'AI-Assisted Explanations',
                  text: 'Google Gemini helps translate technical findings into plain-language guidance through ShieldAI, while deterministic rules always retain authority over risk scoring.',
                },
                {
                  title: 'Honest Limitations',
                  text: 'Cyber Shield complements—rather than replaces—endpoint antivirus, hardware MFA, and organizational security controls, documenting the exact scope of each check.',
                },
              ].map((item) => (
                <div key={item.title} className="cs-card rounded-2xl p-5 space-y-2">
                  <h3 className="font-display text-sm font-bold text-cs-ink">{item.title}</h3>
                  <p className="text-xs text-cs-inkMuted leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Prominent Security Hub CTA */}
          <div className="rounded-3xl bg-cs-lavender border border-cs-border p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 text-left">
            <div className="space-y-2 max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-cs-ink">
                Ready to inspect a link, file, or message?
              </h2>
              <p className="text-sm text-cs-inkMuted">
                Sign in or create an account to save redacted reports in your Security Hub and ask ShieldAI about any finding.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleOpenSecurityHub}
                className="px-6 py-3.5 rounded-2xl bg-cs-cobalt hover:bg-cs-cobaltHover text-white text-sm font-bold transition-colors shadow-cs-tactile flex items-center gap-2 cursor-pointer"
              >
                <span>Open Security Hub</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {!isAuthenticated && (
                <Link
                  to="/auth?mode=signup"
                  className="px-6 py-3.5 rounded-2xl bg-cs-surface hover:bg-cs-surfaceAlt text-cs-ink border border-cs-border text-sm font-bold transition-colors"
                >
                  Create Account
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* PROFESSIONAL FOOTER */}
      <footer className="border-t border-cs-border bg-cs-surface py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-cs-inkMuted">
          <div className="flex items-center gap-3">
            <CyberShieldLogo size="sm" showText />
            <span>• Evidence-Based Security Analysis</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-semibold">
            <a href="#tools" className="hover:text-cs-ink transition-colors">
              Tools
            </a>
            <a href="#how-it-works" className="hover:text-cs-ink transition-colors">
              How It Works
            </a>
            <a href="#about" className="hover:text-cs-ink transition-colors">
              About
            </a>
            <Link to="/auth" className="hover:text-cs-cobalt transition-colors">
              Sign In
            </Link>
            <span>© {new Date().getFullYear()} CyberShield</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
