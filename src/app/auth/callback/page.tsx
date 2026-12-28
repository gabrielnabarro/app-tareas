'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const completeLogin = async () => {
      const code = new URL(window.location.href).searchParams.get('code');
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const accessToken = hashParams.get('access_token');

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          setErrorMsg(error.message);
          return;
        }
      } else if (accessToken) {
        const refreshToken = hashParams.get('refresh_token');
        if (!refreshToken) {
          setErrorMsg('No se pudo completar el inicio de sesión.');
          return;
        }
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
      } else {
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          setErrorMsg('No se pudo completar el inicio de sesión.');
          return;
        }
      }

      router.replace('/');
    };

    void completeLogin();
  }, [router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-zinc-100 dark:bg-zinc-950 px-4">
      <div className="text-center">
        {errorMsg ? (
          <>
            <p className="text-sm text-red-600 mb-3">{errorMsg}</p>
            <button
              type="button"
              onClick={() => router.replace('/')}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Volver
            </button>
          </>
        ) : (
          <p className="text-sm text-zinc-500">Iniciando sesión...</p>
        )}
      </div>
    </main>
  );
}
