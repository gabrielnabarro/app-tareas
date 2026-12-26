'use client';

import { useState, useEffect } from 'react';
import { Bell, BellOff, Send } from 'lucide-react';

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

export default function PushNotificationButton() {
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const isSupported =
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;

    setSupported(isSupported);
    if (!isSupported) return;

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        setSubscribed(Boolean(sub));
      })
      .catch((err) => {
        console.error('Error registrando Service Worker:', err);
      });
  }, []);

  const handleEnable = async () => {
    setStatusMsg(null);
    if (!supported) {
      setStatusMsg('En iPhone: abrí Compartir -> "Agregar a inicio" y activalo desde la app instalada.');
      return;
    }

    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidPublicKey) {
      setStatusMsg('Falta NEXT_PUBLIC_VAPID_PUBLIC_KEY en las variables de entorno.');
      return;
    }

    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatusMsg('Permiso de notificaciones denegado en el navegador.');
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const subscription =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription.toJSON()),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo guardar la suscripción');
      }

      setSubscribed(true);
      setStatusMsg('Avisos activados en este dispositivo.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error activando avisos.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setStatusMsg(null);
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setStatusMsg('Avisos desactivados en este dispositivo.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error desactivando avisos.');
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setStatusMsg(null);
    setBusy(true);
    try {
      const res = await fetch('/api/push/test', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error enviando prueba');
      }
      setStatusMsg(
        `Enviada a ${data.sent}/${data.total} dispositivo(s).${
          data.errors?.length ? ` Error: ${data.errors[0]}` : ''
        }`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error enviando prueba.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        {subscribed ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={handleTest}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-50 disabled:opacity-50"
              title="Enviar notificación de prueba"
            >
              <Send className="w-3.5 h-3.5" /> Probar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDisable}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold disabled:opacity-50"
              title="Desactivar avisos en este dispositivo"
            >
              <BellOff className="w-3.5 h-3.5" /> Avisos activos
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={handleEnable}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-50 disabled:opacity-50"
          >
            <Bell className="w-3.5 h-3.5" /> Activar avisos
          </button>
        )}
      </div>
      {statusMsg && (
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 text-right max-w-xs">
          {statusMsg}
        </p>
      )}
    </div>
  );
}
