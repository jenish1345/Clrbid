import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { statusMeta } from '../../lib/format';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[#DCE6F4] bg-white shadow-[0_6px_24px_-14px_rgba(0,32,70,0.12)] transition-all duration-200 dark:border-slate-800/90 dark:bg-[#0F172A] dark:shadow-none',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'icon';
}) {
  const variants = {
    primary:
      'bg-[#002046] text-white hover:bg-[#0D2E5C] active:scale-[0.985] border border-[#002046] shadow-[0_2px_8px_-2px_rgba(0,32,70,0.35)] dark:bg-[#2563EB] dark:border-[#2563EB] dark:hover:bg-blue-500 disabled:opacity-50',
    secondary:
      'bg-white text-[#0D1B33] hover:bg-[#F3F7FC] hover:border-[#BFD3EE] active:scale-[0.985] border border-[#DCE6F4] shadow-[0_1px_2px_rgba(0,32,70,0.04)] dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 disabled:opacity-50',
    ghost:
      'bg-transparent text-[#243A61] hover:bg-[#EAF2FB] hover:text-[#002046] dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white disabled:opacity-50',
    danger:
      'bg-rose-600 text-white hover:bg-rose-700 border border-rose-600 disabled:opacity-50',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs font-medium rounded-xl gap-1.5',
    md: 'h-9.5 px-4 text-sm font-medium rounded-xl gap-2',
    icon: 'h-8.5 w-8.5 rounded-xl justify-center',
  };

  return (
    <button
      className={cn(
        'inline-flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002046]/30',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function StatusBadge({ status }: { status: string }) {
  const meta = statusMeta(status);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap',
        meta.className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
      {meta.label}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-[#E4EEFA]/80 dark:bg-slate-800', className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DCE6F4] bg-[#EAF2FB] text-[#002046] dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#0D1B33] dark:text-slate-100">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: 'info' | 'success' | 'error';
}

export function ToastContainer({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: string) => void }) {
  return (
    <div className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => onDismiss(t.id)}
          className={cn(
            'pointer-events-auto cursor-pointer rounded-2xl border px-4 py-3 shadow-xl backdrop-blur-md transition-all text-sm animate-fade-up',
            t.tone === 'error'
              ? 'border-rose-200 bg-rose-50/95 text-rose-900 dark:border-rose-900 dark:bg-rose-950/95 dark:text-rose-100'
              : t.tone === 'success'
              ? 'border-[#B6E2CA] bg-white/95 text-[#0D1B33] dark:border-emerald-900 dark:bg-slate-900/95 dark:text-slate-100'
              : 'border-[#DCE6F4] bg-white/95 text-[#0D1B33] dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100'
          )}
        >
          <div className="flex items-start gap-2.5">
            <span
              className={cn(
                'mt-1.5 h-2 w-2 rounded-full shrink-0',
                t.tone === 'error' ? 'bg-rose-500' : t.tone === 'success' ? 'bg-emerald-500' : 'bg-[#002046]'
              )}
            />
            <div className="min-w-0">
              <div className="font-semibold text-xs">{t.title}</div>
              {t.description && <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.description}</div>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
