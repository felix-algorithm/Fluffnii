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
const MASTER_GAIN = 0.18;
const NOISE_DURATION_SEC = 0.25;

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let enabledCache: boolean | null = null;
let listenersInitialized = false;

const listeners = new Set<(enabled: boolean) => void>();
const lastPlayed: Partial<Record<SakugaSoundKind, number>> = Object.create(null);

function readStoredEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "false" || raw === "0") return false;
    return true;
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

function ensureAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & {
    webkitAudioContext?: typeof AudioContext;
  };
  const AudioCtor = window.AudioContext ?? win.webkitAudioContext;
  if (!AudioCtor) return null;

  if (!ctx) {
    try {
      ctx = new AudioCtor();
    } catch {
      return null;
    }
  }

  if (!masterGain && ctx) {
    masterGain = ctx.createGain();
    masterGain.gain.value = MASTER_GAIN;
    masterGain.connect(ctx.destination);
  }

  if (!noiseBuf && ctx) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * NOISE_DURATION_SEC));
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  return ctx;
}

function ensureBrowserListeners(): void {
  if (typeof window === "undefined" || typeof document === "undefined" || listenersInitialized) {
    return;
  }
  listenersInitialized = true;

  const onFirstGesture = () => {
    if (!isSakugaAudioEnabled()) return;
    const caps = getDeviceCapabilities();
    if (caps.isReducedMotion || caps.tier === "reduced-motion") return;
    unlockSakugaAudio();
  };

  document.addEventListener("pointerdown", onFirstGesture, {
    capture: true,
    passive: true,
  });
  document.addEventListener("keydown", onFirstGesture, {
    capture: true,
    passive: true,
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    const next = event.newValue === "false" || event.newValue === "0" ? false : true;
    if (enabledCache !== next) {
      enabledCache = next;
      notifySubscribers(next);
    }
  });
}

if (typeof window !== "undefined") {
  ensureBrowserListeners();
}

/** Returns whether procedural Sakuga UI audio is currently enabled (SSR-safe, default `true`). */
export function isSakugaAudioEnabled(): boolean {
  if (typeof window === "undefined") return true;
  ensureBrowserListeners();
  if (enabledCache === null) {
    enabledCache = readStoredEnabled();
  }
  return enabledCache;
}

/** Persists Sakuga UI audio enabled state and notifies active subscribers. */
export function setSakugaAudioEnabled(enabled: boolean): void {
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

/** Flips the Sakuga UI audio enabled state and returns the updated value. */
export function toggleSakugaAudio(): boolean {
  const next = !isSakugaAudioEnabled();
  setSakugaAudioEnabled(next);
  return next;
}

/** Subscribes to Sakuga UI audio enabled-state changes across components and browser tabs. */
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
  if (c.state === "suspended") {
    void c.resume().catch(() => {});
  }
}

/** Plays a soft procedural Nintendo/Anime-UI sound with autoplay, cooldown, and device-tier guards. */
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

  // Never allocate or resume AudioContext on hover before a user gesture unlocks audio.
  if (isHover) {
    if (!ctx || ctx.state !== "running") return;
  } else {
    unlockSakugaAudio();
  }

  const c = ctx;
  const out = masterGain;
  if (!c || !out) return;

  const nowMs = performance.now();
  const gapMs = kind === "tick" || kind === "sparkle" ? 85 : 120;
  const prevMs = lastPlayed[kind];
  if (prevMs !== undefined && nowMs - prevMs < gapMs) return;
  lastPlayed[kind] = nowMs;

  const t = c.currentTime;

  const tone = (
    type: OscillatorType,
    f0: number,
    f1: number,
    dur: number,
    vol = 0.6,
    delay = 0
  ) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t + delay);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + delay + dur);
    }
    gain.gain.setValueAtTime(0.0001, t + delay);
    gain.gain.linearRampToValueAtTime(vol, t + delay + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t + delay);
    osc.stop(t + delay + dur + 0.015);
  };

  const noise = (
    type: BiquadFilterType,
    f0: number,
    f1: number,
    q: number,
    dur: number,
    vol = 0.45
  ) => {
    if (!noiseBuf) return;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filt = c.createBiquadFilter();
    filt.type = type;
    filt.Q.value = q;
    filt.frequency.setValueAtTime(f0, t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(80, f1), t + dur);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(out);
    src.start(t);
    src.stop(t + dur + 0.02);
  };

  switch (kind) {
    case "tick":
      tone("triangle", 840, 460, 0.045, 0.42);
      break;
    case "whoosh":
      noise("bandpass", 650, 2600, 1.8, 0.11, 0.55);
      break;
    case "sparkle":
      tone("sine", 1046.5, 1046.5, 0.08, 0.34, 0);
      tone("sine", 1567.98, 1567.98, 0.11, 0.3, 0.04);
      break;
    case "puff":
      noise("lowpass", 950, 320, 0.8, 0.08, 0.5);
      tone("sine", 240, 140, 0.07, 0.28);
      break;
    case "pop":
      tone("sine", 270, 720, 0.085, 0.55);
      break;
    case "stamp":
      tone("triangle", 360, 140, 0.055, 0.55, 0);
      tone("sine", 1318.5, 1318.5, 0.09, 0.35, 0.032);
      break;
    case "rumble":
      tone("triangle", 120, 92, 0.12, 0.34, 0);
      tone("triangle", 145, 108, 0.11, 0.25, 0.04);
      break;
    case "impact":
      tone("sine", 165, 52, 0.16, 0.72, 0);
      tone("sine", 523.25, 523.25, 0.15, 0.28, 0.04);
      tone("sine", 659.25, 659.25, 0.16, 0.24, 0.07);
      tone("sine", 783.99, 783.99, 0.18, 0.24, 0.1);
      break;
  }
}
