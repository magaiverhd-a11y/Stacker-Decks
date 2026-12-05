import { useState } from 'react';
import {
  Anvil,
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Crown,
  Flame,
  Gem,
  Heart,
  PawPrint,
  Shield,
  Skull,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { CLASS_ACCENT, RARITY_BORDER, RARITY_TEXT, TREE_STYLE } from '../client/assets';
import {
  BUILD_PATH_META,
  COMPANION_CATALOG,
  evaluatePathMatchup,
  formatBonusLine,
  getAllSynergyStatuses,
  getAllowedSkillCards,
  getCritEveryN,
  getOverflowCritDamage,
  getPathSynergyTier,
  getTreeAffinityCounts,
  getUltimateDisplayName,
  HERO_CLASSES,
  MAX_RELIC_BAG,
  PATH_SYNERGY_THRESHOLDS,
  PREP_SKILL_CATALOG,
  SKILL_CATALOG,
} from '../shared/gameData';
import { GearRarity, PlayerState, RelicItem, RoomState } from '../shared/gameTypes';
import {
  AffinityMeterBar,
  BuildPathInline,
  ComboFormulaRow,
  CounterGuideTable,
  FamiliarThemeIcon,
  MatchupTag,
  RelicCategoryIcon,
  TreeIcon,
} from './AffinityIcons';
import { HeroAvatar } from './HeroAvatar';

const RELIC_CARD_SHEEN: Record<GearRarity, string> = {
  common: 'from-[#171D28] via-[#10151F] to-[#0C1018]',
  rare: 'from-[#122031] via-[#101622] to-[#0C1018]',
  epic: 'from-[#1F1630] via-[#121422] to-[#0C1018]',
  legendary: 'from-[#291E10] via-[#15141C] to-[#0C1018]',
};

interface HeroSheetProps {
  me: PlayerState;
  canEquipRelics?: boolean;
  onEquipRelic?: (relicId: string, replaceRelicId?: string) => void;
  onUnequipRelic?: (relicId: string) => void;
}

export function HeroSheetCard({
  me,
  canEquipRelics = false,
  onEquipRelic,
  onUnequipRelic,
}: HeroSheetProps) {
  const [showAllCombos, setShowAllCombos] = useState(false);
  const [showCounterGuide, setShowCounterGuide] = useState(false);

  const cls = HERO_CLASSES[me.classId];
  const prepDef = me.prepSkillId ? PREP_SKILL_CATALOG[me.prepSkillId] : null;
  const ultName = getUltimateDisplayName(me.classId, me.ultimateId);
  const hpPct = Math.max(0, Math.min(100, (me.royaleHp / me.maxRoyaleHp) * 100));

  const affinityCounts = getTreeAffinityCounts(me.skills);
  const allSynergyStatuses = getAllSynergyStatuses(me.skills);
  const activeCount = allSynergyStatuses.filter((s) => s.active).length;
  const nearCount = allSynergyStatuses.filter((s) => !s.active && s.missingCount === 1).length;
  const visibleSynergies = showAllCombos
    ? allSynergyStatuses
    : allSynergyStatuses.filter((s) => s.active || s.missingCount === 1).slice(0, 4);
  const primaryPathMeta = me.buildProfile?.primaryPath
    ? BUILD_PATH_META[me.buildProfile.primaryPath]
    : null;
  const hasWizardAmp =
    me.skills.some((s) => s.id === 'wizard_passive') || (me.pathCardCounts?.Wizard ?? 0) >= 4;
  const relicSlotCap = me.unlockedRelicSlots ?? 1;
  const passiveSlotCap = me.unlockedPassiveSlots ?? 2;
  const companionSlotCap = me.unlockedCompanionSlots ?? 1;
  const activeCompanions =
    me.companions && me.companions.length > 0
      ? me.companions
      : me.companion
        ? [me.companion]
        : [];
  const openRelicSockets = Math.max(0, relicSlotCap - me.equippedRelics.length);
  const unlockedPaths = me.unlockedPaths ?? [];
  const draftPoolSize = getAllowedSkillCards(unlockedPaths, me.pathRanks).length;

  function renderRelicCard(item: RelicItem, isEquipped: boolean) {
    const pathStyle = item.affinityPath ? TREE_STYLE[item.affinityPath] : null;
    const statsText = formatBonusLine(item.bonus);
    return (
      <div
        key={item.id}
        className={`rounded-xl border p-2.5 bg-gradient-to-b shadow-md shadow-black/30 transition-colors space-y-2 ${
          RELIC_CARD_SHEEN[item.rarity]
        } ${RARITY_BORDER[item.rarity]}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[#0C1018]/90 border border-white/12 inline-flex items-center justify-center shrink-0">
              <RelicCategoryIcon category={item.category} className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className={`font-display text-xs font-bold truncate leading-tight ${RARITY_TEXT[item.rarity]}`}>
                {item.name}
                {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
              </div>
              <div className="text-[10px] flex items-center gap-1 text-slate-400 truncate mt-0.5">
                <span className="capitalize">{item.rarity}</span>
                {item.affinityPath && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className={`font-semibold ${pathStyle?.text ?? 'text-slate-300'}`}>
                      {item.affinityPath}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {canEquipRelics ? (
            isEquipped ? (
              <button
                type="button"
                onClick={() => onUnequipRelic?.(item.id)}
                disabled={me.relicBag.length >= MAX_RELIC_BAG}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#18202F] hover:bg-[#242F44] disabled:opacity-40 border border-white/10 text-[10px] font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <ArrowDownUp className="w-2.5 h-2.5" />
                Bag
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onEquipRelic?.(item.id)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-400/35 text-[10px] font-semibold text-emerald-300 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <ArrowDownUp className="w-2.5 h-2.5" />
                {me.equippedRelics.length < relicSlotCap ? 'Equip' : 'Swap'}
              </button>
            )
          ) : (
            <span className="text-[10px] font-mono text-slate-500 capitalize shrink-0">
              {isEquipped ? 'Equipped' : 'Bag'}
            </span>
          )}
        </div>

        {statsText && (
          <div className="text-[10px] font-mono tabular-nums font-semibold text-emerald-300/95">
            {statsText}
          </div>
        )}

        {item.triggerText && (
          <div className="px-2 py-1.5 rounded-lg bg-[#090D14]/90 border border-white/8 text-[10px] leading-snug text-slate-300">
            <span
              className={`font-mono font-bold tracking-wide mr-1 ${
                pathStyle?.text ?? 'text-amber-300'
              }`}
            >
              {item.triggerTag}:
            </span>
            <span>{item.triggerText}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="bg-[#151A24] border border-white/10 rounded-xl p-3.5 space-y-3">
      {/* Hero Identity + Currencies */}
      <div className="flex items-center gap-3">
        <HeroAvatar classId={me.classId} name={me.name} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-50 truncate">{me.name}</h2>
            <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums shrink-0">
              Pwr {me.stats.powerRating}
            </span>
          </div>
          {me.buildTitle && (
            <div className="text-[11px] font-display font-semibold text-amber-300/90 truncate leading-tight">
              {me.buildTitle}
            </div>
          )}
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <span className={`text-[11px] font-medium truncate ${CLASS_ACCENT[me.classId]}`}>
              {cls.name}
            </span>
            <div className="inline-flex items-center gap-2.5 text-xs font-mono tabular-nums font-bold shrink-0">
              <span className="inline-flex items-center gap-1 text-amber-300" title="Gold">
                <Coins className="w-3.5 h-3.5" />
                {me.gold}g
              </span>
              <span
                className="inline-flex items-center gap-1 text-orange-300"
                title="Forge Materials"
              >
                <Anvil className="w-3.5 h-3.5" />
                {me.forgeMaterials}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Equipped Prep & Ultimate Readout */}
      <div className="grid grid-cols-2 gap-1.5 text-[10px]">
        <div className="px-2 py-1.5 rounded-lg bg-[#0E131B] border border-white/8 flex items-center gap-1.5 min-w-0">
          <Shield className="w-3 h-3 text-sky-400 shrink-0" />
          <div className="min-w-0">
            <span className="text-[9px] text-slate-500 block leading-none">Prep</span>
            <span className="font-semibold text-slate-200 truncate block leading-tight mt-0.5">
              {prepDef?.name ?? 'No Prep'}
            </span>
          </div>
        </div>
        <div className="px-2 py-1.5 rounded-lg bg-[#0E131B] border border-white/8 flex items-center gap-1.5 min-w-0">
          <Flame className="w-3 h-3 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <span className="text-[9px] text-slate-500 block leading-none">Ultimate</span>
            <span className="font-semibold text-amber-200 truncate block leading-tight mt-0.5">
              {ultName}
            </span>
          </div>
        </div>
      </div>

      {/* Crown HP Bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1 text-slate-300 font-medium">
            <Heart className="w-3 h-3 text-rose-400" />
            Crown HP
          </span>
          <span className="font-mono tabular-nums text-slate-100 font-semibold">
            {me.royaleHp}/{me.maxRoyaleHp}
          </span>
        </div>
        <div className="h-2 rounded-full bg-[#0B0F15] border border-white/8 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              hpPct > 50 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-rose-500'
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
      </div>

      {me.lossStreak > 0 && !me.eliminated && (
        <div className="flex items-center justify-between text-[10px] text-amber-300/90 px-2 py-1 rounded bg-amber-950/25 border border-amber-400/25">
          <span className="inline-flex items-center gap-1 font-semibold">
            <TrendingUp className="w-3 h-3" />
            Comeback Rally ({me.lossStreak}L)
          </span>
        </div>
      )}

      {/* Flat Combat Stats Strip */}
      <div className="grid grid-cols-6 gap-1 text-center font-mono tabular-nums text-[11px]">
        <div className="py-1.5 px-1 rounded bg-[#0E131B]" title="Max Battle HP">
          <span className="text-[9px] text-slate-500 block font-sans">HP</span>
          <span className="text-slate-100 font-semibold">{me.stats.maxHp}</span>
        </div>
        <div className="py-1.5 px-1 rounded bg-[#0E131B]" title="Attack">
          <span className="text-[9px] text-slate-500 block font-sans">ATK</span>
          <span className="text-slate-100 font-semibold">{me.stats.atk}</span>
        </div>
        <div className="py-1.5 px-1 rounded bg-[#0E131B]" title="Armor (flat damage reduction on incoming hits)">
          <span className="text-[9px] text-slate-500 block font-sans">ARM</span>
          <span className="text-slate-100 font-semibold">{me.stats.def}</span>
        </div>
        <div className="py-1.5 px-1 rounded bg-[#0E131B]" title="Attacks per Turn">
          <span className="text-[9px] text-slate-500 block font-sans">SPD</span>
          <span className="text-amber-300 font-semibold">{me.stats.spd}/t</span>
        </div>
        <div className="py-1.5 px-1 rounded bg-[#0E131B]" title="Ultimate Mana Recharge per Turn">
          <span className="text-[9px] text-slate-500 block font-sans">ULT</span>
          <span className="text-sky-300 font-semibold">+{me.stats.ultRegen}</span>
        </div>
        <div
          className="py-1.5 px-1 rounded bg-[#0E131B]"
          title={`Guaranteed Crit every ${getCritEveryN(me.stats.crit)} attacks (+${18 + getOverflowCritDamage(me.stats.crit)} flat dmg)${
            me.stats.lifesteal > 0 ? ` · Drain +${me.stats.lifesteal} HP/hit` : ''
          }`}
        >
          <span className="text-[9px] text-slate-500 block font-sans">CRIT</span>
          <span className="text-slate-100 font-semibold">1/{getCritEveryN(me.stats.crit)}</span>
        </div>
      </div>
      {me.stats.lifesteal > 0 && (
        <div className="text-[10px] font-mono tabular-nums text-emerald-300 text-right -mt-2">
          Drain +{me.stats.lifesteal} HP/hit
        </div>
      )}

      {/* Unlocked Paths & Synergies */}
      <div className="pt-2.5 border-t border-white/8 space-y-2">
        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <div className="flex items-center gap-1.5 min-w-0">
            <h3 className="text-[11px] font-semibold text-slate-300 shrink-0">Paths</h3>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <BuildPathInline profile={me.buildProfile} compact />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowCounterGuide((prev) => !prev);
                if (!showCounterGuide) setShowAllCombos(false);
              }}
              className={`inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                showCounterGuide ? 'text-sky-300' : 'text-slate-400 hover:text-sky-300'
              }`}
            >
              <Compass className="w-3 h-3" />
              Counters
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAllCombos((prev) => !prev);
                if (!showAllCombos) setShowCounterGuide(false);
              }}
              className="inline-flex items-center gap-0.5 text-[11px] text-amber-300 hover:text-amber-200 font-semibold cursor-pointer whitespace-nowrap"
            >
              {showAllCombos ? (
                <>
                  Hide <ChevronUp className="w-3 h-3" />
                </>
              ) : (
                <>
                  Combos <ChevronDown className="w-3 h-3" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Owned Paths & 4 / 8 / 16 / 32 Passive Scaling */}
        {unlockedPaths.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>
                Owned Paths ({unlockedPaths.length}/5)
              </span>
              <span className="font-mono tabular-nums text-slate-300">
                Draft Pool: {draftPoolSize} cards
              </span>
            </div>
            <div className="space-y-1.5">
              {unlockedPaths.map((p) => {
                const cardCount = me.pathCardCounts?.[p] ?? 0;
                const tier = getPathSynergyTier(cardCount);
                const meta = BUILD_PATH_META[p];
                const activeTierSpec =
                  tier > 0 ? meta.tiers[(tier - 1) as 0 | 1 | 2 | 3] : null;
                const nextTierSpec =
                  tier < 4 ? meta.tiers[tier as 0 | 1 | 2 | 3] : null;
                return (
                  <div
                    key={p}
                    className={`px-2 py-1.5 rounded-lg border bg-[#0E131B] space-y-1 ${TREE_STYLE[p].border}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className={`inline-flex items-center gap-1 font-semibold ${TREE_STYLE[p].text}`}>
                        <TreeIcon tree={p} className="w-3 h-3" />
                        {meta.displayName}
                      </span>
                      <div className="inline-flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                        <span className="text-slate-200 font-bold">{cardCount}</span>
                        <span className="text-slate-600">|</span>
                        {PATH_SYNERGY_THRESHOLDS.map((th) => (
                          <span
                            key={th}
                            className={
                              cardCount >= th
                                ? 'text-amber-300 font-bold'
                                : 'text-slate-600'
                            }
                          >
                            {th}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="text-[10px] leading-snug text-slate-300">
                      {activeTierSpec ? (
                        <span className="text-emerald-300">
                          {meta.passiveName} ({activeTierSpec.threshold}): {activeTierSpec.shortEffect}
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          {meta.passiveName}: {cardCount}/4 cards to Tier I ({nextTierSpec?.shortEffect})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {primaryPathMeta && (
          <div className="px-2 py-1 rounded-lg bg-[#0E131B] border border-white/8 flex items-center justify-between gap-2 text-[10px] flex-wrap">
            <span className="text-emerald-300">
              Beats: <strong>{primaryPathMeta.counters.join(' · ')}</strong>
            </span>
            <span className="text-rose-300">
              Weak: <strong>{primaryPathMeta.weakTo.join(' · ')}</strong>
            </span>
          </div>
        )}

        <AffinityMeterBar
          skills={me.skills}
          pathCardCounts={me.pathCardCounts}
          unlockedPaths={unlockedPaths}
          compact
        />

        {showCounterGuide ? (
          <div className="max-h-52 overflow-y-auto pr-1">
            <CounterGuideTable highlightPath={me.buildProfile?.primaryPath} />
          </div>
        ) : visibleSynergies.length > 0 ? (
          <div className="space-y-1">
            <div className="text-[10px] text-slate-400">
              {activeCount} Active · {nearCount} 1-Away
            </div>
            <div className={`space-y-1 ${showAllCombos ? 'max-h-44 overflow-y-auto pr-1' : ''}`}>
              {visibleSynergies.map((item) => (
                <ComboFormulaRow key={item.synergy.id} item={item} counts={affinityCounts} />
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Equipped Passive & Active Skill Cards */}
      <div className="pt-2.5 border-t border-white/8 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Equipped Passives
          </h3>
          <span className="text-[10px] font-mono tabular-nums text-slate-400">
            {me.skills.length}/{passiveSlotCap} Open
          </span>
        </div>

        {me.skills.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#0C1018]/80 px-3 py-2.5 text-[11px] text-slate-500 text-center">
            Empty Passive Slot · Pick a Path card to equip
          </div>
        ) : (
          <div className="space-y-2">
            {me.skills.map((sk) => {
              const def = SKILL_CATALOG[sk.id];
              if (!def) return null;
              const style = TREE_STYLE[def.tree];
              const cadenceLabel =
                def.kind === 'active'
                  ? `Every ${def.cooldownCount} ${def.cooldownUnit === 'attacks' ? 'Atk' : 'Turns'}`
                  : 'Passive';

              return (
                <div
                  key={sk.id}
                  className={`rounded-xl border p-2.5 bg-gradient-to-b from-[#171D2B] via-[#101520] to-[#0C1018] shadow-md shadow-black/30 space-y-1.5 ${style.border}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg border inline-flex items-center justify-center shrink-0 ${style.bg} ${style.border}`}
                      >
                        <TreeIcon tree={def.tree} className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className={`font-display text-xs font-bold truncate leading-tight ${style.text}`}>
                          {def.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">
                          {cadenceLabel} · {def.tree}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-bold text-amber-300 tabular-nums shrink-0">
                      R{sk.rank}/{def.maxRank}
                    </span>
                  </div>

                  <div className="text-[10px] font-mono tabular-nums font-semibold text-emerald-300/95">
                    {def.statSummary}
                  </div>

                  <p className="text-[10px] text-slate-300 leading-snug px-2 py-1.5 rounded-lg bg-[#090D14]/90 border border-white/8">
                    {def.descriptionByRank(sk.rank)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Equipped Companions */}
      <div className="pt-2.5 border-t border-white/8 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
            <PawPrint className="w-3.5 h-3.5 text-cyan-400" />
            Companions
          </h3>
          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
            {activeCompanions.length}/{companionSlotCap} Open
          </span>
        </div>
        {activeCompanions.length > 0 ? (
          <div className="space-y-1.5">
            {activeCompanions.map((comp) => {
              const cDef = COMPANION_CATALOG[comp.id];
              return (
                <div
                  key={comp.id}
                  className="rounded-xl border border-cyan-400/35 bg-gradient-to-b from-[#112029] to-[#0C1018] p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-cyan-200 truncate">
                      <FamiliarThemeIcon companionId={comp.id} className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{cDef.name}</span>
                    </span>
                    <span className="text-[10px] font-mono text-cyan-300 shrink-0 tabular-nums">
                      R{comp.rank}/3 · {cDef.cooldownTurns}t
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-snug">
                    {cDef.descriptionByRank(comp.rank)}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#0C1018]/80 px-3 py-2 text-[10px] text-slate-500 text-center">
            Empty Companion Slot
          </div>
        )}
      </div>

      {/* Equipped Relics Equipment Tray */}
      <div className="pt-2.5 border-t border-white/8 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1.5">
            <Gem className="w-3.5 h-3.5 text-amber-400" />
            Equipped Relics
          </h3>
          <span className="text-[10px] font-mono tabular-nums text-slate-400">
            {me.equippedRelics.length}/{relicSlotCap} Open
            {hasWizardAmp ? ' · Wiz Amp' : ''}
          </span>
        </div>

        <div className="space-y-2">
          {me.equippedRelics.map((item) => renderRelicCard(item, true))}

          {Array.from({ length: openRelicSockets }).map((_, idx) => (
            <div
              key={`empty-relic-${idx}`}
              className="rounded-xl border border-dashed border-white/15 bg-[#0C1018]/80 px-3 py-2 text-[10px] text-slate-500 text-center"
            >
              Relic Slot {me.equippedRelics.length + idx + 1} · Empty
            </div>
          ))}

          {me.relicBag.length > 0 && (
            <div className="pt-2 border-t border-dashed border-white/10 space-y-2">
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                <span>Relic Bag</span>
                <span className="font-mono tabular-nums">
                  {me.relicBag.length}/{MAX_RELIC_BAG}
                </span>
              </div>
              {me.relicBag.map((item) => renderRelicCard(item, false))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

interface StandingsCardProps {
  room: RoomState;
  playerId: string;
}

export function StandingsCard({ room, playerId }: StandingsCardProps) {
  const me = room.players.find((p) => p.id === playerId);
  const sorted = [...room.players].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (b.royaleHp !== a.royaleHp) return b.royaleHp - a.royaleHp;
    return b.wins - a.wins;
  });

  const aliveCount = room.players.filter((p) => !p.eliminated).length;

  return (
    <section className="bg-[#151A24] border border-white/10 rounded-xl p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold text-slate-100">Royale Standings</h2>
        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
          {aliveCount}/{room.players.length} Alive
        </span>
      </div>

      <div className="space-y-1.5">
        {sorted.map((p, index) => {
          const isMe = p.id === playerId;
          const hpPct = Math.max(0, Math.min(100, (p.royaleHp / p.maxRoyaleHp) * 100));
          const matchup =
            !isMe && !p.eliminated && me
              ? evaluatePathMatchup(me.buildProfile, p.buildProfile)
              : null;

          return (
            <div
              key={p.id}
              className={`px-2 py-1.5 rounded-lg border transition-colors ${
                p.eliminated
                  ? 'bg-[#0B0E14] border-white/5 opacity-55'
                  : isMe
                    ? 'bg-[#1A2232] border-amber-400/50'
                    : 'bg-[#0E131B] border-white/6'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="w-4 text-center font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                  {p.eliminated ? (
                    <Skull className="w-3 h-3 mx-auto text-slate-600" />
                  ) : (
                    `${index + 1}`
                  )}
                </span>
                <HeroAvatar classId={p.classId} name={p.name} size="sm" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-1.5 text-[11px]">
                    <span className="font-semibold text-slate-100 truncate">
                      {p.name}
                      {isMe && <span className="text-amber-400 ml-1">(You)</span>}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-200 shrink-0">
                      {p.eliminated ? 'OUT' : `${p.royaleHp} HP`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span className="truncate">
                      {p.buildTitle
                        ? `${p.buildTitle} · Pwr ${p.stats.powerRating}`
                        : `${HERO_CLASSES[p.classId].name} · Pwr ${p.stats.powerRating}`}
                      {p.companion ? ` · ${COMPANION_CATALOG[p.companion.id].name}` : ''}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {p.wins}W-{p.losses}L
                      {room.phase === 'PREP' && !p.eliminated
                        ? p.readyForNext
                          ? ' · Ready'
                          : ''
                        : ''}
                    </span>
                  </div>

                  {!p.eliminated && (
                    <div className="flex items-center justify-between gap-1.5 pt-0.5">
                      <BuildPathInline profile={p.buildProfile} compact />
                      {matchup ? (
                        <MatchupTag matchup={matchup} />
                      ) : isMe ? (
                        <span className="text-[10px] text-amber-300/80 font-medium shrink-0">
                          You
                        </span>
                      ) : null}
                    </div>
                  )}

                  {!p.eliminated && (
                    <div className="mt-1 h-1 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          hpPct > 50 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export { Crown };
