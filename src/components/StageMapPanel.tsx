import { CSSProperties, useEffect, useRef, useState } from 'react';
import {
  Anvil,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Coins,
  Crown,
  Dices,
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
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { RARITY_BORDER, RARITY_HEX, RARITY_TEXT, TREE_STYLE } from '../client/assets';
import { useLayoutMode } from '../client/layoutMode';
import { soundFx } from '../client/sound';
import {
  COMPANION_CATALOG,
  computeGambleOdds,
  formatBonusLine,
  getRelicUpgradeCost,
  getRelicUpgradeMaterialCost,
  hasClassAffinity,
  MAX_TURN_CARD_STACKS,
  MAX_TURN_SLOTS,
  PREP_SKILL_CATALOG,
  RARITY_ORDER,
  SKILL_CATALOG,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
  validateTurnSequence,
} from '../shared/gameData';
import {
  BuildPathId,
  CompanionId,
  PlayerState,
  PrepSkillId,
  RelicItem,
  RoomState,
  RoundStep,
  ShopItemOffer,
  SkillId,
  StageCard,
  TransmuteSkillInput,
  TurnActionOutcome,
  TurnCardId,
  UltimateChoiceId,
} from '../shared/gameTypes';
import { FamiliarThemeIcon, RelicCategoryIcon } from './AffinityIcons';
import {
  CARD_ROLE_STYLE,
  CardArtBanner,
  CardCornerFiligree,
  getStageCardArt,
  PathTopBadge,
} from './CardArtwork';
import { CombatStageCanvas } from './CombatStageCanvas';
import { PreparationStudio } from './PreparationStudio';
import { ScreenTransitionKind } from './RoundTransitionOverlay';
import {
  CursedDicePitPanel,
  RelicRoulettePanel,
  ScrapStationPanel,
} from './ShopStationsPanel';
import {
  ClaimedChoiceFx,
  IdleStageMode,
  TurnSceneCanvas,
  UpgradeBurstFx,
} from './TurnSceneCanvas';

interface StageMapPanelProps {
  room: RoomState;
  me: PlayerState;
  latestOutcome: TurnActionOutcome | null;
  showGameScene: boolean;
  deckOpen: boolean;
  onCloseDeck: () => void;
  onPickCard: (cardId: string) => void;
  onResignToShopping?: () => void;
  onSwapTurnSlots: (fromIndex: number, toIndex: number) => void;
  onRemoveTurnSlot: (slotIndex: number) => void;
  onAssignTurnSlot: (slotIndex: number, cardId: TurnCardId) => void;
  onAutofillWaitSlots: () => void;
  onSetPrepStance: (prepSkillId: PrepSkillId) => void;
  onSetUltimateChoice: (ultimateId: UltimateChoiceId) => void;
  onAssignPassiveSlot: (slotIndex: number, skillId: SkillId) => void;
  onRemovePassiveSlot: (slotIndex: number) => void;
  onEquipRelic: (relicId: string, replaceRelicId?: string) => void;
  onUnequipRelic: (relicId: string) => void;
  onAssignCompanionSlot: (slotIndex: number, companionId: CompanionId) => void;
  onRemoveCompanionSlot: (slotIndex: number) => void;
  onBackToShopTrip: () => void;
  onBuyShopItem: (itemId: string) => void;
  onTransmuteShopSkills: (skills: TransmuteSkillInput[]) => void;
  onCloseShop: () => void;
  onScrapStationRelic: (relicId: string) => void;
  onScrapStationMaterials: (amount: number) => void;
  onScrapStationSkill: (skill: TransmuteSkillInput) => void;
  onScrapStationPawnHp: () => void;
  onCloseScrapStation: () => void;
  onRollGamble: (wager: number) => void;
  onRollRelicRoulette: (relicId: string) => void;
  onRollDicePit: (betKind: 'materials' | 'hp', amount: number) => void;
  onCancelGamble: () => void;
  onUpgradeRelic: (relicId: string, useMaterials?: boolean) => void;
  onMergeRelics: (relicIdA: string, relicIdB: string) => void;
  onScrapRelic: (relicId: string) => void;
  onCraftRelic: () => void;
  onCloseBlacksmith: () => void;
  onProceedToFight: () => void;
  onFinishPrep: () => void;
  onDismissOutcome: () => void;
  onPvePlayingChange?: (playing: boolean) => void;
  onTriggerScreenTransition?: (opts: {
    kind: ScreenTransitionKind;
    kicker?: string;
    title?: string;
    subtitle?: string;
    stage?: number;
  }) => void;
}

export function StageMapPanel({
  room,
  me,
  latestOutcome,
  showGameScene,
  deckOpen,
  onCloseDeck,
  onPickCard,
  onSwapTurnSlots,
  onRemoveTurnSlot,
  onAssignTurnSlot,
  onAutofillWaitSlots,
  onSetPrepStance,
  onSetUltimateChoice,
  onAssignPassiveSlot,
  onRemovePassiveSlot,
  onEquipRelic,
  onUnequipRelic,
  onAssignCompanionSlot,
  onRemoveCompanionSlot,
  onBackToShopTrip,
  onBuyShopItem,
  onTransmuteShopSkills,
  onCloseShop,
  onScrapStationRelic,
  onScrapStationMaterials,
  onScrapStationSkill,
  onScrapStationPawnHp,
  onCloseScrapStation,
  onRollGamble,
  onRollRelicRoulette,
  onRollDicePit,
  onCancelGamble,
  onUpgradeRelic,
  onMergeRelics,
  onScrapRelic,
  onCraftRelic,
  onCloseBlacksmith,
  onProceedToFight,
  onFinishPrep,
  onDismissOutcome,
  onPvePlayingChange,
  onTriggerScreenTransition,
}: StageMapPanelProps) {
  const { isPhone } = useLayoutMode();
  const [pveDone, setPveDone] = useState(true);
  const [pveKoReached, setPveKoReached] = useState(true);
  const [wager, setWager] = useState<number>(20);
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);
  const [selectedShopItemId, setSelectedShopItemId] = useState<string | null>(null);
  const [revealedCount, setRevealedCount] = useState<number>(3);
  const [pickingCardId, setPickingCardId] = useState<string | null>(null);
  const [hoveredChoiceIdx, setHoveredChoiceIdx] = useState<number | null>(null);
  const [upgradeBurst, setUpgradeBurst] = useState<UpgradeBurstFx | null>(null);
  const [claimedChoiceFx, setClaimedChoiceFx] = useState<ClaimedChoiceFx | null>(null);
  const pvePostTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const upgradeBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const upgradeSeqRef = useRef(0);
  const claimSeqRef = useRef(0);
  const lastHoveredCardIdRef = useRef<string | null>(null);
  const lastStepTransitionRef = useRef<string>('');
  const lastStationTransitionRef = useRef<string>('');
  const lastFightTransitionIdRef = useRef<string>('');

  const roundStep: RoundStep = me.roundStep ?? 'prepare';
  const inPreFightPrep = roundStep === 'pre_fight_prep';
  const inPreparePause = roundStep === 'prepare';
  const seqValidation = validateTurnSequence(me.turnSlots);
  const sequenceReady = seqValidation.valid;
  const handKey = me.cardChoices.map((c) => c.id).join('|');
  const inInteractiveStation = Boolean(
    me.activeShop || me.activeBlacksmith || me.activeGamble || me.activeScrap
  );

  // Stagger-flip the 3 tabletop choice cards face-up whenever a new hand is dealt
  useEffect(() => {
    if (pickTimerRef.current) {
      clearTimeout(pickTimerRef.current);
      pickTimerRef.current = null;
    }
    setPickingCardId(null);
    lastHoveredCardIdRef.current = null;

    if (!handKey || !pveDone || inPreparePause || inPreFightPrep || inInteractiveStation) {
      return;
    }

    setRevealedCount(0);
    soundFx.cardDeal();
    const t1 = setTimeout(() => setRevealedCount(1), 45);
    const t2 = setTimeout(() => setRevealedCount(2), 145);
    const t3 = setTimeout(() => setRevealedCount(3), 245);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [handKey, pveDone, inPreparePause, inPreFightPrep, inInteractiveStation]);

  function getCardAccentHex(card: StageCard): string {
    if (card.offeredRelic) {
      return card.offeredRelic.isScrap
        ? '#a8a29e'
        : RARITY_HEX[card.offeredRelic.rarity] ?? '#fb923c';
    }
    switch (card.kind) {
      case 'turn_card':
      case 'choose_starter':
        return '#fb7185';
      case 'passive_skill':
      case 'skill_book':
        return '#c084fc';
      case 'choose_prep':
        return '#38bdf8';
      case 'choose_ultimate':
        return '#fbbf24';
      case 'recruit':
        return '#34d399';
      case 'slot_unlock':
        return card.slotUnlockKind === 'passive'
          ? '#c084fc'
          : card.slotUnlockKind === 'relic'
            ? '#fb923c'
            : '#34d399';
      case 'battle':
        return card.fightTier === 'easy'
          ? '#34d399'
          : card.fightTier === 'challenge'
            ? '#fb7185'
            : '#fbbf24';
      case 'shop_trip':
        return card.shopTripCategory === 'scrapping'
          ? '#fb923c'
          : card.shopTripCategory === 'gambling'
            ? '#e879f9'
            : '#fbbf24';
      default:
        return '#fbbf24';
    }
  }

  function triggerUpgradeBurst(
    title: string,
    badge: string,
    accent: string,
    soundLevel = 2,
    playDefaultSound = true
  ) {
    if (playDefaultSound) {
      soundFx.cardStackUpgrade(soundLevel);
    }
    const fx: UpgradeBurstFx = { id: ++upgradeSeqRef.current, title, badge, accent };
    setUpgradeBurst(fx);
    if (upgradeBurstTimerRef.current) clearTimeout(upgradeBurstTimerRef.current);
    upgradeBurstTimerRef.current = setTimeout(() => {
      setUpgradeBurst((cur) => (cur?.id === fx.id ? null : cur));
    }, 1350);
  }

  function handleSelectChoiceCard(card: StageCard, cardIdx: number) {
    if (pickingCardId || !pveDone) return;
    if (card.kind === 'battle' && !sequenceReady) return;
    setPickingCardId(card.id);

    const cardColor = getCardAccentHex(card);
    // Launch orb-to-hero absorption burst in the top Game Scene for every pick!
    setClaimedChoiceFx({
      id: ++claimSeqRef.current,
      index: cardIdx,
      color: cardColor,
    });

    const ownedStacks = card.turnCardId ? (me.ownedTurnCards?.[card.turnCardId] ?? 0) : 0;
    const ownedPassiveRank = card.passiveSkillId ? (me.ownedPassives?.[card.passiveSkillId] ?? 0) : 0;
    const ownedComp = card.companionId
      ? me.ownedCompanions?.find((c) => c.id === card.companionId)
      : null;

    let holdMs = 430;

    if (card.kind === 'turn_card' && ownedStacks > 0 && ownedStacks < MAX_TURN_CARD_STACKS) {
      const nextStack = ownedStacks + 1;
      triggerUpgradeBurst(card.title, `STACKED ×${nextStack}`, '#fbbf24', nextStack, true);
    } else if (card.kind === 'passive_skill' && ownedPassiveRank > 0) {
      const nextRank = ownedPassiveRank + 1;
      triggerUpgradeBurst(card.title, `RANK UP R${nextRank}`, '#c084fc', nextRank, true);
    } else if (card.kind === 'recruit' && ownedComp) {
      const nextRank = Math.min(3, ownedComp.rank + 1);
      triggerUpgradeBurst(card.title, `ALLY RANK R${nextRank}`, '#34d399', nextRank, true);
    } else if (card.kind === 'special_reward' && card.specialRewardType === 'relic_temper') {
      triggerUpgradeBurst(card.title, 'RELIC AWAKENED', '#fb923c', 3, true);
    } else if (card.kind === 'relic_vault' && card.offeredRelic) {
      const rel = card.offeredRelic;
      soundFx.relicClaim(rel.isScrap ? 'common' : rel.rarity);
      triggerUpgradeBurst(
        rel.name,
        rel.isScrap ? 'SALVAGED SCRAP' : `${rel.rarity.toUpperCase()} RELIC`,
        cardColor,
        2,
        false
      );
      holdMs = 480;
    } else if (card.kind === 'turn_card' || card.kind === 'choose_starter') {
      soundFx.cardSelect(true);
      triggerUpgradeBurst(card.title, 'SKILL CLAIMED', '#fb7185', 2, false);
    } else if (card.kind === 'passive_skill' || card.kind === 'skill_book') {
      soundFx.cardSelect(true);
      triggerUpgradeBurst(card.title, 'PASSIVE LEARNED', '#c084fc', 2, false);
    } else if (card.kind === 'choose_prep') {
      soundFx.cardSelect(true);
      triggerUpgradeBurst(card.title, 'STANCE SET', '#38bdf8', 2, false);
    } else if (card.kind === 'choose_ultimate') {
      soundFx.relicClaim('legendary');
      triggerUpgradeBurst(card.title, 'ULTIMATE AWAKENED', '#fbbf24', 3, false);
      holdMs = 480;
    } else if (card.kind === 'recruit') {
      soundFx.relicClaim('epic');
      triggerUpgradeBurst(card.title, 'ALLY RECRUITED', '#34d399', 2, false);
      holdMs = 460;
    } else if (card.kind === 'slot_unlock') {
      soundFx.relicClaim('epic');
      triggerUpgradeBurst(card.title, 'SLOT UNLOCKED', cardColor, 3, false);
      holdMs = 460;
    } else if (card.kind === 'path_unlock') {
      soundFx.cardSelect(true);
      triggerUpgradeBurst(card.title, 'PATH MASTERED', cardColor, 2, false);
    } else if (card.kind === 'special_reward') {
      soundFx.relicClaim('epic');
      triggerUpgradeBurst(card.title, 'BLESSING CLAIMED', '#fbbf24', 2, false);
    } else {
      // Fight / Shop Trip / Station card — brisk lock-in before screen transition
      soundFx.cardSelect(Boolean(card.isRare));
      holdMs = 260;
    }

    if (pickTimerRef.current) clearTimeout(pickTimerRef.current);
    pickTimerRef.current = setTimeout(() => {
      pickTimerRef.current = null;
      onPickCard(card.id);
    }, holdMs);
  }

  // Reset fight/merge states on new stage
  useEffect(() => {
    if (pvePostTimerRef.current) {
      clearTimeout(pvePostTimerRef.current);
      pvePostTimerRef.current = null;
    }
    if (pickTimerRef.current) {
      clearTimeout(pickTimerRef.current);
      pickTimerRef.current = null;
    }
    setPveDone(true);
    setPveKoReached(true);
    setMergeSourceId(null);
    setPickingCardId(null);
    onPvePlayingChange?.(false);
    onDismissOutcome();
  }, [room.stage]);

  // Clear pending timers on unmount
  useEffect(() => {
    return () => {
      if (pvePostTimerRef.current) clearTimeout(pvePostTimerRef.current);
      if (pickTimerRef.current) clearTimeout(pickTimerRef.current);
      if (upgradeBurstTimerRef.current) clearTimeout(upgradeBurstTimerRef.current);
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

    if (hasCombat && latestOutcome.id !== lastFightTransitionIdRef.current) {
      lastFightTransitionIdRef.current = latestOutcome.id;
      const enemyName = latestOutcome.pveCombat?.right.name ?? 'Wild Monster';
      onTriggerScreenTransition?.({
        kind: 'fight',
        kicker: `Stage ${room.stage} · Wild Fight`,
        title: 'BATTLE',
        subtitle: `vs ${enemyName}`,
      });
    }
  }, [latestOutcome?.id]);

  // Screen transitions when entering Preparation, Victory Spoils, or Camp Stations
  useEffect(() => {
    const stepKey = `${room.stage}:${roundStep}:${pveDone}`;
    if (lastStepTransitionRef.current === stepKey) return;
    lastStepTransitionRef.current = stepKey;

    if (roundStep === 'pre_fight_prep' && pveDone) {
      onTriggerScreenTransition?.({
        kind: 'prep',
        kicker: 'Pre-Fight War Table',
        title: 'PREPARATION',
        subtitle: 'Set Your Combat Loop & Relics',
      });
    } else if (roundStep === 'prepare' && pveDone) {
      onTriggerScreenTransition?.({
        kind: 'prep',
        kicker: `Round ${room.stage} · Final Check`,
        title: '1V1 PREPARATION',
        subtitle: 'Finalize Deck Before the Duel',
      });
    } else if (roundStep === 'relic_reward' && pveDone) {
      const isLoss = me.pendingFightOutcome === 'loss';
      onTriggerScreenTransition?.({
        kind: 'spoils',
        kicker: isLoss ? 'Battle Aftermath' : 'Vault Unlocked',
        title: isLoss ? 'DEFEAT SALVAGE' : 'VICTORY SPOILS',
        subtitle: isLoss ? 'Salvage What You Can' : 'Claim Your Relic or Ally',
      });
    }
  }, [room.stage, roundStep, pveDone, me.pendingFightOutcome, onTriggerScreenTransition]);

  useEffect(() => {
    const stationKey = me.activeShop
      ? `shop:${me.activeShop.title}`
      : me.activeBlacksmith
        ? `forge:${me.activeBlacksmith.title}`
        : me.activeScrap
          ? `scrap:${me.activeScrap.title}`
          : me.activeGamble
            ? `gamble:${me.activeGamble.title}`
            : '';
    if (!stationKey) {
      lastStationTransitionRef.current = '';
      return;
    }
    if (lastStationTransitionRef.current === stationKey) return;
    lastStationTransitionRef.current = stationKey;

    const title =
      me.activeShop?.title ??
      me.activeBlacksmith?.title ??
      me.activeScrap?.title ??
      me.activeGamble?.title ??
      'CAMP STATION';
    const kicker = me.activeShop
      ? 'Shopping'
      : me.activeBlacksmith
        ? 'Blacksmith'
        : me.activeScrap
          ? 'Scrapping'
          : 'Gambling';
    onTriggerScreenTransition?.({
      kind: 'station',
      kicker,
      title: title.toUpperCase(),
      subtitle: 'Spend, Forge or Risk Resources',
    });
  }, [
    me.activeShop?.title,
    me.activeBlacksmith?.title,
    me.activeScrap?.title,
    me.activeGamble?.title,
    onTriggerScreenTransition,
  ]);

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

  // Manual 1v1 start: do NOT auto-launch the Arena so players can arrange slots, relics, and stance before fighting.

  // Reset selected shop item whenever shop changes
  useEffect(() => {
    setSelectedShopItemId(null);
  }, [me.activeShop?.title, Boolean(me.activeShop)]);

  // Auto-leave Shop if every stocked item is purchased
  useEffect(() => {
    if (!me.activeShop) return;
    const allBought = me.activeShop.items.every((item) => item.purchased);
    if (!allBought) return;
    const timer = setTimeout(() => {
      onCloseShop();
    }, 650);
    return () => clearTimeout(timer);
  }, [me.activeShop, onCloseShop]);

  const recentComeback =
    me.lastComebackBonus && me.lastComebackBonus.stage === room.stage - 1
      ? me.lastComebackBonus
      : null;

  function renderShopItemIcon(item: ShopItemOffer) {
    switch (item.kind) {
      case 'relic':
        return item.relic ? (
          <RelicCategoryIcon category={item.relic.category} className="w-4 h-4" />
        ) : (
          <Gem className="w-4 h-4 text-amber-300" />
        );
      case 'companion_pack':
        return item.companionId ? (
          <FamiliarThemeIcon companionId={item.companionId} className="w-4 h-4" />
        ) : (
          <PawPrint className="w-4 h-4 text-cyan-300" />
        );
      case 'forge_pack':
        return <Anvil className="w-4 h-4 text-orange-300" />;
      case 'exp_scroll':
        return <ScrollText className="w-4 h-4 text-sky-300" />;
      case 'war_tonic':
        return <Flame className="w-4 h-4 text-orange-300" />;
      case 'crown_salve':
        return <HeartPulse className="w-4 h-4 text-emerald-300" />;
      case 'skill_tome':
      case 'passive_skill':
        return <BookOpen className="w-4 h-4 text-violet-300" />;
      case 'active_card':
        return <Sparkles className="w-4 h-4 text-rose-300" />;
    }
  }

  function getCardAccent(card: StageCard): {
    border: string;
    topBar: string;
    filigree?: string;
    iconBg: string;
    labelText: string;
    ctaLabel: string;
  } {
    switch (card.kind) {
      case 'slot_unlock': {
        const isPassive = card.slotUnlockKind === 'passive';
        const isRelic = card.slotUnlockKind === 'relic';
        const role = isPassive
          ? CARD_ROLE_STYLE.passive
          : isRelic
            ? CARD_ROLE_STYLE.relic
            : CARD_ROLE_STYLE.companion;
        return {
          border: `${role.border} ${role.bg}`,
          topBar: role.topBar,
          filigree: role.filigree,
          iconBg: isPassive
            ? 'bg-purple-500/20 border-purple-400/50 text-purple-300'
            : isRelic
              ? 'bg-orange-500/20 border-orange-400/50 text-orange-300'
              : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
          labelText: role.labelText,
          ctaLabel: 'Unlock Slot',
        };
      }
      case 'passive_skill': {
        const curRank = card.passiveSkillId ? (me.ownedPassives?.[card.passiveSkillId] ?? 0) : 0;
        const role = CARD_ROLE_STYLE.passive;
        return {
          border: `${role.border} ${role.bg}`,
          topBar: role.topBar,
          filigree: role.filigree,
          iconBg: 'bg-purple-500/20 border-purple-400/50 text-purple-300',
          labelText: role.labelText,
          ctaLabel: curRank > 0 ? `Upgrade R${curRank} → R${curRank + 1}` : 'Learn Passive',
        };
      }
      case 'choose_prep': {
        const role = CARD_ROLE_STYLE.prep;
        return {
          border: `${role.border} ${role.bg}`,
          topBar: role.topBar,
          filigree: role.filigree,
          iconBg: 'bg-sky-500/20 border-sky-400/50 text-sky-300',
          labelText: role.labelText,
          ctaLabel: 'Learn Preparation',
        };
      }
      case 'choose_starter': {
        const role = CARD_ROLE_STYLE.active;
        return {
          border: `${role.border} ${role.bg}`,
          topBar: role.topBar,
          filigree: role.filigree,
          iconBg: 'bg-rose-500/20 border-rose-400/50 text-rose-300',
          labelText: role.labelText,
          ctaLabel: 'Select Starting Skill',
        };
      }
      case 'choose_ultimate': {
        const role = CARD_ROLE_STYLE.ultimate;
        return {
          border: `${role.border} ${role.bg}`,
          topBar: role.topBar,
          filigree: role.filigree,
          iconBg: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
          labelText: role.labelText,
          ctaLabel: 'Learn Ultimate',
        };
      }
      case 'path_unlock': {
        const pStyle = card.pathId ? TREE_STYLE[card.pathId] : null;
        const cardGain = card.pathCardGain ?? (card.pathIsOwned ? 4 : 2);
        const topBarByPath: Record<BuildPathId, string> = {
          Warrior: 'bg-sky-400',
          Thief: 'bg-yellow-400',
          Ranger: 'bg-emerald-400',
          Wizard: 'bg-amber-400',
          Necromancer: 'bg-fuchsia-400',
        };
        return {
          border: `${
            pStyle?.border ?? 'border-amber-400/50'
          } ${
            card.pathIsOwned ? 'ring-1 ring-amber-400/35' : ''
          } hover:border-amber-300 bg-gradient-to-b from-[#1A1F2E] to-[#111520]`,
          topBar: card.pathId ? topBarByPath[card.pathId] : 'bg-amber-400',
          iconBg: `${pStyle?.bg ?? 'bg-amber-500/15'} ${pStyle?.border ?? 'border-amber-400/45'} ${
            pStyle?.text ?? 'text-amber-300'
          }`,
          labelText: pStyle?.text ?? 'text-amber-300',
          ctaLabel: card.pathIsOwned
            ? `Stack ${card.pathId === 'Thief' ? 'Assassin' : card.pathId} (+${cardGain})`
            : `Add ${card.pathId === 'Thief' ? 'Assassin' : card.pathId} (+${cardGain})`,
        };
      }
      case 'battle': {
        if (card.fightTier === 'easy') {
          return {
            border: 'border-emerald-400/60 hover:border-emerald-300 bg-gradient-to-b from-[#11261E] to-[#111620]',
            topBar: 'bg-emerald-400',
            iconBg: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
            labelText: 'text-emerald-300',
            ctaLabel: 'Fight Easy',
          };
        }
        if (card.fightTier === 'normal') {
          return {
            border: 'border-amber-400/60 hover:border-amber-300 bg-gradient-to-b from-[#261D10] to-[#111620]',
            topBar: 'bg-amber-400',
            iconBg: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
            labelText: 'text-amber-300',
            ctaLabel: 'Fight Normal',
          };
        }
        return {
          border:
            'border-rose-500/80 hover:border-rose-300 bg-gradient-to-b from-[#33101A] to-[#11141E]',
          topBar: 'bg-rose-500',
          iconBg: 'bg-rose-500/15 border-rose-400/35 text-rose-300',
          labelText: 'text-rose-300',
          ctaLabel: card.fightTier === 'challenge' ? 'Accept Challenge' : 'Fight',
        };
      }
      case 'quest':
        return {
          border: 'border-emerald-400/45 hover:border-emerald-300 bg-[#141923]',
          topBar: 'bg-emerald-400',
          iconBg: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300',
          labelText: 'text-emerald-300',
          ctaLabel: 'Claim Bounty',
        };
      case 'relic_vault': {
        if (card.offeredRelic?.isScrap) {
          return {
            border: 'border-stone-600/80 hover:border-stone-400 bg-gradient-to-b from-[#1A1715] to-[#0E0F14]',
            topBar: 'bg-stone-600',
            filigree: 'text-stone-500/70',
            iconBg: 'bg-stone-700/30 border-stone-500/50 text-stone-300',
            labelText: 'text-stone-400',
            ctaLabel: 'Salvage Scrap',
          };
        }
        const role = CARD_ROLE_STYLE.relic;
        return {
          border: `${role.border} ${role.bg}`,
          topBar: role.topBar,
          filigree: role.filigree,
          iconBg: 'bg-orange-500/20 border-orange-400/50 text-orange-300',
          labelText: role.labelText,
          ctaLabel: 'Take Relic',
        };
      }
      case 'treasure_hunter':
        return {
          border: 'border-sky-400/45 hover:border-sky-300 bg-[#141923]',
          topBar: 'bg-sky-400',
          iconBg: 'bg-sky-500/15 border-sky-400/35 text-sky-300',
          labelText: 'text-sky-300',
          ctaLabel: 'Open Cache',
        };
      case 'skill_book': {
        const role = CARD_ROLE_STYLE.passive;
        return {
          border: `${role.border} ${role.bg}`,
          topBar: role.topBar,
          filigree: role.filigree,
          iconBg: 'bg-purple-500/20 border-purple-400/50 text-purple-300',
          labelText: role.labelText,
          ctaLabel: 'Draft Skill',
        };
      }
      case 'training':
        return {
          border:
            'border-amber-400/60 hover:border-amber-300 bg-gradient-to-b from-[#231D15] to-[#131722]',
          topBar: 'bg-amber-400',
          iconBg: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
          labelText: 'text-amber-300',
          ctaLabel: 'Train Hero',
        };
      case 'recruit': {
        const ownedComp = me.ownedCompanions?.find((c) => c.id === card.companionId);
        const targetRank = card.companionRankGrant ?? (ownedComp ? Math.min(3, ownedComp.rank + 1) : 1);
        const role = CARD_ROLE_STYLE.companion;
        return {
          border: `${role.border} ${role.bg}`,
          topBar: role.topBar,
          filigree: role.filigree,
          iconBg: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
          labelText: role.labelText,
          ctaLabel: ownedComp
            ? `Upgrade Companion (R${targetRank})`
            : targetRank >= 2
              ? `Recruit Elite (R${targetRank})`
              : 'Recruit Companion',
        };
      }
      case 'special_reward':
        return {
          border:
            card.specialRewardType === 'relic_temper'
              ? 'border-orange-400/70 hover:border-orange-300 bg-gradient-to-b from-[#2E1A0E] to-[#131722]'
              : 'border-amber-400/70 hover:border-amber-300 bg-gradient-to-b from-[#2A2010] to-[#131722]',
          topBar: card.specialRewardType === 'relic_temper' ? 'bg-orange-400' : 'bg-amber-400',
          iconBg:
            card.specialRewardType === 'relic_temper'
              ? 'bg-orange-500/20 border-orange-400/50 text-orange-300'
              : 'bg-amber-500/20 border-amber-400/50 text-amber-300',
          labelText:
            card.specialRewardType === 'relic_temper' ? 'text-orange-300' : 'text-amber-300',
          ctaLabel:
            card.specialRewardType === 'relic_temper' ? 'Awaken Relic' : 'Claim Blessing',
        };
      case 'shop_trip': {
        if (card.shopTripCategory === 'scrapping') {
          return {
            border:
              'border-orange-400/70 hover:border-orange-300 bg-gradient-to-b from-[#2A1910] to-[#131722]',
            topBar: 'bg-orange-400',
            iconBg: 'bg-orange-500/20 border-orange-400/50 text-orange-300',
            labelText: 'text-orange-300',
            ctaLabel: 'Go Scrapping (3)',
          };
        }
        if (card.shopTripCategory === 'gambling') {
          return {
            border:
              'border-fuchsia-400/70 hover:border-fuchsia-300 bg-gradient-to-b from-[#281332] to-[#131722]',
            topBar: 'bg-fuchsia-400',
            iconBg: 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-300',
            labelText: 'text-fuchsia-300',
            ctaLabel: 'Go Gambling (3)',
          };
        }
        return {
          border:
            'border-amber-400/70 hover:border-amber-300 bg-gradient-to-b from-[#261D10] to-[#131722]',
          topBar: 'bg-amber-400',
          iconBg: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
          labelText: 'text-amber-300',
          ctaLabel: 'Go Shopping (3)',
        };
      }
      case 'merchant_shop': {
        const isAcademy = card.shopDestinationId === 'arcane_academy';
        return isAcademy
          ? {
              border:
                'border-sky-400/65 hover:border-sky-300 bg-gradient-to-b from-[#112438] to-[#131722]',
              topBar: 'bg-sky-400',
              iconBg: 'bg-sky-500/20 border-sky-400/45 text-sky-300',
              labelText: 'text-sky-300',
              ctaLabel: `Enter Academy (${me.gold}g)`,
            }
          : {
              border:
                'border-amber-400/60 hover:border-amber-300 bg-gradient-to-b from-[#241C10] to-[#131722]',
              topBar: 'bg-amber-400',
              iconBg: 'bg-amber-500/20 border-amber-400/45 text-amber-300',
              labelText: 'text-amber-300',
              ctaLabel: `Open Caravan (${me.gold}g)`,
            };
      }
      case 'blacksmith_forge':
        return {
          border:
            'border-orange-400/60 hover:border-orange-300 bg-gradient-to-b from-[#291810] to-[#131722]',
          topBar: 'bg-orange-400',
          iconBg: 'bg-orange-500/20 border-orange-400/45 text-orange-300',
          labelText: 'text-orange-300',
          ctaLabel: `Open Forge (${me.forgeMaterials}M)`,
        };
      case 'scrap_station': {
        if (card.shopDestinationId === 'alchemist_crucible') {
          return {
            border:
              'border-purple-400/65 hover:border-purple-300 bg-gradient-to-b from-[#231434] to-[#131722]',
            topBar: 'bg-purple-400',
            iconBg: 'bg-purple-500/20 border-purple-400/50 text-purple-300',
            labelText: 'text-purple-300',
            ctaLabel: 'Open Crucible',
          };
        }
        if (card.shopDestinationId === 'pawn_broker') {
          return {
            border:
              'border-emerald-400/65 hover:border-emerald-300 bg-gradient-to-b from-[#10261E] to-[#131722]',
            topBar: 'bg-emerald-400',
            iconBg: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
            labelText: 'text-emerald-300',
            ctaLabel: 'Visit Pawn Broker',
          };
        }
        return {
          border:
            'border-orange-400/65 hover:border-orange-300 bg-gradient-to-b from-[#2A1910] to-[#131722]',
          topBar: 'bg-orange-400',
          iconBg: 'bg-orange-500/20 border-orange-400/50 text-orange-300',
          labelText: 'text-orange-300',
          ctaLabel: 'Enter Salvage Yard',
        };
      }
      case 'gamble_shrine': {
        if (card.shopDestinationId === 'relic_roulette') {
          return {
            border:
              'border-fuchsia-400/65 hover:border-fuchsia-300 bg-gradient-to-b from-[#2C1330] to-[#131722]',
            topBar: 'bg-fuchsia-400',
            iconBg: 'bg-fuchsia-500/20 border-fuchsia-400/45 text-fuchsia-300',
            labelText: 'text-fuchsia-300',
            ctaLabel: 'Spin Roulette',
          };
        }
        if (card.shopDestinationId === 'cursed_dice_pit') {
          return {
            border:
              'border-rose-400/65 hover:border-rose-300 bg-gradient-to-b from-[#301120] to-[#131722]',
            topBar: 'bg-rose-400',
            iconBg: 'bg-rose-500/20 border-rose-400/45 text-rose-300',
            labelText: 'text-rose-300',
            ctaLabel: 'Enter Dice Pit',
          };
        }
        return {
          border:
            'border-fuchsia-400/60 hover:border-fuchsia-300 bg-gradient-to-b from-[#24132E] to-[#131722]',
          topBar: 'bg-fuchsia-400',
          iconBg: 'bg-fuchsia-500/20 border-fuchsia-400/45 text-fuchsia-300',
          labelText: 'text-fuchsia-300',
          ctaLabel: 'Open Gold Altar',
        };
      }
      case 'turn_card': {
        const ownedStacks = card.turnCardId ? (me.ownedTurnCards?.[card.turnCardId] ?? 0) : 0;
        const isStack = ownedStacks > 0 && ownedStacks < MAX_TURN_CARD_STACKS;
        const role = CARD_ROLE_STYLE.active;
        return {
          border: `${role.border} ${role.bg}`,
          topBar: role.topBar,
          filigree: role.filigree,
          iconBg: 'bg-rose-500/20 border-rose-400/50 text-rose-300',
          labelText: role.labelText,
          ctaLabel: isStack
            ? `Stack x${ownedStacks} → x${ownedStacks + 1}`
            : 'Take Active Skill',
        };
      }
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
      triggerUpgradeBurst(
        mergeSource.name,
        `FUSED · ${nextRarityLabel(mergeSource.rarity).toUpperCase()}`,
        '#38bdf8',
        3
      );
      onMergeRelics(mergeSource.id, relic.id);
      setMergeSourceId(null);
    } else {
      setMergeSourceId(relic.id);
    }
  }

  // Decide what the TOP Fight / Game Stage displays above the card choices
  const isSkillPickStep =
    roundStep === 'path' ||
    roundStep === 'skill_1' ||
    roundStep === 'skill_2' ||
    roundStep === 'skill_3' ||
    roundStep === 'slot_unlock' ||
    roundStep === 'shop_trip' ||
    roundStep === 'shop';

  const idleMode: IdleStageMode = me.activeBlacksmith
    ? 'blacksmith'
    : me.activeScrap
      ? me.activeScrap.mode === 'pawn_broker'
        ? 'shop'
        : 'blacksmith'
      : me.activeShop
        ? 'shop'
        : me.activeGamble
          ? 'gamble'
          : roundStep === 'relic_reward'
            ? 'relic_vault'
            : roundStep === 'fight'
              ? 'fight_select'
              : isSkillPickStep
                ? 'skill_draft'
                : 'camp';
  const showInlinePveCombat = Boolean(
    !inInteractiveStation && latestOutcome?.sceneKind === 'hunt' && latestOutcome.pveCombat
  );
  const showPrepStudioFullScreen = Boolean(
    (inPreFightPrep || inPreparePause || deckOpen) && !inInteractiveStation && !showInlinePveCombat
  );
  const prepMode = inPreparePause
    ? 'pre_arena'
    : inPreFightPrep
      ? 'pre_fight'
      : 'deck_tab';

  return (
    <div className="relative space-y-2">
      {/* Distinctive Card Stack / Upgrade Fusion Celebration Overlay */}
      {upgradeBurst && (
        <div
          key={upgradeBurst.id}
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-[28%] z-50 animate-upgrade-banner"
        >
          <div className="relative flex flex-col items-center">
            <span
              aria-hidden="true"
              className="absolute -inset-6 rounded-full border-2 animate-upgrade-shockwave"
              style={{ borderColor: upgradeBurst.accent }}
            />
            <span
              aria-hidden="true"
              className="absolute -inset-4 rounded-xl border border-amber-300/60 animate-upgrade-spin"
            />
            <div
              className="relative px-4 py-2 rounded-xl bg-[#0B0F1A]/95 border-2 shadow-[0_0_32px_rgba(251,191,36,0.5)] text-center"
              style={{ borderColor: upgradeBurst.accent }}
            >
              <div
                className="font-mono text-[10px] font-black uppercase tracking-[0.22em]"
                style={{ color: upgradeBurst.accent }}
              >
                {upgradeBurst.badge}
              </div>
              <div className="font-display text-sm sm:text-base font-bold text-amber-100 whitespace-nowrap">
                {upgradeBurst.title}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Compact Phone Quick-Stats Strip */}
      <div
        className={`${
          isPhone ? 'flex' : 'flex lg:hidden'
        } px-2 py-1 rounded-lg bg-[#141923] border border-white/10 items-center justify-between gap-2 text-[10px] font-mono tabular-nums`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-0.5 text-rose-300 font-semibold whitespace-nowrap">
            <Heart className="w-3 h-3 text-rose-400 shrink-0" />
            {me.royaleHp}/{me.maxRoyaleHp}
          </span>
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

      {/* ==================== DEDICATED WAR TABLE PREPARATION / DECK VIEW ==================== */}
      {showPrepStudioFullScreen ? (
        <PreparationStudio
          me={me}
          stage={room.stage}
          biomeHue={room.stageTheme.biomeHue}
          editable={!inInteractiveStation && pveDone}
          prepMode={prepMode}
          pveDone={pveDone}
          onExitPreview={onCloseDeck}
          onProceedToFight={() => {
            soundFx.cardHover();
            onProceedToFight();
          }}
          onFinishPrep={onFinishPrep}
          onSwapTurnSlots={onSwapTurnSlots}
          onRemoveTurnSlot={onRemoveTurnSlot}
          onAssignTurnSlot={onAssignTurnSlot}
          onAutofillWaitSlots={onAutofillWaitSlots}
          onSetPrepStance={onSetPrepStance}
          onSetUltimateChoice={onSetUltimateChoice}
          onAssignPassiveSlot={onAssignPassiveSlot}
          onRemovePassiveSlot={onRemovePassiveSlot}
          onEquipRelic={onEquipRelic}
          onUnequipRelic={onUnequipRelic}
          onAssignCompanionSlot={onAssignCompanionSlot}
          onRemoveCompanionSlot={onRemoveCompanionSlot}
        />
      ) : (
        <>
          {/* ==================== TOP ZONE: PVE COMBAT (ALWAYS SHOWN) OR SWITCHABLE GAME SCENE ==================== */}
          {showInlinePveCombat && latestOutcome?.pveCombat ? (
            <CombatStageCanvas
              replay={latestOutcome.pveCombat}
              compact
              viewerPlayerId={me.id}
              onFinished={() => {
                setPveKoReached(true);
                if (pvePostTimerRef.current) clearTimeout(pvePostTimerRef.current);
                pvePostTimerRef.current = setTimeout(() => {
                  setPveDone(true);
                  onPvePlayingChange?.(false);
                  if (latestOutcome.leveledUp) soundFx.levelUp();
                  else if (latestOutcome.relicFound) soundFx.loot();
                }, 1050);
              }}
            />
          ) : showGameScene ? (
            <TurnSceneCanvas
              outcome={
                inInteractiveStation ||
                isSkillPickStep ||
                roundStep === 'relic_reward' ||
                roundStep === 'fight'
                  ? null
                  : latestOutcome
              }
              idleMode={idleMode}
              heroClassId={me.classId}
              heroSkills={me.skills}
              companion={me.companion}
              biomeHue={room.stageTheme.biomeHue}
              stageName={room.stageTheme.name}
              choiceCards={me.cardChoices}
              hoveredChoiceIndex={hoveredChoiceIdx}
              upgradeBurst={upgradeBurst}
              claimedChoiceFx={claimedChoiceFx}
            />
          ) : null}
        </>
      )}

      {/* Comeback Bonus Notice */}
      {recentComeback && (
        <div className="px-3 py-2 rounded-lg bg-amber-950/25 border border-amber-400/35 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-semibold text-amber-300">
              Comeback Rally{recentComeback.lossStreak > 1 ? ` (${recentComeback.lossStreak}L)` : ''}:
            </span>
            <span className="text-slate-300">Round {recentComeback.stage} defeat bonus.</span>
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums">
            <span className="text-amber-300 font-semibold">+{recentComeback.gold}g</span>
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
              <p className="text-[11px] text-amber-300/80 mt-0.5">
                Tap any item to inspect · Then press Buy to purchase (limit 1 per visit).
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0D1118] border border-amber-400/35 font-mono text-xs font-bold tabular-nums text-amber-300">
                <Coins className="w-3.5 h-3.5" />
                {me.gold}g
              </span>
              <button
                type="button"
                onClick={onCloseShop}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0 transition-all"
              >
                Leave Shop
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            className={`grid ${
              isPhone ? 'grid-cols-3 gap-1.5' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5'
            }`}
          >
            {me.activeShop.items.map((item) => {
              const isFullHp = item.kind === 'crown_salve' && me.royaleHp >= me.maxRoyaleHp;
              const canAfford = me.gold >= item.cost;
              const isSelected = selectedShopItemId === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundFx.cardHover();
                    setSelectedShopItemId((cur) => (cur === item.id ? null : item.id));
                  }}
                  aria-pressed={isSelected}
                  className={`text-left ${
                    isPhone ? 'p-2 min-h-[96px] gap-1.5' : 'p-3 min-h-[76px] gap-2'
                  } rounded-lg border transition-all active:scale-[0.985] flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'border-amber-400 ring-2 ring-amber-400/50 bg-[#1B2233] shadow-lg shadow-amber-500/10'
                      : item.purchased
                        ? 'border-emerald-500/30 bg-[#0C1219] opacity-60'
                        : item.relic
                          ? `${RARITY_BORDER[item.relic.rarity]} bg-[#0E131C] hover:bg-[#171F2E]`
                          : item.kind === 'companion_pack'
                            ? 'border-cyan-400/50 bg-[#101E28] hover:bg-[#162835]'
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
                      {item.relic && !isPhone && (
                        <span className="text-[10px] font-mono capitalize text-slate-400 shrink-0">
                          {item.relic.rarity}
                        </span>
                      )}
                    </div>
                    {!isPhone &&
                      (item.relic ? (
                        <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                          <span
                            className={`font-mono text-[10px] font-bold mr-1 ${
                              TREE_STYLE[item.relic.affinityPath]?.text ?? 'text-amber-300'
                            }`}
                          >
                            {item.relic.triggerTag}:
                          </span>
                          {item.relic.triggerText}
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                          {item.description}
                        </p>
                      ))}
                  </div>

                  <div className="pt-1.5 border-t border-white/8 flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-[10px] font-sans text-slate-400 truncate">
                      {item.kind === 'relic'
                        ? item.relic?.rarity ?? 'Relic'
                        : item.kind === 'active_card'
                          ? `${item.pathId ?? ''} Active`
                          : item.kind === 'passive_skill'
                            ? `${item.pathId ?? ''} Passive`
                            : item.kind === 'companion_pack'
                              ? 'Companion'
                              : item.kind === 'forge_pack'
                                ? 'Materials'
                                : 'Instant'}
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

          {/* Selected Shop Item Full Info & Dedicated Buy Action */}
          {(() => {
            const inspected = selectedShopItemId
              ? me.activeShop.items.find((it) => it.id === selectedShopItemId) ?? null
              : null;
            if (!inspected) {
              return (
                <div className="px-3 py-2 rounded-lg bg-[#0D1118] border border-white/8 text-[11px] text-slate-400 text-center">
                  Tap an item above to inspect full stats &amp; buy.
                </div>
              );
            }
            const isFullHp =
              inspected.kind === 'crown_salve' && me.royaleHp >= me.maxRoyaleHp;
            const canAfford = me.gold >= inspected.cost;
            const buyDisabled = inspected.purchased || isFullHp || !canAfford;

            return (
              <div className="p-3 rounded-xl bg-[#0D121C] border border-amber-400/50 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {renderShopItemIcon(inspected)}
                      <span
                        className={`font-display text-sm font-bold ${
                          inspected.relic ? RARITY_TEXT[inspected.relic.rarity] : 'text-slate-50'
                        }`}
                      >
                        {inspected.title}
                      </span>
                      {inspected.relic && (
                        <span className="text-[11px] font-mono capitalize text-slate-400">
                          · {inspected.relic.rarity} · {inspected.relic.affinityPath}
                        </span>
                      )}
                    </div>

                    {inspected.relic ? (
                      <div className="space-y-1">
                        <p className="text-xs text-slate-200 leading-relaxed">
                          <span
                            className={`font-mono text-[11px] font-bold mr-1 ${
                              TREE_STYLE[inspected.relic.affinityPath]?.text ?? 'text-amber-300'
                            }`}
                          >
                            {inspected.relic.triggerTag}:
                          </span>
                          {inspected.relic.triggerText}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-emerald-300">
                          {formatBonusLine(inspected.relic.bonus)} · Scrap +{inspected.relic.scrapMaterials}M
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {inspected.description}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={buyDisabled}
                    onClick={() => {
                      if (inspected.relic) {
                        soundFx.relicClaim(inspected.relic.rarity);
                        triggerUpgradeBurst(
                          inspected.relic.name,
                          `${inspected.relic.rarity.toUpperCase()} RELIC`,
                          RARITY_HEX[inspected.relic.rarity] ?? '#fbbf24',
                          2,
                          false
                        );
                      } else if (inspected.kind === 'companion_pack') {
                        soundFx.relicClaim('epic');
                        triggerUpgradeBurst(inspected.title, 'ALLY RECRUITED', '#34d399', 2, false);
                      } else {
                        soundFx.forge();
                      }
                      onBuyShopItem(inspected.id);
                      setSelectedShopItemId(null);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] sm:min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:bg-slate-800 disabled:text-slate-400 disabled:cursor-not-allowed text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0 transition-all shadow-md shadow-amber-500/15"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    {inspected.purchased
                      ? 'Already Purchased'
                      : isFullHp
                        ? 'Crown HP Full'
                        : !canAfford
                          ? `Need ${inspected.cost}g`
                          : `Buy for ${inspected.cost}g`}
                  </button>
                </div>
              </div>
            );
          })()}
        </section>
      ) : me.activeScrap ? (
        <ScrapStationPanel
          me={me}
          scrap={me.activeScrap}
          isPhone={isPhone}
          onScrapRelic={onScrapStationRelic}
          onSellMaterials={onScrapStationMaterials}
          onScrapSkill={onScrapStationSkill}
          onTransmuteSkills={onTransmuteShopSkills}
          onPawnHp={onScrapStationPawnHp}
          onClose={onCloseScrapStation}
        />
      ) : me.activeBlacksmith ? (
        /* --- MASTER BLACKSMITH FORGE CARD (MERGE, SCRAP FOR MATERIALS, TEMPER, CRAFT) --- */
        <section className="bg-[#151A24] border border-orange-400/40 rounded-xl p-3 sm:p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm sm:text-base font-bold text-orange-200 flex items-center gap-2">
              <Anvil className="w-4 h-4 text-orange-400" />
              {me.activeBlacksmith.title}
            </h3>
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
                Evolving <strong className={RARITY_TEXT[mergeSource.rarity]}>{mergeSource.name}</strong> — tap any other{' '}
                <strong className="capitalize">{mergeSource.rarity}</strong> Relic to keep{' '}
                <strong>{mergeSource.name}&apos;s trigger</strong> at{' '}
                <strong className="capitalize">{nextRarityLabel(mergeSource.rarity)}</strong> rarity!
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
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`font-bold truncate ${RARITY_TEXT[item.rarity]}`}>
                              {item.name}
                              {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                            </span>
                            <span
                              className={`text-[9px] font-semibold uppercase shrink-0 ${
                                TREE_STYLE[item.affinityPath]?.text ?? 'text-slate-400'
                              }`}
                            >
                              {item.affinityPath}
                            </span>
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

                    {item.triggerText && (
                      <div className="text-[10px] text-slate-300 leading-snug px-2 py-1 rounded bg-[#0A0E15] border border-white/6">
                        <span
                          className={`font-mono font-bold mr-1 ${
                            TREE_STYLE[item.affinityPath]?.text ?? 'text-amber-300'
                          }`}
                        >
                          {item.triggerTag}:
                        </span>
                        {item.triggerText}
                      </div>
                    )}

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
                              triggerUpgradeBurst(
                                item.name,
                                `TEMPERED +${item.upgradeLevel + 1}`,
                                '#fb923c',
                                Math.min(4, item.upgradeLevel + 2)
                              );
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
                              triggerUpgradeBurst(
                                item.name,
                                `UPGRADED +${item.upgradeLevel + 1}`,
                                '#fbbf24',
                                Math.min(4, item.upgradeLevel + 2)
                              );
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
      ) : me.activeGamble && me.activeGamble.mode === 'relic_roulette' ? (
        <RelicRoulettePanel
          me={me}
          altar={me.activeGamble}
          isPhone={isPhone}
          onSpinRelic={onRollRelicRoulette}
          onCancel={onCancelGamble}
        />
      ) : me.activeGamble && me.activeGamble.mode === 'cursed_dice_pit' ? (
        <CursedDicePitPanel
          me={me}
          altar={me.activeGamble}
          onRollDice={onRollDicePit}
          onCancel={onCancelGamble}
        />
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
                <h3 className="font-display text-sm sm:text-base font-bold text-fuchsia-200 flex items-center gap-2">
                  <Dices className="w-4 h-4 text-fuchsia-400" />
                  {altar.title}
                </h3>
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
                  disabled={!canAffordMin}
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
      ) : showPrepStudioFullScreen || !pveDone ? null : inPreparePause ? (
        /* --- FALLBACK MANUAL PREPARATION BANNER (ONLY WHILE PVE ANIMATION IS STILL FINISHING) --- */
        <div className="bg-[#151A24] border border-amber-400/45 rounded-xl px-3.5 py-3 flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-slate-50">
            Round {room.stage} · 1v1 Arena
          </h3>
          <button
            type="button"
            onClick={onFinishPrep}
            disabled={me.readyForNext || !pveDone || !sequenceReady}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0 transition-all"
          >
            <Crown className="w-4 h-4" />
            {!sequenceReady
              ? `Fill ${MAX_TURN_SLOTS} Slots`
              : me.readyForNext
                ? 'Waiting...'
                : 'Enter 1v1 Arena'}
          </button>
        </div>
      ) : (
        /* --- 3 TABLETOP FLIP CARD CHOICES FOR CURRENT ROUND STEP (ONLY SHOWN AFTER BATTLE ENDS) --- */
        <div className="space-y-1.5 sm:space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400 px-0.5">
            <span className="font-display font-bold text-amber-300 text-xs sm:text-sm">
              {roundStep === 'slot_unlock'
                  ? '1v1 Reward · Unlock a Slot'
                  : roundStep === 'path'
                    ? 'Choose Path'
                    : roundStep === 'skill_1'
                      ? 'Skill 1 / 3'
                      : roundStep === 'skill_2'
                        ? 'Skill 2 / 3'
                        : roundStep === 'skill_3'
                          ? 'Skill 3 / 3'
                          : roundStep === 'fight'
                            ? 'Choose Fight'
                            : roundStep === 'relic_reward'
                              ? me.pendingFightOutcome === 'loss'
                                ? 'Defeat Salvage'
                                : 'Victory Spoils'
                              : roundStep === 'shop_trip'
                                ? 'Choose Trip'
                                : roundStep === 'shop'
                                  ? me.selectedShopTrip === 'scrapping'
                                    ? 'Go Scrapping'
                                    : me.selectedShopTrip === 'gambling'
                                      ? 'Go Gambling'
                                      : 'Go Shopping'
                                  : 'Choose 1'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {roundStep === 'shop' && pveDone && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.cardHover();
                    onBackToShopTrip();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#182032] hover:bg-[#222D45] border border-amber-400/40 text-amber-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
                >
                  <ArrowLeft className="w-3 h-3" />
                  Change Trip
                </button>
              )}
              <span className="text-[11px] font-mono tabular-nums text-slate-400 hidden lg:inline">
                {me.gold}g · {me.forgeMaterials}M
              </span>
            </div>
          </div>

          <div
            className={`grid transition-opacity duration-200 grid-cols-3 ${
              isPhone ? 'gap-1.5' : 'gap-3'
            } ${!pveDone ? 'opacity-55 pointer-events-none' : 'opacity-100'}`}
          >
            {me.cardChoices.map((card, cardIdx) => {
              const accent = getCardAccent(card);
              const cardArt = getStageCardArt(card);
              const isRevealed = pveDone && cardIdx < revealedCount;
              const isChosen = pickingCardId === card.id;
              const isDismissed = Boolean(pickingCardId && pickingCardId !== card.id);
              const isBattleLocked = card.kind === 'battle' && !sequenceReady;
              const turnDef = card.turnCardId ? TURN_CARD_CATALOG[card.turnCardId] : null;
              const passiveDef = card.passiveSkillId ? SKILL_CATALOG[card.passiveSkillId] : null;
              const prepChoiceDef = card.prepSkillId ? PREP_SKILL_CATALOG[card.prepSkillId] : null;
              const ultChoiceDef = card.ultimateId ? ULTIMATE_CHOICE_CATALOG[card.ultimateId] : null;
              const ownedStacks = card.turnCardId ? (me.ownedTurnCards?.[card.turnCardId] ?? 0) : 0;
              const ownedPassiveRank = card.passiveSkillId
                ? (me.ownedPassives?.[card.passiveSkillId] ?? 0)
                : 0;
              const ownedComp = card.companionId
                ? me.ownedCompanions?.find((c) => c.id === card.companionId)
                : null;
              const isAffinityCard = card.turnCardId
                ? hasClassAffinity(me.classId, card.turnCardId)
                : false;
              const cardPath: BuildPathId | null =
                turnDef?.path ??
                passiveDef?.tree ??
                prepChoiceDef?.path ??
                ultChoiceDef?.path ??
                card.offeredRelic?.affinityPath ??
                card.pathId ??
                null;
              const hasFoilSheen = Boolean(
                card.isRare ||
                  card.kind === 'choose_ultimate' ||
                  card.kind === 'slot_unlock' ||
                  turnDef?.highTier ||
                  ownedStacks > 0
              );

              // Crisp corner collectible-card medallion (cooldown, rank, mana, rarity, or fight tier)
              let medallionMain = '';
              let medallionSub = '';
              let medallionTone = 'border-white/25 bg-[#090D16]/90 text-slate-100';
              if (turnDef) {
                medallionMain = `CD ${turnDef.cooldownTurns}`;
                medallionSub = ownedStacks > 0 ? `×${ownedStacks + 1}` : turnDef.highTier ? 'T2' : 'ACTIVE';
                medallionTone =
                  ownedStacks > 0 || turnDef.highTier
                    ? 'border-amber-300/80 bg-[#22140B]/94 text-amber-200'
                    : 'border-rose-400/70 bg-[#240B14]/94 text-rose-100';
              } else if (card.kind === 'passive_skill') {
                medallionMain = ownedPassiveRank > 0 ? `R${ownedPassiveRank + 1}` : 'R1';
                medallionSub = 'PASSIVE';
                medallionTone = 'border-purple-300/75 bg-[#1B0E2E]/94 text-purple-100';
              } else if (card.kind === 'choose_prep') {
                medallionMain = 'PREP';
                medallionSub = 'START';
                medallionTone = 'border-sky-300/75 bg-[#0A1D32]/94 text-sky-100';
              } else if (card.kind === 'choose_ultimate') {
                medallionMain = '100';
                medallionSub = 'MANA';
                medallionTone = 'border-amber-300/90 bg-[#2A1B07]/95 text-amber-200';
              } else if (card.kind === 'path_unlock') {
                medallionMain = `+${card.pathCardGain ?? (card.pathIsOwned ? 4 : 2)}`;
                medallionSub = 'PATH';
                medallionTone = 'border-amber-300/70 bg-[#1B160C]/92 text-amber-200';
              } else if (card.kind === 'slot_unlock') {
                medallionMain = '+1';
                medallionSub = 'SLOT';
                medallionTone = 'border-amber-300/80 bg-[#1B1528]/92 text-amber-200';
              } else if (card.kind === 'battle') {
                medallionMain = `LV ${card.monsterStats?.level ?? room.stage}`;
                medallionSub = (card.fightTier ?? 'normal').toUpperCase();
                medallionTone =
                  card.fightTier === 'easy'
                    ? 'border-emerald-300/70 bg-[#0A221A]/94 text-emerald-200'
                    : card.fightTier === 'challenge'
                      ? 'border-rose-400/85 bg-[#2B0C15]/95 text-rose-200'
                      : 'border-amber-300/70 bg-[#241A0A]/94 text-amber-200';
              } else if (card.offeredRelic) {
                if (card.offeredRelic.isScrap) {
                  medallionMain = 'TRASH';
                  medallionSub = 'SCRAP';
                  medallionTone = 'border-stone-500/75 bg-[#1B1816]/95 text-stone-300';
                } else {
                  medallionMain = card.offeredRelic.rarity.slice(0, 4).toUpperCase();
                  medallionSub = 'RELIC';
                  medallionTone = 'border-orange-300/80 bg-[#281408]/94 text-orange-200';
                }
              } else if (card.kind === 'recruit') {
                const targetRank = card.companionRankGrant ?? (ownedComp ? Math.min(3, ownedComp.rank + 1) : 1);
                medallionMain = `R${targetRank}`;
                medallionSub = targetRank >= 2 ? 'ELITE' : 'ALLY';
                medallionTone = 'border-emerald-300/80 bg-[#08241C]/94 text-emerald-200';
              } else if (card.kind === 'shop_trip') {
                medallionMain = '3';
                medallionSub = 'PLACES';
                medallionTone =
                  card.shopTripCategory === 'scrapping'
                    ? 'border-orange-300/80 bg-[#2A150B]/94 text-orange-200'
                    : card.shopTripCategory === 'gambling'
                      ? 'border-fuchsia-300/80 bg-[#290F32]/94 text-fuchsia-200'
                      : 'border-amber-300/80 bg-[#281B08]/94 text-amber-200';
              }

              const slotSubtitle =
                card.kind === 'turn_card' && turnDef
                  ? `Row 1 · Active Slot · ${turnDef.kindLabel}`
                  : card.kind === 'passive_skill'
                    ? `Row 2 · Passive Slot · ${
                        ownedPassiveRank > 0 ? `Upgrade R${ownedPassiveRank} → R${ownedPassiveRank + 1}` : 'Rank 1'
                      }`
                    : card.kind === 'choose_prep'
                      ? 'Row 1 · Preparation Slot'
                      : card.kind === 'choose_ultimate'
                        ? 'Row 1 · Ultimate Slot (100 Mana)'
                        : card.kind === 'battle'
                          ? `Lv ${card.monsterStats?.level ?? room.stage} · ${card.fightTier?.toUpperCase() ?? 'NORMAL'} ENCOUNTER`
                          : card.kind === 'relic_vault'
                            ? 'Row 3 · Relic Slot'
                            : card.kind === 'recruit'
                              ? 'Row 3 · Companion Slot'
                              : card.kind === 'slot_unlock'
                                ? 'Permanent Board Expansion'
                                : card.kind === 'path_unlock'
                                  ? 'Build Path Mastery'
                                  : card.kind === 'shop_trip'
                                    ? 'Shop Stage · Segment 1 of 2'
                                    : card.kind === 'merchant_shop' ||
                                        card.kind === 'blacksmith_forge' ||
                                        card.kind === 'scrap_station' ||
                                        card.kind === 'gamble_shrine'
                                      ? 'Shop Stage · Segment 2 of 2'
                                      : 'Round Choice';

              const isBattleCard = card.kind === 'battle';
              return (
                <div
                  key={card.id}
                  className={`card-flip-scene ${
                    isBattleCard
                      ? isPhone
                        ? 'min-h-[154px]'
                        : 'min-h-[214px] sm:min-h-[228px]'
                      : isPhone
                        ? 'min-h-[214px]'
                        : 'min-h-[296px] sm:min-h-[320px]'
                  }`}
                >
                  <div
                    className={`card-flip-inner h-full ${
                      !isRevealed ? 'is-flipped-back' : ''
                    } ${isChosen ? 'is-chosen' : ''} ${isDismissed ? 'is-dismissed' : ''}`}
                  >
                    {/* FRONT FACE: Illustrated Dark-Fantasy Collectible Choice Card */}
                    <button
                      type="button"
                      disabled={!pveDone || Boolean(pickingCardId) || isBattleLocked}
                      onMouseEnter={() => {
                        setHoveredChoiceIdx(cardIdx);
                        if (isRevealed && !pickingCardId && !isBattleLocked && lastHoveredCardIdRef.current !== card.id) {
                          lastHoveredCardIdRef.current = card.id;
                          soundFx.cardHover();
                        }
                      }}
                      onMouseLeave={() => setHoveredChoiceIdx((cur) => (cur === cardIdx ? null : cur))}
                      onClick={() => handleSelectChoiceCard(card, cardIdx)}
                      className={`card-face group relative w-full h-full text-left flex flex-col justify-between rounded-xl border-2 overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all duration-150 sm:hover:-translate-y-1.5 sm:hover:shadow-[0_18px_38px_rgba(245,158,11,0.18)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        accent.border
                      } ${hasFoilSheen ? 'card-foil-sweep' : ''} ${
                        isChosen ? 'animate-card-pick-flash border-amber-300 ring-2 ring-amber-300/80' : ''
                      }`}
                    >
                      {/* Tactile On-Card Claim Ritual VFX (Holographic Flare + Shockwave + Radial Sparks) */}
                      {isChosen && (
                        <>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-y-8 left-0 w-24 z-30 bg-gradient-to-r from-transparent via-amber-100/75 to-transparent blur-sm animate-card-claim-sheen"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-2 z-30 rounded-xl border-2 animate-card-claim-ring"
                            style={{ borderColor: getCardAccentHex(card) }}
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
                          >
                            {[
                              { x: '-58px', y: '-62px' },
                              { x: '58px', y: '-62px' },
                              { x: '-72px', y: '-6px' },
                              { x: '72px', y: '-6px' },
                              { x: '-46px', y: '54px' },
                              { x: '46px', y: '54px' },
                              { x: '0px', y: '-74px' },
                              { x: '0px', y: '68px' },
                            ].map((pt, sIdx) => (
                              <span
                                key={sIdx}
                                className="absolute w-2 h-2 rotate-45 rounded-[1px] animate-card-spark-fly shadow-[0_0_8px_rgba(254,240,138,0.95)]"
                                style={
                                  {
                                    backgroundColor: sIdx % 2 === 0 ? '#fef08a' : getCardAccentHex(card),
                                    '--spark-x': pt.x,
                                    '--spark-y': pt.y,
                                  } as CSSProperties
                                }
                              />
                            ))}
                          </div>
                        </>
                      )}

                      {/* Metallic Corner Filigree & Inner Frame */}
                      <CardCornerFiligree
                        className={accent.filigree ?? cardArt.filigreeClass}
                        size={isPhone || isBattleCard ? 'mini' : 'big'}
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-1 sm:inset-1.5 rounded-[9px] border border-white/10 z-20"
                      />

                      {/* Framed Painted Art Window + Top Role Bar + Top Path Crest + Bespoke Emblem */}
                      <CardArtBanner
                        art={cardArt}
                        size={isBattleCard ? (isPhone ? 'mini' : 'compact') : isPhone ? 'compact' : 'big'}
                        topBarClass={accent.topBar}
                        className="border-b border-white/15 shrink-0"
                        topLeft={
                          <div className="flex flex-col items-start gap-0.5 sm:gap-1">
                            {cardPath && <PathTopBadge path={cardPath} size={isPhone ? 'mini' : 'big'} />}
                            {!isPhone && !isBattleCard && (
                              <span
                                className={`inline-block text-[9px] font-bold uppercase tracking-[0.14em] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${accent.labelText}`}
                              >
                                {card.categoryLabel}
                              </span>
                            )}
                          </div>
                        }
                        topRight={
                          medallionMain ? (
                            <div
                              className={`${
                                isPhone ? 'px-1 py-0.5' : 'px-2 py-1'
                              } rounded-md border text-center leading-none shadow-md ${medallionTone}`}
                            >
                              <span
                                className={`block font-mono font-extrabold tabular-nums ${
                                  isPhone ? 'text-[9px]' : 'text-[11px]'
                                }`}
                              >
                                {medallionMain}
                              </span>
                              {medallionSub && (
                                <span
                                  className={`block font-mono font-semibold tracking-wider opacity-85 mt-0.5 ${
                                    isPhone ? 'text-[7px]' : 'text-[8px]'
                                  }`}
                                >
                                  {medallionSub}
                                </span>
                              )}
                            </div>
                          ) : null
                        }
                      />

                      {/* Card Body: Engraved Nameplate + Concise Description + Stat Plaque */}
                      <div
                        className={`relative z-10 flex-1 flex flex-col ${
                          isBattleCard
                            ? isPhone
                              ? 'gap-1 p-1.5'
                              : 'gap-1.5 p-2'
                            : isPhone
                              ? 'gap-1 p-1.5'
                              : 'gap-1.5 p-2.5 sm:p-3'
                        }`}
                      >
                        <div className={isPhone ? 'space-y-0.5' : 'space-y-1'}>
                          <div
                            className={`${
                              isBattleCard ? '' : 'border-b border-white/10'
                            } ${isPhone ? 'pb-0.5' : isBattleCard ? 'pb-0' : 'pb-1.5'}`}
                          >
                            <h3
                              className={`font-display font-bold text-slate-50 group-hover:text-amber-300 transition-colors ${
                                isPhone
                                  ? 'text-[10px] leading-tight line-clamp-2'
                                  : isBattleCard
                                    ? 'text-xs sm:text-sm leading-tight truncate'
                                    : 'text-[15px] sm:text-base leading-snug'
                              }`}
                            >
                              {card.title}
                            </h3>
                            {!isPhone && !isBattleCard && (
                              <span className="block font-mono text-slate-400 mt-0.5 truncate text-[10px]">
                                {slotSubtitle}
                              </span>
                            )}
                          </div>

                          {!isBattleCard &&
                            (card.kind === 'path_unlock' ? (
                              <div className={isPhone ? 'space-y-0.5' : 'space-y-1'}>
                                <p
                                  className={`text-amber-200/95 ${
                                    isPhone
                                      ? 'text-[9px] leading-snug line-clamp-3'
                                      : 'text-xs leading-snug line-clamp-3'
                                  }`}
                                >
                                  {card.description}
                                </p>
                              </div>
                            ) : (
                              <p
                                className={`text-slate-200/95 ${
                                  isPhone
                                    ? 'text-[9px] leading-snug line-clamp-3'
                                    : 'text-xs leading-snug line-clamp-3'
                                }`}
                              >
                                {card.description}
                              </p>
                            ))}
                        </div>

                        {/* Structured Key Stats & Effect Summary Plaque */}
                        <div
                          className={`mt-auto rounded-lg bg-[#080C14]/95 border border-white/12 font-mono tabular-nums shadow-inner ${
                            isBattleCard
                              ? isPhone
                                ? 'px-1 py-1 text-[8px] space-y-1'
                                : 'px-2 py-1.5 text-[10px] space-y-1'
                              : isPhone
                                ? 'px-1.5 py-1 text-[8px] space-y-0.5'
                                : 'px-2.5 py-2 text-[11px] space-y-1'
                          }`}
                        >
                          {!isBattleCard && (
                            <div className="text-emerald-300 font-bold leading-snug">
                              {card.rewardSummary}
                            </div>
                          )}

                          {card.kind === 'path_unlock' && card.pathSkillId && SKILL_CATALOG[card.pathSkillId] && (
                            <div className="text-[11px] text-slate-300 pt-1 border-t border-white/8 leading-snug">
                              Core Passive: {SKILL_CATALOG[card.pathSkillId].name} ({SKILL_CATALOG[card.pathSkillId].statSummary})
                            </div>
                          )}

                          {passiveDef && card.kind === 'passive_skill' && (
                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] pt-1 border-t border-white/8">
                              <span className="text-sky-300 font-semibold">
                                Stats: {passiveDef.statSummary}
                              </span>
                              <span className="text-slate-400">
                                {ownedPassiveRank > 0
                                  ? `Upgrade R${ownedPassiveRank} → R${ownedPassiveRank + 1}`
                                  : `Max R${passiveDef.maxRank}`}
                              </span>
                            </div>
                          )}

                          {prepChoiceDef && card.kind === 'choose_prep' && (
                            <div className="flex items-center justify-between gap-1.5 text-[11px] pt-1 border-t border-white/8">
                              <span className="text-sky-300 font-semibold">{prepChoiceDef.shortTag}</span>
                              <span className="text-slate-400">Battle Start</span>
                            </div>
                          )}

                          {ultChoiceDef && card.kind === 'choose_ultimate' && (
                            <div className="flex items-center justify-between gap-1.5 text-[11px] pt-1 border-t border-white/8">
                              <span className="text-amber-300 font-semibold">{ultChoiceDef.shortTag}</span>
                              <span className="text-slate-400">100 Mana</span>
                            </div>
                          )}

                          {turnDef && (
                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] pt-1 border-t border-white/8">
                              <span
                                className={
                                  turnDef.highTier
                                    ? 'text-amber-300 font-semibold'
                                    : ownedStacks > 0 && card.kind === 'turn_card'
                                      ? 'text-emerald-300 font-semibold'
                                      : 'text-slate-300'
                                }
                              >
                                {ownedStacks > 0 && card.kind === 'turn_card'
                                  ? `Owned ×${ownedStacks} → Stacks to ×${Math.min(MAX_TURN_CARD_STACKS, ownedStacks + 1)}`
                                  : turnDef.highTier
                                    ? `Signature Tier II · CD ${turnDef.cooldownTurns}`
                                    : `Cooldown: ${turnDef.cooldownTurns} Turn${turnDef.cooldownTurns > 1 ? 's' : ''}`}
                              </span>
                              {isAffinityCard && (
                                <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold shrink-0">
                                  <Sparkles className="w-3 h-3" />
                                  Class Bonus
                                </span>
                              )}
                            </div>
                          )}

                          {card.monsterStats && (
                            <div className="space-y-1">
                              <div
                                className={`grid gap-1 text-center ${
                                  isPhone ? 'grid-cols-2 text-[8px]' : 'grid-cols-4 text-[10px]'
                                }`}
                              >
                                <div className="bg-white/5 rounded py-0.5">
                                  <span className="block text-[7px] sm:text-[8px] text-slate-400">HP</span>
                                  <span className="font-bold text-rose-300">{card.monsterStats.maxHp}</span>
                                </div>
                                <div className="bg-white/5 rounded py-0.5">
                                  <span className="block text-[7px] sm:text-[8px] text-slate-400">ATK</span>
                                  <span className="font-bold text-amber-300">{card.monsterStats.atk}</span>
                                </div>
                                <div className="bg-white/5 rounded py-0.5">
                                  <span className="block text-[7px] sm:text-[8px] text-slate-400">ARM</span>
                                  <span className="font-bold text-sky-300">{card.monsterStats.def}</span>
                                </div>
                                <div className="bg-white/5 rounded py-0.5">
                                  <span className="block text-[7px] sm:text-[8px] text-slate-400">SPD</span>
                                  <span className="font-bold text-emerald-300">{card.monsterStats.spd}/t</span>
                                </div>
                              </div>
                              <div
                                className={`text-center font-bold uppercase tracking-wider pt-0.5 border-t border-white/8 ${
                                  isPhone ? 'text-[8px]' : 'text-[10px]'
                                }`}
                              >
                                <span className="text-slate-400 font-normal">Reward </span>
                                <span
                                  className={
                                    RARITY_TEXT[card.monsterStats.rewardRarity ?? 'common']
                                  }
                                >
                                  {(card.monsterStats.rewardRarity ?? 'common').toUpperCase()}
                                </span>
                              </div>
                            </div>
                          )}

                          {card.offeredRelic && (
                            <div className="space-y-1 pt-1 border-t border-white/8 text-[11px]">
                              <div className="flex items-center justify-between gap-1.5">
                                <span
                                  className={`font-mono font-semibold ${
                                    TREE_STYLE[card.offeredRelic.affinityPath]?.text ?? 'text-amber-300'
                                  }`}
                                >
                                  {card.offeredRelic.triggerTag}
                                </span>
                                <span className="text-slate-400 shrink-0">
                                  Scrap +{card.offeredRelic.scrapMaterials}M
                                </span>
                              </div>
                              <div className="text-slate-300 font-sans text-[11px] leading-snug">
                                {card.offeredRelic.triggerText}
                              </div>
                            </div>
                          )}

                          {card.companionId && (
                            <div className="text-[11px] text-cyan-300 pt-1 border-t border-white/8">
                              {COMPANION_CATALOG[card.companionId].role} · Acts every{' '}
                              {COMPANION_CATALOG[card.companionId].cooldownTurns} turns
                            </div>
                          )}

                          {card.kind === 'shop_trip' && (
                            <div className="text-[11px] text-slate-300 pt-1 border-t border-white/8">
                              {card.shopTripCategory === 'shopping'
                                ? `Gold: ${me.gold}g · Materials: ${me.forgeMaterials}M`
                                : card.shopTripCategory === 'scrapping'
                                  ? `Relics: ${allRelics.length} · Materials: ${me.forgeMaterials}M`
                                  : `Gold: ${me.gold}g · Relics: ${allRelics.length} · HP: ${me.royaleHp}`}
                            </div>
                          )}
                          {card.kind === 'merchant_shop' && (
                            <div className="text-[11px] text-amber-300 pt-1 border-t border-white/8">
                              Your Gold: {me.gold}g
                            </div>
                          )}
                          {card.kind === 'blacksmith_forge' && (
                            <div className="text-[11px] text-orange-300 pt-1 border-t border-white/8">
                              Inventory: {allRelics.length} Relics · {me.forgeMaterials}M Forge Materials
                            </div>
                          )}
                          {card.kind === 'scrap_station' && (
                            <div className="text-[11px] text-emerald-300 pt-1 border-t border-white/8">
                              {card.shopDestinationId === 'alchemist_crucible'
                                ? `Gold: ${me.gold}g · Materials: ${me.forgeMaterials}M`
                                : `Relics: ${allRelics.length} · Materials: ${me.forgeMaterials}M · Gold: ${me.gold}g`}
                            </div>
                          )}
                          {card.kind === 'gamble_shrine' && (
                            <div className="text-[11px] text-fuchsia-300 pt-1 border-t border-white/8">
                              {card.shopDestinationId === 'relic_roulette'
                                ? `Relics Available: ${allRelics.length}`
                                : card.shopDestinationId === 'cursed_dice_pit'
                                  ? `Materials: ${me.forgeMaterials}M · Crown HP: ${me.royaleHp}`
                                  : `Your Gold: ${me.gold}g`}
                            </div>
                          )}
                        </div>

                        {/* Card Footer Action CTA */}
                        <div className="pt-0.5">
                          <span
                            className={`block w-full text-center rounded-lg font-bold transition-colors whitespace-nowrap truncate ${
                              isPhone ? 'py-1.5 px-1.5 text-[10px]' : 'py-2 px-2.5 text-xs'
                            } ${
                              isBattleLocked
                                ? 'bg-slate-800 text-amber-300'
                                : hasFoilSheen
                                  ? 'bg-amber-500 text-slate-950 group-hover:bg-amber-400 shadow-md shadow-amber-500/20'
                                  : 'bg-amber-500/18 text-amber-200 group-hover:bg-amber-500 group-hover:text-slate-950'
                            }`}
                          >
                            {isBattleLocked
                              ? `Fill ${MAX_TURN_SLOTS} Slots`
                              : isChosen
                                ? 'Selected!'
                                : accent.ctaLabel}
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* BACK FACE: Ornate Dark-Fantasy Embossed Crown Card Back */}
                    <div
                      aria-hidden="true"
                      className="card-face-back relative rounded-xl border-2 border-amber-500/55 bg-gradient-to-br from-[#1C1628] via-[#0F1420] to-[#1A131A] p-3 flex flex-col items-center justify-center shadow-xl shadow-black/60 overflow-hidden"
                    >
                      <CardCornerFiligree className="text-amber-300/75" size="big" />
                      <div className="w-full h-full rounded-lg border border-amber-400/30 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.16),transparent_68%)]">
                        <div className="relative w-12 h-12 rounded-full border-2 border-amber-400/55 bg-[#0C101A] flex items-center justify-center shadow-[0_0_24px_rgba(245,158,11,0.25)]">
                          <span className="absolute -inset-2 rounded-full border border-amber-400/20" />
                          <Crown className="w-5 h-5 text-amber-300" />
                        </div>
                        <span className="font-display text-[10px] uppercase tracking-[0.26em] text-amber-200/85">
                          Crownfall
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
