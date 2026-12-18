"use client";

import { getDeviceCapabilities } from "@/lib/deviceTier";

export type SakugaSoundKind =
  | "tick"
  | "whoosh"
  | "sparkle"
  | "puff"
  | "pop"
  | "stamp"
  | "rumble"
  | "impact";

const STORAGE_KEY = "fluffnii-sakuga-sfx";
const MASTER_GAIN = 0.24;
const MOCHI_LOWPASS_HZ = 2400;
const MOCHI_LOWPASS_Q = 0.55;
const NOISE_DURATION_SEC = 0.28;
const HOVER_BURST_WINDOW_MS = 900;

let ctx: AudioContext | null = null;
let mochiBus: GainNode | null = null;
let mochiFilter: BiquadFilterNode | null = null;
let masterGain: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let shutterBuf1: AudioBuffer | null = null;
let shutterBuf2: AudioBuffer | null = null;
let shutterSampleRate = 0;
let enabledCache: boolean | null = null;
let listenersInitialized = false;
let activationAttached = false;
let gestureHandler: (() => void) | null = null;
let resumePromise: Promise<void> | null = null;

const ACTIVATION_EVENTS = [
  "pointerdown",
  "keydown",
  "touchstart",
  "click",
] as const;

const listeners = new Set<(enabled: boolean) => void>();
const lastPlayed: Partial<Record<SakugaSoundKind, number>> = Object.create(null);
const hoverTimestamps: number[] = [];

function parseStoredFlag(raw: string | null): boolean {
  if (raw === "false" || raw === "0" || raw === "off") return false;
  return true;
}

function readStoredEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return parseStoredFlag(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return true;
  }
}

function writeStoredEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage quota or privacy mode failures.
  }
}

function notifySubscribers(enabled: boolean): void {
  listeners.forEach((listener) => {
    try {
      listener(enabled);
    } catch {
      // Isolate subscriber errors so remaining listeners still sync.
    }
  });
}

function resetAudioGraph(): void {
  ctx = null;
  mochiBus = null;
  mochiFilter = null;
  masterGain = null;
  noiseBuf = null;
  shutterBuf1 = null;
  shutterBuf2 = null;
  shutterSampleRate = 0;
  resumePromise = null;
}

function removeActivationListeners(): void {
  if (typeof window === "undefined" || !activationAttached || !gestureHandler) {
    return;
  }
  for (const eventName of ACTIVATION_EVENTS) {
    window.removeEventListener(eventName, gestureHandler, { capture: true });
  }
  activationAttached = false;
}

function ensureAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & {
    webkitAudioContext?: typeof AudioContext;
  };
  const AudioCtor = window.AudioContext ?? win.webkitAudioContext;
  if (!AudioCtor) return null;

  if (ctx && ctx.state === "closed") {
    resetAudioGraph();
  }

  if (!ctx) {
    try {
      ctx = new AudioCtor();
      ctx.addEventListener?.("statechange", () => {
        if (ctx && ctx.state === "running") {
          removeActivationListeners();
        }
      });
    } catch {
      return null;
    }
  }

  if ((!mochiBus || !mochiFilter || !masterGain) && ctx) {
    mochiBus = ctx.createGain();
    mochiFilter = ctx.createBiquadFilter();
    mochiFilter.type = "lowpass";
    mochiFilter.frequency.value = MOCHI_LOWPASS_HZ;
    mochiFilter.Q.value = MOCHI_LOWPASS_Q;
    masterGain = ctx.createGain();
    masterGain.gain.value = MASTER_GAIN;
    mochiBus.connect(mochiFilter);
    mochiFilter.connect(masterGain);
    masterGain.connect(ctx.destination);
  }

  if (!noiseBuf && ctx) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * NOISE_DURATION_SEC));
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);

    // 3-pole Paul Kellet warm pink-noise approximation to avoid harsh white-noise hiss.
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let peak = 0.001;
    for (let i = 0; i < len; i += 1) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      const pink = b0 + b1 + b2 + w * 0.1848;
      data[i] = pink;
      const ap = Math.abs(pink);
      if (ap > peak) peak = ap;
    }
    for (let i = 0; i < len; i += 1) {
      data[i] = (data[i] / peak) * 0.92;
    }
  }

  if (ctx.state === "running") {
    removeActivationListeners();
  }

  return ctx;
}

function playSilentUnlockPulse(c: AudioContext): void {
  try {
    const buf = c.createBuffer(1, 1, c.sampleRate);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
  } catch {
    // Ignore unlock pulse errors when hardware audio is restricted.
  }
}

