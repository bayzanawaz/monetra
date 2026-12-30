import Link from 'next/link';
import { guest } from '@/app/actions';
const messages: Record<string, string> = {
  invalid: 'Periksa isian. Kata sandi minimal 8 karakter.',
  gagal: 'Gagal masuk. Periksa email, kata sandi, dan verifikasi email.',
  daftar: 'Pendaftaran gagal. Coba lagi.',
  email: 'Cek email Anda untuk verifikasi.',
  tamu: 'Mode tanpa akun belum aktif.',
  tautan: 'Tautan tidak berlaku. Silakan masuk.',
};
const field = 'w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-4 py-3 text-[16px]';
export function AuthForm({ register, action, status }: { register?: boolean; action: (f: FormData) => Promise<void>; status?: string }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-[390px] flex-col justify-center gap-section px-page-margin">
      <h1 className="font-headline text-title-lg">{register ? 'Buat akun MONETRA' : 'Masuk ke MONETRA'}</h1>
      {status && messages[status] && <p role="status" className="text-body-md">{messages[status]}</p>}
      <form action={action} className="flex flex-col gap-gutter-md">
        {register && <input name="full_name" aria-label="Nama lengkap" placeholder="Nama lengkap" autoComplete="name" maxLength={80} required className={field} />}
        <input name="email" type="email" aria-label="Email" placeholder="Email" autoComplete="email" required className={field} />
        <input name="password" type="password" aria-label="Kata sandi" placeholder="Kata sandi" autoComplete={register ? 'new-password' : 'current-password'} minLength={8} required className={field} />
        <button className="rounded-full bg-light-primary py-3 font-title text-title-md text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary">{register ? 'Daftar' : 'Masuk'}</button>
      </form>
      {!register && (
        <form action={guest} className="flex flex-col gap-2 text-center">
          <button className="rounded-full border border-light-outline-variant py-3 font-title text-title-md dark:border-dark-outline-variant">Pakai tanpa akun</button>
          <p className="text-label-sm">Data hanya bisa dibuka dari browser ini.</p>
        </form>
      )}
      <Link href={register ? '/login' : '/register'} className="text-center text-body-md">{register ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</Link>
    </main>
  );
}
