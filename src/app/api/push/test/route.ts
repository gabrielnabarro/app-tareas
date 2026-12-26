import { NextResponse } from 'next/server';
import { sendPushToAll } from '@/lib/webpush';

export async function POST() {
  try {
    const result = await sendPushToAll({
      title: 'Mi Agenda',
      body: 'Notificación de prueba: tus avisos están funcionando.',
      url: '/',
      tag: 'mi-agenda-test',
    });

    if (result.sent === 0) {
      return NextResponse.json(
        { error: 'No hay dispositivos suscriptos todavía.' },
        { status: 404 }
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
