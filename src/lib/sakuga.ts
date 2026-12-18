"use client";

import type React from "react";
import {
  getDeviceCapabilities,
  subscribeDeviceTier,
  type DeviceTier,
} from "@/lib/deviceTier";
import { playSakugaSound, type SakugaSoundKind } from "@/lib/sakugaAudio";

export type SakugaSfxWord = "don" | "gogo" | "kachi" | "pon" | "shu" | "zuza";

export type SakugaSocialKind =
  | "twitter"
  | "discord"
  | "barq"
  | "facebook"
  | "bluesky";

interface SakugaPoint {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SakugaPalette {
  fill: string;
  shade: string;
  line: string;
  accent: string;
  ink: string;
  sfx: [string, string];
}

interface SakugaApi {
  readonly P: SakugaPalette;
  readonly calm: boolean;
  readonly tier?: string;
  setTier?: (tier: DeviceTier) => void;
  Spring: new (
    x?: number,
    k?: number,
    d?: number
  ) => {
    x: number;
    v: number;
    to: number;
    k: number;
    d: number;
    step: (dt: number) => number;
  };
  rnd: (a?: number, b?: number) => number;
  later: (ms: number, fn: () => void) => void;
  at: (el: Element, fx?: number, fy?: number) => SakugaPoint;
  puff: (
    x: number,
    y: number,
    opts?: {
      n?: number;
      size?: number;
      vx?: number;
      vy?: number;
      life?: number;
      spread?: number;
    }
  ) => void;
  burst: (
    x: number,
    y: number,
    opts?: { r?: number; spikes?: number; life?: number }
  ) => void;
  ticks: (
    x: number,
    y: number,
    opts?: {
      n?: number;
      r?: number;
      len?: number;
      dir?: number;
      life?: number;
      fan?: number;
    }
  ) => void;
  shards: (
    x: number,
    y: number,
    opts?: {
      n?: number;
      speed?: number;
      size?: number;
      life?: number;
      dir?: number;
      arc?: number;
      grav?: number;
    }
  ) => void;
  slash: (
    x: number,
    y: number,
    opts?: {
      len?: number;
      ang?: number;
      life?: number;
      thick?: number;
      col?: string;
    }
  ) => void;
  lines: (
    x: number,
    y: number,
    opts?: {
      n?: number;
      dir?: number;
      len?: number;
      spread?: number;
      life?: number;
    }
  ) => void;
  donut: (
    x: number,
    y: number,
    opts?: {
      r?: number;
      vx?: number;
      vy?: number;
      life?: number;
      tilt?: number;
    }
  ) => void;
  ring: (
    x: number,
    y: number,
    opts?: { rx?: number; ry?: number; life?: number; w?: number }
  ) => void;
  splash: (
    x: number,
    y: number,
    opts?: { w?: number; h?: number; life?: number }
  ) => void;
  kira: (
    x: number,
    y: number,
    opts?: { r?: number; life?: number; col?: string }
  ) => void;
  wob: (
    x: number,
    y: number,
    opts?: { dir?: number; r?: number; life?: number }
  ) => void;
  hollow: () => { col: string; edge: string };
  dotted: () => { dots: boolean; edge: string };
  sfx: (
    name: SakugaSfxWord,
    x: number,
    y: number,
    opts?: {
      size?: number;
      rot?: number;
      life?: number;
      col?: string;
      edge?: string;
      dots?: boolean;
    }
  ) => void;
}

declare global {
  interface Window {
    SakugaFX?: SakugaApi;
  }
}

type PointerLikeEvent = {
  pointerType?: string;
  clientX?: number;
};

interface SpringInstance {
  x: number;
  v: number;
  to: number;
  k: number;
  d: number;
  step: (dt: number) => number;
}

interface SpringEntry {
  el: HTMLElement;
  spring: SpringInstance;
  formatTransform: (y: number) => string;
}

interface CachedInputMetrics {
  padLeft: number;
  padTop: number;
  lineHeight: number;
  font: string;
  cachedAt: number;
}

const STICKER_WARM_BUTTER = "#fceea3";
const STICKER_WARM_CORAL = "#f47b86";
const STICKER_WARM_BLUSH = "#fbd1cc";
const STICKER_LIGHT_ACCENT = "#d1284b";
const STICKER_SKY = "#38bdf8";

const PALETTE_LIGHT: SakugaPalette = {
  fill: "#fdfcf9",
  shade: "#eee8da",
  line: "#241c15",
  accent: STICKER_LIGHT_ACCENT,
  ink: "#241c15",
  sfx: ["#fdfcf9", "#241c15"],
};

const PALETTE_DARK: SakugaPalette = {
  fill: "#f3efe5",
  shade: "#b0a898",
  line: "#090806",
  accent: STICKER_WARM_CORAL,
  ink: "#161511",
  sfx: [STICKER_WARM_BUTTER, "#161511"],
};

const INPUT_DELETE_COOLDOWN_MS = 110;
const INPUT_METRICS_TTL_MS = 5000;
const LOW_TIER_GLOBAL_HOVER_MS = 220;

let cachedTier: DeviceTier | null = null;
let tierSubscribed = false;
let textMeasureCtx: CanvasRenderingContext2D | null = null;
let springRafId = 0;
let springLastTime = 0;
let lastLowHoverAt = -Infinity;
let lastTrailAt = -Infinity;
let trailToggle = false;

const activeSprings = new Map<HTMLElement, SpringEntry>();
const inputDeleteTimestamps = new WeakMap<HTMLElement, number>();
const inputMetricsCache = new WeakMap<HTMLElement, CachedInputMetrics>();
const hoverCooldowns = new WeakMap<Element, number>();

function getCurrentTier(): DeviceTier {
  if (typeof window === "undefined") return "mid";
  if (cachedTier === null) {
    cachedTier = getDeviceCapabilities().tier;
  }
  if (!tierSubscribed) {
    tierSubscribed = true;
    subscribeDeviceTier(() => {
      const nextTier = getDeviceCapabilities().tier;
      cachedTier = nextTier;
      window.SakugaFX?.setTier?.(nextTier);
    });
  }
  return cachedTier;
}

if (typeof window !== "undefined") {
  getCurrentTier();
}

function isDarkThemeActive(): boolean {
  return (
    typeof document !== "undefined" &&
    document.documentElement.dataset.theme === "dark"
  );
}

function applyPalette(fx: SakugaApi, palette: SakugaPalette, shadeOverride?: string, accentOverride?: string): void {
  fx.P.fill = palette.fill;
  fx.P.shade = shadeOverride ?? palette.shade;
  fx.P.line = palette.line;
  fx.P.accent = accentOverride ?? palette.accent;
  fx.P.ink = palette.ink;
  fx.P.sfx = [palette.sfx[0], palette.sfx[1]];
}

function getSakuga(onDark?: boolean, opts?: { warmShade?: boolean; accent?: string }): SakugaApi | null {
  if (typeof window === "undefined") return null;
  const fx = window.SakugaFX;
  if (!fx) return null;

  const tier = getCurrentTier();
  fx.setTier?.(tier);
  if (fx.calm || tier === "reduced-motion") return null;

  const darkSurface = onDark ?? isDarkThemeActive();
  const base = darkSurface ? PALETTE_DARK : PALETTE_LIGHT;
  const shadeOverride = opts?.warmShade && !darkSurface ? STICKER_WARM_BLUSH : undefined;
  applyPalette(fx, base, shadeOverride, opts?.accent);
  return fx;
}

function clampSfxX(x: number, halfWidth = 42): number {
  if (typeof window === "undefined") return x;
  const minX = window.scrollX + halfWidth;
  const maxX = window.scrollX + Math.max(window.innerWidth - halfWidth, halfWidth);
  return Math.min(maxX, Math.max(minX, x));
}

function isEventLike(val: unknown): val is PointerLikeEvent {
  return typeof val === "object" && val !== null && !("nodeType" in val);
}

function resolveSpringTarget(el: Element | null | undefined): HTMLElement | null {
  if (!el) return null;
  if (el.matches("[data-sakuga-spring]")) {
    return el instanceof HTMLElement ? el : null;
  }
  const markedChild = el.querySelector("[data-sakuga-spring]");
  if (markedChild instanceof HTMLElement) {
    return markedChild;
  }
  if (el.hasAttribute("data-magnetic") || el.hasAttribute("data-cursor-label")) {
    return null;
  }
  return el instanceof HTMLElement ? el : null;
}

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!textMeasureCtx) {
    const canvas = document.createElement("canvas");
    textMeasureCtx = canvas.getContext("2d");
  }
  return textMeasureCtx;
}

