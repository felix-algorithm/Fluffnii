"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, Wrench } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

const COPY = {
  en: {
    eyebrow: "[Workshop hiccup]",
    title: "Something slipped on this page.",
    description:
      "The page hit an unexpected error before it finished loading. Try reloading this view, or head back to the home page.",
    retryCta: "Try again",
    homeCta: "Back to home",
    refLabel: "Ref:",
  },
  vi: {
    eyebrow: "[Lỗi hiển thị]",
    title: "Trang này vừa gặp trục trặc nhỏ.",
    description:
      "Có lỗi xảy ra khi tải phần này. Bạn thử tải lại hoặc quay về trang chủ nhé.",
    retryCta: "Thử tải lại",
    homeCta: "Về trang chủ",
    refLabel: "Mã:",
  },
} as const;

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { lang } = useLang();
  const t = COPY[lang];

  useEffect(() => {
    console.error("[app/error]", error);
  }, [error]);

  return (
    <main
      id="main"
      className="min-h-[82vh] flex items-center justify-center px-6 py-20 bg-[var(--sticker-paper)] text-[var(--sticker-ink)]"
    >
      <div className="w-full max-w-xl rounded-[28px] border-2 border-[var(--sticker-edge)] bg-[var(--sticker-paper-3)] p-8 sm:p-10 shadow-[6px_6px_0_var(--sticker-shadow)]">
        <div className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--sticker-edge)] bg-[var(--sticker-coral-soft)] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-ink)]">
          <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.eyebrow}</span>
        </div>

        <h1 className="mt-6 font-display text-3xl sm:text-4xl leading-tight text-[var(--sticker-ink)]">
          {t.title}
        </h1>

        <p className="mt-4 text-base leading-relaxed text-[var(--sticker-muted)]">
          {t.description}
        </p>

        {error?.digest ? (
          <p className="mt-3 font-mono text-xs text-[var(--sticker-muted)]">
            {t.refLabel} {error.digest}
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2.5 rounded-full bg-[var(--sticker-accent)] px-6 py-3.5 text-[15px] font-semibold text-[var(--sticker-accent-ink)] shadow-[0_0_0_4px_var(--sticker-white),0_0_0_6px_var(--sticker-shadow),5px_5px_0_var(--sticker-shadow)] transition-[background-color,box-shadow] duration-200 hover:bg-[var(--sticker-accent-deep)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sticker-paper)]"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>{t.retryCta}</span>
          </button>

          <Link
            href="/"
            className="inline-flex items-center rounded-full border-2 border-[var(--sticker-edge)] bg-[var(--sticker-paper-2)] px-5 py-3 text-[15px] font-semibold text-[var(--sticker-ink)] shadow-[3px_3px_0_var(--sticker-shadow)] transition-colors duration-200 hover:bg-[var(--sticker-butter)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sticker-paper)]"
          >
            {t.homeCta}
          </Link>
        </div>
      </div>
    </main>
  );
}
