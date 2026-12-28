import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendPushToAll } from '@/lib/webpush';
import { isNotificationAdmin } from '@/lib/admin';

export async function POST(req: Request) {
  try {
    const accessToken = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!accessToken) {
      return NextResponse.json({ error: 'Se requiere iniciar sesión' }, { status: 401 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { global: { headers: { Authorization: `Bearer ${accessToken}` } } }
    );
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Sesión inválida' }, { status: 401 });
    }

    if (!isNotificationAdmin(user)) {
      return NextResponse.json(
        { error: 'Las notificaciones están habilitadas únicamente para la cuenta principal de Gabriel Nabarro.' },
        { status: 403 }
      );
    }

    const result = await sendPushToAll({
      title: 'Mi Agenda',
      body: 'Notificación de prueba: tus avisos están funcionando.',
      url: '/',
      tag: 'mi-agenda-test',
    }, user.id);

    if (result.total === 0) {
      return NextResponse.json(
        { error: 'No hay dispositivos suscriptos todavía.' },
        { status: 404 }
      );
    }

    if (result.sent === 0 && result.errors.length > 0) {
      return NextResponse.json(
        { error: `Falló el envío (${result.errors[0]})`, ...result },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error enviando prueba' },
      { status: 500 }
    );
  }
}