function getInputMetrics(
  el: HTMLInputElement | HTMLTextAreaElement,
  now: number
): CachedInputMetrics {
  const cached = inputMetricsCache.get(el);
  if (cached && now - cached.cachedAt < INPUT_METRICS_TTL_MS) {
    return cached;
  }
  const cs = window.getComputedStyle(el);
  const fontSize = parseFloat(cs.fontSize) || 15;
  const metrics: CachedInputMetrics = {
    padLeft: parseFloat(cs.paddingLeft) || 14,
    padTop: parseFloat(cs.paddingTop) || 14,
    lineHeight: parseFloat(cs.lineHeight) || fontSize * 1.45,
    font: cs.font || `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`,
    cachedAt: now,
  };
  inputMetricsCache.set(el, metrics);
  return metrics;
}

function getCaretPagePoint(
  el: HTMLInputElement | HTMLTextAreaElement,
  now: number
): { x: number; y: number } {
  const rect = el.getBoundingClientRect();
  const metrics = getInputMetrics(el, now);
  const maxLocalX = Math.max(20, rect.width - 44);
  const caretPos = el.selectionStart ?? el.value.length;
  const prefix = el.value.slice(0, caretPos);

  const ctx = getMeasureCtx();
  if (ctx && ctx.font !== metrics.font) {
    ctx.font = metrics.font;
  }

  if (el.tagName === "TEXTAREA") {
    const lastNl = prefix.lastIndexOf("\n");
    const lastLine = lastNl === -1 ? prefix : prefix.slice(lastNl + 1);
    let lineCount = 1;
    for (let i = 0; i < prefix.length; i += 1) {
      if (prefix.charCodeAt(i) === 10) lineCount += 1;
    }
    const textW = ctx ? ctx.measureText(lastLine).width : lastLine.length * 8;
    const localX = Math.min(maxLocalX, Math.max(20, metrics.padLeft + textW - el.scrollLeft));
    const localY = Math.min(
      Math.max(20, rect.height - 20),
      Math.max(20, metrics.padTop + (lineCount - 0.5) * metrics.lineHeight - el.scrollTop)
    );
    return {
      x: rect.left + window.scrollX + (Number.isFinite(localX) ? localX : 24),
      y: rect.top + window.scrollY + (Number.isFinite(localY) ? localY : 24),
    };
  }

  const textW = ctx ? ctx.measureText(prefix).width : prefix.length * 8;
  const localX = Math.min(maxLocalX, Math.max(20, metrics.padLeft + textW - el.scrollLeft));
  return {
    x: rect.left + window.scrollX + (Number.isFinite(localX) ? localX : 24),
    y: rect.top + window.scrollY + rect.height * 0.5,
  };
}

function getMaxActiveSprings(tier: DeviceTier): number {
  if (tier === "low" || tier === "reduced-motion") return 1;
  if (tier === "mid") return 5;
  return 10;
}

function clearSpringEntry(el: HTMLElement): void {
  el.style.transform = "";
  el.style.willChange = "";
  activeSprings.delete(el);
}

function stepAllSprings(now: number): void {
  const dt = Math.min(0.034, Math.max(0.001, (now - springLastTime) / 1000));
  springLastTime = now;

  for (const [el, entry] of activeSprings) {
    if (!el.isConnected) {
      clearSpringEntry(el);
      continue;
    }
    const y = entry.spring.step(dt);
    if (Math.abs(y - 1) < 0.0008 && Math.abs(entry.spring.v) < 0.01) {
      clearSpringEntry(el);
    } else {
      el.style.transform = entry.formatTransform(y);
    }
  }

  if (activeSprings.size === 0) {
    springRafId = 0;
    return;
  }

  springRafId = window.requestAnimationFrame(stepAllSprings);
}

function runElementSpring(
  fx: SakugaApi,
  el: Element | null | undefined,
  from: number,
  k: number,
  d: number,
  formatTransform: (y: number) => string
): void {
  if (!el || !(el instanceof HTMLElement) || fx.calm || !el.isConnected) return;
  const tier = getCurrentTier();
  if (tier === "reduced-motion") return;

  if (activeSprings.has(el)) {
    activeSprings.delete(el);
  }

  const maxSprings = getMaxActiveSprings(tier);
  while (activeSprings.size >= maxSprings) {
    const oldest = activeSprings.keys().next().value;
    if (!oldest) break;
    clearSpringEntry(oldest);
  }

  const spring = new fx.Spring(1, k, d);
  spring.x = from;
  el.style.willChange = "transform";
  activeSprings.set(el, { el, spring, formatTransform });

  if (!springRafId) {
    springLastTime = performance.now();
    springRafId = window.requestAnimationFrame(stepAllSprings);
  }
}

function runScaleSpring(
  fx: SakugaApi,
  el: Element | null | undefined,
  from: number,
  k: number,
  d: number
): void {
  runElementSpring(fx, el, from, k, d, (y) => `scale(${y.toFixed(4)})`);
}

function runSquashSpring(
  fx: SakugaApi,
  el: Element | null | undefined,
  from: number,
  k: number,
  d: number,
  wide: number
): void {
  runElementSpring(
    fx,
    el,
    from,
    k,
    d,
    (y) => `scale(${(1 + (1 - y) * wide).toFixed(4)}, ${y.toFixed(4)})`
  );
}

function canFireHover(el: Element, cooldownMs: number, tier: DeviceTier): boolean {
  const now = performance.now();
  if (tier === "low" && now - lastLowHoverAt < LOW_TIER_GLOBAL_HOVER_MS) {
    return false;
  }
  const prev = hoverCooldowns.get(el);
  if (prev !== undefined && now - prev < cooldownMs) return false;
  hoverCooldowns.set(el, now);
  if (tier === "low") {
    lastLowHoverAt = now;
  }
  return true;
}

function prepareClickFx(
  el: Element | null | undefined,
  sound: SakugaSoundKind,
  opts?: { onDark?: boolean; warmShade?: boolean; accent?: string }
): { fx: SakugaApi; tier: DeviceTier; isLow: boolean } | null {
  if (!el || window.SakugaFX?.calm) return null;
  playSakugaSound(sound);
  const fx = getSakuga(opts?.onDark, {
    warmShade: opts?.warmShade,
    accent: opts?.accent,
  });
  if (!fx) return null;
  const tier = getCurrentTier();
  return { fx, tier, isLow: tier === "low" };
}

