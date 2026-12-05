import { useSyncExternalStore } from 'react';
import {
  CLASS_STARTING_PATH,
  HERO_CLASSES,
  HERO_CLASS_LIST,
  PREP_SKILL_CATALOG,
  SKILL_CATALOG,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
  getPathPassives,
  getPathPrepSkills,
  getPathTurnCards,
  getPathUltimates,
} from '../shared/gameData';
import type {
  BuildPathId,
  HeroClassId,
  PrepSkillId,
  SkillId,
  TurnCardId,
  UltimateChoiceId,
} from '../shared/gameTypes';

export type MetaSkinId =
  | 'blood_moon'
  | 'celestial_gold'
  | 'frost_wraith'
  | 'dark_pixel_anime'
  | 'pixel_anime'
  | 'classic';

export const BASE_SKIN_ID: MetaSkinId = 'dark_pixel_anime'; // S4

export interface SkinStoreItem {
  id: MetaSkinId;
  code: string; // S1..S6
  name: string;
  rarity: 'base' | 'common' | 'rare' | 'epic' | 'legendary';
  price: number;
  tagline: string;
}

export const SKIN_STORE_CATALOG: SkinStoreItem[] = [
  {
    id: 'dark_pixel_anime',
    code: 'S4',
    name: 'Dark Fantasy Pixel',
    rarity: 'base',
    price: 0,
    tagline: 'Default obsidian dark-fantasy champion sprite set.',
  },
  {
    id: 'classic',
    code: 'S6',
    name: 'Classic Fantasy',
    rarity: 'common',
    price: 120,
    tagline: 'Hand-painted dark-fantasy oil portrait edition.',
  },
  {
    id: 'pixel_anime',
    code: 'S5',
    name: 'Pixel Anime Sprite',
    rarity: 'rare',
    price: 200,
    tagline: 'Crisp retro-arcade battle sprites with vibrant contrast.',
  },
  {
    id: 'frost_wraith',
    code: 'S3',
    name: 'Frost Wraith Pixel',
    rarity: 'epic',
    price: 300,
    tagline: 'Glacial winter-forged palette bathed in pale frostlight.',
  },
  {
    id: 'blood_moon',
    code: 'S1',
    name: 'Blood Moon Pixel',
    rarity: 'epic',
    price: 400,
    tagline: 'Crimson eclipse aura with high-contrast war-banner shading.',
  },
  {
    id: 'celestial_gold',
    code: 'S2',
    name: 'Celestial Gold Pixel',
    rarity: 'legendary',
    price: 550,
    tagline: 'Gilded sovereign chroma reserved for Crownfall elites.',
  },
];

export const MAX_META_HERO_LEVEL = 5;

/** Cumulative Hero EXP thresholds for Lv. 1 → Lv. 5 */
export const HERO_LEVEL_EXP_THRESHOLDS = [0, 100, 260, 480, 760] as const;

export function getHeroLevelFromExp(exp: number): number {
  let lvl = 1;
  for (let i = 1; i < HERO_LEVEL_EXP_THRESHOLDS.length; i += 1) {
    if (exp >= HERO_LEVEL_EXP_THRESHOLDS[i]) {
      lvl = i + 1;
    }
  }
  return Math.min(MAX_META_HERO_LEVEL, lvl);
}

export function getHeroLevelProgress(exp: number): {
  level: number;
  currentLevelExp: number;
  nextLevelExp: number;
  expIntoLevel: number;
  expNeededForNext: number;
  pct: number;
  isMax: boolean;
} {
  const level = getHeroLevelFromExp(exp);
  const currentLevelExp = HERO_LEVEL_EXP_THRESHOLDS[level - 1] ?? 0;
  if (level >= MAX_META_HERO_LEVEL) {
    return {
      level,
      currentLevelExp,
      nextLevelExp: currentLevelExp,
      expIntoLevel: 0,
      expNeededForNext: 0,
      pct: 100,
      isMax: true,
    };
  }
  const nextLevelExp = HERO_LEVEL_EXP_THRESHOLDS[level] ?? currentLevelExp + 200;
  const expIntoLevel = Math.max(0, exp - currentLevelExp);
  const expNeededForNext = Math.max(1, nextLevelExp - currentLevelExp);
  return {
    level,
    currentLevelExp,
    nextLevelExp,
    expIntoLevel,
    expNeededForNext,
    pct: Math.min(100, Math.round((expIntoLevel / expNeededForNext) * 100)),
    isMax: false,
  };
}

