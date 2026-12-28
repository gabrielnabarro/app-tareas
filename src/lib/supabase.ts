import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    detectSessionInUrl: true,
  },
});

export function getAuthCallbackUrl(): string {
  if (typeof window === 'undefined') return '/auth/callback';

  const hostname = window.location.hostname;
  const origin =
    hostname === 'localhost' || hostname === '127.0.0.1'
      ? window.location.origin
      : 'https://app-tareas-wine-nine.vercel.app';

  return `${origin}/auth/callback`;
}