function prepareHoverFx(
  el: Element | null | undefined,
  cooldownByTier: [low: number, mid: number, high: number],
  opts?: {
    pointerOrEvent?: unknown;
    sound?: SakugaSoundKind;
    onDark?: boolean;
    skipLow?: boolean;
    skipLowSound?: boolean;
    warmShade?: boolean;
    accent?: string;
  }
): { fx: SakugaApi; tier: DeviceTier; isLow: boolean } | null {
  if (!el) return null;
  if (isEventLike(opts?.pointerOrEvent) && !isSakugaHoverPointer(opts.pointerOrEvent)) {
    return null;
  }
  const tier = getCurrentTier();
  if (opts?.skipLow && tier === "low") return null;
  const fx = getSakuga(opts?.onDark, {
    warmShade: opts?.warmShade,
    accent: opts?.accent,
  });
  if (!fx) return null;

  const cooldown =
    tier === "low"
      ? cooldownByTier[0]
      : tier === "mid"
        ? cooldownByTier[1]
        : cooldownByTier[2];
  if (!canFireHover(el, cooldown, tier)) return null;

  if (opts?.sound && !(opts.skipLowSound && tier === "low")) {
    playSakugaSound(opts.sound, { isHover: true });
  }
  return { fx, tier, isLow: tier === "low" };
}

function runDirectionalCardSpring(
  fx: SakugaApi,
  cardEl: Element,
  clientXOrEvent: number | PointerLikeEvent | undefined,
  tier: DeviceTier,
  opts: { from: number; k: number; d: number; lift: number; tilt: number; wide: number; use3dOnHigh?: boolean }
): void {
  const rect = cardEl.getBoundingClientRect();
  const clientX =
    typeof clientXOrEvent === "number"
      ? clientXOrEvent
      : isEventLike(clientXOrEvent) && typeof clientXOrEvent.clientX === "number"
        ? clientXOrEvent.clientX
        : rect.left + rect.width * 0.5;
  const entrySign = clientX < rect.left + rect.width * 0.5 ? -1 : 1;

  runElementSpring(fx, cardEl, opts.from, opts.k, opts.d, (y) => {
    const ty = ((1 - y) * opts.lift).toFixed(2);
    const sx = y.toFixed(4);
    const sy = (1 + (1 - y) * opts.wide).toFixed(4);
    if (tier === "mid") {
      return `translate3d(0, ${ty}px, 0) scale(${sx}, ${sy})`;
    }
    const rot = ((1 - y) * opts.tilt * entrySign).toFixed(2);
    const translate = opts.use3dOnHigh
      ? `translate3d(0, ${ty}px, 0)`
      : `translateY(${ty}px)`;
    return `${translate} rotate(${rot}deg) scale(${sx}, ${sy})`;
  });
}

interface ClickBurstPreset {
  sound: SakugaSoundKind;
  anchorX?: number;
  anchorY?: number;
  onDark?: boolean;
  spring?: { from: number; k: number; d: number; wide: number; resolveTarget?: boolean; skipLow?: boolean };
  burst: { r: [number, number]; spikes: [number, number]; life: number };
  shards?: {
    n: [number, number, number];
    speed: [number, number];
    size: number;
    life: [number, number];
    arc: number;
    grav: number;
    skipLow?: boolean;
  };
  highKira?: { dx: number; dy: number; r: number; life: number };
  sfx: { word: SakugaSfxWord; dy: number; size: [number, number]; rot: number; life: number };
}

function fireClickBurstPreset(
  el: Element | null | undefined,
  preset: ClickBurstPreset,
  accentColor?: string
): void {
  const ctx = prepareClickFx(el, preset.sound, {
    onDark: preset.onDark,
    accent: accentColor,
  });
  if (!ctx || !el) return;
  const { fx, tier, isLow } = ctx;

  if (preset.spring && !(preset.spring.skipLow && isLow)) {
    const target = preset.spring.resolveTarget ? resolveSpringTarget(el) : el;
    if (target) {
      runSquashSpring(fx, target, preset.spring.from, preset.spring.k, preset.spring.d, preset.spring.wide);
    }
  }

  const p = fx.at(el, preset.anchorX ?? 0.5, preset.anchorY ?? 0.45);
  fx.burst(p.x, p.y, {
    r: isLow ? preset.burst.r[0] : preset.burst.r[1],
    spikes: isLow ? preset.burst.spikes[0] : preset.burst.spikes[1],
    life: preset.burst.life,
  });

  if (preset.shards && !(preset.shards.skipLow && isLow)) {
    const n =
      tier === "low"
        ? preset.shards.n[0]
        : tier === "mid"
          ? preset.shards.n[1]
          : preset.shards.n[2];
    fx.shards(p.x, p.y, {
      n,
      speed: isLow ? preset.shards.speed[0] : preset.shards.speed[1],
      size: preset.shards.size,
      life: isLow ? preset.shards.life[0] : preset.shards.life[1],
      arc: preset.shards.arc,
      grav: preset.shards.grav,
    });
  }

  if (preset.highKira && tier === "high") {
    fx.kira(p.x + preset.highKira.dx, p.y + preset.highKira.dy, {
      r: preset.highKira.r,
      life: preset.highKira.life,
      col: STICKER_WARM_BUTTER,
    });
  }

  fx.sfx(preset.sfx.word, clampSfxX(p.x), p.y + preset.sfx.dy, {
    size: isLow ? preset.sfx.size[0] : preset.sfx.size[1],
    rot: preset.sfx.rot,
    life: preset.sfx.life,
  });
}

const CLICK_PRESETS = {
  contactCopy: {
    sound: "stamp",
    spring: { from: 0.9, k: 580, d: 14, wide: 0.45 },
    burst: { r: [20, 28], spikes: [9, 12], life: 0.3 },
    shards: { n: [0, 3, 5], speed: [150, 150], size: 4.5, life: [0.48, 0.48], arc: 2.2, grav: 340, skipLow: true },
    sfx: { word: "kachi", dy: -26, size: [38, 42], rot: -0.08, life: 0.68 },
  },
  contactBundle: {
    sound: "impact",
    burst: { r: [22, 30], spikes: [9, 12], life: 0.32 },
    highKira: { dx: 14, dy: -12, r: 9, life: 0.46 },
    sfx: { word: "don", dy: -28, size: [42, 48], rot: -0.1, life: 0.68 },
  },
  suitVip: {
    sound: "impact",
    spring: { from: 0.92, k: 560, d: 14, wide: 0.36, resolveTarget: true, skipLow: true },
    burst: { r: [22, 34], spikes: [9, 13], life: 0.34 },
    shards: { n: [4, 6, 9], speed: [160, 210], size: 5.5, life: [0.52, 0.72], arc: 6.28, grav: 280 },
    highKira: { dx: 16, dy: -14, r: 10, life: 0.5 },
    sfx: { word: "don", dy: -28, size: [42, 52], rot: -0.1, life: 0.7 },
  },
  suitPackage: {
    sound: "pop",
    spring: { from: 0.93, k: 560, d: 14, wide: 0.34, resolveTarget: true, skipLow: true },
    burst: { r: [20, 28], spikes: [8, 10], life: 0.3 },
    shards: { n: [3, 4, 6], speed: [140, 175], size: 4.5, life: [0.45, 0.58], arc: 4.2, grav: 280 },
    sfx: { word: "pon", dy: -24, size: [38, 44], rot: -0.1, life: 0.65 },
  },
} satisfies Record<string, ClickBurstPreset>;

/** Returns true for mouse/pen pointers and false for touch pointers. */
export function isSakugaHoverPointer(e: { pointerType?: string }): boolean {
  return e.pointerType !== "touch";
}

/** Add to estimate / inquiry button: burst + sparkles + crisp "pon" word */
export function fireSakugaAdd(el: Element | null | undefined): void {
  const ctx = prepareClickFx(el, "pop");
  if (!ctx || !el) return;
  const { fx, isLow } = ctx;

  const p = fx.at(el, 0.5, 0.5);
  fx.burst(p.x, p.y, {
    r: isLow ? 26 : 30,
    spikes: isLow ? 8 : 11,
    life: isLow ? 0.28 : 0.3,
  });
  fx.kira(p.x - Math.min(p.w * 0.28, 70), p.y - 16, {
    r: 8,
    life: isLow ? 0.42 : 0.5,
    col: STICKER_WARM_BUTTER,
  });
  if (!isLow) {
    fx.kira(p.x + Math.min(p.w * 0.28, 70), p.y - 14, {
      r: 7,
      life: 0.45,
      col: STICKER_WARM_CORAL,
    });
  }
  fx.sfx("pon", clampSfxX(p.x), p.y - 26, {
    size: 46,
    rot: -0.1,
    life: 0.72,
  });
}

