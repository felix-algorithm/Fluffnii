/* Lucian UX/UI Prompt #021 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#021 */
"use client";

import React, { useEffect, useRef, useState } from "react";
import { useLang } from "./LanguageProvider";
import { useTheme } from "./ThemeProvider";
import "./lucian-021.css";

export { ThemeProvider, useTheme, type ThemeMode } from "./ThemeProvider";

export default function CircularRevealToggle({
  className = "",
}: {
  className?: string;
}) {
  const { theme, isDark, toggleTheme } = useTheme();
  const { lang } = useLang();
  const knobRef = useRef<HTMLSpanElement | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Wait one paint frame so initial theme hydration snaps before slide transitions activate.
    const rafId = window.requestAnimationFrame(() => {
      setMounted(true);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const ariaLabel = lang === "vi" ? "Chế độ tối" : "Dark mode";

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    toggleTheme(knobRef.current ?? e.currentTarget);
  };

  const rootClassName = [
    "ux",
    "u021",
    isDark ? "is-night" : "",
    !mounted ? "u021-boot" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={rootClassName}>
      <button
        type="button"
        className="u021-sw"
        role="switch"
        aria-checked={theme === "dark"}
        aria-label={ariaLabel}
        title={ariaLabel}
        onClick={handleClick}
      >
        <span className="u021-halo" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="u021-stars" aria-hidden="true">
          <i style={{ left: "30px", top: "20px" }} />
          <i
            style={{
              left: "58px",
              top: "56px",
              animationDelay: "-0.6s",
              width: "3px",
              height: "3px",
            }}
          />
          <i style={{ left: "86px", top: "26px", animationDelay: "-1.2s" }} />
          <i
            style={{
              left: "44px",
              top: "72px",
              animationDelay: "-1.8s",
              width: "3px",
              height: "3px",
            }}
          />
          <i
            style={{
              left: "110px",
              top: "60px",
              animationDelay: "-0.9s",
              width: "2px",
              height: "2px",
            }}
          />
          <i
            style={{
              left: "20px",
              top: "46px",
              animationDelay: "-1.5s",
              width: "2px",
              height: "2px",
            }}
          />
        </span>
        <span className="u021-clouds" aria-hidden="true">
          <i />
          <i />
        </span>
        <span ref={knobRef} className="u021-knob" aria-hidden="true">
          <span className="u021-moon">
            <i />
            <i />
            <i />
          </span>
        </span>
      </button>
    </span>
  );
}
