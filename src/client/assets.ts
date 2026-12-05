import type { CSSProperties } from 'react';
import { GearRarity, HeroClassId, ShopDestinationId, SkillTree } from '../shared/gameTypes';
import { getHeroArtStyle, HeroArtStyle } from './heroArtStyle';

export const HERO_PORTRAITS: Record<HeroClassId, string> = {
  vanguard: '/src/assets/images/anime_hero_vanguard_1796167005544.jpg',
  shadowblade: '/src/assets/images/anime_hero_shadowblade_1796167006120.jpg',
  pyromancer: '/src/assets/images/anime_hero_pyromancer_1796167008138.jpg',
  warden: '/src/assets/images/anime_hero_warden_1796167007695.jpg',
  necromancer: '/src/assets/images/anime_hero_necromancer_1796167009481.jpg',
  megumin: '/src/assets/images/anime_hero_megumin_1796465360196.jpg',
};

export const PIXEL_ANIME_HERO_PORTRAITS: Record<HeroClassId, string> = {
  vanguard: '/src/assets/images/pixel_hero_vanguard_1796329863368.jpg',
  shadowblade: '/src/assets/images/pixel_hero_shadowblade_1796329864808.jpg',
  pyromancer: '/src/assets/images/pixel_hero_pyromancer_1796329866562.jpg',
  warden: '/src/assets/images/pixel_hero_warden_1796329867003.jpg',
  necromancer: '/src/assets/images/pixel_hero_necromancer_1796329867118.jpg',
  megumin: '/src/assets/images/dark_pixel_megumin_1796465361725.jpg',
};

export const DARK_PIXEL_HERO_PORTRAITS: Record<HeroClassId, string> = {
  vanguard: '/src/assets/images/dark_pixel_vanguard_1796330846072.jpg',
  shadowblade: '/src/assets/images/dark_pixel_shadowblade_1796330846337.jpg',
  pyromancer: '/src/assets/images/dark_pixel_pyromancer_1796330849895.jpg',
  warden: '/src/assets/images/dark_pixel_warden_1796330849506.jpg',
  necromancer: '/src/assets/images/dark_pixel_necromancer_1796330851371.jpg',
  megumin: '/src/assets/images/dark_pixel_megumin_1796465361725.jpg',
};

export const BLOOD_MOON_HERO_PORTRAITS: Record<HeroClassId, string> = {
  vanguard: '/src/assets/images/blood_pixel_vanguard_1796331885946.jpg',
  shadowblade: '/src/assets/images/blood_pixel_shadowblade_1796331888131.jpg',
  pyromancer: '/src/assets/images/blood_pixel_pyromancer_1796331888717.jpg',
  warden: '/src/assets/images/blood_pixel_warden_1796331889651.jpg',
  necromancer: '/src/assets/images/blood_pixel_necromancer_1796331892227.jpg',
  megumin: '/src/assets/images/dark_pixel_megumin_1796465361725.jpg',
};

export function getHeroPortrait(
  classId: HeroClassId,
  style: HeroArtStyle = getHeroArtStyle()
): string {
  if (style === 'blood_moon') return BLOOD_MOON_HERO_PORTRAITS[classId];
  if (style === 'celestial_gold') return PIXEL_ANIME_HERO_PORTRAITS[classId];
  if (style === 'frost_wraith') return DARK_PIXEL_HERO_PORTRAITS[classId];
  if (style === 'dark_pixel_anime') return DARK_PIXEL_HERO_PORTRAITS[classId];
  if (style === 'pixel_anime') return PIXEL_ANIME_HERO_PORTRAITS[classId];
  return HERO_PORTRAITS[classId];
}

export function getHeroPortraitImgStyle(
  style: HeroArtStyle = getHeroArtStyle()
): CSSProperties | undefined {
  if (style === 'classic') return undefined;
  if (style === 'celestial_gold') {
    return {
      imageRendering: 'pixelated',
      filter: 'sepia(0.55) saturate(1.85) hue-rotate(-10deg) brightness(1.15) contrast(1.08)',
    };
  }
  if (style === 'frost_wraith') {
    return {
      imageRendering: 'pixelated',
      filter: 'hue-rotate(172deg) saturate(1.45) brightness(1.08) contrast(1.12)',
    };
  }
  return { imageRendering: 'pixelated' };
}

