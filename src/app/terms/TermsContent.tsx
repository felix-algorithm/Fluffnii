"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Clock,
  FileText,
  Mail,
  ShieldAlert,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Bouton from "@/components/Bouton";
import ScrollWordReveal from "@/components/motion/ScrollWordReveal";
import MagneticButton from "@/components/motion/MagneticButton";
import { useLang, type Lang } from "@/components/LanguageProvider";
import { useSmoothScroll } from "@/lib/smoothScroll";
import { isModifiedClick, navigateToHomeSection } from "@/lib/sectionScroll";
import { TERMS_COPY } from "@/lib/studioExtraCopy";
import { EASE } from "@/lib/motionTokens";
import { cn } from "@/lib/cn";

const TERMS_UI: Record<
  Lang,
  {
    backHome: string;
    legalCrossLink: string;
    tocLabel: string;
    readTime: string;
    sectionCounter: (active: number, total: number) => string;
    toggleTocAria: string;
    stepBadge: (count: number) => string;
    ctaBoxEyebrow: string;
    ctaBoxTitle: string;
    ctaBoxNote: string;
  }
> = {
  en: {
    backHome: "Back to home",
    legalCrossLink: "Legal & privacy notice",
    tocLabel: "[Clause index]",
    readTime: "5 clauses · ~3 min read",
    sectionCounter: (active, total) =>
      `${String(active).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
    toggleTocAria: "Toggle commission policy index",
    stepBadge: (count) => `${count} ${count === 1 ? "Step" : "Steps"}`,
    ctaBoxEyebrow: "[Ready to book?]",
    ctaBoxTitle: "Have your ref sheet ready?",
    ctaBoxNote:
      "Send your quote request anytime or message FluffNii.furries@gmail.com if something on this page needs clarifying first.",
  },
  vi: {
    backHome: "Về trang chủ",
    legalCrossLink: "Thông tin & Quyền riêng tư",
    tocLabel: "[Mục lục điều khoản]",
    readTime: "5 mục · ~3 phút đọc",
    sectionCounter: (active, total) =>
      `${String(active).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
    toggleTocAria: "Mở hoặc đóng mục lục điều khoản",
    stepBadge: (count) => `${count} Bước`,
    ctaBoxEyebrow: "[Sẵn sàng đặt đơn?]",
    ctaBoxTitle: "Bạn đã chuẩn bị xong ref sheet chưa?",
    ctaBoxNote:
      "Gửi form báo giá bất cứ lúc nào, hoặc nhắn qua FluffNii.furries@gmail.com nếu có điều khoản nào cần mình giải thích thêm.",
  },
};

export default function TermsContent() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang } = useLang();
  const { scrollTo } = useSmoothScroll();
  const isVi = lang === "vi";
  const copy = TERMS_COPY[lang];
  const ui = TERMS_UI[lang];

  const tocItems = useMemo(
    () => [
      { id: "terms-general", num: "(001)", title: copy.sec1Title },
      { id: "terms-process", num: "(002)", title: copy.sec2Title },
      { id: "terms-rush", num: "(003)", title: copy.sec3Title },
      { id: "terms-payment", num: "(004)", title: copy.sec4Title },
      { id: "terms-warranty", num: "(005)", title: copy.sec5Title },
    ],
    [copy]
  );

  const [activeId, setActiveId] = useState<string>(tocItems[0].id);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const mobileTocContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileTocBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!mobileTocOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobileTocOpen(false);
        mobileTocBtnRef.current?.focus();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const container = mobileTocContainerRef.current;
      if (!container) return;
      if (e.target instanceof Node && !container.contains(e.target)) {
        setMobileTocOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [mobileTocOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ids = tocItems.map((item) => item.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const visibleRatios = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleRatios.set(
            entry.target.id,
            entry.isIntersecting ? entry.intersectionRatio : 0
          );
        }

        let bestId = "";
        let bestRatio = 0;
        for (const id of ids) {
          const r = visibleRatios.get(id) ?? 0;
          if (r > bestRatio) {
            bestRatio = r;
            bestId = id;
          }
        }
        if (bestId) {
          setActiveId(bestId);
        }
      },
      {
        rootMargin: "-18% 0px -55% 0px",
        threshold: [0.1, 0.35, 0.65],
      }
    );

    elements.forEach((el) => observer.observe(el));

    const onScroll = () => {
      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 60;
      if (nearBottom) {
        setActiveId(ids[ids.length - 1]);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [tocItems]);

  const jumpToClause = useCallback(
    (id: string) => {
      setActiveId(id);
      setMobileTocOpen(false);
      scrollTo(`#${id}`, { offset: -116 });
    },
    [scrollTo]
  );

  const activeIndex = Math.max(
    0,
    tocItems.findIndex((item) => item.id === activeId)
  );
  const activeItem = tocItems[activeIndex] ?? tocItems[0];
  const progressRatio = ((activeIndex + 1) / tocItems.length) * 100;

  const sectionHeadingClass = cn(
    "font-display font-normal text-[var(--sticker-ink)] py-[0.04em]",
    isVi
      ? "text-[19px] sm:text-[22px] leading-[1.26] tracking-normal"
      : "text-[21px] sm:text-[24px] leading-[1.14] tracking-[-0.01em]"
  );

  return (
    <div
      id="top"
      className="min-h-screen flex flex-col bg-canvas text-fg selection:bg-butter selection:text-ink"
    >
      <Navbar />

      <main id="main" className="flex-1 w-full">
        {/* Top Editorial Banner */}
        <header className="relative overflow-hidden border-b-2 border-[var(--sticker-edge)] pt-[124px] md:pt-[144px] pb-12 md:pb-14">
          <span
            aria-hidden="true"
            className="studio-grid-bg absolute inset-0 pointer-events-none"
          />
          <div className="section-shell relative z-10 flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/"
                  onClick={(e) => {
                    if (!isModifiedClick(e)) {
                      e.preventDefault();
                      navigateToHomeSection("top", pathname, router);
                    }
                  }}
                  className="min-h-10 sm:min-h-0 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-ink-2)] hover:text-[var(--sticker-ink)] transition-colors focus-ring rounded"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {ui.backHome}
                </Link>
                <span aria-hidden="true" className="text-[var(--sticker-muted)]">
                  /
                </span>
                <span className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-muted)]">
                  {copy.eyebrow}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[var(--sticker-edge)] bg-[var(--sticker-paper-2)] font-mono text-[10px] uppercase tracking-eyebrow text-[var(--sticker-ink-2)]">
                  <Clock className="w-3 h-3" />
                  {ui.readTime}
                </span>
                <Link
                  href="/mentions-legales"
                  className="min-h-10 sm:min-h-0 inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-ink-2)] hover:text-[var(--sticker-ink)] underline underline-offset-4 focus-ring rounded"
                >
                  <span>{ui.legalCrossLink}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="flex flex-col gap-4 max-w-[920px]">
              <ScrollWordReveal
                as="h1"
                immediate
                text={copy.title}
                className="font-display font-normal text-[var(--sticker-ink)] text-studio-hero"
              />
              <p className="font-sans text-[17px] md:text-[19px] leading-[1.6] text-[var(--sticker-ink-2)] max-w-[680px]">
                {copy.intro}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              {copy.highlights.map((item, idx) => (
                <div
                  key={item.label}
                  className={cn(
                    "rounded-card-sm border-2 border-[var(--sticker-edge)] shadow-[4px_4px_0_var(--sticker-shadow)] px-5 py-4 flex flex-col gap-1.5 transition-colors",
                    idx === 0
                      ? "theme-butter-card bg-butter text-ink"
                      : "bg-[var(--sticker-paper-3)] text-[var(--sticker-ink)]"
                  )}
                >
                  <span
                    className={cn(
                      "font-mono text-[10px] uppercase tracking-eyebrow",
                      idx === 0
                        ? "text-ink/80 font-bold"
                        : "text-[var(--sticker-muted)]"
                    )}
                  >
                    {item.label}
                  </span>
                  <span className="font-sans text-[15px] font-semibold leading-snug">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <MagneticButton strength={0.14}>
                <Bouton
                  title={copy.ctaPrimary}
                  href="/#contact"
                  variant="primary"
                />
              </MagneticButton>
              <Bouton
                title={copy.ctaSecondary}
                href="/accessories"
                variant="secondary"
                showArrow={false}
              />
            </div>
          </div>
        </header>

        {/* Mobile Collapsible Clause Index Pill */}
        <div className="lg:hidden sticky top-[82px] sm:top-[88px] z-30 px-4 sm:px-6 pt-3 pointer-events-none">
          <div
            ref={mobileTocContainerRef}
            className="max-w-[680px] mx-auto pointer-events-auto"
          >
            <button
              ref={mobileTocBtnRef}
              type="button"
              aria-expanded={mobileTocOpen}
              aria-controls="terms-mobile-toc"
              aria-label={ui.toggleTocAria}
              onClick={() => setMobileTocOpen((prev) => !prev)}
              className="w-full min-h-11 rounded-full border-2 border-[var(--sticker-edge)] backdrop-blur-xl bg-[var(--sticker-paper-3)] px-4 py-2.5 flex items-center justify-between gap-3 shadow-[4px_4px_0_var(--sticker-shadow)] cursor-pointer focus-ring"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded-full bg-ink text-butter dark:bg-butter dark:text-ink font-mono text-[10px] font-bold shrink-0">
                  {activeItem.num}
                </span>
                <span className="font-sans text-xs font-semibold truncate text-[var(--sticker-ink)]">
                  {activeItem.title}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[10px] text-[var(--sticker-muted)]">
                  {ui.sectionCounter(activeIndex + 1, tocItems.length)}
                </span>
                <ChevronDown
                  className={cn(
                    "w-4 h-4 text-[var(--sticker-ink-2)] transition-transform duration-300",
                    mobileTocOpen && "rotate-180"
                  )}
                />
              </div>
            </button>

            <AnimatePresence>
              {mobileTocOpen && (
                <motion.nav
                  id="terms-mobile-toc"
                  aria-label={ui.tocLabel}
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 6, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.22, ease: EASE }}
                  className="mt-1 rounded-2xl border-2 border-[var(--sticker-edge)] bg-[var(--sticker-paper-3)] backdrop-blur-xl p-2 shadow-[6px_6px_0_var(--sticker-shadow)] flex flex-col gap-1"
                >
                  {tocItems.map((item) => {
                    const isActive = item.id === activeId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={isActive ? "true" : undefined}
                        onClick={() => jumpToClause(item.id)}
                        className={cn(
                          "w-full min-h-11 text-left rounded-xl px-3 py-2.5 flex items-center gap-3 transition-colors cursor-pointer focus-ring",
                          isActive
                            ? "bg-ink text-cream dark:bg-butter dark:text-ink"
                            : "text-[var(--sticker-ink)] hover:bg-[var(--sticker-paper-2)]"
                        )}
                      >
                        <span
                          className={cn(
                            "font-mono text-[10px] shrink-0",
                            isActive
                              ? "text-butter dark:text-ink font-bold"
                              : "text-[var(--sticker-muted)]"
                          )}
                        >
                          {item.num}
                        </span>
                        <span className="font-sans text-[13px] font-medium truncate">
                          {item.title}
                        </span>
                      </button>
                    );
                  })}
                </motion.nav>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Main Editorial Reader Grid */}
        <div className="section-shell py-10 md:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Sticky Desktop Table of Contents */}
            <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-[108px]">
              <div className="rounded-[24px] border-2 border-[var(--sticker-edge)] bg-[var(--sticker-paper-3)] p-6 shadow-[5px_5px_0_var(--sticker-shadow)] flex flex-col gap-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-muted)] inline-flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5" />
                    {ui.tocLabel}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-[var(--sticker-muted)]">
                    {ui.sectionCounter(activeIndex + 1, tocItems.length)}
                  </span>
                </div>

                <div
                  aria-hidden="true"
                  className="h-[3px] w-full rounded-full bg-[var(--sticker-rule)] overflow-hidden"
                >
                  <div
                    className="h-full rounded-full bg-[var(--sticker-ink)] dark:bg-butter transition-all duration-300 ease-studio"
                    style={{ width: `${progressRatio}%` }}
                  />
                </div>

                <nav aria-label={ui.tocLabel} className="flex flex-col gap-1.5">
                  {tocItems.map((item) => {
                    const isActive = item.id === activeId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => jumpToClause(item.id)}
                        aria-current={isActive ? "true" : undefined}
                        className={cn(
                          "w-full min-h-11 text-left rounded-xl px-3.5 py-2.5 flex items-baseline gap-3 border-2 transition-all duration-200 cursor-pointer focus-ring",
                          isActive
                            ? "bg-ink text-cream border-ink dark:bg-butter dark:text-ink dark:border-butter shadow-[3px_3px_0_var(--sticker-shadow)]"
                            : "border-transparent text-[var(--sticker-ink-2)] hover:text-[var(--sticker-ink)] hover:bg-[var(--sticker-paper-2)]"
                        )}
                      >
                        <span
                          className={cn(
                            "font-mono text-[10px] shrink-0",
                            isActive
                              ? "text-butter dark:text-ink font-bold"
                              : "text-[var(--sticker-muted)]"
                          )}
                        >
                          {item.num}
                        </span>
                        <span className="font-sans text-[13.5px] font-medium leading-snug">
                          {item.title}
                        </span>
                      </button>
                    );
                  })}
                </nav>

                <div className="pt-4 border-t-2 border-dashed border-[var(--sticker-rule)] flex flex-col gap-3">
                  <Bouton
                    title={copy.ctaPrimary}
                    href="/#contact"
                    variant="primary"
                    fullWidth
                  />
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--sticker-muted)] pt-1">
                    <a
                      href="mailto:FluffNii.furries@gmail.com"
                      className="min-h-10 sm:min-h-0 inline-flex items-center gap-1.5 hover:text-[var(--sticker-ink)] transition-colors truncate focus-ring rounded"
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">FluffNii.furries@gmail.com</span>
                    </a>
                  </div>
                </div>
              </div>
            </aside>

            {/* Numbered Clause Cards */}
            <div className="lg:col-span-8 flex flex-col gap-6 md:gap-8">
              {/* 001 General Info */}
              <section
                id="terms-general"
                className={cn(
                  "scroll-mt-[120px] rounded-[24px] border-2 border-[var(--sticker-edge)] p-6 sm:p-8 transition-[box-shadow,border-color,background-color] duration-300 bg-[var(--sticker-paper-3)]",
                  activeId === "terms-general"
                    ? "shadow-[6px_6px_0_var(--sticker-shadow)]"
                    : "shadow-[4px_4px_0_var(--sticker-shadow)]"
                )}
              >
                <div className="flex flex-wrap items-baseline gap-3.5 pb-5 border-b-2 border-dashed border-[var(--sticker-rule)]">
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-full font-mono text-[11px] uppercase tracking-eyebrow border",
                      activeId === "terms-general"
                        ? "bg-ink text-butter border-ink dark:bg-butter dark:text-ink dark:border-butter font-bold"
                        : "bg-[var(--sticker-paper-2)] text-[var(--sticker-ink-2)] border-[var(--sticker-rule)]"
                    )}
                  >
                    (001)
                  </span>
                  <h2 className={sectionHeadingClass}>{copy.sec1Title}</h2>
                </div>

                <ul className="pt-5 flex flex-col gap-4">
                  {copy.generalPoints.map((point, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3.5 font-sans text-[15.5px] md:text-[16.5px] leading-[1.65] text-[var(--sticker-ink-2)]"
                    >
                      <span className="mt-1 font-mono text-[11px] font-bold text-[var(--sticker-accent)] shrink-0">
                        {String(idx + 1).padStart(2, "0")}.
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* 002 Commission Process (11 Steps) */}
              <section
                id="terms-process"
                className={cn(
                  "scroll-mt-[120px] rounded-[24px] border-2 border-[var(--sticker-edge)] p-6 sm:p-8 transition-[box-shadow,border-color,background-color] duration-300 bg-[var(--sticker-paper-3)]",
                  activeId === "terms-process"
                    ? "shadow-[6px_6px_0_var(--sticker-shadow)]"
                    : "shadow-[4px_4px_0_var(--sticker-shadow)]"
                )}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-3 pb-5 border-b-2 border-dashed border-[var(--sticker-rule)]">
                  <div className="flex flex-wrap items-baseline gap-3.5">
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-full font-mono text-[11px] uppercase tracking-eyebrow border",
                        activeId === "terms-process"
                          ? "bg-ink text-butter border-ink dark:bg-butter dark:text-ink dark:border-butter font-bold"
                          : "bg-[var(--sticker-paper-2)] text-[var(--sticker-ink-2)] border-[var(--sticker-rule)]"
                      )}
                    >
                      (002)
                    </span>
                    <h2 className={sectionHeadingClass}>{copy.sec2Title}</h2>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-eyebrow text-[var(--sticker-muted)]">
                    {ui.stepBadge(copy.processSteps.length)}
                  </span>
                </div>

                <ol className="pt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {copy.processSteps.map((step, index) => (
                    <li
                      key={index}
                      className="rounded-2xl bg-[var(--sticker-paper)] border-2 border-[var(--sticker-edge)] shadow-[3px_3px_0_var(--sticker-shadow)] px-4 py-3.5 flex items-baseline gap-3"
                    >
                      <span className="font-mono text-xs font-bold text-[var(--sticker-accent)] shrink-0">
                        {String(index + 1).padStart(2, "0")}.
                      </span>
                      <span className="font-sans text-[14.5px] leading-[1.52] text-[var(--sticker-ink-2)]">
                        {step}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>

              {/* 003 Rush Orders & Schedule */}
              <section
                id="terms-rush"
                className={cn(
                  "scroll-mt-[120px] rounded-[24px] border-2 border-[var(--sticker-edge)] p-6 sm:p-8 transition-[box-shadow,border-color,background-color] duration-300 bg-[var(--sticker-paper-3)]",
                  activeId === "terms-rush"
                    ? "shadow-[6px_6px_0_var(--sticker-shadow)]"
                    : "shadow-[4px_4px_0_var(--sticker-shadow)]"
                )}
              >
                <div className="flex flex-wrap items-baseline gap-3.5 pb-5 border-b-2 border-dashed border-[var(--sticker-rule)]">
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-full font-mono text-[11px] uppercase tracking-eyebrow border",
                      activeId === "terms-rush"
                        ? "bg-ink text-butter border-ink dark:bg-butter dark:text-ink dark:border-butter font-bold"
                        : "bg-[var(--sticker-paper-2)] text-[var(--sticker-ink-2)] border-[var(--sticker-rule)]"
                    )}
                  >
                    (003)
                  </span>
                  <h2 className={sectionHeadingClass}>{copy.sec3Title}</h2>
                </div>

                <div className="pt-5 flex flex-col gap-4">
                  <div className="rounded-2xl border-2 border-[var(--sticker-edge)] bg-[var(--sticker-paper-2)] px-4 py-3 flex items-center gap-2.5">
                    <ShieldAlert className="w-4 h-4 text-[var(--sticker-accent)] shrink-0" />
                    <p className="font-sans text-[15.5px] font-semibold text-[var(--sticker-ink)]">
                      {copy.rushHeadline}
                    </p>
                  </div>

                  <ul className="flex flex-col gap-3">
                    {copy.rushPoints.map((point, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-3 font-sans text-[15.5px] md:text-[16.5px] leading-[1.65] text-[var(--sticker-ink-2)]"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-[11px] w-1.5 h-1.5 rounded-full bg-[var(--sticker-ink)] shrink-0"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* 004 Deposit & Payment */}
              <section
                id="terms-payment"
                className={cn(
                  "scroll-mt-[120px] rounded-[24px] border-2 border-[var(--sticker-edge)] p-6 sm:p-8 transition-[box-shadow,border-color,background-color] duration-300 bg-[var(--sticker-paper-3)]",
                  activeId === "terms-payment"
                    ? "shadow-[6px_6px_0_var(--sticker-shadow)]"
                    : "shadow-[4px_4px_0_var(--sticker-shadow)]"
                )}
              >
                <div className="flex flex-wrap items-baseline gap-3.5 pb-5 border-b-2 border-dashed border-[var(--sticker-rule)]">
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-full font-mono text-[11px] uppercase tracking-eyebrow border",
                      activeId === "terms-payment"
                        ? "bg-ink text-butter border-ink dark:bg-butter dark:text-ink dark:border-butter font-bold"
                        : "bg-[var(--sticker-paper-2)] text-[var(--sticker-ink-2)] border-[var(--sticker-rule)]"
                    )}
                  >
                    (004)
                  </span>
                  <h2 className={sectionHeadingClass}>{copy.sec4Title}</h2>
                </div>

                <div className="pt-5 flex flex-col gap-5">
                  <ul className="flex flex-col gap-3.5 font-sans text-[15.5px] md:text-[16.5px] leading-[1.65] text-[var(--sticker-ink-2)]">
                    {copy.depositPoints.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-3.5">
                        <span className="mt-1 font-mono text-[11px] font-bold text-[var(--sticker-accent)] shrink-0">
                          {String(idx + 1).padStart(2, "0")}.
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="theme-butter-card rounded-[20px] bg-butter border-2 border-[var(--sticker-edge)] p-5 sm:p-6 flex flex-col gap-2 text-ink shadow-[4px_4px_0_var(--sticker-shadow)]">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-eyebrow">
                      {copy.deadlineTag}
                    </span>
                    <p className="font-sans text-[15px] md:text-base leading-[1.62] font-medium">
                      {copy.deadlineText}
                    </p>
                  </div>
                </div>
              </section>

              {/* 005 Warranty & Repairs */}
              <section
                id="terms-warranty"
                className={cn(
                  "scroll-mt-[120px] rounded-[24px] border-2 border-[var(--sticker-edge)] p-6 sm:p-8 transition-[box-shadow,border-color,background-color] duration-300 bg-[var(--sticker-paper-3)]",
                  activeId === "terms-warranty"
                    ? "shadow-[6px_6px_0_var(--sticker-shadow)]"
                    : "shadow-[4px_4px_0_var(--sticker-shadow)]"
                )}
              >
                <div className="flex flex-wrap items-baseline gap-3.5 pb-5 border-b-2 border-dashed border-[var(--sticker-rule)]">
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-full font-mono text-[11px] uppercase tracking-eyebrow border",
                      activeId === "terms-warranty"
                        ? "bg-ink text-butter border-ink dark:bg-butter dark:text-ink dark:border-butter font-bold"
                        : "bg-[var(--sticker-paper-2)] text-[var(--sticker-ink-2)] border-[var(--sticker-rule)]"
                    )}
                  >
                    (005)
                  </span>
                  <h2 className={sectionHeadingClass}>{copy.sec5Title}</h2>
                </div>

                <ul className="pt-5 flex flex-col gap-3.5 font-sans text-[15.5px] md:text-[16.5px] leading-[1.65] text-[var(--sticker-ink-2)]">
                  {copy.warrantyPoints.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-3.5">
                      <span
                        aria-hidden="true"
                        className="mt-[11px] w-1.5 h-1.5 rounded-full bg-[var(--sticker-ink)] shrink-0"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Closing Editorial Action Card */}
              <section className="rounded-[26px] bg-[var(--sticker-footer-bg)] text-[var(--sticker-footer-title)] p-6 sm:p-8 border-2 border-[var(--sticker-edge)] shadow-[6px_6px_0_var(--sticker-shadow)] flex flex-col gap-5 relative overflow-hidden">
                <span
                  aria-hidden="true"
                  className="studio-grid-bg absolute inset-0 pointer-events-none opacity-40"
                />
                <div className="relative z-10 flex flex-col gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-footer-hover)]">
                    {ui.ctaBoxEyebrow}
                  </span>
                  <h2
                    className={cn(
                      "font-display font-normal text-[var(--sticker-footer-title)] py-[0.04em]",
                      isVi
                        ? "text-[22px] sm:text-[27px] leading-[1.24] tracking-normal"
                        : "text-[24px] sm:text-[30px] leading-[1.12] tracking-[-0.01em]"
                    )}
                  >
                    {ui.ctaBoxTitle}
                  </h2>
                  <p className="font-sans text-[15px] leading-[1.6] text-[var(--sticker-footer-ink)] max-w-[540px]">
                    {ui.ctaBoxNote}
                  </p>
                </div>

                <div className="relative z-10 flex flex-wrap items-center gap-3.5">
                  <Bouton
                    title={copy.ctaPrimary}
                    href="/#contact"
                    variant="light"
                    className="theme-butter-card dark:focus-visible:ring-butter"
                  />
                  <Link
                    href="/accessories"
                    className="min-h-12 inline-flex items-center gap-2 rounded-full border-2 border-[var(--sticker-footer-rule)] px-5 py-3.5 font-sans text-[15px] font-medium text-[var(--sticker-footer-title)] hover:bg-cream hover:text-ink transition-colors no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-butter"
                  >
                    <span>{copy.ctaSecondary}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