/** Dark-surface Copy / Discord click: accent ticks + sparkle + "kachi" */
export function fireSakugaCopy(
  el: Element | null | undefined,
  onDark = true
): void {
  const ctx = prepareClickFx(el, "stamp", { onDark });
  if (!ctx || !el) return;
  const { fx, isLow } = ctx;

  const p = fx.at(el, 0.78, 0.35);
  fx.ticks(p.x, p.y, {
    n: isLow ? 2 : 4,
    r: 12,
    len: 9,
    dir: -0.75,
    life: isLow ? 0.3 : 0.36,
  });
  fx.kira(p.x + 12, p.y - 8, {
    r: 8.5,
    life: isLow ? 0.42 : 0.5,
    col: STICKER_WARM_BUTTER,
  });
  fx.sfx("kachi", clampSfxX(p.x), p.y - 24, {
    size: 44,
    rot: -0.08,
    life: 0.7,
  });
}

/**
 * Tier / package CTA click: canvas-only burst + ticks + sparkle so it never
 * conflicts with MagneticButton's GSAP transform.
 */
export function fireSakugaQuotePick(
  el: Element | null | undefined,
  _e?: unknown
): void {
  void _e;
  const ctx = prepareClickFx(el, "pop", { onDark: true });
  if (!ctx || !el) return;
  const { fx, isLow } = ctx;

  const p = fx.at(el, 0.5, 0.5);
  fx.burst(p.x, p.y, {
    r: isLow ? 28 : 34,
    spikes: isLow ? 8 : 12,
    life: 0.32,
  });
  fx.ticks(p.x + Math.min(p.w * 0.36, 72), p.y - 12, {
    n: isLow ? 2 : 3,
    r: 10,
    len: 9,
    dir: -0.65,
    life: 0.38,
  });
  fx.kira(p.x - Math.min(p.w * 0.32, 64), p.y - 14, {
    r: 8,
    life: 0.48,
    col: STICKER_WARM_BUTTER,
  });
}

/** Species filter pill / Craft slide tab switch: puff + accent ticks + subtle "shu" */
export function fireSakugaTabSwitch(
  el: Element | null | undefined,
  onDarkOrEvent: boolean | PointerLikeEvent = false
): void {
  const onDark = typeof onDarkOrEvent === "boolean" ? onDarkOrEvent : false;
  const ctx = prepareClickFx(el, "whoosh", { onDark });
  if (!ctx || !el) return;
  const { fx, isLow } = ctx;

  const p = fx.at(el, 0.5, 0.45);
  fx.puff(p.x, p.y + 4, {
    n: isLow ? 2 : 4,
    size: isLow ? 5.5 : 7,
    vx: 0,
    vy: -14,
    life: isLow ? 0.36 : 0.45,
    spread: 0.9,
  });
  fx.ticks(p.x, p.y - 10, {
    n: isLow ? 2 : 3,
    r: 10,
    len: 7,
    dir: -Math.PI / 2,
    life: 0.32,
  });
  fx.sfx("shu", clampSfxX(p.x), p.y - 22, {
    size: 38,
    rot: -0.1,
    life: 0.62,
  });
}

/**
 * Beat choreography on successful quote submission using the Sticker Sheet / Dark Vinyl palette.
 */
export function fireSakugaSubmitSuccess(el: Element | null | undefined): void {
  const ctx = prepareClickFx(el, "impact", { warmShade: true });
  if (!ctx || !el) return;
  const { fx, isLow } = ctx;

  const c = fx.at(el, 0.5, 0.28);
  const halfW = Math.min(c.w / 2, 130);
  const isCompact = window.innerWidth < 640;

  fx.burst(c.x, c.y, {
    r: isCompact ? 76 : 98,
    spikes: isLow ? 11 : 17,
    life: 0.48,
  });
  fx.shards(c.x, c.y, {
    n: isLow ? 5 : 11,
    speed: 260,
    size: 9,
    life: 0.95,
    arc: 6.28,
    grav: 300,
  });
  for (const [dx, dy] of [
    [-1, -0.5],
    [1, -1],
    [-1, 0.9],
    [1, 1],
  ] as const) {
    fx.puff(c.x + dx * (halfW + 6), c.y + dy * 26, {
      size: fx.rnd(12, 16),
      n: isLow ? 2 : 5,
      vx: dx * 46,
      vy: dy * 30 - 6,
      life: fx.rnd(0.75, 1.05),
    });
  }
  fx.sfx(
    "don",
    clampSfxX(c.x + 10, isCompact ? 64 : 96),
    c.y - (isCompact ? 64 : 84),
    {
      size: isCompact ? 124 : 176,
      rot: -0.12,
      life: 1.05,
    }
  );
  fx.ticks(c.x - (isCompact ? 68 : 96), c.y - (isCompact ? 52 : 70), {
    dir: -2.4,
    n: 2,
    r: 4,
    len: 22,
    life: 0.45,
  });
  fx.ticks(c.x + (isCompact ? 76 : 110), c.y - (isCompact ? 46 : 60), {
    dir: -0.7,
    n: 2,
    r: 4,
    len: 22,
    life: 0.45,
  });

  fx.later(200, () => {
    fx.wob(c.x - halfW - 8, c.y, { dir: -1 });
    fx.wob(c.x + halfW + 8, c.y, { dir: 1 });
    if (!isLow) {
      fx.shards(c.x - 30, c.y + 30, {
        n: 2,
        speed: 20,
        size: 6,
        dir: Math.PI / 2,
        arc: 1,
        grav: 380,
      });
      fx.shards(c.x + 34, c.y + 30, {
        n: 2,
        speed: 20,
        size: 6,
        dir: Math.PI / 2,
        arc: 1,
        grav: 380,
      });
    }
  });

  fx.later(420, () => {
    fx.kira(c.x + halfW - 16, c.y - 16, {
      r: 15,
      life: 1,
      col: STICKER_WARM_BUTTER,
    });
    fx.ticks(c.x + halfW - 2, c.y - 30, { dir: -0.8, n: 2, r: 6, len: 12 });
  });
}

/**
 * Input focus choreography: wedges fly off the top-right corner while the input container pops cleanly.
 */
export function fireSakugaInputFocus(fieldEl: HTMLElement | null): void {
  if (!fieldEl) return;
  const fx = getSakuga(undefined, { warmShade: true });
  if (!fx) return;

  const isLow = getCurrentTier() === "low";
  const c = fx.at(fieldEl, 1, 0);
  runScaleSpring(fx, fieldEl, 1.04, 700, 16);
  fx.ticks(c.x - 6, c.y - 4, {
    dir: -1.05,
    n: isLow ? 2 : 3,
    r: 5,
    len: 17,
    fan: 0.36,
    life: isLow ? 0.36 : 0.5,
  });
}

/**
 * Contact input delete-only smoke: kicks up dust near the caret when characters are deleted,
 * caching computed font/padding metrics per element to avoid synchronous getComputedStyle per keystroke.
 */
