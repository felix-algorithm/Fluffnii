"use client";

import React, { useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import Bouton from "@/components/Bouton";
import CurtainChapter from "@/components/motion/CurtainChapter";
import MagneticButton from "@/components/motion/MagneticButton";
import ScrollWordReveal from "@/components/motion/ScrollWordReveal";
import { useDeviceTier } from "@/lib/deviceTier";
import {
  fireSakugaCardHover,
  fireSakugaCtaHover,
  fireSakugaGiftHover,
  fireSakugaImageHover,
  fireSakugaPrimarySplashHover,
  fireSakugaShardHover,
  fireSakugaSpecHover,
  fireSakugaSuitPackageClick,
  fireSakugaSuitVipClick,
  isSakugaHoverPointer,
} from "@/lib/sakuga";
import type { HomeLocaleCopy } from "@/lib/homeCopy";
import type { Lang } from "@/components/LanguageProvider";
import { cn } from "@/lib/cn";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const VIEWPORT = { once: true, amount: 0.15 } as const;

const CONTACT_EYEBROW_CLASS =
  "font-mono text-[11px] md:text-xs desktop:text-[13px] uppercase tracking-eyebrow text-cream/75";
const BODY_COPY_CLASS =
  "font-sans font-medium text-base md:text-[17px] leading-[1.58]";

const OFFER_1_PARTS = ["Head"];
const OFFER_2_PARTS = ["Fullsuit"];

const PREWARM_IMAGES = [
  "/images/offer-01.webp",
  "/images/offer-02.webp",
  "/images/pkg-paws.webp",
  "/images/pkg-tail.webp",
  "/images/pkg-feet.webp",
  "/images/pkg-halfbody.webp",
  "/images/pkg-fullsuit.webp",
];

const OFFER_CARD_STYLES = {
  cream: {
    card: "bg-cream text-ink border-[1.5px] border-ink shadow-[4px_4px_0_rgba(255,240,166,0.78)] hover:shadow-[6px_6px_0_#fff0a6] dark:bg-night-surface dark:text-cream dark:border-cream/55 dark:shadow-[4px_4px_0_rgba(255,240,166,0.78)] dark:hover:border-butter dark:hover:shadow-[6px_6px_0_#fff0a6]",
    eyebrow: "text-fg/70",
    imageBg: "bg-surface-alt",
    desc: "text-fg/75",
    divider: "border-fg/[0.14]",
    bullet: "text-fg/85",
    check: "text-ink dark:text-butter",
    sub: "text-fg/70",
  },
  butter: {
    card: "theme-butter-card bg-butter text-ink border-[1.5px] border-ink shadow-[4px_4px_0_rgba(255,180,162,0.88)] hover:shadow-[6px_6px_0_#ffb4a2]",
    eyebrow: "text-ink/70",
    imageBg: "bg-taupe",
    desc: "text-ink/75",
    divider: "border-ink/[0.14]",
    bullet: "text-ink/85",
    check: "text-ink",
    sub: "text-ink/70",
  },
} as const;

const SURFACE_BG_CLASS: Record<string, string> = {
  "#f5f8fc": "bg-cream dark:bg-night-surface",
  "#ffffff": "bg-white dark:bg-night-elevated",
  "#dce8f5": "bg-taupe dark:bg-night-elevated",
  "#fff0a6": "bg-butter",
  "#1e3557": "bg-espresso",
};

function surfaceBgClass(bg: string): string {
  return SURFACE_BG_CLASS[bg.toLowerCase()] ?? "bg-cream dark:bg-night-surface";
}

interface PackageMediaSpec {
  width: number;
  height: number;
  objectPosition: string;
}

const PACKAGE_MEDIA_SPECS: Record<string, PackageMediaSpec> = {
  "/images/offer-01.webp": {
    width: 684,
    height: 548,
    objectPosition: "50% 38%",
  },
  "/images/pkg-paws.webp": {
    width: 460,
    height: 368,
    objectPosition: "55% 50%",
  },
  "/images/pkg-tail.webp": {
    width: 384,
    height: 384,
    objectPosition: "74% 58%",
  },
  "/images/pkg-feet.webp": {
    width: 460,
    height: 368,
    objectPosition: "50% 58%",
  },
  "/images/pkg-halfbody.webp": {
    width: 384,
    height: 480,
    objectPosition: "50% 22%",
  },
  "/images/pkg-fullsuit.webp": {
    width: 384,
    height: 683,
    objectPosition: "50% 26%",
  },
};

interface OfferCardProps {
  variant: keyof typeof OFFER_CARD_STYLES;
  tag: string;
  imageSrc: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  imagePosition: string;
  title: string;
  desc: string;
  bullets: string[];
  sub: string;
  cta: string;
  parts: string[];
  delay?: number;
  isVi: boolean;
  isLowPerf: boolean;
  onSelectParts: (parts: string[]) => void;
}

const OfferCard = React.memo(function OfferCard({
  variant,
  tag,
  imageSrc,
  imageAlt,
  imageWidth,
  imageHeight,
  imagePosition,
  title,
  desc,
  bullets,
  sub,
  cta,
  parts,
  delay = 0,
  isVi,
  isLowPerf,
  onSelectParts,
}: OfferCardProps) {
  const styles = OFFER_CARD_STYLES[variant];
  const tagBadgeRef = useRef<HTMLSpanElement | null>(null);

  const handleCtaClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      fireSakugaSuitVipClick(e.currentTarget, e);
      onSelectParts(parts);
    },
    [onSelectParts, parts]
  );

  return (
    <motion.div
      onPointerEnter={(e) => {
        if (!isSakugaHoverPointer(e)) return;
        fireSakugaCardHover(e.currentTarget, e, tagBadgeRef.current);
      }}
      initial={isLowPerf ? false : { opacity: 0.001, y: 40 }}
      animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
      whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
      viewport={isLowPerf ? undefined : VIEWPORT}
      transition={
        isLowPerf
          ? { duration: 0 }
          : {
              duration: 0.85,
              delay,
              ease: EASE,
            }
      }
      className={cn(
        "group relative overflow-visible rounded-sheet p-7 sm:p-10 flex flex-col justify-between gap-8 transition-[box-shadow,border-color,background-color] duration-200",
        styles.card
      )}
    >
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <span
            ref={tagBadgeRef}
            onPointerEnter={(e) => {
              if (!isSakugaHoverPointer(e)) return;
              fireSakugaShardHover(e.currentTarget, e);
            }}
            className={cn(
              "inline-block rounded-md px-1.5 -mx-1.5 py-0.5 font-mono text-[11px] md:text-xs desktop:text-[13px] uppercase tracking-eyebrow cursor-default",
              styles.eyebrow
            )}
          >
            {tag}
          </span>
        </div>
        <div
          onPointerEnter={(e) => {
            if (!isSakugaHoverPointer(e)) return;
            fireSakugaImageHover(e.currentTarget, e);
          }}
          className={cn(
            "w-full aspect-[5/4] rounded-card overflow-hidden",
            styles.imageBg
          )}
        >
          <img
            src={imageSrc}
            alt={imageAlt}
            loading="lazy"
            decoding="async"
            draggable={false}
            width={imageWidth}
            height={imageHeight}
            style={{ objectPosition: imagePosition }}
            className={cn(
              "w-full h-full object-cover",
              !isLowPerf &&
                "transition-transform duration-700 ease-studio group-hover:scale-[1.04]"
            )}
          />
        </div>
        <div className="flex flex-col gap-3">
          <h3
            className={cn(
              "font-display font-normal text-[28px] md:text-[34px] py-[0.04em]",
              isVi ? "leading-[1.24] tracking-normal" : "leading-[1.12] tracking-[-0.01em]"
            )}
          >
            {title}
          </h3>
          <p className={cn(BODY_COPY_CLASS, styles.desc)}>{desc}</p>
        </div>
        <ul className={cn("flex flex-col gap-3 pt-2 border-t", styles.divider)}>
          {bullets.map((bullet) => (
            <li
              key={bullet}
              onPointerEnter={(e) => fireSakugaSpecHover(e.currentTarget, e)}
              className={cn(
                "flex items-start gap-3 rounded-lg px-1.5 -mx-1.5 py-0.5 font-sans font-medium text-base md:text-[17px] leading-normal transition-colors cursor-default",
                variant === "butter"
                  ? "hover:bg-cream/55"
                  : "hover:bg-taupe/55 dark:hover:bg-night-elevated/80",
                styles.bullet
              )}
            >
              <span data-spec-check className="inline-flex shrink-0 mt-1">
                <Check className={cn("w-4 h-4", styles.check)} />
              </span>
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      </div>

      <div
        className={cn(
          "pt-6 border-t flex flex-wrap items-center justify-between gap-4",
          styles.divider
        )}
      >
        <div
          className={cn(
            "font-mono text-[11px] md:text-xs uppercase tracking-eyebrow",
            styles.sub
          )}
        >
          {sub}
        </div>
        <MagneticButton as="span" strength={0.18}>
          <span
            data-sakuga-spring
            className="inline-flex"
            onPointerEnter={(e) => {
              if (!isSakugaHoverPointer(e)) return;
              fireSakugaPrimarySplashHover(e.currentTarget, e);
            }}
          >
            <Bouton
              title={cta}
              href="/#contact"
              variant="primary"
              onClick={handleCtaClick}
            />
          </span>
        </MagneticButton>
      </div>
    </motion.div>
  );
});

export interface OffersPackagesSectionProps {
  copy: HomeLocaleCopy;
  lang: Lang;
  onPickParts: (parts: string[]) => void;
  onNavigateSection: (id: string) => void;
}

const OffersPackagesSection = React.memo(function OffersPackagesSection({
  copy,
  lang,
  onPickParts,
  onNavigateSection,
}: OffersPackagesSectionProps) {
  const isVi = lang === "vi";
  const { tier, isReducedMotion } = useDeviceTier();
  const isLowPerf =
    tier === "low" || tier === "reduced-motion" || isReducedMotion;
  const sectionRef = useRef<HTMLDivElement>(null);
  const prewarmedRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined" || prewarmedRef.current) return;

    const triggerPrewarm = () => {
      if (prewarmedRef.current) return;
      prewarmedRef.current = true;
      for (const src of PREWARM_IMAGES) {
        const img = new window.Image();
        img.decoding = "async";
        img.src = src;
        if (typeof img.decode === "function") {
          img.decode().catch(() => {});
        }
      }
    };

    const el = sectionRef.current;
    let observer: IntersectionObserver | undefined;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            triggerPrewarm();
            observer?.disconnect();
          }
        },
        { rootMargin: "1600px 0px" }
      );
      observer.observe(el);
    }

    const win = window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number }
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId: number | undefined;
    let timerId: number | undefined;
    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(triggerPrewarm, { timeout: 2200 });
    } else {
      timerId = window.setTimeout(triggerPrewarm, 1800);
    }

    return () => {
      observer?.disconnect();
      if (idleId !== undefined && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const handleSelectParts = useCallback(
    (parts: string[]) => {
      onPickParts(parts);
      onNavigateSection("contact");
    },
    [onPickParts, onNavigateSection]
  );

  return (
    <CurtainChapter
      id="offres"
      tone="espresso"
      showGrid={true}
      className="scroll-mt-24 dark:border-y dark:border-cream/[0.12]"
    >
      <div
        ref={sectionRef}
        className="max-w-site mx-auto px-5 md:px-14 py-20 md:py-[132px]"
      >
        <div className="flex items-center justify-between mb-6">
          <span className={CONTACT_EYEBROW_CLASS}>{copy.offersEyebrow}</span>
          <span className={CONTACT_EYEBROW_CLASS}>(008)</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-14 md:mb-20">
          <ScrollWordReveal
            text={copy.offersTitle}
            as="h2"
            triggerStart="top 82%"
            className={cn(
              "lg:col-span-7 font-display font-normal text-cream",
              isVi
                ? "text-[30px] sm:text-[44px] md:text-[54px] leading-[1.24] tracking-normal py-[0.06em]"
                : "text-[36px] sm:text-[52px] md:text-[64px] leading-[1.1] tracking-[-0.01em]"
            )}
          />
          <motion.p
            initial={isLowPerf ? false : { opacity: 0.001, y: 24 }}
            animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
            whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
            viewport={isLowPerf ? undefined : VIEWPORT}
            transition={
              isLowPerf
                ? { duration: 0 }
                : {
                    duration: 0.85,
                    delay: 0.15,
                    ease: EASE,
                  }
            }
            className="lg:col-span-5 font-sans font-medium text-[17px] md:text-[18px] leading-[1.6] text-cream/80"
          >
            {copy.offersDesc}
          </motion.p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch mb-8">
          <OfferCard
            variant="cream"
            tag={copy.offer1Tag}
            imageSrc="/images/offer-01.webp"
            imageAlt={copy.offer1Alt}
            imageWidth={684}
            imageHeight={548}
            imagePosition="50% 40%"
            title={copy.offer1Title}
            desc={copy.offer1Desc}
            bullets={copy.offer1Bullets}
            sub={copy.offer1Sub}
            cta={copy.offer1Cta}
            parts={OFFER_1_PARTS}
            delay={0}
            isVi={isVi}
            isLowPerf={isLowPerf}
            onSelectParts={handleSelectParts}
          />
          <OfferCard
            variant="butter"
            tag={copy.offer2Tag}
            imageSrc="/images/offer-02.webp"
            imageAlt={copy.offer2Alt}
            imageWidth={960}
            imageHeight={768}
            imagePosition="52% 42%"
            title={copy.offer2Title}
            desc={copy.offer2Desc}
            bullets={copy.offer2Bullets}
            sub={copy.offer2Sub}
            cta={copy.offer2Cta}
            parts={OFFER_2_PARTS}
            delay={0.1}
            isVi={isVi}
            isLowPerf={isLowPerf}
            onSelectParts={handleSelectParts}
          />
        </div>

        <p className="font-mono text-xs desktop:text-[13px] text-cream/75 mb-20">
          {copy.furNotice}
        </p>

        <div id="constitue-ton-offre" className="scroll-mt-24 pt-4">
          <div className="mb-7">
            <span className={CONTACT_EYEBROW_CLASS}>{copy.packagesEyebrow}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-[124px] sm:gap-y-[130px] pt-[90px]">
            {copy.packages.map((pkg, idx) => {
              const isButterPkg = pkg.bg.toLowerCase() === "#fff0a6";
              const spec = PACKAGE_MEDIA_SPECS[pkg.img] ?? {
                width: 384,
                height: 384,
                objectPosition: pkg.imgPos || "50% 50%",
              };

              return (
                <motion.div
                  key={pkg.optionValue}
                  initial={isLowPerf ? false : { opacity: 0.001, y: 36 }}
                  animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
                  whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
                  viewport={isLowPerf ? undefined : VIEWPORT}
                  transition={
                    isLowPerf
                      ? { duration: 0 }
                      : {
                          duration: 0.8,
                          delay: (idx % 3) * 0.08,
                          ease: EASE,
                        }
                  }
                  className="h-full"
                >
                  <div
                    onPointerEnter={(e) => {
                      if (!isSakugaHoverPointer(e)) return;
                      fireSakugaCardHover(e.currentTarget, e);
                    }}
                    className={cn(
                      "group relative h-full overflow-visible rounded-card-lg px-[26px] pb-7 pt-[148px] sm:pt-[152px] flex flex-col justify-between gap-6 border-[1.5px] transition-[box-shadow,border-color,background-color] duration-200",
                      surfaceBgClass(pkg.bg),
                      isButterPkg
                        ? "theme-butter-card text-ink border-ink shadow-[4px_4px_0_rgba(255,180,162,0.88)] hover:shadow-[6px_6px_0_#ffb4a2]"
                        : "text-ink border-ink shadow-[4px_4px_0_rgba(255,240,166,0.78)] hover:shadow-[6px_6px_0_#fff0a6] dark:text-cream dark:border-cream/55 dark:shadow-[4px_4px_0_rgba(255,240,166,0.78)] dark:hover:border-butter dark:hover:shadow-[6px_6px_0_#fff0a6]"
                    )}
                  >
                    <div
                      style={{
                        transform: `translateX(-50%) rotate(${pkg.rot}deg)`,
                      }}
                      className="absolute -top-[80px] left-1/2 w-[184px] sm:w-[192px] h-[208px] p-2 pb-4 rounded-[4px] bg-white border-[1.5px] border-ink shadow-[4px_4px_0_#111622]"
                    >
                      <div
                        onPointerEnter={(e) => {
                          if (!isSakugaHoverPointer(e)) return;
                          fireSakugaImageHover(e.currentTarget, e);
                        }}
                        className="w-full h-full overflow-hidden rounded-[2px] bg-taupe/40"
                      >
                        <img
                          src={pkg.img}
                          alt={pkg.title}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          width={spec.width}
                          height={spec.height}
                          style={{ objectPosition: spec.objectPosition }}
                          className={cn(
                            "w-full h-full object-cover rounded-[2px]",
                            !isLowPerf &&
                              "transition-transform duration-700 ease-studio group-hover:scale-[1.04]"
                          )}
                        />
                      </div>
                    </div>

                    <div className="relative z-10 flex flex-col gap-4">
                      <h3
                        className={cn(
                          "font-display font-normal text-[26px] lg:text-[30px] text-center py-[0.04em]",
                          isVi
                            ? "leading-[1.22] tracking-normal"
                            : "leading-[1.1] tracking-[-0.01em]"
                        )}
                      >
                        {pkg.title}
                      </h3>

                      <div
                        className={cn(
                          "flex flex-col border-t border-dashed",
                          isButterPkg
                            ? "border-ink/30"
                            : "border-ink/30 dark:border-cream/25"
                        )}
                      >
                        {pkg.rows.map((row) => (
                          <div
                            key={row.label}
                            className={cn(
                              "flex items-baseline justify-between gap-3 py-3 border-b border-dashed",
                              isButterPkg
                                ? "border-ink/30"
                                : "border-ink/30 dark:border-cream/25"
                            )}
                          >
                            <span
                              className={cn(
                                "font-mono text-[11px] uppercase tracking-wider min-w-0 leading-snug",
                                isButterPkg
                                  ? "text-ink/70"
                                  : "text-ink/70 dark:text-cream/70"
                              )}
                            >
                              {row.label}
                            </span>
                            <span
                              onPointerEnter={(e) => {
                                if (!isSakugaHoverPointer(e)) return;
                                fireSakugaShardHover(e.currentTarget, e);
                              }}
                              className={cn(
                                "inline-block rounded-md px-1.5 -mx-1.5 py-0.5 font-mono text-xs lg:text-[13px] font-bold shrink-0 text-right tabular-nums transition-colors cursor-default",
                                isButterPkg
                                  ? "text-ink hover:bg-cream/75"
                                  : "text-ink hover:bg-butter/70 dark:text-cream dark:hover:bg-butter/20 dark:hover:text-butter"
                              )}
                            >
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      <p
                        className={cn(
                          "font-sans font-medium text-[13px] leading-[1.5]",
                          isButterPkg
                            ? "text-ink/75"
                            : "text-ink/75 dark:text-cream/75"
                        )}
                      >
                        {pkg.note}
                      </p>
                    </div>

                    <div className="relative z-10 flex flex-col items-center pt-2">
                      <MagneticButton as="div" className="w-full" strength={0.14}>
                        <span
                          data-sakuga-spring
                          className="inline-flex w-full"
                          onPointerEnter={(e) => {
                            if (!isSakugaHoverPointer(e)) return;
                            fireSakugaCtaHover(e.currentTarget, e);
                          }}
                        >
                          <Bouton
                            title={copy.packageCta}
                            href="/#contact"
                            variant="primary"
                            fullWidth
                            onClick={(e) => {
                              e.preventDefault();
                              fireSakugaSuitPackageClick(e.currentTarget, e);
                              handleSelectParts([pkg.optionValue]);
                            }}
                          />
                        </span>
                      </MagneticButton>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <motion.div
            initial={isLowPerf ? false : { opacity: 0.001, y: 24 }}
            animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
            whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
            viewport={isLowPerf ? undefined : VIEWPORT}
            transition={
              isLowPerf ? { duration: 0 } : { duration: 0.75, ease: EASE }
            }
            className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-14"
          >
            <div className="rounded-card-lg overflow-visible p-7 sm:p-8 flex flex-col gap-5 bg-cream text-ink border-[1.5px] border-ink shadow-[4px_4px_0_rgba(255,240,166,0.78)] dark:bg-night-surface dark:text-cream dark:border-cream/55 dark:shadow-[4px_4px_0_rgba(255,240,166,0.78)]">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[11px] uppercase tracking-eyebrow text-fg/70">
                  {copy.extraOptionsEyebrow}
                </span>
                <span className="font-mono text-[11px] uppercase tracking-eyebrow text-fg/70">
                  {copy.extraOptionsTag}
                </span>
              </div>
              <div className="flex flex-col divide-y divide-dashed border-t border-b border-dashed divide-fg/20 border-fg/20">
                {copy.extraOptions.map((opt) => (
                  <div
                    key={opt.label}
                    onPointerEnter={(e) => fireSakugaGiftHover(e.currentTarget, e)}
                    className="py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5 sm:gap-3 rounded-lg px-2 -mx-2 transition-colors hover:bg-taupe/45 dark:hover:bg-night-elevated/70"
                  >
                    <span className="font-sans text-[15px] font-semibold min-w-0 leading-snug text-fg">
                      {opt.label}
                    </span>
                    {opt.href ? (
                      <Link
                        href={opt.href}
                        data-sakuga-spring
                        data-cursor-kind="open"
                        className="inline-flex items-center gap-1.5 font-sans text-sm font-semibold underline underline-offset-4 sm:shrink-0 sm:text-right leading-snug tabular-nums focus-visible:outline-none focus-visible:ring-2 rounded text-espresso hover:text-ink focus-visible:ring-ink dark:text-butter dark:hover:text-cream dark:focus-visible:ring-butter"
                      >
                        <span>{opt.value}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </Link>
                    ) : (
                      <span
                        data-sakuga-spring
                        className="inline-block font-sans font-medium text-sm sm:text-right leading-snug tabular-nums text-fg/75"
                      >
                        {opt.value}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="theme-butter-card rounded-card-lg overflow-visible bg-butter text-ink border-[1.5px] border-ink shadow-[4px_4px_0_rgba(255,180,162,0.88)] p-7 sm:p-8 flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-eyebrow text-ink/70">
                    {copy.freeGiftsEyebrow}
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-eyebrow text-ink/70">
                    {copy.freeGiftsTag}
                  </span>
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {copy.freeGifts.map((gift) => (
                    <li
                      key={gift}
                      onPointerEnter={(e) => fireSakugaGiftHover(e.currentTarget, e)}
                      className="flex items-center gap-2.5 rounded-[14px] bg-cream/75 border border-ink/[0.14] px-3.5 py-2.5 font-sans text-sm font-semibold text-ink transition-colors hover:bg-cream hover:border-ink/40 cursor-default"
                    >
                      <Check className="w-4 h-4 shrink-0 text-ink" />
                      <span>{gift}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl bg-ink text-cream px-4 py-3.5 flex flex-col gap-1">
                <span className="font-mono text-[10px] uppercase tracking-eyebrow text-butter">
                  {copy.bonusTag}
                </span>
                <p className="font-sans font-medium text-sm leading-[1.48] text-cream/90">
                  {copy.bonusText}
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </CurtainChapter>
  );
});

export default OffersPackagesSection;
