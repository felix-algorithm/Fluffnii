"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useDeviceTier } from "@/lib/deviceTier";
import CatRouteTransition from "@/components/motion/CatRouteTransition";

export interface PageTransitionShellProps {
  children: React.ReactNode;
  showProgressBar?: boolean;
}

/**
 * Provides a top scroll-progress hairline and the Minni "Chạy vào ngủ"
 * running-cat transition across Next.js route changes without wrapping
 * children in a CSS transform (preserving `position: sticky` inside child chapters).
 */
export default function PageTransitionShell({
  children,
  showProgressBar = true,
}: PageTransitionShellProps) {
  const pathname = usePathname();
  const { isReducedMotion } = useDeviceTier();

  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showProgressBar || typeof window === "undefined") return;
    const bar = progressBarRef.current;
    if (!bar) return;

    if (isReducedMotion) {
      bar.style.transform = "scaleX(0)";
      return;
    }

    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      bar.style.transform = `scaleX(${ratio})`;
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [showProgressBar, isReducedMotion, pathname]);

  return (
    <>
      {showProgressBar && !isReducedMotion && (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[2px] z-[70] pointer-events-none bg-transparent"
        >
          <div
            ref={progressBarRef}
            className="w-full h-full origin-left bg-espresso dark:bg-butter"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      )}

      <CatRouteTransition pathname={pathname} />

      {children}
    </>
  );
}
