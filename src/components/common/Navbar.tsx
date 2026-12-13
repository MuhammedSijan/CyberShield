import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Globe,
  MessageSquare,
  QrCode,
  FileSearch,
  KeyRound,
  Lock,
  Code2,
  FileBarChart2,
  Menu,
  X,
  LogOut,
  User as UserIcon,
  Settings,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../hooks/useToast';
import { CyberShieldLogo } from './CyberShieldLogo';

interface NavItem {
  code: string;
  name: string;
  path: string;
  icon: React.ReactNode;
}

const SIDEBAR_NAV_ITEMS: NavItem[] = [
  { code: '01', name: 'Security Hub', path: '/hub', icon: <LayoutDashboard className="h-[17px] w-[17px]" /> },
  { code: '02', name: 'URL Analyzer', path: '/url-analyzer', icon: <Globe className="h-[17px] w-[17px]" /> },
  { code: '03', name: 'Phishing Detector', path: '/phishing-detector', icon: <MessageSquare className="h-[17px] w-[17px]" /> },
  { code: '04', name: 'QR Safety Checker', path: '/qr-scanner', icon: <QrCode className="h-[17px] w-[17px]" /> },
  { code: '05', name: 'File Safety Analyzer', path: '/file-analyzer', icon: <FileSearch className="h-[17px] w-[17px]" /> },
  { code: '06', name: 'Password Checker', path: '/password-checker', icon: <KeyRound className="h-[17px] w-[17px]" /> },
  { code: '07', name: 'Password Generator', path: '/password-generator', icon: <Lock className="h-[17px] w-[17px]" /> },
  { code: '08', name: 'API Key & Secret Detector', path: '/secret-detector', icon: <Code2 className="h-[17px] w-[17px]" /> },
  { code: '09', name: 'Security Reports', path: '/reports', icon: <FileBarChart2 className="h-[17px] w-[17px]" /> },
];

interface SidebarNavProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({ collapsed = false, onNavigate }) => {
  const location = useLocation();

