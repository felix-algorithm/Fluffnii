"use client";

import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { useDeviceTier } from "@/lib/deviceTier";
import { useSmoothScroll } from "@/lib/smoothScroll";
import {
  CAT_ROUTE_START_EVENT,
  type CatRouteStartDetail,
  consumePendingSection,
  extractHomeSection,
  scrollToSection as nativeScrollToSection,
} from "@/lib/sectionScroll";
import { playSakugaSound } from "@/lib/sakugaAudio";
import { cn } from "@/lib/cn";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const BLUE_LOGO = "/images/logo-minni-blue.png";
const BLACK_LOGO = "/images/logo-minni-black.png";
const INTRO_SEEN_KEY = "fluffnii-intro-seen";

interface CatRouteTransitionProps {
  pathname: string;
}

interface TransitionSession {
  active: boolean;
  fromPath: string;
  toPath: string;
  targetSection: string | null;
  sprintDone: boolean;
  routeMounted: boolean;
  exiting: boolean;
  speedScale: number;
  watchdogId: number;
  rafId: number;
  tl: gsap.core.Timeline | null;
  exitTl: gsap.core.Timeline | null;
}

const CEL_INDICES = [0, 1, 2, 3, 4, 5] as const;
const BOUNCE_Y = [0, 3, 2, 1, -11, -5] as const;

/**
 * 60fps "Chạy vào ngủ" transition between `/` and `/accessories`:
 * 1) Covers immediately at click time (`opacity: 0 -> 1`).
 * 2) Runs the 6-cel original 敏妮 cat sprint -> jump sleep at 60fps BEFORE triggering
 *    heavy Next.js DOM mount so React work never stutters the running animation.
 * 3) While the sleeping logo rests calmly, mounts the destination route, executes ONE
 *    quiet ScrollTrigger/Lenis refresh + immediate scroll align, waits 2 RAFs for paint
 *    commit, and glides the curtain away smoothly at 60fps.
 */
