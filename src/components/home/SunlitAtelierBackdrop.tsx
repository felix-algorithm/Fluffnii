"use client";

import React, { useEffect, useId, useRef } from "react";
import { useDeviceTier } from "@/lib/deviceTier";
import { useTheme } from "@/components/ThemeProvider";
import { cn } from "@/lib/cn";
import "./SunlitAtelierBackdrop.css";

export interface SunlitAtelierBackdropProps {
  className?: string;
  interactive?: boolean;
  breezeSignal?: number;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  phase: number;
  alpha: number;
}

interface DocRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

const MOTE_ALPHA_STEPS = 64;
const LIGHT_MOTE_FILLS: readonly string[] = Array.from(
  { length: MOTE_ALPHA_STEPS },
  (_, i) => `rgba(255, 240, 178, ${((i + 1) / MOTE_ALPHA_STEPS).toFixed(3)})`
);
const DARK_MOTE_FILLS: readonly string[] = Array.from(
  { length: MOTE_ALPHA_STEPS },
  (_, i) => `rgba(255, 218, 148, ${((i + 1) / MOTE_ALPHA_STEPS).toFixed(3)})`
);

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function createMotes(count: number): DustMote[] {
  return Array.from({ length: count }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.0 + (i % 4) * 0.55,
    speedY: 0.00018 + Math.random() * 0.00032,
    speedX: 0.00012 + Math.random() * 0.00022,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.25 + Math.random() * 0.55,
  }));
}

