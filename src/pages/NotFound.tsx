import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export const NotFound: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center py-20 space-y-5">
      <div className="p-4 bg-[#FDF0F0] rounded-2xl border border-[#D65C5C]/35 text-[#D65C5C]">
        <ShieldAlert className="h-10 w-10" />
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
          Page Not Found (404)
        </h2>
        <p className="text-[#68736C] text-sm leading-relaxed">
          The requested CyberShield route does not exist. Return to the Security Hub to access all security tools.
        </p>
      </div>

      <Link
        to="/hub"
        className="h-11 px-5 bg-[#477B60] hover:bg-[#3A664F] text-white text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2"
      >
        <ArrowLeft className="h-4 w-4" /> Return to Security Hub
      </Link>
    </div>
  );
};

export default NotFound;