export type DeckCardBucket = 'active' | 'passive' | 'prep' | 'ult';

export interface HeroDeckCardEntry {
  key: string; // e.g. "active:warrior_cleave", "passive:warrior_passive", "prep:...", "ult:..."
  bucket: DeckCardBucket;
  id: string;
  name: string;
  subtitle: string;
  description: string;
  unlockLevel: number;
  path: BuildPathId;
  highTier?: boolean;
}

/**
 * Deterministic out-of-game card unlock track per Hero (Lv. 1 → Lv. 5).
 * Every Hero starts with a playable Lv. 1 Base Deck and unlocks fresh Preps,
 * Ultimates, Passives, and high-tier Actives as they gain Hero EXP.
 */
export function getHeroDeckCatalog(classId: HeroClassId): HeroDeckCardEntry[] {
  const path = CLASS_STARTING_PATH[classId];
  const entries: HeroDeckCardEntry[] = [];

  // 1) Preparation Skills (3 per path: Lv 1, Lv 2, Lv 4)
  const preps = getPathPrepSkills(path);
  const prepLevels = [1, 2, 4];
  preps.forEach((prepId: PrepSkillId, idx) => {
    const def = PREP_SKILL_CATALOG[prepId];
    if (!def) return;
    entries.push({
      key: `prep:${prepId}`,
      bucket: 'prep',
      id: prepId,
      name: def.name,
      subtitle: def.shortTag,
      description: def.description,
      unlockLevel: prepLevels[idx] ?? 4,
      path,
    });
  });

  // 2) Ultimate Skills (3 per path: Lv 1, Lv 3, Lv 5)
  const ults = getPathUltimates(path);
  const ultLevels = [1, 3, 5];
  ults.forEach((ultId: UltimateChoiceId, idx) => {
    const def = ULTIMATE_CHOICE_CATALOG[ultId];
    if (!def) return;
    entries.push({
      key: `ult:${ultId}`,
      bucket: 'ult',
      id: ultId,
      name: def.name,
      subtitle: def.shortTag,
      description: def.description,
      unlockLevel: ultLevels[idx] ?? 5,
      path,
    });
  });

  // 3) Active Turn Cards (6–12 per path: ~50% Lv 1 Base, rest spread across Lv 2..5)
  const actives = getPathTurnCards(path, true);
  const baseActiveCount = Math.max(3, Math.ceil(actives.length * 0.5));
  const extraActiveCount = Math.max(1, actives.length - baseActiveCount);
  actives.forEach((cardId: TurnCardId, idx) => {
    const def = TURN_CARD_CATALOG[cardId];
    if (!def) return;
    let unlockLevel = 1;
    if (idx >= baseActiveCount) {
      const extraIdx = idx - baseActiveCount;
      const ratio = extraIdx / extraActiveCount;
      if (def.highTier || idx === actives.length - 1) {
        unlockLevel = 5;
      } else if (ratio < 0.34) {
        unlockLevel = 2;
      } else if (ratio < 0.68) {
        unlockLevel = 3;
      } else {
        unlockLevel = 4;
      }
    }
    entries.push({
      key: `active:${cardId}`,
      bucket: 'active',
      id: cardId,
      name: def.name,
      subtitle: `CD ${def.cooldownTurns} · ${def.shortTag(1)}`,
      description: def.descriptionByStacks(1),
      unlockLevel,
      path,
      highTier: Boolean(def.highTier),
    });
  });

  // 4) Passive Skills (2–12 per path: at least 1 at Lv 1, rest spread across Lv 2..5)
  const passives = getPathPassives(path);
  const basePassiveCount = passives.length <= 2 ? 1 : Math.ceil(passives.length * 0.5);
  const extraPassiveCount = Math.max(1, passives.length - basePassiveCount);
  passives.forEach((skillId: SkillId, idx) => {
    const def = SKILL_CATALOG[skillId];
    if (!def) return;
    let unlockLevel = 1;
    if (idx >= basePassiveCount) {
      if (passives.length <= 2) {
        unlockLevel = 2;
      } else {
        const extraIdx = idx - basePassiveCount;
        const ratio = extraIdx / extraPassiveCount;
        if (ratio < 0.34) unlockLevel = 2;
        else if (ratio < 0.68) unlockLevel = 3;
        else if (idx === passives.length - 1) unlockLevel = 5;
        else unlockLevel = 4;
      }
    }
    entries.push({
      key: `passive:${skillId}`,
      bucket: 'passive',
      id: skillId,
      name: def.name,
      subtitle: def.statSummary,
      description: def.descriptionByRank(1),
      unlockLevel,
      path,
    });
  });

  return entries;
}