export function fireSakugaInputDelete(
  el: HTMLInputElement | HTMLTextAreaElement | null,
  deletedCount = 1,
  fieldEl?: HTMLElement | null
): void {
  if (!el || deletedCount <= 0) return;
  const now = performance.now();
  const prev = inputDeleteTimestamps.get(el) ?? 0;
  if (now - prev < INPUT_DELETE_COOLDOWN_MS) return;

  const fx = getSakuga(undefined, { warmShade: true });
  if (!fx) return;
  inputDeleteTimestamps.set(el, now);

  const isLow = getCurrentTier() === "low";
  runScaleSpring(fx, fieldEl ?? el, 0.985, 700, 16);

  const { x, y } = getCaretPagePoint(el, now);
  const isBulk = deletedCount >= 4;
  fx.puff(x, y + 6, {
    size: isBulk ? fx.rnd(6.5, 8.5) : fx.rnd(4.5, 6.5),
    n: isLow ? (isBulk ? 2 : 1) : isBulk ? 4 : 2,
    vy: -22,
    vx: fx.rnd(-10, 10),
    life: isLow ? 0.34 : 0.42,
  });

  if (!isLow && (isBulk || Math.random() < 0.35)) {
    fx.shards(x, y + 4, {
      n: isBulk ? 4 : 2,
      speed: 110,
      size: 3,
      life: 0.5,
    });
  } else if (isLow && isBulk) {
    fx.shards(x, y + 4, {
      n: 2,
      speed: 110,
      size: 3,
      life: 0.42,
    });
  }
}

/**
 * Checkbox beat choreography:
 * - Checked ON: spring rotate/pop + two slashes + speed lines + crystal shards + late glint + dotted "zuza"
 * - Unchecked OFF: quiet smoke puff undo
 */
export function fireSakugaCheckbox(
  el: Element | null | undefined,
  checked: boolean
): void {
  const ctx = prepareClickFx(el, checked ? "stamp" : "puff", { warmShade: true });
  if (!ctx || !el) return;
  const { fx, isLow } = ctx;

  runElementSpring(
    fx,
    el,
    0.68,
    600,
    13,
    (y) => `scale(${y.toFixed(4)}) rotate(${((1 - y) * 20).toFixed(2)}deg)`
  );

  const c = fx.at(el, 0.5, 0.5);
  if (!checked) {
    fx.puff(c.x, c.y, { size: 7, n: isLow ? 2 : 3, life: 0.4 });
    return;
  }

  const isCompact = window.innerWidth < 640;

  fx.slash(c.x + 8, c.y + 2, {
    len: isCompact ? 115 : 150,
    ang: -0.42,
    thick: isCompact ? 10 : 13,
    life: 0.5,
  });
  if (!isLow) {
    fx.slash(c.x - 6, c.y + 12, {
      len: isCompact ? 86 : 110,
      ang: 2.72,
      thick: isCompact ? 6 : 7,
      life: 0.55,
    });
  }
  fx.lines(c.x - 34, c.y + 26, {
    n: isLow ? 3 : 6,
    dir: 2.75,
    len: isCompact ? 46 : 60,
    spread: 14,
  });
  fx.shards(c.x, c.y, {
    n: isLow ? 3 : 6,
    speed: 190,
    size: 6,
    arc: 6.28,
    grav: 260,
  });
  fx.later(380, () =>
    fx.kira(c.x + 24, c.y - 22, { r: 9, col: STICKER_WARM_BUTTER })
  );
  fx.sfx(
    "zuza",
    clampSfxX(c.x + 30, isCompact ? 48 : 62),
    c.y - (isCompact ? 46 : 62),
    {
      size: isCompact ? 84 : 112,
      rot: -0.12,
      ...fx.dotted(),
    }
  );
}

/** Card hover: directional entry spring, corner ticks, and optional badge glint. */
export function fireSakugaCardHover(
  cardEl: Element | null | undefined,
  clientXOrEvent?: number | PointerLikeEvent,
  badgeEl?: Element | null
): void {
  const ctx = prepareHoverFx(cardEl, [600, 480, 380], {
    pointerOrEvent: clientXOrEvent,
    sound: "tick",
  });
  if (!ctx || !cardEl) return;
  const { fx, tier, isLow } = ctx;

  const corner = fx.at(cardEl, 0.985, 0.035);
  if (isLow) {
    fx.ticks(corner.x, corner.y, {
      n: 2,
      r: 9,
      len: 9,
      dir: -0.78,
      fan: 0.4,
      life: 0.26,
    });
    return;
  }

  runDirectionalCardSpring(fx, cardEl, clientXOrEvent, tier, {
    from: 0.972,
    k: 500,
    d: 15,
    lift: -115,
    tilt: 38,
    wide: 0.55,
  });

  fx.ticks(corner.x, corner.y, {
    n: tier === "mid" ? 2 : 3,
    r: 9,
    len: 10,
    dir: -0.78,
    fan: 0.44,
    life: 0.36,
  });

  if (tier === "high" && badgeEl) {
    const badgePt = fx.at(badgeEl, 0.94, 0.2);
    fx.kira(badgePt.x, badgePt.y, {
      r: 7.5,
      life: 0.46,
      col: STICKER_WARM_BUTTER,
    });
  }
}

/** Image zone hover: diagonal slash plus speed lines & "shu" SFX on fast sweeps. */
export function fireSakugaImageHover(
  imgZoneEl: Element | null | undefined,
  speedOrEvent: number | PointerLikeEvent = 0,
  moveDirRad = Math.PI
): void {
  const ctx = prepareHoverFx(imgZoneEl, [550, 460, 380], {
    pointerOrEvent: speedOrEvent,
    sound: "whoosh",
  });
  if (!ctx || !imgZoneEl) return;
  const { fx, tier, isLow } = ctx;

  const speedPxPerSec = typeof speedOrEvent === "number" ? speedOrEvent : 0;
  const slashCol = isDarkThemeActive() ? STICKER_WARM_BUTTER : STICKER_LIGHT_ACCENT;
  const slashPt = fx.at(imgZoneEl, 0.8, 0.32);

  fx.slash(slashPt.x, slashPt.y, {
    len: isLow ? 44 : 56,
    ang: -0.68,
    thick: isLow ? 5.5 : 6.5,
    life: isLow ? 0.24 : 0.32,
    col: slashCol,
  });

  if (isLow) return;

  const speedThreshold = tier === "mid" ? 950 : 750;
  if (speedPxPerSec > speedThreshold) {
    const mid = fx.at(imgZoneEl, 0.5, 0.5);
    fx.lines(mid.x, mid.y, {
      n: tier === "mid" ? 2 : 3,
      dir: moveDirRad,
      len: 28,
      spread: 18,
      life: 0.28,
    });
    fx.sfx("shu", clampSfxX(mid.x), mid.y - 26, {
      size: 38,
      rot: -0.1,
      life: 0.55,
    });
  }
}

/** Zoom button hover: pop spring + centered sparkle. */
export function fireSakugaZoomHover(
  zoomBtnEl: Element | null | undefined,
  e?: PointerLikeEvent
): void {
  const ctx = prepareHoverFx(zoomBtnEl, [320, 320, 320], {
    pointerOrEvent: e,
    sound: "sparkle",
    skipLow: true,
  });
  if (!ctx || !zoomBtnEl) return;
  const { fx } = ctx;

  runScaleSpring(fx, zoomBtnEl, 1.16, 620, 14);
  const p = fx.at(zoomBtnEl, 0.5, 0.5);
  fx.kira(p.x, p.y, { r: 8, life: 0.42, col: STICKER_WARM_BUTTER });
}

/** Image / zoom click: bright center glint + radial ticks. */
export function fireSakugaImageClick(
  el: Element | null | undefined,
  _e?: unknown
): void {
  void _e;
  const ctx = prepareClickFx(el, "pop");
  if (!ctx || !el) return;
  const { fx, isLow } = ctx;

  const p = fx.at(el, 0.5, 0.5);
  fx.kira(p.x, p.y, {
    r: 12,
    life: isLow ? 0.42 : 0.52,
    col: STICKER_WARM_BUTTER,
  });
  fx.ticks(p.x, p.y, {
    n: isLow ? 2 : 4,
    r: 15,
    len: 9,
    fan: 1.5,
    life: isLow ? 0.28 : 0.34,
  });
}

