// Aviso sonoro corto. Los navegadores bloquean el audio hasta que el usuario toca la página,
// por eso el contexto se desbloquea en el primer clic o toque.
let ctx: AudioContext | undefined;

function context() {
  ctx ??= new AudioContext();
  return ctx;
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    try {
      void context().resume();
    } catch {
      /* sin audio disponible */
    }
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}

export function beep() {
  try {
    const c = context();
    if (c.state === 'suspended') void c.resume();
    [880, 1175].forEach((freq, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      const t = c.currentTime + i * 0.2;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
    navigator.vibrate?.(200);
  } catch {
    /* el navegador puede bloquear el audio */
  }
}
