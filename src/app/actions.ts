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
