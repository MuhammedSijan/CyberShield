import React from 'react';
import { Link } from 'react-router-dom';
import { CyberShieldLogo } from './CyberShieldLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-cs-border bg-cs-surface/75 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-cs-inkMuted">
        <div className="flex items-center gap-2.5">
          <CyberShieldLogo size="sm" showText />
          <span>• Evidence-Based Security Analysis</span>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-semibold">
          <Link to="/hub" className="hover:text-cs-cobalt transition-colors">
            Security Hub
          </Link>
          <Link to="/reports" className="hover:text-cs-cobalt transition-colors">
            Security Reports
          </Link>
          <Link to="/" className="hover:text-cs-cobalt transition-colors">
            Public Overview
          </Link>
          <span>© {new Date().getFullYear()} CyberShield</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
