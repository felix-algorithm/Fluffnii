"use client";

import { useSyncExternalStore } from "react";

export type DeviceTier = "high" | "mid" | "low" | "reduced-motion";

export interface DeviceCapabilities {
  tier: DeviceTier;
  dpr: number;
  isLowPerf: boolean;
  isTouch: boolean;
  isReducedMotion: boolean;
  enableCustomCursor: boolean;
  enableSmoothScroll: boolean;
  enableParticles: boolean;
}

const SSR_DEFAULT_CAPABILITIES: DeviceCapabilities = {
  tier: "mid",
  dpr: 1,
  isLowPerf: false,
  isTouch: false,
  isReducedMotion: false,
  enableCustomCursor: false,
  enableSmoothScroll: false,
  enableParticles: true,
};

let cachedSnapshot: DeviceCapabilities | null = null;
const listeners = new Set<() => void>();
let envCleanup: (() => void) | null = null;

function snapshotsEqual(a: DeviceCapabilities, b: DeviceCapabilities): boolean {
  return (
    a.tier === b.tier &&
    a.dpr === b.dpr &&
    a.isLowPerf === b.isLowPerf &&
    a.isTouch === b.isTouch &&
    a.isReducedMotion === b.isReducedMotion &&
    a.enableCustomCursor === b.enableCustomCursor &&
    a.enableSmoothScroll === b.enableSmoothScroll &&
    a.enableParticles === b.enableParticles
  );
}

function computeCapabilities(): DeviceCapabilities {
  if (typeof window === "undefined") {
    return SSR_DEFAULT_CAPABILITIES;
  }

  const isReducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  const isCoarsePointer =
    window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  const hasFinePointer =
    window.matchMedia?.("(pointer: fine)")?.matches ?? !isCoarsePointer;
  const viewportWidth = window.innerWidth || 1280;
  const isTouch =
    isCoarsePointer ||
    ((navigator.maxTouchPoints ?? 0) > 0 && viewportWidth < 1024);

  if (isReducedMotion) {
    return {
      tier: "reduced-motion",
      dpr: 1,
      isLowPerf: true,
      isTouch,
      isReducedMotion: true,
      enableCustomCursor: false,
      enableSmoothScroll: false,
      enableParticles: false,
    };
  }

  const cores = navigator.hardwareConcurrency ?? 4;
  const navWithExtras = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const memory = navWithExtras.deviceMemory ?? 4;
  const saveData = navWithExtras.connection?.saveData ?? false;
  const rawDpr = window.devicePixelRatio || 1;

  let tier: "high" | "mid" | "low";
  if (saveData || cores <= 2 || memory <= 2) {
    tier = "low";
  } else if (isTouch || viewportWidth < 768 || cores <= 4 || memory <= 4) {
    tier = "mid";
  } else {
    tier = "high";
  }

  const enableCustomCursor =
    hasFinePointer && !isTouch && viewportWidth >= 1024;
  const enableSmoothScroll = !isTouch && tier !== "low";

  if (tier === "high") {
    return {
      tier: "high",
      dpr: Math.min(rawDpr, 2),
      isLowPerf: false,
      isTouch,
      isReducedMotion: false,
      enableCustomCursor,
      enableSmoothScroll,
      enableParticles: true,
    };
  }

  if (tier === "mid") {
    return {
      tier: "mid",
      dpr: Math.min(rawDpr, 1.5),
      isLowPerf: false,
      isTouch,
      isReducedMotion: false,
      enableCustomCursor,
      enableSmoothScroll,
      enableParticles: true,
    };
  }

  return {
    tier: "low",
    dpr: 1,
    isLowPerf: true,
    isTouch,
    isReducedMotion: false,
    enableCustomCursor: false,
    enableSmoothScroll: false,
    enableParticles: false,
  };
}

function getClientSnapshot(): DeviceCapabilities {
  if (typeof window === "undefined") {
    return SSR_DEFAULT_CAPABILITIES;
  }
  const next = computeCapabilities();
  if (cachedSnapshot && snapshotsEqual(cachedSnapshot, next)) {
    return cachedSnapshot;
  }
  cachedSnapshot = next;
  return cachedSnapshot;
}

function getServerSnapshot(): DeviceCapabilities {
  return SSR_DEFAULT_CAPABILITIES;
}

function notifyListenersIfChanged() {
  const prev = cachedSnapshot;
  const next = getClientSnapshot();
  if (!prev || prev !== next) {
    listeners.forEach((cb) => cb());
  }
}

function stopEnvListeners() {
  envCleanup?.();
  envCleanup = null;
}

function startEnvListenersIfNeeded() {
  if (typeof window === "undefined" || envCleanup || listeners.size === 0) {
    return;
  }

  const reducedMq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const coarseMq = window.matchMedia?.("(pointer: coarse)");
  const fineMq = window.matchMedia?.("(pointer: fine)");

  let resizeTimer = 0;
  const onEnvChange = () => {
    notifyListenersIfChanged();
  };
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(onEnvChange, 120);
  };

  reducedMq?.addEventListener?.("change", onEnvChange);
  coarseMq?.addEventListener?.("change", onEnvChange);
  fineMq?.addEventListener?.("change", onEnvChange);
  window.addEventListener("resize", onResize, { passive: true });

  envCleanup = () => {
    window.clearTimeout(resizeTimer);
    reducedMq?.removeEventListener?.("change", onEnvChange);
    coarseMq?.removeEventListener?.("change", onEnvChange);
    fineMq?.removeEventListener?.("change", onEnvChange);
    window.removeEventListener("resize", onResize);
  };
}

/**
 * Returns the current hardware, pointer, and reduced-motion capabilities without creating a WebGL context or rAF probe.
 */
export function getDeviceCapabilities(): DeviceCapabilities {
  return getClientSnapshot();
}

/**
 * Subscribes a non-React listener to media-query and viewport capability changes.
 */
export function subscribeDeviceTier(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  listeners.add(listener);
  startEnvListenersIfNeeded();

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stopEnvListeners();
    }
  };
}

/**
 * Subscribes React components to device tier, pointer modality, and reduced-motion preferences via useSyncExternalStore.
 */
export function useDeviceTier(): DeviceCapabilities {
  return useSyncExternalStore(
    subscribeDeviceTier,
    getClientSnapshot,
    getServerSnapshot
  );
}
