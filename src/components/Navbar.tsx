"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import Bouton from "./Bouton";
import MagneticButton from "./motion/MagneticButton";
import { useLang } from "./LanguageProvider";
import CircularRevealToggle from "./CircularRevealToggle";
import LucianLanguageSwitch from "./LucianLanguageSwitch";
import SakugaSoundToggle from "./SakugaSoundToggle";
import { useDeviceTier } from "@/lib/deviceTier";
import { useSmoothScroll } from "@/lib/smoothScroll";
import { EASE, INTRO_SEEN_KEY } from "@/lib/motionTokens";
import { cn } from "@/lib/cn";
import {
  isModifiedClick,
  navigateToHomeSection,
  requestCatRouteTransition,
} from "@/lib/sectionScroll";

export interface NavbarProps {
  commissionOpen?: boolean;
  commissionStatusLoaded?: boolean;
}

const NAV_LINKS = [
  { href: "/", sectionId: "studio", label: { en: "The Workshop", vi: "Về xưởng" } },
  { href: "/", sectionId: "projets", label: { en: "Fursuits", vi: "Fursuit" } },
  { href: "/", sectionId: "offres", label: { en: "Shop & Tiers", vi: "Hạng mục" } },
  { href: "/", sectionId: "deroule", label: { en: "Process", vi: "Quy trình" } },
  { href: "/", sectionId: "faq", label: { en: "FAQ", vi: "FAQ" } },
  { href: "/accessories", label: { en: "Accessories", vi: "Phụ kiện" } },
];

const HOME_TRACKED_SECTIONS = [
  "studio",
  "pour-qui",
  "pourquoi",
  "methode",
  "projets",
  "offres",
  "deroule",
  "faq",
];

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sticker-paper)]";

const MOBILE_DRAWER_ID = "mobile-nav-drawer";

let cachedCommissionBadge: { loaded: boolean; open: boolean } | null = null;

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const candidates = container.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );
  return Array.from(candidates).filter(
    (el) => el.offsetParent !== null || el.getClientRects().length > 0
  );
}

