"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  MotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ScrollWordReveal from "@/components/motion/ScrollWordReveal";
import type { Lang } from "@/components/LanguageProvider";
import { useTheme } from "@/components/ThemeProvider";
import type { HomeLocaleCopy } from "@/lib/homeCopy";
import { useDeviceTier } from "@/lib/deviceTier";
import {
  EASE,
  EYEBROW_CLASS,
  VIEWPORT,
  getChapterDisplayNum,
} from "@/lib/motionTokens";
import {
  fireSakugaCardHover,
  fireSakugaImageClick,
  fireSakugaImageHover,
  fireSakugaTabSwitch,
  isSakugaHoverPointer,
} from "@/lib/sakuga";
import { cn } from "@/lib/cn";

export interface SpeciesShowcaseSectionProps {
  copy: HomeLocaleCopy;
  lang: Lang;
}

const RESULT_CELL_DELAYS = [0, 0.04, 0.08, 0.12, 0.2, 0.16, 0.28, 0.24] as const;

const BODY_COPY_CLASS =
  "font-sans font-medium text-base md:text-[17px] leading-[1.58]";

const SURFACE_BG_CLASS: Record<string, string> = {
  "#f5f8fc": "bg-[var(--sticker-paper-3)]",
  "#ffffff": "bg-[var(--sticker-paper-3)]",
  "#dce8f5": "bg-[var(--sticker-sky)]",
  "#fff0a6": "bg-[var(--sticker-butter)]",
  "#1e3557": "bg-[#241c15] dark:bg-[var(--sticker-coral-soft)]",
  "var(--sticker-paper-2)": "bg-[var(--sticker-paper-2)]",
  "var(--sticker-paper-3)": "bg-[var(--sticker-paper-3)]",
  "var(--sticker-sky)": "bg-[var(--sticker-sky)]",
  "var(--sticker-butter)": "bg-[var(--sticker-butter)]",
  "var(--sticker-coral-soft)": "bg-[var(--sticker-coral-soft)]",
  "var(--sticker-ink)": "bg-[#241c15] dark:bg-[var(--sticker-coral-soft)]",
};

const TONE_BG_CLASS: Record<string, string> = {
  paper: "bg-[var(--sticker-paper-3)]",
  warm: "bg-[var(--sticker-paper-2)]",
  butter: "bg-[var(--sticker-butter)]",
  sky: "bg-[var(--sticker-sky)]",
  coral: "bg-[var(--sticker-coral-soft)]",
  dark: "bg-[#241c15] dark:bg-[var(--sticker-coral-soft)]",
};

const SPECIES_IMAGE_SPECS: Record<
  string,
  { width: number; height: number; objectPosition: string }
> = {
  "/images/species-bear.webp": {
    width: 760,
    height: 1351,
    objectPosition: "50% 32%",
  },
  "/images/species-lion.webp": {
    width: 760,
    height: 1351,
    objectPosition: "50% 26%",
  },
  "/images/species-foxcat.webp": {
    width: 760,
    height: 1013,
    objectPosition: "50% 20%",
  },
  "/images/species-dog.webp": {
    width: 760,
    height: 1351,
    objectPosition: "50% 36%",
  },
  "/images/species-shiba.webp": {
    width: 760,
    height: 1013,
    objectPosition: "50% 18%",
  },
};

const WHY_SLIDES: readonly {
  mot: Record<Lang, string>;
  src: string;
  width: number;
  height: number;
  objectPosition: string;
  veil: number;
}[] = [
  {
    mot: { en: "Custom Patterned", vi: "Rập theo ref riêng" },
    src: "/images/why-01.webp",
    width: 1280,
    height: 853,
    objectPosition: "48% 32%",
    veil: 0.46,
  },
  {
    mot: { en: "Built to Breathe", vi: "Thoáng suốt buổi fes" },
    src: "/images/why-02.webp",
    width: 1280,
    height: 720,
    objectPosition: "46% 42%",
    veil: 0.44,
  },
  {
    mot: { en: "Plush Cheeks", vi: "Má bầu tỉa tay" },
    src: "/images/why-03.webp",
    width: 1280,
    height: 960,
    objectPosition: "50% 38%",
    veil: 0.5,
  },
  {
    mot: { en: "Made to Move", vi: "Gọn nhẹ dễ diễn" },
    src: "/images/why-04.webp",
    width: 1280,
    height: 961,
    objectPosition: "50% 42%",
    veil: 0.44,
  },
];

type CardSurfaceInput = {
  bg: string;
  dark: boolean;
  tone?: string;
};

function surfaceBgClass(bg: string, tone?: string): string {
  if (tone && TONE_BG_CLASS[tone]) {
    return TONE_BG_CLASS[tone];
  }
  const normalized = bg.trim().toLowerCase();
  return SURFACE_BG_CLASS[normalized] ?? "bg-[var(--sticker-paper-3)]";
}

