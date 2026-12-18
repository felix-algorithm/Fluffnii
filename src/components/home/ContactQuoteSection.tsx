"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Check, Copy, ExternalLink, Info, Mail } from "lucide-react";
import ScrollWordReveal from "@/components/motion/ScrollWordReveal";
import MagneticButton from "@/components/motion/MagneticButton";
import {
  CountryPhoneField209,
  LucianContactInput,
  LucianContactTextarea,
} from "@/components/LucianContactFields";
import { useDeviceTier } from "@/lib/deviceTier";
import {
  EASE,
  EYEBROW_CLASS,
  VIEWPORT,
  getChapterDisplayNum,
} from "@/lib/motionTokens";
import { useSmoothScroll } from "@/lib/smoothScroll";
import {
  localizeCommissionNote,
  type ContactErrorCode,
  type HomeLocaleCopy,
} from "@/lib/homeCopy";
import { clearUrlHash, stripUrlQueryParam } from "@/lib/sectionScroll";
import {
  BODY_DTD_OPTIONS,
  EMAIL_REGEX,
  isValidHttpUrl,
} from "@/lib/siteConfig";
import {
  fireSakugaCheckbox,
  fireSakugaCopy,
  fireSakugaCtaHover,
  fireSakugaEmailClick,
  fireSakugaEmailHover,
  fireSakugaPrimarySplashHover,
  fireSakugaSocialCardClick,
  fireSakugaSocialCardHover,
  fireSakugaSubmitSuccess,
  isSakugaHoverPointer,
  type SakugaSocialKind,
} from "@/lib/sakuga";
import type { Lang } from "@/components/LanguageProvider";
import { cn } from "@/lib/cn";

interface SubmittedSummary {
  name: string;
  species: string;
  email: string;
  commissionTypes: string[];
  isWaitlist: boolean;
}

const CONTACT_DRAFT_KEY = "fluffnii-contact-draft";
const MAX_ADDONS_PARAM_LENGTH = 1500;
const RECAPTCHA_SITE_KEY =
  process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() || "";
const HAS_RECAPTCHA_SITE_KEY = Boolean(
  RECAPTCHA_SITE_KEY && !RECAPTCHA_SITE_KEY.startsWith("your_")
);
const RECAPTCHA_ACTION = "contact_quote";

const FORM_LABEL_CLASS =
  "font-mono text-[11px] md:text-xs desktop:text-[13px] uppercase tracking-eyebrow text-[var(--sticker-ink-2)]";

const isNameValid = (value: string) => value.trim().length >= 2;
const isSpeciesValid = (value: string) => value.trim().length >= 2;
const isNotesValid = (value: string) => value.trim().length >= 4;

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (
        siteKey: string,
        options: { action: string }
      ) => Promise<string>;
    };
  }
}

let recaptchaScriptPromise: Promise<void> | null = null;

