'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { saveEntry } from '@/app/actions';
import { rp } from '@/lib/rp';

type Props = { wallets: { id: string; name: string; balance: number }[]; categories: { id: string; name: string; icon: string; type: string }[]; today: string };
const kinds = {
  expense: { label: 'Pengeluaran', on: 'bg-light-expense text-light-on-expense dark:bg-dark-expense dark:text-dark-on-expense', tint: 'bg-light-expense-container text-light-on-expense-container dark:bg-dark-expense-container dark:text-dark-on-expense-container' },
  income: { label: 'Pemasukan', on: 'bg-light-income text-light-on-income dark:bg-dark-income dark:text-dark-on-income', tint: 'bg-light-income-container text-light-on-income-container dark:bg-dark-income-container dark:text-dark-on-income-container' },
  transfer: { label: 'Transfer', on: 'bg-light-transfer text-light-on-transfer dark:bg-dark-transfer dark:text-dark-on-transfer', tint: 'bg-light-transfer-container text-light-on-transfer-container dark:bg-dark-transfer-container dark:text-dark-on-transfer-container' },
};
type Kind = keyof typeof kinds;
const selected = 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary';
const idle = 'border border-light-outline-variant dark:border-dark-outline-variant';
const field = `w-full rounded-md bg-light-surface px-4 py-3 text-[16px] dark:bg-dark-surface ${idle}`;

export function EntryForm({ wallets, categories, today }: Props) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>('expense');
  const [digits, setDigits] = useState('');
  const [from, setFrom] = useState(wallets[0].id);
  const [to, setTo] = useState(wallets[1]?.id ?? '');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const idem = useRef({ sig: '', key: '' });
  const transfer = kind === 'transfer';
  const amount = Number(digits);
  const invalid = !amount || (transfer ? !to || to === from : !category);
  const overdraw = kind !== 'income' && amount > (wallets.find((w) => w.id === from)?.balance ?? 0);
  const clean = (v: string) => v.replace(/\D/g, '').replace(/^0+/, '');
  const press = (k: string) => setDigits((d) => { if (k === '⌫') return d.slice(0, -1); const n = clean(d + k); return n.length > 10 ? d : n; });

  function submit() {
    const input = { kind, amount, wallet: from, to: transfer ? to : undefined, category: transfer ? undefined : category, date, note };
    const sig = JSON.stringify(input);
    // Same values reuse the same key, so a double tap or a retry cannot create a duplicate.
    if (idem.current.sig !== sig) idem.current = { sig, key: crypto.randomUUID() };
    setError('');
    start(async () => {
      try {
        const message = await saveEntry({ ...input, key: idem.current.key });
        if (message) setError(message);
        else { router.push('/'); router.refresh(); }
      } catch { setError('Koneksi gagal. Belum pasti tersimpan, tekan Simpan lagi.'); }
    });
  }
  const options = wallets.map((w) => <option key={w.id} value={w.id}>{w.name} ({rp(w.balance)})</option>);

  return (
    <main className="mx-auto flex min-h-screen max-w-[390px] flex-col gap-gutter-md px-page-margin py-4">
      <div className="flex items-center gap-2">
        <Link href="/" aria-label="Kembali" className={`flex h-11 w-11 items-center justify-center rounded-full ${idle}`}><span className="material-symbols-outlined" aria-hidden="true">arrow_back</span></Link>
        {(Object.keys(kinds) as Kind[]).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setCategory(''); }} className={`flex-1 rounded-full py-2 text-body-md ${kind === k ? kinds[k].on : idle}`}>{kinds[k].label}</button>
        ))}
      </div>
      <label className={`rounded-lg p-gutter-xl text-center ${kinds[kind].tint}`}>
        <span className="text-label-sm">Nominal {kinds[kind].label}</span>
        <input inputMode="none" value={rp(amount)} onChange={(e) => setDigits(clean(e.target.value).slice(0, 10))} className="w-full border-0 bg-transparent p-0 text-center font-display text-display-lg-mobile tabular-nums" />
      </label>
      {!transfer && (
        <div className="grid grid-cols-4 gap-2">
          {categories.filter((c) => c.type === kind).map((c) => (
            <button key={c.id} aria-pressed={category === c.id} onClick={() => setCategory(c.id)} className={`flex flex-col items-center rounded-lg py-2 text-label-sm ${category === c.id ? kinds[kind].tint : idle}`}>
              <span className="material-symbols-outlined" aria-hidden="true">{c.icon}</span>{c.name}
            </button>
          ))}
        </div>
      )}
      <select aria-label={transfer ? 'Dari dompet' : 'Dompet'} value={from} onChange={(e) => setFrom(e.target.value)} className={field}>{options}</select>
      {transfer && <select aria-label="Ke dompet" value={to} onChange={(e) => setTo(e.target.value)} className={field}><option value="">Pilih dompet tujuan</option>{options}</select>}
      <input type="date" aria-label="Tanggal" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
      <input aria-label="Catatan" placeholder="Catatan (opsional)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
      {overdraw && <p className="text-body-md">Saldo dompet ini akan menjadi minus.</p>}
      {error && <p role="alert" className="text-body-md text-light-error dark:text-dark-error">{error}</p>}
      <div className="mt-auto grid grid-cols-3 gap-1">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫'].map((k) => (
          <button key={k} onClick={() => press(k)} aria-label={k === '⌫' ? 'Hapus angka' : k} className="h-12 rounded-md bg-light-surface-container text-title-lg dark:bg-dark-surface-container">{k}</button>
        ))}
      </div>
      <button disabled={invalid || pending} onClick={submit} className={`rounded-full py-4 font-title text-title-md disabled:opacity-40 ${selected}`}>{pending ? 'Menyimpan…' : transfer ? 'Konfirmasi Transfer' : `Simpan ${kinds[kind].label}`}</button>
    </main>
  );
}