function resumeAudioCtx(c: AudioContext, withPulse = false): Promise<boolean> {
  if (c.state === "running") {
    removeActivationListeners();
    return Promise.resolve(true);
  }
  if (c.state === "closed") return Promise.resolve(false);
  if (withPulse) {
    playSilentUnlockPulse(c);
  }
  if (!resumePromise) {
    resumePromise = c
      .resume()
      .catch(() => {})
      .finally(() => {
        resumePromise = null;
        if ((c.state as AudioContextState) === "running") {
          removeActivationListeners();
        }
      });
  }
  return resumePromise.then(() => (c.state as AudioContextState) === "running");
}

function ensureBrowserListeners(): void {
  if (typeof window === "undefined" || typeof document === "undefined" || listenersInitialized) {
    return;
  }
  listenersInitialized = true;

  gestureHandler = () => {
    if (ctx && ctx.state === "running") {
      removeActivationListeners();
      return;
    }
    if (!isSakugaAudioEnabled()) return;
    const caps = getDeviceCapabilities();
    if (caps.isReducedMotion || caps.tier === "reduced-motion") return;
    unlockSakugaAudio();
  };

  if (!(ctx && ctx.state === "running")) {
    activationAttached = true;
    for (const eventName of ACTIVATION_EVENTS) {
      window.addEventListener(eventName, gestureHandler, {
        capture: true,
        passive: true,
      });
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && ctx && ctx.state === "suspended" && isSakugaAudioEnabled()) {
      const caps = getDeviceCapabilities();
      if (!caps.isReducedMotion && caps.tier !== "reduced-motion") {
        void resumeAudioCtx(ctx, false);
      }
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    const next = parseStoredFlag(event.newValue);
    if (enabledCache !== next) {
      enabledCache = next;
      notifySubscribers(next);
    }
  });
}

if (typeof window !== "undefined") {
  ensureBrowserListeners();
}

/** Returns whether procedural Mochi Felt UI audio is currently enabled (SSR-safe, default `true`). */
export function isSakugaAudioEnabled(): boolean {
  if (typeof window === "undefined") return true;
  ensureBrowserListeners();
  if (enabledCache === null) {
    enabledCache = readStoredEnabled();
  }
  return enabledCache;
}

function setSakugaAudioEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  ensureBrowserListeners();
  const next = Boolean(enabled);
  const prev = isSakugaAudioEnabled();
  enabledCache = next;
  writeStoredEnabled(next);
  if (prev !== next) {
    notifySubscribers(next);
  }
}

/** Flips the Mochi Felt UI audio enabled state and returns the updated value. */
export function toggleSakugaAudio(): boolean {
  const next = !isSakugaAudioEnabled();
  setSakugaAudioEnabled(next);
  return next;
}

/** Subscribes to Mochi Felt UI audio enabled-state changes across components and browser tabs. */
export function subscribeSakugaAudio(
  listener: (enabled: boolean) => void
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  ensureBrowserListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Creates and resumes the shared Web Audio context from a user gesture. */
export function unlockSakugaAudio(): void {
  if (typeof window === "undefined") return;
  ensureBrowserListeners();
  const c = ensureAudioCtx();
  if (!c) return;
  if (c.state === "running") {
    removeActivationListeners();
    return;
  }
  if (c.state === "suspended") {
    void resumeAudioCtx(c, true);
  }
}

function computeHoverScale(isHover: boolean): number {
  if (!isHover) return 1;
  const now = performance.now();
  while (hoverTimestamps.length > 0 && now - hoverTimestamps[0] > HOVER_BURST_WINDOW_MS) {
    hoverTimestamps.shift();
  }
  hoverTimestamps.push(now);
  const burst = Math.max(0, hoverTimestamps.length - 1);
  return Math.max(0.42, 1 - burst * 0.16);
}

interface ToneOptions {
  type?: OscillatorType;
  f0: number;
  f1?: number;
  dur: number;
  attack?: number;
  vol: number;
  delay?: number;
  jitter?: boolean;
}

interface NoiseOptions {
  filterType?: BiquadFilterType;
  f0: number;
  f1?: number;
  q?: number;
  dur: number;
  attack?: number;
  vol: number;
  delay?: number;
}

function playTone(c: AudioContext, out: GainNode, opts: ToneOptions): void {
  const t = c.currentTime + (opts.delay ?? 0);
  const jitter = opts.jitter !== false ? 1 + (Math.random() * 0.03 - 0.015) : 1;
  const osc = c.createOscillator();
  const gain = c.createGain();
  const atk = opts.attack ?? 0.01;
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(opts.f0 * jitter, t);
  if (opts.f1 !== undefined && opts.f1 !== opts.f0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.f1 * jitter), t + opts.dur);
  }
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(Math.max(0.0002, opts.vol), t + atk);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
  osc.connect(gain);
  gain.connect(out);
  osc.start(t);
  osc.stop(t + opts.dur + 0.02);
}

