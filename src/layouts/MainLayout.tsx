import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { Navbar, SidebarNav } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';
import { FloatingShieldAI } from '../components/common/FloatingShieldAI';

export const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('cs_sidebar_collapsed') === 'true';
  });

  const [reduceMotion, setReduceMotion] = useState(() => {
    return localStorage.getItem('cfg_motion') === 'true';
  });

  const location = useLocation();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('light');
    root.classList.remove('dark');
    localStorage.setItem('theme', 'light');
  }, []);

  useEffect(() => {
    const handleSettingsUpdate = () => {
      setReduceMotion(localStorage.getItem('cfg_motion') === 'true');
    };
    window.addEventListener('storage', handleSettingsUpdate);
    window.addEventListener('settings-update', handleSettingsUpdate);
    return () => {
      window.removeEventListener('storage', handleSettingsUpdate);
      window.removeEventListener('settings-update', handleSettingsUpdate);
    };
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('cs_sidebar_collapsed', String(next));
      return next;
    });
  };

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <div className="min-h-screen flex bg-[#F8FAF8] text-[#202A24]">
        {/* Collapsible Desktop Sidebar */}
        <motion.aside
          initial={false}
          animate={{ width: sidebarCollapsed ? 76 : 256 }}
          transition={{ duration: 0.2, ease: 'easeInOut' }}
          className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E3E9E3] bg-white z-30 overflow-visible"
        >
          <div
            className={`h-16 flex items-center border-b border-[#E3E9E3] shrink-0 ${
              sidebarCollapsed ? 'justify-center px-2' : 'px-4'
            }`}
          >
            <Link to="/hub" className="flex items-center gap-2.5" aria-label="CyberShield Security Hub">
              <CyberShieldLogo size="sm" showText={!sidebarCollapsed} />
            </Link>
          </div>

          <SidebarNav collapsed={sidebarCollapsed} />

          <div
            className={`p-3.5 border-t border-[#E3E9E3] text-xs font-medium text-[#68736C] ${
              sidebarCollapsed ? 'text-center' : ''
            }`}
          >
            {sidebarCollapsed ? 'Local' : 'Local-First • AI-Assisted'}
          </div>
        </motion.aside>

        {/* Main Workspace Container */}
        <div
          className={`flex-1 flex flex-col min-h-screen min-w-0 transition-[padding] duration-200 ${
            sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
          }`}
        >
          <Navbar sidebarCollapsed={sidebarCollapsed} onToggleSidebar={toggleSidebar} />

          <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-24">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </main>

          <Footer />
        </div>

        {/* Persistent Floating ShieldAI Assistant */}
        <FloatingShieldAI />
      </div>
    </MotionConfig>
  );
};
