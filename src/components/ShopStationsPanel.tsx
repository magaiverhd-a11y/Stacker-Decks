import { useState } from 'react';
import {
  Anvil,
  ArrowRight,
  Check,
  Coins,
  Dices,
  Flame,
  GitMerge,
  Heart,
  Recycle,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { RARITY_BORDER, RARITY_TEXT, TREE_STYLE } from '../client/assets';
import { soundFx } from '../client/sound';
import {
  formatBonusLine,
  PREP_SKILL_CATALOG,
  RARITY_ORDER,
  SKILL_CATALOG,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
} from '../shared/gameData';
import {
  ActiveGambleState,
  ActiveScrapState,
  BuildPathId,
  PlayerState,
  PrepSkillId,
  RelicItem,
  SkillId,
  TransmuteSkillInput,
  TurnCardId,
  UltimateChoiceId,
} from '../shared/gameTypes';
import { RelicCategoryIcon } from './AffinityIcons';

interface UnplacedSkillCardInfo {
  key: string;
  input: TransmuteSkillInput;
  name: string;
  roleLabel: string;
  badge: string;
  path: BuildPathId;
  desc: string;
  toneBorder: string;
  toneText: string;
}

function getUnplacedSkills(me: PlayerState): UnplacedSkillCardInfo[] {
  const list: UnplacedSkillCardInfo[] = [];

  for (const [rawId, count] of Object.entries(me.ownedTurnCards ?? {})) {
    const cardId = rawId as TurnCardId;
    if (cardId === 'wait_focus' || !count || count <= 0) continue;
    if (me.turnSlots.some((s) => s?.cardId === cardId)) continue;
    const def = TURN_CARD_CATALOG[cardId];
    if (!def) continue;
    list.push({
      key: `active:${cardId}`,
      input: { kind: 'active', id: cardId },
      name: def.name,
      roleLabel: 'Active',
      badge: `×${count}`,
      path: def.path,
      desc: def.shortTag(count),
      toneBorder: 'border-rose-400/50',
      toneText: 'text-rose-300',
    });
  }

  for (const [rawId, rank] of Object.entries(me.ownedPassives ?? {})) {
    const skillId = rawId as SkillId;
    if (!rank || rank <= 0) continue;
    if (me.equippedPassives.includes(skillId)) continue;
    const def = SKILL_CATALOG[skillId];
    if (!def) continue;
    list.push({
      key: `passive:${skillId}`,
      input: { kind: 'passive', id: skillId },
      name: def.name,
      roleLabel: 'Passive',
      badge: `R${rank}`,
      path: def.tree,
      desc: def.statSummary,
      toneBorder: 'border-purple-400/50',
      toneText: 'text-purple-300',
    });
  }

  for (const prepId of me.ownedPrepSkills ?? []) {
    if (me.prepSkillId === prepId) continue;
    const def = PREP_SKILL_CATALOG[prepId];
    if (!def) continue;
    list.push({
      key: `prep:${prepId}`,
      input: { kind: 'prep', id: prepId },
      name: def.name,
      roleLabel: 'Prep',
      badge: 'START',
      path: def.path,
      desc: def.shortTag,
      toneBorder: 'border-sky-400/50',
      toneText: 'text-sky-300',
    });
  }

  for (const ultId of me.ownedUltimates ?? []) {
    if (me.ultimateId === ultId) continue;
    const def = ULTIMATE_CHOICE_CATALOG[ultId];
    if (!def) continue;
    list.push({
      key: `ultimate:${ultId}`,
      input: { kind: 'ultimate', id: ultId },
      name: def.name,
      roleLabel: 'Ultimate',
      badge: '100 ULT',
      path: def.path,
      desc: def.shortTag,
      toneBorder: 'border-amber-400/55',
      toneText: 'text-amber-300',
    });
  }

  return list;
}

interface ScrapStationPanelProps {
  me: PlayerState;
  scrap: ActiveScrapState;
  isPhone: boolean;
  onScrapRelic: (relicId: string) => void;
  onSellMaterials: (amount: number) => void;
  onScrapSkill: (skill: TransmuteSkillInput) => void;
  onTransmuteSkills: (skills: TransmuteSkillInput[]) => void;
  onPawnHp: () => void;
  onClose: () => void;
}

export function ScrapStationPanel({
  me,
  scrap,
  isPhone,
  onScrapRelic,
  onSellMaterials,
  onScrapSkill,
  onTransmuteSkills,
  onPawnHp,
  onClose,
}: ScrapStationPanelProps) {
  const [transmuteSelection, setTransmuteSelection] = useState<TransmuteSkillInput[]>([]);
  const allRelics = [...me.equippedRelics, ...me.relicBag];
  const unplacedSkills = getUnplacedSkills(me);

  const validSelection = transmuteSelection.filter((sel) =>
    unplacedSkills.some((u) => u.input.kind === sel.kind && u.input.id === sel.id)
  );
  const isSelected = (input: TransmuteSkillInput) =>
    validSelection.some((s) => s.kind === input.kind && s.id === input.id);

  function toggleTransmuteSkill(input: TransmuteSkillInput) {
    soundFx.cardHover();
    setTransmuteSelection((prev) => {
      const cleaned = prev.filter((sel) =>
        unplacedSkills.some((u) => u.input.kind === sel.kind && u.input.id === sel.id)
      );
      const exists = cleaned.some((s) => s.kind === input.kind && s.id === input.id);
      if (exists) {
        return cleaned.filter((s) => !(s.kind === input.kind && s.id === input.id));
      }
      if (cleaned.length >= 3) return cleaned;
      return [...cleaned, input];
    });
  }

  const isSalvage = scrap.mode === 'salvage_yard';
  const isCrucible = scrap.mode === 'alchemist_crucible';
  const isPawn = scrap.mode === 'pawn_broker';
  const goldPerMat = isPawn ? 18 : 16;

  const borderTone = isCrucible
    ? 'border-purple-400/45'
    : isPawn
      ? 'border-emerald-400/45'
      : 'border-orange-400/45';
  const titleTone = isCrucible
    ? 'text-purple-200'
    : isPawn
      ? 'text-emerald-200'
      : 'text-orange-200';

  return (
    <section className={`bg-[#151A24] border ${borderTone} rounded-xl p-3 sm:p-3.5 space-y-3`}>
      {/* Station Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className={`font-display text-sm sm:text-base font-bold flex items-center gap-2 ${titleTone}`}>
            {isCrucible ? (
              <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
            ) : isPawn ? (
              <Scale className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <Recycle className="w-4 h-4 text-orange-400 shrink-0" />
            )}
            {scrap.title}
          </h3>
          <p className="text-[11px] text-slate-300 mt-0.5">{scrap.subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap w-full sm:w-auto justify-between sm:justify-end">
          <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0D1118] border border-amber-400/35 text-amber-300 font-bold">
              <Coins className="w-3.5 h-3.5" />
              {me.gold}g
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0D1118] border border-orange-400/35 text-orange-300 font-bold">
              <Anvil className="w-3.5 h-3.5" />
              {me.forgeMaterials}M
            </span>
            {isPawn && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0D1118] border border-rose-400/35 text-rose-300 font-bold">
                <Heart className="w-3.5 h-3.5" />
                {me.royaleHp}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] sm:min-h-[36px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0 transition-all"
          >
            Done Scrapping
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Resource Liquidation Strip (Salvage Yard & Pawn Broker) */}
      {(isSalvage || isPawn) && (
        <div className="p-2.5 rounded-lg bg-[#0D1118] border border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-300">
            <span className="font-semibold text-amber-300">Sell Forge Materials</span>
            <span className="text-slate-400 ml-1.5 font-mono text-[11px]">
              ({goldPerMat}g per Material)
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {[1, 3, me.forgeMaterials].map((amt, idx) => {
              const label =
                idx === 2 ? (me.forgeMaterials > 0 ? `All ${me.forgeMaterials}M` : 'All') : `${amt}M`;
              const disabled = me.forgeMaterials < Math.max(1, amt);
              const reward = Math.max(1, amt) * goldPerMat;
              return (
                <button
                  key={`${idx}-${amt}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    soundFx.loot();
                    onSellMaterials(amt);
                  }}
                  className="px-2.5 py-1.5 min-h-[34px] rounded bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 border border-amber-400/35 disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-mono font-bold text-amber-300 cursor-pointer whitespace-nowrap transition-colors"
                >
                  {label} → +{disabled ? 0 : reward}g
                </button>
              );
            })}

            {isPawn && (
              <button
                type="button"
                disabled={me.royaleHp <= 15}
                onClick={() => {
                  soundFx.forge();
                  onPawnHp();
                }}
                title="Trade 10 Crown HP for +75 Gold (requires >15 HP)"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded bg-rose-950/60 hover:bg-rose-600 hover:text-white border border-rose-400/45 disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-mono font-bold text-rose-200 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Heart className="w-3 h-3" />
                -10 HP → +75g
              </button>
            )}
          </div>
        </div>
      )}

      {/* Relic Scrapping / Pawning Grid (Salvage Yard & Pawn Broker) */}
      {(isSalvage || isPawn) && (
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {isSalvage
              ? 'Scrap Relics (+50% Bonus Yield)'
              : 'Sell Relics for Pure Gold (2.2× Value)'}
          </div>
          {allRelics.length === 0 ? (
            <div className="rounded-lg bg-[#0C101A] border border-white/8 px-3 py-2.5 text-xs text-slate-400">
              No Relics in inventory to scrap or sell.
            </div>
          ) : (
            <div className={`grid gap-2 ${isPhone ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              {allRelics.map((item) => {
                const isEquipped = me.equippedRelics.some((r) => r.id === item.id);
                const matGain = Math.max(1, Math.ceil(item.scrapMaterials * 1.5));
                const salvageGold = Math.max(8, Math.round(item.scrapValue * 1.5));
                const pawnGold = Math.max(15, Math.round(item.scrapValue * 2.2));
                return (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-lg bg-[#0E131B] border ${RARITY_BORDER[item.rarity]} flex items-center justify-between gap-2`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded bg-[#161C27] border border-white/10 inline-flex items-center justify-center shrink-0">
                        <RelicCategoryIcon category={item.category} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`text-xs font-bold truncate ${RARITY_TEXT[item.rarity]}`}>
                            {item.name}
                            {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {isEquipped ? 'Eq' : 'Bag'}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          {formatBonusLine(item.bonus)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.forge();
                        onScrapRelic(item.id);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded text-[11px] font-mono font-bold tabular-nums cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        isSalvage
                          ? 'bg-orange-500/20 hover:bg-orange-500 text-orange-200 hover:text-slate-950 border border-orange-400/45'
                          : 'bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 border border-emerald-400/45'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                      {isSalvage ? `+${matGain}M · +${salvageGold}g` : `+${pawnGold}g`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Alchemist's Crucible: Skill Transmutation (3 Unplaced -> 1 New Skill) */}
      {isCrucible && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0D111A] border border-purple-400/30">
            <div>
              <h4 className="font-display text-xs sm:text-sm font-bold text-purple-200 flex items-center gap-1.5">
                <GitMerge className="w-4 h-4 text-purple-400 shrink-0" />
                Skill Transmutation · 3 Unplaced → 1 New Skill (Free)
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Pick 3 unplaced skills below to forge 1 new skill (1 transmutation per visit).
              </p>
            </div>
            {scrap.transmutedThisVisit ? (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 text-xs font-bold">
                <Check className="w-3.5 h-3.5" />
                Transmuted!
              </span>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-xs font-bold tabular-nums text-purple-300">
                  {validSelection.length}/3
                </span>
                <button
                  type="button"
                  disabled={validSelection.length !== 3}
                  onClick={() => {
                    soundFx.ultimate();
                    onTransmuteSkills(validSelection);
                    setTransmuteSelection([]);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg bg-purple-500 hover:bg-purple-400 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap transition-all"
                >
                  <GitMerge className="w-3.5 h-3.5" />
                  Transmute (Free)
                </button>
              </div>
            )}
          </div>

          {unplacedSkills.length === 0 ? (
            <div className="rounded-lg bg-[#0C101A] border border-white/8 px-3 py-2.5 text-xs text-slate-400">
              No unplaced skills in your deck right now.
            </div>
          ) : (
            <div
              className={`grid gap-2 ${
                isPhone ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'
              }`}
            >
              {unplacedSkills.map((sk) => {
                const picked = isSelected(sk.input);
                const atCap = !picked && validSelection.length >= 3;
                return (
                  <div
                    key={sk.key}
                    className={`p-2.5 rounded-lg border transition-all space-y-2 ${
                      picked
                        ? 'border-purple-400 bg-purple-950/50 ring-1 ring-purple-300/70'
                        : `${sk.toneBorder} bg-[#0D121D]`
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-display text-xs font-bold text-slate-100 truncate">
                        {sk.name}
                      </span>
                      <span className={`text-[10px] font-mono font-bold shrink-0 ${sk.toneText}`}>
                        {sk.badge}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                      <span className={sk.toneText}>{sk.roleLabel}</span>
                      <span className="text-slate-400 truncate">{sk.desc}</span>
                    </div>
                    <div className="flex items-center gap-1.5 pt-1 border-t border-white/8">
                      {!scrap.transmutedThisVisit && (
                        <button
                          type="button"
                          disabled={atCap}
                          onClick={() => toggleTransmuteSkill(sk.input)}
                          className={`flex-1 py-1.5 px-2 rounded text-[10px] font-bold cursor-pointer disabled:opacity-35 transition-colors ${
                            picked
                              ? 'bg-purple-500 text-slate-950'
                              : 'bg-purple-500/15 hover:bg-purple-500/30 text-purple-200 border border-purple-400/35'
                          }`}
                        >
                          {picked ? '✓ Picked' : 'Select'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.forge();
                          onScrapSkill(sk.input);
                        }}
                        title="Disenchant this unplaced skill for +25g & +2 Materials"
                        className="py-1.5 px-2 rounded bg-orange-500/15 hover:bg-orange-500 hover:text-slate-950 border border-orange-400/35 text-[10px] font-mono font-bold text-orange-200 cursor-pointer whitespace-nowrap transition-colors"
                      >
                        +25g · +2M
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Pawn Broker: Sell Unplaced Skills for +40g */}
      {isPawn && (
        <div className="space-y-2 pt-1 border-t border-white/10">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Sell Unplaced Skills (+40g Each)
          </div>
          {unplacedSkills.length === 0 ? (
            <div className="rounded-lg bg-[#0C101A] border border-white/8 px-3 py-2 text-xs text-slate-400">
              No unplaced skills available to sell.
            </div>
          ) : (
            <div
              className={`grid gap-2 ${
                isPhone ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'
              }`}
            >
              {unplacedSkills.map((sk) => (
                <div
                  key={sk.key}
                  className={`p-2 rounded-lg border ${sk.toneBorder} bg-[#0D121D] flex items-center justify-between gap-2`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-100 truncate">{sk.name}</div>
                    <div className={`text-[10px] font-mono ${sk.toneText}`}>
                      {sk.roleLabel} · {sk.badge}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.loot();
                      onScrapSkill(sk.input);
                    }}
                    className="px-2.5 py-1.5 min-h-[32px] rounded bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 border border-emerald-400/45 text-[11px] font-mono font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    +40g
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

interface RelicRoulettePanelProps {
  me: PlayerState;
  altar: ActiveGambleState;
  isPhone: boolean;
  onSpinRelic: (relicId: string) => void;
  onCancel: () => void;
}

export function RelicRoulettePanel({
  me,
  altar,
  isPhone,
  onSpinRelic,
  onCancel,
}: RelicRoulettePanelProps) {
  const allRelics = [...me.equippedRelics, ...me.relicBag];
  const [selectedId, setSelectedId] = useState<string | null>(allRelics[0]?.id ?? null);
  const effectiveId =
    selectedId && allRelics.some((r) => r.id === selectedId)
      ? selectedId
      : (allRelics[0]?.id ?? null);
  const selectedRelic: RelicItem | null =
    allRelics.find((r) => r.id === effectiveId) ?? null;

  function nextRarity(rarity: RelicItem['rarity']): string {
    const idx = RARITY_ORDER.indexOf(rarity);
    if (idx < 0 || idx >= RARITY_ORDER.length - 1) return 'Legendary+';
    return RARITY_ORDER[idx + 1];
  }

  return (
    <section className="bg-[#151A24] border border-fuchsia-400/45 rounded-xl p-3 sm:p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm sm:text-base font-bold text-fuchsia-200 flex items-center gap-2">
            <Dices className="w-4 h-4 text-fuchsia-400" />
            {altar.title}
          </h3>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Stake 1 Relic on the wheel to ascend its rarity — or risk shattering it for Materials.
          </p>
        </div>
      </div>

      {/* Odds Breakdown Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-mono">
        <div className="p-2 rounded bg-amber-950/35 border border-amber-400/40 text-amber-200">
          <div className="font-bold">20% JACKPOT</div>
          <div className="text-[10px] text-amber-300/85">+1 Rarity &amp; +2 Lvl</div>
        </div>
        <div className="p-2 rounded bg-violet-950/35 border border-violet-400/40 text-violet-200">
          <div className="font-bold">40% ASCEND</div>
          <div className="text-[10px] text-violet-300/85">+1 Rarity Tier</div>
        </div>
        <div className="p-2 rounded bg-sky-950/35 border border-sky-400/40 text-sky-200">
          <div className="font-bold">20% REFORGE</div>
          <div className="text-[10px] text-sky-300/85">New Relic + 25g</div>
        </div>
        <div className="p-2 rounded bg-rose-950/35 border border-rose-400/40 text-rose-200">
          <div className="font-bold">20% SHATTER</div>
          <div className="text-[10px] text-rose-300/85">Breaks → +3M +20g</div>
        </div>
      </div>

      {/* Relic Picker */}
      {allRelics.length === 0 ? (
        <div className="rounded-lg bg-[#0C101A] border border-white/8 px-3 py-3 text-xs text-slate-400 text-center">
          You have no Relics to wager on the Roulette Wheel.
        </div>
      ) : (
        <div className={`grid gap-2 ${isPhone ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
          {allRelics.map((item) => {
            const isPicked = item.id === effectiveId;
            const isEquipped = me.equippedRelics.some((r) => r.id === item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundFx.cardHover();
                  setSelectedId(item.id);
                }}
                className={`text-left p-2.5 rounded-lg border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isPicked
                    ? 'border-fuchsia-400 bg-fuchsia-950/35 ring-1 ring-fuchsia-300/70'
                    : `${RARITY_BORDER[item.rarity]} bg-[#0E131B] hover:bg-[#171F2E]`
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded bg-[#161C27] border border-white/10 inline-flex items-center justify-center shrink-0">
                    <RelicCategoryIcon category={item.category} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs font-bold truncate ${RARITY_TEXT[item.rarity]}`}>
                        {item.name}
                        {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {isEquipped ? 'Equipped' : 'Bag'}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      <span className={TREE_STYLE[item.affinityPath]?.text ?? 'text-amber-300'}>
                        {item.affinityPath}
                      </span>{' '}
                      · {formatBonusLine(item.bonus)}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-mono capitalize text-fuchsia-300 shrink-0">
                  → {nextRarity(item.rarity)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2.5 min-h-[42px] sm:min-h-[38px] rounded-lg bg-[#1A2130] hover:bg-[#252F44] text-xs font-semibold text-slate-300 cursor-pointer whitespace-nowrap transition-all"
        >
          Walk Away
        </button>
        <button
          type="button"
          disabled={!selectedRelic}
          onClick={() => {
            if (!selectedRelic) return;
            soundFx.loot();
            onSpinRelic(selectedRelic.id);
          }}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] sm:min-h-[38px] rounded-lg bg-fuchsia-500 hover:bg-fuchsia-400 active:scale-[0.98] disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap transition-all"
        >
          <Dices className="w-4 h-4" />
          {selectedRelic ? `Spin ${selectedRelic.name}` : 'No Relic Selected'}
        </button>
      </div>
    </section>
  );
}

interface CursedDicePitPanelProps {
  me: PlayerState;
  altar: ActiveGambleState;
  onRollDice: (betKind: 'materials' | 'hp', amount: number) => void;
  onCancel: () => void;
}

export function CursedDicePitPanel({
  me,
  altar,
  onRollDice,
  onCancel,
}: CursedDicePitPanelProps) {
  const [matBet, setMatBet] = useState<number>(Math.min(Math.max(2, me.forgeMaterials), 4));
  const canBetMats = me.forgeMaterials >= 2;
  const effectiveMatBet = canBetMats ? Math.max(2, Math.min(me.forgeMaterials, matBet)) : 2;
  const canBetHp = me.royaleHp > 15;

  const quickMatBets = [2, 4, 6, me.forgeMaterials].filter(
    (v, i, arr) => v >= 2 && arr.indexOf(v) === i
  );

  return (
    <section className="bg-[#151A24] border border-rose-400/45 rounded-xl p-3 sm:p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm sm:text-base font-bold text-rose-200 flex items-center gap-2">
            <Flame className="w-4 h-4 text-rose-400" />
            {altar.title} · Roll 2d6
          </h3>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Stake Forge Materials or Crown Vitality on a single high-stakes 2d6 roll.
          </p>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
          <span className="px-2 py-1 rounded bg-[#0D1118] border border-orange-400/35 text-orange-300 font-bold">
            {me.forgeMaterials}M
          </span>
          <span className="px-2 py-1 rounded bg-[#0D1118] border border-rose-400/35 text-rose-300 font-bold">
            {me.royaleHp} HP
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* Option A: Wager Forge Materials */}
        <div className="p-3 rounded-lg bg-[#0D1118] border border-orange-400/35 flex flex-col justify-between gap-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs sm:text-sm font-bold text-orange-200 flex items-center gap-1.5">
                <Anvil className="w-4 h-4 text-orange-400" />
                Material Dice
              </span>
              <span className="text-[10px] font-mono text-orange-300">Min 2M</span>
            </div>
            <div className="text-[11px] font-mono space-y-0.5 text-slate-300">
              <div className="text-amber-300">11–12: 2× Mats + 40g + Epic/Leg Relic</div>
              <div className="text-emerald-300">8–10: 2× Mats + 25g</div>
              <div className="text-sky-300">6–7: Keep Mats + 20g</div>
              <div className="text-rose-400">2–5: Lose wagered Mats</div>
            </div>
            {canBetMats && (
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                {quickMatBets.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={amt > me.forgeMaterials}
                    onClick={() => setMatBet(amt)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold cursor-pointer disabled:opacity-35 ${
                      effectiveMatBet === amt
                        ? 'bg-orange-500 text-slate-950'
                        : 'bg-[#171E2B] hover:bg-[#232D40] text-slate-200 border border-white/10'
                    }`}
                  >
                    {amt === me.forgeMaterials ? `All ${amt}M` : `${amt}M`}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={!canBetMats}
            onClick={() => {
              soundFx.loot();
              onRollDice('materials', effectiveMatBet);
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[40px] rounded-lg bg-orange-500 hover:bg-orange-400 active:scale-[0.98] disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer transition-all"
          >
            <Dices className="w-4 h-4" />
            {canBetMats ? `Bet ${effectiveMatBet}M & Roll 2d6` : 'Need 2+ Forge Materials'}
          </button>
        </div>

        {/* Option B: Blood Dice (Bet 10 Crown HP) */}
        <div className="p-3 rounded-lg bg-[#0D1118] border border-rose-500/40 flex flex-col justify-between gap-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs sm:text-sm font-bold text-rose-200 flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-rose-400" />
                Blood Dice
              </span>
              <span className="text-[10px] font-mono text-rose-300">Costs 10 HP</span>
            </div>
            <div className="text-[11px] font-mono space-y-0.5 text-slate-300">
              <div className="text-amber-300">10–12: +110g + 6M + Epic/Leg Relic</div>
              <div className="text-emerald-300">6–9: +75g + 4 Forge Materials</div>
              <div className="text-rose-400">2–5: Lose 10 Crown HP (Nothing)</div>
            </div>
          </div>
          <button
            type="button"
            disabled={!canBetHp}
            onClick={() => {
              soundFx.ultimate();
              onRollDice('hp', 10);
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[40px] rounded-lg bg-rose-500 hover:bg-rose-400 active:scale-[0.98] disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer transition-all"
          >
            <Dices className="w-4 h-4" />
            {canBetHp ? 'Wager 10 HP & Roll 2d6' : 'Need >15 Crown HP'}
          </button>
        </div>
      </div>

      <div className="flex justify-start pt-1 border-t border-white/8">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2 min-h-[38px] rounded-lg bg-[#1A2130] hover:bg-[#252F44] text-xs font-semibold text-slate-300 cursor-pointer transition-all"
        >
          Walk Away
        </button>
      </div>
    </section>
  );
}