  const isActive = (path: string) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  return (
    <nav
      aria-label="Primary security navigation"
      className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto overflow-x-visible"
    >
      {!collapsed && (
        <div className="px-3 pb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#747982]">
          MODULES // TELEMETRY
        </div>
      )}

      {SIDEBAR_NAV_ITEMS.map((item) => {
        const active = isActive(item.path);
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={onNavigate}
            title={collapsed ? item.name : undefined}
            aria-label={item.name}
            aria-current={active ? 'page' : undefined}
            className={`group relative flex items-center ${
              collapsed ? 'justify-center px-2.5' : 'justify-between px-3'
            } py-2.5 rounded text-sm font-medium transition-colors border ${
              active
                ? 'bg-[#24272D] text-[#F2F2F3] border-[#A8A0C8]/50 font-semibold'
                : 'text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#1D2025] border-transparent'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`shrink-0 ${
                  active ? 'text-[#A8A0C8]' : 'text-[#747982] group-hover:text-[#F2F2F3]'
                }`}
              >
                {item.icon}
              </span>
              {!collapsed && <span className="truncate">{item.name}</span>}
            </div>

            {!collapsed && (
              <span
                className={`font-mono text-[10px] shrink-0 ${
                  active ? 'text-[#A8A0C8]' : 'text-[#747982]'
                }`}
              >
                {item.code}
              </span>
            )}

            {collapsed && (
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full ml-3 px-2.5 py-1.5 rounded border border-[#343840] bg-[#24272D] text-[#F2F2F3] text-xs font-medium whitespace-nowrap shadow-space-elevated z-50"
              >
                {item.name}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
};

interface NavbarProps {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ sidebarCollapsed, onToggleSidebar }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, guestMode, logout, profileSyncWarning } = useAuth();

  useEffect(() => {
    setDrawerOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const activeNav = SIDEBAR_NAV_ITEMS.find((item) => location.pathname.startsWith(item.path));
  const currentTitle =
    activeNav?.name ||
    (location.pathname === '/shield-ai'
      ? 'ShieldAI Workspace'
      : location.pathname === '/profile'
      ? 'Operator Profile'
      : location.pathname === '/settings'
      ? 'System Settings'
      : 'CyberShield');

  const displayName = guestMode
    ? 'Guest Analyst'
    : user?.displayName || user?.firstName || 'Analyst';

  const initials = guestMode
    ? 'G'
    : (user?.firstName?.charAt(0) || user?.email?.charAt(0) || 'U').toUpperCase();

  const userEmail = guestMode ? 'Temporary anonymous session' : user?.email || '';

  const handleLogout = async () => {
    setMenuOpen(false);
    setDrawerOpen(false);
    try {
      await logout();
      showToast('Signed Out', 'Your session has ended securely.', 'info');
      navigate('/auth', { replace: true });
    } catch {
      showToast('Sign Out Error', 'Could not complete sign out. Please try again.', 'danger');
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 h-16 border-b border-[#343840] bg-[#101114]/92 backdrop-blur-md">
        <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded border border-[#343840] bg-[#17191D] text-[#F2F2F3] hover:bg-[#24272D] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-2 rounded border border-[#343840] bg-[#17191D] text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D] transition-colors cursor-pointer"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>

            <Link to="/hub" className="lg:hidden flex items-center gap-2 shrink-0">
              <CyberShieldLogo size="sm" showText />
            </Link>

            <div className="hidden lg:flex items-center gap-3 min-w-0">
              {activeNav && (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded border border-[#343840] bg-[#17191D] text-[#A8A0C8]">
                  MOD_{activeNav.code}
                </span>
              )}
              <h1 className="font-display text-sm font-semibold text-[#F2F2F3] truncate">
                {currentTitle}
              </h1>
              {guestMode && (
                <span className="font-mono text-[11px] px-2.5 py-0.5 rounded bg-[#D9B16F]/10 border border-[#D9B16F]/35 text-[#D9B16F]">
                  GUEST_SESSION
                </span>
              )}
              {profileSyncWarning && (
                <span
                  title={profileSyncWarning}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#1D2025] border border-[#343840] text-xs text-[#A3A6AD]"
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-[#D9B16F]" />
                  <span>Local profile mode</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#343840] bg-[#17191D] hover:bg-[#24272D] text-xs font-medium text-[#A3A6AD] hover:text-[#F2F2F3] transition-colors"
            >
              <span>Public Site</span>
              <ExternalLink className="h-3 w-3" />
            </Link>

            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="User account menu"
                className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded border border-[#343840] bg-[#17191D] hover:border-[#A8A0C8]/50 hover:bg-[#24272D] transition-colors cursor-pointer"
              >
                {user?.photoURL && !guestMode ? (
                  <img
                    src={user.photoURL}
                    alt={displayName}
                    className="h-7 w-7 rounded object-cover border border-[#343840]"
                  />
                ) : (
                  <div className="h-7 w-7 rounded bg-[#24272D] border border-[#343840] text-[#A8A0C8] flex items-center justify-center font-mono text-xs font-semibold">
                    {initials}
                  </div>
                )}
                <span className="hidden sm:inline text-xs font-medium text-[#F2F2F3] max-w-[140px] truncate">
                  {displayName}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#747982] transition-transform ${
                    menuOpen ? 'rotate-180 text-[#A8A0C8]' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.12 }}
                    className="absolute right-0 mt-2 w-64 rounded border border-[#343840] bg-[#1D2025] shadow-space-elevated py-1.5 z-50 text-left"
                  >
                    <div className="px-4 py-2.5 border-b border-[#343840]">
                      <p className="text-sm font-semibold text-[#F2F2F3] truncate">{displayName}</p>
                      <p className="font-mono text-[11px] text-[#747982] truncate mt-0.5">{userEmail}</p>
                    </div>

                    <div className="py-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          navigate('/profile');
                        }}
                        className="w-full px-4 py-2 text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D] flex items-center gap-2.5 cursor-pointer transition-colors"
                      >
                        <UserIcon className="h-4 w-4 text-[#A8A0C8]" />
                        <span>Profile</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          navigate('/settings');
                        }}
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
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Responsive Mobile Navigation Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-40 bg-[#101114]/80 lg:hidden"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              aria-label="Mobile navigation drawer"
              className="fixed inset-y-0 left-0 z-50 w-72 bg-[#17191D] border-r border-[#343840] flex flex-col lg:hidden shadow-space-elevated"
            >
              <div className="h-16 px-4 flex items-center justify-between border-b border-[#343840]">
                <Link to="/hub" onClick={() => setDrawerOpen(false)}>
                  <CyberShieldLogo size="sm" showText />
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation drawer"
                  className="p-2 rounded text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <SidebarNav onNavigate={() => setDrawerOpen(false)} />

              <div className="p-3 border-t border-[#343840] space-y-1">
                <Link
                  to="/"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D]"
                >
                  <ExternalLink className="h-4 w-4 text-[#A8A0C8]" /> Public Overview
                </Link>
                <Link
                  to="/profile"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D]"
                >
                  <UserIcon className="h-4 w-4 text-[#A8A0C8]" /> Profile
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded text-sm font-medium text-[#A3A6AD] hover:text-[#F2F2F3] hover:bg-[#24272D]"
                >
                  <Settings className="h-4 w-4 text-[#A8A0C8]" /> Settings
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-sm font-semibold text-[#D97878] hover:bg-[#D97878]/10 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