function ensureRecaptchaScript(siteKey: string): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("RECAPTCHA_NO_WINDOW"));
  }
  if (window.grecaptcha && typeof window.grecaptcha.ready === "function") {
    return Promise.resolve();
  }
  if (recaptchaScriptPromise) {
    return recaptchaScriptPromise;
  }

  recaptchaScriptPromise = new Promise<void>((resolve, reject) => {
    const src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(
      siteKey
    )}`;
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-recaptcha-v3="true"]'
    );
    if (existing) {
      if (window.grecaptcha && typeof window.grecaptcha.ready === "function") {
        resolve();
        return;
      }
      const onLoad = () => resolve();
      const onError = () => {
        recaptchaScriptPromise = null;
        existing.remove();
        reject(new Error("RECAPTCHA_SCRIPT_ERROR"));
      };
      existing.addEventListener("load", onLoad, { once: true });
      existing.addEventListener("error", onError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.defer = true;
    script.setAttribute("data-recaptcha-v3", "true");
    script.onload = () => resolve();
    script.onerror = () => {
      recaptchaScriptPromise = null;
      script.remove();
      reject(new Error("RECAPTCHA_SCRIPT_ERROR"));
    };
    document.head.appendChild(script);
  });

  return recaptchaScriptPromise;
}

function executeRecaptchaV3(siteKey: string, action: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      recaptchaScriptPromise = null;
      document
        .querySelectorAll<HTMLScriptElement>('script[data-recaptcha-v3="true"]')
        .forEach((node) => node.remove());
      reject(new Error("RECAPTCHA_TIMEOUT"));
    }, 10000);

    ensureRecaptchaScript(siteKey)
      .then(() => {
        const grecaptcha = window.grecaptcha;
        if (!grecaptcha || typeof grecaptcha.ready !== "function") {
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            reject(new Error("RECAPTCHA_NOT_READY"));
          }
          return;
        }
        grecaptcha.ready(() => {
          grecaptcha
            .execute(siteKey, { action })
            .then((token) => {
              if (settled) return;
              settled = true;
              window.clearTimeout(timer);
              resolve(typeof token === "string" ? token.trim() : "");
            })
            .catch((err) => {
              if (settled) return;
              settled = true;
              window.clearTimeout(timer);
              reject(err);
            });
        });
      })
      .catch((err) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        reject(err);
      });
  });
}

function getChannelSakugaMeta(
  href: string,
  label: string
):
  | { isEmail: true }
  | { isEmail: false; kind: SakugaSocialKind; accent: string } {
  const lowerHref = href.toLowerCase();
  const lowerLabel = label.toLowerCase();
  if (lowerHref.startsWith("mailto:") || lowerLabel.includes("email")) {
    return { isEmail: true };
  }
  if (lowerHref.includes("discord") || lowerLabel.includes("discord")) {
    return { isEmail: false, kind: "discord", accent: "#8f8df7" };
  }
  if (lowerHref.includes("bsky") || lowerLabel.includes("bluesky")) {
    return { isEmail: false, kind: "bluesky", accent: "#0ea5e9" };
  }
  if (lowerHref.includes("facebook") || lowerLabel.includes("facebook")) {
    return { isEmail: false, kind: "facebook", accent: "#60a5fa" };
  }
  if (lowerHref.includes("instagram") || lowerLabel.includes("instagram")) {
    return { isEmail: false, kind: "barq", accent: "#ff5fa8" };
  }
  if (lowerHref.includes("barq") || lowerLabel.includes("barq")) {
    return { isEmail: false, kind: "barq", accent: "#fb923c" };
  }
  return { isEmail: false, kind: "twitter", accent: "#38bdf8" };
}

export interface ContactQuoteSectionProps {
  copy: HomeLocaleCopy;
  lang: Lang;
  commissionStatus: {
    open: boolean;
    note: string;
    noteVi: string;
    loaded: boolean;
  };
  selectedParts: string[];
  onChangeSelectedParts: React.Dispatch<React.SetStateAction<string[]>>;
}

function ContactQuoteSection({
  copy,
  lang,
  commissionStatus,
  selectedParts,
  onChangeSelectedParts,
}: ContactQuoteSectionProps) {
  const isVi = lang === "vi";
  const { tier, isTouch, isReducedMotion } = useDeviceTier();
  const isLowPerf = tier === "low" || tier === "reduced-motion" || isReducedMotion;
  const { scrollTo, scrollToSection, refresh } = useSmoothScroll();
  const lastPointerRef = useRef<{ x: number; y: number; t: number }>({
    x: 0,
    y: 0,
    t: 0,
  });

  const handleSectionPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    lastPointerRef.current = {
      x: e.clientX,
      y: e.clientY,
      t: performance.now(),
    };
  };

  const getEntrySpeed = (e: React.PointerEvent<HTMLElement>) => {
    if (isLowPerf) return 0;
    const last = lastPointerRef.current;
    const dt = performance.now() - last.t;
    return last.t > 0 && dt > 0 && dt < 120
      ? (Math.hypot(e.clientX - last.x, e.clientY - last.y) / dt) * 1000
      : 0;
  };

  const [nameValue, setNameValue] = useState("");
  const [speciesValue, setSpeciesValue] = useState("");
  const [emailValue, setEmailValue] = useState("");
  const [phoneValue, setPhoneValue] = useState("");
  const [facebookValue, setFacebookValue] = useState("");
  const [refLinkValue, setRefLinkValue] = useState("");
  const [notesValue, setNotesValue] = useState("");
  const [websiteTrap, setWebsiteTrap] = useState("");

  const [formState, setFormState] = useState<"idle" | "sending" | "sent">(
    "idle"
  );
  const [recaptchaRunning, setRecaptchaRunning] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [partsError, setPartsError] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] =
    useState<SubmittedSummary | null>(null);
  const [copiedErrorText, setCopiedErrorText] = useState(false);
  const [copyFallbackText, setCopyFallbackText] = useState<string | null>(null);
  const [showContactValidation, setShowContactValidation] = useState(false);

  const draftHydratedRef = useRef(false);
  const hydrationStartedRef = useRef(false);
  const onChangeSelectedPartsRef = useRef(onChangeSelectedParts);
  onChangeSelectedPartsRef.current = onChangeSelectedParts;
  const scrollToRef = useRef(scrollTo);
  scrollToRef.current = scrollTo;
  const scrollToSectionRef = useRef(scrollToSection);
  scrollToSectionRef.current = scrollToSection;
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const isSubmittingRef = useRef(false);
  const startedAtRef = useRef<number>(Date.now());
  const nameInputRef = useRef<HTMLInputElement>(null);
  const speciesInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const refLinkInputRef = useRef<HTMLInputElement>(null);
  const notesInputRef = useRef<HTMLTextAreaElement>(null);
  const partsGroupRef = useRef<HTMLDivElement>(null);
  const confirmBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (formState !== "sent" || !submittedSummary) return;
    const rafId = window.requestAnimationFrame(() => {
      refreshRef.current();
      if (confirmBoxRef.current) {
        scrollToRef.current(confirmBoxRef.current, {
          offset: -128,
          immediate: true,
        });
      }
    });
    const timer = window.setTimeout(() => {
      fireSakugaSubmitSuccess(confirmBoxRef.current);
    }, 110);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [formState, submittedSummary]);

  useEffect(() => {
    if (!HAS_RECAPTCHA_SITE_KEY || typeof window === "undefined") return;
    ensureRecaptchaScript(RECAPTCHA_SITE_KEY).catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || hydrationStartedRef.current) return;
    hydrationStartedRef.current = true;

    let restoredNotes = "";
    try {
      const rawDraft = window.sessionStorage.getItem(CONTACT_DRAFT_KEY);
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft) as Partial<{
          name: string;
          species: string;
          email: string;
          phone: string;
          facebook: string;
          refLink: string;
          message: string;
          selectedParts: string[];
        }>;
        if (typeof parsed.name === "string") setNameValue(parsed.name);
        if (typeof parsed.species === "string") setSpeciesValue(parsed.species);
        if (typeof parsed.email === "string") setEmailValue(parsed.email);
        if (typeof parsed.phone === "string") setPhoneValue(parsed.phone);
        if (typeof parsed.facebook === "string")
          setFacebookValue(parsed.facebook);
        if (typeof parsed.refLink === "string") setRefLinkValue(parsed.refLink);
        if (typeof parsed.message === "string") {
          restoredNotes = parsed.message;
          setNotesValue(parsed.message);
        }
        if (Array.isArray(parsed.selectedParts)) {
          const validParts = parsed.selectedParts.filter(
            (v): v is string => typeof v === "string"
          );
          if (validParts.length > 0) {
            onChangeSelectedPartsRef.current((prev) =>
              prev.length > 0 ? prev : validParts
            );
          }
        }
      }
    } catch {
    }

    const params = new URLSearchParams(window.location.search);
    const rawAddonsParam = params.get("addons")?.trim();
    if (rawAddonsParam) {
      const addonsParam = rawAddonsParam
        .slice(0, MAX_ADDONS_PARAM_LENGTH)
        .trim();
      if (addonsParam && !restoredNotes.includes(addonsParam)) {
        const nextNotes = restoredNotes
          ? `${restoredNotes}\n\n${addonsParam}`
          : addonsParam;
        setNotesValue(nextNotes);
      }
      stripUrlQueryParam("addons");
      window.setTimeout(() => {
        scrollToSectionRef.current("contact");
        clearUrlHash();
      }, 120);
    }

    draftHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!draftHydratedRef.current || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        CONTACT_DRAFT_KEY,
        JSON.stringify({
          name: nameValue,
          species: speciesValue,
          email: emailValue,
          phone: phoneValue,
          facebook: facebookValue,
          refLink: refLinkValue,
          message: notesValue,
          selectedParts,
        })
      );
    } catch {
    }
  }, [
    nameValue,
    speciesValue,
    emailValue,
    phoneValue,
    facebookValue,
    refLinkValue,
    notesValue,
    selectedParts,
  ]);

  useEffect(() => {
    if (formState === "sent" && selectedParts.length > 0) {
      setSubmittedSummary(null);
      setFormState("idle");
      setFormError(null);
      setPartsError(null);
    }
  }, [formState, selectedParts]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPickParts = (e: Event) => {
      const customEvent = e as CustomEvent<string[]>;
      if (Array.isArray(customEvent.detail) && customEvent.detail.length > 0) {
        setSubmittedSummary(null);
        setFormState("idle");
        setFormError(null);
        setPartsError(null);
        onChangeSelectedParts(customEvent.detail);
      }
    };
    window.addEventListener("fluffnii:pick-parts", onPickParts);
    return () => window.removeEventListener("fluffnii:pick-parts", onPickParts);
  }, [onChangeSelectedParts]);

  const togglePart = (part: string) => {
    setPartsError(null);
    setFormError(null);
    onChangeSelectedParts((prev) =>
      prev.includes(part) ? prev.filter((item) => item !== part) : [...prev, part]
    );
  };

  const hasDtdSelection = selectedParts.some((item) =>
    BODY_DTD_OPTIONS.has(item)
  );

  const buildPlainInquiryText = () => {
    const lines = isVi
      ? [
          `Tên / nickname: ${nameValue.trim() || "-"}`,
          `Loài nhân vật: ${speciesValue.trim() || "-"}`,
          `Email: ${emailValue.trim() || "-"}`,
          phoneValue.trim() ? `Số điện thoại: ${phoneValue.trim()}` : null,
          facebookValue.trim() ? `MXH / DM: ${facebookValue.trim()}` : null,
          `Link ref sheet: ${refLinkValue.trim() || "-"}`,
          `Loại đơn: ${selectedParts.join(", ") || "-"}`,
          `Ghi chú: ${notesValue.trim() || "-"}`,
        ]
      : [
          `Name / handle: ${nameValue.trim() || "-"}`,
          `Species: ${speciesValue.trim() || "-"}`,
          `Email: ${emailValue.trim() || "-"}`,
          phoneValue.trim() ? `Phone: ${phoneValue.trim()}` : null,
          facebookValue.trim() ? `Social / DM: ${facebookValue.trim()}` : null,
          `Ref link: ${refLinkValue.trim() || "-"}`,
          `Commission type: ${selectedParts.join(", ") || "-"}`,
          `Notes: ${notesValue.trim() || "-"}`,
        ];
    return lines.filter(Boolean).join("\n");
  };

  const handleCopyInquiry = async () => {
    const text = buildPlainInquiryText();
    setCopyFallbackText(null);
    setCopiedErrorText(false);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedErrorText(true);
      window.setTimeout(() => setCopiedErrorText(false), 2600);
    } catch {
      setCopyFallbackText(text);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmittingRef.current || formState === "sending") return;

    const trimmedName = nameValue.trim();
    const trimmedSpecies = speciesValue.trim();
    const trimmedEmail = emailValue.trim();
    const trimmedPhone = phoneValue.trim();
    const trimmedFacebook = facebookValue.trim();
    const trimmedRefLink = refLinkValue.trim();
    const trimmedNotes = notesValue.trim();

    setFormError(null);
    setPartsError(null);
    setCopyFallbackText(null);

    if (
      !trimmedName ||
      !trimmedSpecies ||
      !trimmedEmail ||
      !trimmedRefLink ||
      !trimmedNotes
    ) {
      setShowContactValidation(true);
      setFormError(copy.contactErrors.MISSING_FIELDS);
      if (!trimmedName) nameInputRef.current?.focus();
      else if (!trimmedSpecies) speciesInputRef.current?.focus();
      else if (!trimmedEmail) emailInputRef.current?.focus();
      else if (!trimmedRefLink) refLinkInputRef.current?.focus();
      else notesInputRef.current?.focus();
      return;
    }

    if (!isNameValid(trimmedName)) {
      setShowContactValidation(true);
      setFormError(
        isVi
          ? "Tên hoặc nickname cần ít nhất 2 ký tự."
          : "Please enter at least 2 characters for your name or handle."
      );
      nameInputRef.current?.focus();
      return;
    }

    if (!isSpeciesValid(trimmedSpecies)) {
      setShowContactValidation(true);
      setFormError(
        isVi
          ? "Loài nhân vật cần ít nhất 2 ký tự."
          : "Please enter at least 2 characters for your character's species."
      );
      speciesInputRef.current?.focus();
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setShowContactValidation(true);
      setFormError(copy.contactErrors.INVALID_EMAIL);
      emailInputRef.current?.focus();
      return;
    }

    if (!isValidHttpUrl(trimmedRefLink)) {
      setShowContactValidation(true);
      setFormError(
        isVi
          ? "Bạn dán giúp mình link ref sheet đầy đủ (bắt đầu bằng http:// hoặc https://) nhé."
          : "Please enter a valid ref sheet link starting with http:// or https://."
      );
      refLinkInputRef.current?.focus();
      return;
    }

    if (selectedParts.length === 0) {
      setPartsError(copy.contactErrors.MISSING_TYPES);
      setFormError(copy.contactErrors.MISSING_TYPES);
      partsGroupRef.current?.scrollIntoView({
        behavior: isReducedMotion ? "auto" : "smooth",
        block: "center",
      });
      return;
    }

    if (!isNotesValid(trimmedNotes)) {
      setShowContactValidation(true);
      setFormError(
        isVi
          ? "Ghi chú dự án cần ít nhất 4 ký tự."
          : "Please write at least 4 characters in your project notes."
      );
      notesInputRef.current?.focus();
      return;
    }

    isSubmittingRef.current = true;
    setFormState("sending");

    let recaptchaToken = "";
    if (HAS_RECAPTCHA_SITE_KEY) {
      setRecaptchaRunning(true);
      try {
        recaptchaToken = await executeRecaptchaV3(
          RECAPTCHA_SITE_KEY,
          RECAPTCHA_ACTION
        );
      } catch {
        recaptchaToken = "";
      }
      if (!recaptchaToken) {
        setFormError(copy.contactErrors.RECAPTCHA_FAILED);
        setFormState("idle");
        setRecaptchaRunning(false);
        isSubmittingRef.current = false;
        return;
      }
      setRecaptchaRunning(false);
    }

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          name: trimmedName,
          species: trimmedSpecies,
          email: trimmedEmail,
          phone: trimmedPhone,
          facebook: trimmedFacebook,
          refLink: trimmedRefLink,
          commissionTypes: selectedParts,
          message: trimmedNotes,
          lang,
          website: websiteTrap,
          startedAt: startedAtRef.current,
          recaptchaToken,
          recaptchaAction: RECAPTCHA_ACTION,
        }),
      });

      const result = (await res.json().catch(() => null)) as {
        ok?: boolean;
        isWaitlist?: boolean;
        errorCode?: ContactErrorCode;
      } | null;

      if (!res.ok || !result?.ok) {
        const code = result?.errorCode;
        const localizedMsg =
          (code && copy.contactErrors[code]) || copy.errorFallback;
        setFormError(localizedMsg);
        setFormState("idle");
        return;
      }

      setSubmittedSummary({
        name: trimmedName,
        species: trimmedSpecies,
        email: trimmedEmail,
        commissionTypes: [...selectedParts],
        isWaitlist: Boolean(result.isWaitlist),
      });
      setNameValue("");
      setSpeciesValue("");
      setEmailValue("");
      setPhoneValue("");
      setFacebookValue("");
      setRefLinkValue("");
      setNotesValue("");
      onChangeSelectedParts([]);
      setWebsiteTrap("");
      setShowContactValidation(false);
      setFormError(null);
      setPartsError(null);
      try {
        window.sessionStorage.removeItem(CONTACT_DRAFT_KEY);
      } catch {
      }
      setFormState("sent");
    } catch {
      setFormError(copy.errorNetwork);
      setFormState("idle");
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleResetAfterSubmit = () => {
    setSubmittedSummary(null);
    setFormState("idle");
    setShowContactValidation(false);
    setFormError(null);
    setPartsError(null);
    startedAtRef.current = Date.now();
  };

  const mailtoRecoveryHref = `mailto:FluffNii.furries@gmail.com?subject=${encodeURIComponent(
    copy.errorMailSubject
  )}&body=${encodeURIComponent(buildPlainInquiryText())}`;

  return (
    <section
      id="contact"
      onPointerMove={!isTouch && !isLowPerf ? handleSectionPointerMove : undefined}
      className="scroll-mt-24 w-full sticker-band-warm border-t-2 border-b-2 border-[var(--sticker-edge)] py-24 md:py-[140px] px-5 md:px-14"
    >
      <div className="max-w-[1328px] mx-auto">
        <motion.div
          initial={isLowPerf ? false : { opacity: 0.001, y: 12 }}
          animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
          whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
          viewport={isLowPerf ? undefined : VIEWPORT}
          transition={isLowPerf ? { duration: 0 } : { duration: 0.85, ease: EASE }}
          className="flex items-center justify-between mb-8"
        >
          <span className={EYEBROW_CLASS}>{copy.contactEyebrow}</span>
          <span className={EYEBROW_CLASS}>{getChapterDisplayNum("contact")}</span>
        </motion.div>

        <ScrollWordReveal
          text={copy.contactTitle}
          as="h2"
          className={cn(
            "font-display font-normal text-[var(--sticker-ink)] mb-10 md:mb-12",
            isVi
              ? "text-[32px] sm:text-[48px] lg:text-[68px] leading-[1.24] tracking-normal py-[0.06em]"
              : "text-[36px] sm:text-[56px] lg:text-[78px] leading-[1.08] tracking-[-0.01em]"
          )}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-12">
          {copy.quoteInfoPills.map((pill) => (
            <div
              key={pill.label}
              className="rounded-card-sm sticker-surface-card sticker-plate px-4 py-3.5 flex flex-col gap-1"
            >
              <span className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-accent)] font-bold">
                {pill.label}
              </span>
              <span className="font-sans font-medium text-sm leading-[1.45] text-[var(--sticker-ink-2)]">
                {pill.detail}
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-5 flex flex-col gap-8">
            <p className="font-sans font-medium text-[18px] md:text-[21px] desktop:text-[24px] leading-[1.38] tracking-[-0.01em] text-[var(--sticker-ink-2)] max-w-[520px]">
              {copy.contactIntro}
            </p>

            <div className="flex flex-col gap-3.5 pt-4 border-t-2 border-dashed border-[var(--sticker-rule)]">
              {copy.channels.map((channel) => {
                const channelMeta = getChannelSakugaMeta(
                  channel.href,
                  channel.label
                );
                return (
                  <a
                    key={channel.label}
                    href={channel.href}
                    target={channel.external ? "_blank" : undefined}
                    rel={channel.external ? "noopener noreferrer" : undefined}
                    onPointerEnter={(e) => {
                      if (!isSakugaHoverPointer(e)) return;
                      if (channelMeta.isEmail) {
                        fireSakugaEmailHover(e.currentTarget);
                      } else {
                        fireSakugaSocialCardHover(
                          e.currentTarget,
                          channelMeta.kind,
                          e.clientX,
                          getEntrySpeed(e),
                          channelMeta.accent
                        );
                      }
                    }}
                    onClick={(e) => {
                      if (channelMeta.isEmail) {
                        fireSakugaEmailClick(e.currentTarget);
                      } else {
                        fireSakugaSocialCardClick(
                          e.currentTarget,
                          channelMeta.kind,
                          channelMeta.accent
                        );
                      }
                    }}
                    className="group flex items-center justify-between gap-3 rounded-2xl sticker-surface-card sticker-plate hover:shadow-[6px_6px_0_var(--sticker-shadow)] px-4 py-3.5 transition-[box-shadow,border-color,background-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)]"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-muted)] mb-0.5">
                        {channel.label}
                      </div>
                      <div className="font-sans text-[16px] sm:text-[17px] font-semibold leading-[1.35] tracking-[-0.01em] text-[var(--sticker-ink)] group-hover:text-[var(--sticker-accent)] transition-colors break-words">
                        {channel.value}
                      </div>
                    </div>
                    {channelMeta.isEmail ? (
                      <Mail className="w-4 h-4 text-[var(--sticker-muted)] group-hover:text-[var(--sticker-accent)] transition-colors shrink-0" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4 text-[var(--sticker-muted)] group-hover:text-[var(--sticker-accent)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-[color,transform] duration-300 shrink-0" />
                    )}
                  </a>
                );
              })}
            </div>
          </div>

          {formState === "sent" && submittedSummary ? (
            <motion.div
              ref={confirmBoxRef}
              initial={isLowPerf ? false : { opacity: 0.001, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={isLowPerf ? { duration: 0 } : { duration: 0.4, ease: EASE }}
              className="lg:col-span-7 flex flex-col gap-6 sticker-surface-card sticker-diecut rounded-card-lg p-6 sm:p-10"
            >
              <div className="flex items-start gap-4">
                <span className="w-12 h-12 rounded-full bg-[var(--sticker-accent)] text-[var(--sticker-accent-ink)] flex items-center justify-center shrink-0 border-2 border-[var(--sticker-edge)]">
                  <Check className="w-6 h-6 stroke-[2.5]" />
                </span>
                <div className="flex flex-col gap-2">
                  <h3
                    className={cn(
                      "font-display font-normal text-[24px] sm:text-[30px] text-[var(--sticker-ink)] py-[0.04em]",
                      isVi ? "leading-[1.24] tracking-normal" : "leading-[1.12] tracking-[-0.01em]"
                    )}
                  >
                    {submittedSummary.isWaitlist
                      ? copy.confirmWaitlistTitle
                      : copy.confirmTitle}
                  </h3>
                  <p className="font-sans font-medium text-[15px] sm:text-base leading-[1.58] text-[var(--sticker-ink-2)]">
                    {submittedSummary.isWaitlist
                      ? copy.confirmWaitlistDesc
                      : copy.confirmDesc}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-card-sm bg-[var(--sticker-paper)] border-2 border-[var(--sticker-edge)] p-5">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-muted)] mb-1">
                    {copy.confirmLabelName}
                  </div>
                  <div className="font-sans text-[15px] font-semibold text-[var(--sticker-ink)]">
                    {submittedSummary.name}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-muted)] mb-1">
                    {copy.confirmLabelSpecies}
                  </div>
                  <div className="font-sans text-[15px] font-semibold text-[var(--sticker-ink)]">
                    {submittedSummary.species}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-muted)] mb-1">
                    {copy.confirmLabelEmail}
                  </div>
                  <div className="font-sans text-[15px] font-semibold text-[var(--sticker-ink)] break-all">
                    {submittedSummary.email}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-muted)] mb-1">
                    {copy.confirmLabelParts}
                  </div>
                  <div className="font-sans text-[15px] font-semibold text-[var(--sticker-accent)]">
                    {submittedSummary.commissionTypes.join(", ")}
                  </div>
                </div>
              </div>

              <div>
                <MagneticButton as="span" strength={0.16}>
                  <button
                    type="button"
                    onPointerEnter={(e) => {
                      if (!isSakugaHoverPointer(e)) return;
                      fireSakugaCtaHover(
                        e.currentTarget,
                        document.documentElement.dataset.theme === "dark"
                      );
                    }}
                    onClick={handleResetAfterSubmit}
                    className="inline-flex items-center justify-center gap-3 w-full sm:w-auto sm:min-w-[260px] px-[26px] py-[17px] rounded-full bg-[var(--sticker-accent)] text-[var(--sticker-accent-ink)] hover:bg-[var(--sticker-accent-deep)] shadow-[0_0_0_4px_var(--sticker-white),0_0_0_6px_var(--sticker-shadow),6px_6px_0_var(--sticker-shadow)] transition-colors font-sans text-[15px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sticker-paper-3)]"
                  >
                    <span>{copy.submitAnother}</span>
                    <ArrowRight className="w-[18px] h-[18px] shrink-0" />
                  </button>
                </MagneticButton>
              </div>
            </motion.div>
          ) : (
            <motion.form
              initial={isLowPerf ? false : { opacity: 0.001, y: 36 }}
              animate={isLowPerf ? { opacity: 1, y: 0 } : undefined}
              whileInView={isLowPerf ? undefined : { opacity: 1, y: 0 }}
              viewport={isLowPerf ? undefined : VIEWPORT}
              transition={isLowPerf ? { duration: 0 } : { duration: 0.85, ease: EASE }}
              onSubmit={handleContactSubmit}
              noValidate
              className="relative lg:col-span-7 flex flex-col gap-6 sticker-surface-card sticker-diecut rounded-card-lg p-6 sm:p-10"
            >
              <div
                aria-hidden="true"
                className="absolute -left-[9999px] top-auto w-0 h-0 overflow-hidden opacity-0 pointer-events-none"
              >
                <label>
                  Website
                  <input
                    type="text"
                    name="website"
                    value={websiteTrap}
                    onChange={(e) => setWebsiteTrap(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </label>
              </div>

              <div className="rounded-2xl bg-[var(--sticker-paper)] border-2 border-[var(--sticker-edge)] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "w-2 h-2 rounded-full shrink-0",
                      !commissionStatus.loaded
                        ? "bg-slate-400"
                        : commissionStatus.open
                        ? "bg-emerald-500 dark:bg-green-400"
                        : "bg-slate-400"
                    )}
                  />
                  <span
                    className={cn(
                      "font-mono text-[11px] uppercase tracking-eyebrow",
                      !commissionStatus.loaded
                        ? "text-[var(--sticker-muted)]"
                        : "text-[var(--sticker-accent)] font-bold"
                    )}
                  >
                    {!commissionStatus.loaded
                      ? copy.statusChecking
                      : commissionStatus.open
                      ? copy.statusBadgeOpen
                      : copy.statusBadgeClosed}
                  </span>
                </div>
                {commissionStatus.loaded && (
                  <span className="font-sans font-medium text-[13px] text-[var(--sticker-ink-2)]">
                    {localizeCommissionNote(
                      commissionStatus.note,
                      commissionStatus.open,
                      lang,
                      commissionStatus.noteVi
                    )}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <label className="flex flex-col gap-2">
                  <span className={FORM_LABEL_CLASS}>{copy.fieldName}</span>
                  <LucianContactInput
                    ref={nameInputRef}
                    id="contact-name"
                    hintId="contact-name-hint"
                    aria-describedby="contact-name-hint"
                    type="text"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={120}
                    value={nameValue}
                    onChange={setNameValue}
                    placeholder={copy.placeholderName}
                    isValid={isNameValid(nameValue)}
                    isInvalid={!isNameValid(nameValue)}
                    forceShowError={showContactValidation}
                    hint={
                      isVi
                        ? "Nhập tên hoặc nickname (ít nhất 2 ký tự)."
                        : "Add your name or handle (at least 2 characters)."
                    }
                  />
                </label>
                <label className="flex flex-col gap-2">
                  <span className={FORM_LABEL_CLASS}>{copy.fieldSpecies}</span>
                  <LucianContactInput
                    ref={speciesInputRef}
                    id="contact-species"
                    hintId="contact-species-hint"
                    aria-describedby="contact-species-hint"
                    type="text"
                    name="species"
                    required
                    maxLength={120}
                    value={speciesValue}
                    onChange={setSpeciesValue}
                    placeholder={copy.placeholderSpecies}
                    isValid={isSpeciesValid(speciesValue)}
                    isInvalid={!isSpeciesValid(speciesValue)}
                    forceShowError={showContactValidation}
                    hint={
                      isVi
                        ? "Nhập loài nhân vật (ít nhất 2 ký tự, vd: sói, mèo, shiba)."
                        : "Tell us your character's species (at least 2 characters)."
                    }
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <label className="flex flex-col gap-2">
                  <span className={FORM_LABEL_CLASS}>{copy.fieldEmail}</span>
                  <LucianContactInput
                    ref={emailInputRef}
                    id="contact-email"
                    hintId="contact-email-hint"
                    aria-describedby="contact-email-hint"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    maxLength={200}
                    value={emailValue}
                    onChange={setEmailValue}
                    placeholder={copy.placeholderEmail}
                    isValid={EMAIL_REGEX.test(emailValue.trim())}
                    isInvalid={!EMAIL_REGEX.test(emailValue.trim())}
                    forceShowError={showContactValidation}
                    hint={
                      isVi
                        ? "Nhập email đúng định dạng, ví dụ ten@email.com."
                        : "Enter a valid email like name@domain.com."
                    }
                  />
                </label>
                <div className="flex flex-col gap-2">
                  <span className={FORM_LABEL_CLASS}>{copy.fieldPhone}</span>
                  <CountryPhoneField209
                    id="contact-phone"
                    hintId="contact-phone-hint"
                    aria-describedby="contact-phone-hint"
                    value={phoneValue}
                    onChange={setPhoneValue}
                    lang={lang}
                    label={copy.fieldPhone}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <label className="flex flex-col gap-2">
                  <span className={FORM_LABEL_CLASS}>
                    {copy.fieldFacebook}
                  </span>
                  <LucianContactInput
                    id="contact-facebook"
                    hintId="contact-facebook-hint"
                    aria-describedby="contact-facebook-hint"
                    type="text"
                    name="facebook"
                    maxLength={300}
                    value={facebookValue}
                    onChange={setFacebookValue}
                    placeholder={copy.placeholderFacebook}
                    isValid={facebookValue.trim().length >= 2}
                    isInvalid={
                      facebookValue.trim().length > 0 &&
                      facebookValue.trim().length < 2
                    }
                    hint={
                      isVi
                        ? "Nhập ít nhất 2 ký tự hoặc để trống."
                        : "Add at least 2 characters or leave blank."
                    }
                  />
                </label>
                <label className="flex flex-col gap-2">
                  <span className={FORM_LABEL_CLASS}>{copy.fieldRefLink}</span>
                  <LucianContactInput
                    ref={refLinkInputRef}
                    id="contact-ref-link"
                    hintId="contact-ref-link-hint"
                    aria-describedby="contact-ref-link-hint"
                    type="url"
                    name="refLink"
                    required
                    maxLength={500}
                    value={refLinkValue}
                    onChange={setRefLinkValue}
                    placeholder={copy.placeholderRefLink}
                    isValid={
                      refLinkValue.trim().length > 0 &&
                      isValidHttpUrl(refLinkValue.trim())
                    }
                    isInvalid={
                      !refLinkValue.trim() || !isValidHttpUrl(refLinkValue.trim())
                    }
                    forceShowError={showContactValidation}
                    hint={
                      isVi
                        ? "Dán link ref sheet bắt đầu bằng http:// hoặc https://."
                        : "Paste your ref sheet link starting with http:// or https://."
                    }
                  />
                </label>
              </div>

              <div
                ref={partsGroupRef}
                role="group"
                aria-labelledby="commission-type-label"
                aria-describedby={partsError ? "commission-type-error" : undefined}
                className="flex flex-col gap-2"
              >
                <span id="commission-type-label" className={FORM_LABEL_CLASS}>
                  {copy.fieldType}
                </span>
                <div className="flex flex-col gap-3">
                  {copy.commissionGroups.map((group) => (
                    <div
                      key={group.colsClass}
                      className={cn("grid gap-3", group.colsClass)}
                    >
                      {group.options.map((part) => {
                        const checked = selectedParts.includes(part.value);
                        return (
                          <label
                            key={part.value}
                            onPointerEnter={(e) => {
                              if (!isSakugaHoverPointer(e)) return;
                              fireSakugaCtaHover(
                                e.currentTarget,
                                document.documentElement.dataset.theme === "dark"
                              );
                            }}
                            className={cn(
                              "sk-check-chip h-full flex flex-col rounded-[14px] border-2 px-4 py-3.5 cursor-pointer select-none focus-within:ring-2 focus-within:ring-[var(--sticker-focus)]",
                              part.note ? "justify-start" : "justify-center",
                              checked
                                ? "bg-[var(--sticker-butter)] border-[var(--sticker-edge)] text-[var(--sticker-ink)] shadow-[4px_4px_0_var(--sticker-shadow)]"
                                : "bg-[var(--sticker-paper)] border-[var(--sticker-edge-60)] text-[var(--sticker-ink)] shadow-[2px_3px_0_var(--sticker-shadow)] hover:border-[var(--sticker-edge)]"
                            )}
                          >
                            <input
                              type="checkbox"
                              name="commissionType"
                              value={part.value}
                              checked={checked}
                              onChange={(e) => {
                                const nextChecked = !checked;
                                const boxEl =
                                  e.currentTarget.parentElement?.querySelector<HTMLElement>(
                                    "[data-sakuga-box]"
                                  ) ?? e.currentTarget.parentElement;
                                togglePart(part.value);
                                fireSakugaCheckbox(boxEl, nextChecked);
                              }}
                              className="sr-only"
                            />
                            <span className="flex items-center gap-3">
                              <span
                                data-sakuga-box
                                aria-hidden="true"
                                className={cn(
                                  "sk-check-box w-[24px] h-[24px] sm:w-[26px] sm:h-[26px] rounded-[7px] border-[2.5px] border-[var(--sticker-edge)] shadow-[2px_3px_0_var(--sticker-shadow)] flex items-center justify-center shrink-0",
                                  checked
                                    ? "is-checked bg-[var(--sticker-accent)] text-[var(--sticker-accent-ink)]"
                                    : "bg-[var(--sticker-paper-3)] text-[var(--sticker-ink)]"
                                )}
                              >
                                <svg
                                  viewBox="0 0 20 20"
                                  className="sk-check-mark w-[16px] h-[16px] sm:w-[17px] sm:h-[17px]"
                                  aria-hidden="true"
                                >
                                  <path d="M3.5 10.5l4.5 4.5 8.5-10" />
                                </svg>
                              </span>
                              <span className="font-sans font-semibold text-[15px] leading-snug whitespace-nowrap">
                                {part.label}
                              </span>
                            </span>
                            {part.note && (
                              <span
                                className={cn(
                                  "mt-1 pl-[36px] sm:pl-[38px] font-sans font-medium text-xs leading-[1.35]",
                                  checked
                                    ? "text-[var(--sticker-ink)]"
                                    : "text-[var(--sticker-muted)]"
                                )}
                              >
                                {part.note}
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  ))}
                </div>

                {partsError && (
                  <p
                    id="commission-type-error"
                    role="alert"
                    className="font-sans font-medium text-sm leading-[1.45] text-[#b45309] dark:text-coral pt-1"
                  >
                    {partsError}
                  </p>
                )}

                {hasDtdSelection && (
                  <div className="mt-1 rounded-[14px] bg-[var(--sticker-sky)] border-2 border-[var(--sticker-edge)] px-4 py-3 flex items-start gap-3">
                    <Info className="w-4 h-4 mt-0.5 shrink-0 text-[var(--sticker-accent)]" />
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-accent)] font-bold">
                        {copy.dtdCalloutTitle}
                      </span>
                      <p className="font-sans font-medium text-[13px] leading-[1.48] text-[var(--sticker-ink)]">
                        {copy.dtdCalloutBody}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <label className="flex flex-col gap-2">
                <span className={FORM_LABEL_CLASS}>{copy.fieldNotes}</span>
                <LucianContactTextarea
                  ref={notesInputRef}
                  id="contact-notes"
                  hintId="contact-notes-hint"
                  aria-describedby="contact-notes-hint"
                  name="message"
                  rows={4}
                  required
                  maxLength={4000}
                  value={notesValue}
                  onChange={setNotesValue}
                  placeholder={copy.placeholderNotes}
                  isValid={isNotesValid(notesValue)}
                  isInvalid={!isNotesValid(notesValue)}
                  forceShowError={showContactValidation}
                  hint={
                    isVi
                      ? "Ghi vài dòng về yêu cầu của bạn (ít nhất 4 ký tự)."
                      : "Write a short note about what you'd like built (at least 4 characters)."
                  }
                />
              </label>

              <div className="pt-2 flex flex-col items-start gap-3">
                <p className="font-sans font-medium text-[13px] leading-normal text-[var(--sticker-ink-2)]">
                  {copy.termsNoticeBefore}
                  <Link
                    href="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--sticker-accent)] hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] rounded"
                  >
                    {copy.termsNoticeLink}
                  </Link>
                  .
                </p>
                {HAS_RECAPTCHA_SITE_KEY && (
                  <p className="font-sans font-medium text-xs leading-normal text-[var(--sticker-muted)]">
                    {copy.recaptchaNoticeBefore}
                    <a
                      href="https://policies.google.com/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--sticker-ink-2)] hover:text-[var(--sticker-accent)] hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] rounded"
                    >
                      {copy.recaptchaPrivacyLabel}
                    </a>
                    {copy.recaptchaNoticeMid}
                    <a
                      href="https://policies.google.com/terms"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--sticker-ink-2)] hover:text-[var(--sticker-accent)] hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] rounded"
                    >
                      {copy.recaptchaTermsLabel}
                    </a>
                    {copy.recaptchaNoticeAfter}
                  </p>
                )}

                <MagneticButton
                  as="div"
                  className="w-full sm:w-auto"
                  strength={0.16}
                  disabled={formState === "sending"}
                >
                  <button
                    type="submit"
                    disabled={formState === "sending"}
                    onPointerEnter={(e) => {
                      if (!isSakugaHoverPointer(e)) return;
                      fireSakugaPrimarySplashHover(
                        e.currentTarget,
                        true,
                        document.documentElement.dataset.theme === "dark"
                      );
                    }}
                    className="group inline-flex items-center justify-between gap-4 w-full sm:w-auto sm:min-w-[280px] px-[26px] py-[18px] rounded-full bg-[var(--sticker-accent)] text-[var(--sticker-accent-ink)] hover:bg-[var(--sticker-accent-deep)] shadow-[0_0_0_4px_var(--sticker-white),0_0_0_6px_var(--sticker-shadow),6px_6px_0_var(--sticker-shadow)] active:shadow-[0_0_0_4px_var(--sticker-white),0_0_0_6px_var(--sticker-shadow),2px_2px_0_var(--sticker-shadow)] transition-colors font-sans text-[15px] font-semibold cursor-pointer disabled:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sticker-paper-3)]"
                  >
                    <span>
                      {recaptchaRunning
                        ? copy.recaptchaVerifying
                        : formState === "sending"
                        ? copy.submitSending
                        : commissionStatus.loaded && !commissionStatus.open
                        ? copy.submitWaitlist
                        : copy.submitIdle}
                    </span>
                    <ArrowRight className="w-[18px] h-[18px] shrink-0 transition-transform group-hover:translate-x-1" />
                  </button>
                </MagneticButton>

                {formError && (
                  <div
                    role="alert"
                    className="w-full rounded-card-sm bg-coral/20 border border-[#c2410c]/35 dark:bg-coral/[0.12] dark:border-coral/40 p-4 sm:p-5 flex flex-col gap-3 mt-1"
                  >
                    <p className="font-sans font-medium text-sm leading-normal text-[#9a3412] dark:text-coral">
                      {formError}
                    </p>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          fireSakugaCopy(
                            e.currentTarget,
                            document.documentElement.dataset.theme === "dark"
                          );
                          handleCopyInquiry();
                        }}
                        className="inline-flex items-center gap-2 min-h-10 px-4 py-2 rounded-full bg-ink text-cream hover:bg-espresso dark:bg-cream dark:text-ink dark:hover:bg-butter font-sans text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-espresso dark:focus-visible:ring-butter"
                      >
                        {copiedErrorText ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                        <span>
                          {copiedErrorText
                            ? copy.copyInquiryDone
                            : copy.copyInquiryCta}
                        </span>
                      </button>

                      <span className="font-sans font-medium text-[13px] text-fg/75 dark:text-cream/75">
                        {copy.errorDirectNote}
                      </span>

                      <a
                        href={mailtoRecoveryHref}
                        onPointerEnter={(e) => {
                          if (!isSakugaHoverPointer(e)) return;
                          fireSakugaEmailHover(e.currentTarget);
                        }}
                        onClick={(e) => fireSakugaEmailClick(e.currentTarget)}
                        className="inline-flex items-center gap-1.5 font-sans text-[13px] font-semibold text-espresso dark:text-butter hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-espresso dark:focus-visible:ring-butter rounded"
                      >
                        <Mail className="w-4 h-4" />
                        <span>FluffNii.furries@gmail.com</span>
                      </a>

                      <a
                        href="https://www.instagram.com/fluffnii.fur"
                        target="_blank"
                        rel="noopener noreferrer"
                        onPointerEnter={(e) => {
                          if (!isSakugaHoverPointer(e)) return;
                          fireSakugaSocialCardHover(
                            e.currentTarget,
                            "barq",
                            e.clientX,
                            getEntrySpeed(e),
                            "#ff5fa8"
                          );
                        }}
                        onClick={(e) =>
                          fireSakugaSocialCardClick(
                            e.currentTarget,
                            "barq",
                            "#ff5fa8"
                          )
                        }
                        className="inline-flex items-center gap-1.5 font-sans text-[13px] font-semibold text-espresso dark:text-butter hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-espresso dark:focus-visible:ring-butter rounded"
                      >
                        <span>IG @fluffnii.fur</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    {copyFallbackText && (
                      <div className="flex flex-col gap-1.5 pt-1">
                        <span className="font-sans font-medium text-xs text-fg/80 dark:text-cream/80">
                          {copy.copyInquiryFail}
                        </span>
                        <textarea
                          readOnly
                          rows={4}
                          value={copyFallbackText}
                          onFocus={(e) => e.currentTarget.select()}
                          className="w-full rounded-xl bg-white dark:bg-ink border border-ink/25 dark:border-cream/25 p-3 font-mono text-xs text-fg dark:text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-espresso dark:focus-visible:ring-butter"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.form>
          )}
        </div>
      </div>
    </section>
  );
}

const MemoContactQuoteSection = React.memo(ContactQuoteSection);
MemoContactQuoteSection.displayName = "ContactQuoteSection";

export default MemoContactQuoteSection;
