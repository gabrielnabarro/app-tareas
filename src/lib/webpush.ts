import { setVapidDetails, sendNotification } from 'web-push';
import { createClient } from '@supabase/supabase-js';

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  taskId?: string;
}

interface SubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export function getServerSupabase() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !serviceRoleKey) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno del servidor.'
    );
  }

  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, serviceRoleKey);
}

function ensureVapidConfigured() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:admin@mi-agenda.local';

  if (!publicKey || !privateKey) {
    throw new Error('Faltan NEXT_PUBLIC_VAPID_PUBLIC_KEY o VAPID_PRIVATE_KEY en las variables de entorno.');
  }

  setVapidDetails(subject, publicKey, privateKey);
}

export async function sendPushToAll(payload: PushPayload, userId?: string) {
  ensureVapidConfigured();
  const supabase = getServerSupabase();

  let subscriptionQuery = supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth');

  if (userId) {
    subscriptionQuery = subscriptionQuery.eq('user_id', userId);
  }

  const { data: subs, error } = await subscriptionQuery;

  if (error) {
    throw new Error(`Error leyendo push_subscriptions: ${error.message}`);
  }

  const subscriptions = (subs || []) as SubscriptionRow[];
  if (subscriptions.length === 0) {
    return { total: 0, sent: 0, removed: 0, errors: [] as string[] };
  }

  let sent = 0;
  const expiredIds: string[] = [];
  const errors: string[] = [];

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload)
        );
        sent += 1;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        const body = (err as { body?: string; message?: string })?.body || (err as Error)?.message || 'Error desconocido';
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id);
        } else {
          console.error('Error enviando push:', statusCode, body);
          errors.push(`${statusCode ?? 'ERR'}: ${body}`);
        }
      }
    })
  );

  if (expiredIds.length > 0) {
    await supabase.from('push_subscriptions').delete().in('id', expiredIds);
  }

  return { total: subscriptions.length, sent, removed: expiredIds.length, errors };
}
