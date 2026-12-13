import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export const NotFound: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center py-20 space-y-5">
      <div className="p-4 bg-cs-coral/15 rounded-2xl border border-cs-coral/40 text-cs-coral">
        <ShieldAlert className="h-10 w-10" />
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        <h2 className="font-display text-2xl font-extrabold text-cs-ink tracking-tight">
          Page Not Found (404)
        </h2>
        <p className="text-cs-inkMuted text-xs sm:text-sm leading-relaxed">
          The requested CyberShield route does not exist. Return to the Security Hub to access all security tools.
        </p>
      </div>

      <Link
        to="/hub"
        className="px-5 py-2.5 bg-cs-cobalt hover:bg-cs-cobaltHover text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5"
      >
        <ArrowLeft className="h-4 w-4" /> Return to Security Hub
      </Link>
    </div>
  );
};

export default NotFound;