export const STAGE_MAP_IMAGE = '/src/assets/images/map_arena_backdrop_1795936385956.jpg';
export const ARENA_BACKDROP_IMAGE = '/src/assets/images/colosseum_battlefield_1795936385846.jpg';

export const SCENE_WILDERNESS_HUNT = '/src/assets/images/scene_wilderness_hunt_1795939287545.jpg';
export const SCENE_QUEST_VAULT = '/src/assets/images/scene_quest_vault_1795939288656.jpg';
export const SCENE_BLACKSMITH_FORGE = '/src/assets/images/scene_blacksmith_forge_1795939289077.jpg';

// Dedicated 16:9 dark-fantasy shop interior backdrops
export const SHOP_BG_CARAVAN = '/src/assets/images/shop_bg_caravan_1796463522649.jpg';
export const SHOP_BG_ACADEMY = '/src/assets/images/shop_bg_academy_1796463523408.jpg';
export const SHOP_BG_CRUCIBLE = '/src/assets/images/shop_bg_crucible_1796463524104.jpg';
export const SHOP_BG_PAWN = '/src/assets/images/shop_bg_pawn_1796463526448.jpg';
export const SHOP_BG_FORTUNE = '/src/assets/images/shop_bg_fortune_1796463528136.jpg';
export const SHOP_BG_DICE_PIT = '/src/assets/images/shop_bg_dice_pit_1796463527697.jpg';

export interface ShopSceneTheme {
  backdropUrl: string;
  canvasFilter: string;
  tintOverlay: string;
  sparkColor: string;
  accentHex: string;
  borderClass: string;
  titleClass: string;
}

export const SHOP_SCENE_THEMES: Record<ShopDestinationId, ShopSceneTheme> = {
  marketplace_caravan: {
    backdropUrl: SHOP_BG_CARAVAN,
    canvasFilter: 'brightness(0.92) contrast(1.06) saturate(1.08)',
    tintOverlay: 'from-[#1a1106]/82 via-[#12111c]/68 to-[#0b0f17]/94',
    sparkColor: '#fde047',
    accentHex: '#fbbf24',
    borderClass: 'border-amber-400/50',
    titleClass: 'text-amber-100',
  },
  arcane_academy: {
    backdropUrl: SHOP_BG_ACADEMY,
    canvasFilter: 'brightness(0.92) contrast(1.08) saturate(1.12)',
    tintOverlay: 'from-[#081529]/82 via-[#0d1424]/70 to-[#0a0f18]/94',
    sparkColor: '#38bdf8',
    accentHex: '#38bdf8',
    borderClass: 'border-sky-400/50',
    titleClass: 'text-sky-100',
  },
  master_forge: {
    backdropUrl: SCENE_BLACKSMITH_FORGE,
    canvasFilter: 'brightness(0.92) contrast(1.08) saturate(1.12)',
    tintOverlay: 'from-[#241006]/82 via-[#16131c]/70 to-[#0b0f17]/94',
    sparkColor: '#fb923c',
    accentHex: '#fb923c',
    borderClass: 'border-orange-400/50',
    titleClass: 'text-orange-100',
  },
  salvage_yard: {
    backdropUrl: SCENE_WILDERNESS_HUNT,
    canvasFilter: 'brightness(0.84) contrast(1.14) sepia(0.42) hue-rotate(-18deg) saturate(1.25)',
    tintOverlay: 'from-[#221209]/84 via-[#181418]/72 to-[#0b0e16]/94',
    sparkColor: '#fdba74',
    accentHex: '#f97316',
    borderClass: 'border-orange-500/50',
    titleClass: 'text-orange-100',
  },
  alchemist_crucible: {
    backdropUrl: SHOP_BG_CRUCIBLE,
    canvasFilter: 'brightness(0.94) contrast(1.08) saturate(1.15)',
    tintOverlay: 'from-[#190c29]/82 via-[#121120]/70 to-[#0b0e18]/94',
    sparkColor: '#c084fc',
    accentHex: '#c084fc',
    borderClass: 'border-purple-400/50',
    titleClass: 'text-purple-100',
  },
  pawn_broker: {
    backdropUrl: SHOP_BG_PAWN,
    canvasFilter: 'brightness(0.92) contrast(1.06) saturate(1.08)',
    tintOverlay: 'from-[#091f17]/82 via-[#10181d]/70 to-[#0a0f16]/94',
    sparkColor: '#34d399',
    accentHex: '#34d399',
    borderClass: 'border-emerald-400/50',
    titleClass: 'text-emerald-100',
  },
  fortune_altar: {
    backdropUrl: SHOP_BG_FORTUNE,
    canvasFilter: 'brightness(0.94) contrast(1.08) saturate(1.12)',
    tintOverlay: 'from-[#220e2e]/82 via-[#151120]/70 to-[#0b0e18]/94',
    sparkColor: '#f0abfc',
    accentHex: '#e879f9',
    borderClass: 'border-fuchsia-400/50',
    titleClass: 'text-fuchsia-100',
  },
  relic_roulette: {
    backdropUrl: SCENE_QUEST_VAULT,
    canvasFilter: 'brightness(0.86) contrast(1.16) hue-rotate(255deg) saturate(1.38)',
    tintOverlay: 'from-[#260c2d]/82 via-[#161022]/70 to-[#0b0e18]/94',
    sparkColor: '#f472b6',
    accentHex: '#e879f9',
    borderClass: 'border-fuchsia-400/55',
    titleClass: 'text-fuchsia-100',
  },
  cursed_dice_pit: {
    backdropUrl: SHOP_BG_DICE_PIT,
    canvasFilter: 'brightness(0.94) contrast(1.1) saturate(1.12)',
    tintOverlay: 'from-[#280b16]/82 via-[#161019]/70 to-[#0b0e17]/94',
    sparkColor: '#fb7185',
    accentHex: '#fb7185',
    borderClass: 'border-rose-500/55',
    titleClass: 'text-rose-100',
  },
};

