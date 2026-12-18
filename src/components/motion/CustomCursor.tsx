"use client";

import React, { useEffect, useRef, useState } from "react";
import { useDeviceTier } from "@/lib/deviceTier";
import { cn } from "@/lib/cn";

export interface CustomCursorProps {
  /** Kept for compatibility; cursor labels are disabled so only the dot renders. */
  labels?: Partial<Record<"inspect" | "drag" | "open", string>>;
}

const HIDE_CURSOR_SELECTOR =
  'input, textarea, select, [contenteditable="true"]';

/**
 * Compact studio cursor dot active strictly on desktop `pointer: fine` devices
 * at `high` or `mid` performance tiers, hiding automatically over form inputs.
 */
export default function CustomCursor() {
  const { enableCustomCursor } = useDeviceTier();
  const cursorRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enableCustomCursor || typeof window === "undefined") {
      setVisible(false);
      return;
    }

    const cursorEl = cursorRef.current;
    if (!cursorEl) return;

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let initialized = false;
    let rafId = 0;
    let activeVisible = false;
    let lastTarget: EventTarget | null = null;

    const applyTransform = (x: number, y: number) => {
      cursorEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };

    const tick = () => {
      rafId = 0;
      const dx = targetX - curX;
      const dy = targetY - curY;
      if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15) {
        curX = targetX;
        curY = targetY;
        applyTransform(curX, curY);
        return;
      }
      curX += dx * 0.28;
      curY += dy * 0.28;
      applyTransform(curX, curY);
      rafId = window.requestAnimationFrame(tick);
    };

    const shouldHideCursor = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(target.closest(HIDE_CURSOR_SELECTOR));
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") {
        lastTarget = null;
        if (activeVisible) {
          activeVisible = false;
          setVisible(false);
        }
        return;
      }

      targetX = e.clientX;
      targetY = e.clientY;

      if (!initialized) {
        initialized = true;
        curX = targetX;
        curY = targetY;
        applyTransform(curX, curY);
      } else if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }

      if (e.target !== lastTarget) {
        lastTarget = e.target;
        const nextVisible = !shouldHideCursor(e.target);
        if (nextVisible !== activeVisible) {
          activeVisible = nextVisible;
          setVisible(nextVisible);
        }
      }
    };

    const hideCursor = () => {
      lastTarget = null;
      activeVisible = false;
      setVisible(false);
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", hideCursor);
    window.addEventListener("blur", hideCursor);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", hideCursor);
      window.removeEventListener("blur", hideCursor);
    };
  }, [enableCustomCursor]);

  if (!enableCustomCursor) return null;

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      className={cn(
        "fixed top-0 left-0 z-[90] pointer-events-none select-none transition-opacity duration-200",
        visible ? "opacity-100" : "opacity-0"
      )}
    >
      <div className="-translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full border bg-espresso/85 border-cream/70 dark:bg-butter/90 dark:border-ink/40 shadow-float" />
    </div>
  );
}
