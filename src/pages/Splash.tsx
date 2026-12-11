import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Splash: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, loading } = useAuth();

  useEffect(() => {
    if (loading) return;

    // Immediately route without artificial splash delay
    if (isAuthenticated) {
      navigate('/home', { replace: true });
    } else {
      navigate('/auth', { replace: true });
    }
  }, [navigate, isAuthenticated, loading]);

  return (
    <div className="fixed inset-0 bg-[#0B1020] z-50 flex flex-col items-center justify-center text-center space-y-4">
      <div className="p-4 bg-primary/10 rounded-2xl border border-primary/20 shadow-xl shadow-primary/10 flex items-center justify-center">
        <Shield className="h-10 w-10 text-primary animate-pulse" />
      </div>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-white leading-none">
          Cyber<span className="text-primary font-extrabold">Shield</span>
        </h1>
        <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase pt-1">
          Loading Security Sandbox...
        </p>
      </div>
    </div>
  );
};

export default Splash;
