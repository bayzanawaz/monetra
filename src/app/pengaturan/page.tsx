import { BottomNav } from '@/components/BottomNav';
import { supabase } from '@/lib/supabase';
import { linkEmail, logout, setPassword } from '../actions';

const field = 'w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-3 text-[16px] dark:border-dark-outline-variant dark:bg-dark-surface';
const button = 'rounded-full bg-light-primary py-3 font-title text-title-md text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary';
const messages: Record<string, string> = {
  email: 'Cek email Anda dan klik tautannya, lalu atur kata sandi di halaman ini.',
  sandi: 'Kata sandi tersimpan.',
  gagal: 'Belum tersimpan. Email mungkin sudah dipakai atau email verifikasi tidak bisa dikirim.',
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { data } = await (await supabase()).auth.getUser();
  const user = data.user;
  const { s } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-[390px] flex-col gap-gutter-md px-page-margin pt-6 pb-28">
      <h1 className="font-headline text-title-lg">Pengaturan</h1>
      {s && messages[s] && <p role="status" className="text-body-md">{messages[s]}</p>}
      <section className="flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-xl dark:border-dark-outline-variant">
        <h2 className="font-title text-title-md">Akun</h2>
        {user?.is_anonymous ? (
          <>
            <p className="text-body-md">Anda memakai MONETRA tanpa akun. Data hanya bisa dibuka dari browser ini, dan hilang jika Anda keluar atau menghapus data browser.</p>
            <form action={linkEmail} className="flex flex-col gap-gutter-md">
              <input name="email" type="email" aria-label="Email" placeholder="Email" autoComplete="email" required className={field} />
              <button className={button}>Login dengan email</button>
            </form>
            <details>
              <summary className="cursor-pointer text-body-md">Keluar dari mode tanpa akun</summary>
              <form action={logout}><button className="py-3 text-body-md text-light-error dark:text-dark-error">Keluar dan tinggalkan data ini</button></form>
            </details>
          </>
        ) : (
          <>
            <p className="text-body-md">Masuk sebagai {user?.email}</p>
            <form action={setPassword} className="flex flex-col gap-gutter-md">
              <input name="password" type="password" aria-label="Kata sandi baru" placeholder="Kata sandi baru" autoComplete="new-password" minLength={8} required className={field} />
              <button className={button}>Simpan Kata Sandi</button>
            </form>
            <form action={logout}><button className="py-3 text-body-md">Keluar</button></form>
          </>
        )}
      </section>
      <BottomNav active="/pengaturan" />
    </main>
  );
}
