import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { statusMeta } from '../../lib/format';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Architectural surface: crisp 1px stone border, restrained radius (8px), zero heavy drop shadows.
 */
export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-lg border border-[#E3E0D7] bg-white dark:border-[#22252D] dark:bg-[#111317]',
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
      'bg-[#0F4C3A] text-[#F6F5F1] hover:bg-[#0B3A2C] active:translate-y-px border border-[#0F4C3A] dark:bg-[#1B6B53] dark:border-[#1B6B53] dark:hover:bg-[#155743] disabled:opacity-45',
    secondary:
      'bg-white text-[#141517] hover:bg-[#F6F5F1] hover:border-[#CECAC0] active:translate-y-px border border-[#E3E0D7] dark:bg-[#16191F] dark:text-[#F3F2EE] dark:border-[#2A2E37] dark:hover:bg-[#1D2129] disabled:opacity-45',
    ghost:
      'bg-transparent text-[#5C5F66] hover:bg-[#EFEDE7] hover:text-[#141517] dark:text-[#9A9EA8] dark:hover:bg-[#1C1F26] dark:hover:text-[#F3F2EE] disabled:opacity-45',
    danger:
      'bg-[#B91C1C] text-white hover:bg-[#991B1B] border border-[#B91C1C] disabled:opacity-45',
  };
  const sizes = {
    sm: 'h-7.5 px-2.5 text-xs font-medium rounded-md gap-1.5',
    md: 'h-9 px-3.5 text-xs font-medium rounded-md gap-2',
    icon: 'h-7.5 w-7.5 rounded-md justify-center',
  };

  return (
    <button
      className={cn(
        'inline-flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C3A]/35',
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
        'inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        meta.className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
      {meta.label}
    </span>
  );
}

export function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'text-[10px] font-semibold uppercase tracking-[0.08em] text-[#888B93] dark:text-[#787C86]',
        className
      )}
    >
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-[#E8E5DC] dark:bg-[#1D2027]', className)} />;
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
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-[#E3E0D7] bg-[#F6F5F1] text-[#5C5F66] dark:border-[#262932] dark:bg-[#181B21] dark:text-[#9A9EA8]">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[#5C5F66] dark:text-[#9A9EA8] leading-relaxed">{description}</p>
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
            'pointer-events-auto cursor-pointer rounded-md border px-3.5 py-2.5 shadow-lg transition-all text-xs',
            t.tone === 'error'
              ? 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-100'
              : t.tone === 'success'
              ? 'border-[#C2DFD5] bg-white text-[#141517] dark:border-emerald-900 dark:bg-[#14171D] dark:text-[#F3F2EE]'
              : 'border-[#E3E0D7] bg-white text-[#141517] dark:border-[#2A2E37] dark:bg-[#14171D] dark:text-[#F3F2EE]'
          )}
        >
          <div className="flex items-start gap-2.5">
            <span
              className={cn(
                'mt-1 h-1.5 w-1.5 rounded-full shrink-0',
                t.tone === 'error' ? 'bg-rose-600' : t.tone === 'success' ? 'bg-[#0F4C3A]' : 'bg-[#5C5F66]'
              )}
            />
            <div className="min-w-0">
              <div className="font-semibold">{t.title}</div>
              {t.description && <div className="mt-0.5 text-[11px] text-[#5C5F66] dark:text-[#9A9EA8]">{t.description}</div>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
