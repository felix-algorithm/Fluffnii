"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

const COPY = {
  en: {
    eyebrow: "[404 · Page missing]",
    title: "That pattern isn't on the table.",
    description:
      "This link may be outdated, or the page moved while we reorganized the workshop. Head back to the main showcase or check our 3D accessories.",
    homeCta: "Back to workshop",
    accessoriesCta: "Browse accessories",
    termsCta: "Commission terms",
  },
  vi: {
    eyebrow: "[404 · Không tìm thấy trang]",
    title: "Trang này không có trên bàn cắt.",
    description:
      "Có thể đường dẫn đã cũ hoặc tụi mình vừa dời mục này sang chỗ khác. Bạn quay lại trang chính hoặc xem thử danh mục phụ kiện 3D nhé.",
    homeCta: "Về trang chủ",
    accessoriesCta: "Xem phụ kiện 3D",
    termsCta: "Điều khoản đặt hàng",
  },
} as const;

export default function NotFound() {
  const { lang } = useLang();
  const t = COPY[lang];

  return (
    <main
      id="main"
      className="min-h-[82vh] flex items-center justify-center px-6 py-20 bg-[var(--sticker-paper)] text-[var(--sticker-ink)]"
    >
      <div className="w-full max-w-xl rounded-[28px] border-2 border-[var(--sticker-edge)] bg-[var(--sticker-paper-3)] p-8 sm:p-10 shadow-[6px_6px_0_var(--sticker-shadow)]">
        <div className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--sticker-edge)] bg-[var(--sticker-butter)] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-eyebrow text-[var(--sticker-ink)]">
          <Compass className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.eyebrow}</span>
        </div>

        <h1 className="mt-6 font-display text-3xl sm:text-4xl leading-tight text-[var(--sticker-ink)]">
          {t.title}
        </h1>

        <p className="mt-4 text-base leading-relaxed text-[var(--sticker-muted)]">
          {t.description}
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-full bg-[var(--sticker-accent)] px-6 py-3.5 text-[15px] font-semibold text-[var(--sticker-accent-ink)] shadow-[0_0_0_4px_var(--sticker-white),0_0_0_6px_var(--sticker-shadow),5px_5px_0_var(--sticker-shadow)] transition-[background-color,box-shadow] duration-200 hover:bg-[var(--sticker-accent-deep)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sticker-paper)]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.homeCta}</span>
          </Link>

          <Link
            href="/accessories"
            className="inline-flex items-center rounded-full border-2 border-[var(--sticker-edge)] bg-[var(--sticker-paper-2)] px-5 py-3 text-[15px] font-semibold text-[var(--sticker-ink)] shadow-[3px_3px_0_var(--sticker-shadow)] transition-colors duration-200 hover:bg-[var(--sticker-butter)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sticker-paper)]"
          >
            {t.accessoriesCta}
          </Link>

          <Link
            href="/terms"
            className="font-mono text-xs uppercase tracking-eyebrow text-[var(--sticker-muted)] underline underline-offset-4 hover:text-[var(--sticker-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] rounded"
          >
            {t.termsCta}
          </Link>
        </div>
      </div>
    </main>
  );
}
