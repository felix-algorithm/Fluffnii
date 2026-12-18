"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "./ThemeProvider";
import { ROUTE_TITLES } from "@/lib/siteConfig";

export type Lang = "en" | "vi";
export type SwapPhase = "idle" | "is-go" | "is-in";

interface LanguageContextValue {
  lang: Lang;
  swapPhase: SwapPhase;
  setLang: (next: Lang) => void;
}

const LANG_STORAGE_KEY = "fluffnii-lang";

function readStoredLang(): Lang | null {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === "vi" || saved === "en" ? saved : null;
  } catch {
    return null;
  }
}

function persistLang(next: Lang): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, next);
  } catch {
    // Ignore storage write failures in restricted environments.
  }
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  swapPhase: "idle",
  setLang: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const [swapPhase, setSwapPhase] = useState<SwapPhase>("idle");
  const langRef = useRef<Lang>("en");
  const targetLangRef = useRef<Lang>("en");
  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);
  const pathname = usePathname();

  const clearTimers = useCallback(() => {
    if (typeof window !== "undefined") {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (typeof window !== "undefined") {
      const stored = readStoredLang();
      const initial: Lang =
        stored ??
        (document.documentElement.dataset.lang === "vi" ? "vi" : "en");
      if (initial !== langRef.current) {
        langRef.current = initial;
        targetLangRef.current = initial;
        setLangState(initial);
      }
    }
    return () => {
      mountedRef.current = false;
      clearTimers();
      if (typeof document !== "undefined") {
        delete document.documentElement.dataset.langSwap;
      }
    };
  }, [clearTimers]);

  useEffect(() => {
    langRef.current = lang;
    const html = document.documentElement;
    html.lang = lang;
    html.dataset.lang = lang;
    const normalizedPath =
      !pathname || pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
    const nextTitle = ROUTE_TITLES[normalizedPath]?.[lang];
    if (nextTitle) {
      document.title = nextTitle;
    }
  }, [lang, pathname]);

  const setLang = useCallback(
    (next: Lang) => {
      if (next === targetLangRef.current) {
        return;
      }

      clearTimers();
      targetLangRef.current = next;
      persistLang(next);

      if (typeof window === "undefined" || typeof document === "undefined") {
        langRef.current = next;
        setLangState(next);
        setSwapPhase("idle");
        return;
      }

      const reducedMotion =
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ??
        false;

      if (reducedMotion) {
        langRef.current = next;
        setLangState(next);
        setSwapPhase("idle");
        delete document.documentElement.dataset.langSwap;
        return;
      }

      if (next === langRef.current) {
        setSwapPhase("is-in");
        document.documentElement.dataset.langSwap = "in";
        const finishId = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setSwapPhase("idle");
          delete document.documentElement.dataset.langSwap;
        }, 520);
        timersRef.current = [finishId];
        return;
      }

      setSwapPhase("is-go");
      document.documentElement.dataset.langSwap = "go";

      const swapId = window.setTimeout(() => {
        if (!mountedRef.current) return;
        langRef.current = next;
        setLangState(next);
        setSwapPhase("is-in");
        document.documentElement.dataset.langSwap = "in";

        const finishId = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setSwapPhase("idle");
          delete document.documentElement.dataset.langSwap;
        }, 520);
        timersRef.current = [finishId];
      }, 280);

      timersRef.current = [swapId];
    },
    [clearTimers]
  );

  return (
    <LanguageContext.Provider value={{ lang, swapPhase, setLang }}>
      <ThemeProvider>
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </ThemeProvider>
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
