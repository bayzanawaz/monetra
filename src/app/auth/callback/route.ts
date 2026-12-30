import { NextResponse, type NextRequest } from 'next/server';
import { supabase } from '@/lib/supabase';
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const db = await supabase();
  if (code && !(await db.auth.exchangeCodeForSession(code)).error) return NextResponse.redirect(new URL('/', req.url));
  const { data } = await db.auth.getUser();
  return NextResponse.redirect(new URL(data.user ? '/pengaturan' : '/login?s=tautan', req.url));
}
