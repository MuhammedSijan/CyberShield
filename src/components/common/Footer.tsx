import React from 'react';
import { Link } from 'react-router-dom';
import { CyberShieldLogo } from './CyberShieldLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-[#E3E9E3] bg-white mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-[#68736C]">
        <div className="flex items-center gap-3">
          <CyberShieldLogo size="sm" showText />
          <span className="hidden sm:inline text-[#E3E9E3]">|</span>
          <span>Evidence-Based Security Analysis</span>
        </div>

        <div className="flex flex-wrap items-center gap-5 font-medium">
          <Link to="/hub" className="hover:text-[#477B60] transition-colors">
            Security Hub
          </Link>
          <Link to="/reports" className="hover:text-[#477B60] transition-colors">
            Security Reports
          </Link>
          <Link to="/" className="hover:text-[#477B60] transition-colors">
            Public Overview
          </Link>
          <span className="text-[#68736C]">© {new Date().getFullYear()} CyberShield</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
