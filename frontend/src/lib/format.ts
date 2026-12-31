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

export function formatRelativeDeadline(closingIso?: string | null, refDateIso = '2026-12-31'): string {
  if (!closingIso) return 'Deadline N/A';
  const close = new Date(closingIso);
  const ref = new Date(`${refDateIso}T00:00:00`);
  const diffDays = Math.ceil((close.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return `Closed ${Math.abs(diffDays)}d ago`;
  if (diffDays === 0) return 'Closes today';
  if (diffDays === 1) return 'Closes tomorrow';
  return `${diffDays}d remaining`;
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
        className: 'bg-[#FBF1D8] text-[#7C4A03] border-[#F0DCA8] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
        dot: 'bg-amber-500',
      };
    case 'active':
      return {
        label: 'Active',
        className: 'bg-[#E2F3EA] text-[#0D5B37] border-[#BDE5CF] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
        dot: 'bg-emerald-600',
      };
    case 'expired':
      return {
        label: 'Closed',
        className: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
        dot: 'bg-slate-400',
      };
    case 'awarded':
      return {
        label: 'Awarded',
        className: 'bg-[#E4EEFA] text-[#002046] border-[#C5DAF5] dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60',
        dot: 'bg-[#002046] dark:bg-blue-400',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        className: 'bg-rose-50 text-rose-800 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
        dot: 'bg-rose-500',
      };
    default:
      return {
        label: status.replace(/_/g, ' '),
        className: 'bg-[#EAF2FB] text-[#243A61] border-[#DCE6F4] dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        dot: 'bg-[#243A61]',
      };
  }
}

export function sourceModeLabel(mode: string): { label: string; tone: string } {
  switch (mode) {
    case 'live_api':
      return { label: 'Live API', tone: 'bg-[#E2F3EA] text-[#0D5B37] border-[#BDE5CF] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' };
    case 'verified_snapshot':
      return { label: 'Verified Snapshot', tone: 'bg-[#E4EEFA] text-[#002046] border-[#C5DAF5] dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800' };
    case 'partial':
      return { label: 'Partial Feed', tone: 'bg-[#FBF1D8] text-[#7C4A03] border-[#F0DCA8] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' };
    case 'robots_restricted':
      return { label: 'robots.txt Policy', tone: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' };
    case 'captcha_gated':
      return { label: 'CAPTCHA Gated', tone: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' };
    default:
      return { label: 'Official Link', tone: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' };
  }
}
