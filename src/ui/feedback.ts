// Локальная обратная связь: короткий сигнал окончания отдыха через WebAudio (без аудио-ассетов).
// Контекст создаётся только после жеста пользователя (политика автозапуска браузеров).

let ctx: AudioContext | null = null;

type AudioCtor = typeof AudioContext;

/** Вызывать в обработчике тапа (кнопка «выполнено»), чтобы разрешить звук. */
export function primeAudio(): void {
  try {
    const Ctor: AudioCtor | undefined =
      typeof window !== 'undefined' ? (window.AudioContext || (window as any).webkitAudioContext) : undefined;
    if (!Ctor) return;
    ctx ??= new Ctor();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* звук недоступен — остаётся вибрация и визуальный сигнал */
  }
}

/** Короткий «динь» (две ноты), если звук разрешён. */
export function beep(): void {
  try {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    for (const [freq, at, dur] of [
      [880, 0, 0.12],
      [1174, 0.14, 0.18],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + at);
      gain.gain.exponentialRampToValueAtTime(0.18, now + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + at);
      osc.stop(now + at + dur + 0.02);
    }
  } catch {
    /* игнорируем: сигнал не критичен */
  }
}
