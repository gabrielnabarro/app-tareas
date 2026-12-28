'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const PUSH_DECISION_KEY = 'mi_agenda_push_prompted';

export default function PushNotificationButton() {
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      return;
    }

    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidPublicKey) return;

    let cancelled = false;

    const subscribeAndSave = async (reg: ServiceWorkerRegistration) => {
      const existing = await reg.pushManager.getSubscription();
      const subscription =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));

      const { data } = await supabase.auth.getSession();
      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(data.session?.access_token
            ? { Authorization: `Bearer ${data.session.access_token}` }
            : {}),
        },
        body: JSON.stringify(subscription.toJSON()),
      });
    };

    const requestAndSubscribe = async (reg: ServiceWorkerRegistration) => {
      if (cancelled) return;
      try {
        if (Notification.permission === 'granted') {
          await subscribeAndSave(reg);
          return;
        }
        if (Notification.permission === 'denied') {
          localStorage.setItem(PUSH_DECISION_KEY, 'denied');
          return;
        }

        const permission = await Notification.requestPermission();
        localStorage.setItem(PUSH_DECISION_KEY, permission);
        if (permission === 'granted') {
          await subscribeAndSave(reg);
        }
      } catch {
        // Algunos navegadores (ej. iOS PWA) requieren un gesto del usuario para pedir permiso
      }
    };

    let cleanupGesture: (() => void) | undefined;

    navigator.serviceWorker
      .register('/sw.js')
      .then(async () => {
        const reg = await navigator.serviceWorker.ready;
        if (cancelled) return;

        if (Notification.permission === 'granted') {
          await subscribeAndSave(reg);
          return;
        }

        if (Notification.permission === 'default' && !localStorage.getItem(PUSH_DECISION_KEY)) {
          await requestAndSubscribe(reg);

          // Fallback para iOS PWA: si sigue en 'default', pide permiso en el primer toque
          if (!cancelled && Notification.permission === 'default') {
            const onFirstInteraction = () => {
              document.removeEventListener('pointerdown', onFirstInteraction);
              void requestAndSubscribe(reg);
            };
            document.addEventListener('pointerdown', onFirstInteraction, { once: true });
            cleanupGesture = () =>
              document.removeEventListener('pointerdown', onFirstInteraction);
          }
        }
      })
      .catch((err) => {
        console.error('Error inicializando notificaciones push:', err);
      });

    return () => {
      cancelled = true;
      cleanupGesture?.();
    };
  }, []);

  return null;
}
