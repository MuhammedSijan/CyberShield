import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Shield, Menu, X, Sun, Moon, LogOut,
  User as UserIcon, Settings, ShieldAlert, ChevronDown
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../hooks/useToast';
import { motion, AnimatePresence } from 'framer-motion';

interface NavbarProps {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ theme, toggleTheme }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, guestMode, isAuthenticated, logout } = useAuth();

  // Scroll detection to maintain consistent navbar height with subtle backdrop elevation
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close menus on route navigation
  useEffect(() => {
    setIsOpen(false);
    setShowDropdown(false);
  }, [location.pathname]);

  // Click outside listener for profile dropdown
  useEffect(() => {
    const clickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', clickOutside);
    return () => document.removeEventListener('mousedown', clickOutside);
  }, []);

  const navLinks = [
    { name: 'Home', path: '/home' },
    { name: 'Security Hub', path: '/hub' },
    { name: 'Security Reports', path: '/dashboard' },
    { name: 'About', path: '/about' },
    { name: 'Contact', path: '/contact' },
  ];

  const isActive = (path: string) => {
    if (path === '/home') {
      return location.pathname === '/home';
    }
    return location.pathname.startsWith(path);
  };

  const handleLogoutAction = async () => {
    setShowDropdown(false);
    await logout();
    showToast('Logged Out', 'Your session has ended successfully.', 'info');
    navigate('/auth');
  };

  // Derive dynamic user display details (never hardcoded)
  const displayName = guestMode
    ? 'Guest User'
    : user?.firstName
      ? `${user.firstName}${user.lastName ? ` ${user.lastName.charAt(0)}.` : ''}`
      : 'Authenticated User';

  const userInitials = guestMode
    ? 'G'
    : user?.firstName
      ? user.firstName.charAt(0).toUpperCase()
      : 'U';

  const userEmail = guestMode ? 'Local sandbox session' : user?.email || 'Authenticated Account';

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-200 border-b ${
        isScrolled
          ? 'h-14 bg-white/95 dark:bg-[#0B1020]/95 backdrop-blur-md border-slate-200 dark:border-[#27354D] shadow-sm shadow-slate-950/5'
          : 'h-16 bg-white/80 dark:bg-[#0B1020]/80 backdrop-blur-sm border-slate-200/80 dark:border-[#27354D]/80'
      }`}
    >
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        {/* Brand Logo */}
        <Link to="/home" className="flex items-center gap-2.5 group shrink-0">
          <div className="p-1.5 bg-primary/10 rounded-lg group-hover:bg-primary/20 transition-colors border border-primary/20">
            <Shield className="h-5 w-5 text-primary" />
          </div>
          <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-[#F5F7FC]">
            Cyber<span className="text-primary font-extrabold">Shield</span>
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-1 lg:gap-2">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              className={`px-3 py-1.5 rounded-lg text-xs lg:text-sm font-medium transition-colors relative ${
                isActive(link.path)
                  ? 'text-primary font-semibold'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#A7B3C8] dark:hover:text-[#F5F7FC]'
              }`}
            >
              {link.name}
              {isActive(link.path) && (
                <motion.span
                  layoutId="activeNavIndicator"
                  className="absolute bottom-0 left-2 right-2 h-0.5 bg-primary rounded-full"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
            </Link>
          ))}
        </nav>

        {/* Right Action Cluster */}
        <div className="hidden md:flex items-center gap-3">
          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg border border-slate-200 dark:border-[#27354D] hover:bg-slate-100 dark:hover:bg-[#172238] text-slate-600 dark:text-[#A7B3C8] transition-colors cursor-pointer"
            aria-label="Toggle Theme"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4 text-slate-700" />}
          </button>

          {/* Quick Action: Start Scan */}
          <Link
            to="/hub"
            className="px-3.5 py-1.5 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-lg transition-colors shadow-xs"
          >
            Security Hub
          </Link>

          {/* User Profile Component & Compact Dropdown */}
          {isAuthenticated && (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setShowDropdown(!showDropdown)}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border border-slate-200 dark:border-[#27354D] hover:border-primary/50 dark:hover:border-primary/50 bg-slate-50/50 dark:bg-[#111A2E] text-slate-800 dark:text-[#F5F7FC] transition-all cursor-pointer group"
                aria-expanded={showDropdown}
                aria-label="User profile menu"
              >
                {/* 32-34px Compact Circular Avatar */}
                {user?.photoURL && !guestMode ? (
                  <img
                    src={user.photoURL}
                    alt={displayName}
                    className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-[#27354D]"
                  />
                ) : (
                  <div className="h-8 w-8 rounded-full bg-primary/10 border border-primary/30 text-primary flex items-center justify-center font-bold text-xs select-none">
                    {userInitials}
                  </div>
                )}

                {/* Truncated Name (Prevents layout overflow on long names) */}
                <span className="text-xs font-semibold max-w-[110px] truncate text-left">
                  {displayName}
                </span>

                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 group-hover:text-primary transition-transform duration-200 ${
                    showDropdown ? 'rotate-180 text-primary' : ''
                  }`}
                />
              </button>

              {/* Compact Profile Dropdown Menu */}
              <AnimatePresence>
                {showDropdown && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.12 }}
                    className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 dark:border-[#27354D] shadow-lg bg-white dark:bg-[#111A2E] py-1.5 z-50 text-left"
                  >
                    {/* User Summary Header */}
                    <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-[#172238] flex items-center gap-2.5">
                      {user?.photoURL && !guestMode ? (
                        <img
                          src={user.photoURL}
                          alt={displayName}
                          className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-[#27354D] shrink-0"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-primary/10 border border-primary/30 text-primary flex items-center justify-center font-bold text-xs shrink-0 select-none">
                          {userInitials}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-[#F5F7FC] truncate">
                          {displayName}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-[#A7B3C8] truncate">
                          {userEmail}
                        </p>
                      </div>
                    </div>

                    {/* Navigation Items */}
                    <div className="py-1">
                      <button
                        onClick={() => {
                          setShowDropdown(false);
                          navigate('/profile');
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-[#A7B3C8] hover:text-slate-900 dark:hover:text-[#F5F7FC] hover:bg-slate-50 dark:hover:bg-[#172238] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <UserIcon className="h-3.5 w-3.5 text-primary" />
                        <span>Profile Identity</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowDropdown(false);
                          navigate('/settings');
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-[#A7B3C8] hover:text-slate-900 dark:hover:text-[#F5F7FC] hover:bg-slate-50 dark:hover:bg-[#172238] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Settings className="h-3.5 w-3.5 text-primary" />
                        <span>Account Settings</span>
                      </button>

                      <button
                        onClick={() => {
                          setShowDropdown(false);
                          navigate('/dashboard');
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-[#A7B3C8] hover:text-slate-900 dark:hover:text-[#F5F7FC] hover:bg-slate-50 dark:hover:bg-[#172238] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <ShieldAlert className="h-3.5 w-3.5 text-primary" />
                        <span>Security Reports</span>
                      </button>
                    </div>

                    <div className="h-px bg-slate-100 dark:bg-[#172238] my-1" />

                    {/* Sign Out Button */}
                    <button
                      onClick={handleLogoutAction}
                      className="w-full text-left px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-[#F87171] hover:bg-rose-50 dark:hover:bg-rose-950/20 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Mobile Navigation Header Controls */}
        <div className="md:hidden flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg border border-slate-200 dark:border-[#27354D] text-slate-600 dark:text-[#A7B3C8]"
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-2 rounded-lg text-slate-700 dark:text-[#F5F7FC] hover:bg-slate-100 dark:hover:bg-[#172238] focus:outline-none transition-colors"
            aria-label="Toggle Menu"
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white dark:bg-[#0B1020] border-b border-slate-200 dark:border-[#27354D] px-4 py-3 shadow-xl overflow-hidden text-left"
          >
            {/* Authenticated user preview in mobile */}
            {isAuthenticated && (
              <div className="p-3 mb-2 rounded-xl bg-slate-50 dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] flex items-center gap-3">
                {user?.photoURL && !guestMode ? (
                  <img
                    src={user.photoURL}
                    alt={displayName}
                    className="h-9 w-9 rounded-full object-cover border border-slate-200 dark:border-[#27354D]"
                  />
                ) : (
                  <div className="h-9 w-9 rounded-full bg-primary/10 border border-primary/30 text-primary flex items-center justify-center font-bold text-xs select-none">
                    {userInitials}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-[#F5F7FC] truncate">
                    {displayName}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-[#A7B3C8] truncate">
                    {userEmail}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-col space-y-1">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive(link.path)
                      ? 'bg-primary/10 text-primary font-bold'
                      : 'text-slate-700 dark:text-[#A7B3C8] hover:bg-slate-100 dark:hover:bg-[#172238]'
                  }`}
                >
                  {link.name}
                </Link>
              ))}

              {isAuthenticated && (
                <>
                  <div className="h-px bg-slate-100 dark:bg-[#27354D] my-1" />
                  <Link
                    to="/profile"
                    className="px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-[#A7B3C8] hover:bg-slate-100 dark:hover:bg-[#172238] flex items-center gap-2"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-primary" /> Profile Identity
                  </Link>
                  <Link
                    to="/settings"
                    className="px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-[#A7B3C8] hover:bg-slate-100 dark:hover:bg-[#172238] flex items-center gap-2"
                  >
                    <Settings className="h-3.5 w-3.5 text-primary" /> Settings
                  </Link>
                  <button
                    onClick={handleLogoutAction}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 dark:text-[#F87171] hover:bg-rose-50 dark:hover:bg-rose-950/20 flex items-center gap-2"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out Session
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
