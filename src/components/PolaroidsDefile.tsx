"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useLang } from "./LanguageProvider";
import { useDeviceTier } from "@/lib/deviceTier";
import { EASE, INTRO_SEEN_KEY } from "@/lib/motionTokens";

export interface PolaroidSlide {
  src: string;
  legende: string;
  alt?: string;
}

export type PolaroidMode = "pile";

export interface PolaroidsDefileProps {
  slides?: PolaroidSlide[];
  images?: string[];
  mode?: PolaroidMode;
  delay?: number;
  speed?: number;
  className?: string;
  style?: React.CSSProperties;
  onCardFlip?: (manual: boolean) => void;
}

const num = (i: number) => `(${String(i + 1).padStart(3, "0")})`;

const HERO_POLAROIDS: PolaroidSlide[] = [
  { src: "/images/hero-01.webp", legende: "(001)", alt: "FluffNii Studio fursuit head" },
  { src: "/images/hero-02.webp", legende: "(002)", alt: "FluffNii Studio custom fursuit photo 2" },
];

interface PolaroidCardProps {
  src: string;
  cap: string;
  alt: string;
  width: number | string;
  priority?: boolean;
}

function Polaroid({
  src,
  cap,
  alt,
  width,
  priority = false,
}: PolaroidCardProps) {
  return (
    <div
      className="flex-none bg-white pt-2 px-2 pb-[30px] rounded-[3px] relative border border-[var(--sticker-edge)] shadow-[0_20px_34px_-18px_rgba(31,19,11,0.42),0_2px_4px_rgba(31,19,11,0.12)]"
      style={{ width }}
    >
      <div className="w-full aspect-square bg-taupe rounded-[2px] overflow-hidden">
        <img
          src={src}
          alt={alt}
          width={840}
          height={840}
          fetchPriority={priority ? "high" : undefined}
          decoding={priority ? "sync" : "async"}
          loading={priority ? "eager" : "lazy"}
          draggable={false}
          className="w-full h-full object-cover object-center block"
        />
      </div>
      <span className="absolute left-0 right-0 bottom-[9px] text-center font-mono text-[10px] tracking-wider uppercase text-ink select-none">
        {cap}
      </span>
    </div>
  );
}

function usePreload(imgs: PolaroidSlide[], need = 2, timeout = 6000): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || imgs.length === 0) {
      setReady(true);
      return;
    }

    let cancelled = false;
    const target = Math.min(need, imgs.length);
    if (target === 0) {
      setReady(true);
      return;
    }

    const seen = new Set<number>();

    const markDone = (idx: number) => {
      if (seen.has(idx)) return;
      seen.add(idx);
      if (!cancelled && seen.size >= target) {
        setReady(true);
      }
    };

    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) {
        setReady(true);
      }
    }, timeout);

    const eagerImages = imgs.slice(0, target).map((item, idx) => {
      const img = new window.Image();
      img.decoding = idx === 0 ? "sync" : "async";
      img.onload = () => markDone(idx);
      img.onerror = () => markDone(idx);
      img.src = item.src;
      if (img.complete) {
        markDone(idx);
      }
      return img;
    });

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
      eagerImages.forEach((img) => {
        img.onload = null;
        img.onerror = null;
      });
    };
  }, [imgs, need, timeout]);

  return ready;
}

function useStart(delay: number, reducedMotion: boolean): boolean {
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const win = window as Window & { __gioiaClic?: boolean };
    const hasHash = Boolean(window.location.hash);
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === "1";
    } catch {
      seen = false;
    }

    const introRunning = win.__gioiaClic === false;
    if (
      delay <= 0 ||
      (!introRunning && (hasHash || reducedMotion || seen || win.__gioiaClic === true))
    ) {
      setStarted(true);
      return;
    }

    setStarted(false);
    let timerId: number | undefined;

    const finish = () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      setStarted(true);
    };

    const onClic = () => {
      if (win.__gioiaClic !== false) {
        finish();
      }
    };

    window.addEventListener("gioia:clic", onClic, { once: true });

    timerId = window.setTimeout(() => {
      if (win.__gioiaClic === true || win.__gioiaClic === undefined) {
        finish();
      } else {
        timerId = window.setTimeout(finish, 300);
      }
    }, delay * 1000);

    return () => {
      window.removeEventListener("gioia:clic", onClic);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [delay, reducedMotion]);

  return started;
}

