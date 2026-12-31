import { createBrowserClient } from '@supabase/ssr';
import { formatShortDateId } from './format';
import type { AppState } from './types';

export const db = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
const icons = { bank: ['account_balance', 'transfer'], ewallet: ['account_balance_wallet', 'savings'], cash: ['payments', 'income'] } as const;

export async function loadState() {
  const res = await Promise.all([
    db.from('profiles').select('full_name,avatar_url').single(),
    db.from('wallets').select('id,initial_balance'),
    db.from('wallet_balances').select('*').is('archived_at', null).order('name'),
    db.from('categories').select('*').order('created_at'),
    db.from('history').select('*').order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).limit(1000),
    db.from('goal_balances').select('*'),
    db.from('savings_transactions').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
    db.from('emergency_balances').select('*').single(),
    db.from('emergency_transactions').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
  ]);
  const failed = res.find((r) => r.error);
  if (failed) throw failed.error;
  const [p, initial, wallets, cats, history, goals, saves, fund, emergencies] = res.map((r) => r.data) as any[];
  const short = (id: string) => wallets.find((w: any) => w.id === id)?.name.split('—')[0].trim() ?? 'Dompet';
  const source = (t: any) => `${t.wallet_id ? `${t.direction === 'allocate' ? 'Dari' : 'Ke'} ${short(t.wallet_id)}` : 'Di luar dompet'} • ${formatShortDateId(t.occurred_on)}`;
  const group = (type: string) => cats.filter((c: any) => c.type === type && !c.archived_at).map((c: any) => ({ id: c.id, name: c.name, icon: c.icon, isDefault: c.is_default }));
  const months = fund.months_target;
  const state: Pick<AppState, 'wallets' | 'transactions' | 'categories' | 'savingsTargets' | 'savingsActivities' | 'emergencyFund' | 'profile'> = {
    profile: { name: p.full_name || 'Pengguna', photoDataUrl: p.avatar_url },
    wallets: wallets.map((w: any) => {
      const type = (w.type === 'other' ? 'bank' : w.type) as keyof typeof icons;
      return { id: w.id, name: w.name, shortName: short(w.id), type, lastDigits: w.account_last4 ?? '', balance: w.balance, icon: icons[type][0], tone: icons[type][1] };
    }),
    categories: { expense: group('expense'), income: group('income') },
    transactions: history.map((t: any) => {
      const c = cats.find((x: any) => x.id === t.category_id);
      const category = t.kind === 'transfer' ? 'Transfer' : c?.name ?? 'Lainnya';
      return { id: t.id, type: t.kind, title: t.note || category, amount: t.amount, category, categoryIcon: t.kind === 'transfer' ? 'swap_horiz' : c?.icon ?? 'more_horiz',
        walletId: t.wallet_id, toWalletId: t.to_wallet_id ?? undefined, date: t.occurred_on, time: new Date(t.created_at).toTimeString().slice(0, 5), note: t.note ?? '' };
    }),
    savingsTargets: goals.filter((g: any) => !g.archived_at).map((g: any) => ({ id: g.id, name: g.name, saved: g.balance, target: g.target_amount })),
    savingsActivities: saves.map((t: any) => {
      const deposit = t.direction === 'allocate';
      return { id: t.id, targetId: t.goal_id, title: t.note || `${deposit ? 'Setoran' : 'Penarikan'} ${goals.find((g: any) => g.id === t.goal_id)?.name}`, subtitle: source(t), amount: t.amount, kind: deposit ? 'deposit' : 'withdraw', date: t.occurred_on };
    }),
    emergencyFund: {
      balance: fund.balance, targetMonths: months, monthlyExpenseBase: Math.round((fund.target ?? 0) / months),
      activities: emergencies.map((t: any) => ({ id: t.id, title: t.note || (t.direction === 'allocate' ? 'Penambahan Alokasi Dana' : 'Penggunaan Dana Darurat'), subtitle: source(t), amount: t.amount, kind: t.direction === 'allocate' ? 'add' : 'claim', date: t.occurred_on })),
    },
  };
  return { state, fundId: fund.id as string, initial: new Map<string, number>(initial.map((w: any) => [w.id, w.initial_balance])) };
}