export const CARD_PATH_ART: Record<SkillTree, string> = {
  Warrior: '/src/assets/images/card_art_warrior_1796266787852.jpg',
  Bloodbath: '/src/assets/images/card_art_warrior_1796266787852.jpg',
  Thief: '/src/assets/images/card_art_assassin_1796266787586.jpg',
  Minstrel: '/src/assets/images/card_art_assassin_1796266787586.jpg',
  Ranger: '/src/assets/images/card_art_ranger_1796266788922.jpg',
  Beastmaster: '/src/assets/images/card_art_ranger_1796266788922.jpg',
  Wizard: '/src/assets/images/card_art_wizard_1796266790587.jpg',
  Explosion: '/src/assets/images/card_art_wizard_1796266790587.jpg',
  Necromancer: '/src/assets/images/card_art_necromancer_1796266790305.jpg',
  Witch: '/src/assets/images/card_art_necromancer_1796266790305.jpg',
};

export const PATH_HERO_PORTRAIT: Record<SkillTree, string> = {
  Warrior: HERO_PORTRAITS.vanguard,
  Bloodbath: HERO_PORTRAITS.vanguard,
  Thief: HERO_PORTRAITS.shadowblade,
  Minstrel: HERO_PORTRAITS.shadowblade,
  Ranger: HERO_PORTRAITS.warden,
  Beastmaster: HERO_PORTRAITS.warden,
  Wizard: HERO_PORTRAITS.pyromancer,
  Explosion: HERO_PORTRAITS.megumin,
  Necromancer: HERO_PORTRAITS.necromancer,
  Witch: HERO_PORTRAITS.necromancer,
};

export function getPathHeroPortrait(
  tree: SkillTree,
  style: HeroArtStyle = getHeroArtStyle()
): string {
  const map: Record<SkillTree, HeroClassId> = {
    Warrior: 'vanguard',
    Bloodbath: 'vanguard',
    Thief: 'shadowblade',
    Minstrel: 'shadowblade',
    Ranger: 'warden',
    Beastmaster: 'warden',
    Wizard: 'pyromancer',
    Explosion: 'megumin',
    Necromancer: 'necromancer',
    Witch: 'necromancer',
  };
  return getHeroPortrait(map[tree], style);
}

