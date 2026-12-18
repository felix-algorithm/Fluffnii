"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import "./lucian-219.css";

export type ThemeMode = "light" | "dark";

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: (originEl?: HTMLElement | null) => void;
  setTheme: (next: ThemeMode) => void;
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  isDark: false,
  toggleTheme: () => {},
  setTheme: () => {},
});

const THEME_STORAGE_KEY = "fluffnii-theme";

function readStoredTheme(): ThemeMode | null {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" || saved === "light" ? saved : null;
  } catch {
    return null;
  }
}

function persistTheme(next: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage write failures in restricted environments.
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const themeRef = useRef<ThemeMode>("light");
  const hydratedRef = useRef(false);
  const mountedRef = useRef(true);
  const rafIdsRef = useRef<number[]>([]);
  const timeoutIdsRef = useRef<number[]>([]);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const activeTransitionRef = useRef<ViewTransitionLike | null>(null);

  const clearPendingEffects = useCallback(() => {
    if (typeof window !== "undefined") {
      for (const id of rafIdsRef.current) {
        window.cancelAnimationFrame(id);
      }
      for (const id of timeoutIdsRef.current) {
        window.clearTimeout(id);
      }
    }
    rafIdsRef.current = [];
    timeoutIdsRef.current = [];

    if (overlayRef.current) {
      overlayRef.current.remove();
      overlayRef.current = null;
    }

    if (activeTransitionRef.current?.skipTransition) {
      try {
        activeTransitionRef.current.skipTransition();
      } catch {
        // Ignore already-settled transitions.
      }
      activeTransitionRef.current = null;
    }

    if (typeof document !== "undefined") {
      document.documentElement.classList.remove("u219-vt");
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const stored = readStoredTheme();
    const initial: ThemeMode =
      stored ??
      (window.matchMedia?.("(prefers-color-scheme: dark)")?.matches
        ? "dark"
        : "light");

    hydratedRef.current = true;
    themeRef.current = initial;
    document.documentElement.dataset.theme = initial;
    setThemeState(initial);

    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;

    const onSystemChange = (e: MediaQueryListEvent) => {
      // Only follow OS theme shifts when the user has not chosen a theme explicitly.
      if (readStoredTheme() !== null) return;
      const next: ThemeMode = e.matches ? "dark" : "light";
      themeRef.current = next;
      document.documentElement.dataset.theme = next;
      setThemeState(next);
    };

    mq.addEventListener?.("change", onSystemChange);
    return () => {
      mq.removeEventListener?.("change", onSystemChange);
    };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    themeRef.current = theme;
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearPendingEffects();
    };
  }, [clearPendingEffects]);

  const setTheme = useCallback(
    (next: ThemeMode) => {
      clearPendingEffects();
      persistTheme(next);
      themeRef.current = next;
      if (typeof document !== "undefined") {
        document.documentElement.dataset.theme = next;
      }
      setThemeState(next);
    },
    [clearPendingEffects]
  );

  const toggleTheme = useCallback(
    (originEl?: HTMLElement | null) => {
      if (typeof window === "undefined" || typeof document === "undefined") {
        return;
      }

      const root = document.documentElement;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let cx = vw - 48;
      let cy = 48;

      if (originEl) {
        const rect = originEl.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          cx = rect.left + rect.width / 2;
          cy = rect.top + rect.height / 2;
        }
      }

      const cr = Math.ceil(
        Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy))
      );

      root.style.setProperty("--cx", `${cx}px`);
      root.style.setProperty("--cy", `${cy}px`);
      root.style.setProperty("--cr", `${cr}px`);

      const nextTheme: ThemeMode = themeRef.current === "dark" ? "light" : "dark";
      persistTheme(nextTheme);

      const reducedMotion =
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ??
        false;

      if (reducedMotion) {
        clearPendingEffects();
        themeRef.current = nextTheme;
        root.dataset.theme = nextTheme;
        setThemeState(nextTheme);
        return;
      }

      const docWithVt = document as DocumentWithViewTransition;
      if (typeof docWithVt.startViewTransition === "function") {
        clearPendingEffects();
        root.classList.add("u219-vt");
        try {
          const transition = docWithVt.startViewTransition(() => {
            flushSync(() => {
              themeRef.current = nextTheme;
              root.dataset.theme = nextTheme;
              setThemeState(nextTheme);
            });
          });
          activeTransitionRef.current = transition;

          transition.ready
            .then(() => {
              if (!mountedRef.current) return;
              root.animate(
                {
                  clipPath: [
                    `circle(0px at ${cx}px ${cy}px)`,
                    `circle(${cr}px at ${cx}px ${cy}px)`,
                  ],
                },
                {
                  duration: 700,
                  easing: "cubic-bezier(0.65, 0, 0.35, 1)",
                  pseudoElement: "::view-transition-new(root)",
                  fill: "both",
                }
              );
            })
            .catch(() => {});

          transition.finished.finally(() => {
            if (activeTransitionRef.current === transition) {
              activeTransitionRef.current = null;
              root.classList.remove("u219-vt");
            }
          });
          return;
        } catch {
          root.classList.remove("u219-vt");
        }
      }

      clearPendingEffects();
      const overlay = document.createElement("div");
      overlay.className = "ux u219-dk";
      overlay.dataset.theme = nextTheme;
      overlay.style.setProperty(
        "--ux-page",
        nextTheme === "dark"
          ? "oklch(16.5% 0.012 84)"
          : "oklch(96.5% 0.014 88)"
      );
      overlay.setAttribute("aria-hidden", "true");
      document.body.appendChild(overlay);
      overlayRef.current = overlay;

      void overlay.offsetWidth;

      const startRaf = window.requestAnimationFrame(() => {
        if (!mountedRef.current || overlayRef.current !== overlay) return;
        overlay.classList.add("is-on");

        const finishTimer = window.setTimeout(() => {
          const swapRaf = window.requestAnimationFrame(() => {
            if (!mountedRef.current || overlayRef.current !== overlay) return;
            themeRef.current = nextTheme;
            root.dataset.theme = nextTheme;
            setThemeState(nextTheme);
            overlay.classList.add("is-done");

            const removeTimer = window.setTimeout(() => {
              if (overlayRef.current === overlay) {
                overlay.remove();
                overlayRef.current = null;
              }
            }, 220);
            timeoutIdsRef.current.push(removeTimer);
          });
          rafIdsRef.current.push(swapRaf);
        }, 700);
        timeoutIdsRef.current.push(finishTimer);
      });
      rafIdsRef.current.push(startRaf);
    },
    [clearPendingEffects]
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === "dark",
        toggleTheme,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
