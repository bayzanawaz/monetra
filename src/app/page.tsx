import { supabase } from '@/lib/supabase';
import Link from 'next/link';

import { rp } from '@/lib/rp';
import { BottomNav } from '@/components/BottomNav';
const card = 'rounded-lg border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl';

export default async function Dashboard() {
  const db = await supabase();
  const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()).slice(0, 7) + '-01';
  const [profile, summary, flow, wallets, history, categories] = await Promise.all([
    db.from('profiles').select('full_name').single(),
    db.from('money_summary').select('total_balance,available').single(),
    db.from('monthly_flow').select('income,expense').eq('month', month).maybeSingle(),
    db.from('wallet_balances').select('id,name,balance,archived_at'),
    db.from('history').select('id,kind,wallet_id,category_id,amount,occurred_on').order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).limit(5),
    db.from('categories').select('id,name'),
  ]);
  if ([profile, summary, flow, wallets, history, categories].some((q) => q.error)) throw new Error('Gagal memuat data');
  const name = profile.data?.full_name || 'Pengguna';
  const walletName = new Map(wallets.data!.map((w) => [w.id, w.name]));
  const categoryName = new Map(categories.data!.map((c) => [c.id, c.name]));
  const active = wallets.data!.filter((w) => !w.archived_at);

  return (
    <main className="mx-auto flex min-h-screen max-w-[390px] flex-col gap-section px-page-margin pt-6 pb-28">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Halo,</p>
          <h1 className="font-headline text-title-lg">{name}</h1>
        </div>
        <Link href="/pengaturan" aria-label="Pengaturan" className="flex h-11 w-11 items-center justify-center"><span className="material-symbols-outlined" aria-hidden="true">settings</span></Link>
      </header>

      <section className="flex flex-col gap-gutter-md rounded-lg bg-light-primary-container p-gutter-xl text-light-on-primary dark:bg-dark-surface-container-high dark:text-dark-on-surface">
        <p className="font-label text-label-sm">Total Saldo Semua Dompet</p>
        <p className="font-display text-display-lg-mobile tabular-nums">{rp(summary.data!.total_balance)}</p>
        <p className="font-label text-label-sm">Tersedia: {rp(summary.data!.available)}</p>
        <div className="grid grid-cols-2 gap-gutter-md border-t border-light-secondary pt-gutter-sm dark:border-dark-outline-variant">
          <p className="text-label-sm">Pemasukan<br /><span className="text-title-md tabular-nums">+{rp(flow.data?.income ?? 0)}</span></p>
          <p className="text-label-sm">Pengeluaran<br /><span className="text-title-md tabular-nums">-{rp(flow.data?.expense ?? 0)}</span></p>
        </div>
      </section>

      <section className={card}>
        <h2 className="font-headline text-title-lg">Dompet Saya</h2>
        {active.length === 0 && <p className="text-body-md">Belum ada dompet.</p>}
        {active.map((w) => (
          <p key={w.id} className="flex justify-between py-2 text-body-md"><span>{w.name}</span><span className="tabular-nums">{rp(w.balance)}</span></p>
        ))}
      </section>

      <section className={card}>
        <h2 className="font-headline text-title-lg">Transaksi Terbaru</h2>
        {history.data!.length === 0 && <p className="text-body-md">Belum ada transaksi.</p>}
        {history.data!.map((t) => (
          <p key={t.id} className="flex justify-between py-2 text-body-md">
            <span>{t.kind === 'transfer' ? 'Transfer' : categoryName.get(t.category_id)} • {walletName.get(t.wallet_id)}</span>
            <span className={`tabular-nums ${t.kind === 'income' ? 'text-light-income dark:text-dark-income' : t.kind === 'expense' ? 'text-light-expense dark:text-dark-expense' : ''}`}>{t.kind === 'income' ? '+' : t.kind === 'expense' ? '-' : ''}{rp(t.amount)}</span>
          </p>
        ))}
      </section>
      <BottomNav active="/" />
    </main>
  );
}