/** Secondary CTA hover: squash spring + left/right mini smoke puffs. */
export function fireSakugaCtaHover(
  btnEl: Element | null | undefined,
  onDarkOrEvent?: boolean | PointerLikeEvent
): void {
  const onDark = typeof onDarkOrEvent === "boolean" ? onDarkOrEvent : undefined;
  const ctx = prepareHoverFx(btnEl, [500, 340, 340], {
    pointerOrEvent: onDarkOrEvent,
    sound: "puff",
    onDark,
  });
  if (!ctx || !btnEl) return;
  const { fx, tier, isLow } = ctx;

  const left = fx.at(btnEl, 0.08, 0.5);
  const right = fx.at(btnEl, 0.92, 0.5);
  const n = isLow || tier === "mid" ? 2 : 3;
  const size = isLow ? 4.5 : 5.5;
  const vx = isLow ? 14 : 16;
  const vy = isLow ? -6 : -8;
  const life = isLow ? 0.28 : 0.4;

  if (!isLow) {
    runSquashSpring(fx, resolveSpringTarget(btnEl), 0.94, 520, 15, 0.52);
  }
  fx.puff(left.x, left.y, { n, size, vx: -vx, vy, life, spread: 0.8 });
  fx.puff(right.x, right.y, { n, size, vx, vy, life, spread: 0.8 });
}

/** Stepper "+" hover: pop spring + two upward accent ticks. */
export function fireSakugaStepPlusHover(
  btnEl: Element | null | undefined,
  onDark?: boolean
): void {
  const ctx = prepareHoverFx(btnEl, [320, 320, 320], {
    sound: "tick",
    onDark,
  });
  if (!ctx || !btnEl) return;
  const { fx, isLow } = ctx;

  const p = fx.at(btnEl, 0.5, 0.15);
  if (!isLow) {
    runScaleSpring(fx, btnEl, 1.12, 620, 14);
  }
  fx.ticks(p.x, p.y, {
    n: 2,
    r: 8,
    len: 7,
    dir: -Math.PI / 2,
    fan: 0.55,
    life: isLow ? 0.24 : 0.32,
  });
}

/** Stepper "-" / remove hover: compress spring + wobble marks on one or both sides. */
export function fireSakugaStepMinusHover(
  btnEl: Element | null | undefined,
  bothSides = false,
  onDark?: boolean
): void {
  const ctx = prepareHoverFx(btnEl, [360, 360, 360], {
    sound: "tick",
    onDark,
  });
  if (!ctx || !btnEl) return;
  const { fx, isLow } = ctx;

  const left = fx.at(btnEl, 0.02, 0.5);
  const life = isLow ? 0.26 : 0.36;
  if (!isLow) {
    runScaleSpring(fx, btnEl, 0.91, 580, 14);
  }
  fx.wob(left.x, left.y, { dir: -1, r: 9.5, life });
  if (!isLow && bothSides) {
    const right = fx.at(btnEl, 0.98, 0.5);
    fx.wob(right.x, right.y, { dir: 1, r: 9.5, life });
  }
}

/** Direct contact / copy action hover: squash spring + copy glint or outbound speed lines. */
export function fireSakugaContactHover(
  el: Element | null | undefined,
  isCopyAction = false,
  onDark = true
): void {
  const ctx = prepareHoverFx(el, [340, 340, 340], { onDark });
  if (!ctx || !el) return;
  const { fx, isLow } = ctx;

  if (!isLow) {
    runSquashSpring(fx, el, 0.96, 580, 15, 0.45);
  }
  if (isCopyAction) {
    const p = fx.at(el, 0.88, 0.4);
    fx.kira(p.x, p.y, {
      r: 7.5,
      life: isLow ? 0.28 : 0.44,
      col: STICKER_WARM_BUTTER,
    });
  } else {
    const p = fx.at(el, 0.95, 0.35);
    fx.lines(p.x, p.y, {
      n: isLow ? 2 : 3,
      dir: -0.65,
      len: 18,
      spread: 8,
      life: isLow ? 0.22 : 0.28,
    });
  }
}

/** Badge / price pill hover: pop spring + tumbling crystal shards + glint. */
export function fireSakugaShardHover(
  el: Element | null | undefined,
  onDarkOrEvent?: boolean | PointerLikeEvent
): void {
  const onDark = typeof onDarkOrEvent === "boolean" ? onDarkOrEvent : undefined;
  const ctx = prepareHoverFx(el, [550, 360, 360], {
    pointerOrEvent: onDarkOrEvent,
    sound: "sparkle",
    onDark,
  });
  if (!ctx || !el) return;
  const { fx, tier, isLow } = ctx;

  const p = fx.at(el, 0.5, 0.35);
  if (isLow) {
    fx.kira(p.x, p.y, { r: 7, life: 0.26, col: STICKER_WARM_BUTTER });
    return;
  }

  runScaleSpring(fx, el, 1.1, 620, 14);
  fx.shards(p.x, p.y, {
    n: tier === "mid" ? 3 : 5,
    speed: 125,
    size: 4.5,
    life: 0.48,
    dir: -Math.PI / 2,
    arc: 1.7,
    grav: 340,
  });
  fx.kira(p.x + 16, p.y - 6, { r: 7, life: 0.42, col: STICKER_WARM_BUTTER });
}

/** Count / cart pill hover: pop spring + mini puff & sparkle. */
export function fireSakugaCartDonutHover(
  el: Element | null | undefined,
  onDark?: boolean
): void {
  const ctx = prepareHoverFx(el, [420, 420, 420], {
    sound: "puff",
    onDark,
  });
  if (!ctx || !el) return;
  const { fx, isLow } = ctx;

  const p = fx.at(el, 0.5, 0.15);
  if (isLow) {
    fx.puff(p.x, p.y, {
      n: 2,
      size: 5,
      vx: 6,
      vy: -14,
      life: 0.28,
      spread: 0.8,
    });
    return;
  }

  runScaleSpring(fx, el, 1.08, 600, 14);
  fx.puff(p.x, p.y, {
    n: 3,
    size: 5.5,
    vx: 8,
    vy: -16,
    life: 0.36,
    spread: 0.85,
  });
  fx.kira(p.x + 10, p.y - 6, { r: 6.5, life: 0.38, col: STICKER_WARM_BUTTER });
}

/** Spec row hover: rotating icon/row pop spring + sparkle glint. */
export function fireSakugaSpecHover(
  rowEl: Element | null | undefined,
  iconElOrEvent?: Element | null | PointerLikeEvent,
  onDark?: boolean
): void {
  const ctx = prepareHoverFx(rowEl, [280, 280, 280], {
    pointerOrEvent: iconElOrEvent,
    sound: "sparkle",
    onDark,
    skipLow: true,
  });
  if (!ctx || !rowEl) return;
  const { fx, tier } = ctx;

  const resolvedIcon =
    iconElOrEvent && !isEventLike(iconElOrEvent)
      ? iconElOrEvent
      : rowEl.querySelector("[data-spec-check]");
  const target = resolvedIcon ?? rowEl;
  if (tier === "high") {
    runElementSpring(
      fx,
      target,
      1.28,
      660,
      13,
      (y) => `scale(${y.toFixed(4)}) rotate(${((1 - y) * 32).toFixed(1)}deg)`
    );
  }
  const p = fx.at(target, 0.5, 0.5);
  fx.kira(p.x, p.y, { r: 6.5, life: 0.38, col: STICKER_WARM_BUTTER });
}