export default function CatRouteTransition({
  pathname,
}: CatRouteTransitionProps) {
  const uid = useId().replace(/:/g, "");
  const router = useRouter();
  const { tier, isReducedMotion } = useDeviceTier();
  const {
    scrollToSection: smoothScrollToSection,
    refresh: refreshSmoothScroll,
    stop: stopSmoothScroll,
    start: startSmoothScroll,
  } = useSmoothScroll();

  const smoothRef = useRef({
    scrollToSection: smoothScrollToSection,
    refresh: refreshSmoothScroll,
    stop: stopSmoothScroll,
    start: startSmoothScroll,
  });
  smoothRef.current = {
    scrollToSection: smoothScrollToSection,
    refresh: refreshSmoothScroll,
    stop: stopSmoothScroll,
    start: startSmoothScroll,
  };

  const tierRef = useRef({ tier, isReducedMotion });
  tierRef.current = { tier, isReducedMotion };

  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const hasMountedRef = useRef(false);
  const lastPathnameRef = useRef(pathname);
  const sessionRef = useRef<TransitionSession | null>(null);

  const [activeDark, setActiveDark] = useState(false);

  const curtainRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const catActorRef = useRef<HTMLDivElement>(null);
  const celRefs = useRef<(SVGGElement | null)[]>([]);
  const layerCatRef = useRef<SVGGElement>(null);
  const layerNoseRef = useRef<SVGGElement>(null);
  const layerCharsRef = useRef<SVGGElement>(null);
  const layerBadgesRef = useRef<SVGGElement>(null);

  // Warm the opposite route & logo images so clicks respond with 0ms network wait
  useEffect(() => {
    if (typeof window === "undefined") return;
    router.prefetch(pathname === "/" ? "/accessories" : "/");
    const imgBlue = new window.Image();
    imgBlue.src = BLUE_LOGO;
    const imgBlack = new window.Image();
    imgBlack.src = BLACK_LOGO;
  }, [pathname, router]);

  const clearTransitionState = () => {
    const s = sessionRef.current;
    if (s) {
      if (s.watchdogId) window.clearTimeout(s.watchdogId);
      if (s.rafId) window.cancelAnimationFrame(s.rafId);
      s.tl?.kill();
      s.exitTl?.kill();
      sessionRef.current = null;
    }

    const curtain = curtainRef.current;
    const catActor = catActorRef.current;
    if (curtain) {
      delete curtain.dataset.transitionActive;
      curtain.style.willChange = "";
      curtain.style.contain = "";
      gsap.set(curtain, { display: "none", yPercent: 0, opacity: 1 });
    }
    if (catActor) {
      catActor.style.willChange = "";
      gsap.set(catActor, {
        display: "none",
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
      });
    }
    delete document.documentElement.dataset.catTransitionActive;
    smoothRef.current.start();
  };

  const tryFinishAndReveal = () => {
    const s = sessionRef.current;
    const curtain = curtainRef.current;
    const stage = stageRef.current;
    if (!s || !s.active || !s.sprintDone || !s.routeMounted || s.exiting) {
      return;
    }
    if (!curtain || !stage) {
      clearTransitionState();
      return;
    }

    s.exiting = true;
    if (s.watchdogId) {
      window.clearTimeout(s.watchdogId);
      s.watchdogId = 0;
    }

    const destSection =
      pathnameRef.current === "/"
        ? (s.targetSection ??
          consumePendingSection() ??
          extractHomeSection(window.location.hash))
        : null;
    if (pathnameRef.current === "/") {
      consumePendingSection();
    }

    // Quiet single refresh & scroll align while sleeping mark holds still
    smoothRef.current.refresh();
    if (destSection && destSection !== "top") {
      smoothRef.current.scrollToSection(destSection, { immediate: true });
      nativeScrollToSection(destSection, true);
    } else {
      window.scrollTo(0, 0);
    }

    // Let new route finish 2 paint commits before starting exit glide so exit stays 60fps
    s.rafId = window.requestAnimationFrame(() => {
      if (destSection && destSection !== "top") {
        nativeScrollToSection(destSection, true);
      }
      s.rafId = window.requestAnimationFrame(() => {
        s.rafId = 0;
        const exitTl = gsap.timeline({
          onComplete: clearTransitionState,
        });
        s.exitTl = exitTl;

        exitTl
          .to(stage, {
            scale: 0.94,
            opacity: 0,
            duration: 0.16 * s.speedScale,
            ease: "power2.in",
            force3D: true,
          })
          .to(
            curtain,
            {
              yPercent: -102,
              duration: 0.28 * s.speedScale,
              ease: "power3.inOut",
              force3D: true,
            },
            "-=0.08"
          );
      });
    });
  };

  const startTransition = (params: {
    fromPath: string;
    toPath: string;
    sectionId?: string;
    preCoverNavigate?: () => void;
    immediateCover?: boolean;
  }) => {
    const curtain = curtainRef.current;
    const stage = stageRef.current;
    const catActor = catActorRef.current;
    const layerCat = layerCatRef.current;
    const layerNose = layerNoseRef.current;
    const layerChars = layerCharsRef.current;
    const layerBadges = layerBadgesRef.current;

    if (
      !curtain ||
      !stage ||
      !catActor ||
      !layerCat ||
      !layerNose ||
      !layerChars ||
      !layerBadges
    ) {
      params.preCoverNavigate?.();
      return;
    }

    if (sessionRef.current) {
      sessionRef.current.tl?.kill();
      sessionRef.current.exitTl?.kill();
      if (sessionRef.current.watchdogId) {
        window.clearTimeout(sessionRef.current.watchdogId);
      }
      if (sessionRef.current.rafId) {
        window.cancelAnimationFrame(sessionRef.current.rafId);
      }
    }

    const { tier: curTier, isReducedMotion: reduced } = tierRef.current;
    if (reduced || curTier === "reduced-motion") {
      params.preCoverNavigate?.();
      return;
    }

    const isLow = curTier === "low";
    const speedScale = isLow ? 0.8 : 0.96;
    const isDark = document.documentElement.dataset.theme === "dark";
    setActiveDark(isDark);

    const logoSrc = isDark ? BLACK_LOGO : BLUE_LOGO;
    const sharedImg = stage.querySelector("defs image");
    sharedImg?.setAttribute("href", logoSrc);

    const showCel = (frame: number) => {
      celRefs.current.forEach((el, idx) => {
        if (el) el.style.display = idx === frame ? "block" : "none";
      });
    };
    showCel(0);

    const forward = !(params.fromPath === "/accessories" && params.toPath === "/");
    const dirSign = forward ? 1 : -1;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const catW = vw <= 768 ? 136 : 170;
    const catH = vw <= 768 ? 88 : 110;
    const stageSize = Math.min(vw * 0.56, 236);
    const baseY = vh / 2 - catH * 0.25;
    const sprintStartX = forward ? -catW : vw;
    const sprintTargetX = vw / 2 - catW * 0.5 - dirSign * stageSize * 0.28;
    const sprintLandX = vw / 2 - catW * 0.5;

    document.documentElement.dataset.catTransitionActive = "true";
    curtain.dataset.transitionActive = "true";
    curtain.style.contain = "layout style paint";
    curtain.style.willChange = "transform, opacity";
    catActor.style.willChange = "transform, opacity";
    smoothRef.current.stop();

    const session: TransitionSession = {
      active: true,
      fromPath: params.fromPath,
      toPath: params.toPath,
      targetSection: params.sectionId ?? null,
      sprintDone: false,
      routeMounted: Boolean(params.immediateCover),
      exiting: false,
      speedScale,
      watchdogId: 0,
      rafId: 0,
      tl: null,
      exitTl: null,
    };
    sessionRef.current = session;

    session.watchdogId = window.setTimeout(() => {
      session.routeMounted = true;
      session.sprintDone = true;
      tryFinishAndReveal();
    }, 2800);

    const emitPawVfx = (cel: number, curX: number, curY: number) => {
      if (isLow) return;
      const fx = window.SakugaFX;
      if (!fx || fx.calm) return;

      if (isDark) {
        fx.P.fill = "#f5f8fc";
        fx.P.shade = "#9fb8d8";
        fx.P.line = "#0b0f17";
        fx.P.accent = "#fff0a6";
        fx.P.ink = "#111622";
      } else {
        fx.P.fill = "#ffffff";
        fx.P.shade = "#dce8f5";
        fx.P.line = "#111622";
        fx.P.accent = "#ff5fa8";
        fx.P.ink = "#111622";
      }

      if (cel === 1) {
        const fxX = dirSign > 0 ? curX + catW * 0.72 : curX + catW * 0.28;
        const fxY = curY + catH * 0.88 + window.scrollY;
        fx.puff(fxX, fxY, {
          n: 3,
          size: 7.5,
          vx: -dirSign * 30,
          vy: -14,
          life: 0.32,
          spread: 0.75,
        });
      } else if (cel === 3) {
        const hindX = dirSign > 0 ? curX + catW * 0.22 : curX + catW * 0.78;
        const hindY = curY + catH * 0.86 + window.scrollY;
        fx.puff(hindX, hindY, {
          n: 3,
          size: 9,
          vx: -dirSign * 44,
          vy: -18,
          life: 0.4,
          spread: 0.85,
        });
        fx.lines(hindX, hindY - 22, {
          n: 3,
          dir: dirSign > 0 ? Math.PI : 0,
          len: 36,
          spread: 15,
          life: 0.26,
        });
        fx.ticks(hindX, hindY - 12, {
          n: 2,
          r: 10,
          len: 8,
          dir: dirSign > 0 ? Math.PI + 0.5 : -0.5,
          life: 0.26,
        });
      }
    };

    gsap.killTweensOf([
      curtain,
      stage,
      catActor,
      layerCat,
      layerNose,
      layerChars,
      layerBadges,
    ]);

    gsap.set(curtain, {
      display: "flex",
      yPercent: 0,
      opacity: params.immediateCover ? 1 : 0,
    });
    gsap.set(stage, { scale: 0.92, opacity: 0 });
    gsap.set([layerCat, layerBadges], { opacity: 0, scale: 0.82 });
    gsap.set(layerCat, { y: 0, scale: 1, scaleX: 1, scaleY: 1 });
    gsap.set(layerNose, { scale: 0.7, opacity: 0 });
    gsap.set(layerChars, { y: 12, opacity: 0 });
    gsap.set(catActor, {
      display: "block",
      x: sprintStartX,
      y: baseY,
      opacity: 1,
      scaleX: dirSign,
      scaleY: 1,
    });

    const tl = gsap.timeline();
    session.tl = tl;

    if (!params.immediateCover) {
      tl.to(curtain, {
        opacity: 1,
        duration: 0.12,
        ease: "power2.out",
        force3D: true,
      }).add(() => {
        playSakugaSound("whoosh");
      });
    } else {
      playSakugaSound("whoosh");
    }

    // Run full cat sprint + jump sleep smoothly at 60fps BEFORE triggering Next.js DOM mount
    tl.to(
      stage,
      {
        scale: 1,
        opacity: 1,
        duration: 0.14 * speedScale,
        ease: "power2.out",
        force3D: true,
      },
      params.immediateCover ? 0 : "-=0.04"
    )
      .to(
        layerNose,
        {
          scale: 1,
          opacity: 1,
          duration: 0.15 * speedScale,
          ease: "back.out(1.8)",
          force3D: true,
        },
        "<"
      )
      .to(
        layerChars,
        {
          y: 0,
          opacity: 1,
          duration: 0.15 * speedScale,
          ease: "power2.out",
          force3D: true,
        },
        "-=0.08"
      );

    const runStart = tl.duration();
    tl.to(catActor, {
      x: sprintTargetX,
      duration: 0.34 * speedScale,
      ease: "power2.out",
      force3D: true,
    });
    const runEnd = tl.duration();

    let prevCel = -1;
    const totalRun = Math.max(0.05, runEnd - runStart);
    tl.eventCallback("onUpdate", () => {
      const t = tl.time();
      if (t < runStart || t > runEnd) return;
      const p = Math.min(1, Math.max(0, (t - runStart) / totalRun));
      const frame = Math.floor(p * 2.2 * CEL_INDICES.length) % CEL_INDICES.length;
      const curY = baseY + BOUNCE_Y[frame];
      if (frame !== prevCel) {
        prevCel = frame;
        showCel(frame);
        const curX = Number(gsap.getProperty(catActor, "x")) || sprintStartX;
        emitPawVfx(frame, curX, curY);
      }
      gsap.set(catActor, { y: curY, force3D: true });
    });

    tl.add(() => showCel(4))
      .to(catActor, {
        x: sprintLandX,
        y: vh / 2 - catH * 0.85,
        scaleX: dirSign * 0.92,
        scaleY: 1.08,
        duration: 0.15 * speedScale,
        ease: "power2.out",
        force3D: true,
      })
      .set(catActor, { opacity: 0 })
      .set(layerCat, { y: -32, scaleY: 1.06, scaleX: 0.94, opacity: 1 })
      .to(layerCat, {
        y: 0,
        scaleY: 0.92,
        scaleX: 1.06,
        duration: 0.1 * speedScale,
        ease: "power2.in",
        force3D: true,
      })
      .to(layerCat, {
        scaleY: 1,
        scaleX: 1,
        duration: 0.16 * speedScale,
        ease: "elastic.out(1, 0.55)",
        force3D: true,
      })
      .to(
        layerBadges,
        {
          scale: 1,
          rotation: 0,
          opacity: 1,
          duration: 0.14 * speedScale,
          ease: "back.out(2.2)",
          force3D: true,
        },
        "-=0.12"
      )
      // Trigger Next.js route navigation right after the cat finishes moving into sleep!
      // While the logo holds still cleanly, React swaps the DOM hidden behind the curtain.
      .add(() => {
        params.preCoverNavigate?.();
      })
      .to({}, { duration: 0.14 * speedScale })
      .add(() => {
        session.sprintDone = true;
        tryFinishAndReveal();
      });
  };

  // Phase 1 listener: triggered immediately on link click
  useEffect(() => {
    if (typeof window === "undefined") return;

    const onRouteStart = (rawEvent: Event) => {
      const ev = rawEvent as CustomEvent<CatRouteStartDetail>;
      const detail = ev.detail;
      if (!detail || detail.toPathname === pathnameRef.current) return;

      const { tier: curTier, isReducedMotion: reduced } = tierRef.current;
      if (reduced || curTier === "reduced-motion") return;

      ev.preventDefault();
      startTransition({
        fromPath: detail.fromPathname,
        toPath: detail.toPathname,
        sectionId: detail.sectionId,
        preCoverNavigate: detail.navigate,
        immediateCover: false,
      });
    };

    window.addEventListener(CAT_ROUTE_START_EVENT, onRouteStart);
    return () => {
      window.removeEventListener(CAT_ROUTE_START_EVENT, onRouteStart);
    };
  }, []);

  // Phase 2 listener: fires once destination route mounts in Next.js App Router
  useIsomorphicLayoutEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      lastPathnameRef.current = pathname;
      return;
    }

    const prevPath = lastPathnameRef.current;
    if (prevPath === pathname) return;
    lastPathnameRef.current = pathname;

    if (pathname === "/") {
      try {
        window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
      } catch {
        // Ignore restricted storage errors
      }
    }

    const s = sessionRef.current;
    if (s && s.active && s.toPath === pathname) {
      s.routeMounted = true;
      if (!s.targetSection && pathname === "/") {
        s.targetSection =
          consumePendingSection() ?? extractHomeSection(window.location.hash);
      }
      tryFinishAndReveal();
      return;
    }

    // Direct navigation fallback (Browser Back/Forward or Footer link)
    startTransition({
      fromPath: prevPath,
      toPath: pathname,
      immediateCover: true,
    });
  }, [pathname]);

  // Cleanup only if CatRouteTransition host unmounts completely
  useEffect(() => {
    return () => {
      clearTransitionState();
    };
  }, []);

  const sharedLogoId = `${uid}-shared-logo`;
  const clipNoseId = `${uid}-clip-nose`;
  const clipCharsId = `${uid}-clip-chars`;
  const clipBadgesId = `${uid}-clip-badges`;
  const isolateCatId = `${uid}-isolate-cat`;

  const mask0 = `${uid}-cut-0`;
  const mask1 = `${uid}-cut-1`;
  const mask2 = `${uid}-cut-2`;
  const mask3 = `${uid}-cut-3`;
  const mask4 = `${uid}-cut-4`;
  const mask5 = `${uid}-cut-5`;

  const catColor = activeDark ? "#111622" : "#65b2ff";
  const haloColor = "#fff7d6";
  const activeLogoSrc = activeDark ? BLACK_LOGO : BLUE_LOGO;

  return (
    <>
      <div
        ref={curtainRef}
        data-cat-route-transition="true"
        data-theme-mode={activeDark ? "dark" : "light"}
        aria-hidden="true"
        className={cn(
          "fixed inset-0 z-[9995] hidden items-center justify-center overflow-hidden pointer-events-none select-none",
          activeDark ? "bg-[#0b0f17]" : "bg-[#f8fbff]"
        )}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: activeDark
              ? "radial-gradient(circle at 50% 48%, rgba(255, 240, 166, 0.1) 0%, transparent 62%)"
              : "radial-gradient(circle at 50% 48%, rgba(101, 178, 255, 0.16) 0%, transparent 62%)",
          }}
        />

        <div
          ref={stageRef}
          className={cn(
            "relative z-10 w-[min(56vw,236px)] aspect-square flex items-center justify-center rounded-[34px] p-4",
            activeDark
              ? "bg-[#fff7d6] border-2 border-[#111622] shadow-[6px_6px_0_#fff0a6]"
              : "bg-transparent"
          )}
        >
          <svg
            viewBox="0 0 1000 1000"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full block overflow-visible"
          >
            <defs>
              <image
                id={sharedLogoId}
                href={activeLogoSrc}
                x="0"
                y="0"
                width="1000"
                height="1000"
                preserveAspectRatio="xMidYMid meet"
              />
              <clipPath id={clipNoseId}>
                <rect x="410" y="445" width="205" height="185" />
              </clipPath>
              <clipPath id={clipCharsId}>
                <rect x="370" y="640" width="275" height="145" />
              </clipPath>
              <clipPath id={clipBadgesId}>
                <rect x="304" y="710" width="66" height="66" />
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
              <use href={`#${sharedLogoId}`} />
            </g>
            <g
              ref={layerNoseRef}
              clipPath={`url(#${clipNoseId})`}
              style={{ transformOrigin: "508px 538px" }}
            >
              <use href={`#${sharedLogoId}`} />
            </g>
            <g ref={layerCharsRef} clipPath={`url(#${clipCharsId})`}>
              <use href={`#${sharedLogoId}`} />
            </g>
            <g
              ref={layerBadgesRef}
              clipPath={`url(#${clipBadgesId})`}
              style={{ transformOrigin: "500px 720px" }}
            >
              <use href={`#${sharedLogoId}`} />
            </g>
          </svg>
        </div>
      </div>

      {/* Exact-DNA 6-cel original 敏妮 mochi cat actor */}
      <div
        ref={catActorRef}
        aria-hidden="true"
        className="fixed left-0 top-0 z-[9996] hidden w-[136px] h-[88px] md:w-[170px] md:h-[110px] pointer-events-none select-none origin-center"
      >
        <svg
          viewBox="0 0 220 135"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full block overflow-visible"
        >
          <defs>
            <mask id={mask0}>
              <rect x="0" y="0" width="220" height="135" fill="white" />
              <path
                d="M 164 46 L 163 55 M 171 45 L 170 54"
                stroke="black"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 142 64 Q 158 72 178 65"
                fill="none"
                stroke="black"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M 160 33 Q 166 29 172 34"
                fill="none"
                stroke="black"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M 134 73 Q 146 80 156 85 M 64 72 Q 52 78 40 82"
                fill="none"
                stroke="black"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M 184 79 L 189 77 M 185 83 L 190 81 M 150 93 L 154 96 M 146 95 L 150 99 M 24 81 L 19 82 M 25 85 L 20 86 M 27 92 L 22 93 M 29 95 L 24 97"
                stroke="black"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </mask>

            <mask id={mask1}>
              <rect x="0" y="0" width="220" height="135" fill="white" />
              <path
                d="M 164 48 L 163 57 M 171 47 L 170 56"
                stroke="black"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 143 66 Q 160 74 180 67"
                fill="none"
                stroke="black"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M 161 35 Q 167 31 173 36"
                fill="none"
                stroke="black"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M 130 74 Q 124 85 120 96 M 74 74 Q 78 86 80 96"
                fill="none"
                stroke="black"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M 142 108 L 142 114 M 147 108 L 147 114 M 112 97 L 110 103 M 116 98 L 114 104 M 65 104 L 64 110 M 70 104 L 69 110"
                stroke="black"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </mask>

            <mask id={mask2}>
              <rect x="0" y="0" width="220" height="135" fill="white" />
              <path
                d="M 160 44 L 159 53 M 167 43 L 166 52"
                stroke="black"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 139 62 Q 156 70 176 63"
                fill="none"
                stroke="black"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M 157 31 Q 163 27 169 32"
                fill="none"
                stroke="black"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M 124 70 Q 120 84 118 96 M 74 70 Q 78 84 82 96"
                fill="none"
                stroke="black"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M 122 103 L 122 109 M 127 103 L 127 109 M 73 103 L 73 109 M 78 103 L 78 109"
                stroke="black"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </mask>

            <mask id={mask3}>
              <rect x="0" y="0" width="220" height="135" fill="white" />
              <path
                d="M 164 40 L 163 49 M 171 39 L 170 48"
                stroke="black"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 143 58 Q 160 66 180 59"
                fill="none"
                stroke="black"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M 161 27 Q 167 23 173 28"
                fill="none"
                stroke="black"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M 134 65 Q 146 72 158 76 M 62 72 Q 52 84 44 94"
                fill="none"
                stroke="black"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M 176 74 L 182 73 M 177 78 L 183 77 M 52 109 L 51 115 M 57 109 L 56 115 M 38 100 L 35 106 M 42 102 L 39 108"
                stroke="black"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </mask>

            <mask id={mask4}>
              <rect x="0" y="0" width="220" height="135" fill="white" />
              <path
                d="M 165 40 L 164 49 M 172 39 L 171 48"
                stroke="black"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 144 58 Q 161 66 181 59"
                fill="none"
                stroke="black"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M 162 27 Q 168 23 174 28"
                fill="none"
                stroke="black"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M 136 65 Q 146 74 156 80 M 58 64 Q 44 72 34 78"
                fill="none"
                stroke="black"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M 168 82 L 173 84 M 165 85 L 170 88 M 28 79 L 23 82 M 31 83 L 26 86"
                stroke="black"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </mask>

            <mask id={mask5}>
              <rect x="0" y="0" width="220" height="135" fill="white" />
              <path
                d="M 165 44 L 164 53 M 172 43 L 171 52"
                stroke="black"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 144 62 Q 161 70 181 63"
                fill="none"
                stroke="black"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M 162 31 Q 168 27 174 32"
                fill="none"
                stroke="black"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M 134 69 Q 134 82 132 92 M 60 68 Q 48 76 38 82"
                fill="none"
                stroke="black"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M 152 101 L 154 107 M 157 100 L 159 106 M 33 85 L 28 89 M 36 89 L 31 92"
                stroke="black"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </mask>
          </defs>

          {/* CEL 0 */}
          <g ref={(el) => { celRefs.current[0] = el; }} style={{ display: "block" }}>
            {activeDark && (
              <path
                d="M 14 58 C 14 48 34 50 56 58 C 76 42 114 40 142 46 Q 144 26 153 24 Q 161 32 163 38 Q 173 25 180 24 Q 184 36 180 46 C 188 58 182 74 162 76 Q 178 79 191 74 C 196 76 196 86 186 88 Q 166 91 146 82 Q 156 91 154 99 C 148 103 140 100 134 90 L 128 84 C 106 86 82 86 64 82 Q 44 96 24 98 C 16 98 16 88 26 84 Q 36 78 46 74 Q 26 76 16 70 C 10 66 10 60 14 58 Z"
                fill={haloColor}
                stroke={haloColor}
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <g mask={`url(#${mask0})`} fill={catColor}>
              <path d="M 60 58 C 44 50 28 48 16 54 C 8 58 8 72 18 74 C 30 76 46 72 62 76 Z" />
              <path d="M 52 60 C 76 42 114 40 142 46 C 144 33 147 23 153 23 C 157 23 160 30 163 36 C 169 27 174 22 180 23 C 184 24 184 34 180 44 C 189 55 186 73 164 76 C 148 79 124 84 98 85 C 74 86 58 83 50 76 C 46 71 46 64 52 60 Z" />
              <path d="M 134 72 C 144 82 152 90 156 94 C 158 98 152 103 144 100 C 136 96 126 84 120 76 Z" />
              <path d="M 134 68 C 154 78 176 78 188 73 C 195 71 196 84 186 87 C 168 92 146 88 128 76 Z" />
              <path d="M 62 72 C 44 84 28 88 20 88 C 14 88 15 98 24 98 C 36 98 52 90 66 80 Z" />
              <path d="M 64 68 C 46 76 30 78 20 78 C 14 78 14 88 24 88 C 36 88 52 82 64 76 Z" />
            </g>
          </g>

          {/* CEL 1 */}
          <g ref={(el) => { celRefs.current[1] = el; }} style={{ display: "none" }}>
            {activeDark && (
              <path
                d="M 14 48 C 18 40 36 46 56 60 C 76 42 116 40 142 48 Q 144 28 153 26 Q 161 34 163 40 Q 173 27 180 26 Q 184 38 180 48 C 188 60 182 76 160 78 Q 154 98 152 114 C 148 119 138 118 136 112 Q 130 96 124 84 Q 116 98 110 104 C 102 106 98 100 102 92 L 108 82 C 92 84 82 84 78 96 C 74 108 62 112 58 106 C 56 96 58 84 60 78 C 42 74 26 66 16 58 C 12 54 12 50 14 48 Z"
                fill={haloColor}
                stroke={haloColor}
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <g mask={`url(#${mask1})`} fill={catColor}>
              <path d="M 60 62 C 46 48 30 40 18 44 C 10 46 10 58 20 64 C 32 70 46 72 60 76 Z" />
              <path d="M 52 62 C 74 42 114 40 142 48 C 144 35 147 25 153 25 C 157 25 160 32 163 38 C 169 29 174 24 180 25 C 184 26 184 36 180 46 C 189 57 186 75 164 78 C 146 82 118 84 94 84 C 72 84 58 80 50 74 C 46 70 46 66 52 62 Z" />
              <path d="M 124 74 C 114 88 106 96 102 100 C 100 105 110 108 116 102 C 124 94 130 84 134 76 Z" />
              <path d="M 134 70 C 144 88 150 104 151 112 C 151 118 137 118 135 112 C 132 102 126 86 122 76 Z" />
              <path d="M 68 72 C 76 86 84 96 84 102 C 84 108 72 108 68 100 C 64 90 60 80 60 72 Z" />
              <path d="M 62 72 C 62 88 60 100 60 108 C 60 114 74 114 74 106 C 74 96 74 84 72 72 Z" />
            </g>
          </g>

          {/* CEL 2 */}
          <g ref={(el) => { celRefs.current[2] = el; }} style={{ display: "none" }}>
            {activeDark && (
              <path
                d="M 16 38 C 20 30 38 38 54 54 C 72 30 112 28 138 44 Q 140 24 149 22 Q 157 30 159 36 Q 169 23 176 22 Q 180 34 176 44 C 184 56 178 72 158 74 C 144 76 134 76 130 92 L 130 108 C 126 113 116 113 114 106 L 106 98 L 96 104 C 86 114 72 114 70 104 L 68 82 C 58 78 48 72 38 64 C 24 54 14 44 16 38 Z"
                fill={haloColor}
                stroke={haloColor}
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <g mask={`url(#${mask2})`} fill={catColor}>
              <path d="M 58 58 C 44 42 28 32 18 36 C 10 39 11 52 22 60 C 34 68 48 70 58 72 Z" />
              <path d="M 52 60 C 70 30 112 28 138 44 C 140 31 143 21 149 21 C 153 21 156 28 159 34 C 165 25 170 20 176 21 C 180 22 180 32 176 42 C 185 53 182 71 160 74 C 142 76 122 68 98 68 C 78 68 62 76 52 72 C 48 68 48 64 52 60 Z" />
              <path d="M 118 66 C 110 82 104 94 102 100 C 100 106 112 108 116 100 C 122 90 126 78 128 68 Z" />
              <path d="M 128 66 C 130 84 130 98 130 107 C 130 113 116 113 116 106 C 116 96 116 80 118 68 Z" />
              <path d="M 68 66 C 76 82 82 94 84 104 C 86 112 72 114 68 105 C 64 94 58 78 58 68 Z" />
            </g>
          </g>

          {/* CEL 3 */}
          <g ref={(el) => { celRefs.current[3] = el; }} style={{ display: "none" }}>
            {activeDark && (
              <path
                d="M 14 70 C 16 60 36 60 54 62 C 76 46 112 38 140 40 Q 142 20 151 18 Q 159 26 161 32 Q 171 19 178 18 Q 182 30 178 40 C 186 52 180 68 160 70 Q 176 74 187 70 C 192 74 190 84 180 84 Q 160 84 140 76 C 114 80 86 84 66 84 Q 62 102 60 114 C 54 119 44 117 44 110 L 44 100 L 36 108 C 28 112 22 104 28 96 L 44 80 C 26 82 12 78 14 70 Z"
                fill={haloColor}
                stroke={haloColor}
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <g mask={`url(#${mask3})`} fill={catColor}>
              <path d="M 58 66 C 40 62 24 62 14 66 C 8 70 9 82 20 82 C 34 82 48 78 60 78 Z" />
              <path d="M 50 66 C 72 48 110 38 140 40 C 142 27 145 17 151 17 C 155 17 158 24 161 30 C 167 21 172 16 178 17 C 182 18 182 28 178 38 C 187 49 184 67 162 70 C 144 74 114 78 88 82 C 66 84 54 80 48 74 C 46 70 46 68 50 66 Z" />
              <path d="M 134 64 C 152 72 172 72 184 68 C 191 66 192 79 182 81 C 164 84 144 80 128 72 Z" />
              <path d="M 56 72 C 42 88 32 96 28 102 C 25 107 34 112 41 106 C 48 98 58 86 64 76 Z" />
              <path d="M 64 72 C 62 92 60 104 60 112 C 60 118 46 118 46 110 C 46 98 48 84 54 72 Z" />
            </g>
          </g>

          {/* CEL 4 */}
          <g ref={(el) => { celRefs.current[4] = el; }} style={{ display: "none" }}>
            {activeDark && (
              <path
                d="M 14 48 C 16 38 36 40 54 52 C 76 34 114 32 142 40 Q 144 20 153 18 Q 161 26 163 32 Q 173 19 180 18 Q 184 30 180 40 C 188 52 182 68 162 70 Q 172 80 176 86 C 176 93 166 94 158 88 L 138 74 C 114 76 84 78 62 74 Q 44 86 28 88 C 20 88 20 78 28 72 L 42 64 C 24 64 12 56 14 48 Z"
                fill={haloColor}
                stroke={haloColor}
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <g mask={`url(#${mask4})`} fill={catColor}>
              <path d="M 58 54 C 42 44 26 40 16 44 C 8 47 9 60 20 62 C 32 64 46 62 60 66 Z" />
              <path d="M 50 56 C 74 36 114 34 142 40 C 144 27 147 17 153 17 C 157 17 160 24 163 30 C 169 21 174 16 180 17 C 184 18 184 28 180 38 C 189 49 186 67 164 70 C 144 74 112 76 86 76 C 64 76 52 72 48 66 C 46 62 46 58 50 56 Z" />
              <path d="M 134 62 C 150 74 164 82 173 84 C 178 86 174 96 164 92 C 150 86 136 74 128 66 Z" />
              <path d="M 58 64 C 42 74 30 78 22 78 C 16 78 17 88 26 88 C 38 88 52 80 64 72 Z" />
            </g>
          </g>

          {/* CEL 5 */}
          <g ref={(el) => { celRefs.current[5] = el; }} style={{ display: "none" }}>
            {activeDark && (
              <path
                d="M 16 50 C 18 40 38 42 54 56 C 78 38 114 36 142 44 Q 144 24 153 22 Q 161 30 163 36 Q 173 23 180 22 Q 184 34 180 44 C 188 56 182 72 162 74 Q 164 94 162 106 C 158 112 148 110 146 102 L 138 88 L 134 100 C 128 104 120 98 122 88 L 124 78 C 102 80 78 82 60 78 Q 44 90 32 94 C 24 94 22 84 32 76 L 44 68 C 26 68 14 60 16 50 Z"
                fill={haloColor}
                stroke={haloColor}
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <g mask={`url(#${mask5})`} fill={catColor}>
              <path d="M 58 58 C 42 46 26 42 16 48 C 10 52 11 64 22 66 C 34 68 46 66 58 70 Z" />
              <path d="M 50 60 C 74 40 114 38 142 44 C 144 31 147 21 153 21 C 157 21 160 28 163 34 C 169 25 174 20 180 21 C 184 22 184 32 180 42 C 189 53 186 71 164 74 C 144 78 112 80 86 80 C 64 80 54 76 48 70 C 46 66 46 62 50 60 Z" />
              <path d="M 128 66 C 128 80 124 92 122 98 C 120 104 132 106 135 98 C 138 88 140 76 138 68 Z" />
              <path d="M 136 66 C 148 84 158 96 162 104 C 165 110 151 113 148 106 C 142 94 134 78 128 68 Z" />
              <path d="M 60 68 C 44 80 32 84 26 84 C 20 84 21 94 30 94 C 42 94 54 84 64 76 Z" />
            </g>
          </g>
        </svg>
      </div>
    </>
  );
}
