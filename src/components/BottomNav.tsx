import Link from 'next/link';
// Transaksi and Statistik stay disabled until those screens exist.
const items = [['/', 'home', 'Beranda'], ['', 'receipt_long', 'Transaksi'], ['/catat', 'add', 'Catat transaksi'], ['', 'pie_chart', 'Statistik'], ['/dompet', 'account_balance_wallet', 'Dompet']];
export function BottomNav({ active }: { active: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-[390px] items-center justify-around border-t border-light-outline-variant bg-light-surface-container-lowest pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] dark:border-dark-outline-variant dark:bg-dark-surface-container">
      {items.map(([href, icon, label]) => {
        const glyph = <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>;
        if (icon === 'add') return <Link key={label} href={href} aria-label={label} className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary">{glyph}</Link>;
        const body = <>{glyph}<span className="text-label-sm">{label}</span></>;
        return href
          ? <Link key={label} href={href} aria-current={active === href ? 'page' : undefined} className={`flex min-w-[56px] flex-col items-center ${active === href ? 'font-bold' : ''}`}>{body}</Link>
          : <span key={label} aria-disabled="true" className="flex min-w-[56px] flex-col items-center opacity-40">{body}</span>;
      })}
    </nav>
  );
}