function cardToneClasses(card: CardSurfaceInput) {
  const normalizedBg = card.bg.trim().toLowerCase();
  const isButter =
    card.tone === "butter" ||
    normalizedBg === "#fff0a6" ||
    normalizedBg === "var(--sticker-butter)";
  const bgClass = surfaceBgClass(card.bg, card.tone);

  if (isButter) {
    return {
      surface: `${bgClass} text-[var(--sticker-ink)]`,
      mediaBg: "sticker-photo-frame",
      muted: "text-[var(--sticker-muted)]",
      desc: "text-[var(--sticker-ink-2)]",
    };
  }
  if (card.dark || card.tone === "dark") {
    return {
      surface: `${bgClass} text-[#f6f2e9] dark:text-[var(--sticker-ink)]`,
      mediaBg:
        "border-2 border-[#f6f2e9]/35 dark:border-[var(--sticker-edge)] bg-white/5",
      muted: "text-[#f6f2e9]/75 dark:text-[var(--sticker-muted)]",
      desc: "text-[#f6f2e9]/85 dark:text-[var(--sticker-ink-2)]",
    };
  }
  return {
    surface: `${bgClass} text-[var(--sticker-ink)]`,
    mediaBg: "sticker-photo-frame",
    muted: "text-[var(--sticker-muted)]",
    desc: "text-[var(--sticker-ink-2)]",
  };
}

