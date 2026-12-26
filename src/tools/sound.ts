let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedCtx) {
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {
        /* autoplay policy — will resume on next user gesture */
      });
    }
    return sharedCtx;
  }
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    sharedCtx = new Ctor();
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {
        /* ignore */
      });
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Low, punchy rubber-stamp thump for ACQUITTED/GUILTY/BOOKED slams.
 */
export function playStampThud(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // Sub punch body
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.65, now + 0.008);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);

    // Paper-slap transient
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.08);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.07);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.08);
  } catch {
    /* ignore audio errors */
  }
}

/**
 * Short mechanical camera shutter double-click noise burst.
 */
export function playShutterClick(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const clicks = [
      { offset: 0, dur: 0.024, freq: 2400, gain: 0.36 },
      { offset: 0.042, dur: 0.028, freq: 1550, gain: 0.26 },
    ];
    for (const c of clicks) {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, c.dur);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(c.freq, now + c.offset);
      bp.Q.setValueAtTime(1.8, now + c.offset);
      const g = ctx.createGain();
      g.gain.setValueAtTime(c.gain, now + c.offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + c.offset + c.dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now + c.offset);
      src.stop(now + c.offset + c.dur + 0.005);
    }
  } catch {
    /* ignore audio errors */
  }
}

/**
 * Bright crisp 2-note chime when a case or mini-game is acquitted.
 */
export function playAcquittedChime(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 587.33, offset: 0, dur: 0.22 }, // D5
      { freq: 880.0, offset: 0.11, dur: 0.38 }, // A5
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.offset);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(n.freq * 2, now + n.offset);

      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.18, now + n.offset);

      g.gain.setValueAtTime(0.001, now + n.offset);
      g.gain.linearRampToValueAtTime(0.24, now + n.offset + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.offset + n.dur);

      osc.connect(g);
      overtone.connect(overGain);
      overGain.connect(g);
      g.connect(ctx.destination);

      osc.start(now + n.offset);
      overtone.start(now + n.offset);
      osc.stop(now + n.offset + n.dur + 0.02);
      overtone.stop(now + n.offset + n.dur + 0.02);
    }
  } catch {
    /* ignore audio errors */
  }
}

/**
 * Dry ironic courtroom buzzer / double gavel reject tone.
 */
export function playGuiltyBuzzer(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const bursts = [
      { offset: 0, dur: 0.14, f1: 156, f2: 147 },
      { offset: 0.17, dur: 0.22, f1: 132, f2: 123 },
    ];
    for (const b of bursts) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o1.type = 'sawtooth';
      o2.type = 'square';
      o1.frequency.setValueAtTime(b.f1, now + b.offset);
      o2.frequency.setValueAtTime(b.f2, now + b.offset);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(680, now + b.offset);

      g.gain.setValueAtTime(0.001, now + b.offset);
      g.gain.linearRampToValueAtTime(0.14, now + b.offset + 0.01);
      g.gain.setValueAtTime(0.12, now + b.offset + b.dur - 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + b.offset + b.dur);

      o1.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);

      o1.start(now + b.offset);
      o2.start(now + b.offset);
      o1.stop(now + b.offset + b.dur + 0.02);
      o2.stop(now + b.offset + b.dur + 0.02);
    }
  } catch {
    /* ignore audio errors */
  }
}

/**
 * Safe wrapper around Vibration API for tactile stamp/shutter feedback.
 */
export function haptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    /* ignore unsupported environments */
  }
}
