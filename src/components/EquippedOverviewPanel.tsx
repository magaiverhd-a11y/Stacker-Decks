import { useMemo } from 'react';
import { Flame, Gem, PawPrint, Shield, Sparkles, Swords, X } from 'lucide-react';
import { RARITY_TEXT, TREE_STYLE } from '../client/assets';
import {
  COMPANION_CATALOG,
  formatBonusLine,
  MAX_TURN_SLOTS,
  PREP_SKILL_CATALOG,
  SKILL_CATALOG,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
} from '../shared/gameData';
import { BuildPathId, PlayerState } from '../shared/gameTypes';

interface EquippedOverviewPanelProps {
  me: PlayerState;
  editable?: boolean;
  compact?: boolean;
  onRemoveTurnSlot?: (slotIndex: number) => void;
  onRemovePassiveSlot?: (slotIndex: number) => void;
  onUnequipRelic?: (relicId: string) => void;
  onRemoveCompanionSlot?: (slotIndex: number) => void;
}

const SYNERGY_TIERS = [4, 8, 16, 32] as const;

function nextTierTarget(count: number): number {
  for (const t of SYNERGY_TIERS) {
    if (count < t) return t;
  }
  return 32;
}

export function EquippedOverviewPanel({
  me,
  editable = false,
  compact = false,
  onRemoveTurnSlot,
  onRemovePassiveSlot,
  onUnequipRelic,
  onRemoveCompanionSlot,
}: EquippedOverviewPanelProps) {
  const prepDef = me.prepSkillId ? PREP_SKILL_CATALOG[me.prepSkillId] : null;
  const ultDef = me.ultimateId ? ULTIMATE_CHOICE_CATALOG[me.ultimateId] : null;

  const activeSlots = Array.from({ length: MAX_TURN_SLOTS }, (_, idx) => {
    const entry = me.turnSlots[idx] ?? null;
    const def = entry ? TURN_CARD_CATALOG[entry.cardId] : null;
    return { idx, entry, def };
  });

  const passiveSlots = Array.from({ length: me.unlockedPassiveSlots }, (_, idx) => {
    const skillId = me.equippedPassives[idx] ?? null;
    const def = skillId ? SKILL_CATALOG[skillId] : null;
    const rank = skillId ? (me.ownedPassives[skillId] ?? 1) : 0;
    return { idx, skillId, def, rank };
  });

  // Active path card counts (sorted highest first)
  const pathSynergies = useMemo(() => {
    const counts = me.pathCardCounts ?? {};
    return (Object.entries(counts) as Array<[BuildPathId, number]>)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [me.pathCardCounts]);

  const equippedActivesCount = activeSlots.filter((s) => s.entry !== null).length;
  const equippedPassivesCount = passiveSlots.filter((s) => s.def !== null).length;

  return (
    <div
      className={`rounded-xl border border-white/10 bg-[#101520] ${
        compact ? 'p-2.5 space-y-2.5' : 'p-3.5 space-y-3.5'
      }`}
    >
      {/* Header & Summary Counts */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-white/8">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-100 leading-tight">
            Equipped Skills Overview
          </h3>
          <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-sky-300">{prepDef ? '1 Prep' : '0 Prep'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-rose-300">
              {equippedActivesCount}/{MAX_TURN_SLOTS} Actives
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-300">{ultDef ? '1 Ult' : '0 Ult'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-purple-300">
              {equippedPassivesCount}/{me.unlockedPassiveSlots} Passives
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-orange-300">
              {me.equippedRelics.length}/{me.unlockedRelicSlots} Relics
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-300">
              {me.companions.length}/{me.unlockedCompanionSlots} Pets
            </span>
          </div>
        </div>
        <div className="text-[11px] font-mono tabular-nums text-slate-300 flex items-center gap-2">
          <span className="text-rose-300">HP {me.stats.maxHp}</span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300">ATK {me.stats.atk}</span>
          <span className="text-slate-600">·</span>
          <span className="text-sky-300">ARM {me.stats.def}</span>
        </div>
      </div>

      {/* Path Synergy Progress (Clean Unboxed Inline Metadata) */}
      {pathSynergies.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums pb-2 border-b border-white/8">
          <span className="text-slate-400 font-sans font-semibold">Paths:</span>
          {pathSynergies.map(([path, count]) => {
            const style = TREE_STYLE[path];
            const target = nextTierTarget(count);
            return (
              <span key={path} className="inline-flex items-center gap-1">
                <span className={`font-semibold ${style?.text ?? 'text-slate-200'}`}>{path}</span>
                <span className="text-slate-400">
                  {count}/{target}
                </span>
              </span>
            );
          })}
        </div>
      )}

      {/* SECTION 1: COMBAT LOOP (PREP · ACTIVES A1-A3 · ULTIMATE) */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
          <Swords className="w-3.5 h-3.5 text-rose-300 shrink-0" />
          <span>Combat Loop</span>
        </div>

        <div className="divide-y divide-white/6 rounded-lg border border-white/8 bg-[#0B0F18]/80">
          {/* Preparation Row */}
          <div className={`${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} flex items-start justify-between gap-2`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="font-mono font-bold text-sky-300 shrink-0 inline-flex items-center gap-1">
                  <Shield className="w-3 h-3" />
                  PREP
                </span>
                <span className={`font-display font-bold ${prepDef ? 'text-slate-50' : 'text-slate-500'}`}>
                  {prepDef ? prepDef.name : 'Empty Preparation Slot'}
                </span>
                {prepDef && (
                  <span className="text-[10px] font-mono text-sky-200/80">
                    · {prepDef.path} · Start of Fight
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                {prepDef ? prepDef.description : 'Hold a Preparation card from your deck and drop it into PREP.'}
              </p>
            </div>
          </div>

          {/* 3 Active Skill Rows */}
          {activeSlots.map(({ idx, entry, def }) => (
            <div
              key={`ov-act-${idx}`}
              className={`${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} flex items-start justify-between gap-2`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-mono font-bold text-rose-300 shrink-0 tabular-nums">
                    A{idx + 1}
                  </span>
                  <span className={`font-display font-bold ${def ? 'text-slate-50' : 'text-slate-500'}`}>
                    {def ? def.name : 'Empty Active Slot'}
                  </span>
                  {def && entry && (
                    <span className="text-[10px] font-mono tabular-nums text-slate-400">
                      · {def.isFree ? 'Free' : `×${entry.stacks} · CD${def.cooldownTurns}`}
                      {!def.isFree ? ` · ${def.path}` : ''}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                  {def && entry
                    ? def.descriptionByStacks(entry.stacks)
                    : `Hold an Active card from your deck and drop into A${idx + 1}.`}
                </p>
              </div>
              {editable && entry && onRemoveTurnSlot && (
                <button
                  type="button"
                  onClick={() => onRemoveTurnSlot(idx)}
                  aria-label={`Remove ${def?.name ?? 'Active'}`}
                  className="p-1 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer shrink-0 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}

          {/* Ultimate Row */}
          <div className={`${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} flex items-start justify-between gap-2`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="font-mono font-bold text-amber-300 shrink-0 inline-flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  ULT
                </span>
                <span className={`font-display font-bold ${ultDef ? 'text-amber-100' : 'text-slate-500'}`}>
                  {ultDef ? ultDef.name : 'Empty Ultimate Slot'}
                </span>
                {ultDef && (
                  <span className="text-[10px] font-mono tabular-nums text-amber-200/80">
                    · {ultDef.path} · 100 Mana
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                {ultDef ? ultDef.description : 'Hold an Ultimate card from your deck and drop it into ULT.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: EQUIPPED PASSIVES */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          <span>
            Passive Skills ({equippedPassivesCount}/{me.unlockedPassiveSlots} Open)
          </span>
        </div>

        <div className="divide-y divide-white/6 rounded-lg border border-white/8 bg-[#0B0F18]/80">
          {passiveSlots.map(({ idx, def, rank }) => (
            <div
              key={`ov-pas-${idx}`}
              className={`${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} flex items-start justify-between gap-2`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-mono font-bold text-purple-300 shrink-0 tabular-nums">
                    P{idx + 1}
                  </span>
                  <span className={`font-display font-bold ${def ? 'text-slate-50' : 'text-slate-500'}`}>
                    {def ? def.name : 'Open Passive Slot'}
                  </span>
                  {def && (
                    <span className="text-[10px] font-mono tabular-nums text-purple-200/85">
                      · R{rank} · {def.tree}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                  {def
                    ? def.descriptionByRank(rank)
                    : 'Hold a Passive card from your deck to spotlight open Row 2 slots.'}
                </p>
              </div>
              {editable && def && onRemovePassiveSlot && (
                <button
                  type="button"
                  onClick={() => onRemovePassiveSlot(idx)}
                  aria-label={`Remove ${def.name}`}
                  className="p-1 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer shrink-0 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 3: EQUIPPED RELICS & COMPANIONS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* Relics */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
            <Gem className="w-3.5 h-3.5 text-orange-300 shrink-0" />
            <span>
              Relics ({me.equippedRelics.length}/{me.unlockedRelicSlots})
            </span>
          </div>
          <div className="divide-y divide-white/6 rounded-lg border border-white/8 bg-[#0B0F18]/80">
            {Array.from({ length: me.unlockedRelicSlots }).map((_, idx) => {
              const item = me.equippedRelics[idx] ?? null;
              return (
                <div
                  key={`ov-rel-${idx}`}
                  className={`${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} flex items-start justify-between gap-2`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                      <span className="font-mono font-bold text-orange-300 shrink-0 tabular-nums">
                        R{idx + 1}
                      </span>
                      <span
                        className={`font-display font-bold truncate ${
                          item
                            ? item.isScrap
                              ? 'text-stone-400'
                              : RARITY_TEXT[item.rarity]
                            : 'text-slate-500'
                        }`}
                      >
                        {item ? item.name : 'Open Relic Slot'}
                      </span>
                      {item && (
                        <span className="text-[10px] font-mono text-slate-400 capitalize">
                          · {item.isScrap ? 'Scrap' : item.rarity}
                        </span>
                      )}
                    </div>
                    {item ? (
                      <>
                        <div className="text-[10px] font-mono tabular-nums text-orange-200/85 mt-0.5">
                          {formatBonusLine(item.bonus)}
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                          {item.triggerText}
                        </p>
                      </>
                    ) : (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Drag a Relic from your deck.
                      </p>
                    )}
                  </div>
                  {editable && item && onUnequipRelic && (
                    <button
                      type="button"
                      onClick={() => onUnequipRelic(item.id)}
                      aria-label={`Unequip ${item.name}`}
                      className="p-1 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer shrink-0 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Companions */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
            <PawPrint className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>
              Companions ({me.companions.length}/{me.unlockedCompanionSlots})
            </span>
          </div>
          <div className="divide-y divide-white/6 rounded-lg border border-white/8 bg-[#0B0F18]/80">
            {Array.from({ length: me.unlockedCompanionSlots }).map((_, idx) => {
              const comp = me.companions[idx] ?? null;
              const cDef = comp ? COMPANION_CATALOG[comp.id] : null;
              return (
                <div
                  key={`ov-comp-${idx}`}
                  className={`${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} flex items-start justify-between gap-2`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                      <span className="font-mono font-bold text-emerald-300 shrink-0 tabular-nums">
                        C{idx + 1}
                      </span>
                      <span
                        className={`font-display font-bold truncate ${
                          cDef ? 'text-emerald-100' : 'text-slate-500'
                        }`}
                      >
                        {cDef ? cDef.name : 'Open Pet Slot'}
                      </span>
                      {comp && cDef && (
                        <span className="text-[10px] font-mono tabular-nums text-emerald-300/85">
                          · R{comp.rank} · Every {cDef.cooldownTurns}t
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                      {comp && cDef
                        ? cDef.descriptionByRank(comp.rank)
                        : 'Drag a Companion from your deck.'}
                    </p>
                  </div>
                  {editable && comp && onRemoveCompanionSlot && (
                    <button
                      type="button"
                      onClick={() => onRemoveCompanionSlot(idx)}
                      aria-label={`Remove ${cDef?.name ?? 'Companion'}`}
                      className="p-1 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer shrink-0 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
