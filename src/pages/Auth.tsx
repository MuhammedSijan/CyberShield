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
import { HubIllustration } from '../components/illustrations/CyberIllustrations';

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
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const fromPath = useMemo(() => {
    const state = location.state as { from?: { pathname?: string; search?: string } } | null;
    const candidate = state?.from?.pathname;
    if (!candidate || candidate === '/' || candidate === '/auth') {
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
    if (!loading && isAuthenticated) {
      navigate(fromPath, { replace: true });
    }
  }, [isAuthenticated, loading, navigate, fromPath]);

  const passwordStrength = useMemo(() => {
    if (!password || mode !== 'signup') return null;
    const audit = analyzePasswordHealth(password);
    const strengthScore = Math.max(0, 100 - audit.riskScore);
    let label = 'Weak';
    let barColor = 'bg-cs-coral';
    let textColor = 'text-cs-coral';
    if (strengthScore >= 75) {
      label = 'Strong';
      barColor = 'bg-cs-teal';
      textColor = 'text-cs-teal';
    } else if (strengthScore >= 50) {
      label = 'Moderate';
      barColor = 'bg-amber-500';
      textColor = 'text-amber-600 dark:text-amber-400';
    }
    return { strengthScore, label, barColor, textColor };
  }, [password, mode]);

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setErrors({});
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
    try {
      await googleLogin();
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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-cs-bg text-cs-ink">
      {/* LEFT ILLUSTRATED PANEL */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-12 bg-cs-lavender border-r border-cs-border cs-paper-dots">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <CyberShieldLogo size="md" showText />
          </Link>
          <Link
            to="/"
            className="text-xs font-semibold text-cs-inkMuted hover:text-cs-ink flex items-center gap-1 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Public Site
          </Link>
        </div>

        <div className="space-y-6 max-w-md text-left">
          <div className="p-4 rounded-2xl bg-cs-surface border border-cs-border w-fit shadow-cs-sm">
            <HubIllustration className="w-14 h-14" />
          </div>

          <h2 className="font-display text-3xl font-extrabold tracking-tight leading-tight text-cs-ink">
            Step into your practical security workspace.
          </h2>
          <p className="text-sm text-cs-inkMuted leading-relaxed">
            Inspect links, phishing messages, QR codes, files, passwords, and API secrets with clear evidence and ShieldAI explanations.
          </p>

          <div className="space-y-2.5 pt-1 text-xs font-medium text-cs-ink">
            {[
              'Raw passwords and detected secrets stay strictly local',
              'Weighted risk engine backed by traceable evidence',
              'Redacted Firestore scan history & PDF reports',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-cs-teal shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs font-medium text-cs-inkMuted">
          Firebase Authentication • Isolated Per-User History
        </p>
      </div>

      {/* RIGHT AUTHENTICATION FORM */}
      <div className="lg:col-span-7 flex flex-col justify-center items-center p-5 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <Link to="/" className="flex items-center">
              <CyberShieldLogo size="sm" showText />
            </Link>
            <Link to="/" className="text-xs font-semibold text-cs-inkMuted hover:text-cs-cobalt flex items-center gap-1">
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </Link>
          </div>

          <div className="cs-card rounded-3xl p-6 sm:p-8 space-y-6 text-left">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-cs-surfaceAlt border border-cs-border">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-cs-surface text-cs-ink shadow-cs-sm'
                    : 'text-cs-inkMuted hover:text-cs-ink'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-cs-surface text-cs-ink shadow-cs-sm'
                    : 'text-cs-inkMuted hover:text-cs-ink'
                }`}
              >
                Create Account
              </button>
            </div>

            {errors.general && (
              <div
                role="alert"
                className="p-3 rounded-2xl bg-cs-coral/15 border border-cs-coral/40 flex items-start gap-2.5 text-xs text-cs-ink"
              >
                <AlertCircle className="h-4 w-4 text-cs-coral shrink-0 mt-0.5" />
                <span>{errors.general}</span>
              </div>
            )}

            {resetSentTo && (
              <div className="p-3 rounded-2xl bg-cs-teal/15 border border-cs-teal/40 flex items-start gap-2.5 text-xs text-cs-ink">
                <CheckCircle2 className="h-4 w-4 text-cs-teal shrink-0 mt-0.5" />
                <span>Password reset instructions were sent to {resetSentTo}.</span>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-email" className="text-xs font-bold text-cs-ink">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-cs-inkMuted" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      disabled={authActionLoading}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-sm"
                    />
                  </div>
                  {errors.email && <p className="text-[11px] font-medium text-cs-coral">{errors.email}</p>}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-password" className="text-xs font-bold text-cs-ink">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={isResetting || authActionLoading}
                      className="text-xs font-semibold text-cs-cobalt hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {isResetting ? 'Sending...' : 'Forgot password?'}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-cs-inkMuted" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      disabled={authActionLoading}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-2.5 p-0.5 text-cs-inkMuted hover:text-cs-ink cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="text-[11px] font-medium text-cs-coral">{errors.password}</p>}
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer text-xs text-cs-inkMuted">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-cs-border text-cs-cobalt focus:ring-cs-cobalt h-4 w-4"
                  />
                  <span>Keep me signed in on this device</span>
                </label>

                <button
                  type="submit"
                  disabled={authActionLoading}
                  className="w-full py-3 bg-cs-cobalt hover:bg-cs-cobaltHover disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors shadow-cs-tactile flex items-center justify-center gap-2 cursor-pointer"
                >
                  {authActionLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Signing In...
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
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="signup-first" className="text-xs font-bold text-cs-ink">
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
                      className="w-full px-3 py-2.5 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-sm"
                    />
                    {errors.firstName && <p className="text-[11px] font-medium text-cs-coral">{errors.firstName}</p>}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="signup-last" className="text-xs font-bold text-cs-ink">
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
                      className="w-full px-3 py-2.5 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-sm"
                    />
                    {errors.lastName && <p className="text-[11px] font-medium text-cs-coral">{errors.lastName}</p>}
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="signup-email" className="text-xs font-bold text-cs-ink">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-cs-inkMuted" />
                    <input
                      id="signup-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      disabled={authActionLoading}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-sm"
                    />
                  </div>
                  {errors.email && <p className="text-[11px] font-medium text-cs-coral">{errors.email}</p>}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-password" className="text-xs font-bold text-cs-ink">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-cs-inkMuted" />
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      disabled={authActionLoading}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-2.5 p-0.5 text-cs-inkMuted hover:text-cs-ink cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  {passwordStrength && (
                    <div className="space-y-1 pt-0.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-cs-inkMuted">Password strength</span>
                        <span className={`font-bold ${passwordStrength.textColor}`}>{passwordStrength.label}</span>
                      </div>
                      <div className="h-1.5 w-full bg-cs-surfaceAlt rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${passwordStrength.barColor}`}
                          style={{ width: `${Math.max(12, passwordStrength.strengthScore)}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {errors.password && <p className="text-[11px] font-medium text-cs-coral">{errors.password}</p>}
                </div>

                <div className="space-y-1">
                  <label htmlFor="signup-confirm" className="text-xs font-bold text-cs-ink">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-cs-inkMuted" />
                    <input
                      id="signup-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat your password"
                      disabled={authActionLoading}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-cs-border bg-cs-bg text-cs-ink text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                      className="absolute right-3 top-2.5 p-0.5 text-cs-inkMuted hover:text-cs-ink cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.confirmPassword && <p className="text-[11px] font-medium text-cs-coral">{errors.confirmPassword}</p>}
                </div>

                <div className="space-y-1">
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-cs-inkMuted">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => setAcceptTerms(e.target.checked)}
                      className="rounded border-cs-border text-cs-cobalt focus:ring-cs-cobalt h-4 w-4 mt-0.5"
                    />
                    <span>
                      I acknowledge the CyberShield Terms of Use and understand that raw passwords and API secrets are never stored.
                    </span>
                  </label>
                  {errors.acceptTerms && <p className="text-[11px] font-medium text-cs-coral">{errors.acceptTerms}</p>}
                </div>

                <button
                  type="submit"
                  disabled={authActionLoading}
                  className="w-full py-3 bg-cs-cobalt hover:bg-cs-cobaltHover disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors shadow-cs-tactile flex items-center justify-center gap-2 cursor-pointer"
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
              <div className="flex-1 border-t border-cs-border" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-cs-inkMuted">Or</span>
              <div className="flex-1 border-t border-cs-border" />
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={authActionLoading}
                className="w-full py-2.5 border border-cs-border bg-cs-surface hover:bg-cs-surfaceAlt disabled:opacity-60 text-cs-ink text-xs sm:text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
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
                  className="w-full py-2.5 bg-cs-surfaceAlt hover:bg-cs-lavender/60 disabled:opacity-60 text-cs-ink border border-cs-border text-xs font-bold rounded-xl transition-colors cursor-pointer"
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
