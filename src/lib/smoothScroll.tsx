"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { useDeviceTier } from "@/lib/deviceTier";
import {
  clearUrlHash,
  scrollToSection as nativeScrollToSection,
} from "@/lib/sectionScroll";

export interface SmoothScrollOptions {
  offset?: number;
  duration?: number;
  immediate?: boolean;
}

export interface SmoothScrollContextValue {
  lenis: Lenis | null;
  isEnabled: boolean;
  scrollTo: (
    target: string | number | HTMLElement,
    options?: SmoothScrollOptions
  ) => void;
  scrollToSection: (sectionId: string, options?: SmoothScrollOptions) => void;
  lockScroll: (token?: string) => void;
  unlockScroll: (token?: string) => void;
  stop: () => void;
  start: () => void;
  refresh: () => void;
}

const DEFAULT_CONTEXT: SmoothScrollContextValue = {
  lenis: null,
  isEnabled: false,
  scrollTo: (target, options) => {
    if (typeof window === "undefined") return;
    if (typeof target === "number") {
      window.scrollTo({
        top: target + (options?.offset ?? 0),
        behavior: options?.immediate ? "auto" : "smooth",
      });
      return;
    }
    const el =
      typeof target === "string"
        ? document.querySelector<HTMLElement>(target)
        : target;
    el?.scrollIntoView({
      behavior: options?.immediate ? "auto" : "smooth",
      block: "start",
    });
  },
  scrollToSection: (sectionId) => nativeScrollToSection(sectionId),
  lockScroll: () => {},
  unlockScroll: () => {},
  stop: () => {},
  start: () => {},
  refresh: () => {},
};

const SmoothScrollContext =
  createContext<SmoothScrollContextValue>(DEFAULT_CONTEXT);

/**
 * Provides Lenis smooth scrolling with reference-counted scroll locking,
 * falling back to native scrolling on touch, low-tier, or reduced-motion devices.
 */
export function SmoothScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { enableSmoothScroll, isReducedMotion } = useDeviceTier();
  const [lenisInstance, setLenisInstance] = useState<Lenis | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const anonymousLockCountRef = useRef(0);
  const tokenLocksRef = useRef<Set<string>>(new Set());

  const isScrollLocked = useCallback(
    () => anonymousLockCountRef.current > 0 || tokenLocksRef.current.size > 0,
    []
  );

  const syncLockState = useCallback(() => {
    const activeLenis = lenisRef.current;
    if (!activeLenis) return;
    if (isScrollLocked()) {
      activeLenis.stop();
    } else {
      activeLenis.start();
    }
  }, [isScrollLocked]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!enableSmoothScroll) {
      if (lenisRef.current) {
        lenisRef.current.destroy();
        lenisRef.current = null;
        setLenisInstance(null);
      }
      document.documentElement.classList.remove(
        "lenis",
        "lenis-smooth",
        "lenis-stopped"
      );
      return;
    }

    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
      anchors: false,
    });

    lenisRef.current = lenis;
    if (isScrollLocked()) {
      lenis.stop();
    }
    setLenisInstance(lenis);

    let cancelled = false;
    let rafId = 0;

    const raf = (time: number) => {
      if (cancelled) return;
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    const onLoad = () => lenis.resize();
    window.addEventListener("load", onLoad);

    document.fonts?.ready
      ?.then(() => {
        if (!cancelled) {
          lenis.resize();
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("load", onLoad);
      lenis.destroy();
      if (lenisRef.current === lenis) {
        lenisRef.current = null;
      }
      setLenisInstance(null);
      document.documentElement.classList.remove(
        "lenis",
        "lenis-smooth",
        "lenis-stopped"
      );
    };
  }, [enableSmoothScroll, isScrollLocked]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (document.documentElement.dataset.catTransitionActive === "true") {
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      lenisRef.current?.resize();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [pathname]);

  const scrollTo = useCallback(
    (target: string | number | HTMLElement, options?: SmoothScrollOptions) => {
      if (typeof window === "undefined") return;
      const offset = options?.offset ?? 0;
      const immediate = Boolean(options?.immediate || isReducedMotion);
      const activeLenis = lenisRef.current;

      if (activeLenis) {
        activeLenis.scrollTo(target, {
          offset,
          duration: immediate ? 0 : options?.duration ?? 1.15,
          immediate,
        });
        return;
      }

      if (typeof target === "number") {
        window.scrollTo({
          top: Math.max(0, target + offset),
          behavior: immediate ? "auto" : "smooth",
        });
        return;
      }

      const el =
        typeof target === "string"
          ? document.getElementById(target.replace(/^#/, "")) ??
            document.querySelector<HTMLElement>(target)
          : target;

      if (!el) return;

      const top = el.getBoundingClientRect().top + window.scrollY + offset;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: immediate ? "auto" : "smooth",
      });
    },
    [isReducedMotion]
  );

  const scrollToSection = useCallback(
    (sectionId: string, options?: SmoothScrollOptions) => {
      if (typeof window === "undefined") return;
      if (sectionId === "top") {
        scrollTo(0, options);
        clearUrlHash();
        return;
      }

      const target = document.getElementById(sectionId);
      if (target) {
        if (lenisRef.current) {
          scrollTo(target, options);
        } else {
          nativeScrollToSection(sectionId, options?.immediate);
        }
      }
      clearUrlHash();
    },
    [scrollTo]
  );

  const lockScroll = useCallback(
    (token?: string) => {
      if (token) {
        tokenLocksRef.current.add(token);
      } else {
        anonymousLockCountRef.current += 1;
      }
      syncLockState();
    },
    [syncLockState]
  );

  const unlockScroll = useCallback(
    (token?: string) => {
      if (token) {
        tokenLocksRef.current.delete(token);
      } else {
        anonymousLockCountRef.current = Math.max(
          0,
          anonymousLockCountRef.current - 1
        );
      }
      syncLockState();
    },
    [syncLockState]
  );

  const stop = useCallback(() => {
    lockScroll();
  }, [lockScroll]);

  const start = useCallback(() => {
    unlockScroll();
  }, [unlockScroll]);

  const refresh = useCallback(() => {
    if (typeof window === "undefined") return;
    lenisRef.current?.resize();
  }, []);

  const value = useMemo<SmoothScrollContextValue>(
    () => ({
      lenis: lenisInstance,
      isEnabled: Boolean(lenisInstance),
      scrollTo,
      scrollToSection,
      lockScroll,
      unlockScroll,
      stop,
      start,
      refresh,
    }),
    [
      lenisInstance,
      scrollTo,
      scrollToSection,
      lockScroll,
      unlockScroll,
      stop,
      start,
      refresh,
    ]
  );

  return (
    <SmoothScrollContext.Provider value={value}>
      {children}
    </SmoothScrollContext.Provider>
  );
}

export function useSmoothScroll(): SmoothScrollContextValue {
  return useContext(SmoothScrollContext);
}
