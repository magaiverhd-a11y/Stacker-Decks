import { GearRarity, HeroClassId, SkillTree } from '../shared/gameTypes';

export const HERO_PORTRAITS: Record<HeroClassId, string> = {
  vanguard: '/src/assets/images/hero_vanguard_1795936381316.jpg',
  shadowblade: '/src/assets/images/hero_shadowblade_1795936382476.jpg',
  pyromancer: '/src/assets/images/hero_pyromancer_1795936383745.jpg',
  warden: '/src/assets/images/hero_warden_1795936385523.jpg',
  necromancer: '/src/assets/images/hero_necromancer_1796123620727.jpg',
};

export const STAGE_MAP_IMAGE = '/src/assets/images/map_arena_backdrop_1795936385956.jpg';
export const ARENA_BACKDROP_IMAGE = '/src/assets/images/colosseum_battlefield_1795936385846.jpg';

export const SCENE_WILDERNESS_HUNT = '/src/assets/images/scene_wilderness_hunt_1795939287545.jpg';
export const SCENE_QUEST_VAULT = '/src/assets/images/scene_quest_vault_1795939288656.jpg';
export const SCENE_BLACKSMITH_FORGE = '/src/assets/images/scene_blacksmith_forge_1795939289077.jpg';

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
};

export const TREE_STYLE: Record<SkillTree, { text: string; border: string; bg: string }> = {
  Juggernaut: {
    text: 'text-sky-300',
    border: 'border-sky-500/45',
    bg: 'bg-sky-950/35',
  },
  Flurry: {
    text: 'text-yellow-300',
    border: 'border-yellow-500/45',
    bg: 'bg-yellow-950/30',
  },
  Executioner: {
    text: 'text-rose-300',
    border: 'border-rose-500/45',
    bg: 'bg-rose-950/35',
  },
  Beastmaster: {
    text: 'text-emerald-300',
    border: 'border-emerald-500/45',
    bg: 'bg-emerald-950/30',
  },
  Artificer: {
    text: 'text-amber-300',
    border: 'border-amber-500/45',
    bg: 'bg-amber-950/30',
  },
  Occultist: {
    text: 'text-purple-300',
    border: 'border-purple-500/45',
    bg: 'bg-purple-950/35',
  },
};
