import type { Metadata } from 'next';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/red-hat-mono';
import './globals.css';
import { FinanceProvider } from '@/components/finance-provider';
import { AppShell } from '@/components/app-shell';



export const metadata: Metadata = {
  title: 'MONETRA — Pengelola Keuangan Pribadi',
  description:
    'Aplikasi pencatatan keuangan pribadi untuk mengelola dompet, arus kas, tabungan, dan dana darurat.',
  openGraph: {
    title: 'MONETRA — Pengelola Keuangan Pribadi',
    description:
      'Aplikasi pencatatan keuangan pribadi untuk mengelola dompet, arus kas, tabungan, dan dana darurat.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MONETRA — Pengelola Keuangan Pribadi',
    description:
      'Aplikasi pencatatan keuangan pribadi untuk mengelola dompet, arus kas, tabungan, dan dana darurat.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      
      suppressHydrationWarning
    >
      <body className="font-sans antialiased bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background selection:bg-light-primary-container selection:text-light-on-primary-container">
        <FinanceProvider>
          <AppShell>{children}</AppShell>
        </FinanceProvider>
      </body>
    </html>
  );
}