function WhyStageFrame({
  lang,
  currentIdx,
  lockedSlide,
  onSelectSlide,
  barScale,
  reducedMotion,
  isLowPerf,
}: {
  lang: Lang;
  currentIdx: number;
  lockedSlide: number | null;
  onSelectSlide: (idx: number) => void;
  barScale?: MotionValue<number>;
  reducedMotion: boolean;
  isLowPerf: boolean;
}) {
  const currentSlide = WHY_SLIDES[currentIdx] ?? WHY_SLIDES[0];
  const surTitre = lang === "vi" ? "[Vì sao chọn FluffNii]" : "[Why a FluffNii suit]";
  const prefixe = lang === "vi" ? "Một bộ fursuit" : "A great fursuit";

  return (
    <div className="relative w-full h-[82svh] sm:h-[92svh] lg:h-[100svh] min-h-[540px] overflow-hidden bg-ink flex flex-col justify-between px-5 sm:px-8 lg:px-12 pt-[92px] sm:pt-[100px] lg:pt-[118px] pb-6 sm:pb-8 lg:pb-12 text-cream">
      <div aria-hidden="true" className="absolute inset-0 z-0">
        {WHY_SLIDES.map((item, i) => {
          const isCurrent = i === currentIdx;
          return (
            <motion.img
              key={item.src}
              src={item.src}
              alt=""
              width={item.width}
              height={item.height}
              loading="lazy"
              decoding="async"
              initial={false}
              animate={{
                opacity: isCurrent ? 1 : 0,
                scale: isCurrent ? 1 : reducedMotion ? 1 : 1.05,
              }}
              transition={{
                duration: reducedMotion ? 0.15 : 0.7,
                ease: EASE,
              }}
              style={{
                objectPosition: item.objectPosition,
                zIndex: isCurrent ? 2 : 0,
              }}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
          );
        })}

        <div
          className="absolute inset-0 z-[3] pointer-events-none transition-opacity duration-500"
          style={{
            background: `radial-gradient(ellipse at center, rgba(18,14,10,${
              currentSlide.veil * 0.78
            }) 0%, rgba(18,14,10,${Math.min(0.94, currentSlide.veil + 0.34)}) 100%)`,
          }}
        />
      </div>

      <span
        aria-hidden="true"
        className="hidden sm:block absolute left-6 top-[92px] lg:top-[116px] z-[4] w-[22px] h-[22px] border-t-[1.5px] border-l-[1.5px] border-cream/55 pointer-events-none"
      />
      <span
        aria-hidden="true"
        className="hidden sm:block absolute right-6 top-[92px] lg:top-[116px] z-[4] w-[22px] h-[22px] border-t-[1.5px] border-r-[1.5px] border-cream/55 pointer-events-none"
      />
      <span
        aria-hidden="true"
        className="hidden sm:block absolute left-6 bottom-6 z-[4] w-[22px] h-[22px] border-b-[1.5px] border-l-[1.5px] border-cream/55 pointer-events-none"
      />
      <span
        aria-hidden="true"
        className="hidden sm:block absolute right-6 bottom-6 z-[4] w-[22px] h-[22px] border-b-[1.5px] border-r-[1.5px] border-cream/55 pointer-events-none"
      />

      <div className="relative z-[4] flex justify-between items-center px-3 py-2 font-mono text-xs tracking-eyebrow uppercase text-cream/85">
        <span>{surTitre}</span>
        <span>
          ({String(currentIdx + 1).padStart(3, "0")} /{" "}
          {String(WHY_SLIDES.length).padStart(3, "0")})
        </span>
      </div>

      <div className="relative z-[4] flex flex-col items-center justify-center text-center gap-3 my-auto">
        <div className="font-sans font-semibold text-[clamp(18px,2.2vw,26px)] tracking-[-0.01em] text-cream/90">
          {prefixe}
        </div>
        <div className="font-display font-normal relative min-h-[1.25em] flex items-center justify-center text-butter text-[clamp(34px,6.8vw,96px)] leading-[1.1] tracking-[-0.01em] vi:leading-[1.22] vi:tracking-normal py-[0.08em]">
          <AnimatePresence mode="wait">
            <motion.span
              key={currentIdx}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -20 }}
              transition={{ duration: reducedMotion ? 0.15 : 0.42, ease: EASE }}
              className="inline-block"
            >
              {currentSlide.mot[lang]}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      <div className="relative z-[4] flex flex-col gap-3.5 px-3 pb-1">
        <div className="flex justify-center gap-2.5 flex-wrap">
          {WHY_SLIDES.map((it, i) => {
            const isSelected = i === currentIdx;
            return (
              <button
                key={i}
                type="button"
                onClick={(e) => {
                  fireSakugaTabSwitch(e.currentTarget, true);
                  onSelectSlide(i);
                }}
                aria-pressed={isSelected}
                className={cn(
                  "px-3.5 py-1.5 rounded-full border font-mono text-[11px] tracking-wider uppercase transition-[color,background-color,border-color,transform] duration-200 cursor-pointer active:scale-x-[1.06] active:scale-y-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-butter focus-visible:ring-offset-2 focus-visible:ring-offset-ink",
                  !isLowPerf && "backdrop-blur-[8px]",
                  isSelected
                    ? "border-butter bg-butter/[0.16] text-butter"
                    : isLowPerf
                    ? "border-cream/[0.28] bg-ink/80 text-cream/75 hover:border-cream/55 hover:text-cream"
                    : "border-cream/[0.28] bg-ink/50 text-cream/75 hover:border-cream/55 hover:text-cream"
                )}
              >
                0{i + 1} · {it.mot[lang]}
              </button>
            );
          })}
        </div>

        <div
          aria-hidden="true"
          className="w-full h-0.5 bg-cream/[0.18] rounded-full overflow-hidden"
        >
          {barScale && lockedSlide === null ? (
            <motion.div
              className="w-full h-full bg-butter origin-left"
              style={{ scaleX: barScale }}
            />
          ) : (
            <div
              className="h-full bg-butter transition-all duration-300"
              style={{
                width: `${((currentIdx + 1) / WHY_SLIDES.length) * 100}%`,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function WhyScrollStage({
  lang,
  reducedMotion,
}: {
  lang: Lang;
  reducedMotion: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [lockedSlide, setLockedSlide] = useState<number | null>(null);
  const lastIdxRef = useRef(0);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start start", "end end"],
  });

  const barScale = useTransform(scrollYProgress, [0, 1], [0, 1]);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (lockedSlide !== null) return;
    const idx = Math.min(
      WHY_SLIDES.length - 1,
      Math.max(0, Math.floor(v * WHY_SLIDES.length))
    );
    if (idx !== lastIdxRef.current) {
      lastIdxRef.current = idx;
      setActiveSlide(idx);
    }
  });

  useEffect(() => {
    if (lockedSlide === null) return;
    setActiveSlide(lockedSlide);
    lastIdxRef.current = lockedSlide;
  }, [lockedSlide]);

  return (
    <div ref={stageRef} className="relative w-full h-[220vh]">
      <div className="sticky top-0 w-full h-[100svh]">
        <WhyStageFrame
          lang={lang}
          currentIdx={lockedSlide ?? activeSlide}
          lockedSlide={lockedSlide}
          onSelectSlide={(i) => setLockedSlide((prev) => (prev === i ? null : i))}
          barScale={barScale}
          reducedMotion={reducedMotion}
          isLowPerf={false}
        />
      </div>
    </div>
  );
}

function WhyShowcaseStage({ lang }: { lang: Lang }) {
  const { tier, isReducedMotion } = useDeviceTier();
  const isLowPerf = tier === "low" || tier === "reduced-motion" || isReducedMotion;
  const [staticIdx, setStaticIdx] = useState(0);

  if (isLowPerf) {
    return (
      <WhyStageFrame
        lang={lang}
        currentIdx={staticIdx}
        lockedSlide={staticIdx}
        onSelectSlide={setStaticIdx}
        reducedMotion={isReducedMotion}
        isLowPerf={true}
      />
    );
  }

  return <WhyScrollStage lang={lang} reducedMotion={isReducedMotion} />;
}

function SpeciesShowcaseSection({
  copy,
  lang,
}: SpeciesShowcaseSectionProps) {
  const isVi = lang === "vi";
  const { isDark } = useTheme();
  const { tier, isTouch, isReducedMotion } = useDeviceTier();
  const isLowPerf = tier === "low" || tier === "reduced-motion" || isReducedMotion;
  const [hoveredFanIdx, setHoveredFanIdx] = useState<number | null>(null);
  const [lockedFanIdx, setLockedFanIdx] = useState<number | null>(null);
  const [mobileActiveIdx, setMobileActiveIdx] = useState(0);
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const mobileScrollRafRef = useRef<number | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number; t: number }>({
    x: 0,
    y: 0,
    t: 0,
  });

  useEffect(() => {
    return () => {
      if (mobileScrollRafRef.current !== null) {
        window.cancelAnimationFrame(mobileScrollRafRef.current);
        mobileScrollRafRef.current = null;
      }
    };
  }, []);

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    lastPointerRef.current = {
      x: e.clientX,
      y: e.clientY,
      t: performance.now(),
    };
  };

  const getPointerMetrics = (e: React.PointerEvent<HTMLElement>) => {
    if (isLowPerf) return { speed: 0, dir: Math.PI };
    const last = lastPointerRef.current;
    const dt = performance.now() - last.t;
    const speed =
      last.t > 0 && dt > 0 && dt < 120
        ? (Math.hypot(e.clientX - last.x, e.clientY - last.y) / dt) * 1000
        : 0;
    const dir = Math.atan2(last.y - e.clientY, last.x - e.clientX);
    return { speed, dir };
  };

  const activeDesktopIdx = lockedFanIdx ?? hoveredFanIdx;

  const scrollToMobileCard = (idx: number) => {
    const clamped = Math.max(0, Math.min(copy.fanCards.length - 1, idx));
    setMobileActiveIdx(clamped);
    const track = mobileTrackRef.current;
    const cardEl = track?.querySelectorAll<HTMLElement>("[data-species-slide]")[clamped];
    if (cardEl && track) {
      cardEl.scrollIntoView({
        behavior: isReducedMotion ? "auto" : "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  };

  const handleMobileTrackScroll = () => {
    if (mobileScrollRafRef.current !== null) return;
    mobileScrollRafRef.current = window.requestAnimationFrame(() => {
      mobileScrollRafRef.current = null;
      const track = mobileTrackRef.current;
      if (!track) return;
      const slides = track.querySelectorAll<HTMLElement>("[data-species-slide]");
      if (slides.length === 0) return;
      const center = track.scrollLeft + track.clientWidth / 2;
      let closest = 0;
      let minDist = Infinity;
      for (let i = 0; i < slides.length; i += 1) {
        const slide = slides[i];
        const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
        const dist = Math.abs(slideCenter - center);
        if (dist < minDist) {
          minDist = dist;
          closest = i;
        }
      }
      setMobileActiveIdx((prev) => (prev === closest ? prev : closest));
    });
  };

  return (
    <>
      <section
        id="pour-qui"
        onPointerMove={!isTouch && !isLowPerf ? handleTrackPointerMove : undefined}
        className="scroll-mt-24 w-full sticker-band-paper-2 sticker-dashed-y py-24 md:py-[140px] overflow-x-clip"
      >
        <div className="max-w-site mx-auto px-5 md:px-14">
          <motion.div
            initial={isLowPerf ? false : { opacity: 0.001, y: 12 }}
            animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
            whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
            viewport={isLowPerf ? undefined : VIEWPORT}
            transition={
              isLowPerf
                ? { duration: 0 }
                : { duration: 0.85, delay: 0, ease: EASE }
            }
            className="flex items-center justify-between mb-6"
          >
            <span className={EYEBROW_CLASS}>{copy.whoEyebrow}</span>
            <span className={EYEBROW_CLASS}>
              {getChapterDisplayNum("pour-qui")}
            </span>
          </motion.div>

          <div className="flex flex-col items-center text-center gap-4 mb-12 md:mb-16">
            <ScrollWordReveal
              as="h2"
              text={copy.whoTitle}
              className={cn(
                "font-display font-normal max-w-[920px] text-fg",
                isVi
                  ? "text-[30px] sm:text-[44px] md:text-[54px] leading-[1.24] tracking-normal py-[0.06em]"
                  : "text-[36px] sm:text-[52px] md:text-[64px] leading-[1.1] tracking-[-0.01em]"
              )}
            />
            <motion.p
              initial={isLowPerf ? false : { opacity: 0.001, y: 16 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={
                isLowPerf
                  ? { duration: 0 }
                  : { duration: 0.85, delay: 0, ease: EASE }
              }
              className="font-sans font-medium text-[17px] md:text-[19px] leading-[1.58] max-w-[640px] text-ink/75 dark:text-cream/75"
            >
              {copy.whoDesc}
            </motion.p>
          </div>

          <div className="hidden lg:flex flex-col items-center gap-6">
            <div className="flex justify-center w-full lg:h-[560px] xl:h-[620px] 2xl:h-[650px] overflow-visible relative">
              <div className="relative w-[1210px] h-[630px] shrink-0 lg:scale-[0.84] xl:scale-[0.94] 2xl:scale-100 origin-top">
                {copy.fanCards.map((card, i) => {
                  const slotTops = [48, 12, 0, 12, 48];
                  const tone = cardToneClasses(card as CardSurfaceInput);
                  const isCardActive = activeDesktopIdx === i;
                  const stickerShadowClass =
                    "sticker-diecut hover:shadow-[0_0_0_2px_var(--sticker-shadow),8px_8px_0_var(--sticker-shadow)]";
                  const spec = SPECIES_IMAGE_SPECS[card.img] ?? {
                    width: 760,
                    height: 1013,
                    objectPosition: card.objectPosition,
                  };
                  return (
                    <motion.div
                      key={card.num}
                      initial={isLowPerf ? false : { opacity: 0.001, y: 50 }}
                      animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
                      whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
                      viewport={isLowPerf ? undefined : VIEWPORT}
                      transition={
                        isLowPerf
                          ? { duration: 0 }
                          : {
                              duration: 0.85,
                              delay: i * 0.08,
                              ease: EASE,
                            }
                      }
                      onMouseEnter={() => setHoveredFanIdx(i)}
                      onMouseLeave={() => setHoveredFanIdx(null)}
                      onPointerEnter={(e) => {
                        if (!isSakugaHoverPointer(e)) return;
                        fireSakugaCardHover(e.currentTarget, e.clientX);
                      }}
                      className="absolute w-[300px] min-h-[556px]"
                      style={{
                        left: i * 228,
                        top: slotTops[i],
                        zIndex: isCardActive ? 25 : i + 1,
                      }}
                    >
                      <motion.div
                        role="button"
                        tabIndex={0}
                        aria-pressed={lockedFanIdx === i}
                        aria-label={`${card.num} ${card.title}`}
                        data-cursor-kind="inspect"
                        onClick={(e) => {
                          fireSakugaImageClick(e.currentTarget);
                          setLockedFanIdx((prev) => (prev === i ? null : i));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            fireSakugaImageClick(e.currentTarget);
                            setLockedFanIdx((prev) => (prev === i ? null : i));
                          }
                        }}
                        initial={{ rotate: card.rot, y: 0, scale: 1 }}
                        animate={
                          isCardActive
                            ? { rotate: 0, y: -32, scale: 1.035 }
                            : { rotate: card.rot, y: 0, scale: 1 }
                        }
                        transition={{ duration: isLowPerf ? 0.12 : 0.45, ease: EASE }}
                        className={cn(
                          "w-[300px] min-h-[556px] text-left rounded-card p-2.5 pb-5 flex flex-col justify-start overflow-hidden cursor-pointer transition-shadow duration-200 focus-ring",
                          stickerShadowClass,
                          tone.surface
                        )}
                      >
                        <div
                          onPointerEnter={(e) => {
                            if (!isSakugaHoverPointer(e)) return;
                            const { speed, dir } = getPointerMetrics(e);
                            fireSakugaImageHover(e.currentTarget, speed, dir);
                          }}
                          className={cn(
                            "w-full aspect-[4/5] rounded-xl overflow-hidden shrink-0",
                            tone.mediaBg
                          )}
                        >
                          <img
                            src={card.img}
                            alt={card.title}
                            loading="lazy"
                            decoding="async"
                            width={spec.width}
                            height={spec.height}
                            style={{ objectPosition: spec.objectPosition }}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div
                          className={cn(
                            "flex flex-col items-start gap-2 w-full pt-4 pl-2.5",
                            i < 4 && !isCardActive ? "pr-[76px]" : "pr-2.5"
                          )}
                        >
                          <span
                            className={cn(
                              "font-mono text-[11px] md:text-xs uppercase tracking-eyebrow",
                              tone.muted
                            )}
                          >
                            {card.num}
                          </span>
                          <h3
                            className={cn(
                              "font-display font-normal",
                              isVi
                                ? "text-[18px] md:text-[20px] leading-[1.24] tracking-normal py-[0.02em]"
                                : "text-[20px] md:text-[22px] leading-[1.12] tracking-[-0.01em]"
                            )}
                          >
                            {card.title}
                          </h3>
                          <p
                            className={cn(
                              "font-sans font-medium text-[14.5px] leading-[1.48]",
                              tone.desc
                            )}
                          >
                            {card.desc}
                          </p>
                        </div>
                      </motion.div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {copy.fanCards.map((card, i) => {
                const isSelected = activeDesktopIdx === i;
                return (
                  <button
                    key={card.num}
                    type="button"
                    onClick={(e) => {
                      fireSakugaTabSwitch(e.currentTarget, isDark);
                      setLockedFanIdx((prev) => (prev === i ? null : i));
                    }}
                    onMouseEnter={() => setHoveredFanIdx(i)}
                    onMouseLeave={() => setHoveredFanIdx(null)}
                    aria-pressed={lockedFanIdx === i}
                    className={cn(
                      "px-3.5 py-1.5 rounded-full font-mono text-[11px] uppercase tracking-eyebrow transition-[color,background-color,border-color,transform] duration-200 cursor-pointer active:scale-x-[1.06] active:scale-y-[0.92] focus-ring",
                      isSelected
                        ? "sticker-pill bg-[var(--sticker-butter)] text-[var(--sticker-ink)]"
                        : "border-2 border-[var(--sticker-edge)] bg-[var(--sticker-paper-3)] text-[var(--sticker-ink-2)] hover:text-[var(--sticker-ink)]"
                    )}
                  >
                    {card.num} {card.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:hidden flex flex-col gap-5 pt-2 pb-4">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {copy.fanCards.map((card, i) => {
                const isActive = mobileActiveIdx === i;
                return (
                  <button
                    key={card.num}
                    type="button"
                    onClick={(e) => {
                      fireSakugaTabSwitch(e.currentTarget, isDark);
                      scrollToMobileCard(i);
                    }}
                    aria-pressed={isActive}
                    className={cn(
                      "px-3 py-1.5 rounded-full font-mono text-[11px] uppercase tracking-eyebrow transition-[color,background-color,border-color,transform] duration-200 cursor-pointer active:scale-x-[1.06] active:scale-y-[0.92] focus-ring",
                      isActive
                        ? "sticker-pill bg-[var(--sticker-butter)] text-[var(--sticker-ink)]"
                        : "border-2 border-[var(--sticker-edge)] bg-[var(--sticker-paper-3)] text-[var(--sticker-ink-2)]"
                    )}
                  >
                    {card.title}
                  </button>
                );
              })}
            </div>

            <div
              ref={mobileTrackRef}
              onScroll={handleMobileTrackScroll}
              className="flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-5 px-5 pb-4"
            >
              {copy.fanCards.map((card, i) => {
                const tone = cardToneClasses(card as CardSurfaceInput);
                const mobileStickerClass = "sticker-diecut-sm";
                const spec = SPECIES_IMAGE_SPECS[card.img] ?? {
                  width: 760,
                  height: 1013,
                  objectPosition: card.objectPosition,
                };
                return (
                  <article
                    key={card.num}
                    data-species-slide
                    onPointerEnter={(e) => {
                      if (!isSakugaHoverPointer(e)) return;
                      fireSakugaCardHover(e.currentTarget, e.clientX);
                    }}
                    onClick={(e) => {
                      fireSakugaImageClick(e.currentTarget);
                      scrollToMobileCard(i);
                    }}
                    className="snap-center shrink-0 w-[min(80vw,310px)] cursor-pointer"
                  >
                    <div
                      className={cn(
                        "min-h-[490px] w-full rounded-card p-2.5 pb-5 flex flex-col justify-start overflow-hidden",
                        mobileStickerClass,
                        tone.surface
                      )}
                    >
                      <div
                        onPointerEnter={(e) => {
                          if (!isSakugaHoverPointer(e)) return;
                          const { speed, dir } = getPointerMetrics(e);
                          fireSakugaImageHover(e.currentTarget, speed, dir);
                        }}
                        className={cn(
                          "w-full aspect-[4/5] rounded-xl overflow-hidden shrink-0",
                          tone.mediaBg
                        )}
                      >
                        <img
                          src={card.img}
                          alt={card.title}
                          loading="lazy"
                          decoding="async"
                          width={spec.width}
                          height={spec.height}
                          style={{ objectPosition: spec.objectPosition }}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex flex-col items-start gap-2 w-full pt-4 px-2.5">
                        <span
                          className={cn(
                            "font-mono text-[11px] uppercase tracking-eyebrow",
                            tone.muted
                          )}
                        >
                          {card.num}
                        </span>
                        <h3
                          className={cn(
                            "font-display font-normal",
                            isVi
                              ? "text-[19px] leading-[1.24] tracking-normal py-[0.02em]"
                              : "text-[21px] leading-[1.12] tracking-[-0.01em]"
                          )}
                        >
                          {card.title}
                        </h3>
                        <p
                          className={cn(
                            "font-sans font-medium text-[15px] leading-[1.48]",
                            tone.desc
                          )}
                        >
                          {card.desc}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => scrollToMobileCard(mobileActiveIdx - 1)}
                disabled={mobileActiveIdx === 0}
                aria-label={isVi ? "Loài trước" : "Previous species"}
                className="w-10 h-10 rounded-full border studio-hairline-strong flex items-center justify-center text-fg disabled:opacity-35 cursor-pointer focus-ring"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="font-mono text-xs uppercase tracking-eyebrow text-fg/75 tabular-nums">
                {String(mobileActiveIdx + 1).padStart(2, "0")} /{" "}
                {String(copy.fanCards.length).padStart(2, "0")}
              </span>
              <button
                type="button"
                onClick={() => scrollToMobileCard(mobileActiveIdx + 1)}
                disabled={mobileActiveIdx >= copy.fanCards.length - 1}
                aria-label={isVi ? "Loài tiếp theo" : "Next species"}
                className="w-10 h-10 rounded-full sticker-pill sticker-surface-card flex items-center justify-center text-[var(--sticker-ink)] disabled:opacity-35 cursor-pointer focus-ring"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <section
        id="pourquoi"
        onPointerMove={!isTouch && !isLowPerf ? handleTrackPointerMove : undefined}
        className="scroll-mt-24 w-full"
      >
        <WhyShowcaseStage lang={lang} />

        <div className="sticker-band-paper w-full">
        <div className="w-full max-w-site mx-auto px-5 md:px-14 py-24 md:py-[140px]">
          <motion.div
            initial={isLowPerf ? false : { opacity: 0.001, y: 12 }}
            animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
            whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
            viewport={isLowPerf ? undefined : VIEWPORT}
            transition={
              isLowPerf ? { duration: 0 } : { duration: 0.8, delay: 0, ease: EASE }
            }
            className="flex items-center justify-between mb-8"
          >
            <span className={EYEBROW_CLASS}>{copy.resultEyebrow}</span>
            <span className={EYEBROW_CLASS}>
              {getChapterDisplayNum("pourquoi")}
            </span>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-14 md:mb-20">
            <ScrollWordReveal
              as="h2"
              text={copy.resultTitle}
              className={cn(
                "lg:col-span-7 font-display font-normal text-fg",
                isVi
                  ? "text-[30px] sm:text-[42px] md:text-[52px] leading-[1.24] tracking-normal py-[0.06em]"
                  : "text-[34px] sm:text-[48px] md:text-[60px] leading-[1.1] tracking-[-0.01em]"
              )}
            />
            <motion.p
              initial={isLowPerf ? false : { opacity: 0.001, y: 16 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={
                isLowPerf ? { duration: 0 } : { duration: 0.85, delay: 0, ease: EASE }
              }
              className="lg:col-span-5 font-sans font-medium text-[17px] md:text-[18px] leading-[1.6] text-ink/75 dark:text-cream/75"
            >
              {copy.resultDesc}
            </motion.p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <motion.div
              initial={isLowPerf ? false : { opacity: 0.001, y: 28 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={
                isLowPerf
                  ? { duration: 0 }
                  : {
                      duration: 0.85,
                      delay: RESULT_CELL_DELAYS[0],
                      ease: EASE,
                    }
              }
              className="h-[320px] sm:h-[340px]"
            >
              <motion.div
                whileHover={isLowPerf ? undefined : { scale: 0.985 }}
                transition={{ duration: 0.45, ease: EASE }}
                onPointerEnter={(e) => {
                  if (!isSakugaHoverPointer(e)) return;
                  const { speed, dir } = getPointerMetrics(e);
                  fireSakugaImageHover(e.currentTarget, speed, dir);
                }}
                data-cursor-kind="inspect"
                className="group relative w-full h-full rounded-2xl overflow-hidden sticker-surface-card sticker-diecut"
              >
                <img
                  src="/images/result-01.webp"
                  alt={copy.resultAlts[0]}
                  loading="lazy"
                  decoding="async"
                  width={960}
                  height={1280}
                  className={cn(
                    "w-full h-full object-cover object-[50%_38%]",
                    !isLowPerf &&
                      "transition-transform duration-700 ease-studio group-hover:scale-[1.04]"
                  )}
                />
              </motion.div>
            </motion.div>

            <motion.div
              initial={isLowPerf ? false : { opacity: 0.001, y: 28 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={
                isLowPerf
                  ? { duration: 0 }
                  : {
                      duration: 0.85,
                      delay: RESULT_CELL_DELAYS[1],
                      ease: EASE,
                    }
              }
              onPointerEnter={(e) => {
                if (!isSakugaHoverPointer(e)) return;
                fireSakugaCardHover(e.currentTarget, e.clientX);
              }}
              className="min-h-[300px] sm:h-[340px]"
            >
              <motion.div
                whileHover={isLowPerf ? undefined : { scale: 0.985 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="w-full h-full rounded-2xl sticker-band-warm sticker-diecut p-6 flex flex-col justify-between gap-4"
              >
                <span className="font-mono text-[11px] md:text-xs desktop:text-[13px] uppercase tracking-eyebrow text-[var(--sticker-muted)]">
                  {copy.resultCards[0].num}
                </span>
                <div className="flex flex-col gap-3">
                  <h3
                    className={cn(
                      "font-display font-normal text-[var(--sticker-ink)]",
                      isVi
                        ? "text-[20px] md:text-[23px] desktop:text-[22px] leading-[1.22] tracking-normal py-[0.03em]"
                        : "text-[23px] md:text-[27px] desktop:text-[25px] leading-[1.12] tracking-[-0.01em]"
                    )}
                  >
                    {copy.resultCards[0].title}
                  </h3>
                  <p className={cn(BODY_COPY_CLASS, "text-[var(--sticker-ink-2)]")}>
                    {copy.resultCards[0].desc}
                  </p>
                </div>
              </motion.div>
            </motion.div>

            <motion.div
              initial={isLowPerf ? false : { opacity: 0.001, y: 28 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={
                isLowPerf
                  ? { duration: 0 }
                  : {
                      duration: 0.85,
                      delay: RESULT_CELL_DELAYS[2],
                      ease: EASE,
                    }
              }
              className="h-[320px] sm:h-[340px]"
            >
              <motion.div
                whileHover={isLowPerf ? undefined : { scale: 0.985 }}
                transition={{ duration: 0.45, ease: EASE }}
                onPointerEnter={(e) => {
                  if (!isSakugaHoverPointer(e)) return;
                  const { speed, dir } = getPointerMetrics(e);
                  fireSakugaImageHover(e.currentTarget, speed, dir);
                }}
                data-cursor-kind="inspect"
                className="group relative w-full h-full rounded-2xl overflow-hidden sticker-surface-card sticker-diecut"
              >
                <img
                  src="/images/result-02.webp"
                  alt={copy.resultAlts[1]}
                  loading="lazy"
                  decoding="async"
                  width={960}
                  height={1280}
                  className={cn(
                    "w-full h-full object-cover object-[50%_25%]",
                    !isLowPerf &&
                      "transition-transform duration-700 ease-studio group-hover:scale-[1.04]"
                  )}
                />
              </motion.div>
            </motion.div>

            <motion.div
              initial={isLowPerf ? false : { opacity: 0.001, y: 28 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={
                isLowPerf
                  ? { duration: 0 }
                  : {
                      duration: 0.85,
                      delay: RESULT_CELL_DELAYS[3],
                      ease: EASE,
                    }
              }
              onPointerEnter={(e) => {
                if (!isSakugaHoverPointer(e)) return;
                fireSakugaCardHover(e.currentTarget, e.clientX);
              }}
              className="min-h-[300px] sm:h-[340px]"
            >
              <motion.div
                whileHover={isLowPerf ? undefined : { scale: 0.985 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="w-full h-full rounded-2xl p-6 flex flex-col justify-between gap-4 sticker-surface-sky sticker-diecut"
              >
                <span className="font-mono text-[11px] md:text-xs desktop:text-[13px] uppercase tracking-eyebrow text-[var(--sticker-muted)]">
                  {copy.resultCards[1].num}
                </span>
                <div className="flex flex-col gap-3">
                  <h3
                    className={cn(
                      "font-display font-normal text-[var(--sticker-ink)]",
                      isVi
                        ? "text-[20px] md:text-[23px] desktop:text-[22px] leading-[1.22] tracking-normal py-[0.03em]"
                        : "text-[23px] md:text-[27px] desktop:text-[25px] leading-[1.12] tracking-[-0.01em]"
                    )}
                  >
                    {copy.resultCards[1].title}
                  </h3>
                  <p className={cn(BODY_COPY_CLASS, "text-[var(--sticker-ink-2)]")}>
                    {copy.resultCards[1].desc}
                  </p>
                </div>
              </motion.div>
            </motion.div>

            <motion.div
              initial={isLowPerf ? false : { opacity: 0.001, y: 28 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={
                isLowPerf
                  ? { duration: 0 }
                  : {
                      duration: 0.85,
                      delay: RESULT_CELL_DELAYS[4],
                      ease: EASE,
                    }
              }
              onPointerEnter={(e) => {
                if (!isSakugaHoverPointer(e)) return;
                fireSakugaCardHover(e.currentTarget, e.clientX);
              }}
              className="min-h-[300px] sm:h-[340px]"
            >
              <motion.div
                whileHover={isLowPerf ? undefined : { scale: 0.985 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="w-full h-full rounded-2xl sticker-surface-coral p-6 flex flex-col justify-between gap-4 sticker-diecut"
              >
                <span className="font-mono text-[11px] md:text-xs desktop:text-[13px] uppercase tracking-eyebrow text-[var(--sticker-muted)]">
                  {copy.resultCards[2].num}
                </span>
                <div className="flex flex-col gap-3">
                  <h3
                    className={cn(
                      "font-display font-normal text-[var(--sticker-ink)]",
                      isVi
                        ? "text-[20px] md:text-[23px] desktop:text-[22px] leading-[1.22] tracking-normal py-[0.03em]"
                        : "text-[23px] md:text-[27px] desktop:text-[25px] leading-[1.12] tracking-[-0.01em]"
                    )}
                  >
                    {copy.resultCards[2].title}
                  </h3>
                  <p className={cn(BODY_COPY_CLASS, "text-[var(--sticker-ink-2)]")}>
                    {copy.resultCards[2].desc}
                  </p>
                </div>
              </motion.div>
            </motion.div>

            <motion.div
              initial={isLowPerf ? false : { opacity: 0.001, y: 28 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={
                isLowPerf
                  ? { duration: 0 }
                  : {
                      duration: 0.85,
                      delay: RESULT_CELL_DELAYS[5],
                      ease: EASE,
                    }
              }
              className="h-[320px] sm:h-[340px]"
            >
              <motion.div
                whileHover={isLowPerf ? undefined : { scale: 0.985 }}
                transition={{ duration: 0.45, ease: EASE }}
                onPointerEnter={(e) => {
                  if (!isSakugaHoverPointer(e)) return;
                  const { speed, dir } = getPointerMetrics(e);
                  fireSakugaImageHover(e.currentTarget, speed, dir);
                }}
                data-cursor-kind="inspect"
                className="group relative w-full h-full rounded-2xl overflow-hidden sticker-surface-card sticker-diecut"
              >
                <img
                  src="/images/result-03.webp"
                  alt={copy.resultAlts[2]}
                  loading="lazy"
                  decoding="async"
                  width={960}
                  height={1280}
                  className={cn(
                    "w-full h-full object-cover object-[50%_22%]",
                    !isLowPerf &&
                      "transition-transform duration-700 ease-studio group-hover:scale-[1.04]"
                  )}
                />
              </motion.div>
            </motion.div>

            <motion.div
              initial={isLowPerf ? false : { opacity: 0.001, y: 28 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={
                isLowPerf
                  ? { duration: 0 }
                  : {
                      duration: 0.85,
                      delay: RESULT_CELL_DELAYS[6],
                      ease: EASE,
                    }
              }
              onPointerEnter={(e) => {
                if (!isSakugaHoverPointer(e)) return;
                fireSakugaCardHover(e.currentTarget, e.clientX);
              }}
              className="min-h-[300px] sm:h-[340px]"
            >
              <motion.div
                whileHover={isLowPerf ? undefined : { scale: 0.985 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="w-full h-full rounded-2xl p-6 flex flex-col justify-between gap-4 sticker-surface-card sticker-diecut"
              >
                <span className="font-mono text-[11px] md:text-xs desktop:text-[13px] uppercase tracking-eyebrow text-[var(--sticker-muted)]">
                  {copy.resultCards[3].num}
                </span>
                <div className="flex flex-col gap-3">
                  <h3
                    className={cn(
                      "font-display font-normal text-[var(--sticker-ink)]",
                      isVi
                        ? "text-[20px] md:text-[23px] desktop:text-[22px] leading-[1.22] tracking-normal py-[0.03em]"
                        : "text-[23px] md:text-[27px] desktop:text-[25px] leading-[1.12] tracking-[-0.01em]"
                    )}
                  >
                    {copy.resultCards[3].title}
                  </h3>
                  <p className={cn(BODY_COPY_CLASS, "text-[var(--sticker-ink-2)]")}>
                    {copy.resultCards[3].desc}
                  </p>
                </div>
              </motion.div>
            </motion.div>

            <motion.div
              initial={isLowPerf ? false : { opacity: 0.001, y: 28 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={
                isLowPerf
                  ? { duration: 0 }
                  : {
                      duration: 0.85,
                      delay: RESULT_CELL_DELAYS[7],
                      ease: EASE,
                    }
              }
              className="h-[320px] sm:h-[340px]"
            >
              <motion.div
                whileHover={isLowPerf ? undefined : { scale: 0.985 }}
                transition={{ duration: 0.45, ease: EASE }}
                onPointerEnter={(e) => {
                  if (!isSakugaHoverPointer(e)) return;
                  const { speed, dir } = getPointerMetrics(e);
                  fireSakugaImageHover(e.currentTarget, speed, dir);
                }}
                data-cursor-kind="inspect"
                className="group relative w-full h-full rounded-2xl overflow-hidden sticker-surface-card sticker-diecut"
              >
                <img
                  src="/images/result-04.webp"
                  alt={copy.resultAlts[3]}
                  loading="lazy"
                  decoding="async"
                  width={960}
                  height={1279}
                  className={cn(
                    "w-full h-full object-cover object-[50%_58%]",
                    !isLowPerf &&
                      "transition-transform duration-700 ease-studio group-hover:scale-[1.04]"
                  )}
                />
              </motion.div>
            </motion.div>
          </div>
        </div>
        </div>
      </section>
    </>
  );
}

const MemoSpeciesShowcaseSection = React.memo(SpeciesShowcaseSection);
MemoSpeciesShowcaseSection.displayName = "SpeciesShowcaseSection";

export default MemoSpeciesShowcaseSection;