export const MIN_ENABLED_PER_BUCKET: Record<DeckCardBucket, number> = {
  active: 3,
  passive: 1,
  prep: 1,
  ult: 1,
};

export interface PlacementPayout {
  place: number;
  title: string;
  rankedLp: number;
  heroExpRanked: number;
  heroExpAsync: number;
  fragmentsRanked: number;
  fragmentsAsync: number;
  tone: string;
}

export const PLACEMENT_PAYOUTS: PlacementPayout[] = [
  {
    place: 1,
    title: 'Crown Champion',
    rankedLp: 42,
    heroExpRanked: 160,
    heroExpAsync: 120,
    fragmentsRanked: 110,
    fragmentsAsync: 80,
    tone: 'text-amber-300 border-amber-400/60 bg-amber-500/12',
  },
  {
    place: 2,
    title: 'Runner-Up',
    rankedLp: 28,
    heroExpRanked: 125,
    heroExpAsync: 95,
    fragmentsRanked: 85,
    fragmentsAsync: 65,
    tone: 'text-slate-200 border-slate-300/45 bg-slate-400/10',
  },
  {
    place: 3,
    title: 'Podium Finish',
    rankedLp: 18,
    heroExpRanked: 100,
    heroExpAsync: 80,
    fragmentsRanked: 65,
    fragmentsAsync: 50,
    tone: 'text-orange-300 border-orange-400/45 bg-orange-500/10',
  },
  {
    place: 4,
    title: 'Top Half',
    rankedLp: 10,
    heroExpRanked: 85,
    heroExpAsync: 65,
    fragmentsRanked: 50,
    fragmentsAsync: 40,
    tone: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/10',
  },
  {
    place: 5,
    title: 'Contender',
    rankedLp: -6,
    heroExpRanked: 65,
    heroExpAsync: 50,
    fragmentsRanked: 35,
    fragmentsAsync: 28,
    tone: 'text-slate-300 border-white/12 bg-white/5',
  },
  {
    place: 6,
    title: 'Challenger',
    rankedLp: -14,
    heroExpRanked: 55,
    heroExpAsync: 45,
    fragmentsRanked: 28,
    fragmentsAsync: 22,
    tone: 'text-slate-400 border-white/10 bg-white/4',
  },
  {
    place: 7,
    title: 'Eliminated',
    rankedLp: -22,
    heroExpRanked: 45,
    heroExpAsync: 35,
    fragmentsRanked: 22,
    fragmentsAsync: 18,
    tone: 'text-rose-300/80 border-rose-500/25 bg-rose-500/5',
  },
  {
    place: 8,
    title: 'First Out',
    rankedLp: -28,
    heroExpRanked: 40,
    heroExpAsync: 30,
    fragmentsRanked: 18,
    fragmentsAsync: 15,
    tone: 'text-rose-400/85 border-rose-500/30 bg-rose-500/8',
  },
];

export function getPlacementPayout(place: number): PlacementPayout {
  const clamped = Math.max(1, Math.min(8, Math.round(place)));
  return PLACEMENT_PAYOUTS.find((p) => p.place === clamped) ?? PLACEMENT_PAYOUTS[PLACEMENT_PAYOUTS.length - 1];
}

export interface HeroMetaProgress {
  exp: number;
  matchesPlayed: number;
  wins: number;
  topFour: number;
}

