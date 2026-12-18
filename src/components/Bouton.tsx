"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  extractHomeSection,
  isModifiedClick,
  navigateToHomeSection,
} from "@/lib/sectionScroll";

export interface BoutonProps {
  title?: string;
  href?: string;
  variant?: "primary" | "secondary" | "light";
  showArrow?: boolean;
  className?: string;
  onClick?(e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>): void;
  type?: "button" | "submit";
  fullWidth?: boolean;
}

export default function Bouton({
  title = "Contact",
  href,
  variant = "primary",
  showArrow = true,
  className = "",
  onClick,
  type = "button",
  fullWidth = false,
}: BoutonProps) {
  const pathname = usePathname();
  const router = useRouter();
  const variantClasses = {
    primary:
      "border-0 bg-[var(--sticker-accent)] text-[var(--sticker-accent-ink)] hover:bg-[var(--sticker-accent-deep)] shadow-[0_0_0_4px_var(--sticker-white),0_0_0_6px_var(--sticker-shadow),6px_6px_0_var(--sticker-shadow)] active:shadow-[0_0_0_4px_var(--sticker-white),0_0_0_6px_var(--sticker-shadow),2px_2px_0_var(--sticker-shadow)] focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-[var(--sticker-paper)]",
    secondary:
      "border-2 border-[var(--sticker-edge)] bg-transparent text-[var(--sticker-ink)] shadow-[4px_4px_0_var(--sticker-shadow)] hover:bg-[var(--sticker-paper-3)] active:shadow-[2px_2px_0_var(--sticker-shadow)] focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-[var(--sticker-paper)]",
    light:
      "border-2 border-[var(--sticker-edge)] dark:border-[#1d1712] bg-[var(--sticker-paper-3)] dark:bg-[var(--sticker-white)] text-[var(--sticker-ink)] dark:text-[#1d1712] shadow-[4px_4px_0_var(--sticker-shadow)] hover:bg-[var(--sticker-butter)] dark:hover:bg-[#fff0a6] active:shadow-[2px_2px_0_var(--sticker-shadow)] focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-[var(--sticker-footer-bg)]",
  }[variant];

  const content = (
    <>
      <span className="font-sans text-[15px] font-semibold leading-none tracking-[-0.01em] whitespace-nowrap select-none">
        {title}
      </span>
      {showArrow && (
        <span
          aria-hidden="true"
          className="relative flex items-center justify-end w-[18px] h-[18px] overflow-hidden shrink-0"
        >
          <span className="flex items-center gap-4 transition-transform duration-500 ease-studio translate-x-0 group-hover:translate-x-[34px]">
            <ArrowRight className="w-[18px] h-[18px] stroke-[1.75] shrink-0" />
            <ArrowRight className="w-[18px] h-[18px] stroke-[1.75] shrink-0" />
          </span>
        </span>
      )}
    </>
  );

  const baseClass = cn(
    "group inline-flex items-center justify-center gap-3 px-6 py-[16px] rounded-full transition-[background-color,box-shadow,color] duration-300 ease-studio cursor-pointer no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
    fullWidth ? "w-full" : "w-fit",
    variantClasses,
    className
  );

  if (href) {
    const isExternal = href.startsWith("http") || href.startsWith("mailto:");
    if (isExternal) {
      return (
        <a
          href={href}
          target={href.startsWith("http") ? "_blank" : undefined}
          rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
          className={baseClass}
          onClick={onClick}
        >
          {content}
        </a>
      );
    }
    const sectionId = extractHomeSection(href);
    if (sectionId) {
      return (
        <Link
          href={href}
          className={baseClass}
          onClick={(e) => {
            onClick?.(e);
            if (!e.defaultPrevented && !isModifiedClick(e)) {
              e.preventDefault();
              navigateToHomeSection(sectionId, pathname, router);
            }
          }}
        >
          {content}
        </Link>
      );
    }
    return (
      <Link href={href} className={baseClass} onClick={onClick}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      className={baseClass}
    >
      {content}
    </button>
  );
}
