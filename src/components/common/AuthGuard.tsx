import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { CyberShieldLogo } from './CyberShieldLogo';

interface AuthGuardProps {
  children: React.ReactNode;
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-cs-bg flex flex-col items-center justify-center text-center space-y-4">
        <div className="p-4 bg-cs-surface rounded-2xl border border-cs-border shadow-cs-sm animate-pulse">
          <CyberShieldLogo size="lg" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-bold tracking-widest text-cs-ink uppercase">
            Verifying Session
          </p>
          <p className="text-[11px] text-cs-inkMuted">
            Checking Firebase authentication state...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};
