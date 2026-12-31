'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';

const Creds = z.object({ email: z.email(), password: z.string().min(8).max(72) });
const Signup = Creds.extend({ full_name: z.string().trim().min(1).max(80) });

export async function login(form: FormData) {
  const p = Creds.safeParse(Object.fromEntries(form));
  if (!p.success) redirect('/login?s=invalid');
  const { error } = await (await supabase()).auth.signInWithPassword(p.data);
  redirect(error ? '/login?s=gagal' : '/');
}
export async function register(form: FormData) {
  const p = Signup.safeParse(Object.fromEntries(form));
  if (!p.success) redirect('/register?s=invalid');
  const { email, password, full_name } = p.data;
  const origin = (await headers()).get('origin') ?? '';
  const { data, error } = await (await supabase()).auth.signUp({ email, password, options: { data: { full_name }, emailRedirectTo: `${origin}/auth/callback` } });
  if (error) redirect('/register?s=daftar');
  redirect(data.session ? '/' : '/login?s=email');
}
export async function logout() {
  await (await supabase()).auth.signOut();
  redirect('/login');
}

const Wallet = z.object({ name: z.string().trim().min(1).max(40), type: z.enum(['bank', 'ewallet', 'cash', 'other']), initial_balance: z.coerce.number().int().min(0).max(9_999_999_999) });
export async function addWallet(form: FormData) {
  const p = Wallet.safeParse(Object.fromEntries(form));
  if (!p.success) redirect('/dompet?s=gagal');
  const { error } = await (await supabase()).from('wallets').insert(p.data);
  redirect(error ? '/dompet?s=gagal' : '/dompet');
}

const Entry = z.object({
  kind: z.enum(['expense', 'income', 'transfer']), amount: z.number().int().positive().max(9_999_999_999),
  wallet: z.uuid(), to: z.uuid().optional(), category: z.uuid().optional(), date: z.iso.date(), note: z.string().max(200), key: z.uuid(),
});
export async function saveEntry(input: unknown): Promise<string> {
  const p = Entry.safeParse(input);
  if (!p.success) return 'Periksa isian.';
  const e = p.data;
  const db = await supabase();
  const common = { p_amount: e.amount, p_date: e.date, p_key: e.key, p_note: e.note || null };
  const { error } = e.kind === 'transfer'
    ? await db.rpc('create_transfer', { p_from: e.wallet, p_to: e.to, ...common })
    : await db.rpc('create_entry', { p_type: e.kind, p_wallet: e.wallet, p_category: e.category, ...common });
  return error ? 'Transaksi belum tersimpan. Coba lagi.' : '';
}

export async function guest() {
  const { error } = await (await supabase()).auth.signInAnonymously();
  redirect(error ? '/login?s=tamu' : '/');
}
export async function linkEmail(form: FormData) {
  const p = z.email().safeParse(form.get('email'));
  if (!p.success) redirect('/pengaturan?s=gagal');
  const origin = (await headers()).get('origin') ?? '';
  const { error } = await (await supabase()).auth.updateUser({ email: p.data }, { emailRedirectTo: `${origin}/auth/callback` });
  redirect(error ? '/pengaturan?s=gagal' : '/pengaturan?s=email');
}
export async function setPassword(form: FormData) {
  const p = z.string().min(8).max(72).safeParse(form.get('password'));
  if (!p.success) redirect('/pengaturan?s=gagal');
  const { error } = await (await supabase()).auth.updateUser({ password: p.data });
  redirect(error ? '/pengaturan?s=gagal' : '/pengaturan?s=sandi');
}
