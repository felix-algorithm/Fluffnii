"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import gsap from "gsap";
import { useSmoothScroll } from "@/lib/smoothScroll";
import { cn } from "@/lib/cn";

declare global {
  interface Window {
    __gioiaClic?: boolean;
  }
}

const INTRO_SEEN_KEY = "fluffnii-intro-seen";
const LOGO_SRC = "/images/logo-minni-blue.png";

export interface AtelierPreloaderProps {
  /** Kept for API compatibility */
  durationMs?: number;
  label?: string;
  telemetry?: string;
  subtitle?: string;
  onComplete?: () => void;
}

/**
 * Animated 敏妮 cat-and-bear negative-space logo intro ("Mèo nhảy ngủ").
 * Clean mark only (no caption, progress bar, or skip chrome), runs once per session
 * via `fluffnii-intro-seen`, and dispatches `gioia:clic` when revealing the page.
 */
export default function AtelierPreloader({
  onComplete,
}: AtelierPreloaderProps) {
  const uid = useId().replace(/:/g, "");
  const clipNoseId = `${uid}-clip-nose`;
  const clipMiniBearId = `${uid}-clip-minibear`;
  const clipChar1Id = `${uid}-clip-char1`;
  const clipChar2Id = `${uid}-clip-char2`;
  const clipSparkleId = `${uid}-clip-sparkle`;
  const isolateCatId = `${uid}-isolate-cat`;

  const { stop, start } = useSmoothScroll();
  const [visible, setVisible] = useState(true);
  const [locked, setLocked] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const logoWrapRef = useRef<HTMLDivElement>(null);
  const layerCatRef = useRef<SVGGElement>(null);
  const layerNoseRef = useRef<SVGGElement>(null);
  const layerChar1Ref = useRef<SVGGElement>(null);
  const layerChar2Ref = useRef<SVGGElement>(null);
  const layerMiniBearRef = useRef<SVGGElement>(null);
  const layerSparkleRef = useRef<SVGGElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (typeof window === "undefined") return;

    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

    let alreadySeen = false;
    try {
      alreadySeen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === "1";
    } catch {
      alreadySeen = false;
    }

    const hasHash = Boolean(window.location.hash);

    if (alreadySeen || hasHash || prefersReduced) {
      setVisible(false);
      window.__gioiaClic = true;
      window.dispatchEvent(new CustomEvent("gioia:clic"));
      onCompleteRef.current?.();
      return;
    }

    try {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      // Ignore storage failures in restricted contexts
    }

    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    window.__gioiaClic = false;
    stop();

    let cancelled = false;
    let finished = false;
    let started = false;
    let tl: gsap.core.Timeline | null = null;
    let waitTimer = 0;

    const finalize = () => {
      if (cancelled || finished) return;
      finished = true;
      setLocked(true);
      html.style.overflow = prevOverflow;
      start();
      window.__gioiaClic = true;
      window.dispatchEvent(new CustomEvent("gioia:clic"));
      onCompleteRef.current?.();
      setVisible(false);
    };

    const startAnimation = () => {
      if (cancelled || started) return;
      started = true;
      if (waitTimer) {
        window.clearTimeout(waitTimer);
        waitTimer = 0;
      }

      const root = rootRef.current;
      const logoWrap = logoWrapRef.current;
      const layerCat = layerCatRef.current;
      const layerNose = layerNoseRef.current;
      const layerChar1 = layerChar1Ref.current;
      const layerChar2 = layerChar2Ref.current;
      const layerMiniBear = layerMiniBearRef.current;
      const layerSparkle = layerSparkleRef.current;

      if (
        !root ||
        !logoWrap ||
        !layerCat ||
        !layerNose ||
        !layerChar1 ||
        !layerChar2 ||
        !layerMiniBear ||
        !layerSparkle
      ) {
        finalize();
        return;
      }

      gsap.set(logoWrap, { opacity: 1, scale: 1 });
      gsap.set(layerNose, { scale: 0.65, opacity: 0 });
      gsap.set([layerChar1, layerChar2], { y: 16, opacity: 0 });
      gsap.set(layerCat, {
        y: -220,
        opacity: 0,
        scaleY: 1.08,
        scaleX: 0.94,
      });
      gsap.set(layerMiniBear, { scale: 0, rotation: -20, opacity: 0 });
      gsap.set(layerSparkle, { scale: 0, rotation: -50, opacity: 0 });

      tl = gsap.timeline({ onComplete: finalize });

      // 1. Bear nose + handwritten 敏妮 appear at center
      tl.to(layerNose, {
        scale: 1,
        opacity: 1,
        duration: 0.35,
        ease: "back.out(1.8)",
      })
        .to(
          [layerChar1, layerChar2],
          {
            y: 0,
            opacity: 1,
            duration: 0.34,
            stagger: 0.08,
            ease: "power2.out",
          },
          "-=0.2"
        )
        // 2. Cat drops from above onto the bear head with soft squash & stretch
        .to(
          layerCat,
          {
            y: 0,
            opacity: 1,
            duration: 0.46,
            ease: "power2.in",
          },
          "-=0.12"
        )
        .to(layerCat, {
          scaleY: 0.91,
          scaleX: 1.06,
          y: 12,
          duration: 0.14,
          ease: "power2.out",
        })
        .to(layerCat, {
          scaleY: 1.03,
          scaleX: 0.98,
          y: -4,
          duration: 0.16,
          ease: "power1.inOut",
        })
        .to(layerCat, {
          scaleY: 1,
          scaleX: 1,
          y: 0,
          duration: 0.22,
          ease: "elastic.out(1, 0.5)",
        })
        // 3. Mini bear badge & sparkle pop in, brief hold, then smooth fade into page
        .to(
          layerMiniBear,
          {
            scale: 1,
            rotation: 0,
            opacity: 1,
            duration: 0.3,
            ease: "back.out(2.2)",
          },
          "-=0.2"
        )
        .to(
          layerSparkle,
          {
            scale: 1,
            rotation: 0,
            opacity: 1,
            duration: 0.35,
            ease: "back.out(2.2)",
          },
          "-=0.22"
        )
        .to({}, { duration: 0.22 })
        .add(() => setLocked(true))
        .to(logoWrap, {
          scale: 0.94,
          opacity: 0,
          duration: 0.36,
          ease: "power2.in",
        })
        .to(
          root,
          {
            opacity: 0,
            duration: 0.34,
            ease: "power2.out",
          },
          "-=0.2"
        );
    };

    const img = new window.Image();
    img.src = LOGO_SRC;
    if (img.complete) {
      startAnimation();
    } else {
      const onReady = () => startAnimation();
      img.addEventListener("load", onReady, { once: true });
      img.addEventListener("error", onReady, { once: true });
      waitTimer = window.setTimeout(startAnimation, 350);
    }

    return () => {
      cancelled = true;
      if (waitTimer) window.clearTimeout(waitTimer);
      tl?.kill();
      html.style.overflow = prevOverflow;
      start();
    };
  }, [start, stop]);

  if (!visible) return null;

  return (
    <>
      <noscript>
        <style>{`[data-atelier-preloader="true"]{display:none!important;}`}</style>
      </noscript>
      <div
        ref={rootRef}
        data-atelier-preloader="true"
        aria-hidden="true"
        className={cn(
          "fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden select-none bg-white dark:bg-[#0f1522]",
          locked ? "pointer-events-none" : "pointer-events-auto"
        )}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(circle at 50% 46%, rgba(101, 178, 255, 0.1) 0%, rgba(101, 178, 255, 0) 60%)",
          }}
        />

        <div
          ref={logoWrapRef}
          style={{ opacity: 0 }}
          className="relative z-10 w-[min(74vw,360px)] aspect-square flex items-center justify-center"
        >
          <svg
            viewBox="0 0 1000 1000"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full block overflow-visible"
          >
            <defs>
              <clipPath id={clipNoseId}>
                <rect x="410" y="445" width="205" height="185" />
              </clipPath>
              <clipPath id={clipMiniBearId}>
                <rect x="304" y="710" width="66" height="66" />
              </clipPath>
              <clipPath id={clipChar1Id}>
                <rect x="370" y="640" width="148" height="145" />
              </clipPath>
              <clipPath id={clipChar2Id}>
                <rect x="518" y="640" width="127" height="145" />
              </clipPath>
              <clipPath id={clipSparkleId}>
                <rect x="645" y="670" width="37" height="65" />
              </clipPath>

              <mask id={isolateCatId}>
                <rect x="0" y="0" width="1000" height="1000" fill="white" />
                <rect x="410" y="445" width="205" height="185" fill="black" />
                <rect x="304" y="710" width="66" height="66" fill="black" />
                <rect x="370" y="640" width="275" height="145" fill="black" />
                <rect x="645" y="670" width="37" height="65" fill="black" />
              </mask>
            </defs>

            <g
              ref={layerCatRef}
              mask={`url(#${isolateCatId})`}
              style={{ transformOrigin: "500px 440px" }}
            >
              <image
                href={LOGO_SRC}
                x="0"
                y="0"
                width="1000"
                height="1000"
                preserveAspectRatio="xMidYMid meet"
              />
            </g>

            <g
              ref={layerNoseRef}
              clipPath={`url(#${clipNoseId})`}
              style={{ transformOrigin: "508px 538px" }}
            >
              <image
                href={LOGO_SRC}
                x="0"
                y="0"
                width="1000"
                height="1000"
                preserveAspectRatio="xMidYMid meet"
              />
            </g>

            <g ref={layerChar1Ref} clipPath={`url(#${clipChar1Id})`}>
              <image
                href={LOGO_SRC}
                x="0"
                y="0"
                width="1000"
                height="1000"
                preserveAspectRatio="xMidYMid meet"
              />
            </g>

            <g ref={layerChar2Ref} clipPath={`url(#${clipChar2Id})`}>
              <image
                href={LOGO_SRC}
                x="0"
                y="0"
                width="1000"
                height="1000"
                preserveAspectRatio="xMidYMid meet"
              />
            </g>

            <g
              ref={layerMiniBearRef}
              clipPath={`url(#${clipMiniBearId})`}
              style={{ transformOrigin: "342px 744px" }}
            >
              <image
                href={LOGO_SRC}
                x="0"
                y="0"
                width="1000"
                height="1000"
                preserveAspectRatio="xMidYMid meet"
              />
            </g>

            <g
              ref={layerSparkleRef}
              clipPath={`url(#${clipSparkleId})`}
              style={{ transformOrigin: "663px 702px" }}
            >
              <image
                href={LOGO_SRC}
                x="0"
                y="0"
                width="1000"
                height="1000"
                preserveAspectRatio="xMidYMid meet"
              />
            </g>
          </svg>
        </div>
      </div>
    </>
  );
}