function toDocRect(el: Element): DocRect {
  const rect = el.getBoundingClientRect();
  const sx = window.scrollX;
  const sy = window.scrollY;
  return {
    left: rect.left + sx,
    right: rect.right + sx,
    top: rect.top + sy,
    bottom: rect.bottom + sy,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * Atmospheric sunlit atelier window backdrop featuring diagonal window-pane light shafts,
 * soft sheer curtain & botanical shadow silhouettes, and floating golden dust motes.
 * Renders a static warm sunlit gradient on low-tier or reduced-motion devices.
 */
export default function SunlitAtelierBackdrop({
  className,
  interactive = true,
  breezeSignal = 0,
}: SunlitAtelierBackdropProps) {
  const uid = useId().replace(/:/g, "");
  const shaftGradId = `sunShaftGrad-${uid}`;
  const shaftSoftEdgeId = `shaftSoftEdge-${uid}`;
  const mullionGradId = `mullionGrad-${uid}`;
  const curtainFoldGradId = `curtainFoldGrad-${uid}`;
  const leafGradId = `leafGrad-${uid}`;

  const { tier, dpr, isTouch, isReducedMotion } = useDeviceTier();
  const { isDark } = useTheme();
  const isStatic =
    tier === "low" || tier === "reduced-motion" || isReducedMotion;

  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const containerRef = useRef<HTMLDivElement>(null);
  const windowShaftsRef = useRef<HTMLDivElement>(null);
  const curtainShadowRef = useRef<HTMLDivElement>(null);
  const botanicalShadowRef = useRef<HTMLDivElement>(null);
  const moteCanvasRef = useRef<HTMLCanvasElement>(null);

  const breezeRippleRef = useRef(0);
  const lastSignalRef = useRef(breezeSignal);

  useEffect(() => {
    if (breezeSignal > lastSignalRef.current && !isStatic) {
      breezeRippleRef.current = Math.min(
        2.2,
        Math.max(breezeRippleRef.current, 1.15)
      );
    }
    lastSignalRef.current = breezeSignal;
  }, [breezeSignal, isStatic]);

  useEffect(() => {
    if (isStatic) return;

    const container = containerRef.current;
    const windowShaftsEl = windowShaftsRef.current;
    const curtainEl = curtainShadowRef.current;
    const botanicalEl = botanicalShadowRef.current;
    const canvas = moteCanvasRef.current;

    if (!container || !windowShaftsEl || !curtainEl || !botanicalEl) return;

    const moteCount = tier === "high" ? 32 : 20;
    const motes = createMotes(moteCount);
    const ctx2d = canvas?.getContext("2d") ?? null;

    let stageW = container.clientWidth || 520;
    let stageH = container.clientHeight || 520;
    const heroBoundsEl = container.closest("section") ?? container;
    let cachedHeroRect: DocRect = toDocRect(heroBoundsEl);
    let cachedContainerRect: DocRect = toDocRect(container);

    const measureAndResize = () => {
      stageW = container.clientWidth || 520;
      stageH = container.clientHeight || 520;
      cachedHeroRect = toDocRect(heroBoundsEl);
      cachedContainerRect = toDocRect(container);

      if (!canvas) return;
      canvas.width = Math.round(stageW * dpr);
      canvas.height = Math.round(stageH * dpr);
      ctx2d?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    measureAndResize();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(measureAndResize);
      resizeObserver.observe(container);
      if (heroBoundsEl !== container) {
        resizeObserver.observe(heroBoundsEl);
      }
    } else {
      window.addEventListener("resize", measureAndResize, { passive: true });
    }

    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerCurrentX = 0;
    let pointerCurrentY = 0;

    const enablePointer = interactive && !isTouch;

    const onPointerMove = (e: PointerEvent) => {
      if (!enablePointer) return;
      const pageX = e.pageX;
      const pageY = e.pageY;
      if (
        pageX < cachedHeroRect.left ||
        pageX > cachedHeroRect.right ||
        pageY < cachedHeroRect.top ||
        pageY > cachedHeroRect.bottom
      ) {
        pointerTargetX = 0;
        pointerTargetY = 0;
        return;
      }
      if (!cachedContainerRect.width || !cachedContainerRect.height) return;
      pointerTargetX = clamp(
        ((pageX - cachedContainerRect.left) / cachedContainerRect.width - 0.5) * 2,
        -1,
        1
      );
      pointerTargetY = clamp(
        ((pageY - cachedContainerRect.top) / cachedContainerRect.height - 0.5) * 2,
        -1,
        1
      );
    };

    const resetPointer = () => {
      pointerTargetX = 0;
      pointerTargetY = 0;
    };

    let pointerAttached = false;
    const attachPointerListeners = () => {
      if (!enablePointer || pointerAttached) return;
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("blur", resetPointer);
      document.documentElement.addEventListener("mouseleave", resetPointer);
      pointerAttached = true;
    };

    const detachPointerListeners = () => {
      if (!pointerAttached) return;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", resetPointer);
      document.documentElement.removeEventListener("mouseleave", resetPointer);
      pointerAttached = false;
      resetPointer();
    };

    let inView = typeof IntersectionObserver === "undefined";
    let tabVisible = !document.hidden;
    let rafId = 0;
    let lastTime = performance.now();

    const stepFrame = (now: number) => {
      if (!inView || !tabVisible) {
        rafId = 0;
        return;
      }

      const dt = Math.min(48, Math.max(0, now - lastTime)) / 1000;
      lastTime = now;
      const t = now * 0.001;

      const damp = 1 - Math.pow(0.92, Math.max(0.5, dt * 60));
      pointerCurrentX += (pointerTargetX - pointerCurrentX) * damp;
      pointerCurrentY += (pointerTargetY - pointerCurrentY) * damp;
      breezeRippleRef.current *= Math.pow(0.24, dt);

      const amp = 1.95;
      const freq = 1.65;
      const rippleBoost = breezeRippleRef.current * 1.45;

      const swayA = Math.sin(t * freq) * (2.2 * amp + rippleBoost * 3.1);
      const swayB =
        Math.cos(t * (freq * 1.35) + 0.9) * (1.8 * amp + rippleBoost * 2.5);
      const curtainSway =
        Math.sin(t * (freq * 0.9) + 0.4) * (2.6 * amp + rippleBoost * 3.8);

      const winX = pointerCurrentX * -12;
      const winY = pointerCurrentY * -9;
      windowShaftsEl.style.transform = `translate3d(${winX.toFixed(2)}px, ${winY.toFixed(2)}px, 0) rotate(${(pointerCurrentX * 0.8).toFixed(2)}deg)`;

      const curX = pointerCurrentX * -18 + curtainSway * 2.4;
      const curY = pointerCurrentY * -10;
      curtainEl.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) skewX(${(curtainSway * 0.75).toFixed(2)}deg)`;

      const botX = pointerCurrentX * -22 + swayA * 1.8;
      const botY = pointerCurrentY * -14 + swayB * 1.1;
      botanicalEl.style.transform = `translate3d(${botX.toFixed(2)}px, ${botY.toFixed(2)}px, 0) rotate(${(swayA * 0.9).toFixed(2)}deg)`;

      if (ctx2d) {
        const fills = isDarkRef.current ? DARK_MOTE_FILLS : LIGHT_MOTE_FILLS;
        const alphaScale = isDarkRef.current ? 0.68 : 0.9;
        ctx2d.clearRect(0, 0, stageW, stageH);

        const windPush = 2.4 + breezeRippleRef.current * 3.2;
        const dtScale = dt * 60;
        for (let i = 0; i < motes.length; i += 1) {
          const m = motes[i];
          m.x +=
            (m.speedX * windPush +
              Math.sin(t * 0.9 + m.phase) * 0.00025 * windPush) *
            dtScale;
          m.y -= m.speedY * (0.9 + rippleBoost * 0.6) * dtScale;
          if (m.x > 1.05) m.x = -0.05;
          if (m.x < -0.05) m.x = 1.05;
          if (m.y < -0.05) m.y = 1.05;

          const px = m.x * stageW + pointerCurrentX * -10;
          const py = m.y * stageH + pointerCurrentY * -8;
          const pulse = 0.65 + 0.35 * Math.sin(t * 1.8 + m.phase);
          const alpha = m.alpha * pulse * alphaScale;
          const stepIdx = Math.min(
            MOTE_ALPHA_STEPS - 1,
            Math.max(0, Math.round(alpha * (MOTE_ALPHA_STEPS - 1)))
          );

          ctx2d.beginPath();
          ctx2d.arc(px, py, m.r, 0, Math.PI * 2);
          ctx2d.fillStyle = fills[stepIdx];
          ctx2d.fill();
        }
      }

      rafId = window.requestAnimationFrame(stepFrame);
    };

    const syncLoop = () => {
      if (inView && tabVisible) {
        attachPointerListeners();
        if (!rafId) {
          lastTime = performance.now();
          rafId = window.requestAnimationFrame(stepFrame);
        }
      } else {
        detachPointerListeners();
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }
    };

    const onVisibilityChange = () => {
      tabVisible = !document.hidden;
      syncLoop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        ([entry]) => {
          inView = entry.isIntersecting;
          syncLoop();
        },
        { threshold: 0.02 }
      );
      intersectionObserver.observe(container);
    }

    syncLoop();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      detachPointerListeners();
      intersectionObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      resizeObserver?.disconnect();
      if (!resizeObserver) {
        window.removeEventListener("resize", measureAndResize);
      }
    };
  }, [interactive, isTouch, isStatic, tier, dpr]);

  if (isStatic) {
    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className={cn(
          "sunlit-atelier-backdrop sunlit-atelier-static",
          className
        )}
      >
        <div className="sunlit-paper-grain" />
        <div className="sunlit-desk-lamp-pool" />
        <div className="sunlit-stage-vignette" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn("sunlit-atelier-backdrop", className)}
    >
      <div className="sunlit-paper-grain" />
      <div className="sunlit-desk-lamp-pool" />

      <div ref={windowShaftsRef} className="sunlit-window-shafts">
        <svg
          className="sunlit-window-svg"
          viewBox="0 0 800 720"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id={shaftGradId} x1="0%" y1="0%" x2="85%" y2="100%">
              <stop
                offset="0%"
                style={{ stopColor: "var(--sunlit-beam-core)", stopOpacity: 0.85 }}
              />
              <stop
                offset="45%"
                style={{ stopColor: "var(--sunlit-beam-a)", stopOpacity: 0.65 }}
              />
              <stop
                offset="82%"
                style={{ stopColor: "var(--sunlit-beam-b)", stopOpacity: 0.16 }}
              />
              <stop
                offset="100%"
                style={{ stopColor: "var(--sunlit-beam-b)", stopOpacity: 0 }}
              />
            </linearGradient>
            <linearGradient id={shaftSoftEdgeId} x1="0%" y1="0%" x2="100%" y2="85%">
              <stop
                offset="0%"
                style={{ stopColor: "var(--sunlit-beam-a)", stopOpacity: 0.45 }}
              />
              <stop
                offset="65%"
                style={{ stopColor: "var(--sunlit-beam-b)", stopOpacity: 0.12 }}
              />
              <stop
                offset="100%"
                style={{ stopColor: "var(--sunlit-beam-b)", stopOpacity: 0 }}
              />
            </linearGradient>
            <linearGradient id={mullionGradId} x1="0%" y1="0%" x2="90%" y2="100%">
              <stop
                offset="0%"
                style={{ stopColor: "var(--sunlit-mullion-shadow)", stopOpacity: 0.85 }}
              />
              <stop
                offset="72%"
                style={{ stopColor: "var(--sunlit-mullion-shadow)", stopOpacity: 0.42 }}
              />
              <stop
                offset="100%"
                style={{ stopColor: "var(--sunlit-mullion-shadow)", stopOpacity: 0 }}
              />
            </linearGradient>
          </defs>

          <g transform="translate(80, -40) rotate(-22 220 220)">
            <path
              d="M-240,-200 L1100,-200 L1100,1040 L-240,1040 Z
                 M80,50 L270,50 L270,275 L80,275 Z
                 M296,50 L488,50 L488,275 L296,275 Z
                 M80,302 L270,302 L270,545 L80,545 Z
                 M296,302 L488,302 L488,545 L296,545 Z
                 M80,572 L270,572 L270,790 L80,790 Z
                 M296,572 L488,572 L488,790 L296,790 Z"
              fillRule="evenodd"
              fill={`url(#${mullionGradId})`}
            />
            <rect
              x="80"
              y="50"
              width="190"
              height="225"
              rx="14"
              fill={`url(#${shaftGradId})`}
            />
            <rect
              x="296"
              y="50"
              width="192"
              height="225"
              rx="14"
              fill={`url(#${shaftGradId})`}
            />
            <rect
              x="80"
              y="302"
              width="190"
              height="243"
              rx="14"
              fill={`url(#${shaftGradId})`}
            />
            <rect
              x="296"
              y="302"
              width="192"
              height="243"
              rx="14"
              fill={`url(#${shaftGradId})`}
            />
            <rect
              x="80"
              y="572"
              width="190"
              height="218"
              rx="14"
              fill={`url(#${shaftSoftEdgeId})`}
            />
            <rect
              x="296"
              y="572"
              width="192"
              height="218"
              rx="14"
              fill={`url(#${shaftSoftEdgeId})`}
            />
          </g>
        </svg>
      </div>

      <div ref={curtainShadowRef} className="sunlit-curtain-wrap">
        <svg viewBox="0 0 540 720" width="100%" height="100%" preserveAspectRatio="none">
          <defs>
            <linearGradient id={curtainFoldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop
                offset="0%"
                style={{ stopColor: "var(--sunlit-curtain-shadow)", stopOpacity: 0.78 }}
              />
              <stop
                offset="28%"
                style={{ stopColor: "var(--sunlit-curtain-shadow)", stopOpacity: 0.3 }}
              />
              <stop
                offset="52%"
                style={{ stopColor: "var(--sunlit-curtain-shadow)", stopOpacity: 0.62 }}
              />
              <stop
                offset="74%"
                style={{ stopColor: "var(--sunlit-curtain-shadow)", stopOpacity: 0.18 }}
              />
              <stop
                offset="100%"
                style={{ stopColor: "var(--sunlit-curtain-shadow)", stopOpacity: 0 }}
              />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L355,0 C338,140 315,280 342,430 C362,540 330,645 305,720 L0,720 Z"
            fill={`url(#${curtainFoldGradId})`}
          />
        </svg>
      </div>

      <div ref={botanicalShadowRef} className="sunlit-botanical-wrap">
        <svg
          viewBox="0 0 640 640"
          width="100%"
          height="100%"
          preserveAspectRatio="xMinYMin meet"
        >
          <defs>
            <radialGradient id={leafGradId} cx="28%" cy="32%" r="72%">
              <stop
                offset="0%"
                style={{ stopColor: "var(--sunlit-leaf-shadow)", stopOpacity: 0.78 }}
              />
              <stop
                offset="65%"
                style={{ stopColor: "var(--sunlit-leaf-shadow)", stopOpacity: 0.48 }}
              />
              <stop
                offset="100%"
                style={{ stopColor: "var(--sunlit-leaf-shadow)", stopOpacity: 0.08 }}
              />
            </radialGradient>
          </defs>
          <g fill={`url(#${leafGradId})`}>
            <path d="M-20,68 C65,86 140,122 224,186 C264,218 302,256 338,298 C331,303 324,308 317,304 C282,265 244,228 206,197 C126,136 55,102 -20,84 Z" />
            <path d="M112,118 C134,66 178,36 218,34 C205,74 168,116 112,118 Z" />
            <path d="M74,98 C56,42 78,6 116,-8 C126,30 112,76 74,98 Z" />
            <path d="M188,176 C234,132 296,120 346,138 C310,178 248,198 188,176 Z" />
            <path d="M158,158 C122,198 86,246 82,292 C126,272 162,220 158,158 Z" />
            <path d="M262,238 C318,214 374,224 416,258 C368,284 312,282 262,238 Z" />
            <path d="M244,224 C228,272 232,324 256,362 C282,324 282,270 244,224 Z" />
            <path d="M318,288 C358,314 394,352 406,396 C362,380 328,340 318,288 Z" />
          </g>
        </svg>
      </div>

      <canvas ref={moteCanvasRef} className="sunlit-mote-canvas" />
      <div className="sunlit-stage-vignette" />
    </div>
  );
}