export interface MatchRewardReceipt {
  matchKey: string;
  classId: HeroClassId;
  placement: number;
  isRanked: boolean;
  expGained: number;
  fragmentsGained: number;
  lpDelta: number;
  levelBefore: number;
  levelAfter: number;
  newlyUnlockedCardNames: string[];
}

export interface MetaProfileState {
  fragments: number;
  rankedLp: number;
  ownedSkins: MetaSkinId[];
  heroes: Record<HeroClassId, HeroMetaProgress>;
  disabledCardKeysByHero: Record<HeroClassId, string[]>;
  awardedMatches: Record<string, MatchRewardReceipt>;
  claimedBountyIds: string[];
}

const STORAGE_KEY = 'crownfall_meta_profile_v1';

function createInitialHeroes(): Record<HeroClassId, HeroMetaProgress> {
  const out = {} as Record<HeroClassId, HeroMetaProgress>;
  for (const cls of HERO_CLASS_LIST) {
    out[cls.id] = { exp: 0, matchesPlayed: 0, wins: 0, topFour: 0 };
  }
  return out;
}

function createInitialDisabledMap(): Record<HeroClassId, string[]> {
  const out = {} as Record<HeroClassId, string[]>;
  for (const cls of HERO_CLASS_LIST) {
    out[cls.id] = [];
  }
  return out;
}

function createDefaultState(): MetaProfileState {
  return {
    fragments: 120,
    rankedLp: 400,
    ownedSkins: [BASE_SKIN_ID], // S4 is the base unlocked skin; all others locked
    heroes: createInitialHeroes(),
    disabledCardKeysByHero: createInitialDisabledMap(),
    awardedMatches: {},
    claimedBountyIds: [],
  };
}

function loadState(): MetaProfileState {
  if (typeof window === 'undefined') return createDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<MetaProfileState>;
    const defaults = createDefaultState();

    const validSkinIds = new Set<MetaSkinId>(SKIN_STORE_CATALOG.map((s) => s.id));
    const owned = Array.isArray(parsed.ownedSkins)
      ? parsed.ownedSkins.filter((s): s is MetaSkinId => validSkinIds.has(s))
      : [];
    if (!owned.includes(BASE_SKIN_ID)) {
      owned.unshift(BASE_SKIN_ID);
    }

    const heroes = createInitialHeroes();
    if (parsed.heroes && typeof parsed.heroes === 'object') {
      for (const cls of HERO_CLASS_LIST) {
        const h = parsed.heroes[cls.id];
        if (h && typeof h === 'object') {
          heroes[cls.id] = {
            exp: Math.max(0, Number(h.exp) || 0),
            matchesPlayed: Math.max(0, Number(h.matchesPlayed) || 0),
            wins: Math.max(0, Number(h.wins) || 0),
            topFour: Math.max(0, Number(h.topFour) || 0),
          };
        }
      }
    }

    const disabledCardKeysByHero = createInitialDisabledMap();
    if (parsed.disabledCardKeysByHero && typeof parsed.disabledCardKeysByHero === 'object') {
      for (const cls of HERO_CLASS_LIST) {
        const arr = parsed.disabledCardKeysByHero[cls.id];
        if (Array.isArray(arr)) {
          disabledCardKeysByHero[cls.id] = arr.filter((k): k is string => typeof k === 'string');
        }
      }
    }

    return {
      fragments: Math.max(0, Number(parsed.fragments ?? defaults.fragments) || 0),
      rankedLp: Math.max(0, Number(parsed.rankedLp ?? defaults.rankedLp) || 0),
      ownedSkins: Array.from(new Set(owned)),
      heroes,
      disabledCardKeysByHero,
      awardedMatches:
        parsed.awardedMatches && typeof parsed.awardedMatches === 'object'
          ? parsed.awardedMatches
          : {},
      claimedBountyIds: Array.isArray(parsed.claimedBountyIds)
        ? parsed.claimedBountyIds.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return createDefaultState();
  }
}

let state: MetaProfileState = loadState();
const listeners = new Set<() => void>();

function saveAndEmit(next: MetaProfileState) {
  state = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }
  listeners.forEach((fn) => fn());
}

