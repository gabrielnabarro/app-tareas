'use client';

import { useEffect } from 'react';
import { useState } from 'react';
import { Bell, BellOff, LoaderCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { isNotificationAdmin } from '@/lib/admin';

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
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [allowed, setAllowed] = useState(false);

  const subscribeAndSave = async (reg: ServiceWorkerRegistration) => {
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidPublicKey) {
      window.alert('Las notificaciones no están configuradas en el servidor.');
      return;
    }

    const existing = await reg.pushManager.getSubscription();
    const subscription =
      existing ||
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      }));

    const { data } = await supabase.auth.getSession();
    const response = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(data.session?.access_token
          ? { Authorization: `Bearer ${data.session.access_token}` }
          : {}),
      },
      body: JSON.stringify(subscription.toJSON()),
    });

    if (!response.ok) {
      const result = await response.json();
      throw new Error(result.error || 'No se pudo guardar la suscripción.');
    }

    setSubscribed(true);
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setAllowed(isNotificationAdmin(data.user));
    });

    if (
      typeof window === 'undefined'
    ) {
      setPermission('unsupported');
      return;
    }

    if (
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      setPermission('unsupported');
      return;
    }

    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidPublicKey) {
      setPermission('unsupported');
      return;
    }

    setPermission(Notification.permission);

    let cancelled = false;

    navigator.serviceWorker
      .register('/sw.js')
      .then(async () => {
        const reg = await navigator.serviceWorker.ready;
        if (cancelled) return;
        const existing = await reg.pushManager.getSubscription();
        setSubscribed(Boolean(existing));
        if (Notification.permission === 'granted' && existing) await subscribeAndSave(reg);
      })
      .catch((err) => {
        console.error('Error inicializando notificaciones push:', err);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleNotifications = async () => {
    if (!allowed) {
      window.alert('Las notificaciones están habilitadas únicamente para la cuenta principal de Gabriel Nabarro.');
      return;
    }

    if (permission === 'unsupported') {
      window.alert(
        'En iPhone, las notificaciones push funcionan desde Safari al agregar Mi Agenda a Inicio y ejecutar la app instalada. Chrome iOS no admite esta suscripción web push.'
      );
      return;
    }

    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      let currentPermission = Notification.permission;

      if (currentPermission === 'default') {
        currentPermission = await Notification.requestPermission();
        setPermission(currentPermission);
        localStorage.setItem(PUSH_DECISION_KEY, currentPermission);
      }

      if (currentPermission !== 'granted') {
        window.alert(
          'Activá las notificaciones para Mi Agenda en Ajustes > Notificaciones. Si la app está instalada, buscala por el nombre.'
        );
        return;
      }

      await subscribeAndSave(reg);

      const testResponse = await fetch('/api/push/test', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`,
        },
      });
      const testResult = await testResponse.json();
      if (!testResponse.ok) throw new Error(testResult.error || 'No se pudo enviar la prueba.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'No se pudieron configurar las notificaciones.');
    } finally {
      setBusy(false);
    }
  };

  const isEnabled = permission === 'granted' && subscribed;

  if (!allowed) return null;

  return (
    <button
      type="button"
      onClick={() => void handleNotifications()}
      disabled={busy}
      aria-label={isEnabled ? 'Notificaciones activadas' : 'Configurar notificaciones'}
      title={isEnabled ? 'Notificaciones activadas' : 'Configurar notificaciones'}
      className="header-button inline-flex items-center justify-center w-11 h-11 rounded-[14px] disabled:opacity-50"
    >
      {busy ? (
        <LoaderCircle className="w-4 h-4 animate-spin" />
      ) : isEnabled ? (
        <Bell className="w-4 h-4" />
      ) : (
        <BellOff className="w-4 h-4" />
      )}
    </button>
  );
}
