import { useState } from 'react';
import {
  Anvil,
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Crown,
  Heart,
  PawPrint,
  Skull,
  Sparkles,
  Swords,
  TrendingUp,
} from 'lucide-react';
import { CLASS_ACCENT, RARITY_BORDER, RARITY_TEXT, TREE_STYLE } from '../client/assets';
import {
  BUILD_PATH_META,
  COMPANION_CATALOG,
  evaluatePathMatchup,
  formatBonusLine,
  getAllSynergyStatuses,
  getTreeAffinityCounts,
  HERO_CLASSES,
  MAX_EQUIPPED_RELICS,
  MAX_RELIC_BAG,
  SKILL_CATALOG,
} from '../shared/gameData';
import { PlayerState, RelicItem, RoomState } from '../shared/gameTypes';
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
  const hpPct = Math.max(0, Math.min(100, (me.royaleHp / me.maxRoyaleHp) * 100));
  const expPct = Math.max(0, Math.min(100, (me.exp / Math.max(1, me.expToNext)) * 100));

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
  const hasArtificerAmp = me.skills.some((s) => s.id === 'artificer_passive');

  function renderRelicRow(item: RelicItem, isEquipped: boolean) {
    return (
      <div
        key={item.id}
        className={`px-2.5 py-1.5 rounded-lg bg-[#0E131B] border transition-colors ${RARITY_BORDER[item.rarity]}`}
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-5 h-5 rounded bg-[#161C27] border border-white/10 inline-flex items-center justify-center shrink-0">
              <RelicCategoryIcon category={item.category} className="w-3 h-3" />
            </span>
            <div className="min-w-0">
              <span
                className={`font-semibold truncate block leading-tight ${RARITY_TEXT[item.rarity]}`}
              >
                {item.name}
                {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
              </span>
              <span className="text-[10px] font-mono tabular-nums text-slate-400 block truncate">
                {formatBonusLine(item.bonus) || 'Base relic'}
              </span>
            </div>
          </div>

          {canEquipRelics ? (
            isEquipped ? (
              <button
                type="button"
                onClick={() => onUnequipRelic?.(item.id)}
                disabled={me.relicBag.length >= MAX_RELIC_BAG}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1A2130] hover:bg-[#242E42] disabled:opacity-40 text-[10px] text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowDownUp className="w-2.5 h-2.5" />
                Bag
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onEquipRelic?.(item.id)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 text-[10px] font-semibold text-emerald-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowDownUp className="w-2.5 h-2.5" />
                {me.equippedRelics.length < MAX_EQUIPPED_RELICS ? 'Equip' : 'Swap'}
              </button>
            )
          ) : (
            <span className="text-[10px] text-slate-500 capitalize shrink-0">{item.rarity}</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <section className="bg-[#151A24] border border-white/10 rounded-xl p-3.5 space-y-2.5">
      {/* Compact Hero Identity + Gold + Forge Materials */}
      <div className="flex items-center gap-3">
        <HeroAvatar classId={me.classId} name={me.name} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-50 truncate">{me.name}</h2>
            <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums shrink-0">
              Lv.{me.level} · Pwr {me.stats.powerRating}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <span className={`text-[11px] font-medium truncate ${CLASS_ACCENT[me.classId]}`}>
              {cls.name} · {cls.ultimateName}
            </span>
            <div className="inline-flex items-center gap-2.5 text-xs font-mono tabular-nums font-bold shrink-0">
              <span className="inline-flex items-center gap-1 text-amber-300" title="Gold">
                <Coins className="w-3.5 h-3.5" />
                {me.gold}g
              </span>
              <span
                className="inline-flex items-center gap-1 text-orange-300"
                title="Forge Materials (earned by scrapping Relics at the Blacksmith)"
              >
                <Anvil className="w-3.5 h-3.5" />
                {me.forgeMaterials}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Crown Royale HP & EXP Bars */}
      <div className="grid grid-cols-2 gap-2.5">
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

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">EXP</span>
            <span className="font-mono tabular-nums text-sky-300">
              {me.exp}/{me.expToNext}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#0B0F15] border border-white/8 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-300"
              style={{ width: `${expPct}%` }}
            />
          </div>
        </div>
      </div>

      {me.lossStreak > 0 && !me.eliminated && (
        <div className="flex items-center justify-between text-[10px] text-amber-300/90 px-2 py-1 rounded bg-amber-950/25 border border-amber-400/25">
          <span className="inline-flex items-center gap-1 font-semibold">
            <TrendingUp className="w-3 h-3" />
            Comeback Rally ({me.lossStreak}L)
          </span>
          <span className="text-slate-400">Bonus Gold &amp; EXP on loss</span>
        </div>
      )}

      {/* Single-Row 6-Stat Strip */}
      <div className="grid grid-cols-6 gap-1 text-center font-mono tabular-nums text-[11px]">
        <div className="py-1.5 px-1 rounded bg-[#0E131B]">
          <span className="text-[9px] text-slate-500 block font-sans">HP</span>
          <span className="text-slate-100 font-semibold">{me.stats.maxHp}</span>
        </div>
        <div className="py-1.5 px-1 rounded bg-[#0E131B]">
          <span className="text-[9px] text-slate-500 block font-sans">ATK</span>
          <span className="text-slate-100 font-semibold">{me.stats.atk}</span>
        </div>
        <div className="py-1.5 px-1 rounded bg-[#0E131B]">
          <span className="text-[9px] text-slate-500 block font-sans">DEF</span>
          <span className="text-slate-100 font-semibold">{me.stats.def}</span>
        </div>
        <div className="py-1.5 px-1 rounded bg-[#0E131B]">
          <span className="text-[9px] text-slate-500 block font-sans">SPD</span>
          <span className="text-slate-100 font-semibold">{me.stats.spd.toFixed(1)}</span>
        </div>
        <div className="py-1.5 px-1 rounded bg-[#0E131B]">
          <span className="text-[9px] text-slate-500 block font-sans">CRIT</span>
          <span className="text-slate-100 font-semibold">{me.stats.crit}%</span>
        </div>
        <div className="py-1.5 px-1 rounded bg-[#0E131B]">
          <span className="text-[9px] text-slate-500 block font-sans">LS</span>
          <span className="text-slate-100 font-semibold">{me.stats.lifesteal}%</span>
        </div>
      </div>

      {/* 6 Build Paths, RPS Counter Guide, Visual Combos & Skills */}
      <div className="pt-2 border-t border-white/8 space-y-2">
        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <div className="flex items-center gap-1.5 min-w-0">
            <h3 className="text-[11px] font-semibold text-slate-300 shrink-0">6 Build Paths</h3>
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
                showCounterGuide ? 'text-sky-300' : 'text-slate-300 hover:text-sky-300'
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
                  Compact <ChevronUp className="w-3 h-3" />
                </>
              ) : (
                <>
                  21 Combos <ChevronDown className="w-3 h-3" />
                </>
              )}
            </button>
          </div>
        </div>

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

        <AffinityMeterBar skills={me.skills} compact />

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

        {me.skills.length > 0 && (
          <div className="grid grid-cols-2 gap-1.5">
            {me.skills.map((sk) => {
              const def = SKILL_CATALOG[sk.id];
              if (!def) return null;
              const style = TREE_STYLE[def.tree];
              return (
                <div
                  key={sk.id}
                  title={`${def.name}: ${def.descriptionByRank(sk.rank)}`}
                  className={`px-2 py-1.5 rounded-lg bg-[#0E131B] border ${style.border} flex items-center justify-between gap-1 text-[11px]`}
                >
                  <span
                    className={`font-semibold inline-flex items-center gap-1 min-w-0 ${style.text}`}
                  >
                    <TreeIcon tree={def.tree} className="w-3 h-3 shrink-0" />
                    <span className="truncate">{def.name}</span>
                  </span>
                  <span className="font-mono text-[10px] text-amber-300 tabular-nums shrink-0">
                    R{sk.rank}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact Battle Familiar Row */}
      <div className="pt-2 border-t border-white/8 flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 shrink-0">
          <PawPrint className="w-3.5 h-3.5 text-cyan-400" />
          Familiar
        </span>
        {me.companion ? (
          <span
            title={COMPANION_CATALOG[me.companion.id].descriptionByRank(me.companion.rank)}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-200 truncate"
          >
            <FamiliarThemeIcon companionId={me.companion.id} className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{COMPANION_CATALOG[me.companion.id].name}</span>
            <span className="font-mono text-[10px] text-cyan-400">R{me.companion.rank}</span>
          </span>
        ) : (
          <span className="text-[11px] text-slate-500">None (Recruit or Gamble)</span>
        )}
      </div>

      {/* Equipped Relics + Bag (Equip/Swap anytime; Merge/Scrap/Temper at Blacksmith Card) */}
      <div className="pt-2 border-t border-white/8 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-semibold text-slate-300">
            Relics ({me.equippedRelics.length}/{MAX_EQUIPPED_RELICS} Equipped · {me.relicBag.length}
            /{MAX_RELIC_BAG} Bag)
          </h3>
          <span className={`text-[10px] ${hasArtificerAmp ? 'text-amber-300 font-semibold' : 'text-orange-300/90'}`}>
            {hasArtificerAmp ? 'Relic Stats Amplified' : 'Merge & Scrap at Blacksmith'}
          </span>
        </div>

        <div className="space-y-1.5">
          {me.equippedRelics.map((item) => renderRelicRow(item, true))}
          {me.relicBag.length > 0 && (
            <div className="pt-1 border-t border-dashed border-white/10 space-y-1.5">
              <div className="text-[10px] text-slate-500 font-medium">Unequipped Bag</div>
              {me.relicBag.map((item) => renderRelicRow(item, false))}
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
        <div>
          <h2 className="font-display text-sm font-bold text-slate-100">Royale Standings</h2>
          <p className="text-[10px] text-slate-400">Rival build paths visible · exact skills hidden</p>
        </div>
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
                      Lv.{p.level} {HERO_CLASSES[p.classId].name}
                      {p.companion ? ` · ${COMPANION_CATALOG[p.companion.id].name}` : ''}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {p.wins}W-{p.losses}L
                      {room.phase === 'PREP' && !p.eliminated
                        ? p.readyForNext
                          ? ' · Ready'
                          : ` · ${p.picksRemaining}P`
                        : ''}
                    </span>
                  </div>

                  {/* Scouted Rival Build Path + Live RPS Matchup */}
                  {!p.eliminated && (
                    <div className="flex items-center justify-between gap-1.5 pt-0.5">
                      <BuildPathInline profile={p.buildProfile} compact />
                      {matchup ? (
                        <MatchupTag matchup={matchup} />
                      ) : isMe ? (
                        <span className="text-[10px] text-amber-300/80 font-medium shrink-0">
                          Your Build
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

      <div className="pt-1.5 border-t border-white/6 flex items-center justify-between text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Swords className="w-3 h-3" /> 5 picks → 1v1
        </span>
        <span className="inline-flex items-center gap-1">
          <Sparkles className="w-3 h-3" /> 6 Paths · RPS Counters
        </span>
      </div>
    </section>
  );
}

export { Crown };
