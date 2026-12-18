import type { Lang } from "@/components/LanguageProvider";

export const EASE = [0.16, 1, 0.3, 1] as const;

export const VIEWPORT = { once: true, amount: 0.15 } as const;

export const EYEBROW_CLASS =
  "font-mono text-[11px] md:text-xs desktop:text-[13px] uppercase tracking-eyebrow text-[var(--sticker-muted)]";

export const EYEBROW_CLASS_ON_DARK =
  "font-mono text-[11px] md:text-xs desktop:text-[13px] uppercase tracking-eyebrow text-[var(--sticker-footer-ink-80)]";

export const INTRO_SEEN_KEY = "fluffnii-intro-seen";

export type HomeChapterId =
  | "top"
  | "studio"
  | "pour-qui"
  | "pourquoi"
  | "methode"
  | "projets"
  | "galerie"
  | "offres"
  | "deroule"
  | "faq"
  | "contact";

export interface HomeChapterDefinition {
  id: HomeChapterId;
  num: string;
  displayNum: string;
  label: Record<Lang, string>;
}

export const HOME_CHAPTERS: readonly HomeChapterDefinition[] = [
  { id: "top", num: "00", displayNum: "", label: { en: "Intro", vi: "Mở đầu" } },
  { id: "studio", num: "01", displayNum: "(001)", label: { en: "Workshop", vi: "Về xưởng" } },
  { id: "pour-qui", num: "02", displayNum: "(002)", label: { en: "Species", vi: "Loài OC" } },
  { id: "pourquoi", num: "03", displayNum: "(003)", label: { en: "Craft", vi: "Chi tiết" } },
  { id: "methode", num: "04", displayNum: "(004)", label: { en: "Method", vi: "3 Bước" } },
  { id: "projets", num: "05", displayNum: "(005)", label: { en: "Projects", vi: "Dự án" } },
  { id: "galerie", num: "06", displayNum: "(006)", label: { en: "Gallery", vi: "Thư viện" } },
  { id: "offres", num: "07", displayNum: "(007)", label: { en: "Tiers", vi: "Hạng mục" } },
  { id: "deroule", num: "08", displayNum: "(008)", label: { en: "Process", vi: "Quy trình" } },
  { id: "faq", num: "09", displayNum: "(009)", label: { en: "FAQ", vi: "FAQ" } },
  { id: "contact", num: "10", displayNum: "(010)", label: { en: "Quote", vi: "Báo giá" } },
] as const;

export function getChapterDisplayNum(id: HomeChapterId): string {
  return HOME_CHAPTERS.find((chapter) => chapter.id === id)?.displayNum ?? "";
}

export function getChaptersForLang(lang: Lang): { id: HomeChapterId; num: string; label: string }[] {
  return HOME_CHAPTERS.map((chapter) => ({
    id: chapter.id,
    num: chapter.num,
    label: chapter.label[lang],
  }));
}
