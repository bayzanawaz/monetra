import { BottomNav } from '@/components/BottomNav';
import { supabase } from '@/lib/supabase';
import { rp } from '@/lib/rp';
import { addWallet } from '../actions';

const field = 'w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-3 text-[16px] dark:border-dark-outline-variant dark:bg-dark-surface';
const types: Record<string, string> = { bank: 'Bank', ewallet: 'E-Wallet', cash: 'Dompet Fisik', other: 'Lainnya' };

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { data, error } = await (await supabase()).from('wallet_balances').select('id,name,type,balance').is('archived_at', null).order('name');
  if (error) throw new Error('Gagal memuat dompet');
  const { s } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-[390px] flex-col gap-gutter-md px-page-margin pt-6 pb-28">
      <h1 className="font-headline text-title-lg">Dompet &amp; Alokasi</h1>
      <section className="rounded-lg bg-light-primary-container p-gutter-xl text-light-on-primary dark:bg-dark-surface-container-high dark:text-dark-on-surface">
        <p className="text-label-sm">Total Saldo {data.length} Dompet</p>
        <p className="font-display text-display-lg-mobile tabular-nums">{rp(data.reduce((sum, w) => sum + w.balance, 0))}</p>
      </section>
      {s && <p role="alert" className="text-body-md text-light-error dark:text-dark-error">Dompet belum tersimpan. Periksa isian.</p>}
      {data.map((w) => (
        <section key={w.id} className="rounded-lg border border-light-outline-variant p-gutter-xl dark:border-dark-outline-variant">
          <p className="font-title text-title-md">{w.name}</p>
          <p className="text-label-sm">{types[w.type]}</p>
          <p className="mt-2 font-title text-title-lg tabular-nums">{rp(w.balance)}</p>
        </section>
      ))}
      <details open={data.length === 0}>
        <summary className="cursor-pointer py-3 font-title text-title-md">+ Tambah Dompet</summary>
        <form action={addWallet} className="flex flex-col gap-gutter-md">
          <input name="name" aria-label="Nama dompet" placeholder="Nama dompet (mis. BCA Utama)" maxLength={40} required className={field} />
          <select name="type" aria-label="Jenis dompet" className={field}>{Object.entries(types).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <input name="initial_balance" type="number" inputMode="numeric" min={0} max={9999999999} aria-label="Saldo awal" placeholder="Saldo awal (Rp)" className={field} />
          <button className="rounded-full bg-light-primary py-3 font-title text-title-md text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary">Simpan Dompet</button>
        </form>
      </details>
      <BottomNav active="/dompet" />
    </main>
  );
}
