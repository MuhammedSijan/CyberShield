import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { useAuth } from '../context/AuthContext';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';
import { analyzePasswordHealth } from '../services/securityEngine/passwordAnalyzer';
import { PlanetaryHorizonVisual, StarfieldLayer } from '../components/space/SpaceEnvironment';

interface FieldErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  acceptTerms?: string;
  general?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const Auth: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const { showToast } = useToast();
  const {
    login,
    signup,
    googleLogin,
    continueAsGuest,
    sendPasswordReset,
    isAuthenticated,
    loading,
    authActionLoading,
    authError,
    clearAuthError,
    firebaseStatus,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const fromPath = useMemo(() => {
    const state = location.state as { from?: { pathname?: string; search?: string } } | null;
    const candidate = state?.from?.pathname;
    if (
      !candidate ||
      !candidate.startsWith('/') ||
      candidate.startsWith('//') ||
      candidate === '/' ||
      candidate === '/auth'
    ) {
      return '/hub';
    }
    return `${candidate}${state?.from?.search || ''}`;
  }, [location.state]);

  useEffect(() => {
    const paramMode = searchParams.get('mode');
    if (paramMode === 'signup') setMode('signup');
    else if (paramMode === 'login') setMode('login');
  }, [searchParams]);

  useEffect(() => {
    if (!loading && !authActionLoading && isAuthenticated) {
      navigate(fromPath, { replace: true });
    }
  }, [isAuthenticated, loading, authActionLoading, navigate, fromPath]);

  useEffect(() => {
    if (authError) {
      setErrors((prev) => ({ ...prev, general: authError }));
    }
  }, [authError]);

  const passwordStrength = useMemo(() => {
    if (!password || mode !== 'signup') return null;
    const audit = analyzePasswordHealth(password);
    const metrics = audit.passwordMetrics;
    const strengthScore = metrics?.strengthScore ?? Math.max(0, 100 - audit.riskScore);
    const label = metrics?.strengthLabel ?? 'Weak';
    const score0to4 = metrics?.zxcvbnScore ?? 1;
    const entropyBits = metrics?.entropyBits ?? 0;
    const barColor =
      score0to4 <= 1 ? 'bg-[#D97878]' : score0to4 === 2 ? 'bg-[#D9B16F]' : 'bg-[#78B69A]';
    const textColor =
      score0to4 <= 1 ? 'text-[#D97878]' : score0to4 === 2 ? 'text-[#D9B16F]' : 'text-[#78B69A]';
    return { strengthScore, label, barColor, textColor, entropyBits };
  }, [password, mode]);

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setErrors({});
    clearAuthError?.();
    setResetSentTo(null);
    setSearchParams(nextMode === 'signup' ? { mode: 'signup' } : {});
  };

  const validateLogin = (): boolean => {
    const next: FieldErrors = {};
    if (!EMAIL_REGEX.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (!password) {
      next.password = 'Enter your password.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const validateSignup = (): boolean => {
    const next: FieldErrors = {};
    if (!firstName.trim()) {
      next.firstName = 'First name is required.';
    }
    if (!lastName.trim()) {
      next.lastName = 'Last name is required.';
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (password.length < 8) {
      next.password = 'Password must be at least 8 characters long.';
    }
    if (confirmPassword !== password) {
      next.confirmPassword = 'Passwords do not match.';
    }
    if (!acceptTerms) {
      next.acceptTerms = 'Please acknowledge the terms and privacy notice to continue.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError?.();
    if (!validateLogin()) return;

    try {
      await login(email.trim(), password, rememberMe);
      showToast('Signed In', 'Welcome back to CyberShield.', 'success');
      navigate(fromPath, { replace: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      setErrors({ general: msg });
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError?.();
    if (!validateSignup()) return;

    try {
      await signup({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
      });
      showToast('Account Created', `Welcome to CyberShield, ${firstName.trim()}.`, 'success');
      navigate(fromPath, { replace: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setErrors({ general: msg });
    }
  };

  const handleGoogleAuth = async () => {
    setErrors({});
    clearAuthError?.();
    try {
      const outcome = await googleLogin();
      if (outcome === 'redirecting') {
        showToast('Redirecting to Google', 'Complete Google sign-in in the opened flow.', 'info');
        return;
      }
      showToast('Signed In with Google', 'Your account is authenticated.', 'success');
      navigate(fromPath, { replace: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setErrors({ general: msg });
    }
  };

  const handleGuestMode = async () => {
    setErrors({});
    try {
      await continueAsGuest();
      showToast('Guest Session Started', 'Temporary anonymous session active.', 'info');
      navigate('/hub', { replace: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Guest session unavailable.';
      setErrors({ general: msg });
    }
  };

  const handleForgotPassword = async () => {
    if (!EMAIL_REGEX.test(email.trim())) {
      setErrors({ email: 'Enter your account email above to receive a password reset link.' });
      return;
    }
    setErrors({});
    setIsResetting(true);
    try {
      await sendPasswordReset(email.trim());
      setResetSentTo(email.trim());
      showToast('Reset Email Sent', `Password reset link sent to ${email.trim()}.`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not send reset email.';
      setErrors({ general: msg });
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#101114] text-[#F2F2F3]">
      {/* LEFT SPACE BRIEFING PANEL */}
      <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-12 border-r border-[#343840] bg-[#101114] overflow-hidden">
        <StarfieldLayer className="absolute inset-0 opacity-85" />
        <div className="absolute inset-x-0 bottom-0 h-72 pointer-events-none opacity-80">
          <PlanetaryHorizonVisual className="w-full h-full" />
        </div>

        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <CyberShieldLogo size="md" showText />
          </Link>
          <Link
            to="/"
            className="font-mono text-xs uppercase tracking-wider text-[#A3A6AD] hover:text-[#F2F2F3] flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Overview
          </Link>
        </div>

        <div className="relative z-10 space-y-6 max-w-md text-left">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#A8A0C8] block">
            ACCESS_GATE // TELEMETRY AUTH
          </span>

          <h2 className="font-display text-3xl font-bold tracking-tight leading-tight text-[#F2F2F3]">
            Enter Your Orbital Security Workspace.
          </h2>
          <p className="text-sm sm:text-base text-[#A3A6AD] leading-relaxed">
            Inspect links, phishing messages, QR codes, files, passwords, and API secrets through evidence-based telemetry and optional AI guidance.
          </p>

          <div className="space-y-3 pt-2 border-t border-[#343840] text-sm text-[#F2F2F3]">
            {[
              'Raw passwords and detected secrets stay strictly local',
              'Weighted risk engine backed by traceable evidence',
              'Per-user isolated scan history & redacted PDF dossiers',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#78B69A] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 font-mono text-[11px] uppercase tracking-[0.16em] text-[#747982]">
          FIREBASE AUTHENTICATION // USER DATA ISOLATED
        </p>
      </div>

      {/* RIGHT AUTHENTICATION CONSOLE */}
      <div className="lg:col-span-7 flex flex-col justify-center items-center p-5 sm:p-10 relative">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <Link to="/" className="flex items-center">
              <CyberShieldLogo size="sm" showText />
            </Link>
            <Link
              to="/"
              className="font-mono text-xs uppercase text-[#A3A6AD] hover:text-[#F2F2F3] flex items-center gap-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </Link>
          </div>

          <div className="cs-hud-frame rounded p-6 sm:p-8 space-y-6 text-left">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 p-1 rounded bg-[#101114] border border-[#343840]">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 text-sm font-semibold rounded-sm transition-all cursor-pointer ${mode === 'login'
                  ? 'bg-[#24272D] text-[#F2F2F3] border border-[#A8A0C8]/40'
                  : 'text-[#747982] hover:text-[#F2F2F3]'
                  }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 text-sm font-semibold rounded-sm transition-all cursor-pointer ${mode === 'signup'
                  ? 'bg-[#24272D] text-[#F2F2F3] border border-[#A8A0C8]/40'
                  : 'text-[#747982] hover:text-[#F2F2F3]'
                  }`}
              >
                Create Account
              </button>
            </div>

            {firebaseStatus && (!firebaseStatus.configured || firebaseStatus.error) && (
              <div
                role="alert"
                aria-live="assertive"
                className="p-3.5 rounded bg-[#D9B16F]/10 border border-[#D9B16F]/40 flex items-start gap-2.5 text-xs text-[#F2F2F3]"
              >
                <AlertCircle className="h-4 w-4 text-[#D9B16F] shrink-0 mt-0.5" />
                <span>{firebaseStatus.error}</span>
              </div>
            )}

            {firebaseStatus?.mode === 'emulator' && !firebaseStatus.error && (
              <div className="px-3 py-2 rounded bg-[#17191D] border border-[#343840] font-mono text-[11px] text-[#A8A0C8]">
                LOCAL_EMULATOR_MODE // AUTH (9099) • FIRESTORE (8080)
              </div>
            )}

            {(errors.general || authError) && (
              <div
                role="alert"
                aria-live="assertive"
                className="p-3.5 rounded bg-[#D97878]/10 border border-[#D97878]/40 flex items-start gap-2.5 text-xs sm:text-sm text-[#F2F2F3]"
              >
                <AlertCircle className="h-4 w-4 text-[#D97878] shrink-0 mt-0.5" />
                <span>{errors.general || authError}</span>
              </div>
            )}

            {resetSentTo && (
              <div className="p-3.5 rounded bg-[#78B69A]/10 border border-[#78B69A]/40 flex items-start gap-2.5 text-xs sm:text-sm text-[#F2F2F3]">
                <CheckCircle2 className="h-4 w-4 text-[#78B69A] shrink-0 mt-0.5" />
                <span>Password reset instructions were sent to {resetSentTo}.</span>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-email" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-[#747982]" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="operator@domain.com"
                      disabled={authActionLoading}
                      className="w-full h-11 pl-10 pr-3.5 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm placeholder:text-[#747982]"
                    />
                  </div>
                  {errors.email && <p className="text-xs font-medium text-[#D97878]">{errors.email}</p>}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-password" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={isResetting || authActionLoading}
                      className="text-xs font-medium text-[#A8A0C8] hover:text-[#F2F2F3] cursor-pointer disabled:opacity-50"
                    >
                      {isResetting ? 'Sending...' : 'Forgot password?'}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#747982]" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      disabled={authActionLoading}
                      className="w-full h-11 pl-10 pr-10 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm placeholder:text-[#747982]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-3 p-0.5 text-[#747982] hover:text-[#F2F2F3] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="text-xs font-medium text-[#D97878]">{errors.password}</p>}
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm text-[#A3A6AD]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#343840] accent-[#A8A0C8] h-4 w-4"
                  />
                  <span>Keep me signed in on this device</span>
                </label>

                <button
                  type="submit"
                  disabled={authActionLoading}
                  className="w-full h-11 bg-[#F2F2F3] hover:bg-white disabled:opacity-60 text-[#101114] text-sm font-semibold rounded transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {authActionLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Authenticating...
                    </>
                  ) : (
                    <>
                      Sign In <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignupSubmit} noValidate className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="signup-first" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                      First Name
                    </label>
                    <input
                      id="signup-first"
                      type="text"
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Alex"
                      disabled={authActionLoading}
                      className="w-full h-11 px-3.5 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm placeholder:text-[#747982]"
                    />
                    {errors.firstName && <p className="text-xs font-medium text-[#D97878]">{errors.firstName}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="signup-last" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                      Last Name
                    </label>
                    <input
                      id="signup-last"
                      type="text"
                      autoComplete="family-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Morgan"
                      disabled={authActionLoading}
                      className="w-full h-11 px-3.5 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm placeholder:text-[#747982]"
                    />
                    {errors.lastName && <p className="text-xs font-medium text-[#D97878]">{errors.lastName}</p>}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-email" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-[#747982]" />
                    <input
                      id="signup-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="operator@domain.com"
                      disabled={authActionLoading}
                      className="w-full h-11 pl-10 pr-3.5 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm placeholder:text-[#747982]"
                    />
                  </div>
                  {errors.email && <p className="text-xs font-medium text-[#D97878]">{errors.email}</p>}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-password" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#747982]" />
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      disabled={authActionLoading}
                      className="w-full h-11 pl-10 pr-10 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm placeholder:text-[#747982]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-3 p-0.5 text-[#747982] hover:text-[#F2F2F3] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  {passwordStrength && (
                    <div className="space-y-1 pt-0.5">
                      <div className="flex justify-between font-mono text-[11px]">
                        <span className="text-[#747982]">LOCAL_STRENGTH_ESTIMATE</span>
                        <span className={`font-semibold ${passwordStrength.textColor}`}>
                          {passwordStrength.label} (~{passwordStrength.entropyBits} bits)
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#101114] border border-[#343840] rounded-sm overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${passwordStrength.barColor}`}
                          style={{ width: `${Math.max(12, passwordStrength.strengthScore)}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {errors.password && <p className="text-xs font-medium text-[#D97878]">{errors.password}</p>}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-confirm" className="block font-mono text-[11px] uppercase tracking-wider text-[#A3A6AD]">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#747982]" />
                    <input
                      id="signup-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat your password"
                      disabled={authActionLoading}
                      className="w-full h-11 pl-10 pr-10 rounded border border-[#343840] bg-[#101114] text-[#F2F2F3] text-sm placeholder:text-[#747982]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                      className="absolute right-3 top-3 p-0.5 text-[#747982] hover:text-[#F2F2F3] cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="text-xs font-medium text-[#D97878]">{errors.confirmPassword}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#A3A6AD] leading-relaxed">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => setAcceptTerms(e.target.checked)}
                      className="rounded border-[#343840] accent-[#A8A0C8] h-4 w-4 mt-0.5"
                    />
                    <span>
                      I acknowledge the CyberShield Terms of Use and understand that raw passwords and API secrets are never stored.
                    </span>
                  </label>
                  {errors.acceptTerms && <p className="text-xs font-medium text-[#D97878]">{errors.acceptTerms}</p>}
                </div>

                <button
                  type="submit"
                  disabled={authActionLoading}
                  className="w-full h-11 bg-[#F2F2F3] hover:bg-white disabled:opacity-60 text-[#101114] text-sm font-semibold rounded transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {authActionLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Creating Account...
                    </>
                  ) : (
                    <>
                      Create Account <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="flex items-center gap-3">
              <div className="flex-1 border-t border-[#343840]" />
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#747982]">OR</span>
              <div className="flex-1 border-t border-[#343840]" />
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={authActionLoading}
                className="w-full h-11 border border-[#343840] bg-[#1D2025] hover:bg-[#24272D] disabled:opacity-60 text-[#F2F2F3] text-sm font-medium rounded transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>Continue with Google</span>
              </button>

              {mode === 'login' && (
                <button
                  type="button"
                  onClick={handleGuestMode}
                  disabled={authActionLoading}
                  className="w-full h-11 bg-[#101114] hover:bg-[#1D2025] disabled:opacity-60 text-[#A3A6AD] hover:text-[#F2F2F3] border border-[#343840] text-xs font-medium rounded transition-colors cursor-pointer"
                >
                  Continue as Temporary Guest (Deleted on Sign Out)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Auth;
