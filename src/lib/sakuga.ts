"use client";

export type SakugaSfxWord = "don" | "gogo" | "kachi" | "pon" | "shu" | "zuza";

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

function getSakuga(onDark?: boolean): SakugaApi | null {
  if (typeof window === "undefined") return null;
  const fx = window.SakugaFX;
  if (!fx || fx.calm) return null;

  const isDocDark = document.documentElement.dataset.theme === "dark";
  const darkSurface = onDark ?? isDocDark;

  if (darkSurface) {
    fx.P.fill = "#f5f8fc";
    fx.P.shade = "#9fb8d8";
    fx.P.line = "#0b0f17";
    fx.P.accent = "#ffb4a2";
    fx.P.ink = "#111622";
    fx.P.sfx = ["#fff0a6", "#111622"];
  } else {
    fx.P.fill = "#ffffff";
    fx.P.shade = "#dce8f5";
    fx.P.line = "#111622";
    fx.P.accent = "#f06f7e";
    fx.P.ink = "#111622";
    fx.P.sfx = ["#ffffff", "#111622"];
  }

  return fx;
}

const INPUT_DELETE_COOLDOWN_MS = 110;
const inputDeleteTimestamps = new WeakMap<HTMLElement, number>();
let textMeasureCtx: CanvasRenderingContext2D | null = null;

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!textMeasureCtx) {
    const canvas = document.createElement("canvas");
    textMeasureCtx = canvas.getContext("2d");
  }
  return textMeasureCtx;
}