/** Primary CTA hover: squash spring + water splash crown + optional dotted "gogo" SFX. */
export function fireSakugaPrimarySplashHover(
  el: Element | null | undefined,
  withGogoOrEvent: boolean | PointerLikeEvent = true,
  onDark?: boolean
): void {
  const ctx = prepareHoverFx(el, [600, 440, 440], {
    pointerOrEvent: withGogoOrEvent,
    sound: "rumble",
    onDark,
    skipLowSound: true,
  });
  if (!ctx || !el) return;
  const { fx, tier, isLow } = ctx;

  const withGogoSfx =
    typeof withGogoOrEvent === "boolean" ? withGogoOrEvent : true;
  const top = fx.at(el, 0.5, 0.08);

  if (isLow) {
    fx.ticks(top.x, top.y, {
      n: 2,
      r: 8,
      len: 8,
      dir: -Math.PI / 2,
      fan: 0.6,
      life: 0.26,
    });
    fx.kira(top.x, top.y - 4, { r: 7, life: 0.3, col: STICKER_WARM_BUTTER });
    return;
  }

  runSquashSpring(fx, resolveSpringTarget(el), 0.95, 540, 14, 0.48);
  const isMid = tier === "mid";
  fx.splash(top.x, top.y, {
    w: isMid ? 24 : 30,
    h: isMid ? 14 : 18,
    life: isMid ? 0.42 : 0.52,
  });
  if (withGogoSfx) {
    fx.sfx("gogo", clampSfxX(top.x), top.y - (isMid ? 24 : 26), {
      size: isMid ? 40 : 44,
      rot: -0.08,
      life: isMid ? 0.5 : 0.62,
      ...fx.dotted(),
    });
  }
}

/** Fast pointer velocity trail: throttled alternating sparkle and mini smoke puff. */
export function fireSakugaVelocityTrail(
  clientX: number,
  clientY: number
): void {
  const tier = getCurrentTier();
  if (tier === "low" || tier === "reduced-motion") return;

  const fx = getSakuga();
  if (!fx) return;

  const now = performance.now();
  const throttleMs = tier === "mid" ? 220 : 130;
  if (now - lastTrailAt < throttleMs) return;
  lastTrailAt = now;

  const x = clientX + window.scrollX;
  const y = clientY + window.scrollY;
  trailToggle = !trailToggle;

  if (trailToggle) {
    fx.kira(x, y, { r: 6.5, life: 0.34, col: STICKER_WARM_BUTTER });
  } else {
    fx.puff(x, y, { n: 2, size: 4.5, vx: 0, vy: -10, life: 0.3, spread: 0.7 });
  }
}

/** Contact box shell hover: subtle top-right corner ticks + optional eyebrow sparkle (no container shake). */
export function fireSakugaContactShellHover(
  boxEl: Element | null | undefined,
  eyebrowEl?: Element | null
): void {
  const ctx = prepareHoverFx(boxEl, [1300, 1100, 900], { sound: "tick" });
  if (!ctx || !boxEl) return;
  const { fx, isLow } = ctx;

  const corner = fx.at(boxEl, 0.985, 0.04);
  fx.ticks(corner.x, corner.y, {
    n: isLow ? 2 : 3,
    r: 10,
    len: 10,
    dir: -0.78,
    fan: 0.44,
    life: isLow ? 0.28 : 0.38,
  });

  if (!isLow && eyebrowEl) {
    const ep = fx.at(eyebrowEl, 1, 0.4);
    fx.kira(ep.x + 8, ep.y, { r: 7.5, life: 0.44, col: STICKER_WARM_BUTTER });
  }
}

/** DM summary pill hover: light puff on low, puff + crystal shards on mid/high. */
export function fireSakugaDmSummaryHover(
  summaryEl: Element | null | undefined,
  totalEl?: Element | null
): void {
  const ctx = prepareHoverFx(summaryEl, [600, 500, 420], { sound: "puff" });
  if (!ctx || !summaryEl) return;
  const { fx, tier, isLow } = ctx;

  const target = totalEl ?? summaryEl;
  const p = fx.at(target, 0.5, 0.2);

  if (isLow) {
    fx.puff(p.x, p.y, { n: 2, size: 5, vy: -12, life: 0.28 });
    return;
  }

  if (tier === "high") {
    runScaleSpring(fx, target, 1.12, 620, 14);
  }
  fx.puff(p.x, p.y, {
    n: 2,
    size: 5,
    vy: -14,
    life: 0.34,
    spread: 0.8,
  });
  fx.shards(p.x, p.y, {
    n: tier === "mid" ? 2 : 4,
    speed: 115,
    size: 4,
    life: 0.44,
    dir: -Math.PI / 2,
    arc: 1.5,
    grav: 320,
  });
}

/** Contact Stamp Copy click: squash spring + burst + optional shards + "kachi" SFX. */
export function fireSakugaContactCopyClick(
  el: Element | null | undefined,
  accentColor?: string
): void {
  fireClickBurstPreset(el, CLICK_PRESETS.contactCopy, accentColor);
}

/** Contact bundle CTA click: burst + high-tier glint + "don" SFX. */
export function fireSakugaContactBundleClick(el: Element | null | undefined): void {
  fireClickBurstPreset(el, CLICK_PRESETS.contactBundle);
}

/** Direct Contact social card hover: per-channel accent VFX + Bluesky Sky Breeze (no ring). */
export function fireSakugaSocialCardHover(
  cardEl: Element | null | undefined,
  kind: SakugaSocialKind,
  clientXOrEvent?: number | PointerLikeEvent,
  speedPxPerSec = 0,
  accentColor?: string
): void {
  const ctx = prepareHoverFx(cardEl, [560, 480, 340], {
    pointerOrEvent: clientXOrEvent,
    sound: kind === "discord" ? "sparkle" : "whoosh",
    accent: accentColor,
  });
  if (!ctx || !cardEl) return;
  const { fx, tier, isLow } = ctx;

  if (!isLow) {
    runDirectionalCardSpring(fx, cardEl, clientXOrEvent, tier, {
      from: 0.975,
      k: 540,
      d: 15,
      lift: -78,
      tilt: 28,
      wide: 0.45,
      use3dOnHigh: true,
    });
  }

  if (kind === "discord") {
    const iconPt = fx.at(cardEl, 0.9, 0.45);
    fx.kira(iconPt.x, iconPt.y, {
      r: 8,
      life: isLow ? 0.28 : 0.42,
      col: accentColor || STICKER_WARM_BUTTER,
    });
    if (!isLow) {
      fx.shards(iconPt.x, iconPt.y, {
        n: tier === "mid" ? 2 : 4,
        speed: 120,
        size: 4,
        life: 0.44,
        dir: -Math.PI / 2,
        arc: 1.6,
        grav: 320,
      });
    }
    return;
  }

  if (kind === "bluesky") {
    const arrowPt = fx.at(cardEl, 0.96, 0.42);
    const skyCol = accentColor || STICKER_SKY;

    if (isLow) {
      const breezePt = fx.at(cardEl, 0.25, 0.35);
      fx.puff(breezePt.x, breezePt.y, {
        n: 2,
        size: 4.5,
        vx: 10,
        vy: -14,
        life: 0.28,
        spread: 0.8,
      });
      fx.lines(arrowPt.x, arrowPt.y, {
        n: 2,
        dir: -0.65,
        len: 16,
        spread: 7,
        life: 0.26,
      });
      return;
    }

    const cloudLeft = fx.at(cardEl, 0.14, 0.32);
    fx.puff(cloudLeft.x, cloudLeft.y, {
      n: tier === "mid" ? 2 : 3,
      size: 5.5,
      vx: 14,
      vy: -20,
      life: 0.44,
      spread: 0.85,
    });
    if (tier === "high") {
      const cloudRight = fx.at(cardEl, 0.72, 0.28);
      fx.puff(cloudRight.x, cloudRight.y, {
        n: 3,
        size: 6,
        vx: 18,
        vy: -22,
        life: 0.46,
        spread: 0.9,
      });
      const leftK = fx.at(cardEl, 0.04, 0.5);
      fx.kira(leftK.x, leftK.y, { r: 7, life: 0.4, col: STICKER_WARM_BUTTER });
    }

    const windMid = fx.at(cardEl, 0.55, 0.55);
    fx.slash(windMid.x, windMid.y, {
      len: 68,
      ang: -0.22,
      thick: 5.5,
      life: 0.34,
      col: skyCol,
    });
    fx.lines(arrowPt.x, arrowPt.y, {
      n: tier === "mid" ? 2 : 3,
      dir: -0.65,
      len: 18,
      spread: 8,
      life: 0.28,
    });
    fx.kira(arrowPt.x, arrowPt.y, { r: 7, life: 0.38, col: skyCol });

    if (tier === "high" && speedPxPerSec > 720) {
      fx.sfx("shu", clampSfxX(windMid.x), windMid.y - 24, {
        size: 34,
        rot: -0.08,
        life: 0.5,
      });
    }
    return;
  }

  const arrowPt = fx.at(cardEl, 0.92, 0.42);
  fx.lines(arrowPt.x, arrowPt.y, {
    n: isLow ? 2 : 3,
    dir: -0.68,
    len: 18,
    spread: 8,
    life: isLow ? 0.24 : 0.28,
  });
  if (!isLow) {
    fx.slash(arrowPt.x, arrowPt.y, {
      len: 34,
      ang: -0.7,
      thick: 4.5,
      life: 0.28,
      col: accentColor || fx.P.accent,
    });
    if (tier === "high" && speedPxPerSec > 720) {
      fx.sfx("shu", clampSfxX(arrowPt.x - 16), arrowPt.y - 22, {
        size: 32,
        rot: -0.1,
        life: 0.5,
      });
    }
  }
}

