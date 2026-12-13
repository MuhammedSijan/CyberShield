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
      <div className="min-h-screen bg-[#F8FAF8] flex flex-col items-center justify-center text-center space-y-4 px-4">
        <div className="p-4 bg-white rounded-2xl border border-[#E3E9E3] shadow-cs-sm animate-pulse">
          <CyberShieldLogo size="lg" />
        </div>
        <div className="space-y-1">
          <p className="font-display text-sm font-bold tracking-wide text-[#202A24] uppercase">
            Verifying Session
          </p>
          <p className="text-xs text-[#68736C]">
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
