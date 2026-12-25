import React, { useState } from 'react';
import { X, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../lib/types';

export const AuthPromptModal: React.FC = () => {
  const { showAuthModal, closeAuthModal, login, register, authError, clearAuthError } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [rollNumber, setRollNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!showAuthModal) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          rollNumber: rollNumber.trim(),
        });
      }
      setPassword('');
    } catch {
      // authError is already set in AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/45 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-ink-200 bg-white p-6 shadow-elevated">
        <button
          onClick={() => {
            clearAuthError();
            closeAuthModal();
          }}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
          aria-label="Close sign-in modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-ink-900">
              {mode === 'login' ? 'Sign in to IdeaGuard' : 'Create IdeaGuard Account'}
            </h2>
            <p className="text-xs text-ink-500">
              {mode === 'login'
                ? 'Access your course forms, submissions, or review queue'
                : 'Choose your academic role to get started'}
            </p>
          </div>
        </div>

        {/* Mode Toggle */}
        <div className="mb-4 grid grid-cols-2 rounded-xl border border-ink-200 bg-ink-50 p-1">
          <button
            type="button"
            onClick={() => {
              clearAuthError();
              setMode('login');
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === 'login' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              clearAuthError();
              setMode('register');
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === 'register' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-600'
            }`}
          >
            Sign Up
          </button>
        </div>

        {authError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{authError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-ink-700">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dr. Meera Nair"
                  className="ig-input mt-1 py-2 text-sm"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-ink-700">Role</span>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {([
                    { value: 'STUDENT', label: 'Student' },
                    { value: 'CR', label: 'Class Rep' },
                    { value: 'PROFESSOR', label: 'Professor' },
                  ] as { value: UserRole; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRole(opt.value)}
                      className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                        role === opt.value
                          ? 'border-brand-700 bg-brand-50 text-brand-800'
                          : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-ink-700">
              Email Address
            </label>
            <input
              id="auth-email"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@campus.edu"
              className="ig-input mt-1 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-ink-700">
              Password
            </label>
            <input
              id="auth-password"
              required
              minLength={6}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="ig-input mt-1 py-2 text-sm"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-roll" className="block text-xs font-semibold text-ink-700">
                Roll Number / Faculty ID (optional)
              </label>
              <input
                id="auth-roll"
                type="text"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. CS22B014"
                className="ig-input mt-1 py-2 text-sm"
              />
            </div>
          )}

          <button
            id="modal-auth-submit-btn"
            type="submit"
            disabled={submitting}
            className="ig-btn-primary mt-2 w-full py-2.5"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-4 rounded-xl border border-ink-200 bg-ink-50 p-3 text-[11px] leading-relaxed text-ink-600">
            <p className="font-semibold text-ink-800">Seeded test accounts (password: <code>Password123!</code>):</p>
            <p className="mt-1 font-mono text-[10px]">
              professor@campus.edu · cr@campus.edu · ananya@campus.edu
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
