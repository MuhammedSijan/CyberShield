import { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './hooks/useToast';
import { SecurityProvider } from './context/SecurityContext';
import { AuthProvider } from './context/AuthContext';
import { AuthGuard } from './components/common/AuthGuard';
import { MainLayout } from './layouts/MainLayout';

import { LandingPage } from './pages/LandingPage';

const Auth = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Auth })));

const SecurityHub = lazy(() => import('./pages/SecurityHub').then((m) => ({ default: m.SecurityHub })));
const UrlAnalyzer = lazy(() => import('./pages/UrlAnalyzer').then((m) => ({ default: m.UrlAnalyzer })));
const PhishingDetector = lazy(() => import('./pages/PhishingDetector').then((m) => ({ default: m.PhishingDetector })));
const QrScanner = lazy(() => import('./pages/QrScanner').then((m) => ({ default: m.QrScanner })));
const FileSafetyAnalyzer = lazy(() => import('./pages/FileSafetyAnalyzer').then((m) => ({ default: m.FileSafetyAnalyzer })));
const PasswordChecker = lazy(() => import('./pages/PasswordChecker').then((m) => ({ default: m.PasswordChecker })));
const PasswordGenerator = lazy(() => import('./pages/PasswordGenerator').then((m) => ({ default: m.PasswordGenerator })));
const SecretDetector = lazy(() => import('./pages/SecretDetector').then((m) => ({ default: m.SecretDetector })));
const ShieldAI = lazy(() => import('./pages/ShieldAI').then((m) => ({ default: m.ShieldAI })));
const SecurityReports = lazy(() => import('./pages/SecurityReports').then((m) => ({ default: m.SecurityReports })));
const Profile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })));
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })));

const PageLoader = () => (
  <div className="flex-1 flex items-center justify-center min-h-[50vh]">
    <div className="flex flex-col items-center gap-3">
      <div className="h-7 w-7 rounded-full border-2 border-[#A8A0C8] border-t-transparent animate-spin" />
      <span className="font-mono text-xs tracking-wider uppercase text-[#747982]">Loading telemetry module...</span>
    </div>
  </div>
);

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <SecurityProvider>
          <Router>
            <Routes>
              {/* Public Entry & Authentication Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<Auth />} />

              {/* Authenticated Platform Routes (10 Core Destinations + Profile & Settings) */}
              <Route
                path="/*"
                element={
                  <AuthGuard>
                    <MainLayout>
                      <Suspense fallback={<PageLoader />}>
                        <Routes>
                          <Route path="/hub" element={<SecurityHub />} />
                          <Route path="/url-analyzer" element={<UrlAnalyzer />} />
                          <Route path="/phishing-detector" element={<PhishingDetector />} />
                          <Route path="/qr-scanner" element={<QrScanner />} />
                          <Route path="/file-analyzer" element={<FileSafetyAnalyzer />} />
                          <Route path="/password-checker" element={<PasswordChecker />} />
                          <Route path="/password-generator" element={<PasswordGenerator />} />
                          <Route path="/secret-detector" element={<SecretDetector />} />
                          <Route path="/shield-ai" element={<ShieldAI />} />
                          <Route path="/reports" element={<SecurityReports />} />
                          <Route path="/profile" element={<Profile />} />
                          <Route path="/settings" element={<Settings />} />

                          {/* Legacy route redirects */}
                          <Route path="/home" element={<Navigate to="/hub" replace />} />
                          <Route path="/dashboard" element={<Navigate to="/reports" replace />} />

                          <Route path="*" element={<NotFound />} />
                        </Routes>
                      </Suspense>
                    </MainLayout>
                  </AuthGuard>
                }
              />
            </Routes>
          </Router>
        </SecurityProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
