import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  Blocks,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  SearchCheck,
  ShieldCheck,
  Vote,
  X,
} from 'lucide-react';
import type { AuthUser, RoutePath } from '../lib/types';
import { CivicLogoMark } from './Icons';

interface PublicLayoutProps {
  currentRoute: RoutePath;
  onNavigate: (route: RoutePath) => void;
  user: AuthUser | null;
  children: ReactNode;
}

export function PublicLayout({
  currentRoute,
  onNavigate,
  user,
  children,
}: PublicLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryActionRoute: RoutePath = user
    ? user.role === 'admin'
      ? '/admin'
      : '/dashboard'
    : '/register';
  const primaryActionLabel = user
    ? user.role === 'admin'
      ? 'Admin Console'
      : 'Voter Dashboard'
    : 'Register';

  const navItems: Array<{ label: string; route: RoutePath }> = [
    { label: 'Home', route: '/' },
    { label: 'Verify Vote', route: '/verify' },
    { label: 'Ledger', route: '/ledger' },
    { label: 'Results', route: '/results' },
    { label: 'Admin', route: '/admin/login' },
  ];

  const handleNav = (route: RoutePath) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#060B18] text-[#F8FAFC]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#060B18]/92 backdrop-blur-md border-b border-[#1E2D4A]">
        <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-md"
          >
            <CivicLogoMark className="w-5 h-5" />
            <span>CivicChain</span>
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            {navItems.map((item) => {
              const isActive = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    isActive
                      ? 'text-cyan-300 border-cyan-400'
                      : 'text-slate-300 border-transparent hover:text-white hover:border-slate-500'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav(primaryActionRoute)}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060B18]"
            >
              {primaryActionLabel}
            </button>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-200 hover:bg-[#131F3A] border border-[#1E2D4A]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#0B1325] border-b border-[#1E2D4A] px-6 py-4 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`block w-full text-left py-2.5 text-sm font-medium rounded-md ${
                  currentRoute === item.route ? 'text-cyan-300' : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-[#1E2D4A] flex gap-3">
              {!user && (
                <button
                  type="button"
                  onClick={() => handleNav('/login')}
                  className="flex-1 py-2.5 text-xs font-semibold text-white bg-[#131F3A] border border-[#2B3F66] rounded-lg"
                >
                  Voter Login
                </button>
              )}
              <button
                type="button"
                onClick={() => handleNav(primaryActionRoute)}
                className="flex-1 py-2.5 text-xs font-semibold text-[#060B18] bg-cyan-400 rounded-lg"
              >
                {primaryActionLabel}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#1E2D4A] bg-[#060B18]">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4 text-xs text-slate-400">
          <div className="space-y-1">
            <p className="font-display font-semibold text-slate-200">
              CivicChain — Blockchain-Based Secure Voting System
            </p>
            <p className="text-slate-400">
              Local SHA-256 simulation mode · Real-world deployment requires independent security audits and statutory safeguards.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-slate-400">
            <button type="button" onClick={() => onNavigate('/verify')} className="hover:text-cyan-300 transition-colors">
              Verify Transaction
            </button>
            <button type="button" onClick={() => onNavigate('/ledger')} className="hover:text-cyan-300 transition-colors">
              Blockchain Ledger
            </button>
            <button type="button" onClick={() => onNavigate('/results')} className="hover:text-cyan-300 transition-colors">
              Election Results
            </button>
            <button type="button" onClick={() => onNavigate('/login')} className="hover:text-cyan-300 transition-colors">
              Voter Login
            </button>
            <button type="button" onClick={() => onNavigate('/admin/login')} className="hover:text-cyan-300 transition-colors">
              Admin Login
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

interface WorkspaceLayoutProps {
  user: AuthUser;
  currentRoute: RoutePath;
  onNavigate: (route: RoutePath) => void;
  onLogout: () => void;
  pageTitle: string;
  breadcrumb: string;
  children: ReactNode;
  headerAction?: ReactNode;
}

export function WorkspaceLayout({
  user,
  currentRoute,
  onNavigate,
  onLogout,
  pageTitle,
  breadcrumb,
  children,
  headerAction,
}: WorkspaceLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const voterLinks: Array<{ label: string; route: RoutePath; icon: typeof LayoutDashboard }> = [
    { label: 'Voter Dashboard', route: '/dashboard', icon: LayoutDashboard },
    { label: 'Cast Vote', route: '/vote', icon: Vote },
    { label: 'Vote Confirmation', route: '/confirmation', icon: CheckCircle2 },
    { label: 'Verify Vote', route: '/verify', icon: SearchCheck },
    { label: 'Blockchain Ledger', route: '/ledger', icon: Blocks },
    { label: 'Election Results', route: '/results', icon: BarChart3 },
  ];

  const adminLinks: Array<{ label: string; route: RoutePath; icon: typeof LayoutDashboard }> = [
    { label: 'Admin Dashboard', route: '/admin', icon: ShieldCheck },
    { label: 'Manage Elections', route: '/admin/elections', icon: ClipboardList },
    { label: 'Election Results', route: '/results', icon: BarChart3 },
    { label: 'Blockchain Ledger', route: '/ledger', icon: Blocks },
    { label: 'Verify Vote', route: '/verify', icon: SearchCheck },
  ];

  const navLinks = user.role === 'admin' ? adminLinks : voterLinks;

  const handleNav = (route: RoutePath) => {
    setSidebarOpen(false);
    onNavigate(route);
  };

  return (
    <div className="min-h-screen flex bg-[#060B18] text-[#F8FAFC]">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0B1325] border-r border-[#1E2D4A] flex flex-col transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#1E2D4A] flex items-center justify-between">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <CivicLogoMark className="w-5 h-5" />
            <span>CivicChain</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          <p className="px-3 pb-2 text-xs font-medium text-slate-400">
            {user.role === 'admin' ? 'Administration' : 'Voter Portal'}
          </p>
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap ${
                  active
                    ? 'bg-[#131F3A] text-cyan-300 border border-[#2B3F66]'
                    : 'text-slate-300 border border-transparent hover:bg-[#131F3A]/60 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#1E2D4A] space-y-3">
          <div className="px-2">
            <p className="text-sm font-medium text-white truncate">{user.name}</p>
            <p className="text-xs text-slate-400 font-mono truncate">
              {user.voterId} · {user.role === 'admin' ? 'Administrator' : 'Voter'}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-[#131F3A] hover:bg-[#1A294B] border border-[#1E2D4A] rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-[#060B18]/92 backdrop-blur-md border-b border-[#1E2D4A] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-200 hover:bg-[#131F3A] border border-[#1E2D4A] shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-400 truncate">{breadcrumb}</p>
              <h1 className="text-base sm:text-lg font-display font-semibold text-white truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-amber-300/90 font-medium whitespace-nowrap">
              Local Simulation Mode
            </span>
            {headerAction}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
