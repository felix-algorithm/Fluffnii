"use client";

import React, { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { useLang } from "@/components/LanguageProvider";
import { useDeviceTier } from "@/lib/deviceTier";
import type { HomeLocaleCopy } from "@/lib/homeCopy";
import {
  EASE,
  EYEBROW_CLASS,
  VIEWPORT,
  getChapterDisplayNum,
} from "@/lib/motionTokens";
import { cn } from "@/lib/cn";

export interface MethodSectionProps {
  copy: HomeLocaleCopy;
}

const METHOD_IMAGE_FOCAL: Record<string, string> = {
  "/images/method-01.webp": "50% 35%",
  "/images/method-02.webp": "52% 36%",
  "/images/method-03.webp": "46% 40%",
};

function WordReveal({
  text,
  className = "",
  staggerDelay = 0.05,
  yOffset = 40,
  threshold = 0.3,
  reducedMotion = false,
}: {
  text: string | string[];
  className?: string;
  staggerDelay?: number;
  yOffset?: number;
  threshold?: number;
  reducedMotion?: boolean;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const inView = useInView(ref, { once: true, amount: threshold });
  const lines = Array.isArray(text) ? text : [text];

  let wordIdx = 0;

  return (
    <h2 ref={ref} className={className}>
      {lines.map((line, li) => {
        const words = line.split(" ").filter(Boolean);
        return (
          <React.Fragment key={li}>
            {li > 0 && <br />}
            {words.map((word, wi) => {
              const delay = reducedMotion ? 0 : wordIdx * staggerDelay;
              wordIdx += 1;
              return (
                <React.Fragment key={`${li}-${wi}`}>
                  <motion.span
                    style={{ display: "inline-block" }}
                    initial={
                      reducedMotion ? false : { opacity: 0.001, y: yOffset }
                    }
                    animate={
                      reducedMotion || inView
                        ? { opacity: 1, y: 0 }
                        : { opacity: 0.001, y: yOffset }
                    }
                    transition={{
                      duration: reducedMotion ? 0 : 0.9,
                      delay,
                      ease: EASE,
                    }}
                  >
                    {word}
                  </motion.span>
                  {wi < words.length - 1 ? " " : null}
                </React.Fragment>
              );
            })}
          </React.Fragment>
        );
      })}
    </h2>
  );
}

function MethodSection({ copy }: MethodSectionProps) {
  const { lang } = useLang();
  const { isReducedMotion } = useDeviceTier();
  const isVi = lang === "vi";

  return (
    <section
      id="methode"
      className="scroll-mt-24 w-full sticker-band-paper sticker-dashed-t"
    >
      <div className="max-w-site mx-auto px-5 md:px-14 py-24 md:py-[140px]">
      <motion.div
        initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={VIEWPORT}
        transition={{ duration: isReducedMotion ? 0 : 0.9, delay: 0, ease: EASE }}
        className="flex items-center justify-between mb-8"
      >
        <span className={EYEBROW_CLASS}>{copy.methodEyebrow}</span>
        <span className={EYEBROW_CLASS}>{getChapterDisplayNum("methode")}</span>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-16">
        <WordReveal
          text={copy.methodTitle}
          reducedMotion={isReducedMotion}
          className={cn(
            "lg:col-span-7 font-display font-normal text-fg",
            isVi
              ? "text-[30px] sm:text-[42px] md:text-[54px] leading-[1.24] tracking-normal py-[0.06em]"
              : "text-[36px] sm:text-[50px] md:text-[62px] leading-[1.1] tracking-[-0.01em]"
          )}
        />
        <motion.p
          initial={isReducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: isReducedMotion ? 0 : 0.9, delay: 0, ease: EASE }}
          className="lg:col-span-5 font-sans font-medium text-[17px] md:text-[18px] leading-[1.6] text-ink/70 dark:text-cream/75"
        >
          {copy.methodDesc}
        </motion.p>
      </div>

      <div className="flex flex-col gap-10">
        {copy.methodSteps.map((step) => {
          const stepWithTone = step as typeof step & { tone?: string };
          const normalizedBg = step.bg.trim().toLowerCase();
          const isButterStep =
            stepWithTone.tone === "butter" ||
            normalizedBg === "#fff0a6" ||
            normalizedBg === "var(--sticker-butter)";
          const cardClasses = isButterStep
            ? "sticker-band-warm"
            : step.dark || stepWithTone.tone === "dark"
            ? "sticker-surface-coral"
            : "sticker-surface-sky";
          const metaTextClass = "text-[var(--sticker-muted)]";
          const descTextClass = "text-[var(--sticker-ink-2)]";
          const pillClasses = "sticker-pill bg-[var(--sticker-paper-3)] text-[var(--sticker-ink)]";

          const objectPosition = METHOD_IMAGE_FOCAL[step.img] ?? "50% 40%";

          return (
            <div
              key={step.counter}
              style={{ top: `${step.top}px` }}
              className={cn(
                "lg:sticky rounded-sheet sticker-diecut p-7 sm:p-10 md:p-14",
                cardClasses
              )}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                <div className="lg:col-span-7 flex flex-col justify-between gap-8">
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        "font-mono text-xs uppercase tracking-eyebrow",
                        metaTextClass
                      )}
                    >
                      {step.tag}
                    </span>
                    <span
                      className={cn(
                        "font-mono text-xs uppercase tracking-eyebrow",
                        metaTextClass
                      )}
                    >
                      {step.counter}
                    </span>
                  </div>

                  <div className="flex flex-col gap-4">
                    <h3
                      className={cn(
                        "font-display font-normal",
                        isVi
                          ? "text-[24px] sm:text-[32px] md:text-[38px] leading-[1.24] tracking-normal py-[0.04em]"
                          : "text-[28px] sm:text-[38px] md:text-[44px] leading-[1.12] tracking-[-0.01em]"
                      )}
                    >
                      {step.title}
                    </h3>
                    <p
                      className={cn(
                        "font-sans font-medium text-[17px] md:text-[19px] leading-[1.58] max-w-[540px]",
                        descTextClass
                      )}
                    >
                      {step.desc}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-2">
                    {step.pills.map((pill) => (
                      <span
                        key={pill}
                        className={cn(
                          "px-4 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider border",
                          pillClasses
                        )}
                      >
                        {pill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="w-full aspect-[4/3] rounded-3xl overflow-hidden sticker-photo-frame">
                    <img
                      src={step.img}
                      alt={step.title}
                      loading="lazy"
                      decoding="async"
                      width={960}
                      height={720}
                      style={{ objectPosition }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      </div>
    </section>
  );
}

export default React.memo(MethodSection);
