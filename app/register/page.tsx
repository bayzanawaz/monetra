import { AuthForm } from '@/components/AuthForm';
import { register } from '../actions';
export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  return <AuthForm register action={register} status={(await searchParams).s} />;
}
