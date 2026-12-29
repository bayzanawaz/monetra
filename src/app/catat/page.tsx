import Link from 'next/link';
import { EntryForm } from '@/components/EntryForm';
import { supabase } from '@/lib/supabase';

export default async function Page() {
  const db = await supabase();
  const [wallets, categories] = await Promise.all([
    db.from('wallet_balances').select('id,name,balance').is('archived_at', null).order('name'),
    db.from('categories').select('id,name,icon,type').is('archived_at', null).order('created_at'),
  ]);
  if (wallets.error || categories.error) throw new Error('Gagal memuat data');
  if (!wallets.data.length) return <main className="p-8 text-center text-body-md"><Link href="/dompet" className="underline">Tambah dompet dulu</Link></main>;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  return <EntryForm wallets={wallets.data} categories={categories.data} today={today} />;
}