export function subscribeMetaProfile(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getMetaProfileSnapshot(): MetaProfileState {
  return state;
}

export function useMetaProfile(): MetaProfileState {
  return useSyncExternalStore(subscribeMetaProfile, getMetaProfileSnapshot, getMetaProfileSnapshot);
}

export function isSkinOwned(skinId: MetaSkinId): boolean {
  return state.ownedSkins.includes(skinId);
}

export function getOwnedSkins(): MetaSkinId[] {
  return state.ownedSkins;
}

export function purchaseSkin(skinId: MetaSkinId): { ok: boolean; reason?: string } {
  const item = SKIN_STORE_CATALOG.find((s) => s.id === skinId);
  if (!item) return { ok: false, reason: 'Unknown skin.' };
  if (state.ownedSkins.includes(skinId)) return { ok: true };
  if (state.fragments < item.price) {
    return { ok: false, reason: `Need ${item.price - state.fragments} more Fragments.` };
  }
  saveAndEmit({
    ...state,
    fragments: state.fragments - item.price,
    ownedSkins: [...state.ownedSkins, skinId],
  });
  return { ok: true };
}

/**
 * Returns the exact list of card keys ("active:...", "passive:...", "prep:...", "ult:...")
 * that should be excluded from in-battle drafts for this Hero:
 *  - Cards still LOCKED behind a higher Hero Level
 *  - Unlocked cards the player manually benched/toggled OFF in Deck Base
 */
export function getExcludedDeckKeysForHero(classId: HeroClassId): string[] {
  const progress = state.heroes[classId] ?? { exp: 0, matchesPlayed: 0, wins: 0, topFour: 0 };
  const heroLevel = getHeroLevelFromExp(progress.exp);
  const catalog = getHeroDeckCatalog(classId);
  const disabledSet = new Set(state.disabledCardKeysByHero[classId] ?? []);
  const excluded: string[] = [];

  for (const card of catalog) {
    if (card.unlockLevel > heroLevel || disabledSet.has(card.key)) {
      excluded.push(card.key);
    }
  }
  return excluded;
}

export function toggleDeckBaseCard(
  classId: HeroClassId,
  cardKey: string
): { ok: boolean; reason?: string } {
  const catalog = getHeroDeckCatalog(classId);
  const target = catalog.find((c) => c.key === cardKey);
  if (!target) return { ok: false, reason: 'Card not found.' };

  const heroLevel = getHeroLevelFromExp(state.heroes[classId]?.exp ?? 0);
  if (target.unlockLevel > heroLevel) {
    return {
      ok: false,
      reason: `Unlocks at ${HERO_CLASSES[classId].name} Lv. ${target.unlockLevel}.`,
    };
  }

  const currentDisabled = new Set(state.disabledCardKeysByHero[classId] ?? []);
  if (currentDisabled.has(cardKey)) {
    currentDisabled.delete(cardKey);
  } else {
    // Enforce minimum enabled cards per bucket so battle drafts stay healthy
    const unlockedInBucket = catalog.filter(
      (c) => c.bucket === target.bucket && c.unlockLevel <= heroLevel
    );
    const enabledCountAfter = unlockedInBucket.filter(
      (c) => c.key !== cardKey && !currentDisabled.has(c.key)
    ).length;
    const minRequired = MIN_ENABLED_PER_BUCKET[target.bucket];
    if (enabledCountAfter < minRequired) {
      return {
        ok: false,
        reason: `Keep at least ${minRequired} ${target.bucket} card${minRequired > 1 ? 's' : ''} active in your Deck Base.`,
      };
    }
    currentDisabled.add(cardKey);
  }

  saveAndEmit({
    ...state,
    disabledCardKeysByHero: {
      ...state.disabledCardKeysByHero,
      [classId]: Array.from(currentDisabled),
    },
  });
  return { ok: true };
}

export function enableAllUnlockedCardsForHero(classId: HeroClassId): void {
  saveAndEmit({
    ...state,
    disabledCardKeysByHero: {
      ...state.disabledCardKeysByHero,
      [classId]: [],
    },
  });
}

export function awardMatchRewards(params: {
  matchKey: string;
  classId: HeroClassId;
  placement: number;
  isRanked: boolean;
}): MatchRewardReceipt {
  const { matchKey, classId, placement, isRanked } = params;
  const existing = state.awardedMatches[matchKey];
  if (existing) return existing;

  const payout = getPlacementPayout(placement);
  const expGained = isRanked ? payout.heroExpRanked : payout.heroExpAsync;
  const fragmentsGained = isRanked ? payout.fragmentsRanked : payout.fragmentsAsync;
  const lpDelta = isRanked ? payout.rankedLp : 0;

  const prevHero = state.heroes[classId] ?? { exp: 0, matchesPlayed: 0, wins: 0, topFour: 0 };
  const levelBefore = getHeroLevelFromExp(prevHero.exp);
  const nextExp = prevHero.exp + expGained;
  const levelAfter = getHeroLevelFromExp(nextExp);

  const newlyUnlockedCardNames =
    levelAfter > levelBefore
      ? getHeroDeckCatalog(classId)
          .filter((c) => c.unlockLevel > levelBefore && c.unlockLevel <= levelAfter)
          .map((c) => c.name)
      : [];

  const receipt: MatchRewardReceipt = {
    matchKey,
    classId,
    placement,
    isRanked,
    expGained,
    fragmentsGained,
    lpDelta,
    levelBefore,
    levelAfter,
    newlyUnlockedCardNames,
  };

  saveAndEmit({
    ...state,
    fragments: state.fragments + fragmentsGained,
    rankedLp: Math.max(0, state.rankedLp + lpDelta),
    heroes: {
      ...state.heroes,
      [classId]: {
        exp: nextExp,
        matchesPlayed: prevHero.matchesPlayed + 1,
        wins: prevHero.wins + (placement === 1 ? 1 : 0),
        topFour: prevHero.topFour + (placement <= 4 ? 1 : 0),
      },
    },
    awardedMatches: {
      ...state.awardedMatches,
      [matchKey]: receipt,
    },
  });

  return receipt;
}

export function claimMetaBounty(params: {
  bountyId: string;
  classId: HeroClassId;
  fragments: number;
  heroExp: number;
}): { ok: boolean; leveledUp?: boolean; newLevel?: number } {
  const { bountyId, classId, fragments, heroExp } = params;
  if (state.claimedBountyIds.includes(bountyId)) {
    return { ok: false };
  }
  const prevHero = state.heroes[classId] ?? { exp: 0, matchesPlayed: 0, wins: 0, topFour: 0 };
  const levelBefore = getHeroLevelFromExp(prevHero.exp);
  const nextExp = prevHero.exp + heroExp;
  const levelAfter = getHeroLevelFromExp(nextExp);

  saveAndEmit({
    ...state,
    fragments: state.fragments + fragments,
    heroes: {
      ...state.heroes,
      [classId]: {
        ...prevHero,
        exp: nextExp,
      },
    },
    claimedBountyIds: [...state.claimedBountyIds, bountyId],
  });

  return { ok: true, leveledUp: levelAfter > levelBefore, newLevel: levelAfter };
}

export function getRankTierForLp(lp: number): {
  name: string;
  color: string;
  nextTierName: string | null;
  lpToNext: number;
} {
  const tiers = [
    { name: 'Bronze', min: 0, color: 'text-orange-400' },
    { name: 'Silver', min: 400, color: 'text-slate-300' },
    { name: 'Gold', min: 900, color: 'text-amber-300' },
    { name: 'Platinum', min: 1500, color: 'text-cyan-300' },
    { name: 'Diamond', min: 2200, color: 'text-sky-300' },
    { name: 'Master', min: 3000, color: 'text-fuchsia-300' },
  ];
  let idx = 0;
  for (let i = 0; i < tiers.length; i += 1) {
    if (lp >= tiers[i].min) idx = i;
  }
  const cur = tiers[idx];
  const next = tiers[idx + 1] ?? null;
  return {
    name: cur.name,
    color: cur.color,
    nextTierName: next ? next.name : null,
    lpToNext: next ? Math.max(0, next.min - lp) : 0,
  };
}
