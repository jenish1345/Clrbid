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
        mode === 'register' ? 'Account created' : 'Signed in',
        `Workspace isolated for ${res.user.email}`,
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
    onToast('Signed out', 'Returned to Demo Analyst session');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/35" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-lg border border-[#E3E0D7] bg-white p-5 shadow-2xl dark:border-[#2A2E37] dark:bg-[#111317]">
        <div className="flex items-center justify-between pb-4 border-b border-[#E3E0D7] dark:border-[#22252D]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0F4C3A] text-[#F6F5F1]">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">Clrbid Account</h2>
              <p className="text-[11px] text-[#888B93]">Isolated JWT workspace for pipelines &amp; alerts</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {currentUser && (
          <div className="my-4 rounded-md border border-[#E3E0D7] bg-[#FBFBF9] p-3 text-xs dark:border-[#252830] dark:bg-[#16191F]">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-[#141517] dark:text-[#F3F2EE]">{currentUser.full_name}</div>
                <div className="text-[#5C5F66] dark:text-[#9A9EA8]">{currentUser.email}</div>
              </div>
              <span className="rounded border border-[#C2DFD5] bg-[#EAF3F0] px-2 py-0.5 text-[10px] font-medium text-[#0F4C3A] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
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

        <div className="flex border-b border-[#E3E0D7] dark:border-[#22252D] mb-4">
          {(['login', 'register'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                if (tab === 'register') {
                  setEmail('');
                  setPassword('');
                }
              }}
              className={`flex-1 pb-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                mode === tab
                  ? 'border-[#0F4C3A] text-[#0F4C3A] dark:border-emerald-400 dark:text-emerald-400'
                  : 'border-transparent text-[#888B93] hover:text-[#141517]'
              }`}
            >
              {tab === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block font-medium text-[#5C5F66] dark:text-[#9A9EA8] mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                className="w-full h-9 rounded-md border border-[#E3E0D7] bg-white px-3 dark:border-[#2A2E37] dark:bg-[#16191F]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block font-medium text-[#5C5F66] dark:text-[#9A9EA8] mb-1">
              Work Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full h-9 rounded-md border border-[#E3E0D7] bg-white px-3 dark:border-[#2A2E37] dark:bg-[#16191F]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block font-medium text-[#5C5F66] dark:text-[#9A9EA8] mb-1">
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
              className="w-full h-9 rounded-md border border-[#E3E0D7] bg-white px-3 dark:border-[#2A2E37] dark:bg-[#16191F]"
            />
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[#888B93]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400 shrink-0" />
            <span>Every account maintains its own saved tenders, pipeline stages, and alert rules.</span>
          </div>

          <Button type="submit" variant="primary" size="md" className="w-full" disabled={submitting}>
            {submitting ? 'Authenticating…' : mode === 'register' ? 'Create Isolated Workspace' : 'Sign In'}
          </Button>
        </form>
      </div>
    </div>
  );
}