function playNoise(c: AudioContext, out: GainNode, opts: NoiseOptions): void {
  if (!noiseBuf) return;
  const t = c.currentTime + (opts.delay ?? 0);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const filt = c.createBiquadFilter();
  filt.type = opts.filterType ?? "lowpass";
  filt.Q.value = opts.q ?? 0.9;
  filt.frequency.setValueAtTime(opts.f0, t);
  if (opts.f1 !== undefined && opts.f1 !== opts.f0) {
    filt.frequency.exponentialRampToValueAtTime(Math.max(80, opts.f1), t + opts.dur);
  }
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(Math.max(0.0002, opts.vol), t + (opts.attack ?? 0.012));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
  src.connect(filt);
  filt.connect(gain);
  gain.connect(out);
  src.start(t);
  src.stop(t + opts.dur + 0.025);
}

function playPurr(c: AudioContext, out: GainNode, scale: number): void {
  const t = c.currentTime;
  const dur = 0.21;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(720, t);
  lp.Q.value = 0.65;

  const tremoloGain = c.createGain();
  tremoloGain.gain.setValueAtTime(0.72, t);

  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  lfo.type = "sine";
  lfo.frequency.setValueAtTime(22, t);
  lfoGain.gain.setValueAtTime(0.28, t);
  lfo.connect(lfoGain);
  lfoGain.connect(tremoloGain.gain);

  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.72 * scale, t + 0.022);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  const voices: Array<{ type: OscillatorType; f: number; vol: number }> = [
    { type: "triangle", f: 165, vol: 0.55 },
    { type: "sine", f: 247.5, vol: 0.35 },
    { type: "triangle", f: 330, vol: 0.2 },
  ];

  lp.connect(tremoloGain);
  tremoloGain.connect(env);
  env.connect(out);

  for (const v of voices) {
    const osc = c.createOscillator();
    const vg = c.createGain();
    osc.type = v.type;
    osc.frequency.setValueAtTime(v.f, t);
    vg.gain.setValueAtTime(v.vol, t);
    osc.connect(vg);
    vg.connect(lp);
    osc.start(t);
    osc.stop(t + dur + 0.025);
  }

  lfo.start(t);
  lfo.stop(t + dur + 0.025);
}

function scheduleMochiSound(
  c: AudioContext,
  out: GainNode,
  kind: SakugaSoundKind,
  scale: number
): void {
  switch (kind) {
    case "tick":
      playTone(c, out, { type: "triangle", f0: 520, f1: 340, dur: 0.055, attack: 0.006, vol: 0.52 * scale });
      playTone(c, out, { type: "sine", f0: 260, f1: 190, dur: 0.05, attack: 0.006, vol: 0.38 * scale });
      break;
    case "whoosh":
      playNoise(c, out, { filterType: "bandpass", f0: 480, f1: 1250, q: 1.1, dur: 0.125, attack: 0.014, vol: 0.62 * scale });
      playTone(c, out, { type: "sine", f0: 392, f1: 587.33, dur: 0.115, attack: 0.014, vol: 0.26 * scale });
      break;
    case "sparkle":
      playTone(c, out, { type: "sine", f0: 698.46, f1: 698.46, dur: 0.13, attack: 0.01, vol: 0.46 * scale, delay: 0 });
      playTone(c, out, { type: "sine", f0: 880, f1: 880, dur: 0.15, attack: 0.01, vol: 0.4 * scale, delay: 0.05 });
      playTone(c, out, { type: "sine", f0: 1046.5, f1: 1046.5, dur: 0.11, attack: 0.01, vol: 0.14 * scale, delay: 0.095 });
      break;
    case "puff":
      playTone(c, out, { type: "sine", f0: 340, f1: 215, dur: 0.095, attack: 0.01, vol: 0.64 * scale });
      playNoise(c, out, { filterType: "bandpass", f0: 650, f1: 320, q: 0.9, dur: 0.095, attack: 0.012, vol: 0.55 * scale });
      break;
    case "pop":
      playTone(c, out, { type: "sine", f0: 340, f1: 660, dur: 0.088, attack: 0.008, vol: 0.66 * scale });
      playTone(c, out, { type: "sine", f0: 680, f1: 990, dur: 0.052, attack: 0.008, vol: 0.18 * scale });
      break;
    case "stamp":
      playTone(c, out, { type: "triangle", f0: 280, f1: 175, dur: 0.055, attack: 0.007, vol: 0.48 * scale, delay: 0 });
      playTone(c, out, { type: "sine", f0: 523.25, f1: 523.25, dur: 0.105, attack: 0.01, vol: 0.48 * scale, delay: 0 });
      playTone(c, out, { type: "sine", f0: 698.46, f1: 698.46, dur: 0.14, attack: 0.01, vol: 0.46 * scale, delay: 0.048 });
      break;
    case "rumble":
      playPurr(c, out, scale);
      break;
    case "impact":
      playTone(c, out, { type: "sine", f0: 220, f1: 110, dur: 0.135, attack: 0.01, vol: 0.56 * scale, delay: 0 });
      for (const n of [
        { f: 349.23, d: 0, dur: 0.17 },
        { f: 440.0, d: 0.042, dur: 0.19 },
        { f: 523.25, d: 0.084, dur: 0.21 },
        { f: 698.46, d: 0.126, dur: 0.23 },
      ]) {
        playTone(c, out, { type: "sine", f0: n.f, f1: n.f, dur: n.dur, attack: 0.012, vol: 0.36 * scale, delay: n.d });
      }
      break;
  }
}