/** Direct Contact social card click: burst + "kachi" (Discord) or "pon" (outbound links). */
export function fireSakugaSocialCardClick(
  cardEl: Element | null | undefined,
  kind: SakugaSocialKind,
  accentColor?: string
): void {
  const isDiscord = kind === "discord";
  fireClickBurstPreset(
    cardEl,
    {
      sound: isDiscord ? "stamp" : "pop",
      anchorX: isDiscord ? 0.84 : 0.9,
      anchorY: 0.45,
      spring: { from: 0.96, k: 560, d: 14, wide: 0.3 },
      burst: { r: [18, isDiscord ? 26 : 24], spikes: [8, isDiscord ? 11 : 10], life: isDiscord ? 0.3 : 0.28 },
      sfx: {
        word: isDiscord ? "kachi" : "pon",
        dy: -22,
        size: isDiscord ? [38, 38] : [36, 36],
        rot: isDiscord ? -0.08 : -0.1,
        life: isDiscord ? 0.62 : 0.6,
      },
    },
    accentColor
  );
}

/** Email fallback hover: rotating mail icon pop + paper-plane slash & sparkle. */
export function fireSakugaEmailHover(
  btnEl: Element | null | undefined,
  iconElOrEvent?: Element | null | PointerLikeEvent
): void {
  const ctx = prepareHoverFx(btnEl, [540, 450, 360], {
    pointerOrEvent: iconElOrEvent,
    sound: "sparkle",
  });
  if (!ctx || !btnEl) return;
  const { fx, tier, isLow } = ctx;

  const ep = fx.at(btnEl, 0.82, 0.4);
  if (isLow) {
    fx.kira(ep.x + 6, ep.y - 4, { r: 6.5, life: 0.28, col: STICKER_WARM_BUTTER });
    return;
  }

  const iconEl =
    iconElOrEvent && !isEventLike(iconElOrEvent) ? iconElOrEvent : null;
  if (tier === "high" && iconEl) {
    runElementSpring(
      fx,
      iconEl,
      1.28,
      660,
      13,
      (y) => `scale(${y.toFixed(4)}) rotate(${((1 - y) * 34).toFixed(1)}deg)`
    );
  }
  fx.slash(ep.x, ep.y, {
    len: 42,
    ang: -0.35,
    thick: 4.5,
    life: 0.3,
    col: fx.P.accent,
  });
  fx.kira(ep.x + 8, ep.y - 6, { r: 7, life: 0.4, col: STICKER_WARM_BUTTER });
}

/** Email fallback click: gentle puff + "pon" SFX. */
export function fireSakugaEmailClick(
  btnEl: Element | null | undefined,
  _e?: unknown
): void {
  void _e;
  const ctx = prepareClickFx(btnEl, "pop");
  if (!ctx || !btnEl) return;
  const { fx, isLow } = ctx;

  const p = fx.at(btnEl, 0.6, 0.4);
  fx.puff(p.x, p.y, {
    n: isLow ? 2 : 4,
    size: 5.5,
    vy: -14,
    life: isLow ? 0.3 : 0.36,
  });
  fx.sfx("pon", clampSfxX(p.x), p.y - 22, {
    size: 36,
    rot: -0.08,
    life: 0.58,
  });
}

/** Footer quote link hover: corner ticks + high-tier left wobble. */
export function fireSakugaFooterLinkHover(el: Element | null | undefined): void {
  const ctx = prepareHoverFx(el, [500, 420, 340], { sound: "tick" });
  if (!ctx || !el) return;
  const { fx, tier, isLow } = ctx;

  const p = fx.at(el, 0.95, 0.35);
  fx.ticks(p.x, p.y, {
    n: 2,
    r: 7,
    len: 8,
    dir: -0.65,
    fan: 0.45,
    life: isLow ? 0.24 : 0.28,
  });
  if (tier === "high") {
    const l = fx.at(el, 0.02, 0.5);
    fx.wob(l.x, l.y, { dir: -1, r: 8, life: 0.3 });
  }
}

/** Suit free-gift pill hover: warm coral sparkle + shards + sparkle audio (no hover DOM spring on low tier). */
export function fireSakugaGiftHover(
  el: Element | null | undefined,
  e?: MouseEvent | PointerEvent | React.PointerEvent
): void {
  const isDark = isDarkThemeActive();
  const giftAccent = isDark ? STICKER_WARM_CORAL : STICKER_LIGHT_ACCENT;
  const ctx = prepareHoverFx(el, [560, 440, 380], {
    pointerOrEvent: e,
    sound: "sparkle",
    warmShade: true,
    accent: giftAccent,
  });
  if (!ctx || !el) return;
  const { fx, tier, isLow } = ctx;

  const p = fx.at(el, 0.5, 0.22);
  if (isLow) {
    fx.kira(p.x, p.y, { r: 7.5, life: 0.3, col: giftAccent });
    return;
  }

  runScaleSpring(fx, resolveSpringTarget(el), 1.1, 600, 14);
  fx.kira(p.x, p.y - 4, { r: 8, life: 0.42, col: giftAccent });
  fx.shards(p.x, p.y, {
    n: tier === "mid" ? 3 : 4,
    speed: 120,
    size: 4,
    life: 0.44,
    dir: -Math.PI / 2,
    arc: 1.5,
    grav: 320,
  });
}

/** Suit VIP Fullsuit CTA click: celebratory impact + burst + shards + "don" SFX (MagneticButton-safe). */
export function fireSakugaSuitVipClick(
  el: Element | null | undefined,
  _e?: MouseEvent | PointerEvent | React.MouseEvent
): void {
  void _e;
  fireClickBurstPreset(el, CLICK_PRESETS.suitVip);
}

/** Suit package card CTA click: crisp burst + shards + "pon" SFX + pop audio. */
export function fireSakugaSuitPackageClick(
  el: Element | null | undefined,
  _e?: MouseEvent | PointerEvent | React.MouseEvent
): void {
  void _e;
  fireClickBurstPreset(el, CLICK_PRESETS.suitPackage);
}
