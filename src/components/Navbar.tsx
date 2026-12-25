import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, LogOut, Menu, X, ChevronDown, LayoutDashboard, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../lib/types';

const ROLE_LABELS: Record<UserRole, { label: string; style: string }> = {
  PROFESSOR: { label: 'Professor', style: 'bg-blue-50 text-blue-800 border-blue-200' },
  CR: { label: 'Class Rep', style: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  STUDENT: { label: 'Student', style: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
};

export const Navbar: React.FC = () => {
  const { user, openAuthModal, logOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isStaff = user?.role === 'PROFESSOR' || user?.role === 'CR';

  return (
    <header className="sticky top-0 z-40 border-b border-ink-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-extrabold tracking-tight text-ink-900">IdeaGuard</span>
            <span className="hidden text-[11px] font-medium leading-none text-ink-500 sm:block">
              Academic Originality Check
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <Link
                to="/dashboard"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  location.pathname === '/dashboard'
                    ? 'bg-ink-100 text-ink-900'
                    : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900'
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>
              {isStaff && (
                <Link to="/forms/new" className="ig-btn-primary py-2">
                  <Plus className="h-4 w-4" />
                  Create Form
                </Link>
              )}

              <div className="relative ml-2">
                <button
                  id="user-menu-button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-xl border border-ink-200 bg-white px-2.5 py-1.5 text-sm font-medium text-ink-800 transition hover:bg-ink-50"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold text-brand-800">
                    {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div className="flex flex-col items-start text-left">
                    <span className="max-w-[130px] truncate text-xs font-semibold leading-tight text-ink-900">
                      {user.name}
                    </span>
                    <span className="text-[10px] font-medium leading-tight text-ink-500">
                      {ROLE_LABELS[user.role].label}
                    </span>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-ink-400" />
                </button>

                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 z-20 mt-2 w-60 rounded-xl border border-ink-200 bg-white p-2 shadow-elevated">
                      <div className="border-b border-ink-100 px-2.5 pb-2 pt-1">
                        <p className="truncate text-xs font-semibold text-ink-900">{user.name}</p>
                        <p className="truncate text-[11px] text-ink-500">{user.email}</p>
                        <span
                          className={`mt-1.5 inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${ROLE_LABELS[user.role].style}`}
                        >
                          {ROLE_LABELS[user.role].label}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          logOut();
                          navigate('/');
                        }}
                        className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <button id="nav-sign-in-btn" onClick={openAuthModal} className="ig-btn-primary">
              Sign In
            </button>
          )}
        </nav>

        <button
          className="rounded-lg p-2 text-ink-600 hover:bg-ink-100 md:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-ink-200 bg-white px-4 pb-4 pt-3 md:hidden">
          {user ? (
            <div className="space-y-2">
              <div className="rounded-lg bg-ink-50 px-3 py-2">
                <p className="text-sm font-semibold text-ink-900">{user.name}</p>
                <p className="text-xs text-ink-500">
                  {user.email} · {ROLE_LABELS[user.role].label}
                </p>
              </div>
              <Link
                to="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-ink-800 hover:bg-ink-50"
              >
                Dashboard
              </Link>
              {isStaff && (
                <Link
                  to="/forms/new"
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg bg-brand-700 px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  + Create Form
                </Link>
              )}
              <button
                onClick={() => {
                  setMobileOpen(false);
                  logOut();
                  navigate('/');
                }}
                className="w-full rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setMobileOpen(false);
                openAuthModal();
              }}
              className="ig-btn-primary w-full"
            >
              Sign In
            </button>
          )}
        </div>
      )}
    </header>
  );
};
