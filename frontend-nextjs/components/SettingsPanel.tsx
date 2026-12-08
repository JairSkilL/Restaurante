'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getMessage } from '@/services/api';
import { isIOS, isStandalone } from '@/services/device';
import { getPrefs, setPrefs } from '@/services/prefs';
import { disablePush, enablePush, currentSubscription, pushSupported, savePushPrefs, sendTestPush } from '@/services/push';
import { alertUser } from '@/services/sound';

interface InstallEvent extends Event { prompt: () => Promise<void> }

export default function SettingsPanel() {
  const { token } = useAuth();
  const [sound, setSound] = useState(true);
  const [vibrate, setVibrate] = useState(true);
  const [pushOn, setPushOn] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | 'none'>('none');
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const prefs = getPrefs();
    setSound(prefs.sound);
    setVibrate(prefs.vibrate);
    setIos(isIOS());
    setInstalled(isStandalone());
    if (pushSupported()) {
      setPermission(Notification.permission);
      void currentSubscription().then((s) => setPushOn(!!s && Notification.permission === 'granted'));
    }
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallEvent(e as InstallEvent); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try { await action(); } catch (e) { setMessage(getMessage(e)); } finally { setBusy(false); }
  }

  const togglePush = () => run(async () => {
    if (pushOn) {
      await disablePush(token!);
      setPushOn(false);
      return;
    }
    const result = await enablePush(token!);
    setPermission(Notification.permission);
    if (result === 'ok') { setPushOn(true); setMessage('Listo: recibirás avisos en la barra de notificaciones.'); }
    else if (result === 'denied') setMessage('Bloqueaste las notificaciones. Actívalas en los ajustes del navegador o de la app.');
    else setMessage('Las notificaciones no están disponibles por ahora.');
  });

  const changePref = (key: 'sound' | 'vibrate', value: boolean) => {
    const next = { sound, vibrate, [key]: value };
    setSound(next.sound);
    setVibrate(next.vibrate);
    setPrefs(next);
    if (value) alertUser({ sound: key === 'sound', vibrate: key === 'vibrate' });
    if (pushOn && token) void savePushPrefs(token).catch(() => undefined);
  };

  const test = () => run(async () => {
    alertUser();
    if (!pushOn) return setMessage('Probaste el sonido y la vibración. Activa las notificaciones para probar la barra del celular.');
    const result = await sendTestPush(token!);
    setMessage(result.sent ? 'Te enviamos una notificación de prueba; mira la barra de tu celular.' : 'No se pudo enviar. Desactiva y vuelve a activar las notificaciones.');
  });

  const needsInstall = ios && !installed;
  return (
    <div className="settings">
      <h1>Configuración</h1>
      <p className="muted">Elige cómo quieres recibir los avisos de tus pedidos en este dispositivo.</p>

      <section className="panel">
        <h2>Notificaciones en el celular</h2>
        {needsInstall ? (
          <p>En iPhone/iPad las notificaciones solo funcionan con la app instalada (iOS 16.4 o superior): toca <b>Compartir</b> → <b>Agregar a pantalla de inicio</b>, abre la app desde su icono y vuelve a esta pantalla.</p>
        ) : permission === 'none' ? (
          <p className="muted">Este navegador no admite notificaciones.</p>
        ) : (
          <div className="setting-row">
            <div><b>Avisos en la barra de notificaciones</b><p className="muted">{pushOn ? 'Activados en este dispositivo.' : 'Desactivados.'}</p></div>
            <button type="button" className={pushOn ? 'outline' : ''} disabled={busy || permission === 'denied'} onClick={togglePush}>
              {pushOn ? 'Desactivar' : 'Activar'}
            </button>
          </div>
        )}
        {permission === 'denied' && <p className="error">Las notificaciones están bloqueadas en los ajustes del navegador.</p>}
        <p className="muted">En Android el tono lo define el sistema (ajustes del canal de notificaciones del navegador).</p>
      </section>

      <section className="panel">
        <h2>Sonido y vibración</h2>
        <div className="setting-row">
          <div><b>Sonido</b><p className="muted">Aviso sonoro mientras tienes la web abierta, y sonido de la notificación.</p></div>
          <label className="switch"><input type="checkbox" checked={sound} onChange={(e) => changePref('sound', e.target.checked)} aria-label="Sonido" /></label>
        </div>
        <div className="setting-row">
          <div><b>Vibración</b><p className="muted">Funciona en Android; iPhone no permite vibración desde la web.</p></div>
          <label className="switch"><input type="checkbox" checked={vibrate} onChange={(e) => changePref('vibrate', e.target.checked)} aria-label="Vibración" /></label>
        </div>
        <button type="button" className="outline" disabled={busy} onClick={test}>Probar aviso</button>
      </section>

      {!installed && (
        <section className="panel">
          <h2>Instalar la app</h2>
          {installEvent ? (
            <button type="button" onClick={() => void installEvent.prompt()}>Agregar a la pantalla de inicio</button>
          ) : ios ? (
            <p>Toca <b>Compartir</b> y luego <b>Agregar a pantalla de inicio</b>.</p>
          ) : (
            <p className="muted">En el menú del navegador elige «Instalar app» o «Agregar a pantalla de inicio».</p>
          )}
        </section>
      )}
      {message && <p role="status" className={message.startsWith('Listo') || message.startsWith('Te enviamos') ? 'ok' : 'muted'}>{message}</p>}
    </div>
  );
}
