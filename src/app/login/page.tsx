import { AuthForm } from '@/components/AuthForm';
import { login } from '../actions';
export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  return <AuthForm action={login} status={(await searchParams).s} />;
}
