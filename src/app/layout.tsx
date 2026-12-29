import './globals.css';
export const metadata = { title: 'MONETRA', description: 'Take Control of Your Money.' };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' as const };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" /></head>
      <body className="bg-light-background text-light-on-background dark:bg-dark-background dark:text-dark-on-background font-body antialiased">{children}</body>
    </html>
  );
}
