"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import PolaroidsDefile, { type PolaroidSlide } from "@/components/PolaroidsDefile";
import SunlitAtelierBackdrop from "@/components/home/SunlitAtelierBackdrop";
import Bouton from "@/components/Bouton";
import ScrollWordReveal from "@/components/motion/ScrollWordReveal";
import MagneticButton from "@/components/motion/MagneticButton";
import type { Lang } from "@/components/LanguageProvider";
import type { CommissionStatus } from "@/lib/commissionStatus";
import { useDeviceTier } from "@/lib/deviceTier";
import { EASE, EYEBROW_CLASS } from "@/lib/motionTokens";
import {
  localizeCommissionNote,
  type HomeLocaleCopy,
} from "@/lib/homeCopy";
import { isModifiedClick } from "@/lib/sectionScroll";
import { cn } from "@/lib/cn";

export interface HeroSectionProps {
  copy: HomeLocaleCopy;
  lang: Lang;
  initialCommissionStatus: CommissionStatus;
  heroReady: boolean;
  heroInstant: boolean;
  onNavigateSection: (id: string) => void;
}

interface LocalizedHeroSlide {
  src: string;
  legende: string;
  alt: Record<Lang, string>;
}

const HERO_SLIDES: readonly LocalizedHeroSlide[] = [
  {
    src: "/images/hero-01.webp",
    legende: "(001)",
    alt: {
      en: "Minny Minnie white Kemono cat fursuit in dark robe",
      vi: "Fursuit mèo Kemono trắng Minny Minnie mặc áo choàng tối màu",
    },
  },
  {
    src: "/images/hero-02.webp",
    legende: "(002)",
    alt: {
      en: "Hunter Knight white and red-streak cat fursuit partial",
      vi: "Partial mèo trắng có lọn tóc đỏ Hunter Knight",
    },
  },
  {
    src: "/images/hero-03.webp",
    legende: "(003)",
    alt: {
      en: "Sy Tray grey and orange Kemono partial by yellow lockers",
      vi: "Partial Kemono xám cam Sy Tray chụp cạnh dãy tủ khóa vàng",
    },
  },
  {
    src: "/images/hero-04.webp",
    legende: "(004)",
    alt: {
      en: "Felix Algorithm blue canine partial outdoors in tall grass",
      vi: "Partial cún xanh dương Felix Algorithm chụp ngoài bãi cỏ cao",
    },
  },
  {
    src: "/images/hero-05.webp",
    legende: "(005)",
    alt: {
      en: "Umbréon Retsquôt brown and white horned partial by cafe wall",
      vi: "Partial có sừng nâu trắng Umbréon Retsquôt bên tường quán cà phê",
    },
  },
  {
    src: "/images/hero-06.webp",
    legende: "(006)",
    alt: {
      en: "Orange canine partial with folded grey ear on painted brick wall",
      vi: "Partial cún cam tai cụp xám ngồi trên bức tường gạch sơn màu",
    },
  },
  {
    src: "/images/hero-07.webp",
    legende: "(007)",
    alt: {
      en: "Red and orange fox partial holding birthday cake at dusk",
      vi: "Partial cáo đỏ cam cầm bánh sinh nhật lúc chiều tối",
    },
  },
  {
    src: "/images/hero-08.webp",
    legende: "(008)",
    alt: {
      en: "Minny Minnie white cat under cherry blossom branches",
      vi: "Mèo trắng Minny Minnie đứng dưới tán hoa anh đào",
    },
  },
  {
    src: "/images/hero-09.webp",
    legende: "(009)",
    alt: {
      en: "Hunter Knight seated among floral arrangements in studio light",
      vi: "Hunter Knight ngồi giữa hoa dưới ánh đèn studio",
    },
  },
  {
    src: "/images/hero-10.webp",
    legende: "(010)",
    alt: {
      en: "Sy Tray and Hunter Knight raising padded paws toward camera",
      vi: "Sy Tray và Hunter Knight giơ cặp tay có đệm bông hướng về ống kính",
    },
  },
  {
    src: "/images/hero-11.webp",
    legende: "(011)",
    alt: {
      en: "Felix Algorithm waist-deep in backlit park grass",
      vi: "Felix Algorithm đứng giữa bãi cỏ công viên ngược sáng",
    },
  },
  {
    src: "/images/hero-12.webp",
    legende: "(012)",
    alt: {
      en: "Brown and white horned partial seated on vintage sedan",
      vi: "Partial có sừng nâu trắng ngồi trên nắp xe cổ",
    },
  },
  {
    src: "/images/hero-13.webp",
    legende: "(013)",
    alt: {
      en: "Orange canine partial in grey hoodie reaching brown-padded paw",
      vi: "Partial cún cam mặc hoodie xám đưa bàn tay đệm nâu ra trước",
    },
  },
  {
    src: "/images/hero-14.webp",
    legende: "(014)",
    alt: {
      en: "Shiba Inu head on 3D TPU base holding yellow portable cooling fan",
      vi: "Đầu Shiba Inu khung 3D TPU cầm quạt tản nhiệt màu vàng",
    },
  },
  {
    src: "/images/hero-15.webp",
    legende: "(015)",
    alt: {
      en: "Sy Tray seated on yellow bleachers holding smiley basketball",
      vi: "Sy Tray ngồi trên khán đài vàng ôm quả bóng rổ mặt cười",
    },
  },
  {
    src: "/images/polaroid-02.webp",
    legende: "(016)",
    alt: {
      en: "Golden orange Kemono canine head with folded grey ear and cross earrings",
      vi: "Đầu cún Kemono cam vàng tai cụp xám đeo khuyên chữ thập",
    },
  },
];

