"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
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

const getServerSnapshot = (): boolean | null => null;

export default function SakugaSoundToggle({
  className = "",
}: SakugaSoundToggleProps) {
  const { lang } = useLang();
  const { isDark } = useTheme();
  const enabled = useSyncExternalStore<boolean | null>(
    subscribeSakugaAudio,
    isSakugaAudioEnabled,
    getServerSnapshot
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const label = lang === "vi" ? "Âm thanh hiệu ứng" : "Sound effects";
  const isPressed = enabled ?? true;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = toggleSakugaAudio();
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
      aria-pressed={isPressed}
      aria-label={label}
      title={label}
      onClick={handleClick}
      className={cn(
        "inline-flex items-center justify-center w-9 h-9 sm:w-[38px] sm:h-[38px] rounded-full border-2 border-[var(--sticker-edge)] shadow-[2px_2px_0_var(--sticker-shadow)] active:scale-95 shrink-0 cursor-pointer",
        hydrated && "transition-colors duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sticker-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sticker-paper-3)]",
        enabled === true
          ? "bg-[var(--sticker-butter)] text-[var(--sticker-ink)] hover:bg-[var(--sticker-paper-2)]"
          : "bg-[var(--sticker-paper)] text-[var(--sticker-muted)] hover:text-[var(--sticker-ink)]",
        className
      )}
    >
      {enabled === null ? (
        <span className="w-[15px] h-[15px]" aria-hidden="true" />
      ) : enabled ? (
        <Volume2 className="w-[15px] h-[15px]" strokeWidth={2} aria-hidden="true" />
      ) : (
        <VolumeX className="w-[15px] h-[15px]" strokeWidth={2} aria-hidden="true" />
      )}
    </button>
  );
}