function buildShutterBuffer(c: AudioContext, dur: number): AudioBuffer {
  const bufferSize = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    const env = Math.pow(1 - i / bufferSize, 2.4);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  return buffer;
}

function ensureShutterBuffers(c: AudioContext): [AudioBuffer, AudioBuffer] {
  if (!shutterBuf1 || !shutterBuf2 || shutterSampleRate !== c.sampleRate) {
    shutterSampleRate = c.sampleRate;
    shutterBuf1 = buildShutterBuffer(c, 0.028);
    shutterBuf2 = buildShutterBuffer(c, 0.04);
  }
  return [shutterBuf1, shutterBuf2];
}

function scheduleShutterClick(c: AudioContext): void {
  const now = c.currentTime;
  const [buf1, buf2] = ensureShutterBuffers(c);

  const fireBurst = (buf: AudioBuffer, t: number, freq: number, dur: number, gainPeak: number) => {
    const noise = c.createBufferSource();
    noise.buffer = buf;

    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 1.8;

    const gain = c.createGain();
    gain.gain.setValueAtTime(gainPeak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    noise.start(t);
    noise.stop(t + dur);
  };

  fireBurst(buf1, now, 1800, 0.028, 0.35);
  fireBurst(buf2, now + 0.055, 1200, 0.04, 0.28);
}

/** Plays a two-stage mechanical camera shutter click using the shared Web Audio context. */
export function playShutterClick(): void {
  if (typeof window === "undefined") return;
  ensureBrowserListeners();
  if (!isSakugaAudioEnabled()) return;

  const caps = getDeviceCapabilities();
  if (caps.isReducedMotion || caps.tier === "reduced-motion") return;

  const c = ensureAudioCtx();
  if (!c) return;

  if (c.state !== "running") {
    void resumeAudioCtx(c, true).then((running) => {
      if (running && isSakugaAudioEnabled()) {
        scheduleShutterClick(c);
      }
    });
    return;
  }

  scheduleShutterClick(c);
}

/** Plays a cozy, low-fatigue Mochi Felt UI sound with autoplay, cooldown, hover anti-noise, and device-tier guards. */
export function playSakugaSound(
  kind: SakugaSoundKind,
  opts?: { isHover?: boolean }
): void {
  if (typeof window === "undefined") return;
  ensureBrowserListeners();
  if (!isSakugaAudioEnabled()) return;

  const caps = getDeviceCapabilities();
  if (caps.isReducedMotion || caps.tier === "reduced-motion") return;

  const isHover = Boolean(opts?.isHover);
  if (caps.tier === "low" && isHover) return;

  const nowMs = performance.now();
  const gapMs = isHover ? 140 : kind === "tick" || kind === "sparkle" ? 85 : 120;
  const prevMs = lastPlayed[kind];
  if (prevMs !== undefined && nowMs - prevMs < gapMs) return;

  // Never allocate AudioContext or pink-noise buffers on hover before user activation.
  if (isHover) {
    if (!ctx || ctx.state !== "running" || !mochiBus) return;
    lastPlayed[kind] = nowMs;
    const scale = computeHoverScale(true);
    scheduleMochiSound(ctx, mochiBus, kind, scale);
    return;
  }

  const c = ensureAudioCtx();
  const out = mochiBus;
  if (!c || !out) return;

  lastPlayed[kind] = nowMs;
  const scale = computeHoverScale(false);
  if (c.state !== "running") {
    void resumeAudioCtx(c, true).then((running) => {
      if (running && mochiBus && isSakugaAudioEnabled()) {
        scheduleMochiSound(c, mochiBus, kind, scale);
      }
    });
    return;
  }

  scheduleMochiSound(c, out, kind, scale);
}
