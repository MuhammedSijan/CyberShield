import React from 'react';
import { Link } from 'react-router-dom';
import { CyberShieldLogo } from './CyberShieldLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="relative z-10 border-t border-[#343840] bg-[#101114] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#747982]">
        <div className="flex items-center gap-3">
          <CyberShieldLogo size="sm" showText />
          <span className="hidden sm:inline text-[#343840]">|</span>
          <span className="font-mono uppercase tracking-wider text-[11px]">
            Evidence-Based Security Telemetry
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-5 font-medium">
          <Link to="/hub" className="hover:text-[#F2F2F3] transition-colors">
            Security Hub
          </Link>
          <Link to="/reports" className="hover:text-[#F2F2F3] transition-colors">
            Security Reports
          </Link>
          <Link to="/" className="hover:text-[#F2F2F3] transition-colors">
            Public Overview
          </Link>
          <span className="font-mono text-[11px]">© {new Date().getFullYear()} CYBERSHIELD</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
