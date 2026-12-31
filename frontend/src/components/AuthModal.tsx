import React, { useState } from 'react';
import { LogOut, ShieldCheck, UserCheck, X } from 'lucide-react';
import { api, setAuthToken } from '../lib/api';
import type { User } from '../types';
import { Button } from './ui/Primitives';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: User | null;
  isAuthenticated: boolean;
  onAuthChanged: () => void;
  onToast: (title: string, description?: string, tone?: 'info' | 'success' | 'error') => void;
}

export function AuthModal({
  open,
  onClose,
  currentUser,
  isAuthenticated,
  onAuthChanged,
  onToast,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('demo@tenderscope.ai');
  const [password, setPassword] = useState('DemoPass123!');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await api.register(fullName, email, password)
          : await api.login(email, password);
      setAuthToken(res.access_token);
      onAuthChanged();
      onToast(
        mode === 'register' ? 'Account created & signed in' : 'Signed in',
        `Workspace scoped to ${res.user.email}`,
        'success'
      );
      onClose();
    } catch (err: any) {
      onToast('Authentication failed', err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    onAuthChanged();
    onToast('Signed out', 'Switched back to Demo Analyst workspace');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#0D1320]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-blue-600">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Workspace Account</h2>
              <p className="text-[11px] text-slate-500">Multi-tenant JWT workspace isolation</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {currentUser && (
          <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">{currentUser.full_name}</div>
                <div className="text-slate-500">{currentUser.email}</div>
              </div>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                {isAuthenticated ? 'JWT Active' : 'Demo Session'}
              </span>
            </div>
            {isAuthenticated && (
              <Button variant="secondary" size="sm" onClick={handleSignOut} className="mt-3 w-full">
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            )}
          </div>
        )}

        <div className="flex gap-1 rounded-lg bg-slate-100 p-1 mb-4 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium cursor-pointer ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white' : 'text-slate-500'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setEmail('');
              setPassword('');
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-500'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
              Work Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>Each account has isolated saved tenders, lists, alerts, and business profile.</span>
          </div>

          <Button type="submit" variant="primary" size="md" className="w-full" disabled={submitting}>
            {submitting ? 'Authenticating…' : mode === 'register' ? 'Create Isolated Workspace' : 'Sign In'}
          </Button>
        </form>
      </div>
    </div>
  );
}