function getCaretPagePoint(
  el: HTMLInputElement | HTMLTextAreaElement
): { x: number; y: number } {
  const rect = el.getBoundingClientRect();
  const cs = window.getComputedStyle(el);
  const padLeft = parseFloat(cs.paddingLeft) || 14;
  const padTop = parseFloat(cs.paddingTop) || 14;
  const fontSize = parseFloat(cs.fontSize) || 15;
  const lineHeight = parseFloat(cs.lineHeight) || fontSize * 1.45;
  const maxLocalX = Math.max(20, rect.width - 44);
  const caretPos = el.selectionStart ?? el.value.length;
  const prefix = el.value.slice(0, caretPos);

  const ctx = getMeasureCtx();
  if (ctx) {
    ctx.font =
      cs.font ||
      `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  }

  const isTextarea = el.tagName === "TEXTAREA";
  if (isTextarea) {
    const lines = prefix.split("\n");
    const lastLine = lines[lines.length - 1] ?? "";
    const textW = ctx ? ctx.measureText(lastLine).width : lastLine.length * 8;
    const rawLocalX = padLeft + textW - el.scrollLeft;
    const rawLocalY =
      padTop + (lines.length - 0.5) * lineHeight - el.scrollTop;
    const localX = Math.min(maxLocalX, Math.max(20, rawLocalX));
    const localY = Math.min(
      Math.max(20, rect.height - 20),
      Math.max(20, rawLocalY)
    );
    return {
      x: rect.left + window.scrollX + (Number.isFinite(localX) ? localX : 24),
      y: rect.top + window.scrollY + (Number.isFinite(localY) ? localY : 24),
    };
  }

  const textW = ctx ? ctx.measureText(prefix).width : prefix.length * 8;
  const rawLocalX = padLeft + textW - el.scrollLeft;
  const localX = Math.min(maxLocalX, Math.max(20, rawLocalX));
  return {
    x: rect.left + window.scrollX + (Number.isFinite(localX) ? localX : 24),
    y: rect.top + window.scrollY + rect.height * 0.5,
  };
}

function clampSfxX(x: number, halfWidth = 42): number {
  if (typeof window === "undefined") return x;
  const minX = window.scrollX + halfWidth;
  const maxX = window.scrollX + Math.max(window.innerWidth - halfWidth, halfWidth);
  return Math.min(maxX, Math.max(minX, x));
}

/** Add to estimate / inquiry button: burst + sparkles + crisp "pon" word */
export function fireSakugaAdd(el: HTMLElement | null): void {
  if (!el) return;
  const fx = getSakuga();
  if (!fx) return;

  const p = fx.at(el, 0.5, 0.5);
  fx.burst(p.x, p.y, { r: 30, spikes: 11, life: 0.3 });
  fx.kira(p.x - Math.min(p.w * 0.28, 70), p.y - 16, {
    r: 8,
    life: 0.5,
    col: "#fff0a6",
  });
  fx.kira(p.x + Math.min(p.w * 0.28, 70), p.y - 14, {
    r: 7,
    life: 0.45,
    col: "#ffb4a2",
  });
  fx.sfx("pon", clampSfxX(p.x), p.y - 26, {
    size: 46,
    rot: -0.1,
    life: 0.72,
  });
}

/** Dark-surface Copy / Discord click: accent ticks + sparkle + "kachi" */
export function fireSakugaCopy(
  el: HTMLElement | null,
  onDark = true
): void {
  if (!el) return;
  const fx = getSakuga(onDark);
  if (!fx) return;

  const p = fx.at(el, 0.78, 0.35);
  fx.ticks(p.x, p.y, { n: 4, r: 12, len: 9, dir: -0.75, life: 0.36 });
  fx.kira(p.x + 12, p.y - 8, { r: 8.5, life: 0.5, col: "#fff0a6" });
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
export function fireSakugaQuotePick(el: HTMLElement | null): void {
  if (!el) return;
  const fx = getSakuga(true);
  if (!fx) return;

  const p = fx.at(el, 0.5, 0.5);
  fx.burst(p.x, p.y, { r: 34, spikes: 12, life: 0.32 });
  fx.ticks(p.x + Math.min(p.w * 0.36, 72), p.y - 12, {
    n: 3,
    r: 10,
    len: 9,
    dir: -0.65,
    life: 0.38,
  });
  fx.kira(p.x - Math.min(p.w * 0.32, 64), p.y - 14, {
    r: 8,
    life: 0.48,
    col: "#fff0a6",
  });
}

/** Species filter pill / Craft slide tab switch: puff + accent ticks + subtle "shu" */
export function fireSakugaTabSwitch(
  el: HTMLElement | null,
  onDark = false
): void {
  if (!el) return;
  const fx = getSakuga(onDark);
  if (!fx) return;

  const p = fx.at(el, 0.5, 0.45);
  fx.puff(p.x, p.y + 4, { n: 4, size: 7, vx: 0, vy: -14, life: 0.45, spread: 0.9 });
  fx.ticks(p.x, p.y - 10, { n: 3, r: 10, len: 7, dir: -Math.PI / 2, life: 0.32 });
  fx.sfx("shu", clampSfxX(p.x), p.y - 22, {
    size: 38,
    rot: -0.1,
    life: 0.62,
  });
}

/**
 * Original sakuga-button Primary (`button/button.js` `impact()` + `done()`)
 * beat choreography on successful quote submission.
 */
export function fireSakugaSubmitSuccess(el: HTMLElement | null): void {
  if (!el) return;
  const fx = getOriginalSakuga();
  if (!fx) return;

  const c = fx.at(el, 0.5, 0.28);
  const halfW = Math.min(c.w / 2, 130);
  const isCompact = window.innerWidth < 640;

  // Beat 1 (0ms): impact burst + shards + 4 corner clouds + "don" + corner ticks
  fx.burst(c.x, c.y, { r: isCompact ? 76 : 98, spikes: 17, life: 0.48 });
  fx.shards(c.x, c.y, {
    n: 11,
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
      n: 5,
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

  // Beat 2 (200ms): wobble lines + 3 drifting smoke rings + falling rubble shards
  fx.later(200, () => {
    fx.wob(c.x - halfW - 8, c.y, { dir: -1 });
    fx.wob(c.x + halfW + 8, c.y, { dir: 1 });
    fx.donut(c.x + 6, c.y - 44, { r: 30, vx: 22, vy: -52, life: 1.25 });
    fx.later(90, () =>
      fx.donut(c.x + 54, c.y - 50, { r: 18, vx: 34, vy: -40, life: 1.1 })
    );
    fx.later(170, () =>
      fx.donut(c.x + 86, c.y - 46, { r: 10, vx: 40, vy: -30, life: 0.95 })
    );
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
  });

  // Beat 3 (420ms): Primary done() glint + ticks
  fx.later(420, () => {
    fx.kira(c.x + halfW - 16, c.y - 16, { r: 15, life: 1 });
    fx.ticks(c.x + halfW - 2, c.y - 30, { dir: -0.8, n: 2, r: 6, len: 12 });
  });
}

const springRafs = new WeakMap<HTMLElement, number>();

function runElementSpring(
  fx: SakugaApi,
  el: HTMLElement | null,
  from: number,
  k: number,
  d: number,
  formatTransform: (y: number) => string
): void {
  if (!el || fx.calm) return;
  const prevRaf = springRafs.get(el);
  if (prevRaf !== undefined) {
    window.cancelAnimationFrame(prevRaf);
  }

  const s = new fx.Spring(1, k, d);
  s.x = from;
  let last = performance.now();

  const step = (now: number) => {
    if (!el.isConnected) {
      springRafs.delete(el);
      return;
    }
    const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
    last = now;
    const y = s.step(dt);
    const settled = Math.abs(y - 1) < 0.0008 && Math.abs(s.v) < 0.01;
    if (settled) {
      el.style.transform = "";
      springRafs.delete(el);
      return;
    }
    el.style.transform = formatTransform(y);
    springRafs.set(el, window.requestAnimationFrame(step));
  };

  springRafs.set(el, window.requestAnimationFrame(step));
}

/**
 * Exact original `finktheartist/sakuga-vfx` palette (`public/sakuga-core.js`):
 * white `#ffffff` fill, periwinkle `#b8b3ff` shade, indigo `#5a4fd8` outline,
 * hot-pink `#ff5fa8` accent, deep ink `#1d1a4a`.
 */
function getOriginalSakuga(): SakugaApi | null {
  if (typeof window === "undefined") return null;
  const fx = window.SakugaFX;
  if (!fx || fx.calm) return null;

  fx.P.fill = "#ffffff";
  fx.P.shade = "#b8b3ff";
  fx.P.line = "#5a4fd8";
  fx.P.accent = "#ff5fa8";
  fx.P.ink = "#1d1a4a";
  fx.P.sfx = ["#1d1a4a", "#ffffff"];

  return fx;
}

/**
 * Original sakuga-input focus choreography (`input/input.js`):
 * wedges fly off the top-right corner while the input container pops cleanly.
 */
export function fireSakugaInputFocus(fieldEl: HTMLElement | null): void {
  if (!fieldEl) return;
  const fx = getOriginalSakuga();
  if (!fx) return;

  const c = fx.at(fieldEl, 1, 0);
  runElementSpring(
    fx,
    fieldEl,
    1.04,
    700,
    16,
    (y) => `scale(${y.toFixed(4)})`
  );
  fx.ticks(c.x - 6, c.y - 4, {
    dir: -1.05,
    n: 3,
    r: 5,
    len: 17,
    fan: 0.36,
    life: 0.5,
  });
}

/**
 * Contact input delete-only smoke matching original `input/input.js` dust + box give:
 * kicks up dust near the caret only when characters are deleted.
 */
export function fireSakugaInputDelete(
  el: HTMLInputElement | HTMLTextAreaElement | null,
  deletedCount = 1,
  fieldEl?: HTMLElement | null
): void {
  if (!el || deletedCount <= 0) return;
  const fx = getOriginalSakuga();
  if (!fx) return;

  const now = performance.now();
  const prev = inputDeleteTimestamps.get(el) ?? 0;
  if (now - prev < INPUT_DELETE_COOLDOWN_MS) return;
  inputDeleteTimestamps.set(el, now);

  runElementSpring(
    fx,
    fieldEl ?? el,
    0.985,
    700,
    16,
    (y) => `scale(${y.toFixed(4)})`
  );

  const { x, y } = getCaretPagePoint(el);
  const isBulk = deletedCount >= 4;
  fx.puff(x, y + 6, {
    size: isBulk ? fx.rnd(6.5, 8.5) : fx.rnd(4.5, 6.5),
    n: isBulk ? 4 : 2,
    vy: -22,
    vx: fx.rnd(-10, 10),
    life: 0.42,
  });

  if (isBulk || Math.random() < 0.35) {
    fx.shards(x, y + 4, {
      n: isBulk ? 4 : 2,
      speed: 110,
      size: 3,
      life: 0.5,
    });
  }
}

/**
 * Original sakuga-checkbox (`checkbox/checkbox.js`) beat choreography:
 * - Checked ON: spring rotate/pop + two slashes + speed lines + crystal shards + late glint + dotted "zuza"
 * - Unchecked OFF: quiet smoke puff undo
 */
export function fireSakugaCheckbox(
  el: HTMLElement | null,
  checked: boolean
): void {
  if (!el) return;
  const fx = getOriginalSakuga();
  if (!fx) return;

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
    fx.puff(c.x, c.y, { size: 7, n: 3, life: 0.4 });
    return;
  }

  const isCompact = window.innerWidth < 640;

  fx.slash(c.x + 8, c.y + 2, {
    len: isCompact ? 115 : 150,
    ang: -0.42,
    thick: isCompact ? 10 : 13,
    life: 0.5,
  });
  fx.slash(c.x - 6, c.y + 12, {
    len: isCompact ? 86 : 110,
    ang: 2.72,
    thick: isCompact ? 6 : 7,
    life: 0.55,
  });
  fx.lines(c.x - 34, c.y + 26, {
    n: 6,
    dir: 2.75,
    len: isCompact ? 46 : 60,
    spread: 14,
  });
  fx.shards(c.x, c.y, { n: 6, speed: 190, size: 6, arc: 6.28, grav: 260 });
  fx.later(380, () => fx.kira(c.x + 24, c.y - 22, { r: 9 }));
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
