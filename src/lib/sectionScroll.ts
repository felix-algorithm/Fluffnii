import type React from "react";
import { INTRO_SEEN_KEY } from "@/lib/motionTokens";

const PENDING_SECTION_KEY = "fluffnii-scroll-target";
export const CAT_ROUTE_START_EVENT = "fluffnii:route-start";

export interface RouterLike {
  push: (href: string, options?: { scroll?: boolean }) => void;
}

export interface CatRouteStartDetail {
  targetHref: string;
  toPathname: string;
  fromPathname: string;
  sectionId?: string;
  navigate: () => void;
}

export function extractHomeSection(href?: string): string | null {
  if (!href) return null;
  const match = href.match(/^\/?#([a-zA-Z0-9_-]+)$/);
  return match ? match[1] : null;
}

export function isModifiedClick(e: React.MouseEvent): boolean {
  return e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
}

export function clearUrlHash() {
  if (typeof window === "undefined") return;
  if (window.location.hash) {
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`
    );
  }
}

export function stripUrlQueryParam(name: string) {
  if (typeof window === "undefined" || !window.location.search) return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(name)) return;
    url.searchParams.delete(name);
    const search = url.searchParams.toString();
    const nextUrl = `${url.pathname}${search ? `?${search}` : ""}${url.hash}`;
    window.history.replaceState(window.history.state, "", nextUrl);
  } catch {
    // Ignore malformed URLs in restricted environments.
  }
}

export function scrollCurrentPageToTop(reducedMotion?: boolean) {
  if (typeof window === "undefined") return;
  const reduced =
    reducedMotion ??
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ??
    false;
  window.scrollTo({
    top: 0,
    behavior: reduced ? "auto" : "smooth",
  });
  clearUrlHash();
}

export function scrollToSection(sectionId: string, immediate = false) {
  if (typeof window === "undefined") return;
  const reduced =
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  const behavior: ScrollBehavior = immediate || reduced ? "auto" : "smooth";

  if (sectionId === "top") {
    window.scrollTo({ top: 0, behavior });
  } else {
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior, block: "start" });
    }
  }

  clearUrlHash();
}

function setPendingSection(sectionId: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(PENDING_SECTION_KEY, sectionId);
    window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

/**
 * Triggers the 0ms pre-navigation cat transition curtain when crossing routes,
 * falling back cleanly to `router.push` if reduced-motion is active or the
 * transition host is unavailable.
 */
export function requestCatRouteTransition(
  targetHref: string,
  router: RouterLike,
  options?: { scroll?: boolean; sectionId?: string }
) {
  if (typeof window === "undefined") {
    router.push(targetHref);
    return;
  }

  const toPathname = targetHref.split(/[?#]/)[0] || "/";
  if (options?.sectionId) {
    setPendingSection(options.sectionId);
  } else if (toPathname === "/") {
    try {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      // Ignore restricted storage errors
    }
  }

  const navOptions = options?.scroll === false ? { scroll: false } : undefined;
  const performPush = () => router.push(targetHref, navOptions);

  const reduced =
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  const hasHost = Boolean(
    document.querySelector('[data-cat-route-transition="true"]')
  );

  if (reduced || !hasHost || toPathname === window.location.pathname) {
    performPush();
    return;
  }

  const ev = new CustomEvent<CatRouteStartDetail>(CAT_ROUTE_START_EVENT, {
    cancelable: true,
    detail: {
      targetHref,
      toPathname,
      fromPathname: window.location.pathname,
      sectionId: options?.sectionId,
      navigate: performPush,
    },
  });

  window.dispatchEvent(ev);
  if (!ev.defaultPrevented) {
    performPush();
  }
}

export function navigateToHomeSection(
  sectionId: string,
  pathname: string | null,
  router: RouterLike
) {
  if (pathname === "/") {
    scrollToSection(sectionId);
    return;
  }
  requestCatRouteTransition("/", router, {
    scroll: sectionId !== "top",
    sectionId,
  });
}

export function consumePendingSection(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const pending = window.sessionStorage.getItem(PENDING_SECTION_KEY);
    if (pending) {
      window.sessionStorage.removeItem(PENDING_SECTION_KEY);
      return pending;
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return null;
}
