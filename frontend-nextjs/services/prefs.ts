// Preferencias de aviso de este dispositivo
const KEY = 'restaurante_prefs';

export interface Prefs { sound: boolean; vibrate: boolean; }

export function getPrefs(): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { sound: saved.sound !== false, vibrate: saved.vibrate !== false };
  } catch {
    return { sound: true, vibrate: true };
  }
}

export function setPrefs(prefs: Prefs) {
  localStorage.setItem(KEY, JSON.stringify(prefs));
}
