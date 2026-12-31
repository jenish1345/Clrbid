export function formatDate(iso?: string | null, includeTime = false): string {
  if (!iso) return 'Not disclosed';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function daysUntilDeadline(closingIso?: string | null, refDateIso = '2026-12-31'): number | null {
  if (!closingIso) return null;
  const close = new Date(closingIso);
  const ref = new Date(`${refDateIso}T00:00:00`);
  if (Number.isNaN(close.getTime())) return null;
  return Math.ceil((close.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatRelativeDeadline(closingIso?: string | null, refDateIso = '2026-12-31'): string {
  const diffDays = daysUntilDeadline(closingIso, refDateIso);
  if (diffDays === null) return 'Deadline N/A';
  if (diffDays < 0) return `Closed ${Math.abs(diffDays)}d ago`;
  if (diffDays === 0) return 'Closes today';
  if (diffDays === 1) return 'Closes tomorrow';
  return `${diffDays}d left`;
}

/**
 * Strictly distinguishes unavailable (null/undefined) from explicit zero (0).
 */
export function formatInr(amount?: number | null): string {
  if (amount === null || amount === undefined) return 'Not disclosed';
  if (amount === 0) return '₹0 (Exempt)';
  if (amount >= 1e7) return `₹${(amount / 1e7).toFixed(2)} Cr`;
  if (amount >= 1e5) return `₹${(amount / 1e5).toFixed(2)} L`;
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function statusMeta(status: string): { label: string; className: string; dot: string } {
  switch (status) {
    case 'closing_soon':
      return {
        label: 'Closing Soon',
        className: 'bg-[#FEF5E7] text-[#9A4708] border-[#F3D9B1] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
        dot: 'bg-[#B45309]',
      };
    case 'active':
      return {
        label: 'Active',
        className: 'bg-[#EAF3F0] text-[#0F4C3A] border-[#C2DFD5] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
        dot: 'bg-[#0F4C3A] dark:bg-emerald-400',
      };
    case 'expired':
      return {
        label: 'Closed',
        className: 'bg-[#EFEDE7] text-[#5C5F66] border-[#DFDCD2] dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700',
        dot: 'bg-[#888B93]',
      };
    case 'awarded':
      return {
        label: 'Awarded',
        className: 'bg-[#EEF2F6] text-[#1E3A5F] border-[#CFD9E5] dark:bg-slate-800 dark:text-sky-300 dark:border-slate-700',
        dot: 'bg-[#1E3A5F] dark:bg-sky-400',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        className: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
        dot: 'bg-rose-600',
      };
    default:
      return {
        label: status.replace(/_/g, ' '),
        className: 'bg-[#EFEDE7] text-[#5C5F66] border-[#E3E0D7] dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
        dot: 'bg-[#888B93]',
      };
  }
}

export function sourceModeLabel(mode: string): { label: string; tone: string } {
  switch (mode) {
    case 'live_api':
      return { label: 'Live API', tone: 'bg-[#EAF3F0] text-[#0F4C3A] border-[#C2DFD5] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' };
    case 'verified_snapshot':
      return { label: 'Verified Snapshot', tone: 'bg-[#EEF2F6] text-[#1E3A5F] border-[#CFD9E5] dark:bg-slate-800 dark:text-sky-300 dark:border-slate-700' };
    case 'partial':
      return { label: 'Partial Feed', tone: 'bg-[#FEF5E7] text-[#9A4708] border-[#F3D9B1] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' };
    case 'robots_restricted':
      return { label: 'robots.txt Policy', tone: 'bg-[#EFEDE7] text-[#5C5F66] border-[#DFDCD2] dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700' };
    case 'captcha_gated':
      return { label: 'CAPTCHA Gated', tone: 'bg-[#EFEDE7] text-[#5C5F66] border-[#DFDCD2] dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700' };
    default:
      return { label: 'Official Link', tone: 'bg-[#EFEDE7] text-[#5C5F66] border-[#DFDCD2] dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700' };
  }
}
