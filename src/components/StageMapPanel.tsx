import { useEffect, useRef, useState } from 'react';
import {
  Anvil,
  ArrowRight,
  BookOpen,
  Check,
  Coins,
  Compass,
  Crown,
  Dices,
  Dumbbell,
  Flame,
  Gem,
  GitMerge,
  Hammer,
  Heart,
  HeartPulse,
  PawPrint,
  ScrollText,
  Sparkles,
  Store,
  Swords,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { BIOME_FILTERS, RARITY_BORDER, RARITY_TEXT } from '../client/assets';
import { useLayoutMode } from '../client/layoutMode';
import { soundFx } from '../client/sound';
import {
  COMPANION_CATALOG,
  computeGambleOdds,
  formatBonusLine,
  getRelicUpgradeCost,
  getRelicUpgradeMaterialCost,
  RARITY_ORDER,
} from '../shared/gameData';
import {
  PlayerState,
  RelicItem,
  RoomState,
  ShopItemOffer,
  StageCard,
  TurnActionOutcome,
} from '../shared/gameTypes';
import { FamiliarThemeIcon, RelicCategoryIcon } from './AffinityIcons';
import { CombatStageCanvas } from './CombatStageCanvas';
import { IdleStageMode, TurnSceneCanvas } from './TurnSceneCanvas';

interface StageMapPanelProps {
  room: RoomState;
  me: PlayerState;
  latestOutcome: TurnActionOutcome | null;
  onPickCard: (cardId: string) => void;
  onResignToShopping: () => void;
  onBuyShopItem: (itemId: string) => void;
  onCloseShop: () => void;
  onRollGamble: (wager: number) => void;
  onCancelGamble: () => void;
  onUpgradeRelic: (relicId: string, useMaterials?: boolean) => void;
  onMergeRelics: (relicIdA: string, relicIdB: string) => void;
  onScrapRelic: (relicId: string) => void;
  onCraftRelic: () => void;
  onCloseBlacksmith: () => void;
  onFinishPrep: () => void;
  onDismissOutcome: () => void;
  onPvePlayingChange?: (playing: boolean) => void;
}

export function StageMapPanel({
  room,
  me,
  latestOutcome,
  onPickCard,
  onResignToShopping,
  onBuyShopItem,
  onCloseShop,
  onRollGamble,
  onCancelGamble,
  onUpgradeRelic,
  onMergeRelics,
  onScrapRelic,
  onCraftRelic,
  onCloseBlacksmith,
  onFinishPrep,
  onDismissOutcome,
  onPvePlayingChange,
}: StageMapPanelProps) {
  const { isPhone } = useLayoutMode();
  const [pveDone, setPveDone] = useState(true);
  const [pveKoReached, setPveKoReached] = useState(true);
  const [wager, setWager] = useState<number>(20);
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);
  const pvePostTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const biome = BIOME_FILTERS[room.stageTheme.biomeHue] ?? BIOME_FILTERS.timberlands;
  const outOfPicks = me.picksRemaining <= 0;
  const hasPendingDraft = me.pendingLevelUps.length > 0;
  const currentPickNum = Math.min(
    me.maxPicksPerStage,
    me.maxPicksPerStage - me.picksRemaining + 1
  );

  // Reset fight/merge states on new stage
  useEffect(() => {
    if (pvePostTimerRef.current) {
      clearTimeout(pvePostTimerRef.current);
      pvePostTimerRef.current = null;
    }
    setPveDone(true);
    setPveKoReached(true);
    setMergeSourceId(null);
    onPvePlayingChange?.(false);
    onDismissOutcome();
  }, [room.stage]);

  // Clear pending post-battle timer on unmount
  useEffect(() => {
    return () => {
      if (pvePostTimerRef.current) clearTimeout(pvePostTimerRef.current);
    };
  }, []);

  // Clear merge selection when leaving Blacksmith
  useEffect(() => {
    if (!me.activeBlacksmith) {
      setMergeSourceId(null);
    }
  }, [Boolean(me.activeBlacksmith)]);

  // Track active PvE combat animation on the top stage
  useEffect(() => {
    if (pvePostTimerRef.current) {
      clearTimeout(pvePostTimerRef.current);
      pvePostTimerRef.current = null;
    }

    if (!latestOutcome) {
      setPveDone(true);
      setPveKoReached(true);
      onPvePlayingChange?.(false);
      return;
    }

    const hasCombat = Boolean(latestOutcome.pveCombat);
    setPveDone(!hasCombat);
    setPveKoReached(!hasCombat);
    onPvePlayingChange?.(hasCombat);

    if (latestOutcome.leveledUp && !hasCombat) {
      soundFx.levelUp();
    } else if (latestOutcome.sceneKind === 'forge') {
      soundFx.forge();
    } else if (latestOutcome.relicFound && !hasCombat) {
      soundFx.loot();
    }
  }, [latestOutcome?.id]);

  // Initialize sensible default wager whenever Fortune Gamble Altar opens
  useEffect(() => {
    if (!me.activeGamble) return;
    const minW = Math.min(me.gold, me.activeGamble.minWager);
    const suggested = Math.max(minW, Math.min(me.gold, Math.round(me.gold * 0.55)));
    setWager(suggested);
  }, [Boolean(me.activeGamble), me.activeGamble?.stage]);

  useEffect(() => {
    if (!me.activeGamble) return;
    const minW = Math.min(me.gold, me.activeGamble.minWager);
    setWager((prev) => Math.max(minW, Math.min(me.gold, prev)));
  }, [me.gold, Boolean(me.activeGamble)]);

  // AUTOMATIC FLOW: Launch separate 1v1 Arena screen after final pick resolves (2s beat if non-combat, immediate after 2s combat hold)
  useEffect(() => {
    if (
      !outOfPicks ||
      !pveDone ||
      me.activeShop ||
      me.activeGamble ||
      me.activeBlacksmith ||
      hasPendingDraft ||
      me.readyForNext
    ) {
      return;
    }
    const delayMs = latestOutcome?.pveCombat ? 250 : 2000;
    const timer = setTimeout(() => {
      onFinishPrep();
    }, delayMs);
    return () => clearTimeout(timer);
  }, [
    outOfPicks,
    pveDone,
    latestOutcome?.pveCombat,
    me.activeShop,
    me.activeGamble,
    me.activeBlacksmith,
    hasPendingDraft,
    me.readyForNext,
    onFinishPrep,
  ]);

  // Auto-leave Shop if every stocked item is purchased
  useEffect(() => {
    if (!me.activeShop || hasPendingDraft) return;
    const allBought = me.activeShop.items.every((item) => item.purchased);
    if (!allBought) return;
    const timer = setTimeout(() => {
      onCloseShop();
    }, 650);
    return () => clearTimeout(timer);
  }, [me.activeShop, hasPendingDraft, onCloseShop]);

  const recentComeback =
    me.lastComebackBonus && me.lastComebackBonus.stage === room.stage - 1
      ? me.lastComebackBonus
      : null;

  function renderCardIcon(card: StageCard) {
    switch (card.kind) {
      case 'battle':
        return <Swords className="w-4 h-4" />;
      case 'quest':
        return <Compass className="w-4 h-4" />;
      case 'relic_vault':
        return card.offeredRelic ? (
          <RelicCategoryIcon category={card.offeredRelic.category} className="w-4 h-4" />
        ) : (
          <Gem className="w-4 h-4" />
        );
      case 'treasure_hunter':
        return <Sparkles className="w-4 h-4" />;
      case 'skill_book':
        return <BookOpen className="w-4 h-4" />;
      case 'training':
        return <Dumbbell className="w-4 h-4" />;
      case 'recruit':
        return card.companionId ? (
          <FamiliarThemeIcon companionId={card.companionId} className="w-4 h-4" />
        ) : (
          <PawPrint className="w-4 h-4" />
        );
      case 'merchant_shop':
        return <Store className="w-4 h-4" />;
      case 'blacksmith_forge':
        return <Anvil className="w-4 h-4" />;
      case 'gamble_shrine':
        return <Dices className="w-4 h-4" />;
    }
  }

  function renderShopItemIcon(item: ShopItemOffer) {
    switch (item.kind) {
      case 'relic':
        return item.relic ? (
          <RelicCategoryIcon category={item.relic.category} className="w-4 h-4" />
        ) : (
          <Gem className="w-4 h-4 text-amber-300" />
        );
      case 'exp_scroll':
        return <ScrollText className="w-4 h-4 text-sky-300" />;
      case 'war_tonic':
        return <Flame className="w-4 h-4 text-orange-300" />;
      case 'crown_salve':
        return <HeartPulse className="w-4 h-4 text-emerald-300" />;
      case 'skill_tome':
        return <BookOpen className="w-4 h-4 text-violet-300" />;
    }
  }

  function getCardAccent(card: StageCard): {
    border: string;
    iconBg: string;
    labelText: string;
    ctaLabel: string;
  } {
    switch (card.kind) {
      case 'battle':
        return {
          border: 'border-rose-400/35 hover:border-rose-400/80 bg-[#141923]',
          iconBg: 'bg-rose-500/15 border-rose-400/35 text-rose-300',
          labelText: 'text-rose-300',
          ctaLabel: 'Fight Now',
        };
      case 'quest':
        return {
          border: 'border-emerald-400/35 hover:border-emerald-400/80 bg-[#141923]',
          iconBg: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300',
          labelText: 'text-emerald-300',
          ctaLabel: 'Complete Quest',
        };
      case 'relic_vault':
        return {
          border: `${
            card.offeredRelic ? RARITY_BORDER[card.offeredRelic.rarity] : 'border-amber-400/40'
          } hover:border-amber-300 bg-[#141923]`,
          iconBg: 'bg-amber-500/15 border-amber-400/35 text-amber-300',
          labelText: card.offeredRelic ? RARITY_TEXT[card.offeredRelic.rarity] : 'text-amber-300',
          ctaLabel: 'Claim Relic',
        };
      case 'treasure_hunter':
        return {
          border: 'border-sky-400/35 hover:border-sky-400/80 bg-[#141923]',
          iconBg: 'bg-sky-500/15 border-sky-400/35 text-sky-300',
          labelText: 'text-sky-300',
          ctaLabel: 'Try Your Luck',
        };
      case 'skill_book':
        return {
          border:
            'border-violet-400/60 hover:border-violet-300 bg-gradient-to-b from-[#1D182C] to-[#131722]',
          iconBg: 'bg-violet-500/20 border-violet-400/50 text-violet-300',
          labelText: 'text-violet-300',
          ctaLabel: 'Read Skill Tome',
        };
      case 'training':
        return {
          border:
            'border-amber-400/60 hover:border-amber-300 bg-gradient-to-b from-[#231D15] to-[#131722]',
          iconBg: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
          labelText: 'text-amber-300',
          ctaLabel: 'Begin Training',
        };
      case 'recruit':
        return {
          border:
            'border-cyan-400/60 hover:border-cyan-300 bg-gradient-to-b from-[#13222B] to-[#131722]',
          iconBg: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300',
          labelText: 'text-cyan-300',
          ctaLabel:
            me.companion && me.companion.id === card.companionId
              ? 'Rank Up Familiar'
              : 'Recruit Familiar',
        };
      case 'merchant_shop':
        return {
          border:
            'border-amber-400/55 hover:border-amber-300 bg-gradient-to-b from-[#221B12] to-[#131722]',
          iconBg: 'bg-amber-500/20 border-amber-400/45 text-amber-300',
          labelText: 'text-amber-300',
          ctaLabel: `Open Shop (${me.gold}g)`,
        };
      case 'blacksmith_forge':
        return {
          border:
            'border-orange-400/55 hover:border-orange-300 bg-gradient-to-b from-[#261812] to-[#131722]',
          iconBg: 'bg-orange-500/20 border-orange-400/45 text-orange-300',
          labelText: 'text-orange-300',
          ctaLabel: `Open Forge (${me.forgeMaterials} Mat)`,
        };
      case 'gamble_shrine':
        return {
          border:
            'border-fuchsia-400/55 hover:border-fuchsia-300 bg-gradient-to-b from-[#22142A] to-[#131722]',
          iconBg: 'bg-fuchsia-500/20 border-fuchsia-400/45 text-fuchsia-300',
          labelText: 'text-fuchsia-300',
          ctaLabel: 'Open Fortune Altar',
        };
    }
  }

  // Helpers for the Master Blacksmith Forge panel
  const allRelics = [...me.equippedRelics, ...me.relicBag];
  const mergeSource = mergeSourceId
    ? allRelics.find((r) => r.id === mergeSourceId) ?? null
    : null;
  const rarityCounts: Record<string, number> = {};
  for (const r of allRelics) {
    rarityCounts[r.rarity] = (rarityCounts[r.rarity] ?? 0) + 1;
  }

  function nextRarityLabel(rarity: RelicItem['rarity']): string {
    const idx = RARITY_ORDER.indexOf(rarity);
    if (idx < 0 || idx >= RARITY_ORDER.length - 1) return 'Legendary+';
    return RARITY_ORDER[idx + 1];
  }

  function handleBlacksmithMergeClick(relic: RelicItem) {
    if (!mergeSource) {
      setMergeSourceId(relic.id);
      return;
    }
    if (mergeSource.id === relic.id) {
      setMergeSourceId(null);
      return;
    }
    if (mergeSource.rarity === relic.rarity) {
      soundFx.forge();
      onMergeRelics(mergeSource.id, relic.id);
      setMergeSourceId(null);
    } else {
      setMergeSourceId(relic.id);
    }
  }

  // Decide what the TOP Fight / Game Stage displays above the card choices
  const inInteractiveStation = Boolean(
    me.activeShop || me.activeBlacksmith || me.activeGamble
  );
  const idleMode: IdleStageMode = me.activeBlacksmith
    ? 'blacksmith'
    : me.activeShop
      ? 'shop'
      : me.activeGamble
        ? 'gamble'
        : 'camp';
  const showInlinePveCombat = Boolean(
    !inInteractiveStation && latestOutcome?.sceneKind === 'hunt' && latestOutcome.pveCombat
  );

  return (
    <div className="space-y-2.5 sm:space-y-3">
      {/* Compact Stage Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="font-display text-base sm:text-xl font-bold text-slate-50 truncate">
            {room.stageTheme.name}
          </h2>
          <span className={`text-xs font-medium hidden sm:inline ${biome.accent}`}>
            {room.stageTheme.regionLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="px-2 sm:px-2.5 py-1 rounded-lg bg-[#151B26] border border-white/10 flex items-center gap-1.5 text-xs font-mono tabular-nums">
            <span className="text-slate-400 font-sans">Picks</span>
            <span className="font-bold text-amber-400">
              {me.picksRemaining}/{me.maxPicksPerStage}
            </span>
          </div>

          {outOfPicks ? (
            <button
              type="button"
              onClick={onFinishPrep}
              disabled={me.readyForNext || hasPendingDraft || !pveDone}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-55 text-slate-950 font-semibold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              {me.readyForNext ? 'Entering 1v1...' : '1v1 Arena'}
              {!me.readyForNext && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={onFinishPrep}
              disabled={hasPendingDraft || !pveDone || inInteractiveStation}
              className="px-2.5 py-1.5 min-h-[38px] rounded-lg bg-transparent hover:bg-white/5 active:bg-white/10 border border-white/10 text-xs font-medium text-slate-400 hover:text-slate-200 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Skip to Arena
            </button>
          )}
        </div>
      </div>

      {/* Mobile / Portrait Phone Quick-Stats Strip */}
      <div
        className={`${
          isPhone ? 'flex' : 'flex lg:hidden'
        } px-2.5 py-1.5 rounded-lg bg-[#141923] border border-white/10 items-center justify-between gap-2 text-[11px] font-mono tabular-nums`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 text-rose-300 font-semibold whitespace-nowrap">
            <Heart className="w-3 h-3 text-rose-400 shrink-0" />
            {me.royaleHp}/{me.maxRoyaleHp}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-200 font-semibold whitespace-nowrap">Lv.{me.level}</span>
          <span className="text-slate-600">·</span>
          <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold whitespace-nowrap">
            <Coins className="w-3 h-3 shrink-0" />
            {me.gold}g
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-orange-300 font-semibold whitespace-nowrap">
            {me.forgeMaterials}M
          </span>
        </div>
        <span className="text-emerald-300 font-semibold shrink-0 whitespace-nowrap">
          Pwr {me.stats.powerRating}
        </span>
      </div>

      {/* ==================== TOP ZONE: ALWAYS-ON GAME & FIGHT SCREEN ==================== */}
      <div className="space-y-2">
        {showInlinePveCombat && latestOutcome?.pveCombat ? (
          <CombatStageCanvas
            replay={latestOutcome.pveCombat}
            compact
            viewerPlayerId={me.id}
            onFinished={() => {
              // Reveal victory spoils immediately, then hold 2 seconds before unlocking next cards/Level-Up/Arena
              setPveKoReached(true);
              if (pvePostTimerRef.current) clearTimeout(pvePostTimerRef.current);
              pvePostTimerRef.current = setTimeout(() => {
                setPveDone(true);
                onPvePlayingChange?.(false);
                if (latestOutcome.leveledUp) soundFx.levelUp();
                else if (latestOutcome.relicFound) soundFx.loot();
              }, 2000);
            }}
          />
        ) : (
          <TurnSceneCanvas
            outcome={inInteractiveStation ? null : latestOutcome}
            idleMode={idleMode}
            heroClassId={me.classId}
            heroSkills={me.skills}
            companion={me.companion}
            biomeHue={room.stageTheme.biomeHue}
            stageName={room.stageTheme.name}
          />
        )}

        {/* Compact Inline Outcome / Stage Feed Bar directly attached to the Game Screen */}
        <div
          className={`px-3 sm:px-3.5 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
            showInlinePveCombat && pveKoReached && latestOutcome?.pveCombat?.winnerSide === 'left'
              ? 'bg-gradient-to-r from-[#1b160c] via-[#171923] to-[#141923] border-amber-400/45'
              : 'bg-[#141923] border-white/10'
          }`}
        >
          {latestOutcome && !inInteractiveStation ? (
            <>
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-amber-300 mr-1.5">
                  {latestOutcome.title}:
                </span>
                <span className="text-slate-200">
                  {showInlinePveCombat && !pveKoReached
                    ? 'Combat underway — watch the fight above or tap Skip.'
                    : latestOutcome.summary}
                </span>
              </div>
              {pveKoReached && (
                <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums shrink-0">
                  {latestOutcome.expGained > 0 && (
                    <span className="text-sky-300 font-semibold">
                      +{latestOutcome.expGained} EXP
                    </span>
                  )}
                  {latestOutcome.goldDelta !== 0 && (
                    <span
                      className={
                        latestOutcome.goldDelta > 0
                          ? 'text-amber-300 font-semibold'
                          : 'text-rose-300 font-semibold'
                      }
                    >
                      {latestOutcome.goldDelta > 0
                        ? `+${latestOutcome.goldDelta}g`
                        : `${latestOutcome.goldDelta}g`}
                    </span>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <span className="text-slate-300">
                {me.activeBlacksmith
                  ? 'Master Blacksmith ready — merge pairs, scrap spare Relics for Materials, temper gear, or craft a Relic below.'
                  : me.activeShop
                    ? 'Traveling Merchant open — buy Relics, Scrolls, Elixirs, or Skill Tomes below.'
                    : me.activeGamble
                      ? 'Fortune Altar active — adjust your Gold wager below to roll for a Relic or Familiar.'
                      : 'Choose 1 of the 3 Event Cards below — battles and events play live on the screen above.'}
              </span>
              {me.stageHistory.length > 0 && (
                <span className="text-[11px] font-mono text-slate-400 truncate max-w-xs hidden sm:inline">
                  Last: {me.stageHistory[me.stageHistory.length - 1]}
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Comeback Bonus Notice */}
      {recentComeback && (
        <div className="px-3 py-2 rounded-lg bg-amber-950/25 border border-amber-400/35 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-semibold text-amber-300">
              Comeback Rally{recentComeback.lossStreak > 1 ? ` (${recentComeback.lossStreak}L)` : ''}:
            </span>
            <span className="text-slate-300">Stage {recentComeback.stage} defeat bonus.</span>
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums">
            <span className="text-amber-300 font-semibold">+{recentComeback.gold}g</span>
            <span className="text-sky-300 font-semibold">+{recentComeback.exp} EXP</span>
          </div>
        </div>
      )}

      {/* ==================== BOTTOM ZONE: CARD CHOICES OR ACTIVE STATION ==================== */}
      {me.activeShop ? (
        /* --- TRAVELING MERCHANT SHOP CARD (ONLY WAY TO BUY ITEMS) --- */
        <section className="bg-[#151A24] border border-amber-400/35 rounded-xl p-3 sm:p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-amber-200 flex items-center gap-2">
                <Store className="w-4 h-4 text-amber-400" />
                {me.activeShop.title}
              </h3>
              <p className="text-[11px] text-slate-400">
                Shop items are only available while visiting a Merchant Shop card.
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0D1118] border border-amber-400/35 font-mono text-xs font-bold tabular-nums text-amber-300">
                <Coins className="w-3.5 h-3.5" />
                {me.gold}g
              </span>
              <button
                type="button"
                disabled={hasPendingDraft}
                onClick={onCloseShop}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0 transition-all"
              >
                Leave Shop
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            className={`grid gap-2.5 ${
              isPhone ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
            }`}
          >
            {me.activeShop.items.map((item) => {
              const isFullHp = item.kind === 'crown_salve' && me.royaleHp >= me.maxRoyaleHp;
              const canAfford = me.gold >= item.cost;
              const disabled = hasPendingDraft || item.purchased || isFullHp || !canAfford;

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    if (item.kind === 'relic') soundFx.loot();
                    else if (item.kind === 'skill_tome') soundFx.levelUp();
                    else soundFx.forge();
                    onBuyShopItem(item.id);
                  }}
                  className={`text-left p-3 min-h-[76px] rounded-lg border transition-all active:scale-[0.985] flex flex-col justify-between gap-2 disabled:cursor-not-allowed cursor-pointer ${
                    item.purchased
                      ? 'border-emerald-500/30 bg-[#0C1219] opacity-60'
                      : item.relic
                        ? `${RARITY_BORDER[item.relic.rarity]} bg-[#0E131C] hover:bg-[#171F2E]`
                        : item.kind === 'skill_tome'
                          ? 'border-violet-400/50 bg-[#161326] hover:bg-[#1F1A36]'
                          : 'border-white/12 bg-[#0E131C] hover:bg-[#171F2E] hover:border-amber-400/50'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100 truncate">
                        {renderShopItemIcon(item)}
                        <span className={`truncate ${item.relic ? RARITY_TEXT[item.relic.rarity] : ''}`}>
                          {item.title}
                        </span>
                      </span>
                      {item.relic && (
                        <span className="text-[10px] font-mono capitalize text-slate-400 shrink-0">
                          {item.relic.rarity}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{item.description}</p>
                  </div>

                  <div className="pt-1.5 border-t border-white/8 flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-[10px] font-sans text-slate-500">
                      {item.kind === 'relic' ? 'Relic' : item.kind === 'skill_tome' ? 'Skill Draft' : 'Instant'}
                    </span>
                    {item.purchased ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                        <Check className="w-3 h-3" /> Bought
                      </span>
                    ) : isFullHp ? (
                      <span className="text-slate-500">Full HP</span>
                    ) : (
                      <span className={`font-bold ${canAfford ? 'text-amber-300' : 'text-rose-400'}`}>
                        {item.cost}g
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : me.activeBlacksmith ? (
        /* --- MASTER BLACKSMITH FORGE CARD (MERGE, SCRAP FOR MATERIALS, TEMPER, CRAFT) --- */
        <section className="bg-[#151A24] border border-orange-400/40 rounded-xl p-3 sm:p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-orange-200 flex items-center gap-2">
                <Anvil className="w-4 h-4 text-orange-400" />
                {me.activeBlacksmith.title}
              </h3>
              <p className="text-[11px] text-slate-400">
                Merge 2 same-rarity Relics, scrap spare Relics for Materials, temper gear, or craft a new Relic.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0D1118] border border-orange-400/40 font-mono text-xs font-bold tabular-nums text-orange-300">
                <Anvil className="w-3.5 h-3.5" />
                {me.forgeMaterials} Mat
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0D1118] border border-amber-400/35 font-mono text-xs font-bold tabular-nums text-amber-300">
                <Coins className="w-3.5 h-3.5" />
                {me.gold}g
              </span>
              <button
                type="button"
                disabled={me.forgeMaterials < me.activeBlacksmith.craftMaterialCost}
                onClick={() => {
                  soundFx.forge();
                  onCraftRelic();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] sm:min-h-[38px] rounded-lg bg-orange-500/20 hover:bg-orange-500 active:scale-[0.98] text-orange-200 hover:text-slate-950 border border-orange-400/45 disabled:opacity-40 disabled:cursor-not-allowed font-semibold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Craft {room.stage >= 3 ? 'Epic+' : 'Rare+'} ({me.activeBlacksmith.craftMaterialCost} Mat)
              </button>
              <button
                type="button"
                onClick={onCloseBlacksmith}
                className="ml-auto sm:ml-0 inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0 transition-all"
              >
                Leave Forge
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {mergeSource && (
            <div className="px-3 py-2 rounded-lg bg-cyan-950/35 border border-cyan-400/45 flex items-center justify-between gap-2 text-xs text-cyan-200">
              <span>
                Merging <strong className={RARITY_TEXT[mergeSource.rarity]}>{mergeSource.name}</strong> — tap another{' '}
                <strong className="capitalize">{mergeSource.rarity}</strong> Relic to fuse into a{' '}
                <strong className="capitalize">{nextRarityLabel(mergeSource.rarity)}</strong> Relic.
              </span>
              <button
                type="button"
                onClick={() => setMergeSourceId(null)}
                className="text-amber-300 hover:text-amber-200 font-semibold px-2 py-1 cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}

          {allRelics.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 text-center">
              No Relics in inventory. Craft a new Relic above if you have Materials, or leave the Blacksmith.
            </p>
          ) : (
            <div className={`grid gap-2 ${isPhone ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              {allRelics.map((item) => {
                const isEquipped = me.equippedRelics.some((r) => r.id === item.id);
                const matCost = getRelicUpgradeMaterialCost(item);
                const goldCost = getRelicUpgradeCost(item);
                const canMatUpgrade = me.forgeMaterials >= matCost;
                const canGoldUpgrade = me.gold >= goldCost;
                const isMergeSelected = mergeSource?.id === item.id;
                const isMergePartner = Boolean(
                  mergeSource && mergeSource.id !== item.id && mergeSource.rarity === item.rarity
                );
                const hasSameRarityPair = (rarityCounts[item.rarity] ?? 0) >= 2;

                return (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-lg bg-[#0E131B] border transition-colors space-y-2 ${
                      isMergeSelected
                        ? 'border-amber-400 ring-1 ring-amber-400/50'
                        : isMergePartner
                          ? 'border-cyan-400 ring-1 ring-cyan-400/50'
                          : RARITY_BORDER[item.rarity]
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded bg-[#161C27] border border-white/10 inline-flex items-center justify-center shrink-0">
                          <RelicCategoryIcon category={item.category} className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className={`font-bold truncate ${RARITY_TEXT[item.rarity]}`}>
                            {item.name}
                            {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                            {formatBonusLine(item.bonus)}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400 capitalize shrink-0">
                        {isEquipped ? 'Equipped' : 'Bag'} · {item.rarity}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-white/6">
                      {isMergePartner ? (
                        <button
                          type="button"
                          onClick={() => handleBlacksmithMergeClick(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 min-h-[38px] rounded bg-cyan-500 hover:bg-cyan-400 active:scale-[0.98] text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap transition-all"
                        >
                          <GitMerge className="w-3.5 h-3.5" />
                          Fuse → <span className="capitalize">{nextRarityLabel(item.rarity)}</span>
                        </button>
                      ) : (
                        <>
                          {hasSameRarityPair && (
                            <button
                              type="button"
                              onClick={() => handleBlacksmithMergeClick(item)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] sm:min-h-[30px] rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                                isMergeSelected
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300'
                              }`}
                            >
                              <GitMerge className="w-3 h-3" />
                              {isMergeSelected ? 'Pick Pair' : 'Merge'}
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={!canMatUpgrade}
                            onClick={() => {
                              soundFx.forge();
                              onUpgradeRelic(item.id, true);
                            }}
                            title={`Temper using ${matCost} Forge Materials`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] sm:min-h-[30px] rounded bg-orange-500/15 hover:bg-orange-500 hover:text-slate-950 disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-mono tabular-nums font-semibold text-orange-300 cursor-pointer whitespace-nowrap"
                          >
                            <Hammer className="w-3 h-3" />
                            {matCost}M
                          </button>

                          <button
                            type="button"
                            disabled={!canGoldUpgrade}
                            onClick={() => {
                              soundFx.forge();
                              onUpgradeRelic(item.id, false);
                            }}
                            title={`Upgrade using ${goldCost} Gold`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] sm:min-h-[30px] rounded bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-mono tabular-nums font-semibold text-amber-300 cursor-pointer whitespace-nowrap"
                          >
                            <Coins className="w-3 h-3" />
                            {goldCost}g
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (mergeSourceId === item.id) setMergeSourceId(null);
                              soundFx.forge();
                              onScrapRelic(item.id);
                            }}
                            title="Scrap relic into Forge Materials + salvage Gold"
                            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] sm:min-h-[30px] rounded bg-rose-950/45 hover:bg-rose-600 hover:text-white text-[11px] font-mono tabular-nums text-rose-300 cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-3 h-3" />+{item.scrapMaterials}M · +{item.scrapValue}g
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : me.activeGamble ? (
        /* --- FORTUNE GAMBLE ALTAR CARD --- */
        (() => {
          const altar = me.activeGamble;
          const minW = Math.min(me.gold, altar.minWager);
          const canAffordMin = me.gold >= altar.minWager;
          const effectiveWager = canAffordMin
            ? Math.max(altar.minWager, Math.min(me.gold, wager))
            : 0;
          const odds = computeGambleOdds(Math.max(altar.minWager, effectiveWager), room.stage);
          const relicSharePct = 100 - odds.familiarPct;
          const quickBets = [
            { label: `${altar.minWager}g`, value: altar.minWager },
            { label: '40g (Safe)', value: 40 },
            { label: '50%', value: Math.max(altar.minWager, Math.round(me.gold * 0.5)) },
            { label: 'All-In', value: me.gold },
          ];

          return (
            <section className="bg-[#151A24] border border-fuchsia-400/40 rounded-xl p-3 sm:p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-fuchsia-200 flex items-center gap-2">
                    <Dices className="w-4 h-4 text-fuchsia-400" />
                    {altar.title}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    More Gold boosts Epic/Legendary odds &amp; Battle Familiar chance. 40g+ removes Bust risk!
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                  <span className="px-2.5 py-1 rounded bg-[#0D1118] border border-fuchsia-400/40 text-amber-300 font-bold">
                    Wager: {effectiveWager}g / {me.gold}g
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-2.5 rounded-lg bg-[#0D1118] border border-white/8">
                <input
                  type="range"
                  min={minW}
                  max={Math.max(minW, me.gold)}
                  step={1}
                  disabled={!canAffordMin}
                  value={effectiveWager}
                  onChange={(e) => setWager(Number(e.target.value))}
                  aria-label="Gold wager amount"
                  className="w-full sm:flex-1 min-w-[140px] accent-fuchsia-400 h-2.5 cursor-pointer"
                />
                <div className="grid grid-cols-4 sm:flex items-center gap-1.5">
                  {quickBets.map((qb) => {
                    const disabled = !canAffordMin || qb.value > me.gold;
                    const active = effectiveWager === qb.value && !disabled;
                    return (
                      <button
                        key={qb.label}
                        type="button"
                        disabled={disabled}
                        onClick={() => setWager(qb.value)}
                        className={`px-2 py-1.5 min-h-[36px] sm:min-h-[30px] rounded text-[11px] font-mono font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap ${
                          active
                            ? 'bg-fuchsia-500 text-slate-950'
                            : 'bg-[#171E2B] hover:bg-[#232D40] text-slate-200 border border-white/10'
                        }`}
                      >
                        {qb.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact Odds Bar + Inline Breakdown */}
              <div className="space-y-1.5">
                <div className="h-2.5 rounded bg-[#0A0E14] overflow-hidden flex border border-white/10">
                  {odds.legendaryPct > 0 && (
                    <div className="bg-amber-400 h-full" style={{ width: `${odds.legendaryPct}%` }} />
                  )}
                  {odds.epicPct > 0 && (
                    <div className="bg-violet-400 h-full" style={{ width: `${odds.epicPct}%` }} />
                  )}
                  {odds.rarePct > 0 && (
                    <div className="bg-sky-400 h-full" style={{ width: `${odds.rarePct}%` }} />
                  )}
                  {odds.commonPct > 0 && (
                    <div className="bg-slate-400 h-full" style={{ width: `${odds.commonPct}%` }} />
                  )}
                  {odds.bustPct > 0 && (
                    <div className="bg-rose-500/80 h-full" style={{ width: `${odds.bustPct}%` }} />
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-amber-300">Leg {odds.legendaryPct}%</span>
                    <span className="text-violet-300">Epic {odds.epicPct}%</span>
                    <span className="text-sky-300">Rare {odds.rarePct}%</span>
                    <span className="text-slate-300">Com {odds.commonPct}%</span>
                    <span className={odds.bustPct === 0 ? 'text-emerald-300' : 'text-rose-300'}>
                      Bust {odds.bustPct}%
                    </span>
                  </div>
                  <span className="text-cyan-300">
                    Familiar {odds.familiarPct}% · Relic {relicSharePct}%
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8">
                <button
                  type="button"
                  onClick={onCancelGamble}
                  className="px-3.5 py-2.5 min-h-[44px] sm:min-h-[38px] rounded-lg bg-[#1A2130] hover:bg-[#252F44] active:scale-[0.98] text-xs font-semibold text-slate-300 cursor-pointer whitespace-nowrap shrink-0 transition-all"
                >
                  Walk Away
                </button>
                <button
                  type="button"
                  disabled={!canAffordMin || hasPendingDraft}
                  onClick={() => {
                    soundFx.loot();
                    onRollGamble(effectiveWager);
                  }}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] sm:min-h-[38px] rounded-lg bg-fuchsia-500 hover:bg-fuchsia-400 active:scale-[0.98] disabled:opacity-45 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap transition-all"
                >
                  <Dices className="w-4 h-4" />
                  {canAffordMin ? `Wager ${effectiveWager}g & Roll Altar` : `Need ${altar.minWager}g`}
                </button>
              </div>
            </section>
          );
        })()
      ) : outOfPicks ? (
        /* --- ALL 5 PICKS COMPLETE (WAITING FOR FINAL FIGHT/DRAFT -> AUTO 1v1 ARENA) --- */
        <div className="bg-[#151A24] border border-amber-400/35 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-50">
              All 5 Stage Picks Complete
            </h3>
            <p className="text-xs text-slate-400">
              {!pveDone
                ? 'Finishing your final battle above before entering the 1v1 Arena...'
                : hasPendingDraft
                  ? 'Pick your Level-Up Skill to launch the Stage 1v1 duels.'
                  : `Launching Stage ${room.stage} 1v1 Arena screen automatically...`}
            </p>
          </div>
          <button
            type="button"
            onClick={onFinishPrep}
            disabled={me.readyForNext || hasPendingDraft || !pveDone}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] sm:min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0 transition-all"
          >
            <Crown className="w-4 h-4" />
            {me.readyForNext ? 'Entering Arena...' : 'Enter 1v1 Arena Now'}
          </button>
        </div>
      ) : (
        /* --- 3 EVENT CARD CHOICES OR 3 SHOPPING DISTRICT CARDS (BELOW LIVE GAME SCREEN) --- */
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400 px-0.5">
            <span className="font-semibold text-amber-300">
              {!pveDone
                ? 'Battle in progress above — next 3 cards unlock when combat ends'
                : me.shoppingDetourActive
                  ? `Pick ${currentPickNum} of ${me.maxPicksPerStage} · Shopping District — Pick 1 of 3 Town Cards`
                  : `Pick ${currentPickNum} of ${me.maxPicksPerStage} · Choose 1 of 3 Cards`}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-400 hidden lg:inline">
              {me.gold}g · {me.forgeMaterials} Mat
            </span>
          </div>

          <div
            className={`grid gap-2.5 transition-opacity duration-200 ${
              isPhone ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
            } ${!pveDone ? 'opacity-55 pointer-events-none' : 'opacity-100'}`}
          >
            {me.cardChoices.map((card) => {
              const accent = getCardAccent(card);
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={hasPendingDraft || !pveDone}
                  onClick={() => onPickCard(card.id)}
                  className={`group text-left flex flex-col justify-between p-3 rounded-xl border transition-all duration-150 sm:hover:-translate-y-0.5 active:scale-[0.985] disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${accent.border}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 ${accent.iconBg}`}
                        >
                          {renderCardIcon(card)}
                        </div>
                        <h3 className="sm:hidden font-display text-sm font-bold text-slate-50 group-hover:text-amber-300 transition-colors leading-snug truncate">
                          {card.title}
                        </h3>
                      </div>
                      <span className={`text-[10px] font-semibold text-right shrink-0 ${accent.labelText}`}>
                        {card.categoryLabel}
                      </span>
                    </div>

                    <div>
                      <h3 className="hidden sm:block font-display text-sm font-bold text-slate-50 group-hover:text-amber-300 transition-colors leading-snug">
                        {card.title}
                      </h3>
                      <p className="text-[11px] text-slate-400 sm:mt-0.5 leading-snug line-clamp-2">
                        {card.description}
                      </p>
                    </div>

                    <div className="px-2 py-1.5 rounded bg-[#0C1018]/90 border border-white/8 text-[11px] font-mono tabular-nums">
                      <div className="text-emerald-300 font-semibold truncate">
                        {card.rewardSummary}
                      </div>
                      {card.monsterStats && (
                        <div className="text-[10px] text-slate-400">
                          HP {card.monsterStats.maxHp} · ATK {card.monsterStats.atk} · DEF{' '}
                          {card.monsterStats.def}
                        </div>
                      )}
                      {card.offeredRelic && (
                        <div className="text-[10px] text-slate-400 capitalize">
                          {card.offeredRelic.rarity} {card.offeredRelic.category} · Scrap +
                          {card.offeredRelic.scrapMaterials}M
                        </div>
                      )}
                      {card.companionId && (
                        <div className="text-[10px] text-cyan-300">
                          {COMPANION_CATALOG[card.companionId].role} ·{' '}
                          {COMPANION_CATALOG[card.companionId].cooldownSec}s CD
                        </div>
                      )}
                      {card.kind === 'merchant_shop' && (
                        <div className="text-[10px] text-amber-300">
                          Gold: {me.gold}g · Only way to buy items
                        </div>
                      )}
                      {card.kind === 'blacksmith_forge' && (
                        <div className="text-[10px] text-orange-300">
                          {allRelics.length} Relics · {me.forgeMaterials} Materials
                        </div>
                      )}
                      {card.kind === 'gamble_shrine' && (
                        <div className="text-[10px] text-fuchsia-300">
                          Gold: {me.gold}g · 40g+ removes Bust
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-white/8">
                    <span
                      className={`block w-full text-center py-2 sm:py-1.5 px-2.5 rounded-md font-semibold text-xs sm:text-[11px] transition-colors whitespace-nowrap ${
                        card.isRare
                          ? 'bg-amber-500 text-slate-950 group-hover:bg-amber-400'
                          : 'bg-amber-500/15 text-amber-300 group-hover:bg-amber-500 group-hover:text-slate-950'
                      }`}
                    >
                      {accent.ctaLabel}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Outside-the-Card Detour Option: Resign Current Cards → Reveal 3 Shopping Cards */}
          {!me.shoppingDetourActive && (
            <div className="px-3 py-2.5 rounded-xl bg-[#111621] border border-amber-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100">
                  Not liking these 3 cards? Head straight to Town Shopping
                </div>
                <p className="text-[11px] text-slate-400">
                  Resigns the current hand and deals 3 shopping cards: Marketplace · Blacksmith · Fortune Altar.
                </p>
              </div>
              <button
                type="button"
                disabled={hasPendingDraft || !pveDone}
                onClick={() => {
                  soundFx.loot();
                  onResignToShopping();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed border border-amber-400/45 text-amber-200 font-semibold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Store className="w-3.5 h-3.5 shrink-0" />
                Go Shopping (3 Cards)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
