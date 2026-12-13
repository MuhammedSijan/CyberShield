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
      <div className="min-h-screen bg-[#101114] flex flex-col items-center justify-center text-center space-y-5 px-4">
        <div className="p-5 cs-hud-frame animate-pulse">
          <CyberShieldLogo size="lg" />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono text-xs tracking-[0.22em] text-[#F2F2F3] uppercase">
            AUTHENTICATING // SESSION CHECK
          </p>
          <p className="text-xs text-[#747982]">
            Verifying Firebase identity credentials...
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
