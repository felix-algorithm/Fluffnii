"use client";

import React, { useMemo } from "react";
import { motion } from "framer-motion";
import { useDeviceTier } from "@/lib/deviceTier";
import { EASE, VIEWPORT } from "@/lib/motionTokens";
import { cn } from "@/lib/cn";

export interface ScrollWordRevealProps {
  text: string | string[];
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "div" | "span";
  className?: string;
  stagger?: number;
  duration?: number;
  delay?: number;
  yPercent?: number;
  triggerStart?: string;
  /** Play right away on mount instead of waiting for viewport entry (e.g., above-the-fold Hero) */
  immediate?: boolean;
  ariaLabel?: string;
}

/**
 * Masked word-by-word reveal with vertical diacritic bleed padding (`studio-word-mask`)
 * so uppercase Vietnamese accents never clip. Renders immediately under reduced motion.
 */
export default function ScrollWordReveal({
  text,
  as = "h2",
  className,
  stagger = 0.04,
  duration = 0.82,
  delay = 0,
  yPercent = 108,
  immediate = false,
  ariaLabel,
}: ScrollWordRevealProps) {
  const { isReducedMotion, tier } = useDeviceTier();

  const lines = useMemo(
    () => (Array.isArray(text) ? text : [text]),
    [text]
  );
  const fullAccessibleText = useMemo(
    () => ariaLabel ?? lines.join(" "),
    [ariaLabel, lines]
  );

  const effectiveDuration = tier === "low" ? Math.min(duration, 0.45) : duration;
  const effectiveStagger = tier === "low" ? Math.min(stagger, 0.02) : stagger;

  const Tag = as;
  let runningWordIndex = 0;

  return (
    <Tag aria-label={fullAccessibleText} className={cn(className)}>
      {lines.map((line, lineIdx) => {
        const words = line.split(/\s+/).filter(Boolean);
        return (
          <React.Fragment key={`${lineIdx}-${line}`}>
            {lineIdx > 0 && <br />}
            {words.map((word, wordIdx) => {
              const globalWordIdx = runningWordIndex;
              runningWordIndex += 1;

              return (
                <React.Fragment key={`${lineIdx}-${wordIdx}-${word}`}>
                  <span aria-hidden="true" className="studio-word-mask">
                    {isReducedMotion ? (
                      <span className="studio-word-inner">{word}</span>
                    ) : (
                      <motion.span
                        className="studio-word-inner"
                        initial={{ y: `${yPercent}%`, opacity: 0.01 }}
                        animate={immediate ? { y: "0%", opacity: 1 } : undefined}
                        whileInView={immediate ? undefined : { y: "0%", opacity: 1 }}
                        viewport={immediate ? undefined : VIEWPORT}
                        transition={{
                          duration: effectiveDuration,
                          delay: delay + globalWordIdx * effectiveStagger,
                          ease: EASE,
                        }}
                      >
                        {word}
                      </motion.span>
                    )}
                  </span>
                  {wordIdx < words.length - 1 ? " " : null}
                </React.Fragment>
              );
            })}
          </React.Fragment>
        );
      })}
    </Tag>
  );
}
