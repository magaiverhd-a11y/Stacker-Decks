import { useSyncExternalStore } from 'react';
import {
  BASE_SKIN_ID,
  getOwnedSkins,
  isSkinOwned,
  useMetaProfile,
} from './metaProfile';

export type HeroArtStyle =
  | 'blood_moon'
  | 'celestial_gold'
  | 'frost_wraith'
  | 'dark_pixel_anime'
  | 'pixel_anime'
  | 'classic';

export const HERO_ART_STYLE_OPTIONS: Array<{
  id: HeroArtStyle;
  label: string;
  shortLabel: string;
  accentClass: string;
}> = [
  {
    id: 'blood_moon',
    label: 'Blood Moon',
    shortLabel: 'Blood',
    accentClass: 'bg-rose-500/18 border-rose-400/55 text-rose-200 hover:bg-rose-500/28',
  },
  {
    id: 'celestial_gold',
    label: 'Celestial Seraph',
    shortLabel: 'Seraph',
    accentClass: 'bg-amber-400/20 border-amber-300/60 text-amber-100 hover:bg-amber-400/30',
  },
  {
    id: 'frost_wraith',
    label: 'Abyssal Frost',
    shortLabel: 'Frost',
    accentClass: 'bg-cyan-500/18 border-cyan-400/55 text-cyan-200 hover:bg-cyan-500/28',
  },
  {
    id: 'dark_pixel_anime',
    label: 'Dark Fantasy Pixel',
    shortLabel: 'Dark Px',
    accentClass: 'bg-purple-500/18 border-purple-400/55 text-purple-200 hover:bg-purple-500/28',
  },
  {
    id: 'pixel_anime',
    label: 'Pixel Anime',
    shortLabel: 'Pixel',
    accentClass: 'bg-emerald-500/18 border-emerald-400/55 text-emerald-200 hover:bg-emerald-500/28',
  },
  {
    id: 'classic',
    label: 'Original',
    shortLabel: 'Orig',
    accentClass: 'bg-[#161C26] border-white/15 text-slate-200 hover:bg-[#1F2735]',
  },
];

const STORAGE_KEY = 'crownfall_hero_art_style_v4';

function isValidStyle(val: string | null): val is HeroArtStyle {
  return HERO_ART_STYLE_OPTIONS.some((opt) => opt.id === val);
}

let currentStyle: HeroArtStyle = (() => {
  if (typeof window === 'undefined') return BASE_SKIN_ID;
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return isValidStyle(saved) && isSkinOwned(saved) ? saved : BASE_SKIN_ID;
})();

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

export function getHeroArtStyle(): HeroArtStyle {
  if (!isSkinOwned(currentStyle)) {
    currentStyle = BASE_SKIN_ID;
  }
  return currentStyle;
}

export function setHeroArtStyle(next: HeroArtStyle): void {
  if (!isSkinOwned(next)) return;
  if (currentStyle === next) return;
  currentStyle = next;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, next);
  }
  notify();
}

export function toggleHeroArtStyle(): void {
  const owned = getOwnedSkins();
  const ownedOrdered = HERO_ART_STYLE_OPTIONS.map((o) => o.id).filter((id) =>
    owned.includes(id)
  );
  if (ownedOrdered.length <= 1) {
    setHeroArtStyle(ownedOrdered[0] ?? BASE_SKIN_ID);
    return;
  }
  const idx = ownedOrdered.indexOf(currentStyle);
  const next = ownedOrdered[(idx + 1) % ownedOrdered.length] ?? BASE_SKIN_ID;
  setHeroArtStyle(next);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useHeroArtStyle(): {
  heroArtStyle: HeroArtStyle;
  isPixelAnime: boolean;
  skinIndex: number;
  skinCount: number;
  ownedSkinCount: number;
  skinLabel: string;
  skinShortLabel: string;
  skinAccentClass: string;
  setHeroArtStyle: (next: HeroArtStyle) => void;
  toggleHeroArtStyle: () => void;
} {
  const meta = useMetaProfile();
  const heroArtStyle = useSyncExternalStore<HeroArtStyle>(
    subscribe,
    getHeroArtStyle,
    () => BASE_SKIN_ID
  );
  const idx = Math.max(
    0,
    HERO_ART_STYLE_OPTIONS.findIndex((opt) => opt.id === heroArtStyle)
  );
  const opt = HERO_ART_STYLE_OPTIONS[idx] ?? HERO_ART_STYLE_OPTIONS[3];
  return {
    heroArtStyle,
    isPixelAnime: heroArtStyle !== 'classic',
    skinIndex: idx + 1,
    skinCount: HERO_ART_STYLE_OPTIONS.length,
    ownedSkinCount: meta.ownedSkins.length,
    skinLabel: opt.label,
    skinShortLabel: opt.shortLabel,
    skinAccentClass: opt.accentClass,
    setHeroArtStyle,
    toggleHeroArtStyle,
  };
}

