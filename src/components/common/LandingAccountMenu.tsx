import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { User, Settings, LogOut, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../hooks/useToast';

export const LandingAccountMenu: React.FC = () => {
  const { isAuthenticated, user, guestMode, logout } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
    );
    if (items.length === 0) return;

    const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(currentIdx + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(currentIdx - 1 + items.length) % items.length]?.focus();
    }
  };

  const handleNavigate = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  const handleLogout = async () => {
    setOpen(false);
    try {
      await logout();
      showToast('Signed Out', 'Your session has ended securely.', 'info');
    } catch {
      showToast('Sign Out Error', 'Could not complete sign out. Please try again.', 'danger');
    }
  };

  const accountName = user?.displayName || user?.firstName || 'Account';

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Account menu"
        aria-expanded={open}
        aria-haspopup="menu"
        className="h-9 w-9 rounded border border-[#343840] bg-[#17191D] hover:border-[#A8A0C8]/55 hover:bg-[#24272D] text-[#A3A6AD] hover:text-[#F2F2F3] flex items-center justify-center transition-colors cursor-pointer"
      >
        <User className="h-4 w-4" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Account actions"
            onKeyDown={handleMenuKeyDown}
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            className="absolute right-0 mt-2 w-60 rounded border border-[#343840] bg-[#1D2025] shadow-space-elevated py-1.5 z-50 text-left"
          >
            {isAuthenticated && !guestMode ? (
              <>
                <div className="px-4 py-2.5 border-b border-[#343840]">
                  <p className="text-sm font-semibold text-[#F2F2F3] truncate">{accountName}</p>
                  {user?.email && (
                    <p className="font-mono text-[11px] text-[#747982] truncate mt-0.5">
                      {user.email}
                    </p>
                  )}
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNavigate('/profile')}
                    className="w-full px-4 py-2 text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D] flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <User className="h-4 w-4 text-[#A8A0C8]" />
                    <span>Profile</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNavigate('/settings')}
                    className="w-full px-4 py-2 text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D] flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <Settings className="h-4 w-4 text-[#A8A0C8]" />
                    <span>Settings</span>
                  </button>
                </div>

                <div className="h-px bg-[#343840] my-1" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="w-full px-4 py-2 text-sm font-semibold text-[#D97878] hover:bg-[#D97878]/10 flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : isAuthenticated && guestMode ? (
              <>
                <div className="px-4 py-2.5 border-b border-[#343840]">
                  <p className="text-sm font-semibold text-[#F2F2F3]">Guest Session</p>
                  <p className="font-mono text-[11px] text-[#747982] mt-0.5">
                    Temporary anonymous session
                  </p>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNavigate('/auth')}
                    className="w-full px-4 py-2 text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D] flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <LogIn className="h-4 w-4 text-[#A8A0C8]" />
                    <span>Sign In</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full px-4 py-2 text-sm font-semibold text-[#D97878] hover:bg-[#D97878]/10 flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>End Guest Session</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="py-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleNavigate('/auth')}
                  className="w-full px-4 py-2 text-sm font-medium text-[#F2F2F3] hover:bg-[#24272D] flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <LogIn className="h-4 w-4 text-[#A8A0C8]" />
                  <span>Sign In</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