function useActive(ref: React.RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(
    typeof document === "undefined" ? true : !document.hidden
  );

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibilityChange = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return inView && tabVisible;
}

interface PileProps {
  imgs: PolaroidSlide[];
  started: boolean;
  speed: number;
  reducedMotion: boolean;
  onCardFlip?: (manual: boolean) => void;
}

interface PileItem {
  uid: number;
  slideIdx: number;
}

const CONTROL_BTN_CLASS =
  "inline-flex items-center justify-center w-9 h-9 rounded-full text-[var(--sticker-ink)] hover:bg-[var(--sticker-butter)] transition-colors cursor-pointer focus-ring";

function Pile({ imgs, started, speed, reducedMotion, onCardFlip }: PileProps) {
  const { lang } = useLang();
  const containerRef = useRef<HTMLDivElement>(null);
  const active = useActive(containerRef);
  const [stack, setStack] = useState<PileItem[]>([{ uid: 0, slideIdx: 0 }]);
  const [paused, setPaused] = useState(reducedMotion);
  const [lastWasManual, setLastWasManual] = useState(false);
  const uidRef = useRef(0);
  const prefetchedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (reducedMotion) {
      setPaused(true);
    }
  }, [reducedMotion]);

  useEffect(() => {
    uidRef.current = 0;
    prefetchedRef.current.clear();
    setStack([{ uid: 0, slideIdx: 0 }]);
  }, [imgs]);

  const onCardFlipRef = useRef(onCardFlip);
  onCardFlipRef.current = onCardFlip;

  const pushSlide = useCallback(
    (delta: 1 | -1, manual = false) => {
      if (imgs.length <= 1) return;
      setLastWasManual(manual);
      setStack((prev) => {
        const top = prev[prev.length - 1] ?? { uid: 0, slideIdx: 0 };
        const nextUid = uidRef.current + 1;
        uidRef.current = nextUid;
        const nextIdx = (top.slideIdx + delta + imgs.length) % imgs.length;
        return [...prev.slice(-5), { uid: nextUid, slideIdx: nextIdx }];
      });
      onCardFlipRef.current?.(manual);
    },
    [imgs.length]
  );

  const isAutoAdvancing = started && active && !paused && imgs.length > 1;

  useEffect(() => {
    if (!isAutoAdvancing) return;

    let timerId: number | undefined;
    const safeSpeed = Math.max(0.1, speed);
    const intervalMs = Math.round(2800 / safeSpeed);

    const schedule = () => {
      timerId = window.setTimeout(() => {
        pushSlide(1, false);
        schedule();
      }, intervalMs);
    };

    schedule();
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [isAutoAdvancing, speed, pushSlide]);

  const currentSlideIdx = stack[stack.length - 1]?.slideIdx ?? 0;

  useEffect(() => {
    if (!started || !active || paused || imgs.length <= 2 || typeof window === "undefined") {
      return;
    }

    const nextIdx = (currentSlideIdx + 1) % imgs.length;
    const nextSrc = imgs[nextIdx]?.src;
    if (!nextSrc || prefetchedRef.current.has(nextSrc)) return;

    let cancelled = false;
    const img = new window.Image();
    img.decoding = "async";
    const clearListeners = () => {
      img.onload = null;
      img.onerror = null;
    };
    img.onload = () => {
      if (!cancelled) {
        prefetchedRef.current.add(nextSrc);
      }
      clearListeners();
    };
    img.onerror = clearListeners;
    img.src = nextSrc;

    return () => {
      cancelled = true;
      clearListeners();
    };
  }, [started, active, paused, currentSlideIdx, imgs]);

  const handleCardKeyDown = (e: React.KeyboardEvent) => {
    if (imgs.length <= 1) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      pushSlide(1, true);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      pushSlide(-1, true);
    }
  };

  if (imgs.length === 0) return null;

  const displayIndex = currentSlideIdx + 1;
  const pauseLabel =
    lang === "vi" ? "Tạm dừng băng chuyền ảnh" : "Pause photo carousel";
  const prevLabel = lang === "vi" ? "Ảnh trước" : "Previous photo";
  const nextLabel = lang === "vi" ? "Ảnh tiếp theo" : "Next photo";
  const deckButtonLabel =
    lang === "vi"
      ? `Xem ảnh fursuit tiếp theo (${displayIndex} / ${imgs.length})`
      : `Show next fursuit photo (${displayIndex} of ${imgs.length})`;

  const cardStack = stack.map((entry) => {
    const item = imgs[entry.slideIdx] ?? imgs[0];
    const targetRotate = ((entry.uid * 37) % 14) - 7;
    const isInitial = entry.uid === 0;
    const cardAlt =
      item.alt ??
      (entry.slideIdx === 0
        ? "FluffNii Studio fursuit head"
        : `FluffNii Studio fursuit ${item.legende || num(entry.slideIdx)}`);

    return (
      <motion.div
        key={entry.uid}
        initial={
          isInitial || reducedMotion
            ? false
            : {
                x: 60,
                y: -40,
                rotate: targetRotate * 2,
                opacity: 0,
              }
        }
        animate={{
          x: 0,
          y: 0,
          rotate: targetRotate,
          opacity: 1,
        }}
        transition={{ duration: reducedMotion ? 0 : 0.45, ease: EASE }}
        style={{
          position: "absolute",
          width: "min(88%, 420px)",
          willChange: "transform, opacity",
        }}
      >
        <Polaroid
          src={item.src}
          cap={item.legende || num(entry.slideIdx)}
          alt={cardAlt}
          width="100%"
          priority={entry.slideIdx === 0}
        />
      </motion.div>
    );
  });

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={
        lang === "vi" ? "Thư viện ảnh fursuit nổi bật" : "Featured fursuit gallery"
      }
      className="relative w-full h-full grid place-items-center select-none"
    >
      {imgs.length > 1 ? (
        <button
          type="button"
          onClick={() => pushSlide(1, true)}
          onKeyDown={handleCardKeyDown}
          aria-label={deckButtonLabel}
          className="relative w-full h-full grid place-items-center bg-transparent border-0 p-0 appearance-none cursor-pointer rounded-sheet focus-ring"
        >
          {cardStack}
        </button>
      ) : (
        <div className="relative w-full h-full grid place-items-center">
          {cardStack}
        </div>
      )}

      {imgs.length > 1 && (
        <div className="absolute right-1 bottom-1 z-20 inline-flex items-center gap-0.5 rounded-full border-2 border-[var(--sticker-edge)] bg-[var(--sticker-paper-3)] px-1 py-0.5 shadow-[3px_3px_0_var(--sticker-shadow)]">
          <button
            type="button"
            onClick={() => pushSlide(-1, true)}
            aria-label={prevLabel}
            className={CONTROL_BTN_CLASS}
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-pressed={paused}
            aria-label={pauseLabel}
            onClick={() => setPaused((prev) => !prev)}
            className={CONTROL_BTN_CLASS}
          >
            {paused ? (
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => pushSlide(1, true)}
            aria-label={nextLabel}
            className={CONTROL_BTN_CLASS}
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <span
            aria-live={lastWasManual || !isAutoAdvancing ? "polite" : "off"}
            className="px-2 font-mono text-xs tabular-nums tracking-eyebrow text-[var(--sticker-ink)] pointer-events-none"
          >
            {String(displayIndex).padStart(2, "0")} /{" "}
            {String(imgs.length).padStart(2, "0")}
          </span>
        </div>
      )}
    </div>
  );
}

export function PolaroidsDefile({
  slides,
  images,
  delay = 1.8,
  speed = 1,
  className,
  style,
  onCardFlip,
}: PolaroidsDefileProps) {
  const imgs = useMemo<PolaroidSlide[]>(() => {
    if (slides && slides.length > 0) return slides;
    if (images && images.length > 0) {
      return images.map((src, i) => ({
        src,
        legende: num(i),
        alt: i === 0 ? "FluffNii Studio fursuit head" : `FluffNii Studio fursuit ${num(i)}`,
      }));
    }
    return HERO_POLAROIDS;
  }, [slides, images]);

  const { isReducedMotion } = useDeviceTier();
  const started = useStart(delay, isReducedMotion);
  const ready = usePreload(imgs, 2, 6000);
  const go = started && ready;

  return (
    <div
      className={className}
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        ...style,
      }}
    >
      <Pile
        imgs={imgs}
        started={go}
        speed={speed}
        reducedMotion={isReducedMotion}
        onCardFlip={onCardFlip}
      />
    </div>
  );
}

export default PolaroidsDefile;
