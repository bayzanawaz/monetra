export function formatRupiah(amount: number, masked = false): string {
  if (masked) return 'Rp ••••••••';
  const abs = Math.abs(Math.round(amount));
  return `Rp ${abs.toLocaleString('id-ID')}`;
}

export function formatSignedRupiah(
  amount: number,
  type: 'income' | 'expense' | 'transfer',
  masked = false
): string {
  if (masked) return 'Rp ••••••••';
  const abs = Math.abs(Math.round(amount)).toLocaleString('id-ID');
  if (type === 'income') return `+Rp ${abs}`;
  if (type === 'expense') return `-Rp ${abs}`;
  return `⇄ Rp ${abs}`;
}

export function formatCompactRupiah(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  }
  if (amount >= 1_000) {
    return `Rp ${(amount / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

export function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const MONTH_LABELS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const pad = (n: number) => String(n).padStart(2, '0');
export const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
export const lastMonths = (count: number) => Array.from({ length: count }, (_, i) => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
  return { key: toIsoDate(d).slice(0, 7), label: MONTH_LABELS_ID[d.getMonth()], year: d.getFullYear() };
});
export const currentMonthKey = () => toIsoDate(new Date()).slice(0, 7);
export const AVAILABLE_MONTHS = lastMonths(12).reverse().map((m) => ({ key: m.key, label: `${m.label} ${m.year}` }));

export function formatShortDateId(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const day = parseInt(parts[2], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const monthName = MONTH_LABELS_ID[monthIdx] || '';
  return `${day} ${monthName}`;
}

export function formatFullDateLabel(isoDate: string): string {
  const short = formatShortDateId(isoDate);
  if (isoDate === getCurrentIsoDate()) return `Hari ini, ${short}`;
  if (isoDate === toIsoDate(daysAgo(1))) return `Kemarin, ${short}`;
  return short;
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function getGreetingId(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat pagi,';
  if (hour < 15) return 'Selamat siang,';
  if (hour < 19) return 'Selamat sore,';
  return 'Selamat malam,';
}

export function getCurrentIsoDate(): string {
  return toIsoDate(new Date());
}

export function getCurrentTime(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