export default function Navbar(props?: NavbarProps) {
  const hasExternalCommissionProp = props?.commissionStatusLoaded !== undefined;

  const [subpageStatus, setSubpageStatus] = useState<{
    loaded: boolean;
    open: boolean;
  }>(() => cachedCommissionBadge ?? { loaded: false, open: true });

  useEffect(() => {
    if (hasExternalCommissionProp) {
      if (
        props?.commissionStatusLoaded &&
        typeof props?.commissionOpen === "boolean"
      ) {
        cachedCommissionBadge = { loaded: true, open: props.commissionOpen };
      }
      return;
    }

    if (cachedCommissionBadge?.loaded) {
      setSubpageStatus(cachedCommissionBadge);
      return;
    }

    let active = true;
    fetch("/api/commission-status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { open?: boolean } | null) => {
        if (!active || !data || typeof data.open !== "boolean") return;
        const next = { loaded: true, open: data.open };
        cachedCommissionBadge = next;
        setSubpageStatus(next);
      })
      .catch(() => {
        // Keep badge hidden if status cannot be fetched on subpages.
      });

    return () => {
      active = false;
    };
  }, [
    hasExternalCommissionProp,
    props?.commissionStatusLoaded,
    props?.commissionOpen,
  ]);

  const commissionOpen = hasExternalCommissionProp
    ? props?.commissionOpen
    : subpageStatus.open;
  const commissionStatusLoaded = hasExternalCommissionProp
    ? props?.commissionStatusLoaded
    : subpageStatus.loaded;

  const pathname = usePathname();
  const router = useRouter();
  const isHome = pathname === "/";
  const { lang, swapPhase } = useLang();
  const { isReducedMotion } = useDeviceTier();
  const {
    isEnabled: smoothScrollEnabled,
    scrollToSection: smoothScrollToSection,
    lockScroll,
    unlockScroll,
  } = useSmoothScroll();

  const swapSuffix = swapPhase === "idle" ? "" : ` ${swapPhase}`;
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHomeSection, setActiveHomeSection] = useState<string | null>(null);
  const [navStage, setNavStage] = useState<"ready" | "waiting" | "enter">("ready");

  const drawerRef = useRef<HTMLDivElement>(null);
  const hamburgerBtnRef = useRef<HTMLButtonElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const shouldRestoreFocusRef = useRef(false);

  const openMobileDrawer = useCallback(() => {
    if (typeof document !== "undefined") {
      lastFocusedRef.current =
        (document.activeElement as HTMLElement | null) ?? hamburgerBtnRef.current;
    }
    shouldRestoreFocusRef.current = true;
    setMobileOpen(true);
  }, []);

  const closeMobileDrawer = useCallback((restoreFocus = false) => {
    shouldRestoreFocusRef.current = restoreFocus;
    setMobileOpen(false);
  }, []);

  useEffect(() => {
    shouldRestoreFocusRef.current = false;
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isHome) {
      setNavStage("ready");
      return;
    }

    const hasHash = Boolean(window.location.hash);
    const reduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === "1";
    } catch {
      seen = false;
    }

    const win = window as Window & { __gioiaClic?: boolean };
    const introRunning = win.__gioiaClic === false;

    if (!introRunning && (hasHash || seen || reduced || win.__gioiaClic === true)) {
      setNavStage("ready");
      return;
    }

    setNavStage("waiting");
    const reveal = () => setNavStage("enter");
    window.addEventListener("gioia:clic", reveal, { once: true });
    const fallback = window.setTimeout(reveal, 1300);

    return () => {
      window.removeEventListener("gioia:clic", reveal);
      window.clearTimeout(fallback);
    };
  }, [isHome]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const trackedElements = isHome
      ? HOME_TRACKED_SECTIONS.map((id) => ({
          id,
          el: document.getElementById(id),
        })).filter((item): item is { id: string; el: HTMLElement } => item.el !== null)
      : [];

    const mapNavSection = (id: string) => {
      if (id === "pour-qui" || id === "pourquoi" || id === "methode") return "studio";
      return id;
    };

    let scrollRafId: number | null = null;

    const syncScrollAndSection = () => {
      scrollRafId = null;
      const y = window.scrollY;
      const nextScrolled = y > 80;
      if (nextScrolled !== scrolledRef.current) {
        scrolledRef.current = nextScrolled;
        setScrolled(nextScrolled);
      }

      if (!isHome || trackedElements.length === 0 || y < 160) {
        setActiveHomeSection((prev) => (prev === null ? prev : null));
        return;
      }

      const triggerY = window.innerHeight * 0.36;
      let nextSection: string | null = null;
      for (const entry of trackedElements) {
        if (entry.el.getBoundingClientRect().top <= triggerY) {
          nextSection = mapNavSection(entry.id);
        }
      }

      setActiveHomeSection((prev) => (prev === nextSection ? prev : nextSection));
    };

    const scheduleSync = () => {
      if (scrollRafId !== null) return;
      scrollRafId = window.requestAnimationFrame(syncScrollAndSection);
    };

    syncScrollAndSection();
    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("resize", scheduleSync, { passive: true });

    return () => {
      window.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
      if (scrollRafId !== null) {
        window.cancelAnimationFrame(scrollRafId);
      }
    };
  }, [isHome]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!mobileOpen) {
      if (shouldRestoreFocusRef.current) {
        shouldRestoreFocusRef.current = false;
        const target = lastFocusedRef.current ?? hamburgerBtnRef.current;
        const restoreRaf = window.requestAnimationFrame(() => {
          target?.focus({ preventScroll: true });
        });
        return () => window.cancelAnimationFrame(restoreRaf);
      }
      return;
    }

    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    lockScroll("mobile-nav");

    const focusRaf = window.requestAnimationFrame(() => {
      const focusables = getFocusableElements(drawerRef.current);
      focusables[0]?.focus({ preventScroll: true });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMobileDrawer(true);
        return;
      }

      if (e.key === "Tab") {
        const focusables = getFocusableElements(drawerRef.current);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (!drawerRef.current?.contains(active) || active === first) {
            e.preventDefault();
            last.focus();
          }
        } else if (!drawerRef.current?.contains(active) || active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    const desktopMq = window.matchMedia?.("(min-width: 1024px)");
    const onDesktopMatch = (e: MediaQueryListEvent) => {
      if (e.matches) {
        closeMobileDrawer(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    desktopMq?.addEventListener?.("change", onDesktopMatch);

    return () => {
      window.cancelAnimationFrame(focusRaf);
      html.style.overflow = prevOverflow;
      unlockScroll("mobile-nav");
      window.removeEventListener("keydown", onKeyDown);
      desktopMq?.removeEventListener?.("change", onDesktopMatch);
    };
  }, [mobileOpen, lockScroll, unlockScroll, closeMobileDrawer]);

  const handleSectionNavigation = useCallback(
    (sectionId: string) => {
      if (isHome && smoothScrollEnabled) {
        smoothScrollToSection(sectionId);
      } else {
        navigateToHomeSection(sectionId, pathname, router);
      }
    },
    [isHome, smoothScrollEnabled, smoothScrollToSection, pathname, router]
  );

  const contactLabel = lang === "vi" ? "Liên hệ" : "Contact";
  const termsLabel =
    lang === "vi" ? "Điều khoản & Chính sách" : "Commission Terms & Policy";
  const legalLabel = lang === "vi" ? "Thông tin pháp lý" : "Legal Notice";
  const toggleMenuLabel = mobileOpen
    ? lang === "vi"
      ? "Đóng menu"
      : "Close menu"
    : lang === "vi"
    ? "Mở menu"
    : "Open menu";
  const slotBadgeText = commissionOpen
    ? lang === "vi"
      ? "Mở slot"
      : "Open"
    : lang === "vi"
    ? "Hẹn slot"
    : "Waitlist";

  return (
    <>
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: isReducedMotion ? 0.01 : 0.25 }}
            onClick={() => closeMobileDrawer(true)}
            className="fixed inset-0 z-40 backdrop-blur-[2px] lg:hidden bg-ink/25 dark:bg-black/60"
          />
        )}
      </AnimatePresence>

      <motion.header
        initial={false}
        animate={
          navStage === "waiting" && !isReducedMotion
            ? { opacity: 0.001, y: -24 }
            : { opacity: 1, y: 0 }
        }
        transition={{
          duration: navStage === "enter" && !isReducedMotion ? 0.65 : 0,
          ease: EASE,
        }}
        className="fixed top-3.5 sm:top-4 lg:top-6 left-0 right-0 z-50 flex justify-center px-4 sm:px-5 lg:px-6 pointer-events-none"
      >
        <nav
          aria-label={lang === "vi" ? "Điều hướng chính" : "Main navigation"}
          className={cn(
            "w-full overflow-visible pointer-events-auto sticker-surface-card border-2 border-[var(--sticker-edge)] shadow-[4px_4px_0_var(--sticker-shadow)] transition-[max-width,background-color,border-color,box-shadow,border-radius] duration-500 ease-studio",
            mobileOpen ? "rounded-[28px] lg:rounded-full" : "rounded-full",
            scrolled ? "lg:max-w-[1140px]" : "lg:max-w-[1328px]"
          )}
        >
          <div className="flex items-center justify-between h-[64px] sm:h-[68px] lg:h-[78px] px-3 sm:px-4 lg:px-5 xl:px-6 gap-1.5 sm:gap-3 lg:gap-4">
            <div className="flex items-center gap-3 lg:flex-initial xl:flex-1">
              <Link
                href="/"
                onClick={(e) => {
                  closeMobileDrawer(false);
                  if (!isModifiedClick(e)) {
                    e.preventDefault();
                    handleSectionNavigation("top");
                  }
                }}
                className={cn(
                  "inline-flex items-center justify-center rounded-xl overflow-hidden relative shrink-0",
                  FOCUS_RING
                )}
              >
                <img
                  src="/images/logo-navbar.webp"
                  alt="FluffNii"
                  width={160}
                  height={160}
                  className="h-[42px] md:h-[46px] lg:h-[52px] w-auto object-contain transition-[filter] duration-300 dark:brightness-0 dark:invert dark:opacity-95"
                />
              </Link>

              {commissionStatusLoaded && typeof commissionOpen === "boolean" && (
                <Link
                  href="/#contact"
                  onClick={(e) => {
                    if (!isModifiedClick(e)) {
                      e.preventDefault();
                      handleSectionNavigation("contact");
                    }
                  }}
                  className={cn(
                    "hidden xl:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-eyebrow transition-colors",
                    commissionOpen
                      ? "bg-[var(--sticker-butter)] border-[var(--sticker-edge)] text-[var(--sticker-ink)] hover:bg-[var(--sticker-paper-3)]"
                      : "bg-[var(--sticker-paper-2)] border-[var(--sticker-edge)] text-[var(--sticker-ink-2)] hover:bg-[var(--sticker-paper-3)]",
                    FOCUS_RING
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "w-1.5 h-1.5 rounded-full shrink-0",
                      commissionOpen
                        ? "bg-green-600 dark:bg-green-400"
                        : "bg-[var(--sticker-muted)]"
                    )}
                  />
                  <span>{slotBadgeText}</span>
                </Link>
              )}
            </div>

            <div className="hidden lg:flex items-center gap-3 xl:gap-6">
              {NAV_LINKS.map((item, index) => {
                const isRouteActive =
                  !item.sectionId &&
                  item.href.startsWith("/") &&
                  pathname === item.href;
                const isHomeSectionActive =
                  isHome &&
                  Boolean(item.sectionId) &&
                  activeHomeSection === item.sectionId;
                const isActive = isRouteActive || isHomeSectionActive;
                const text = item.label[lang];
                const targetHref = item.sectionId ? `/#${item.sectionId}` : item.href;

                return (
                  <Link
                    key={item.sectionId ? `nav-${item.sectionId}` : item.href}
                    href={targetHref}
                    aria-current={isRouteActive ? "page" : undefined}
                    onClick={(e) => {
                      if (item.sectionId && !isModifiedClick(e)) {
                        e.preventDefault();
                        handleSectionNavigation(item.sectionId);
                      } else if (
                        !item.sectionId &&
                        item.href === "/accessories" &&
                        pathname !== "/accessories" &&
                        !isModifiedClick(e)
                      ) {
                        e.preventDefault();
                        requestCatRouteTransition("/accessories", router);
                      }
                    }}
                    className={cn(
                      "relative group inline-flex items-center font-sans text-[15px] font-semibold tracking-[-0.01em] py-1.5 px-1 rounded-md whitespace-nowrap text-[var(--sticker-ink)]",
                      FOCUS_RING
                    )}
                  >
                    <span
                      className={`u267-sw${swapSuffix}`}
                      style={{ ["--u267-d" as string]: `${index * 18}ms` }}
                    >
                      <span>
                        <span className="relative block overflow-hidden h-[1.35em] leading-[1.35]">
                          <span className="block transition-transform duration-[420ms] ease-studio translate-y-0 group-hover:-translate-y-full">
                            {text}
                          </span>
                          <span
                            aria-hidden="true"
                            className="block absolute left-0 top-full w-full transition-transform duration-[420ms] ease-studio translate-y-0 group-hover:-translate-y-full text-[var(--sticker-accent)]"
                          >
                            {text}
                          </span>
                        </span>
                      </span>
                    </span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="block absolute left-1 right-1 bottom-0.5 h-[2px] rounded-full bg-[var(--sticker-accent)]"
                      />
                    )}
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 lg:flex-initial xl:flex-1">
              <LucianLanguageSwitch />

              <CircularRevealToggle />

              <SakugaSoundToggle />

              <div
                className={`hidden lg:block u267-cta${swapSuffix}`}
                style={{ ["--u267-d" as string]: `${NAV_LINKS.length * 18}ms` }}
              >
                <MagneticButton strength={0.14} innerStrength={0.06}>
                  <Bouton
                    title={contactLabel}
                    href="/#contact"
                    variant="primary"
                    onClick={(e) => {
                      if (!isModifiedClick(e)) {
                        e.preventDefault();
                        handleSectionNavigation("contact");
                      }
                    }}
                  />
                </MagneticButton>
              </div>

              <button
                ref={hamburgerBtnRef}
                type="button"
                aria-label={toggleMenuLabel}
                aria-expanded={mobileOpen}
                aria-controls={MOBILE_DRAWER_ID}
                onClick={() => {
                  if (mobileOpen) {
                    closeMobileDrawer(true);
                  } else {
                    openMobileDrawer();
                  }
                }}
                className={cn(
                  "lg:hidden flex items-center justify-center w-[42px] h-[42px] sm:w-11 sm:h-11 rounded-full border-2 border-[var(--sticker-edge)] shadow-[2px_2px_0_var(--sticker-shadow)] active:scale-95 transition-transform shrink-0 cursor-pointer bg-[var(--sticker-accent)] text-[var(--sticker-accent-ink)]",
                  FOCUS_RING
                )}
              >
                {mobileOpen ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Menu className="w-5 h-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                ref={drawerRef}
                id={MOBILE_DRAWER_ID}
                role="dialog"
                aria-modal="true"
                aria-label={lang === "vi" ? "Menu điều hướng" : "Navigation menu"}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{
                  duration: isReducedMotion ? 0.05 : 0.35,
                  ease: EASE,
                }}
                className="lg:hidden overflow-x-hidden overflow-y-auto px-5 sm:px-6 pb-6 pt-2 flex flex-col gap-2.5 max-h-[calc(100dvh-100px)]"
              >
                {NAV_LINKS.map((item, index) => {
                  const isActive =
                    !item.sectionId &&
                    item.href.startsWith("/") &&
                    pathname === item.href;
                  const targetHref = item.sectionId ? `/#${item.sectionId}` : item.href;
                  return (
                    <Link
                      key={item.sectionId ? `mobile-${item.sectionId}` : item.href}
                      href={targetHref}
                      aria-current={isActive ? "page" : undefined}
                      onClick={(e) => {
                        closeMobileDrawer(false);
                        if (item.sectionId && !isModifiedClick(e)) {
                          e.preventDefault();
                          handleSectionNavigation(item.sectionId);
                        } else if (
                          !item.sectionId &&
                          item.href === "/accessories" &&
                          pathname !== "/accessories" &&
                          !isModifiedClick(e)
                        ) {
                          e.preventDefault();
                          requestCatRouteTransition("/accessories", router);
                        }
                      }}
                      className={cn(
                        "font-display font-normal text-[24px] sm:text-[30px] leading-[1.16] vi:leading-[1.26] tracking-[-0.01em] vi:tracking-normal rounded-md transition-opacity hover:opacity-70 min-h-[44px] flex items-center py-1",
                        FOCUS_RING,
                        isActive
                          ? "text-[var(--sticker-accent)]"
                          : "text-[var(--sticker-ink)]"
                      )}
                    >
                      <span
                        className={`u267-sw${swapSuffix}`}
                        style={{ ["--u267-d" as string]: `${index * 18}ms` }}
                      >
                        <span
                          className={
                            isActive
                              ? "underline underline-offset-4 decoration-[var(--sticker-accent)]/60 pb-1"
                              : undefined
                          }
                        >
                          {item.label[lang]}
                        </span>
                      </span>
                    </Link>
                  );
                })}
                <div className="pt-2 flex flex-col gap-3">
                  <div
                    className={`u267-cta${swapSuffix}`}
                    style={{
                      ["--u267-d" as string]: `${NAV_LINKS.length * 18}ms`,
                    }}
                  >
                    <Bouton
                      title={contactLabel}
                      href="/#contact"
                      variant="primary"
                      fullWidth
                      onClick={(e) => {
                        closeMobileDrawer(false);
                        if (!isModifiedClick(e)) {
                          e.preventDefault();
                          handleSectionNavigation("contact");
                        }
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                    <Link
                      href="/terms"
                      onClick={() => closeMobileDrawer(false)}
                      className={cn(
                        "font-mono text-[11px] uppercase tracking-eyebrow px-3 py-2 min-h-[44px] inline-flex items-center rounded-md text-[var(--sticker-ink-2)] hover:text-[var(--sticker-ink)]",
                        FOCUS_RING
                      )}
                    >
                      <span
                        className={`u267-sw${swapSuffix}`}
                        style={{
                          ["--u267-d" as string]: `${NAV_LINKS.length * 18}ms`,
                        }}
                      >
                        <span className="underline underline-offset-4 py-[3px]">
                          {termsLabel}
                        </span>
                      </span>
                    </Link>
                    <Link
                      href="/mentions-legales"
                      onClick={() => closeMobileDrawer(false)}
                      className={cn(
                        "font-mono text-[11px] uppercase tracking-eyebrow px-3 py-2 min-h-[44px] inline-flex items-center rounded-md text-[var(--sticker-ink-2)] hover:text-[var(--sticker-ink)]",
                        FOCUS_RING
                      )}
                    >
                      <span className="underline underline-offset-4 py-[3px]">
                        {legalLabel}
                      </span>
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </nav>
      </motion.header>
    </>
  );
}
