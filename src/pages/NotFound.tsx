import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export const NotFound: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center py-20 space-y-5">
      <div className="p-4 bg-[#D97878]/10 rounded border border-[#D97878]/40 text-[#D97878]">
        <ShieldAlert className="h-9 w-9" />
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#747982] block">
          ERR // 404 NOT FOUND
        </span>
        <h2 className="font-display text-3xl font-bold text-[#F2F2F3] tracking-tight">
          Telemetry Route Unavailable
        </h2>
        <p className="text-[#A3A6AD] text-sm leading-relaxed">
          The requested CyberShield route does not exist. Return to the Security Hub to access active security modules.
        </p>
      </div>

      <Link
        to="/hub"
        className="h-10 px-5 bg-[#F2F2F3] hover:bg-white text-[#101114] text-sm font-semibold rounded transition-colors inline-flex items-center gap-2"
      >
        <ArrowLeft className="h-4 w-4" /> Return to Security Hub
      </Link>
    </div>
  );
};

export default NotFound;
