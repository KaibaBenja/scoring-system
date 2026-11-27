let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Desbloquea el contexto de audio ante una interacción del usuario
 * (ej. al tocar Iniciar Pelea) para asegurar que la bocina final suene siempre.
 */
export function primeAudio(): void {
  getAudioContext();
}

/**
 * Bocina oficial de fin de round sintetizada 100% offline con Web Audio API.
 * Emite un tono potente y claro tipo bocina de estadio/torneo (~1.35 s).
 */
export function playEndOfRoundHorn(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = 1.35;

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.001, now);
  masterGain.gain.exponentialRampToValueAtTime(0.45, now + 0.04);
  masterGain.gain.setValueAtTime(0.45, now + duration - 0.2);
  masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1400, now);
  filter.Q.setValueAtTime(1.5, now);

  filter.connect(masterGain);
  masterGain.connect(ctx.destination);

  // Acorde tipo bocina de torneo (fundamental + quinta + octava levemente desafinada)
  const voices: Array<{ freq: number; type: OscillatorType; gain: number }> = [
    { freq: 220, type: "sawtooth", gain: 0.45 },
    { freq: 277.18, type: "sawtooth", gain: 0.28 },
    { freq: 329.63, type: "triangle", gain: 0.35 },
    { freq: 442, type: "sawtooth", gain: 0.22 },
  ];

  for (const voice of voices) {
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = voice.type;
    osc.frequency.setValueAtTime(voice.freq, now);
    oscGain.gain.setValueAtTime(voice.gain, now);
    osc.connect(oscGain);
    oscGain.connect(filter);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }
}
