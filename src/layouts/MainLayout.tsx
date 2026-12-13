import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { Navbar, SidebarNav } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';
import { FloatingShieldAI } from '../components/common/FloatingShieldAI';
import { useAuth } from '../context/AuthContext';

export const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('cs_sidebar_collapsed') === 'true';
  });

  const [reduceMotion, setReduceMotion] = useState(() => {
    return localStorage.getItem('cfg_motion') === 'true';
  });

  const location = useLocation();

  useEffect(() => {
    if (user?.preferences?.theme && user.preferences.theme !== 'system') {
      setTheme(user.preferences.theme);
    }
  }, [user?.preferences?.theme]);

  useEffect(() => {
    localStorage.setItem('theme', theme);
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    const handleSettingsUpdate = () => {
      setReduceMotion(localStorage.getItem('cfg_motion') === 'true');
      const storedTheme = localStorage.getItem('theme');
      if (storedTheme === 'light' || storedTheme === 'dark') {
        setTheme(storedTheme);
      }
    };
    window.addEventListener('storage', handleSettingsUpdate);
    window.addEventListener('settings-update', handleSettingsUpdate);
    return () => {
      window.removeEventListener('storage', handleSettingsUpdate);
      window.removeEventListener('settings-update', handleSettingsUpdate);
    };
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('cs_sidebar_collapsed', String(next));
      return next;
    });
  };

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <div className="min-h-screen flex bg-cs-bg text-cs-ink transition-colors">
        {/* Collapsible Desktop Sidebar */}
        <motion.aside
          initial={false}
          animate={{ width: sidebarCollapsed ? 76 : 256 }}
          transition={{ duration: 0.2, ease: 'easeInOut' }}
          className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-cs-border bg-cs-surface z-30 overflow-visible"
        >
          <div
            className={`h-16 flex items-center border-b border-cs-border shrink-0 ${
              sidebarCollapsed ? 'justify-center px-2' : 'px-4'
            }`}
          >
            <Link to="/hub" className="flex items-center gap-2.5" aria-label="CyberShield Security Hub">
              <CyberShieldLogo size="sm" showText={!sidebarCollapsed} />
            </Link>
          </div>

          <SidebarNav collapsed={sidebarCollapsed} />

          <div
            className={`px-3 py-3 border-t border-cs-border text-[11px] font-medium text-cs-inkMuted ${
              sidebarCollapsed ? 'text-center' : 'px-4'
            }`}
          >
            {sidebarCollapsed ? 'Local' : 'AI-Assisted • Local-First'}
          </div>
        </motion.aside>

        {/* Main Content Column — Automatically expands when sidebar collapses */}
        <div
          className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ease-in-out ${
            sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
          }`}
        >
          <Navbar
            theme={theme}
            toggleTheme={toggleTheme}
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={toggleSidebar}
          />

          <main className="flex-1 flex flex-col w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
                className="flex-1 flex flex-col w-full"
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </main>

          <Footer />
        </div>

        {/* Floating ShieldAI Assistant (always accessible across authenticated pages) */}
        <FloatingShieldAI />
      </div>
    </MotionConfig>
  );
};
