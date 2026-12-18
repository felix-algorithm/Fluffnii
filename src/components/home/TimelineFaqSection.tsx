"use client";

import React from "react";
import { motion } from "framer-motion";
import Bouton from "@/components/Bouton";
import Deroule from "@/components/Deroule";
import FAQAccordion from "@/components/FAQAccordion";
import MiseAuPoint from "@/components/MiseAuPoint";
import MagneticButton from "@/components/motion/MagneticButton";
import ScrollWordReveal from "@/components/motion/ScrollWordReveal";
import { useDeviceTier } from "@/lib/deviceTier";
import {
  EASE,
  EYEBROW_CLASS,
  VIEWPORT,
  getChapterDisplayNum,
} from "@/lib/motionTokens";
import { isModifiedClick } from "@/lib/sectionScroll";
import type { HomeLocaleCopy } from "@/lib/homeCopy";
import { FAQ_ITEMS, TIMELINE_STEPS } from "@/lib/studioExtraCopy";
import type { Lang } from "@/components/LanguageProvider";
import { cn } from "@/lib/cn";

const BODY_COPY_CLASS =
  "font-sans font-medium text-base md:text-[17px] leading-[1.58]";

export interface TimelineFaqSectionProps {
  copy: HomeLocaleCopy;
  lang: Lang;
  onNavigateSection: (id: string) => void;
}

function TimelineFaqSection({
  copy,
  lang,
  onNavigateSection,
}: TimelineFaqSectionProps) {
  const isVi = lang === "vi";
  const { isReducedMotion } = useDeviceTier();

  return (
    <>
      <section
        id="deroule"
        className="scroll-mt-24 w-full sticker-band-paper"
      >
        <div className="w-full max-w-site mx-auto px-5 md:px-14 py-24 md:py-[140px]">
        <motion.div
          initial={isReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: isReducedMotion ? 0.01 : 0.85, ease: EASE }}
          className="w-full flex items-center justify-between mb-12 md:mb-16"
        >
          <span className={EYEBROW_CLASS}>{copy.timelineEyebrow}</span>
          <span className={EYEBROW_CLASS}>{getChapterDisplayNum("deroule")}</span>
        </motion.div>

        <div className="flex flex-col lg:flex-row items-start gap-12 lg:gap-24">
          <div className="w-full lg:w-[520px] lg:shrink-0 lg:sticky lg:top-[140px] flex flex-col items-start gap-7">
            <ScrollWordReveal
              text={copy.timelineTitle}
              as="h2"
              className={cn(
                "font-display font-normal text-fg",
                isVi
                  ? "text-[30px] sm:text-[42px] md:text-[48px] leading-[1.24] tracking-normal py-[0.06em]"
                  : "text-[36px] sm:text-[48px] md:text-[56px] leading-[1.1] tracking-[-0.01em]"
              )}
            />
            <motion.p
              initial={isReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{
                duration: isReducedMotion ? 0.01 : 0.85,
                delay: isReducedMotion ? 0 : 0.15,
                ease: EASE,
              }}
              className={cn(BODY_COPY_CLASS, "text-ink/70 dark:text-cream/75")}
            >
              {copy.timelineDesc}
            </motion.p>
            <div className="flex flex-wrap items-center gap-3">
              <MagneticButton as="span" strength={0.18}>
                <Bouton
                  title={copy.heroContactCta}
                  href="/#contact"
                  variant="primary"
                  onClick={(e) => {
                    if (isModifiedClick(e)) return;
                    e.preventDefault();
                    onNavigateSection("contact");
                  }}
                />
              </MagneticButton>
              <MagneticButton as="span" strength={0.15}>
                <Bouton
                  title={copy.timelineTermsCta}
                  href="/terms"
                  variant="secondary"
                  showArrow={false}
                />
              </MagneticButton>
            </div>
          </div>

          <div className="flex-1 min-w-0 w-full">
            <Deroule etapes={TIMELINE_STEPS[lang]} />
          </div>
        </div>
        </div>
      </section>

      <section
        id="faq"
        className="scroll-mt-24 w-full sticker-band-paper sticker-dashed-t"
      >
        <div className="w-full max-w-site mx-auto px-5 md:px-14 py-24 md:py-[140px]">
        <motion.div
          initial={isReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: isReducedMotion ? 0.01 : 0.85, ease: EASE }}
          className="w-full flex items-center justify-between mb-12 md:mb-16"
        >
          <span className={EYEBROW_CLASS}>{copy.faqEyebrow}</span>
          <span className={EYEBROW_CLASS}>{getChapterDisplayNum("faq")}</span>
        </motion.div>

        <div className="flex flex-col lg:flex-row items-start gap-12 lg:gap-16">
          <div className="w-full lg:w-[480px] lg:shrink-0 lg:sticky lg:top-[120px] flex flex-col items-start gap-7">
            <ScrollWordReveal
              text={copy.faqTitle}
              as="h2"
              className={cn(
                "font-display font-normal text-fg",
                isVi
                  ? "text-[30px] sm:text-[42px] md:text-[48px] leading-[1.24] tracking-normal py-[0.06em]"
                  : "text-[36px] sm:text-[48px] md:text-[56px] leading-[1.1] tracking-[-0.01em]"
              )}
            />
            <p className={cn(BODY_COPY_CLASS, "text-ink/70 dark:text-cream/75")}>
              {copy.faqDesc}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <MagneticButton as="span" strength={0.18}>
                <Bouton
                  title={copy.faqAskCta}
                  href="/#contact"
                  variant="secondary"
                  onClick={(e) => {
                    if (isModifiedClick(e)) return;
                    e.preventDefault();
                    onNavigateSection("contact");
                  }}
                />
              </MagneticButton>
              <MagneticButton as="span" strength={0.15}>
                <Bouton
                  title={copy.faqTermsCta}
                  href="/terms"
                  variant="primary"
                  showArrow={false}
                />
              </MagneticButton>
            </div>
          </div>

          <div className="flex-1 min-w-0 w-full">
            <FAQAccordion items={FAQ_ITEMS[lang]} />
          </div>
        </div>
        </div>
      </section>

      <section id="bonus" className="scroll-mt-24">
        <MiseAuPoint />
      </section>
    </>
  );
}

const MemoTimelineFaqSection = React.memo(TimelineFaqSection);
MemoTimelineFaqSection.displayName = "TimelineFaqSection";

export default MemoTimelineFaqSection;
