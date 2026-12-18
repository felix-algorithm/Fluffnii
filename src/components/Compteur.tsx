"use client";

import React, { useEffect, useRef, useState } from "react";
import { useInView, animate } from "framer-motion";
import { useDeviceTier } from "@/lib/deviceTier";
import { EASE } from "@/lib/motionTokens";

interface CompteurProps {
  valeur?: number;
  prefixe?: string;
  suffixe?: string;
  duree?: number;
  couleur?: string;
  taille?: number;
}

export default function Compteur({
  valeur = 5000,
  prefixe = "+",
  suffixe = "",
  duree = 1.8,
  couleur,
  taille = 72,
}: CompteurProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-15% 0px" });
  const { isReducedMotion } = useDeviceTier();
  const [affiche, setAffiche] = useState(valeur);
  const animatedRef = useRef(false);

  useEffect(() => {
    animatedRef.current = false;
    setAffiche(valeur);
  }, [valeur]);

  useEffect(() => {
    if (isReducedMotion) {
      setAffiche(valeur);
      return;
    }
    if (!inView || animatedRef.current) return;
    animatedRef.current = true;
    const ctrl = animate(0, valeur, {
      duration: duree,
      ease: EASE,
      onUpdate: (v) => setAffiche(Math.round(v)),
    });
    return () => ctrl.stop();
  }, [inView, valeur, duree, isReducedMotion]);

  return (
    <div
      ref={ref}
      className="font-sans font-semibold select-none text-fg"
      style={{
        fontSize: `clamp(${Math.max(48, Math.round(taille * 0.67))}px, 5.2vw, ${taille}px)`,
        lineHeight: 1.05,
        letterSpacing: "-0.02em",
        ...(couleur ? { color: couleur } : {}),
        fontVariantNumeric: "tabular-nums lining-nums",
      }}
    >
      {prefixe}
      {affiche}
      {suffixe}
    </div>
  );
}