export const BIOME_FILTERS: Record<string, { filter: string; overlay: string; accent: string }> = {
  timberlands: {
    filter: 'brightness(0.86) contrast(1.06) saturate(1.02)',
    overlay: 'from-[#0d1117]/75 via-[#102016]/25 to-[#0d1117]/85',
    accent: 'text-emerald-400',
  },
  quarry: {
    filter: 'brightness(0.78) contrast(1.16) sepia(0.32) hue-rotate(-24deg) saturate(1.25)',
    overlay: 'from-[#160e0c]/80 via-[#3b190d]/30 to-[#0d1117]/88',
    accent: 'text-amber-400',
  },
  citadel: {
    filter: 'brightness(0.8) contrast(1.12) hue-rotate(85deg) saturate(0.82)',
    overlay: 'from-[#091318]/80 via-[#102a33]/35 to-[#0d1117]/88',
    accent: 'text-sky-400',
  },
  frostspire: {
    filter: 'brightness(0.84) contrast(1.1) hue-rotate(140deg) saturate(0.55)',
    overlay: 'from-[#0b131f]/80 via-[#1c2e4a]/35 to-[#0d1117]/88',
    accent: 'text-slate-200',
  },
  sanctum: {
    filter: 'brightness(0.72) contrast(1.22) sepia(0.35) hue-rotate(-45deg) saturate(1.35)',
    overlay: 'from-[#1a0a0d]/82 via-[#3c1118]/35 to-[#0d1117]/90',
    accent: 'text-rose-400',
  },
};

export const RARITY_TEXT: Record<GearRarity, string> = {
  common: 'text-slate-300',
  rare: 'text-sky-400',
  epic: 'text-amber-400',
  legendary: 'text-rose-400',
};

export const RARITY_BORDER: Record<GearRarity, string> = {
  common: 'border-slate-700/80',
  rare: 'border-sky-500/40',
  epic: 'border-amber-500/50',
  legendary: 'border-rose-500/60',
};

export const RARITY_HEX: Record<GearRarity, string> = {
  common: '#cbd5e1',
  rare: '#38bdf8',
  epic: '#f59e0b',
  legendary: '#fb7185',
};

export const CLASS_ACCENT: Record<HeroClassId, string> = {
  vanguard: 'text-amber-300',
  shadowblade: 'text-slate-200',
  pyromancer: 'text-orange-400',
  warden: 'text-emerald-400',
  necromancer: 'text-purple-300',
  megumin: 'text-red-400',
};

export const TREE_STYLE: Record<SkillTree, { text: string; border: string; bg: string }> = {
  Warrior: {
    text: 'text-sky-300',
    border: 'border-sky-500/45',
    bg: 'bg-sky-950/35',
  },
  Bloodbath: {
    text: 'text-red-300',
    border: 'border-red-500/50',
    bg: 'bg-red-950/35',
  },
  Thief: {
    text: 'text-yellow-300',
    border: 'border-yellow-500/45',
    bg: 'bg-yellow-950/30',
  },
  Minstrel: {
    text: 'text-pink-300',
    border: 'border-pink-500/45',
    bg: 'bg-pink-950/35',
  },
  Ranger: {
    text: 'text-emerald-300',
    border: 'border-emerald-500/45',
    bg: 'bg-emerald-950/30',
  },
  Beastmaster: {
    text: 'text-lime-300',
    border: 'border-lime-500/45',
    bg: 'bg-lime-950/30',
  },
  Wizard: {
    text: 'text-amber-300',
    border: 'border-amber-500/45',
    bg: 'bg-amber-950/30',
  },
  Explosion: {
    text: 'text-orange-300',
    border: 'border-orange-500/50',
    bg: 'bg-orange-950/35',
  },
  Necromancer: {
    text: 'text-purple-300',
    border: 'border-purple-500/45',
    bg: 'bg-purple-950/35',
  },
  Witch: {
    text: 'text-fuchsia-300',
    border: 'border-fuchsia-500/45',
    bg: 'bg-fuchsia-950/35',
  },
};
