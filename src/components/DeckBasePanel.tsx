import { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Layers,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { CLASS_ACCENT, getHeroPortrait, getHeroPortraitImgStyle } from '../client/assets';
import { useHeroArtStyle } from '../client/heroArtStyle';
import { useLayoutMode } from '../client/layoutMode';
import {
  DeckCardBucket,
  HERO_LEVEL_EXP_THRESHOLDS,
  HeroDeckCardEntry,
  MAX_META_HERO_LEVEL,
  MIN_ENABLED_PER_BUCKET,
  enableAllUnlockedCardsForHero,
  getHeroDeckCatalog,
  getHeroLevelProgress,
  toggleDeckBaseCard,
  useMetaProfile,
} from '../client/metaProfile';
import { soundFx } from '../client/sound';
import { BUILD_PATH_META, CLASS_STARTING_PATH, HERO_CLASSES, HERO_CLASS_LIST } from '../shared/gameData';
import type { HeroClassId, PrepSkillId, SkillId, TurnCardId, UltimateChoiceId } from '../shared/gameTypes';
import {
  CardArtBanner,
  CardVisualSpec,
  getPassiveSkillArt,
  getPrepSkillArt,
  getTurnCardArt,
  getUltimateArt,
} from './CardArtwork';

interface DeckBasePanelProps {
  selectedClass: HeroClassId;
  onSelectClass: (classId: HeroClassId) => void;
}

const BUCKET_META: Record<
  DeckCardBucket,
  { label: string; shortLabel: string; accent: string; topBar: string }
> = {
  active: {
    label: 'Active Skills',
    shortLabel: 'Actives',
    accent: 'text-amber-300',
    topBar: 'bg-amber-400',
  },
  passive: {
    label: 'Passives',
    shortLabel: 'Passives',
    accent: 'text-emerald-300',
    topBar: 'bg-emerald-400',
  },
  prep: {
    label: 'Preparations',
    shortLabel: 'Prep',
    accent: 'text-sky-300',
    topBar: 'bg-sky-400',
  },
  ult: {
    label: 'Ultimates',
    shortLabel: 'Ults',
    accent: 'text-fuchsia-300',
    topBar: 'bg-fuchsia-400',
  },
};

function getEntryArt(entry: HeroDeckCardEntry): CardVisualSpec {
  if (entry.bucket === 'active') return getTurnCardArt(entry.id as TurnCardId);
  if (entry.bucket === 'passive') return getPassiveSkillArt(entry.id as SkillId);
  if (entry.bucket === 'prep') return getPrepSkillArt(entry.id as PrepSkillId);
  return getUltimateArt(entry.id as UltimateChoiceId);
}

export function DeckBasePanel({ selectedClass, onSelectClass }: DeckBasePanelProps) {
  const { isPhone } = useLayoutMode();
  const { heroArtStyle } = useHeroArtStyle();
  const meta = useMetaProfile();

  const [bucketFilter, setBucketFilter] = useState<'all' | DeckCardBucket>('all');
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const heroDef = HERO_CLASSES[selectedClass];
  const heroPath = CLASS_STARTING_PATH[selectedClass];
  const heroProg = meta.heroes[selectedClass] ?? { exp: 0, matchesPlayed: 0, wins: 0, topFour: 0 };
  const lvInfo = getHeroLevelProgress(heroProg.exp);

  const catalog = useMemo(() => getHeroDeckCatalog(selectedClass), [selectedClass]);
  const disabledSet = useMemo(
    () => new Set(meta.disabledCardKeysByHero[selectedClass] ?? []),
    [meta.disabledCardKeysByHero, selectedClass]
  );

  const counts = useMemo(() => {
    let unlocked = 0;
    let enabled = 0;
    let locked = 0;
    const perBucket: Record<DeckCardBucket, { enabled: number; unlocked: number; total: number }> = {
      active: { enabled: 0, unlocked: 0, total: 0 },
      passive: { enabled: 0, unlocked: 0, total: 0 },
      prep: { enabled: 0, unlocked: 0, total: 0 },
      ult: { enabled: 0, unlocked: 0, total: 0 },
    };
    for (const c of catalog) {
      perBucket[c.bucket].total += 1;
      if (c.unlockLevel <= lvInfo.level) {
        unlocked += 1;
        perBucket[c.bucket].unlocked += 1;
        if (!disabledSet.has(c.key)) {
          enabled += 1;
          perBucket[c.bucket].enabled += 1;
        }
      } else {
        locked += 1;
      }
    }
    return { unlocked, enabled, locked, total: catalog.length, perBucket };
  }, [catalog, disabledSet, lvInfo.level]);

  const filteredCards = useMemo(() => {
    const base = bucketFilter === 'all' ? catalog : catalog.filter((c) => c.bucket === bucketFilter);
    return [...base].sort((a, b) => {
      const aUnlocked = a.unlockLevel <= lvInfo.level ? 0 : 1;
      const bUnlocked = b.unlockLevel <= lvInfo.level ? 0 : 1;
      if (aUnlocked !== bUnlocked) return aUnlocked - bUnlocked;
      if (a.unlockLevel !== b.unlockLevel) return a.unlockLevel - b.unlockLevel;
      return 0;
    });
  }, [bucketFilter, catalog, lvInfo.level]);

  const inspectedCard = useMemo(
    () => catalog.find((c) => c.key === inspectedKey) ?? filteredCards[0] ?? null,
    [catalog, filteredCards, inspectedKey]
  );

  const handleToggleCard = (card: HeroDeckCardEntry) => {
    setInspectedKey(card.key);
    const res = toggleDeckBaseCard(selectedClass, card.key);
    if (!res.ok) {
      soundFx.cardHover();
      setFeedbackMsg(res.reason ?? 'Cannot toggle this card.');
      return;
    }
    soundFx.cardSelect(true);
    setFeedbackMsg(null);
  };

  return (
    <div className="space-y-3">
      {/* 5-Hero Progression Selector Strip */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {HERO_CLASS_LIST.map((cls) => {
          const active = cls.id === selectedClass;
          const prog = meta.heroes[cls.id] ?? { exp: 0, matchesPlayed: 0, wins: 0, topFour: 0 };
          const info = getHeroLevelProgress(prog.exp);
          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => {
                soundFx.heroSelect(cls.id);
                onSelectClass(cls.id);
                setInspectedKey(null);
                setFeedbackMsg(null);
              }}
              className={`group rounded-xl border p-1.5 sm:p-2 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                active
                  ? 'bg-gradient-to-b from-[#231C12] to-[#131823] border-amber-400/80 ring-1 ring-amber-400/35'
                  : 'bg-[#121722] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <div className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg overflow-hidden bg-[#090C12] border border-white/10 shrink-0">
                  <img
                    src={getHeroPortrait(cls.id, heroArtStyle)}
                    alt={cls.name}
                    referrerPolicy="no-referrer"
                    style={getHeroPortraitImgStyle(heroArtStyle)}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] sm:text-xs font-display font-bold text-slate-100 truncate">
                    {cls.name}
                  </div>
                  <div className="font-mono text-[9px] sm:text-[10px] font-bold text-amber-300 tabular-nums">
                    Lv.{info.level}
                  </div>
                </div>
              </div>
              <div className="h-1 rounded-full bg-[#090D14] overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${Math.max(8, info.pct)}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Hero Level & Unlock Track Banner */}
      <section className="rounded-xl bg-[#141923] border border-white/10 p-3 sm:p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#090C12] border border-amber-400/40 shrink-0">
              <img
                src={getHeroPortrait(selectedClass, heroArtStyle)}
                alt={heroDef.name}
                referrerPolicy="no-referrer"
                style={getHeroPortraitImgStyle(heroArtStyle)}
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-sm sm:text-base font-bold text-slate-50">
                  {heroDef.name} Deck Base
                </h2>
                <span className={`text-xs font-semibold ${CLASS_ACCENT[selectedClass]}`}>
                  · {BUILD_PATH_META[heroPath].displayName}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
                <span className="text-amber-300 font-bold">
                  Lv. {lvInfo.level} / {MAX_META_HERO_LEVEL}
                </span>
                <span>·</span>
                <span>
                  {lvInfo.isMax
                    ? `${heroProg.exp} Total EXP (MAX)`
                    : `${lvInfo.expIntoLevel} / ${lvInfo.expNeededForNext} EXP to Lv. ${lvInfo.level + 1}`}
                </span>
                {!isPhone && (
                  <>
                    <span>·</span>
                    <span>
                      {heroProg.matchesPlayed} Matches · {heroProg.wins} Wins
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-slate-300 tabular-nums">
              In Battle: <strong className="text-emerald-300">{counts.enabled}</strong>/{counts.unlocked}
              {counts.locked > 0 && (
                <span className="text-slate-500"> · {counts.locked} Locked</span>
              )}
            </span>
            {disabledSet.size > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundFx.cardSelect(false);
                  enableAllUnlockedCardsForHero(selectedClass);
                  setFeedbackMsg(null);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#1C2433] hover:bg-[#263145] border border-white/10 text-[11px] font-semibold text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 text-amber-300" />
                Enable All
              </button>
            )}
          </div>
        </div>

        {/* Hero EXP Bar + 5-Level Card Unlock Track */}
        <div className="space-y-1.5">
          <div className="h-2 rounded-full bg-[#090D15] border border-white/8 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
              style={{ width: `${Math.max(4, lvInfo.pct)}%` }}
            />
          </div>
          <div className="grid grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5].map((lvl) => {
              const reached = lvInfo.level >= lvl;
              const unlockCount = catalog.filter((c) => c.unlockLevel === lvl).length;
              return (
                <div
                  key={lvl}
                  className={`rounded-lg border px-1.5 py-1 text-center font-mono text-[10px] tabular-nums ${
                    reached
                      ? 'border-amber-400/45 bg-amber-500/10 text-amber-200'
                      : 'border-white/8 bg-[#0C1018] text-slate-500'
                  }`}
                >
                  <div className="font-bold flex items-center justify-center gap-0.5">
                    {reached ? (
                      <Check className="w-2.5 h-2.5 text-emerald-300" />
                    ) : (
                      <Lock className="w-2.5 h-2.5 text-slate-500" />
                    )}
                    <span>Lv.{lvl}</span>
                  </div>
                  <div className="text-[9px] text-slate-400 truncate">
                    {lvl === 1 ? `${unlockCount} Base` : `+${unlockCount} Cards`}
                  </div>
                  {!isPhone && lvl > 1 && (
                    <div className="text-[8px] text-slate-500">
                      {HERO_LEVEL_EXP_THRESHOLDS[lvl - 1]} EXP
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bucket Filter Tabs + Selected Card Inspector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#141923] border border-white/10 overflow-x-auto">
          {(
            [
              { id: 'all', label: `All (${counts.enabled}/${counts.total})` },
              {
                id: 'active',
                label: `${isPhone ? 'Act' : 'Actives'} (${counts.perBucket.active.enabled}/${counts.perBucket.active.unlocked})`,
              },
              {
                id: 'passive',
                label: `${isPhone ? 'Pas' : 'Passives'} (${counts.perBucket.passive.enabled}/${counts.perBucket.passive.unlocked})`,
              },
              {
                id: 'prep',
                label: `Prep (${counts.perBucket.prep.enabled}/${counts.perBucket.prep.unlocked})`,
              },
              {
                id: 'ult',
                label: `Ult (${counts.perBucket.ult.enabled}/${counts.perBucket.ult.unlocked})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundFx.cardHover();
                setBucketFilter(tab.id);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                bucketFilter === tab.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] text-slate-400">
          Tap a card to inspect · Toggle <strong className="text-emerald-300">Use</strong> /{' '}
          <strong className="text-slate-300">Bench</strong> to control your battle draft pool.
        </p>
      </div>

      {/* Pinned 1-Click Inspector + Action Strip */}
      {inspectedCard && (() => {
        const isLocked = inspectedCard.unlockLevel > lvInfo.level;
        const isEnabled = !isLocked && !disabledSet.has(inspectedCard.key);
        const bMeta = BUCKET_META[inspectedCard.bucket];
        return (
          <div className="rounded-xl bg-[#111722] border border-amber-400/35 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`font-mono text-[10px] font-bold uppercase ${bMeta.accent}`}>
                  {bMeta.shortLabel}
                </span>
                <span className="font-display text-sm font-bold text-slate-50">
                  {inspectedCard.name}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  · {inspectedCard.subtitle}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-snug">{inspectedCard.description}</p>
              {feedbackMsg && (
                <p className="text-[11px] font-semibold text-amber-300 pt-0.5">{feedbackMsg}</p>
              )}
            </div>

            <div className="shrink-0">
              {isLocked ? (
                <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0E16] border border-white/12 text-xs font-mono font-bold text-slate-400">
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  Unlocks at {heroDef.name} Lv. {inspectedCard.unlockLevel}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleToggleCard(inspectedCard)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    isEnabled
                      ? 'bg-emerald-500/20 hover:bg-rose-500/20 border border-emerald-400/55 hover:border-rose-400/55 text-emerald-200 hover:text-rose-200'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  {isEnabled ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      In Battle Deck (Tap to Bench)
                    </>
                  ) : (
                    <>
                      <Layers className="w-3.5 h-3.5" />
                      Add Back to Battle Deck
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Deck Base Card Grid (3 per row on phone, 4 on desktop) */}
      <div
        className={`grid gap-2 ${
          isPhone ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
        }`}
      >
        {filteredCards.map((card) => {
          const isLocked = card.unlockLevel > lvInfo.level;
          const isBenched = !isLocked && disabledSet.has(card.key);
          const isEnabled = !isLocked && !isBenched;
          const isSelected = inspectedCard?.key === card.key;
          const bMeta = BUCKET_META[card.bucket];
          const art = getEntryArt(card);

          return (
            <div
              key={card.key}
              onClick={() => {
                soundFx.cardHover();
                setInspectedKey(card.key);
                setFeedbackMsg(null);
              }}
              className={`group relative rounded-xl border overflow-hidden transition-all cursor-pointer flex flex-col justify-between ${
                isLocked
                  ? 'bg-[#0C1018] border-white/8 opacity-65'
                  : isBenched
                    ? 'bg-[#10141E] border-slate-600/45 opacity-75'
                    : isSelected
                      ? 'bg-[#172030] border-amber-400 ring-1 ring-amber-400/45 shadow-lg shadow-amber-500/10'
                      : 'bg-[#131924] border-emerald-400/35 hover:border-amber-400/60'
              }`}
            >
              <CardArtBanner
                art={art}
                size="mini"
                topBarClass={isLocked ? 'bg-slate-600' : bMeta.topBar}
                topLeft={
                  <span className="px-1.5 py-0.5 rounded bg-black/70 font-mono text-[9px] font-bold uppercase text-slate-200">
                    {bMeta.shortLabel}
                  </span>
                }
                topRight={
                  isLocked ? (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/80 border border-amber-400/40 font-mono text-[9px] font-bold text-amber-300">
                      <Lock className="w-2.5 h-2.5" />
                      Lv.{card.unlockLevel}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleCard(card);
                      }}
                      className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-extrabold uppercase cursor-pointer transition-colors ${
                        isEnabled
                          ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                          : 'bg-slate-800 text-slate-300 border border-white/15 hover:bg-amber-500 hover:text-slate-950'
                      }`}
                    >
                      {isEnabled ? 'IN' : 'OFF'}
                    </button>
                  )
                }
              />

              <div className={`flex-1 flex flex-col justify-between ${isPhone ? 'p-1.5 gap-1' : 'p-2.5 gap-1.5'}`}>
                <div className="space-y-0.5">
                  <div
                    className={`font-display font-bold leading-tight truncate ${
                      isLocked ? 'text-slate-400' : 'text-slate-100'
                    } ${isPhone ? 'text-[10px]' : 'text-xs'}`}
                  >
                    {card.name}
                  </div>
                  <div
                    className={`font-mono truncate ${
                      isLocked ? 'text-slate-500' : bMeta.accent
                    } ${isPhone ? 'text-[8px]' : 'text-[10px]'}`}
                  >
                    {card.subtitle}
                  </div>
                </div>

                {!isPhone && (
                  <p className="text-[10px] text-slate-400 line-clamp-2 leading-snug">
                    {card.description}
                  </p>
                )}

                <div className="pt-1 border-t border-white/6 flex items-center justify-between text-[9px] font-mono">
                  {isLocked ? (
                    <span className="text-amber-300/80 inline-flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" />
                      Lv.{card.unlockLevel} Unlock
                    </span>
                  ) : isEnabled ? (
                    <span className="text-emerald-300 inline-flex items-center gap-1 font-bold">
                      <Check className="w-2.5 h-2.5" />
                      Active
                    </span>
                  ) : (
                    <span className="text-slate-400">Benched</span>
                  )}

                  {card.highTier && (
                    <span className="text-amber-300 inline-flex items-center gap-0.5">
                      <Crown className="w-2.5 h-2.5" />
                      {!isPhone && 'Elite'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Minimal rule reminder */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 px-1">
        <span className="inline-flex items-center gap-1.5">
          <Swords className="w-3.5 h-3.5 text-amber-400" />
          Min per battle deck: {MIN_ENABLED_PER_BUCKET.active} Actives · {MIN_ENABLED_PER_BUCKET.passive} Passive ·{' '}
          {MIN_ENABLED_PER_BUCKET.prep} Prep · {MIN_ENABLED_PER_BUCKET.ult} Ult.
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-amber-300/90">
          <Zap className="w-3.5 h-3.5" />
          Earn Hero EXP from matches to unlock Lv. 2–5 cards
        </span>
      </div>
    </div>
  );
}

// Keep Shield imported cleanly if needed later
export { Shield };
