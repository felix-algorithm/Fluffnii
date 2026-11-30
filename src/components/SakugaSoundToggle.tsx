"use client";

import React, { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { useLang } from "./LanguageProvider";
import { useTheme } from "./CircularRevealToggle";
import {
  isSakugaAudioEnabled,
  playSakugaSound,
  subscribeSakugaAudio,
  toggleSakugaAudio,
  unlockSakugaAudio,
} from "@/lib/sakugaAudio";
import { fireSakugaShardHover } from "@/lib/sakuga";
import { cn } from "@/lib/cn";

export interface SakugaSoundToggleProps {
  className?: string;
}

export default function SakugaSoundToggle({
  className = "",
}: SakugaSoundToggleProps) {
  const { lang } = useLang();
  const { isDark } = useTheme();
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    setEnabled(isSakugaAudioEnabled());
    return subscribeSakugaAudio(setEnabled);
  }, []);

  const label =
    lang === "vi"
      ? enabled
        ? "Tắt âm thanh hiệu ứng"
        : "Bật âm thanh hiệu ứng"
      : enabled
      ? "Mute sound effects"
      : "Enable sound effects";

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = toggleSakugaAudio();
    setEnabled(next);
    if (next) {
      unlockSakugaAudio();
      playSakugaSound("sparkle");
      fireSakugaShardHover(e.currentTarget, isDark);
    }
  };

  return (
    <button
      type="button"
      data-testid="sakuga-sound-toggle"
      aria-pressed={enabled}
      aria-label={label}
      title={label}
      onClick={handleClick}
      className={cn(
        "inline-flex items-center justify-center w-9 h-9 sm:w-[38px] sm:h-[38px] rounded-full border transition-colors duration-200 active:scale-95 shrink-0 cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-cream dark:focus-visible:ring-butter dark:focus-visible:ring-offset-night-surface",
        enabled
          ? "bg-taupe hover:bg-[#c7daee] border-ink/15 text-ink dark:bg-night-elevated dark:hover:bg-night-hover dark:border-cream/15 dark:text-cream"
          : "bg-cream/65 hover:bg-taupe/70 border-ink/15 text-ink/50 hover:text-ink/80 dark:bg-night-surface/75 dark:hover:bg-night-elevated dark:border-cream/15 dark:text-cream/45 dark:hover:text-cream/75",
        className
      )}
    >
      {enabled ? (
        <Volume2 className="w-[15px] h-[15px]" strokeWidth={2} aria-hidden="true" />
      ) : (
        <VolumeX className="w-[15px] h-[15px]" strokeWidth={2} aria-hidden="true" />
      )}
    </button>
  );
}
