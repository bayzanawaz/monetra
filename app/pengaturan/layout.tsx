import { AccountCard } from '@/components/account-card';
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<AccountCard /></>;
}
