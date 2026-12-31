'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { linkEmail, logout, setPassword } from '@/app/actions';
import { db } from '@/lib/db';

export function AccountCard() {
  const [user, setUser] = useState<{ email?: string; is_anonymous?: boolean } | null>(null);
  const path = usePathname();
  useEffect(() => { db.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null)); }, []);
  if (path !== '/pengaturan' || !user) return null;
  return (
    <section className="mx-4 mb-28 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-4 text-sm">
      <h2 className="font-semibold">Akun</h2>
      {user.is_anonymous ? (
        <>
          <p className="my-2">Anda memakai MONETRA tanpa akun. Data hanya bisa dibuka dari browser ini.</p>
          <form action={linkEmail} className="mb-3 flex flex-col gap-2">
            <input name="email" type="email" aria-label="Email" placeholder="Email" required className="w-full rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-base" />
            <button className="underline">Simpan data ini ke akun email</button>
          </form>
          <Link href="/login" className="underline">Login ke akun lain (data tanpa akun ditinggalkan)</Link>
        </>
      ) : (
        <>
          <p className="my-2">{user.email}</p>
          <form action={setPassword} className="mb-3 flex flex-col gap-2">
            <input name="password" type="password" aria-label="Kata sandi baru" placeholder="Kata sandi baru" minLength={8} required className="w-full rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-base" />
            <button className="underline">Simpan kata sandi</button>
          </form>
          <form action={logout}><button className="underline">Keluar</button></form>
        </>
      )}
    </section>
  );
}