function HeroSection({
  copy,
  lang,
  initialCommissionStatus,
  heroReady,
  heroInstant,
  onNavigateSection,
}: HeroSectionProps) {
  const isVi = lang === "vi";
  const { isReducedMotion } = useDeviceTier();
  const [breezeSignal, setBreezeSignal] = React.useState(0);
  const handleCardFlip = React.useCallback(() => {
    setBreezeSignal((n) => n + 1);
  }, []);
  const effectiveReady = heroReady || isReducedMotion;
  const instantReveal = heroInstant || isReducedMotion;

  const localizedSlides: PolaroidSlide[] = useMemo(
    () =>
      HERO_SLIDES.map((slide) => ({
        src: slide.src,
        legende: slide.legende,
        alt: slide.alt[lang],
      })),
    [lang]
  );

  const heroStatusClass = initialCommissionStatus.open
    ? "bg-[var(--sticker-paper-3)] text-[var(--sticker-ink)] hover:bg-[var(--sticker-paper)]"
    : "bg-[var(--sticker-paper-2)] text-[var(--sticker-ink)]";

  const statusNote = localizeCommissionNote(
    initialCommissionStatus.note,
    initialCommissionStatus.open,
    lang,
    initialCommissionStatus.noteVi
  );

  const transitionEase = `cubic-bezier(${EASE.join(", ")})`;

  return (
    <section
      aria-label={copy.heroEyebrow}
      className="relative w-full overflow-x-clip sticker-band-warm border-b-2 border-[var(--sticker-edge)]"
    >
      <span
        aria-hidden="true"
        className="studio-grid-bg absolute inset-x-0 top-0 h-[85%] opacity-45 pointer-events-none"
      />

      <div className="relative z-10 w-full max-w-site mx-auto px-5 md:px-14 pt-[124px] md:pt-[148px] pb-[72px] md:pb-[108px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          <div
            style={{
              opacity: effectiveReady ? 1 : 0,
              transform: effectiveReady ? "none" : "translateY(24px)",
              transition: instantReveal
                ? "none"
                : `opacity 0.9s ${transitionEase} 0.1s, transform 1s ${transitionEase} 0.1s`,
            }}
            className="lg:col-span-6 flex flex-col items-start gap-[24px]"
          >
            <div className="flex flex-col items-start gap-2">
              <Link
                href="/#contact"
                onClick={(e) => {
                  if (!isModifiedClick(e)) {
                    e.preventDefault();
                    onNavigateSection("contact");
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full sticker-pill px-3.5 py-1.5 transition-colors focus-ring",
                  heroStatusClass
                )}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  {initialCommissionStatus.open && (
                    <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-green-600 opacity-75" />
                  )}
                  <span
                    className={cn(
                      "relative inline-flex rounded-full h-2 w-2",
                      initialCommissionStatus.open ? "bg-green-600" : "bg-slate-500"
                    )}
                  />
                </span>
                <span className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-ink)]">
                  {initialCommissionStatus.open
                    ? copy.heroStatusOpen
                    : copy.heroStatusClosed}
                </span>
              </Link>
              {statusNote && (
                <p className="font-sans font-medium text-xs sm:text-[13px] text-[var(--sticker-ink-2)] max-w-[460px]">
                  {statusNote}
                </p>
              )}
            </div>

            <p className={EYEBROW_CLASS}>{copy.heroEyebrow}</p>

            <ScrollWordReveal
              as="h1"
              text={copy.heroTitle}
              immediate={effectiveReady}
              delay={instantReveal ? 0 : 0.14}
              stagger={0.045}
              className={cn(
                "font-display font-normal text-fg text-studio-hero",
                isVi
                  ? "text-[clamp(32px,8.2vw,48px)] sm:text-[56px] md:text-[68px] lg:text-[clamp(46px,4.8vw,72px)] leading-[1.24] tracking-normal"
                  : "text-[clamp(36px,9.4vw,52px)] sm:text-[64px] md:text-[76px] lg:text-[clamp(52px,5.5vw,84px)] leading-[1.08] tracking-[-0.01em]"
              )}
            />

            <p className="font-sans font-medium text-[18px] md:text-[21px] desktop:text-[24px] leading-[1.42] tracking-[-0.01em] max-w-[540px] text-ink/75 dark:text-cream/75">
              {copy.heroDesc}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <MagneticButton strength={0.2} innerStrength={0.08} cursorLabel={copy.heroContactCta}>
                <Bouton
                  title={copy.heroContactCta}
                  href="/#contact"
                  variant="primary"
                  onClick={(e) => {
                    if (!isModifiedClick(e)) {
                      e.preventDefault();
                      onNavigateSection("contact");
                    }
                  }}
                />
              </MagneticButton>
              <MagneticButton strength={0.16} innerStrength={0.06} cursorLabel={copy.heroProjectsCta}>
                <Bouton
                  title={copy.heroProjectsCta}
                  href="/#projets"
                  variant="secondary"
                  showArrow={false}
                  onClick={(e) => {
                    if (!isModifiedClick(e)) {
                      e.preventDefault();
                      onNavigateSection("projets");
                    }
                  }}
                />
              </MagneticButton>
            </div>
          </div>

          <div className="lg:col-span-6 relative w-full h-[400px] sm:h-[470px] lg:h-[560px]">
            <div
              aria-hidden="true"
              className="absolute -inset-4 sm:-inset-8 z-0 rounded-sheet overflow-hidden pointer-events-none"
            >
              <SunlitAtelierBackdrop
                className="w-full h-full"
                interactive
                breezeSignal={breezeSignal}
              />
            </div>

            <Link
              href="/accessories"
              data-cursor-kind="open"
              className="hidden sm:inline-flex items-center gap-2.5 absolute top-2 right-2 z-20 rounded-full sticker-pill sticker-surface-card pl-1.5 pr-3 py-1 transition-transform duration-300 hover:-translate-y-0.5 focus-ring"
            >
              <img
                src="/images/hero-14.webp"
                alt={isVi ? "Quạt tản nhiệt in 3D FluffNii" : "FluffNii 3D-printed cooling fan"}
                width={840}
                height={840}
                className="w-7 h-7 rounded-full object-cover object-[50%_35%] border border-[var(--sticker-edge)]"
              />
              <span className="font-mono text-[10px] uppercase tracking-eyebrow text-[var(--sticker-ink)]">
                {isVi ? "Phụ kiện in 3D" : "3D Gear"}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--sticker-ink-2)]" aria-hidden="true" />
            </Link>

            <div
              data-cursor-kind="drag"
              className="relative z-10 w-full h-full"
            >
              <PolaroidsDefile
                slides={localizedSlides}
                mode="pile"
                delay={heroInstant ? 0.2 : 1.5}
                speed={1}
                onCardFlip={handleCardFlip}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const MemoHeroSection = React.memo(HeroSection);
MemoHeroSection.displayName = "HeroSection";

export default MemoHeroSection;
