import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  Flame,
  Gem,
  GripHorizontal,
  Layers,
  Lock,
  PawPrint,
  Shield,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { RARITY_BORDER, RARITY_TEXT, TREE_STYLE } from '../client/assets';
import { useLayoutMode } from '../client/layoutMode';
import { soundFx } from '../client/sound';
import {
  ALL_TURN_CARD_IDS,
  canPlaceCardAtSlot,
  COMPANION_CATALOG,
  formatBonusLine,
  getDefaultPrepSkill,
  getDefaultUltimateId,
  getUltimateDisplayName,
  hasClassAffinity,
  MAX_GEAR_COMPANION_SLOTS,
  MAX_PASSIVE_SLOTS,
  MAX_TURN_CARD_STACKS,
  MAX_TURN_SLOTS,
  PREP_SKILL_CATALOG,
  SKILL_CATALOG,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
  validateTurnSequence,
} from '../shared/gameData';
import {
  BuildPathId,
  CompanionId,
  HeroClassId,
  PlayerCompanion,
  PrepSkillId,
  RelicItem,
  SkillId,
  TurnCardId,
  TurnSlotEntry,
  UltimateChoiceId,
} from '../shared/gameTypes';
import {
  CARD_ROLE_STYLE,
  CardArtBanner,
  CardCornerFiligree,
  CardRoleKey,
  CardVisualSpec,
  getCompanionArt,
  getPassiveSkillArt,
  getPrepSkillArt,
  getRelicArt,
  getTurnCardArt,
  getUltimateArt,
  PathTopBadge,
} from './CardArtwork';

export type PrepDesignMode = 'war_table' | 'fanned_hand' | 'split_desk' | 'compact_rail';

interface TurnSequenceBarProps {
  slots: (TurnSlotEntry | null)[];
  classId: HeroClassId | 'monster';
  spd?: number;
  prepSkillId?: PrepSkillId | null;
  ultimateId?: UltimateChoiceId | null;
  ownedPrepSkills?: PrepSkillId[];
  ownedUltimates?: UltimateChoiceId[];
  ownedTurnCards?: Partial<Record<TurnCardId, number>>;
  // Row 2: 5 Passive Slots (starts with 2 open)
  showFullBoard?: boolean;
  isPreparePhase?: boolean;
  ownedPassives?: Partial<Record<SkillId, number>>;
  equippedPassives?: (SkillId | null)[];
  unlockedPassiveSlots?: number;
  // Row 3: 5 Relic / Companion Slots (starts with 1 Relic + 1 Companion open)
  equippedRelics?: RelicItem[];
  relicBag?: RelicItem[];
  unlockedRelicSlots?: number;
  companions?: PlayerCompanion[];
  ownedCompanions?: PlayerCompanion[];
  unlockedCompanionSlots?: number;
  editable?: boolean;
  activeSlotIndex?: number | null;
  compact?: boolean;
  title?: string;
  prepLayout?: PrepDesignMode;
  activePrepView?: 'board' | 'deck';
  onChangePrepView?: (view: 'board' | 'deck') => void;
  leftColumnHeader?: React.ReactNode;
  onBoardReaction?: (role: CardRoleKey, label: string) => void;
  onSwapSlots?: (fromIndex: number, toIndex: number) => void;
  onRemoveSlot?: (slotIndex: number) => void;
  onAssignSlot?: (slotIndex: number, cardId: TurnCardId) => void;
  onAutofillWait?: () => void;
  onSetPrepStance?: (prepSkillId: PrepSkillId) => void;
  onSetUltimateChoice?: (ultimateId: UltimateChoiceId) => void;
  onAssignPassive?: (slotIndex: number, skillId: SkillId) => void;
  onRemovePassive?: (slotIndex: number) => void;
  onEquipRelic?: (relicId: string, replaceRelicId?: string) => void;
  onUnequipRelic?: (relicId: string) => void;
  onAssignCompanion?: (slotIndex: number, companionId: CompanionId) => void;
  onRemoveCompanion?: (slotIndex: number) => void;
}

type DeckTab = 'all' | 'active' | 'prep_ult' | 'passive' | 'gear';

type DragPayload =
  | { kind: 'active'; cardId: TurnCardId; stacks: number; fromSlot?: number }
  | { kind: 'prep'; prepSkillId: PrepSkillId; fromBoard?: boolean }
  | { kind: 'ultimate'; ultimateId: UltimateChoiceId; fromBoard?: boolean }
  | { kind: 'passive'; skillId: SkillId; rank: number; fromSlot?: number }
  | { kind: 'relic'; relic: RelicItem; fromSlot?: number }
  | { kind: 'companion'; companion: PlayerCompanion; fromSlot?: number };

type DropTarget =
  | { kind: 'active'; slotIndex: number }
  | { kind: 'prep' }
  | { kind: 'ultimate' }
  | { kind: 'passive'; slotIndex: number }
  | { kind: 'relic'; slotIndex: number }
  | { kind: 'companion'; slotIndex: number }
  | { kind: 'deck_unequip' };

type DragSourceKind = 'board' | 'overlay' | 'deck';

interface ActiveDragState {
  payload: DragPayload;
  source: DragSourceKind;
  x: number;
  y: number;
  tiltDeg: number;
  pointerType: string;
  hoverTarget: DropTarget | null;
}

interface SlotFxState {
  key: number;
  label: string;
  isStackUpgrade?: boolean;
}

function getPayloadStackCount(p: DragPayload): number {
  if (p.kind === 'active') return p.stacks;
  if (p.kind === 'passive') return p.rank;
  if (p.kind === 'companion') return p.companion.rank;
  return 1;
}

function isFromBoard(p: DragPayload): boolean {
  if (p.kind === 'active' || p.kind === 'passive' || p.kind === 'relic' || p.kind === 'companion') {
    return typeof p.fromSlot === 'number';
  }
  return Boolean(p.fromBoard);
}

function dropTargetId(t: DropTarget | null): string {
  if (!t) return '';
  if (t.kind === 'prep' || t.kind === 'ultimate' || t.kind === 'deck_unequip') return t.kind;
  return `${t.kind}:${t.slotIndex}`;
}

function parseDropElement(el: Element): DropTarget | null {
  const kind = el.getAttribute('data-drop-kind');
  if (!kind) return null;
  if (kind === 'prep' || kind === 'ultimate' || kind === 'deck_unequip') {
    return { kind };
  }
  const idxRaw = el.getAttribute('data-drop-index');
  const slotIndex = idxRaw !== null ? Number(idxRaw) : NaN;
  if (!Number.isInteger(slotIndex)) return null;
  if (kind === 'active' || kind === 'passive' || kind === 'relic' || kind === 'companion') {
    return { kind, slotIndex };
  }
  return null;
}

/**
 * Physical dark-fantasy playing card shell with visible layered stack backs,
 * matching mini illustrated art window, metallic corner filigree,
 * and tactile slam / stack-cascade / golden burst animations.
 */
function TabletopCardShell({
  stackCount = 1,
  borderClass,
  bgClass,
  topBarClass,
  filigreeClass,
  backCardBorderClass = 'border-amber-400/35',
  art = null,
  artTopLeft,
  artTopRight,
  foil = false,
  isSlamming = false,
  popLabel,
  isStackUpgrade = false,
  isDraggingSource = false,
  isSelected = false,
  compact = false,
  className = '',
  children,
}: {
  stackCount?: number;
  borderClass: string;
  bgClass: string;
  topBarClass?: string;
  filigreeClass?: string;
  backCardBorderClass?: string;
  art?: CardVisualSpec | null;
  artTopLeft?: React.ReactNode;
  artTopRight?: React.ReactNode;
  foil?: boolean;
  isSlamming?: boolean;
  popLabel?: string;
  isStackUpgrade?: boolean;
  isDraggingSource?: boolean;
  isSelected?: boolean;
  compact?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const layers = Math.max(1, Math.min(4, stackCount));
  const backIndices = Array.from({ length: layers - 1 }, (_, i) => layers - 1 - i);
  const showFoil = foil || layers >= 3;

  return (
    <div
      className={`relative select-none ${isDraggingSource ? 'opacity-35 scale-[0.96]' : ''} ${className}`}
    >
      {/* Physical tucked card layers behind stacked cards (x2, x3, x4 / R2, R3) */}
      {backIndices.map((layerDepth) => {
        const restX = layerDepth * 2.5;
        const restY = layerDepth * 3;
        const restRot = layerDepth % 2 === 1 ? 1.8 : -2.1;
        const fanX = (layerDepth % 2 === 1 ? 1 : -1) * (layerDepth * 7);
        const fanY = -10 - layerDepth * 5;
        const fanRot = (layerDepth % 2 === 1 ? 1 : -1) * (layerDepth * 6.5);
        return (
          <div
            key={`layer-${layerDepth}`}
            aria-hidden="true"
            style={
              {
                '--stack-rest-x': `${restX}px`,
                '--stack-rest-y': `${restY}px`,
                '--stack-rest-rot': `${restRot}deg`,
                '--stack-fan-x': `${fanX}px`,
                '--stack-fan-y': `${fanY}px`,
                '--stack-fan-rot': `${fanRot}deg`,
                transform: `translate(${restX}px, ${restY}px) rotate(${restRot}deg)`,
                animationDelay: isSlamming ? `${(layerDepth - 1) * 38}ms` : undefined,
              } as React.CSSProperties
            }
            className={`pointer-events-none absolute inset-0 rounded-[10px] border bg-[#0B0F18] shadow-[0_3px_8px_rgba(0,0,0,0.65)] ${backCardBorderClass} ${
              isSlamming ? 'animate-stack-cascade' : ''
            }`}
          />
        );
      })}

      {/* Golden shockwave ring on slam / stack upgrade */}
      {isSlamming && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-0.5 rounded-xl z-20 animate-stack-burst-ring ${
            isStackUpgrade ? 'border-2 border-amber-300' : 'border border-amber-400/75'
          }`}
        />
      )}

      {/* Floating pop badge ("×3 STACK!", "SWAPPED!", "PLACED!") */}
      {popLabel && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 -top-2 z-30 px-2 py-0.5 rounded-md text-[9px] font-mono font-extrabold tracking-wide whitespace-nowrap shadow-lg animate-stack-pop-badge ${
            isStackUpgrade
              ? 'bg-amber-400 text-slate-950'
              : 'bg-slate-900/95 border border-amber-400/75 text-amber-200'
          }`}
        >
          {popLabel}
        </div>
      )}

      {/* Front physical playing card */}
      <div
        className={`relative z-10 h-full rounded-[10px] border overflow-hidden shadow-[0_6px_16px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.14)] flex flex-col justify-between transition-all ${
          art
            ? compact
              ? 'min-h-[64px]'
              : 'min-h-[112px]'
            : compact
              ? 'p-1.5 min-h-[64px]'
              : 'p-2 min-h-[112px]'
        } ${borderClass} ${bgClass} ${showFoil && !compact ? 'card-foil-sweep' : ''} ${
          isSelected
            ? 'ring-2 ring-amber-300 -translate-y-1 shadow-[0_12px_22px_rgba(245,158,11,0.35)]'
            : ''
        } ${isSlamming ? 'animate-card-slam' : ''}`}
      >
        {art && !compact && (
          <CardCornerFiligree className={filigreeClass ?? art.filigreeClass} size="mini" />
        )}

        {art ? (
          <>
            <CardArtBanner
              art={art}
              size={compact ? 'compact' : 'mini'}
              topBarClass={topBarClass}
              topLeft={artTopLeft}
              topRight={artTopRight}
              className="border-b border-white/15 shrink-0"
            />
            <div
              className={`relative z-10 flex-1 flex flex-col justify-between ${
                compact ? 'px-1.5 py-1' : 'px-2 py-1.5'
              }`}
            >
              {children}

              {/* Stack depth pips along bottom edge for stacked cards */}
              {layers >= 2 && !compact && (
                <div className="flex items-center justify-center gap-1 pt-1 mt-0.5 border-t border-white/8">
                  {Array.from({ length: layers }).map((_, pipIdx) => (
                    <span
                      key={pipIdx}
                      className={`h-1 rounded-full transition-all ${
                        layers >= 4
                          ? 'w-3 bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.85)]'
                          : layers === 3
                            ? 'w-2.5 bg-emerald-300'
                            : 'w-2 bg-sky-300'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {children}
            {layers >= 2 && !compact && (
              <div className="flex items-center justify-center gap-1 pt-1 mt-0.5 border-t border-white/8">
                {Array.from({ length: layers }).map((_, pipIdx) => (
                  <span
                    key={pipIdx}
                    className={`h-1 rounded-full transition-all ${
                      layers >= 4
                        ? 'w-3 bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.85)]'
                        : layers === 3
                          ? 'w-2.5 bg-emerald-300'
                          : 'w-2 bg-sky-300'
                    }`}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function TurnSequenceBar({
  slots,
  classId,
  spd,
  prepSkillId,
  ultimateId,
  ownedPrepSkills,
  ownedUltimates,
  ownedTurnCards,
  showFullBoard = false,
  isPreparePhase = false,
  ownedPassives = {},
  equippedPassives = [],
  unlockedPassiveSlots = 2,
  equippedRelics = [],
  relicBag = [],
  unlockedRelicSlots = 1,
  companions = [],
  ownedCompanions = [],
  unlockedCompanionSlots = 1,
  editable = false,
  activeSlotIndex = null,
  compact = false,
  title = 'Preparation Board',
  prepLayout = 'war_table',
  activePrepView = 'board',
  onChangePrepView,
  leftColumnHeader,
  onBoardReaction,
  onSwapSlots,
  onRemoveSlot,
  onAssignSlot,
  onAutofillWait,
  onSetPrepStance,
  onSetUltimateChoice,
  onAssignPassive,
  onRemovePassive,
  onEquipRelic,
  onUnequipRelic,
  onAssignCompanion,
  onRemoveCompanion,
}: TurnSequenceBarProps) {
  const { isPhone } = useLayoutMode();
  const [deckTab, setDeckTab] = useState<DeckTab>('all');
  const [selectedCard, setSelectedCard] = useState<DragPayload | null>(null);
  const [inspectedCard, setInspectedCard] = useState<DragPayload | null>(null);
  const [holdingPayload, setHoldingPayload] = useState<DragPayload | null>(null);
  const [dragState, setDragState] = useState<ActiveDragState | null>(null);
  const [slotFx, setSlotFx] = useState<Record<string, SlotFxState>>({});
  const [overlayMinimized, setOverlayMinimized] = useState<boolean>(false);
  const [overlayShowAll, setOverlayShowAll] = useState<boolean>(false);

  // Dismiss inspected card or tap-selected card on Escape
  useEffect(() => {
    if (!selectedCard && !inspectedCard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedCard(null);
        setInspectedCard(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedCard, inspectedCard]);

  useEffect(() => {
    if (!isPreparePhase) {
      setSelectedCard(null);
      setInspectedCard(null);
      setHoldingPayload(null);
    }
  }, [isPreparePhase]);

  const normalized: (TurnSlotEntry | null)[] = useMemo(
    () => Array.from({ length: MAX_TURN_SLOTS }, (_, i) => slots[i] ?? null),
    [slots]
  );
  const filledCount = normalized.filter(Boolean).length;
  const seqValidation = validateTurnSequence(normalized);

  const effectivePrepId: PrepSkillId | null =
    classId === 'monster' ? null : (prepSkillId ?? null);
  const effectiveUltId: UltimateChoiceId | null =
    classId === 'monster' ? null : (ultimateId ?? null);
  const prepDef = effectivePrepId ? PREP_SKILL_CATALOG[effectivePrepId] : null;
  const ultDef = effectiveUltId ? ULTIMATE_CHOICE_CATALOG[effectiveUltId] : null;
  const ultDisplayName = ultDef ? ultDef.name : getUltimateDisplayName(classId, effectiveUltId);

  const availablePreps: PrepSkillId[] =
    ownedPrepSkills && ownedPrepSkills.length > 0
      ? ownedPrepSkills
      : effectivePrepId
        ? [effectivePrepId]
        : [];
  const availableUlts: UltimateChoiceId[] =
    ownedUltimates && ownedUltimates.length > 0
      ? ownedUltimates
      : effectiveUltId
        ? [effectiveUltId]
        : [];

  // Owned Active Turn Cards
  const ownedCardEntries: Array<{ cardId: TurnCardId; stacks: number }> = useMemo(() => {
    if (!editable && !showFullBoard) return [];
    const map = new Map<TurnCardId, number>();
    if (ownedTurnCards) {
      for (const id of ALL_TURN_CARD_IDS) {
        const st = ownedTurnCards[id] ?? 0;
        if (st > 0) map.set(id, st);
      }
    }
    for (const s of normalized) {
      if (s && !TURN_CARD_CATALOG[s.cardId]?.isFree) {
        map.set(s.cardId, Math.max(map.get(s.cardId) ?? 0, s.stacks));
      }
    }
    const list: Array<{ cardId: TurnCardId; stacks: number }> = [];
    for (const [cardId, stacks] of map.entries()) {
      list.push({ cardId, stacks });
    }
    list.sort((a, b) => {
      const aAff = hasClassAffinity(classId, a.cardId) ? 1 : 0;
      const bAff = hasClassAffinity(classId, b.cardId) ? 1 : 0;
      if (bAff !== aAff) return bAff - aAff;
      if (b.stacks !== a.stacks) return b.stacks - a.stacks;
      return TURN_CARD_CATALOG[a.cardId].cooldownTurns - TURN_CARD_CATALOG[b.cardId].cooldownTurns;
    });
    return list;
  }, [classId, editable, normalized, ownedTurnCards, showFullBoard]);

  // Owned Passives sorted by rank desc
  const ownedPassiveList: Array<{ skillId: SkillId; rank: number }> = useMemo(
    () =>
      (Object.entries(ownedPassives) as Array<[SkillId, number | undefined]>)
        .filter(([id, rank]) => Boolean(rank && rank > 0 && SKILL_CATALOG[id]))
        .map(([skillId, rank]) => ({ skillId, rank: rank ?? 1 }))
        .sort((a, b) => b.rank - a.rank),
    [ownedPassives]
  );

  // Build Row 3 slots array of length 5: Relic slots, Companion slots, then Locked slots
  const row3Slots = useMemo(() => {
    const arr: Array<
      | { kind: 'relic'; relicIdx: number; item: RelicItem | null }
      | { kind: 'companion'; compIdx: number; item: PlayerCompanion | null }
      | { kind: 'locked'; idx: number }
    > = [];
    for (let i = 0; i < unlockedRelicSlots && arr.length < MAX_GEAR_COMPANION_SLOTS; i++) {
      arr.push({ kind: 'relic', relicIdx: i, item: equippedRelics[i] ?? null });
    }
    for (let i = 0; i < unlockedCompanionSlots && arr.length < MAX_GEAR_COMPANION_SLOTS; i++) {
      arr.push({ kind: 'companion', compIdx: i, item: companions[i] ?? null });
    }
    while (arr.length < MAX_GEAR_COMPANION_SLOTS) {
      arr.push({ kind: 'locked', idx: arr.length });
    }
    return arr;
  }, [companions, equippedRelics, unlockedCompanionSlots, unlockedRelicSlots]);

  const totalDeckCards =
    1 + // Wait & Focus
    ownedCardEntries.length +
    availablePreps.length +
    availableUlts.length +
    ownedPassiveList.length +
    relicBag.length +
    ownedCompanions.length;

  // Compute all cards currently in deck/hand, marking which ones are NOT yet placed on the board
  interface OverlayCardItem {
    key: string;
    payload: DragPayload;
    role: CardRoleKey;
    roleTag: string;
    name: string;
    subTag: string;
    badgeRight: string;
    path?: BuildPathId;
    art: CardVisualSpec | null;
    stackCount: number;
    equippedLabel: string | null;
    isScrap?: boolean;
    foil?: boolean;
  }

  const allOverlayCards: OverlayCardItem[] = useMemo(() => {
    if (!editable || compact) return [];
    const items: OverlayCardItem[] = [];

    if (classId !== 'monster') {
      for (const pid of availablePreps) {
        const pDef = PREP_SKILL_CATALOG[pid];
        if (!pDef) continue;
        items.push({
          key: `ov-prep-${pid}`,
          payload: { kind: 'prep', prepSkillId: pid },
          role: 'prep',
          roleTag: 'PREP',
          name: pDef.name,
          subTag: pDef.shortTag,
          badgeRight: 'START',
          path: pDef.path,
          art: getPrepSkillArt(pid),
          stackCount: 1,
          equippedLabel: effectivePrepId === pid ? 'In PREP' : null,
        });
      }
    }

    for (const { cardId, stacks } of ownedCardEntries) {
      const def = TURN_CARD_CATALOG[cardId];
      if (!def) continue;
      const onBoard = normalized
        .map((s, i) => (s?.cardId === cardId ? `A${i + 1}` : null))
        .filter(Boolean);
      items.push({
        key: `ov-act-${cardId}`,
        payload: { kind: 'active', cardId, stacks },
        role: 'active',
        roleTag: 'ACT',
        name: def.name,
        subTag: def.shortTag(stacks),
        badgeRight: `CD${def.cooldownTurns} · ×${stacks}`,
        path: def.path,
        art: getTurnCardArt(cardId),
        stackCount: stacks,
        equippedLabel: onBoard.length > 0 ? `In ${onBoard.join(',')}` : null,
        foil: Boolean(def.highTier || stacks >= 3),
      });
    }

    if (classId !== 'monster') {
      for (const uid of availableUlts) {
        const uDef = ULTIMATE_CHOICE_CATALOG[uid];
        if (!uDef) continue;
        items.push({
          key: `ov-ult-${uid}`,
          payload: { kind: 'ultimate', ultimateId: uid },
          role: 'ultimate',
          roleTag: 'ULT',
          name: uDef.name,
          subTag: uDef.shortTag,
          badgeRight: '100',
          path: uDef.path,
          art: getUltimateArt(uid),
          stackCount: 1,
          equippedLabel: effectiveUltId === uid ? 'In ULT' : null,
          foil: true,
        });
      }
    }

    for (const { skillId, rank } of ownedPassiveList) {
      const def = SKILL_CATALOG[skillId];
      if (!def) continue;
      const eqIdx = equippedPassives
        .slice(0, unlockedPassiveSlots)
        .findIndex((id) => id === skillId);
      items.push({
        key: `ov-pas-${skillId}`,
        payload: { kind: 'passive', skillId, rank },
        role: 'passive',
        roleTag: 'PAS',
        name: def.name,
        subTag: def.statSummary,
        badgeRight: `R${rank}`,
        path: def.tree,
        art: getPassiveSkillArt(skillId),
        stackCount: rank,
        equippedLabel: eqIdx >= 0 ? `In P${eqIdx + 1}` : null,
      });
    }

    for (const item of relicBag) {
      items.push({
        key: `ov-rel-${item.id}`,
        payload: { kind: 'relic', relic: item },
        role: 'relic',
        roleTag: item.isScrap ? 'SCRAP' : 'REL',
        name: item.name,
        subTag: formatBonusLine(item.bonus),
        badgeRight: item.isScrap ? 'JUNK' : item.rarity.slice(0, 3).toUpperCase(),
        path: item.affinityPath,
        art: getRelicArt(item),
        stackCount: 1,
        equippedLabel: null,
        isScrap: item.isScrap,
        foil: !item.isScrap && (item.rarity === 'epic' || item.rarity === 'legendary'),
      });
    }

    for (const comp of ownedCompanions) {
      const cDef = COMPANION_CATALOG[comp.id];
      if (!cDef) continue;
      const eqIdx = companions.findIndex((c) => c.id === comp.id);
      items.push({
        key: `ov-comp-${comp.id}`,
        payload: { kind: 'companion', companion: comp },
        role: 'companion',
        roleTag: 'PET',
        name: cDef.name,
        subTag: `Every ${cDef.cooldownTurns}t`,
        badgeRight: `R${comp.rank}`,
        art: getCompanionArt(comp.id),
        stackCount: comp.rank,
        equippedLabel: eqIdx >= 0 ? `In C${eqIdx + 1}` : null,
      });
    }

    // Free starter cards (shown in Unplaced if Active slots still need filling)
    for (const freeId of ['basic_attack', 'wait_focus'] as const) {
      const freeDef = TURN_CARD_CATALOG[freeId];
      items.push({
        key: `ov-free-${freeId}`,
        payload: { kind: 'active', cardId: freeId, stacks: 1 },
        role: 'free',
        roleTag: 'FREE',
        name: freeDef.name,
        subTag: freeDef.shortTag(1),
        badgeRight: 'CD1',
        art: getTurnCardArt(freeId),
        stackCount: 1,
        equippedLabel: filledCount >= MAX_TURN_SLOTS ? 'Starter' : null,
      });
    }

    return items;
  }, [
    availablePreps,
    availableUlts,
    classId,
    compact,
    companions,
    editable,
    effectivePrepId,
    effectiveUltId,
    equippedPassives,
    filledCount,
    normalized,
    ownedCardEntries,
    ownedCompanions,
    ownedPassiveList,
    relicBag,
    unlockedPassiveSlots,
  ]);

  const unplacedOverlayCards = useMemo(
    () => allOverlayCards.filter((c) => c.equippedLabel === null),
    [allOverlayCards]
  );

  // Automatically un-minimize overlay whenever new unplaced cards arrive (e.g., right after drafting!)
  const prevUnplacedCountRef = useRef(unplacedOverlayCards.length);
  useEffect(() => {
    if (unplacedOverlayCards.length > prevUnplacedCountRef.current) {
      setOverlayMinimized(false);
    }
    prevUnplacedCountRef.current = unplacedOverlayCards.length;
  }, [unplacedOverlayCards.length]);

  const fxCounterRef = useRef(0);
  const triggerSlotFx = useCallback(
    (slotKey: string, label: string, isStackUpgrade = false) => {
      fxCounterRef.current += 1;
      const myKey = fxCounterRef.current;
      setSlotFx((prev) => ({
        ...prev,
        [slotKey]: { key: myKey, label, isStackUpgrade },
      }));
      window.setTimeout(() => {
        setSlotFx((prev) => {
          if (prev[slotKey]?.key !== myKey) return prev;
          const next = { ...prev };
          delete next[slotKey];
          return next;
        });
      }, 900);
    },
    []
  );

  // Automatically trigger stacking animation + sound whenever a slotted Active/Passive/Companion gains stacks/ranks from drafting!
  const prevBoardStacksRef = useRef<Map<string, number>>(new Map());
  useEffect(() => {
    const nextMap = new Map<string, number>();
    normalized.forEach((entry, idx) => {
      if (entry && !TURN_CARD_CATALOG[entry.cardId]?.isFree) {
        const key = `active:${idx}:${entry.cardId}`;
        nextMap.set(key, entry.stacks);
        const prevVal = prevBoardStacksRef.current.get(key);
        if (prevVal !== undefined && entry.stacks > prevVal) {
          triggerSlotFx(`active:${idx}`, `×${entry.stacks} STACK!`, true);
          soundFx.cardStackUpgrade(entry.stacks);
        }
      }
    });
    equippedPassives.slice(0, unlockedPassiveSlots).forEach((sid, idx) => {
      if (sid) {
        const rank = ownedPassives[sid] ?? 1;
        const key = `passive:${idx}:${sid}`;
        nextMap.set(key, rank);
        const prevVal = prevBoardStacksRef.current.get(key);
        if (prevVal !== undefined && rank > prevVal) {
          triggerSlotFx(`passive:${idx}`, `R${rank} STACK!`, true);
          soundFx.cardStackUpgrade(rank);
        }
      }
    });
    companions.slice(0, unlockedCompanionSlots).forEach((comp, idx) => {
      const key = `companion:${idx}:${comp.id}`;
      nextMap.set(key, comp.rank);
      const prevVal = prevBoardStacksRef.current.get(key);
      if (prevVal !== undefined && comp.rank > prevVal) {
        triggerSlotFx(`companion:${idx}`, `R${comp.rank} STACK!`, true);
        soundFx.cardStackUpgrade(comp.rank);
      }
    });
    prevBoardStacksRef.current = nextMap;
  }, [
    companions,
    equippedPassives,
    normalized,
    ownedPassives,
    triggerSlotFx,
    unlockedCompanionSlots,
    unlockedPassiveSlots,
  ]);

  // Evaluate whether a DragPayload can drop onto a DropTarget
  const evaluateDrop = useCallback(
    (payload: DragPayload, target: DropTarget): { ok: boolean; actionLabel: string; reason?: string } => {
      if (target.kind === 'deck_unequip') {
        if (isFromBoard(payload) && payload.kind !== 'prep' && payload.kind !== 'ultimate') {
          return { ok: true, actionLabel: 'Return to Deck' };
        }
        return { ok: false, actionLabel: '' };
      }

      if (payload.kind === 'active' && target.kind === 'active') {
        if (typeof payload.fromSlot === 'number') {
          if (payload.fromSlot === target.slotIndex) {
            return { ok: false, actionLabel: '' };
          }
          // Validate swap
          const swapped = [...normalized];
          const tmp = swapped[payload.fromSlot];
          swapped[payload.fromSlot] = swapped[target.slotIndex];
          swapped[target.slotIndex] = tmp;
          const nonNullValid = swapped.every((entry, idx) => {
            if (!entry) return true;
            const check = canPlaceCardAtSlot(swapped, idx, entry.cardId);
            return check.ok;
          });
          if (!nonNullValid) {
            return { ok: false, actionLabel: 'CD Blocked', reason: 'Cooldown conflict in that slot' };
          }
          return {
            ok: true,
            actionLabel: normalized[target.slotIndex] ? 'Swap Cards' : 'Move Here',
          };
        }
        const check = canPlaceCardAtSlot(normalized, target.slotIndex, payload.cardId);
        if (!check.ok) {
          return { ok: false, actionLabel: 'CD Blocked', reason: check.reason };
        }
        const existing = normalized[target.slotIndex];
        return {
          ok: true,
          actionLabel:
            existing?.cardId === payload.cardId
              ? 'Already Here'
              : payload.stacks >= 2
                ? `Slam ×${payload.stacks}`
                : existing
                  ? 'Replace'
                  : 'Place Here',
        };
      }

      if (payload.kind === 'prep' && target.kind === 'prep') {
        return { ok: true, actionLabel: 'Set Prep' };
      }
      if (payload.kind === 'ultimate' && target.kind === 'ultimate') {
        return { ok: true, actionLabel: 'Set Ultimate' };
      }
      if (payload.kind === 'passive' && target.kind === 'passive') {
        if (target.slotIndex >= unlockedPassiveSlots) return { ok: false, actionLabel: 'Locked' };
        if (payload.fromSlot === target.slotIndex) return { ok: false, actionLabel: '' };
        return {
          ok: true,
          actionLabel:
            typeof payload.fromSlot === 'number'
              ? 'Swap'
              : equippedPassives[target.slotIndex]
                ? 'Replace'
                : 'Equip',
        };
      }
      if (payload.kind === 'relic' && target.kind === 'relic') {
        if (target.slotIndex >= unlockedRelicSlots) return { ok: false, actionLabel: 'Locked' };
        if (payload.fromSlot === target.slotIndex) return { ok: false, actionLabel: '' };
        return {
          ok: true,
          actionLabel: equippedRelics[target.slotIndex] ? 'Swap Relic' : 'Equip Relic',
        };
      }
      if (payload.kind === 'companion' && target.kind === 'companion') {
        if (target.slotIndex >= unlockedCompanionSlots) return { ok: false, actionLabel: 'Locked' };
        if (payload.fromSlot === target.slotIndex) return { ok: false, actionLabel: '' };
        return {
          ok: true,
          actionLabel:
            typeof payload.fromSlot === 'number'
              ? 'Swap'
              : companions[target.slotIndex]
                ? 'Replace'
                : 'Equip Pet',
        };
      }
      return { ok: false, actionLabel: '' };
    },
    [
      companions,
      equippedPassives,
      equippedRelics,
      normalized,
      unlockedCompanionSlots,
      unlockedPassiveSlots,
      unlockedRelicSlots,
    ]
  );

  // Execute drop / tap-placement with satisfying stack slam & SFX!
  const commitDrop = useCallback(
    (payload: DragPayload, target: DropTarget) => {
      const check = evaluateDrop(payload, target);
      if (!check.ok) return false;

      const stacks = getPayloadStackCount(payload);

      if (target.kind === 'deck_unequip') {
        if (payload.kind === 'active' && typeof payload.fromSlot === 'number' && onRemoveSlot) {
          onRemoveSlot(payload.fromSlot);
          soundFx.cardPickup(1);
          return true;
        }
        if (payload.kind === 'passive' && typeof payload.fromSlot === 'number' && onRemovePassive) {
          onRemovePassive(payload.fromSlot);
          soundFx.cardPickup(1);
          return true;
        }
        if (payload.kind === 'relic' && typeof payload.fromSlot === 'number' && onUnequipRelic) {
          onUnequipRelic(payload.relic.id);
          soundFx.cardPickup(1);
          return true;
        }
        if (
          payload.kind === 'companion' &&
          typeof payload.fromSlot === 'number' &&
          onRemoveCompanion
        ) {
          onRemoveCompanion(payload.fromSlot);
          soundFx.cardPickup(1);
          return true;
        }
        return false;
      }

      if (payload.kind === 'active' && target.kind === 'active') {
        const cardDef = TURN_CARD_CATALOG[payload.cardId];
        if (typeof payload.fromSlot === 'number' && onSwapSlots) {
          onSwapSlots(payload.fromSlot, target.slotIndex);
          soundFx.cardPlace(stacks);
          const badge = stacks >= 2 ? `×${stacks} STACK!` : 'SWAPPED!';
          triggerSlotFx(`active:${target.slotIndex}`, badge, stacks >= 2);
          onBoardReaction?.(cardDef?.isFree ? 'free' : 'active', `${cardDef?.name ?? 'SKILL'} → A${target.slotIndex + 1}`);
          if (normalized[target.slotIndex]) {
            const otherStacks = normalized[target.slotIndex]?.stacks ?? 1;
            triggerSlotFx(
              `active:${payload.fromSlot}`,
              otherStacks >= 2 ? `×${otherStacks} STACK!` : 'SWAPPED!',
              otherStacks >= 2
            );
          }
          return true;
        }
        if (onAssignSlot) {
          onAssignSlot(target.slotIndex, payload.cardId);
          soundFx.cardPlace(stacks);
          triggerSlotFx(
            `active:${target.slotIndex}`,
            stacks >= 2 ? `×${stacks} STACK!` : 'PLACED!',
            stacks >= 2
          );
          onBoardReaction?.(
            cardDef?.isFree ? 'free' : 'active',
            stacks >= 2 ? `${cardDef?.name} ×${stacks}!` : `${cardDef?.name ?? 'ACTIVE'} ARMED!`
          );
          return true;
        }
      }

      if (payload.kind === 'prep' && target.kind === 'prep' && onSetPrepStance) {
        onSetPrepStance(payload.prepSkillId);
        soundFx.cardPlace(1);
        triggerSlotFx('prep', 'STANCE SET!');
        onBoardReaction?.('prep', `${PREP_SKILL_CATALOG[payload.prepSkillId]?.name ?? 'STANCE'} READY!`);
        return true;
      }

      if (payload.kind === 'ultimate' && target.kind === 'ultimate' && onSetUltimateChoice) {
        onSetUltimateChoice(payload.ultimateId);
        soundFx.cardPlace(2);
        triggerSlotFx('ultimate', 'ULTIMATE SET!', true);
        onBoardReaction?.('ultimate', `${ULTIMATE_CHOICE_CATALOG[payload.ultimateId]?.name ?? 'ULTIMATE'} CHARGED!`);
        return true;
      }

      if (payload.kind === 'passive' && target.kind === 'passive' && onAssignPassive) {
        onAssignPassive(target.slotIndex, payload.skillId);
        soundFx.cardPlace(stacks);
        triggerSlotFx(
          `passive:${target.slotIndex}`,
          stacks >= 2 ? `R${stacks} STACK!` : 'EQUIPPED!',
          stacks >= 2
        );
        onBoardReaction?.('passive', `${SKILL_CATALOG[payload.skillId]?.name ?? 'PASSIVE'} ACTIVE!`);
        if (typeof payload.fromSlot === 'number' && equippedPassives[target.slotIndex]) {
          triggerSlotFx(`passive:${payload.fromSlot}`, 'SWAPPED!');
        }
        return true;
      }

      if (payload.kind === 'relic' && target.kind === 'relic' && onEquipRelic) {
        const current = equippedRelics[target.slotIndex];
        onEquipRelic(payload.relic.id, current?.id);
        soundFx.cardPlace(2);
        triggerSlotFx(`relic:${target.slotIndex}`, payload.relic.isScrap ? 'SCRAP SET' : 'RELIC SET!', !payload.relic.isScrap);
        onBoardReaction?.('relic', `${payload.relic.name} EQUIPPED!`);
        return true;
      }

      if (payload.kind === 'companion' && target.kind === 'companion' && onAssignCompanion) {
        onAssignCompanion(target.slotIndex, payload.companion.id);
        soundFx.cardPlace(stacks);
        triggerSlotFx(
          `companion:${target.slotIndex}`,
          stacks >= 2 ? `R${stacks} PACK!` : 'READY!',
          stacks >= 2
        );
        onBoardReaction?.('companion', `${COMPANION_CATALOG[payload.companion.id]?.name ?? 'ALLY'} JOINED!`);
        return true;
      }

      return false;
    },
    [
      equippedPassives,
      equippedRelics,
      evaluateDrop,
      normalized,
      onAssignCompanion,
      onAssignPassive,
      onAssignSlot,
      onBoardReaction,
      onEquipRelic,
      onRemoveCompanion,
      onRemovePassive,
      onRemoveSlot,
      onSetPrepStance,
      onSetUltimateChoice,
      onSwapSlots,
      onUnequipRelic,
      triggerSlotFx,
    ]
  );

  // One-click Smart Quick-Equip: snaps a deck card directly into the best open matching board slot!
  const quickEquipPayload = useCallback(
    (payload: DragPayload): boolean => {
      if (!editable) return false;
      if (payload.kind === 'prep') {
        return commitDrop(payload, { kind: 'prep' });
      }
      if (payload.kind === 'ultimate') {
        return commitDrop(payload, { kind: 'ultimate' });
      }
      if (payload.kind === 'active') {
        // Prefer an empty slot, then a Free slot (basic_attack / wait_focus), then any valid slot
        const candidateOrder = [
          ...normalized.map((s, i) => ({ s, i })).filter(({ s }) => !s).map(({ i }) => i),
          ...normalized
            .map((s, i) => ({ s, i }))
            .filter(({ s }) => Boolean(s && TURN_CARD_CATALOG[s.cardId]?.isFree))
            .map(({ i }) => i),
          ...normalized.map((_, i) => i),
        ];
        for (const slotIndex of candidateOrder) {
          if (normalized[slotIndex]?.cardId === payload.cardId) continue;
          const target: DropTarget = { kind: 'active', slotIndex };
          if (evaluateDrop(payload, target).ok) {
            setSelectedCard(null);
            return commitDrop(payload, target);
          }
        }
        return false;
      }
      if (payload.kind === 'passive') {
        const emptyIdx = Array.from({ length: unlockedPassiveSlots }, (_, i) => i).find(
          (i) => !equippedPassives[i]
        );
        const slotIndex = emptyIdx ?? 0;
        if (slotIndex < unlockedPassiveSlots) {
          setSelectedCard(null);
          return commitDrop(payload, { kind: 'passive', slotIndex });
        }
        return false;
      }
      if (payload.kind === 'relic') {
        const emptyIdx = Array.from({ length: unlockedRelicSlots }, (_, i) => i).find(
          (i) => !equippedRelics[i]
        );
        const slotIndex = emptyIdx ?? 0;
        if (slotIndex < unlockedRelicSlots) {
          setSelectedCard(null);
          return commitDrop(payload, { kind: 'relic', slotIndex });
        }
        return false;
      }
      if (payload.kind === 'companion') {
        const emptyIdx = Array.from({ length: unlockedCompanionSlots }, (_, i) => i).find(
          (i) => !companions[i]
        );
        const slotIndex = emptyIdx ?? 0;
        if (slotIndex < unlockedCompanionSlots) {
          setSelectedCard(null);
          return commitDrop(payload, { kind: 'companion', slotIndex });
        }
        return false;
      }
      return false;
    },
    [
      commitDrop,
      companions,
      editable,
      equippedPassives,
      equippedRelics,
      evaluateDrop,
      normalized,
      unlockedCompanionSlots,
      unlockedPassiveSlots,
      unlockedRelicSlots,
    ]
  );

  // ==================== UNIFIED POINTER / TOUCH-HOLD DRAG ENGINE ====================
  const pendingDragRef = useRef<{
    payload: DragPayload;
    source: DragSourceKind;
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    lastX: number;
    started: boolean;
    holdTimer: number | null;
    onQuickTap?: () => void;
  } | null>(null);

  const commitDropRef = useRef(commitDrop);
  commitDropRef.current = commitDrop;

  const findDropTargetAtPoint = (clientX: number, clientY: number): DropTarget | null => {
    if (typeof document === 'undefined' || !document.elementsFromPoint) return null;
    const els = document.elementsFromPoint(clientX, clientY);
    for (const el of els) {
      const targetEl = el.closest('[data-drop-kind]');
      if (targetEl) {
        const parsed = parseDropElement(targetEl);
        if (parsed) return parsed;
      }
    }
    return null;
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const p = pendingDragRef.current;
      if (!p || e.pointerId !== p.pointerId) return;

      const dist = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
      if (!p.started) {
        // Touch users: if they swipe rapidly before the hold activates, still allow drag after 9px
        const threshold = p.pointerType === 'touch' ? 9 : 6;
        if (dist >= threshold) {
          if (p.holdTimer !== null) {
            window.clearTimeout(p.holdTimer);
            p.holdTimer = null;
          }
          p.started = true;
          setSelectedCard(null);
          setInspectedCard(null);
          soundFx.cardPickup(getPayloadStackCount(p.payload));
          if (p.pointerType === 'touch' && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate(12);
            } catch {
              // ignore unsupported vibrate
            }
          }
        } else {
          return;
        }
      }

      if (e.cancelable) e.preventDefault();
      const dx = e.clientX - p.lastX;
      p.lastX = e.clientX;
      const tiltDeg = Math.max(-14, Math.min(14, dx * 0.65));
      const hoverTarget = findDropTargetAtPoint(e.clientX, e.clientY);

      setDragState({
        payload: p.payload,
        source: p.source,
        x: e.clientX,
        y: e.clientY,
        tiltDeg,
        pointerType: p.pointerType,
        hoverTarget,
      });
    };

    const handlePointerUpOrCancel = (e: PointerEvent) => {
      const p = pendingDragRef.current;
      if (!p || e.pointerId !== p.pointerId) return;
      if (p.holdTimer !== null) {
        window.clearTimeout(p.holdTimer);
        p.holdTimer = null;
      }
      pendingDragRef.current = null;
      setHoldingPayload(null);

      if (p.started) {
        const dropTarget =
          e.type === 'pointerup' ? findDropTargetAtPoint(e.clientX, e.clientY) : null;
        setDragState(null);
        if (dropTarget) {
          commitDropRef.current(p.payload, dropTarget);
        }
      } else if (e.type === 'pointerup' && p.onQuickTap) {
        p.onQuickTap();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUpOrCancel);
    window.addEventListener('pointercancel', handlePointerUpOrCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUpOrCancel);
      window.removeEventListener('pointercancel', handlePointerUpOrCancel);
    };
  }, []);

  const beginCardPointerDown = (
    e: React.PointerEvent,
    payload: DragPayload,
    onQuickTap?: () => void,
    source: DragSourceKind = 'board'
  ) => {
    if (!editable) return;
    // Ignore clicks on inner remove buttons
    if ((e.target as HTMLElement).closest('button[data-no-drag="true"]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (pendingDragRef.current?.holdTimer) {
      window.clearTimeout(pendingDragRef.current.holdTimer);
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    const pointerType = e.pointerType;

    // Hold-to-equip (170ms on both mouse & touch): lifts the card and spotlights matching slots.
    // Shows the top Floating Target Slots Popup ONLY when picking from Your Skill Deck (not Unplaced Overlay).
    const holdTimer = window.setTimeout(() => {
      const cur = pendingDragRef.current;
      if (!cur || cur.pointerId !== pointerId || cur.started) return;
      cur.started = true;
      cur.holdTimer = null;
      setSelectedCard(null);
      setInspectedCard(null);
      soundFx.cardPickup(getPayloadStackCount(payload));
      if (pointerType === 'touch' && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(14);
        } catch {
          // ignore
        }
      }
      setDragState({
        payload,
        source,
        x: startX,
        y: startY,
        tiltDeg: 0,
        pointerType,
        hoverTarget: findDropTargetAtPoint(startX, startY),
      });
    }, 170);

    pendingDragRef.current = {
      payload,
      source,
      pointerId,
      pointerType,
      startX,
      startY,
      lastX: startX,
      started: false,
      holdTimer,
      onQuickTap,
    };
  };

  // Active card being held (dragged, pressed-and-held, or tap-selected)
  const activeHeldPayload: DragPayload | null = dragState?.payload ?? holdingPayload ?? selectedCard;
  const heldKind = activeHeldPayload?.kind ?? null;
  const hoverTargetId = dragState ? dropTargetId(dragState.hoverTarget) : '';

  const isSamePayload = (a: DragPayload | null, b: DragPayload): boolean => {
    if (!a || a.kind !== b.kind) return false;
    if (a.kind === 'active' && b.kind === 'active') {
      return a.cardId === b.cardId && a.fromSlot === b.fromSlot;
    }
    if (a.kind === 'prep' && b.kind === 'prep') {
      return a.prepSkillId === b.prepSkillId && a.fromBoard === b.fromBoard;
    }
    if (a.kind === 'ultimate' && b.kind === 'ultimate') {
      return a.ultimateId === b.ultimateId && a.fromBoard === b.fromBoard;
    }
    if (a.kind === 'passive' && b.kind === 'passive') {
      return a.skillId === b.skillId && a.fromSlot === b.fromSlot;
    }
    if (a.kind === 'relic' && b.kind === 'relic') {
      return a.relic.id === b.relic.id && a.fromSlot === b.fromSlot;
    }
    if (a.kind === 'companion' && b.kind === 'companion') {
      return a.companion.id === b.companion.id && a.fromSlot === b.fromSlot;
    }
    return false;
  };

  const handleInspectCard = (payload: DragPayload) => {
    setSelectedCard(null);
    setInspectedCard(payload);
    soundFx.cardHover();
  };

  const handleBoardSlotTap = (target: DropTarget, openTab: DeckTab) => {
    if (!editable) return;
    if (selectedCard) {
      const ok = commitDrop(selectedCard, target);
      if (ok) {
        setSelectedCard(null);
        return;
      }
      setSelectedCard(null);
    }
    setDeckTab(openTab);
    if (onChangePrepView) {
      onChangePrepView('deck');
    } else {
      setOverlayMinimized(false);
    }
  };

  const handleDeckCardTap = (payload: DragPayload) => {
    handleInspectCard(payload);
  };

  // Helper to render the Floating Drag Ghost card
  const renderDragGhost = () => {
    if (!dragState || typeof document === 'undefined') return null;
    const { payload, x, y, tiltDeg, pointerType } = dragState;
    const stacks = getPayloadStackCount(payload);
    const layers = Math.max(1, Math.min(4, stacks));
    const backIndices = Array.from({ length: layers - 1 }, (_, i) => layers - 1 - i);
    const yOffset = pointerType === 'touch' ? -44 : -14;

    let titleText = '';
    let subTag = '';
    let topLeft = '';
    let topRight = '';
    let roleStyle = CARD_ROLE_STYLE.active;
    let ghostPath: BuildPathId | null = null;
    let ghostArt: CardVisualSpec | null = null;

    if (payload.kind === 'active') {
      const def = TURN_CARD_CATALOG[payload.cardId];
      const isWait = Boolean(def?.isFree);
      roleStyle = isWait ? CARD_ROLE_STYLE.free : CARD_ROLE_STYLE.active;
      titleText = def?.name ?? payload.cardId;
      subTag = def?.shortTag(payload.stacks) ?? '';
      topLeft = isWait ? 'FREE' : 'ACT';
      topRight = isWait ? 'CD1' : `×${payload.stacks}`;
      ghostPath = isWait ? null : (def?.path ?? null);
      ghostArt = getTurnCardArt(payload.cardId);
    } else if (payload.kind === 'prep') {
      const pDef = PREP_SKILL_CATALOG[payload.prepSkillId];
      roleStyle = CARD_ROLE_STYLE.prep;
      titleText = pDef?.name ?? 'Preparation';
      subTag = pDef?.shortTag ?? '';
      topLeft = 'PREP';
      topRight = 'START';
      ghostPath = pDef?.path ?? null;
      ghostArt = getPrepSkillArt(payload.prepSkillId);
    } else if (payload.kind === 'ultimate') {
      const uDef = ULTIMATE_CHOICE_CATALOG[payload.ultimateId];
      roleStyle = CARD_ROLE_STYLE.ultimate;
      titleText = uDef?.name ?? 'Ultimate';
      subTag = uDef?.shortTag ?? '';
      topLeft = 'ULT';
      topRight = '100';
      ghostPath = uDef?.path ?? null;
      ghostArt = getUltimateArt(payload.ultimateId);
    } else if (payload.kind === 'passive') {
      const def = SKILL_CATALOG[payload.skillId];
      roleStyle = CARD_ROLE_STYLE.passive;
      titleText = def?.name ?? payload.skillId;
      subTag = def?.statSummary ?? '';
      topLeft = 'PAS';
      topRight = `R${payload.rank}`;
      ghostPath = def?.tree ?? null;
      ghostArt = getPassiveSkillArt(payload.skillId);
    } else if (payload.kind === 'relic') {
      roleStyle = CARD_ROLE_STYLE.relic;
      titleText = payload.relic.name;
      subTag = payload.relic.triggerTag;
      topLeft = 'REL';
      topRight = payload.relic.rarity.slice(0, 3).toUpperCase();
      ghostPath = payload.relic.affinityPath ?? null;
      ghostArt = getRelicArt(payload.relic);
    } else if (payload.kind === 'companion') {
      const cDef = COMPANION_CATALOG[payload.companion.id];
      roleStyle = CARD_ROLE_STYLE.companion;
      titleText = cDef?.name ?? payload.companion.id;
      subTag = `Every ${cDef?.cooldownTurns ?? 2}t`;
      topLeft = 'PET';
      topRight = `R${payload.companion.rank}`;
      ghostPath = null;
      ghostArt = getCompanionArt(payload.companion.id);
    }

    const hoverCheck = dragState.hoverTarget ? evaluateDrop(payload, dragState.hoverTarget) : null;

    return createPortal(
      <div
        style={{
          left: x,
          top: y + yOffset,
          transform: `translate(-50%, -50%) rotate(${tiltDeg}deg) scale(1.06)`,
        }}
        className="pointer-events-none fixed z-[9999] w-[132px] will-change-transform"
      >
        {/* Trailing fanned stack cards while moving a stacked card! */}
        {backIndices.map((depth) => {
          const trailX = -tiltDeg * (0.45 * depth) + (depth % 2 === 1 ? 4 : -4) * depth;
          const trailY = depth * 5;
          const trailRot = (depth % 2 === 1 ? 1 : -1) * (depth * 4.5) - tiltDeg * 0.28 * depth;
          return (
            <div
              key={`ghost-layer-${depth}`}
              style={{
                transform: `translate(${trailX}px, ${trailY}px) rotate(${trailRot}deg)`,
              }}
              className={`absolute inset-0 rounded-[10px] border bg-[#0A0E17] shadow-[0_14px_24px_rgba(0,0,0,0.75)] ${roleStyle.backBorder} opacity-90`}
            />
          );
        })}

        {/* Main lifted floating illustrated card */}
        <div
          className={`relative z-10 rounded-[10px] border-2 overflow-hidden min-h-[112px] flex flex-col justify-between shadow-[0_22px_40px_rgba(0,0,0,0.85),0_0_26px_rgba(251,191,36,0.3)] ${roleStyle.border} ${roleStyle.bg}`}
        >
          {ghostArt && <CardCornerFiligree className={roleStyle.filigree} size="mini" />}
          {ghostArt && (
            <CardArtBanner
              art={ghostArt}
              size="mini"
              topBarClass={roleStyle.topBar}
              className="border-b border-white/15 shrink-0"
              topLeft={
                ghostPath ? (
                  <PathTopBadge path={ghostPath} size="mini" slotLabel={topLeft} />
                ) : (
                  <span className={`text-[8px] font-mono uppercase font-bold drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] ${roleStyle.labelText}`}>
                    {topLeft}
                  </span>
                )
              }
              topRight={
                <span className="text-[8px] font-mono font-extrabold text-amber-200 bg-[#080B12]/85 px-1 py-0.5 rounded border border-white/15">
                  {topRight}
                </span>
              }
            />
          )}
          <div className="p-2 flex-1 flex flex-col justify-between gap-1">
            <div>
              <div className="font-display text-xs font-bold text-white leading-tight line-clamp-2">
                {titleText}
              </div>
              {subTag && (
                <div className="text-[9px] font-mono text-slate-300 truncate mt-0.5">{subTag}</div>
              )}
            </div>
            {hoverCheck && hoverCheck.actionLabel && (
              <div
                className={`text-[9px] font-mono font-bold text-center py-0.5 rounded ${
                  hoverCheck.ok
                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                    : 'bg-rose-500/25 text-rose-200 border border-rose-400/50'
                }`}
              >
                {hoverCheck.actionLabel}
              </div>
            )}
          </div>
        </div>
      </div>,
      document.body
    );
  };

  // ==================== FLOATING TARGET SLOTS OVERLAY (ZERO-SCROLL DROP DOCK) ====================
  // Appears cleanly at the top-center of the viewport whenever holding, dragging, or tapping a card
  // so you can drop or click straight into its exact target slot(s) without ever scrolling!
  const renderFloatingTargetOverlay = () => {
    // Only show the floating target popup when dragging from Your Skill Deck (below the board).
    // Cards picked from the Unplaced Overlay or directly on the Board use the in-board slot glow only!
    if (
      !editable ||
      compact ||
      !dragState ||
      dragState.source !== 'deck' ||
      !activeHeldPayload ||
      !heldGuidance ||
      typeof document === 'undefined'
    ) {
      return null;
    }

    const handleOverlaySlotClick = (target: DropTarget) => {
      const ok = commitDrop(activeHeldPayload, target);
      if (ok) {
        setSelectedCard(null);
        setHoldingPayload(null);
      }
    };

    const renderOverlaySlotTile = (opts: {
      key: string;
      target: DropTarget;
      slotCode: string;
      currentTitle: string;
      currentSub: string;
      tone: 'sky' | 'rose' | 'amber' | 'purple' | 'orange' | 'emerald' | 'unequip';
    }) => {
      const dropVis = getDropZoneVisual(opts.target);
      const isHovered = Boolean(dropVis?.isHovered);
      const isOk = Boolean(dropVis?.ok);
      const isBlocked = Boolean(dropVis && !dropVis.ok);

      const toneStyles = {
        sky: isHovered
          ? 'border-sky-200 bg-sky-500/30 shadow-[0_0_22px_rgba(56,189,248,0.65)] scale-[1.03]'
          : 'border-sky-400/70 bg-sky-950/55 hover:border-sky-200 hover:bg-sky-500/20',
        rose: isHovered
          ? 'border-rose-200 bg-rose-500/30 shadow-[0_0_22px_rgba(251,113,133,0.65)] scale-[1.03]'
          : 'border-rose-400/70 bg-rose-950/55 hover:border-rose-200 hover:bg-rose-500/20',
        amber: isHovered
          ? 'border-amber-200 bg-amber-500/30 shadow-[0_0_22px_rgba(251,191,36,0.65)] scale-[1.03]'
          : 'border-amber-400/70 bg-amber-950/55 hover:border-amber-200 hover:bg-amber-500/20',
        purple: isHovered
          ? 'border-purple-200 bg-purple-500/30 shadow-[0_0_22px_rgba(192,132,252,0.65)] scale-[1.03]'
          : 'border-purple-400/70 bg-purple-950/55 hover:border-purple-200 hover:bg-purple-500/20',
        orange: isHovered
          ? 'border-orange-200 bg-orange-500/30 shadow-[0_0_22px_rgba(251,146,60,0.65)] scale-[1.03]'
          : 'border-orange-400/70 bg-orange-950/55 hover:border-orange-200 hover:bg-orange-500/20',
        emerald: isHovered
          ? 'border-emerald-200 bg-emerald-500/30 shadow-[0_0_22px_rgba(52,211,153,0.65)] scale-[1.03]'
          : 'border-emerald-400/70 bg-emerald-950/55 hover:border-emerald-200 hover:bg-emerald-500/20',
        unequip: isHovered
          ? 'border-rose-300 bg-rose-600/35 shadow-[0_0_20px_rgba(244,63,94,0.6)] scale-[1.03]'
          : 'border-rose-400/60 bg-rose-950/45 hover:border-rose-300',
      };

      const dataProps: Record<string, string | number> = {
        'data-drop-kind': opts.target.kind,
      };
      if ('slotIndex' in opts.target) {
        dataProps['data-drop-index'] = opts.target.slotIndex;
      }

      return (
        <button
          key={opts.key}
          type="button"
          {...dataProps}
          disabled={isBlocked}
          onClick={() => handleOverlaySlotClick(opts.target)}
          className={`text-left rounded-xl border-2 px-3 py-2.5 min-h-[76px] flex flex-col justify-between transition-all duration-150 ${
            isBlocked
              ? 'border-rose-500/50 bg-rose-950/60 opacity-65 cursor-not-allowed'
              : `${toneStyles[opts.tone]} cursor-pointer`
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 w-full">
            <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-white/95">
              {opts.slotCode}
            </span>
            <span
              className={`font-mono text-[9px] font-bold uppercase ${
                isBlocked ? 'text-rose-300' : isHovered ? 'text-white' : 'text-amber-200'
              }`}
            >
              {isBlocked
                ? dropVis?.actionLabel || 'Blocked'
                : isHovered
                  ? 'Release Here!'
                  : isOk
                    ? dropVis?.actionLabel || 'Place'
                    : 'Current'}
            </span>
          </div>
          <div className="min-w-0 mt-1">
            <div className="font-display text-xs font-bold text-slate-50 truncate">
              {opts.currentTitle}
            </div>
            <div className="font-mono text-[10px] text-slate-300/85 truncate mt-0.5">
              {opts.currentSub}
            </div>
          </div>
        </button>
      );
    };

    const showUnequip =
      isFromBoard(activeHeldPayload) &&
      activeHeldPayload.kind !== 'prep' &&
      activeHeldPayload.kind !== 'ultimate';

    return createPortal(
      <div className="fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 z-[9000] w-[min(96vw,720px)] pointer-events-auto">
        <div
          className={`rounded-2xl border-2 bg-[#0B101C]/96 backdrop-blur-md p-3 shadow-[0_24px_60px_rgba(0,0,0,0.88)] space-y-2.5 ${heldGuidance.bannerClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ArrowDown className={`w-4 h-4 shrink-0 animate-bounce ${heldGuidance.accentText}`} />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {heldGuidance.name}{' '}
                  <span className="font-normal opacity-80">({heldGuidance.roleLabel})</span>
                </div>
                <div className="text-[11px] opacity-90 truncate">
                  {dragState
                    ? 'Drop directly onto a slot below — no scrolling needed'
                    : 'Tap or drag into any glowing slot below'}
                </div>
              </div>
            </div>
            {selectedCard && !dragState && (
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-black/40 hover:bg-black/65 border border-white/20 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            )}
          </div>

          {/* Exact Matching Drop Sockets for the Held Card */}
          {activeHeldPayload.kind === 'prep' && (
            <div className="grid grid-cols-1 gap-2">
              {renderOverlaySlotTile({
                key: 'float-prep',
                target: { kind: 'prep' },
                slotCode: 'PREP SLOT · START OF FIGHT',
                currentTitle: prepDef ? `Currently: ${prepDef.name}` : 'Empty Preparation Slot',
                currentSub: prepDef ? prepDef.shortTag : 'Drop here to equip Preparation',
                tone: 'sky',
              })}
            </div>
          )}

          {activeHeldPayload.kind === 'active' && (
            <div className={`grid gap-2 ${showUnequip ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
              {normalized.map((entry, idx) => {
                const def = entry ? TURN_CARD_CATALOG[entry.cardId] : null;
                return renderOverlaySlotTile({
                  key: `float-act-${idx}`,
                  target: { kind: 'active', slotIndex: idx },
                  slotCode: `ACTIVE A${idx + 1}`,
                  currentTitle: def ? def.name : 'Empty Slot',
                  currentSub:
                    def && entry
                      ? def.isFree
                        ? 'Free · CD1'
                        : `×${entry.stacks} · CD${def.cooldownTurns}`
                      : 'Ready for Active card',
                  tone: 'rose',
                });
              })}
              {showUnequip &&
                renderOverlaySlotTile({
                  key: 'float-unequip-act',
                  target: { kind: 'deck_unequip' },
                  slotCode: 'DECK',
                  currentTitle: 'Return to Deck',
                  currentSub: 'Unequip from board',
                  tone: 'unequip',
                })}
            </div>
          )}

          {activeHeldPayload.kind === 'ultimate' && (
            <div className="grid grid-cols-1 gap-2">
              {renderOverlaySlotTile({
                key: 'float-ult',
                target: { kind: 'ultimate' },
                slotCode: 'ULTIMATE SLOT · 100 MANA',
                currentTitle: ultDef ? `Currently: ${ultDisplayName}` : 'Empty Ultimate Slot',
                currentSub: ultDef ? ultDef.shortTag : 'Drop here to equip Ultimate',
                tone: 'amber',
              })}
            </div>
          )}

          {activeHeldPayload.kind === 'passive' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {Array.from({ length: unlockedPassiveSlots }).map((_, idx) => {
                const sid = equippedPassives[idx] ?? null;
                const pDef = sid ? SKILL_CATALOG[sid] : null;
                const rk = sid ? (ownedPassives[sid] ?? 1) : 0;
                return renderOverlaySlotTile({
                  key: `float-pas-${idx}`,
                  target: { kind: 'passive', slotIndex: idx },
                  slotCode: `PASSIVE P${idx + 1}`,
                  currentTitle: pDef ? pDef.name : 'Open Slot',
                  currentSub: pDef ? `R${rk} · ${pDef.tree}` : 'Drop Passive here',
                  tone: 'purple',
                });
              })}
              {showUnequip &&
                renderOverlaySlotTile({
                  key: 'float-unequip-pas',
                  target: { kind: 'deck_unequip' },
                  slotCode: 'DECK',
                  currentTitle: 'Return to Deck',
                  currentSub: 'Unequip passive',
                  tone: 'unequip',
                })}
            </div>
          )}

          {activeHeldPayload.kind === 'relic' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Array.from({ length: unlockedRelicSlots }).map((_, idx) => {
                const item = equippedRelics[idx] ?? null;
                return renderOverlaySlotTile({
                  key: `float-rel-${idx}`,
                  target: { kind: 'relic', slotIndex: idx },
                  slotCode: `RELIC R${idx + 1}`,
                  currentTitle: item ? item.name : 'Open Relic Slot',
                  currentSub: item ? formatBonusLine(item.bonus) : 'Drop Relic here',
                  tone: 'orange',
                });
              })}
              {showUnequip &&
                renderOverlaySlotTile({
                  key: 'float-unequip-rel',
                  target: { kind: 'deck_unequip' },
                  slotCode: 'DECK',
                  currentTitle: 'Return to Bag',
                  currentSub: 'Unequip relic',
                  tone: 'unequip',
                })}
            </div>
          )}

          {activeHeldPayload.kind === 'companion' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Array.from({ length: unlockedCompanionSlots }).map((_, idx) => {
                const comp = companions[idx] ?? null;
                const cDef = comp ? COMPANION_CATALOG[comp.id] : null;
                return renderOverlaySlotTile({
                  key: `float-comp-${idx}`,
                  target: { kind: 'companion', slotIndex: idx },
                  slotCode: `PET C${idx + 1}`,
                  currentTitle: cDef ? cDef.name : 'Open Pet Slot',
                  currentSub: comp && cDef ? `R${comp.rank} · Every ${cDef.cooldownTurns}t` : 'Drop Companion here',
                  tone: 'emerald',
                });
              })}
              {showUnequip &&
                renderOverlaySlotTile({
                  key: 'float-unequip-comp',
                  target: { kind: 'deck_unequip' },
                  slotCode: 'DECK',
                  currentTitle: 'Return to Deck',
                  currentSub: 'Bench companion',
                  tone: 'unequip',
                })}
            </div>
          )}
        </div>
      </div>,
      document.body
    );
  };

  // ==================== FLOATING UNPLACED CARD HAND OVERLAY ====================
  // Keeps unplaced cards floating cleanly at the bottom of the screen until you place them
  // so you never have to scroll up and down between your cards and your 3x5 board!
  const renderFloatingHandOverlay = () => {
    if (!editable || compact || activePrepView !== 'board' || typeof document === 'undefined') {
      return null;
    }
    const cardsToShow = overlayShowAll ? allOverlayCards : unplacedOverlayCards;
    const hasUnplaced = unplacedOverlayCards.length > 0;
    const bottomClass = isPhone ? 'bottom-14' : 'bottom-2.5';

    // When all cards are placed and user isn't viewing All, keep the bottom completely clean
    if (!hasUnplaced && !overlayShowAll) {
      return null;
    }

    // Minimal reopen button when minimized with unplaced cards
    if (overlayMinimized) {
      return createPortal(
        <div className={`fixed ${bottomClass} left-1/2 -translate-x-1/2 z-[8500] pointer-events-auto`}>
          <button
            type="button"
            onClick={() => {
              setOverlayMinimized(false);
              soundFx.cardHover();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-amber-200/80 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-[0_12px_30px_rgba(0,0,0,0.8)] transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            <span>Unplaced ({unplacedOverlayCards.length})</span>
          </button>
        </div>,
        document.body
      );
    }

    return createPortal(
      <div
        className={`fixed ${bottomClass} left-1/2 -translate-x-1/2 z-[8500] w-[min(96vw,920px)] transition-opacity duration-150 ${
          activeHeldPayload ? 'opacity-20 pointer-events-none' : 'opacity-100 pointer-events-auto'
        }`}
      >
        <div className="rounded-2xl border border-amber-400/50 bg-[#0B101C]/96 backdrop-blur-md shadow-[0_18px_50px_rgba(0,0,0,0.88)] px-2.5 py-2 space-y-1.5">
          {/* Ultra-Compact Top Bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#070A12] border border-white/10">
              <button
                type="button"
                onClick={() => setOverlayShowAll(false)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  !overlayShowAll
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Unplaced ({unplacedOverlayCards.length})
              </button>
              <button
                type="button"
                onClick={() => setOverlayShowAll(true)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  overlayShowAll
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                All ({allOverlayCards.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setOverlayMinimized(true)}
              aria-label="Hide unplaced cards"
              className="inline-flex items-center gap-1 px-2 py-0.5 min-h-[26px] rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-slate-300 cursor-pointer whitespace-nowrap"
            >
              <ChevronDown className="w-3 h-3" />
              Hide
            </button>
          </div>

          {/* Horizontal Scrollable Overlay Card Strip */}
          {cardsToShow.length === 0 ? (
            <div className="text-[11px] text-emerald-300 py-1.5 text-center font-medium">
              All cards placed.
            </div>
          ) : (
            <div className="flex items-stretch gap-2 overflow-x-auto pb-1 pt-0.5">
              {cardsToShow.map((card) => {
                const roleStyle = CARD_ROLE_STYLE[card.role];
                const isPicked = isSamePayload(selectedCard, card.payload);
                const isDraggingThis = Boolean(
                  dragState && isSamePayload(dragState.payload, card.payload)
                );

                return (
                  <div
                    key={card.key}
                    onPointerDown={(e) =>
                      beginCardPointerDown(
                        e,
                        card.payload,
                        () => handleDeckCardTap(card.payload),
                        'overlay'
                      )
                    }
                    className="w-[132px] shrink-0 cursor-grab active:cursor-grabbing touch-none transition-transform hover:-translate-y-1"
                  >
                    <TabletopCardShell
                      stackCount={card.stackCount}
                      art={card.art}
                      topBarClass={card.isScrap ? 'bg-stone-600/80' : roleStyle.topBar}
                      filigreeClass={card.isScrap ? 'text-stone-500/60' : roleStyle.filigree}
                      foil={card.foil}
                      artTopLeft={
                        card.path ? (
                          <PathTopBadge path={card.path} size="mini" slotLabel={card.roleTag} />
                        ) : (
                          <span className="text-[8px] font-mono font-bold uppercase text-slate-100 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                            {card.roleTag}
                          </span>
                        )
                      }
                      artTopRight={
                        <span className="text-[8px] font-mono font-extrabold text-amber-200 bg-[#080C14]/85 px-1 py-0.5 rounded border border-white/15">
                          {card.badgeRight}
                        </span>
                      }
                      isSelected={isPicked}
                      isDraggingSource={isDraggingThis}
                      backCardBorderClass={roleStyle.backBorder}
                      borderClass={card.isScrap ? 'border-stone-600/80' : roleStyle.border}
                      bgClass={card.isScrap ? 'bg-[#171514]' : roleStyle.bg}
                    >
                      <div className="min-w-0">
                        <div className="font-display text-[11px] font-bold text-slate-50 truncate leading-tight">
                          {card.name}
                        </div>
                        <div className="text-[9px] font-mono text-slate-300/85 truncate mt-0.5">
                          {card.subTag}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[8px] font-mono mt-1">
                        {card.equippedLabel ? (
                          <span className="text-emerald-300 font-bold truncate">
                            {card.equippedLabel}
                          </span>
                        ) : (
                          <button
                            type="button"
                            data-no-drag="true"
                            onClick={(e) => {
                              e.stopPropagation();
                              quickEquipPayload(card.payload);
                            }}
                            className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-400 hover:text-slate-950 border border-amber-400/45 text-[8px] font-mono font-bold text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            + Slot
                          </button>
                        )}
                        <GripHorizontal className="w-3 h-3 text-slate-500 shrink-0" />
                      </div>
                    </TabletopCardShell>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>,
      document.body
    );
  };

  // Compute drop zone indicator state for any board slot
  const getDropZoneVisual = (target: DropTarget) => {
    if (!activeHeldPayload) return null;
    const check = evaluateDrop(activeHeldPayload, target);
    const isHovered = hoverTargetId === dropTargetId(target);
    if (!check.ok && !check.actionLabel) return null;
    return { ...check, isHovered };
  };

  // Magnetic Hold-to-Slot guidance metadata for the active held card
  const heldGuidance = useMemo(() => {
    if (!activeHeldPayload) return null;
    if (activeHeldPayload.kind === 'prep') {
      const def = PREP_SKILL_CATALOG[activeHeldPayload.prepSkillId];
      return {
        name: def?.name ?? 'Preparation',
        roleLabel: 'Preparation',
        destination: 'Drop into the glowing PREP slot on the left',
        bannerClass: 'border-sky-400/70 bg-sky-950/55 text-sky-100',
        accentText: 'text-sky-300',
      };
    }
    if (activeHeldPayload.kind === 'active') {
      const def = TURN_CARD_CATALOG[activeHeldPayload.cardId];
      return {
        name: def?.name ?? 'Active Skill',
        roleLabel: 'Active Skill',
        destination: 'Drop into any glowing Active slot (A1 · A2 · A3)',
        bannerClass: 'border-rose-400/70 bg-rose-950/55 text-rose-100',
        accentText: 'text-rose-300',
      };
    }
    if (activeHeldPayload.kind === 'ultimate') {
      const def = ULTIMATE_CHOICE_CATALOG[activeHeldPayload.ultimateId];
      return {
        name: def?.name ?? 'Ultimate',
        roleLabel: 'Ultimate',
        destination: 'Drop into the glowing ULT slot on the right',
        bannerClass: 'border-amber-400/75 bg-amber-950/55 text-amber-100',
        accentText: 'text-amber-300',
      };
    }
    if (activeHeldPayload.kind === 'passive') {
      const def = SKILL_CATALOG[activeHeldPayload.skillId];
      return {
        name: def?.name ?? 'Passive Skill',
        roleLabel: 'Passive',
        destination: 'Drop into any glowing open Passive slot in Row 2',
        bannerClass: 'border-purple-400/70 bg-purple-950/55 text-purple-100',
        accentText: 'text-purple-300',
      };
    }
    if (activeHeldPayload.kind === 'relic') {
      return {
        name: activeHeldPayload.relic.name,
        roleLabel: 'Relic',
        destination: 'Drop into a glowing Relic slot in Row 3',
        bannerClass: 'border-orange-400/70 bg-orange-950/55 text-orange-100',
        accentText: 'text-orange-300',
      };
    }
    const cDef = COMPANION_CATALOG[activeHeldPayload.companion.id];
    return {
      name: cDef?.name ?? 'Companion',
      roleLabel: 'Companion',
      destination: 'Drop into a glowing Pet slot in Row 3',
      bannerClass: 'border-emerald-400/70 bg-emerald-950/55 text-emerald-100',
      accentText: 'text-emerald-300',
    };
  }, [activeHeldPayload]);

  // Magnetic overlay beacon rendered directly over valid (or CD-blocked) board slots when holding a card
  const renderMagneticDropOverlay = (
    dropVis: ReturnType<typeof getDropZoneVisual>,
    slotCode: string,
    tone: 'sky' | 'rose' | 'amber' | 'purple' | 'orange' | 'emerald'
  ) => {
    if (!dropVis || !editable || compact) return null;
    if (!dropVis.ok) {
      return (
        <div className="pointer-events-none absolute inset-0 z-20 rounded-[10px] bg-rose-950/80 border-2 border-rose-400/85 flex flex-col items-center justify-center p-1.5 text-center backdrop-blur-[1px]">
          <span className="text-[9px] font-mono font-extrabold text-rose-200 uppercase tracking-wider">
            {slotCode}
          </span>
          <span className="text-[10px] font-bold text-rose-300 mt-0.5 leading-tight">
            {dropVis.actionLabel || 'Blocked'}
          </span>
        </div>
      );
    }

    const toneMap = {
      sky: dropVis.isHovered
        ? 'bg-sky-500/35 border-sky-200 text-sky-50 shadow-[0_0_24px_rgba(56,189,248,0.65)]'
        : 'bg-sky-500/20 border-sky-300/90 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.35)]',
      rose: dropVis.isHovered
        ? 'bg-rose-500/35 border-rose-200 text-rose-50 shadow-[0_0_24px_rgba(251,113,133,0.65)]'
        : 'bg-rose-500/20 border-rose-300/90 text-rose-100 shadow-[0_0_16px_rgba(251,113,133,0.35)]',
      amber: dropVis.isHovered
        ? 'bg-amber-500/35 border-amber-200 text-amber-50 shadow-[0_0_24px_rgba(251,191,36,0.65)]'
        : 'bg-amber-500/20 border-amber-300/90 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.35)]',
      purple: dropVis.isHovered
        ? 'bg-purple-500/35 border-purple-200 text-purple-50 shadow-[0_0_24px_rgba(192,132,252,0.65)]'
        : 'bg-purple-500/20 border-purple-300/90 text-purple-100 shadow-[0_0_16px_rgba(192,132,252,0.35)]',
      orange: dropVis.isHovered
        ? 'bg-orange-500/35 border-orange-200 text-orange-50 shadow-[0_0_24px_rgba(251,146,60,0.65)]'
        : 'bg-orange-500/20 border-orange-300/90 text-orange-100 shadow-[0_0_16px_rgba(251,146,60,0.35)]',
      emerald: dropVis.isHovered
        ? 'bg-emerald-500/35 border-emerald-200 text-emerald-50 shadow-[0_0_24px_rgba(52,211,153,0.65)]'
        : 'bg-emerald-500/20 border-emerald-300/90 text-emerald-100 shadow-[0_0_16px_rgba(52,211,153,0.35)]',
    };

    return (
      <div
        className={`pointer-events-none absolute inset-0 z-20 rounded-[10px] border-2 flex flex-col items-center justify-center p-1 text-center backdrop-blur-[1px] transition-all duration-150 ${toneMap[tone]}`}
      >
        <ArrowDown className="w-4 h-4 animate-bounce shrink-0" />
        <span className="text-[10px] font-mono font-extrabold uppercase tracking-wide leading-none mt-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {dropVis.isHovered ? `Release · ${slotCode}` : `Put in ${slotCode}`}
        </span>
        <span className="text-[8px] font-mono opacity-95 mt-0.5 truncate max-w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {dropVis.actionLabel}
        </span>
      </div>
    );
  };

  const showBoardLayer = compact || activePrepView === 'board';
  const showDeckLayer = editable && !compact && activePrepView === 'deck';

  return (
    <section
      className={`rounded-xl border transition-colors bg-[#111621] ${
        editable && !seqValidation.valid
          ? 'border-amber-400/65'
          : isPreparePhase
            ? 'border-amber-400/40 shadow-[0_0_24px_rgba(245,158,11,0.07)]'
            : 'border-white/10'
      } ${compact ? 'p-2 space-y-1.5' : 'p-2 sm:p-2.5 space-y-2'}`}
    >
      {/* Compact Read-Only Title only when embedded inside CombatStageCanvas */}
      {compact && (
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-display font-bold text-slate-100 whitespace-nowrap tracking-wide">
            {title}
          </span>
          {typeof spd === 'number' && spd > 0 && (
            <span className="text-[10px] font-mono tabular-nums text-sky-300 whitespace-nowrap">
              SPD {spd}/t
            </span>
          )}
        </div>
      )}

      {/* Incomplete Active Slots Warning */}
      {editable && !seqValidation.valid && (
        <div className="px-2.5 py-1.5 rounded-lg bg-amber-950/35 border border-amber-400/45 flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-amber-200 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{seqValidation.reason}</span>
          </div>
          {onAutofillWait && seqValidation.emptyCount > 0 && (
            <button
              type="button"
              onClick={() => {
                soundFx.cardPlace(1);
                onAutofillWait();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[26px] rounded-md bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-[10px] cursor-pointer whitespace-nowrap shrink-0 transition-all"
            >
              <Wand2 className="w-3 h-3" />
              Fill Free Wait
            </button>
          )}
        </div>
      )}

      {/* ==================== 3x5 PREPARATION BOARD LAYER ==================== */}
      {showBoardLayer && (
        <div className="space-y-2">
          {leftColumnHeader}

          {/* ==================== ROW 1 (5 CARD SOCKETS): COMBAT ==================== */}
          <div
            className={`space-y-1 transition-opacity duration-150 ${
              heldKind && heldKind !== 'prep' && heldKind !== 'active' && heldKind !== 'ultimate'
                ? 'opacity-30'
                : 'opacity-100'
            }`}
          >
            {showFullBoard && (
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Combat
              </div>
            )}
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {/* SLOT 1: PREPARATION CARD */}
          {(() => {
            const target: DropTarget = { kind: 'prep' };
            const dropVis = getDropZoneVisual(target);
            const fx = slotFx['prep'];
            const prepArt = effectivePrepId ? getPrepSkillArt(effectivePrepId) : null;
            const payload: DragPayload | null = effectivePrepId
              ? { kind: 'prep', prepSkillId: effectivePrepId, fromBoard: true }
              : null;

            return (
              <div
                data-drop-kind="prep"
                onClick={() => {
                  if (payload) {
                    if (!editable) handleInspectCard(payload);
                    return;
                  }
                  handleBoardSlotTap(target, 'prep_ult');
                }}
                onPointerDown={(e) => {
                  if (payload && editable) {
                    beginCardPointerDown(e, payload, () => handleInspectCard(payload));
                  }
                }}
                title={
                  prepDef
                    ? `Preparation: ${prepDef.name} — ${prepDef.description}`
                    : 'Empty Preparation Slot — Draft a Preparation skill card to equip here'
                }
                className={`relative rounded-[11px] transition-all duration-150 ${
                  editable && payload ? 'cursor-grab active:cursor-grabbing touch-none' : editable ? 'cursor-pointer' : ''
                } ${
                  heldKind && heldKind !== 'prep'
                    ? 'opacity-30 scale-[0.97]'
                    : dropVis?.isHovered && dropVis.ok
                      ? 'scale-[1.05] z-20'
                      : dropVis?.ok
                        ? 'scale-[1.02] z-10'
                        : ''
                }`}
              >
                {renderMagneticDropOverlay(dropVis, 'PREP', 'sky')}
                <TabletopCardShell
                  stackCount={1}
                  compact={compact}
                  art={prepArt}
                  topBarClass={CARD_ROLE_STYLE.prep.topBar}
                  filigreeClass={CARD_ROLE_STYLE.prep.filigree}
                  artTopLeft={
                    prepDef ? (
                      <PathTopBadge
                        path={prepDef.path}
                        size={compact ? 'compact' : 'mini'}
                        slotLabel="PREP"
                      />
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-[8px] font-mono font-bold uppercase text-sky-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                        <Shield className="w-2.5 h-2.5 shrink-0" />
                        PREP
                      </span>
                    )
                  }
                  artTopRight={
                    availablePreps.length > 0 && editable && !compact ? (
                      <span className="text-[8px] font-mono font-bold text-sky-100 bg-[#080C14]/80 px-1 py-0.5 rounded border border-sky-300/35 tabular-nums">
                        {availablePreps.length}
                      </span>
                    ) : undefined
                  }
                  isSlamming={Boolean(fx)}
                  popLabel={fx?.label}
                  isStackUpgrade={fx?.isStackUpgrade}
                  isDraggingSource={Boolean(dragState && payload && isSamePayload(dragState.payload, payload))}
                  borderClass={
                    dropVis?.isHovered && dropVis.ok
                      ? 'border-sky-200 ring-2 ring-sky-300/80'
                      : dropVis?.ok
                        ? 'border-sky-300 animate-drop-zone-pulse'
                        : prepDef
                          ? CARD_ROLE_STYLE.prep.border
                          : `border-dashed ${CARD_ROLE_STYLE.prep.slotEmpty}`
                  }
                  bgClass={
                    prepDef
                      ? CARD_ROLE_STYLE.prep.bg
                      : 'bg-[#08121E]/85'
                  }
                >
                  {!prepDef && (
                    <div className="flex items-center justify-between gap-0.5 text-[9px] font-mono uppercase">
                      <span className="inline-flex items-center gap-0.5 font-bold text-sky-300">
                        <Shield className="w-2.5 h-2.5 shrink-0" />
                        PREP
                      </span>
                    </div>
                  )}
                  <div className="min-w-0">
                    <div
                      className={`font-display font-bold truncate leading-tight ${
                        compact ? 'text-[10px]' : 'text-[11px]'
                      } ${prepDef ? 'text-slate-50' : 'text-slate-500'}`}
                    >
                      {prepDef?.name ?? 'No Prep'}
                    </div>
                    {!compact && (
                      <div className="text-[9px] font-mono tabular-nums text-sky-200/85 truncate mt-0.5">
                        {prepDef ? prepDef.shortTag : 'Draft Prep card'}
                      </div>
                    )}
                  </div>
                  {!compact && (
                    <div className="text-[8px] font-mono uppercase tracking-wider text-sky-400/80 truncate mt-1">
                      {dropVis?.ok ? dropVis.actionLabel : prepDef ? 'Start of Fight' : 'Empty Slot'}
                    </div>
                  )}
                </TabletopCardShell>
              </div>
            );
          })()}

          {/* SLOTS 2-4: 3 ACTIVE SKILL CARDS */}
          {normalized.map((entry, idx) => {
            const target: DropTarget = { kind: 'active', slotIndex: idx };
            const dropVis = getDropZoneVisual(target);
            const isActiveTurn = activeSlotIndex === idx;
            const def = entry ? TURN_CARD_CATALOG[entry.cardId] : null;
            const isWait = Boolean(def?.isFree);
            const roleStyle = isWait ? CARD_ROLE_STYLE.free : CARD_ROLE_STYLE.active;
            const isAffinity = entry && !isWait ? hasClassAffinity(classId, entry.cardId) : false;
            const activeArt = entry ? getTurnCardArt(entry.cardId) : null;
            const fx = slotFx[`active:${idx}`];
            const payload: DragPayload | null = entry
              ? { kind: 'active', cardId: entry.cardId, stacks: entry.stacks, fromSlot: idx }
              : null;

            return (
              <div
                key={`act-${idx}`}
                data-drop-kind="active"
                data-drop-index={idx}
                onClick={() => {
                  if (payload) {
                    if (!editable) handleInspectCard(payload);
                    return;
                  }
                  handleBoardSlotTap(target, 'active');
                }}
                onPointerDown={(e) => {
                  if (payload && editable) {
                    beginCardPointerDown(e, payload, () => handleInspectCard(payload));
                  }
                }}
                title={
                  def && entry
                    ? `Active ${idx + 1}: ${def.name} (CD ${def.cooldownTurns}${
                        isWait ? ' · FREE' : ` · ×${entry.stacks}`
                      }) — ${def.descriptionByStacks(entry.stacks)}`
                    : `Active ${idx + 1}: Empty Card Socket — Drag a skill card from your Deck`
                }
                className={`relative rounded-[11px] transition-all duration-150 ${
                  editable && entry ? 'cursor-grab active:cursor-grabbing touch-none' : editable ? 'cursor-pointer' : ''
                } ${
                  heldKind && heldKind !== 'active'
                    ? 'opacity-30 scale-[0.97]'
                    : dropVis?.isHovered && dropVis.ok
                      ? 'scale-[1.05] z-20'
                      : dropVis?.ok
                        ? 'scale-[1.02] z-10'
                        : ''
                }`}
              >
                {renderMagneticDropOverlay(dropVis, `A${idx + 1}`, 'rose')}
                {entry && def ? (
                  <TabletopCardShell
                    stackCount={isWait ? 1 : entry.stacks}
                    compact={compact}
                    art={activeArt}
                    topBarClass={roleStyle.topBar}
                    filigreeClass={roleStyle.filigree}
                    foil={Boolean(def.highTier || (!isWait && entry.stacks >= 3))}
                    artTopLeft={
                      !isWait ? (
                        <PathTopBadge
                          path={def.path}
                          size={compact ? 'compact' : 'mini'}
                          slotLabel={`A${idx + 1}`}
                        />
                      ) : (
                        <span
                          className={`text-[8px] font-mono font-extrabold tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] ${
                            isActiveTurn ? 'text-amber-300' : 'text-slate-200'
                          }`}
                        >
                          A{idx + 1}
                        </span>
                      )
                    }
                    artTopRight={
                      <div className="flex items-center gap-0.5">
                        {!compact && (
                          <span
                            className={`text-[8px] font-mono font-bold px-1 py-0.5 rounded bg-[#080C14]/85 border border-white/15 tabular-nums ${
                              isWait
                                ? 'text-emerald-300'
                                : def.cooldownTurns === 1
                                  ? 'text-sky-200'
                                  : def.cooldownTurns === 2
                                    ? 'text-amber-200'
                                    : 'text-rose-200'
                            }`}
                          >
                            {isWait ? 'FREE' : `CD${def.cooldownTurns}`}
                          </span>
                        )}
                        {!isWait && (
                          <span
                            className={`text-[8px] font-mono font-extrabold px-1 py-0.5 rounded border tabular-nums ${
                              entry.stacks >= MAX_TURN_CARD_STACKS
                                ? 'bg-amber-400/90 text-slate-950 border-amber-200'
                                : entry.stacks >= 2
                                  ? 'bg-emerald-500/85 text-slate-950 border-emerald-200'
                                  : 'bg-[#080C14]/85 text-slate-200 border-white/15'
                            }`}
                          >
                            ×{entry.stacks}
                          </span>
                        )}
                        {editable && onRemoveSlot && !compact && (
                          <button
                            type="button"
                            data-no-drag="true"
                            onClick={(e) => {
                              e.stopPropagation();
                              soundFx.cardPickup(1);
                              onRemoveSlot(idx);
                            }}
                            aria-label={`Return ${def.name} to Skill Deck`}
                            className="p-0.5 rounded bg-[#080C14]/80 hover:bg-rose-500/80 text-slate-300 hover:text-white cursor-pointer"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    }
                    isSlamming={Boolean(fx)}
                    popLabel={fx?.label}
                    isStackUpgrade={fx?.isStackUpgrade}
                    isDraggingSource={Boolean(
                      dragState && payload && isSamePayload(dragState.payload, payload)
                    )}
                    backCardBorderClass={roleStyle.backBorder}
                    borderClass={
                      dropVis?.isHovered && dropVis.ok
                        ? 'border-emerald-300 ring-2 ring-emerald-400/75'
                        : dropVis?.isHovered && !dropVis.ok
                          ? 'border-rose-400 ring-2 ring-rose-400/70'
                          : dropVis?.ok
                            ? 'border-rose-300 animate-drop-zone-pulse'
                            : isActiveTurn
                              ? 'border-amber-300 ring-2 ring-amber-400/70'
                              : roleStyle.border
                    }
                    bgClass={
                      isActiveTurn
                        ? 'bg-gradient-to-b from-[#4A1C26] via-[#26121A] to-[#0D0A10]'
                        : roleStyle.bg
                    }
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        <span
                          className={`font-display font-bold truncate leading-tight ${
                            isWait ? 'text-slate-100' : 'text-slate-50'
                          } ${compact ? 'text-[10px]' : 'text-[11px]'}`}
                        >
                          {def.name}
                        </span>
                        {isAffinity && <Sparkles className="w-2.5 h-2.5 text-amber-300 shrink-0" />}
                      </div>
                      {!compact && (
                        <div className="text-[9px] font-mono tabular-nums text-slate-300/85 truncate mt-0.5">
                          {def.shortTag(entry.stacks)}
                        </div>
                      )}
                    </div>

                    {!compact && (
                      <div className="flex items-center justify-between text-[8px] font-mono text-slate-400 mt-1">
                        <span className={dropVis?.ok ? 'text-emerald-300 font-bold' : dropVis && !dropVis.ok ? 'text-rose-300 font-bold' : isWait ? 'text-slate-400' : 'text-rose-300/85'}>
                          {dropVis?.actionLabel || (isWait ? 'Free' : 'Active')}
                        </span>
                        {editable && <GripHorizontal className="w-3 h-3 text-slate-500/75" />}
                      </div>
                    )}
                  </TabletopCardShell>
                ) : (
                  /* Empty recessed card socket */
                  <div
                    className={`rounded-[10px] border-2 border-dashed flex flex-col items-center justify-center text-center transition-all ${
                      compact ? 'p-1.5 min-h-[64px]' : 'p-2 min-h-[112px]'
                    } ${
                      dropVis?.isHovered && dropVis.ok
                        ? 'border-emerald-300 bg-emerald-500/18 scale-[1.03]'
                        : dropVis?.isHovered && !dropVis.ok
                          ? 'border-rose-400 bg-rose-950/35'
                          : dropVis?.ok
                            ? 'border-rose-300 bg-rose-500/15 animate-drop-zone-pulse'
                            : CARD_ROLE_STYLE.active.slotEmpty
                    }`}
                  >
                    <span className="text-[9px] font-mono font-bold text-rose-300">A{idx + 1}</span>
                    <span
                      className={`text-[10px] font-semibold mt-1 ${
                        dropVis?.ok
                          ? 'text-emerald-200'
                          : dropVis && !dropVis.ok
                            ? 'text-rose-300'
                            : 'text-rose-200/90'
                      }`}
                    >
                      {dropVis?.actionLabel || (editable ? 'Drop Active' : 'Empty')}
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {/* SLOT 5: ULTIMATE CARD */}
          {(() => {
            const target: DropTarget = { kind: 'ultimate' };
            const dropVis = getDropZoneVisual(target);
            const fx = slotFx['ultimate'];
            const ultArt = effectiveUltId ? getUltimateArt(effectiveUltId) : null;
            const payload: DragPayload | null = effectiveUltId
              ? { kind: 'ultimate', ultimateId: effectiveUltId, fromBoard: true }
              : null;

            return (
              <div
                data-drop-kind="ultimate"
                onClick={() => {
                  if (payload) {
                    if (!editable) handleInspectCard(payload);
                    return;
                  }
                  handleBoardSlotTap(target, 'prep_ult');
                }}
                onPointerDown={(e) => {
                  if (payload && editable) {
                    beginCardPointerDown(e, payload, () => handleInspectCard(payload));
                  }
                }}
                title={
                  ultDef
                    ? `Ultimate: ${ultDef.name} — ${ultDef.description}`
                    : 'Empty Ultimate Slot — Draft an Ultimate skill card to equip here'
                }
                className={`relative rounded-[11px] transition-all duration-150 ${
                  editable && payload ? 'cursor-grab active:cursor-grabbing touch-none' : editable ? 'cursor-pointer' : ''
                } ${
                  heldKind && heldKind !== 'ultimate'
                    ? 'opacity-30 scale-[0.97]'
                    : dropVis?.isHovered && dropVis.ok
                      ? 'scale-[1.05] z-20'
                      : dropVis?.ok
                        ? 'scale-[1.02] z-10'
                        : ''
                }`}
              >
                {renderMagneticDropOverlay(dropVis, 'ULT', 'amber')}
                <TabletopCardShell
                  stackCount={1}
                  compact={compact}
                  art={ultArt}
                  topBarClass={CARD_ROLE_STYLE.ultimate.topBar}
                  filigreeClass={CARD_ROLE_STYLE.ultimate.filigree}
                  foil={Boolean(ultDef)}
                  artTopLeft={
                    ultDef ? (
                      <PathTopBadge
                        path={ultDef.path}
                        size={compact ? 'compact' : 'mini'}
                        slotLabel="ULT"
                      />
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-[8px] font-mono font-bold uppercase text-amber-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                        <Flame className="w-2.5 h-2.5 shrink-0" />
                        ULT
                      </span>
                    )
                  }
                  artTopRight={
                    !compact ? (
                      <span className="text-[8px] font-mono font-extrabold text-amber-200 bg-[#1B1206]/90 px-1 py-0.5 rounded border border-amber-300/50 tabular-nums">
                        100
                      </span>
                    ) : undefined
                  }
                  isSlamming={Boolean(fx)}
                  popLabel={fx?.label}
                  isStackUpgrade={fx?.isStackUpgrade}
                  isDraggingSource={Boolean(dragState && payload && isSamePayload(dragState.payload, payload))}
                  borderClass={
                    dropVis?.isHovered && dropVis.ok
                      ? 'border-amber-200 ring-2 ring-amber-300/80'
                      : dropVis?.ok
                        ? 'border-amber-300 animate-drop-zone-pulse'
                        : ultDef
                          ? CARD_ROLE_STYLE.ultimate.border
                          : `border-dashed ${CARD_ROLE_STYLE.ultimate.slotEmpty}`
                  }
                  bgClass={
                    ultDef
                      ? CARD_ROLE_STYLE.ultimate.bg
                      : 'bg-[#140F08]/85'
                  }
                >
                  {!ultDef && (
                    <div className="flex items-center justify-between gap-0.5 text-[9px] font-mono uppercase">
                      <span className="inline-flex items-center gap-0.5 font-bold text-amber-300">
                        <Flame className="w-2.5 h-2.5 shrink-0" />
                        ULT
                      </span>
                    </div>
                  )}
                  <div className="min-w-0">
                    <div
                      className={`font-display font-bold truncate leading-tight ${
                        compact ? 'text-[10px]' : 'text-[11px]'
                      } ${ultDef ? 'text-amber-100' : 'text-slate-500'}`}
                    >
                      {ultDef ? ultDisplayName : 'No Ultimate'}
                    </div>
                    {!compact && (
                      <div className="text-[9px] font-mono tabular-nums text-amber-200/85 truncate mt-0.5">
                        {ultDef ? ultDef.shortTag : 'Draft Ultimate'}
                      </div>
                    )}
                  </div>
                  {!compact && (
                    <div className="text-[8px] font-mono uppercase tracking-wider text-amber-400/80 truncate mt-1">
                      {dropVis?.ok ? dropVis.actionLabel : ultDef ? '100 Mana' : 'Empty Slot'}
                    </div>
                  )}
                </TabletopCardShell>
              </div>
            );
          })()}
        </div>
      </div>

      {/* ==================== ROW 2 (5 CARD SOCKETS): PASSIVES ==================== */}
      {showFullBoard && (
        <div
          className={`space-y-1 pt-1.5 border-t border-white/8 transition-opacity duration-150 ${
            heldKind && heldKind !== 'passive' ? 'opacity-30' : 'opacity-100'
          }`}
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Passives
          </div>
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {Array.from({ length: MAX_PASSIVE_SLOTS }).map((_, idx) => {
              const isUnlocked = idx < unlockedPassiveSlots;
              const skillId = isUnlocked ? (equippedPassives[idx] ?? null) : null;
              const def = skillId ? SKILL_CATALOG[skillId] : null;
              const rank = skillId ? (ownedPassives[skillId] ?? 1) : 0;
              const style = def ? TREE_STYLE[def.tree] : null;
              const passiveArt = skillId ? getPassiveSkillArt(skillId) : null;
              const target: DropTarget = { kind: 'passive', slotIndex: idx };
              const dropVis = isUnlocked ? getDropZoneVisual(target) : null;
              const fx = slotFx[`passive:${idx}`];
              const payload: DragPayload | null =
                isUnlocked && skillId
                  ? { kind: 'passive', skillId, rank, fromSlot: idx }
                  : null;

              if (!isUnlocked) {
                return (
                  <div
                    key={`pas-lock-${idx}`}
                    title="Locked Passive Card Slot — Unlock extra slots every 3 rounds!"
                    className="rounded-[10px] border border-white/8 bg-[#090C13]/85 p-2 min-h-[104px] flex flex-col items-center justify-center gap-1 text-slate-600 select-none"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span className="text-[9px] font-mono">Locked</span>
                  </div>
                );
              }

              return (
                <div
                  key={`pas-${idx}`}
                  data-drop-kind="passive"
                  data-drop-index={idx}
                  onClick={() => {
                    if (payload) {
                      if (!editable) handleInspectCard(payload);
                      return;
                    }
                    handleBoardSlotTap(target, 'passive');
                  }}
                  onPointerDown={(e) => {
                    if (payload && editable) {
                      beginCardPointerDown(e, payload, () => handleInspectCard(payload));
                    }
                  }}
                  title={
                    def
                      ? `Passive ${idx + 1}: ${def.name} R${rank} — ${def.descriptionByRank(rank)}`
                      : `Passive ${idx + 1}: Empty Card Socket — Drag a Passive card here`
                  }
                  className={`relative rounded-[11px] transition-all duration-150 ${
                    editable && def ? 'cursor-grab active:cursor-grabbing touch-none' : editable ? 'cursor-pointer' : ''
                  } ${
                    dropVis?.isHovered && dropVis.ok
                      ? 'scale-[1.05] z-20'
                      : dropVis?.ok
                        ? 'scale-[1.02] z-10'
                        : ''
                  }`}
                >
                  {renderMagneticDropOverlay(dropVis, `P${idx + 1}`, 'purple')}
                  {def ? (
                    <TabletopCardShell
                      stackCount={rank}
                      art={passiveArt}
                      topBarClass={CARD_ROLE_STYLE.passive.topBar}
                      filigreeClass={CARD_ROLE_STYLE.passive.filigree}
                      artTopLeft={
                        <PathTopBadge path={def.tree} size="mini" slotLabel={`P${idx + 1}`} />
                      }
                      artTopRight={
                        <div className="flex items-center gap-0.5">
                          <span className="text-[8px] font-mono font-extrabold px-1 py-0.5 rounded bg-[#161026]/90 border border-purple-300/50 text-purple-100 tabular-nums">
                            R{rank}
                          </span>
                          {editable && onRemovePassive && (
                            <button
                              type="button"
                              data-no-drag="true"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundFx.cardPickup(1);
                                onRemovePassive(idx);
                              }}
                              aria-label={`Return ${def.name} to Deck`}
                              className="p-0.5 rounded bg-[#080C14]/80 hover:bg-rose-500/80 text-slate-300 hover:text-white cursor-pointer"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                      }
                      isSlamming={Boolean(fx)}
                      popLabel={fx?.label}
                      isStackUpgrade={fx?.isStackUpgrade}
                      isDraggingSource={Boolean(
                        dragState && payload && isSamePayload(dragState.payload, payload)
                      )}
                      backCardBorderClass={CARD_ROLE_STYLE.passive.backBorder}
                      borderClass={
                        dropVis?.isHovered && dropVis.ok
                          ? 'border-purple-200 ring-2 ring-purple-300/80'
                          : dropVis?.ok
                            ? 'border-purple-300 animate-drop-zone-pulse'
                            : CARD_ROLE_STYLE.passive.border
                      }
                      bgClass={CARD_ROLE_STYLE.passive.bg}
                      className="h-full"
                    >
                      <div className="min-w-0">
                        <div className="font-display text-[11px] font-bold text-slate-50 truncate leading-tight">
                          {def.name}
                        </div>
                        <div className="text-[9px] font-mono text-purple-200/90 truncate mt-0.5">
                          {def.statSummary}
                        </div>
                      </div>
                    </TabletopCardShell>
                  ) : (
                    <div
                      className={`rounded-[10px] border-2 border-dashed p-2 min-h-[104px] flex flex-col items-center justify-center text-center transition-all ${
                        dropVis?.isHovered && dropVis.ok
                          ? 'border-purple-300 bg-purple-500/20 scale-[1.03]'
                          : dropVis?.ok
                            ? 'border-purple-300 bg-purple-500/12 animate-drop-zone-pulse'
                            : CARD_ROLE_STYLE.passive.slotEmpty
                      }`}
                    >
                      <span className="text-[9px] font-mono font-bold text-purple-300">P{idx + 1}</span>
                      <span className="text-[10px] font-semibold text-purple-200/90 mt-1">
                        {dropVis?.ok ? dropVis.actionLabel : '+ Passive'}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== ROW 3 (5 CARD SOCKETS): GEAR & PETS ==================== */}
      {showFullBoard && (
        <div
          className={`space-y-1 pt-1.5 border-t border-white/8 transition-opacity duration-150 ${
            heldKind && heldKind !== 'relic' && heldKind !== 'companion' ? 'opacity-30' : 'opacity-100'
          }`}
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Gear &amp; Pets
          </div>
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {row3Slots.map((slot, idx) => {
              if (slot.kind === 'locked') {
                return (
                  <div
                    key={`r3-lock-${idx}`}
                    title="Locked Relic/Companion Slot — Unlock every 3 rounds!"
                    className="rounded-[10px] border border-white/8 bg-[#090C13]/85 p-2 min-h-[104px] flex flex-col items-center justify-center gap-1 text-slate-600 select-none"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span className="text-[9px] font-mono">Locked</span>
                  </div>
                );
              }

              if (slot.kind === 'relic') {
                const item = slot.item;
                const relicArt = item ? getRelicArt(item) : null;
                const target: DropTarget = { kind: 'relic', slotIndex: slot.relicIdx };
                const dropVis = getDropZoneVisual(target);
                const fx = slotFx[`relic:${slot.relicIdx}`];
                const payload: DragPayload | null = item
                  ? { kind: 'relic', relic: item, fromSlot: slot.relicIdx }
                  : null;

                return (
                  <div
                    key={`r3-relic-${slot.relicIdx}`}
                    data-drop-kind="relic"
                    data-drop-index={slot.relicIdx}
                    onClick={() => {
                      if (payload) {
                        if (!editable) handleInspectCard(payload);
                        return;
                      }
                      handleBoardSlotTap(target, 'gear');
                    }}
                    onPointerDown={(e) => {
                      if (payload && editable) {
                        beginCardPointerDown(e, payload, () => handleInspectCard(payload));
                      }
                    }}
                    title={
                      item
                        ? `Relic: ${item.name} (${item.rarity}) — ${item.triggerText}`
                        : `Relic Slot ${slot.relicIdx + 1}: Drag a Relic card here`
                    }
                    className={`relative rounded-[11px] transition-all duration-150 ${
                      editable && item ? 'cursor-grab active:cursor-grabbing touch-none' : editable ? 'cursor-pointer' : ''
                    } ${
                      heldKind && heldKind !== 'relic'
                        ? 'opacity-30 scale-[0.97]'
                        : dropVis?.isHovered && dropVis.ok
                          ? 'scale-[1.05] z-20'
                          : dropVis?.ok
                            ? 'scale-[1.02] z-10'
                            : ''
                    }`}
                  >
                    {renderMagneticDropOverlay(dropVis, `R${slot.relicIdx + 1}`, 'orange')}
                    {item ? (
                      <TabletopCardShell
                        stackCount={1}
                        art={relicArt}
                        topBarClass={CARD_ROLE_STYLE.relic.topBar}
                        filigreeClass={CARD_ROLE_STYLE.relic.filigree}
                        foil={item.rarity === 'epic' || item.rarity === 'legendary'}
                        artTopLeft={
                          item.affinityPath ? (
                            <PathTopBadge
                              path={item.affinityPath}
                              size="mini"
                              slotLabel={`R${slot.relicIdx + 1}`}
                            />
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-[8px] font-mono font-bold text-orange-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                              <Gem className="w-2.5 h-2.5 shrink-0" />R{slot.relicIdx + 1}
                            </span>
                          )
                        }
                        artTopRight={
                          editable && onUnequipRelic ? (
                            <button
                              type="button"
                              data-no-drag="true"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundFx.cardPickup(1);
                                onUnequipRelic(item.id);
                              }}
                              aria-label={`Return ${item.name} to Deck`}
                              className="p-0.5 rounded bg-[#080C14]/80 hover:bg-rose-500/80 text-slate-300 hover:text-white cursor-pointer"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          ) : (
                            <span className="text-[8px] font-mono uppercase px-1 py-0.5 rounded bg-[#080C14]/80 text-orange-200">
                              {item.rarity.slice(0, 3)}
                            </span>
                          )
                        }
                        isSlamming={Boolean(fx)}
                        popLabel={fx?.label}
                        isStackUpgrade={fx?.isStackUpgrade}
                        isDraggingSource={Boolean(
                          dragState && payload && isSamePayload(dragState.payload, payload)
                        )}
                        borderClass={
                          dropVis?.isHovered && dropVis.ok
                            ? 'border-orange-200 ring-2 ring-orange-300/80'
                            : dropVis?.ok
                              ? 'border-orange-300 animate-drop-zone-pulse'
                              : item.isScrap
                                ? 'border-stone-600/85'
                                : CARD_ROLE_STYLE.relic.border
                        }
                        bgClass={item.isScrap ? 'bg-[#171514]' : CARD_ROLE_STYLE.relic.bg}
                      >
                        <div className="min-w-0">
                          <div
                            className={`font-display text-[11px] font-bold truncate leading-tight ${
                              item.isScrap ? 'text-stone-400' : RARITY_TEXT[item.rarity]
                            }`}
                          >
                            {item.name}
                          </div>
                          <div
                            className={`text-[9px] font-mono truncate mt-0.5 ${
                              item.isScrap ? 'text-stone-500' : 'text-orange-200/85'
                            }`}
                          >
                            {item.triggerTag}
                          </div>
                        </div>
                      </TabletopCardShell>
                    ) : (
                      <div
                        className={`rounded-[10px] border-2 border-dashed p-2 min-h-[104px] flex flex-col items-center justify-center text-center transition-all ${
                          dropVis?.isHovered && dropVis.ok
                            ? 'border-orange-300 bg-orange-500/20 scale-[1.03]'
                            : dropVis?.ok
                              ? 'border-orange-300 bg-orange-500/12 animate-drop-zone-pulse'
                              : CARD_ROLE_STYLE.relic.slotEmpty
                        }`}
                      >
                        <span className="text-[9px] font-mono font-bold text-orange-300">
                          R{slot.relicIdx + 1}
                        </span>
                        <span className="text-[10px] font-semibold text-orange-200/90 mt-1">
                          {dropVis?.ok ? dropVis.actionLabel : '+ Relic'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              }

              // Companion socket
              const comp = slot.item;
              const cDef = comp ? COMPANION_CATALOG[comp.id] : null;
              const compArt = comp ? getCompanionArt(comp.id) : null;
              const target: DropTarget = { kind: 'companion', slotIndex: slot.compIdx };
              const dropVis = getDropZoneVisual(target);
              const fx = slotFx[`companion:${slot.compIdx}`];
              const payload: DragPayload | null = comp
                ? { kind: 'companion', companion: comp, fromSlot: slot.compIdx }
                : null;

              return (
                <div
                  key={`r3-comp-${slot.compIdx}`}
                  data-drop-kind="companion"
                  data-drop-index={slot.compIdx}
                  onClick={() => {
                    if (payload) {
                      if (!editable) handleInspectCard(payload);
                      return;
                    }
                    handleBoardSlotTap(target, 'gear');
                  }}
                  onPointerDown={(e) => {
                    if (payload && editable) {
                      beginCardPointerDown(e, payload, () => handleInspectCard(payload));
                    }
                  }}
                  title={
                    comp && cDef
                      ? `Companion: ${cDef.name} R${comp.rank} — ${cDef.descriptionByRank(comp.rank)}`
                      : `Companion Slot ${slot.compIdx + 1}: Drag a Companion card here`
                  }
                  className={`relative rounded-[11px] transition-all duration-150 ${
                    editable && comp ? 'cursor-grab active:cursor-grabbing touch-none' : editable ? 'cursor-pointer' : ''
                  } ${
                    heldKind && heldKind !== 'companion'
                      ? 'opacity-30 scale-[0.97]'
                      : dropVis?.isHovered && dropVis.ok
                        ? 'scale-[1.05] z-20'
                        : dropVis?.ok
                          ? 'scale-[1.02] z-10'
                          : ''
                  }`}
                >
                  {renderMagneticDropOverlay(dropVis, `C${slot.compIdx + 1}`, 'emerald')}
                  {comp && cDef ? (
                    <TabletopCardShell
                      stackCount={comp.rank}
                      art={compArt}
                      topBarClass={CARD_ROLE_STYLE.companion.topBar}
                      filigreeClass={CARD_ROLE_STYLE.companion.filigree}
                      artTopLeft={
                        <span className="inline-flex items-center gap-0.5 text-[8px] font-mono font-bold text-emerald-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                          <PawPrint className="w-2.5 h-2.5 shrink-0" />C{slot.compIdx + 1}
                        </span>
                      }
                      artTopRight={
                        <div className="flex items-center gap-0.5">
                          <span className="text-[8px] font-mono font-extrabold px-1 py-0.5 rounded bg-[#07241B]/90 border border-emerald-300/50 text-emerald-100 tabular-nums">
                            R{comp.rank}
                          </span>
                          {editable && onRemoveCompanion && (
                            <button
                              type="button"
                              data-no-drag="true"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundFx.cardPickup(1);
                                onRemoveCompanion(slot.compIdx);
                              }}
                              aria-label={`Return ${cDef.name} to Deck`}
                              className="p-0.5 rounded bg-[#080C14]/80 hover:bg-rose-500/80 text-slate-300 hover:text-white cursor-pointer"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                      }
                      isSlamming={Boolean(fx)}
                      popLabel={fx?.label}
                      isStackUpgrade={fx?.isStackUpgrade}
                      isDraggingSource={Boolean(
                        dragState && payload && isSamePayload(dragState.payload, payload)
                      )}
                      backCardBorderClass={CARD_ROLE_STYLE.companion.backBorder}
                      borderClass={
                        dropVis?.isHovered && dropVis.ok
                          ? 'border-emerald-200 ring-2 ring-emerald-300/80'
                          : dropVis?.ok
                            ? 'border-emerald-300 animate-drop-zone-pulse'
                            : CARD_ROLE_STYLE.companion.border
                      }
                      bgClass={CARD_ROLE_STYLE.companion.bg}
                    >
                      <div className="min-w-0">
                        <div className="font-display text-[11px] font-bold text-emerald-100 truncate leading-tight">
                          {cDef.name}
                        </div>
                        <div className="text-[9px] font-mono text-emerald-200/85 truncate mt-0.5">
                          Every {cDef.cooldownTurns}t
                        </div>
                      </div>
                    </TabletopCardShell>
                  ) : (
                    <div
                      className={`rounded-[10px] border-2 border-dashed p-2 min-h-[104px] flex flex-col items-center justify-center text-center transition-all ${
                        dropVis?.isHovered && dropVis.ok
                          ? 'border-emerald-300 bg-emerald-500/20 scale-[1.03]'
                          : dropVis?.ok
                            ? 'border-emerald-300 bg-emerald-500/12 animate-drop-zone-pulse'
                            : CARD_ROLE_STYLE.companion.slotEmpty
                      }`}
                    >
                      <span className="text-[9px] font-mono font-bold text-emerald-300">
                        C{slot.compIdx + 1}
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-200/90 mt-1">
                        {dropVis?.ok ? dropVis.actionLabel : '+ Pet'}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

        </div>
      )}

      {/* ==================== DECK LAYER (SHOWN ONLY WHEN TOP 'DECK' BUTTON IS ACTIVE) ==================== */}
      {showDeckLayer && (
        <div data-drop-kind="deck_unequip" className="space-y-2">
          {/* Compact Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'all', label: `All (${totalDeckCards})` },
                { id: 'active', label: `Actives (${ownedCardEntries.length + 2})` },
                { id: 'prep_ult', label: `Prep/Ult (${availablePreps.length + availableUlts.length})` },
                { id: 'passive', label: `Passives (${ownedPassiveList.length})` },
                { id: 'gear', label: `Gear (${relicBag.length + ownedCompanions.length})` },
              ] as Array<{ id: DeckTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDeckTab(t.id)}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  deckTab === t.id
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/55'
                    : 'bg-[#0B0F18] text-slate-400 border border-white/8 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Deck Card Grid */}
          {(() => {
            const deckCardWrap =
              'cursor-grab active:cursor-grabbing touch-none transition-transform hover:-translate-y-1';

            const renderQuickEquipBtn = (payload: DragPayload, equippedLabel: string | null) =>
              equippedLabel ? (
                <span className="text-[8px] font-mono text-emerald-300 font-bold truncate">
                  {equippedLabel}
                </span>
              ) : (
                <button
                  type="button"
                  data-no-drag="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    quickEquipPayload(payload);
                  }}
                  className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-400 hover:text-slate-950 border border-amber-400/45 text-[8px] font-mono font-bold text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  + Slot
                </button>
              );

            return (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-1.5 sm:gap-2 pt-0.5">
                {/* --- ACTIVE SKILL CARDS (Owned Actives + Free Basic Attack & Wait) --- */}
                {(deckTab === 'all' || deckTab === 'active') && (
                  <>
                    {ownedCardEntries.map(({ cardId, stacks }) => {
                      const def = TURN_CARD_CATALOG[cardId];
                      const art = getTurnCardArt(cardId);
                      const onBoardIndices = normalized
                        .map((s, i) => (s?.cardId === cardId ? `A${i + 1}` : null))
                        .filter(Boolean);
                      const payload: DragPayload = { kind: 'active', cardId, stacks };
                      const isPicked = isSamePayload(selectedCard, payload);
                      const isDraggingThis = Boolean(
                        dragState && isSamePayload(dragState.payload, payload)
                      );

                      return (
                        <div
                          key={`deck-act-${cardId}`}
                          onPointerDown={(e) =>
                            beginCardPointerDown(e, payload, () => handleDeckCardTap(payload), 'deck')
                          }
                          title={`${def.name} (×${stacks} · CD ${def.cooldownTurns}) — ${def.descriptionByStacks(stacks)}`}
                          className={deckCardWrap}
                        >
                          <TabletopCardShell
                            stackCount={stacks}
                            art={art}
                            topBarClass={CARD_ROLE_STYLE.active.topBar}
                            filigreeClass={CARD_ROLE_STYLE.active.filigree}
                            foil={Boolean(def.highTier || stacks >= 3)}
                            artTopLeft={
                              <PathTopBadge path={def.path} size="mini" slotLabel="ACT" />
                            }
                            artTopRight={
                              <span className="flex items-center gap-0.5">
                                <span className="text-[8px] font-mono font-bold text-rose-100 bg-[#080C14]/85 px-1 py-0.5 rounded border border-rose-400/35">
                                  CD{def.cooldownTurns}
                                </span>
                                <span
                                  className={`text-[8px] font-mono font-extrabold px-1 py-0.5 rounded border ${
                                    stacks >= MAX_TURN_CARD_STACKS
                                      ? 'bg-amber-400/90 text-slate-950 border-amber-200'
                                      : stacks >= 2
                                        ? 'bg-emerald-500/85 text-slate-950 border-emerald-200'
                                        : 'bg-[#080C14]/85 text-slate-200 border-white/15'
                                  }`}
                                >
                                  ×{stacks}
                                </span>
                              </span>
                            }
                            isSelected={isPicked}
                            isDraggingSource={isDraggingThis}
                            backCardBorderClass={CARD_ROLE_STYLE.active.backBorder}
                            borderClass={CARD_ROLE_STYLE.active.border}
                            bgClass={CARD_ROLE_STYLE.active.bg}
                          >
                            <div className="min-w-0">
                              <div className="font-display text-[11px] font-bold text-slate-50 truncate leading-tight">
                                {def.name}
                              </div>
                              <div className="text-[9px] font-mono text-rose-200/85 truncate mt-0.5">
                                {def.shortTag(stacks)}
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-1 text-[8px] font-mono mt-1">
                              {renderQuickEquipBtn(
                                payload,
                                onBoardIndices.length > 0 ? `In ${onBoardIndices.join(',')}` : null
                              )}
                              <GripHorizontal className="w-3 h-3 text-slate-500 shrink-0" />
                            </div>
                          </TabletopCardShell>
                        </div>
                      );
                    })}

                    {/* Free Basic Attack & Free Wait & Focus Starter Cards */}
                    {(['basic_attack', 'wait_focus'] as const).map((freeId) => {
                      const freeDef = TURN_CARD_CATALOG[freeId];
                      const freeArt = getTurnCardArt(freeId);
                      const payload: DragPayload = { kind: 'active', cardId: freeId, stacks: 1 };
                      const isPicked = isSamePayload(selectedCard, payload);
                      const isDraggingThis = Boolean(
                        dragState && isSamePayload(dragState.payload, payload)
                      );
                      const isBasic = freeId === 'basic_attack';
                      return (
                        <div
                          key={`deck-act-${freeId}`}
                          onPointerDown={(e) =>
                            beginCardPointerDown(e, payload, () => handleDeckCardTap(payload), 'deck')
                          }
                          title={`${freeDef.name} — ${freeDef.descriptionByStacks(1)}`}
                          className={deckCardWrap}
                        >
                          <TabletopCardShell
                            stackCount={1}
                            art={freeArt}
                            topBarClass={CARD_ROLE_STYLE.free.topBar}
                            filigreeClass={CARD_ROLE_STYLE.free.filigree}
                            artTopLeft={
                              <span
                                className={`text-[8px] font-mono font-bold uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] ${
                                  isBasic ? 'text-slate-100' : 'text-emerald-300'
                                }`}
                              >
                                Free
                              </span>
                            }
                            artTopRight={
                              <span className="text-[8px] font-mono font-bold text-slate-200 bg-[#080C14]/85 px-1 py-0.5 rounded border border-white/15">
                                CD1
                              </span>
                            }
                            isSelected={isPicked}
                            isDraggingSource={isDraggingThis}
                            borderClass={CARD_ROLE_STYLE.free.border}
                            bgClass={CARD_ROLE_STYLE.free.bg}
                          >
                            <div className="min-w-0">
                              <div className="font-display text-[11px] font-bold text-slate-100 truncate leading-tight">
                                {freeDef.name}
                              </div>
                              <div className="text-[9px] font-mono text-slate-400 truncate mt-0.5">
                                {freeDef.shortTag(1)}
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-1 text-[8px] font-mono text-slate-500 mt-1">
                              {renderQuickEquipBtn(payload, null)}
                              <GripHorizontal className="w-3 h-3 text-slate-500 shrink-0" />
                            </div>
                          </TabletopCardShell>
                        </div>
                      );
                    })}
                  </>
                )}

                {/* --- PREPARATION & ULTIMATE CARDS --- */}
                {(deckTab === 'all' || deckTab === 'prep_ult') && classId !== 'monster' && (
                  <>
                    {availablePreps.map((pid) => {
                      const pDef = PREP_SKILL_CATALOG[pid];
                      if (!pDef) return null;
                      const prepArt = getPrepSkillArt(pid);
                      const isEquipped = effectivePrepId === pid;
                      const payload: DragPayload = { kind: 'prep', prepSkillId: pid };
                      return (
                        <div
                          key={`deck-prep-${pid}`}
                          onPointerDown={(e) =>
                            beginCardPointerDown(e, payload, () => handleDeckCardTap(payload), 'deck')
                          }
                          title={`Preparation: ${pDef.name} — ${pDef.description}`}
                          className={deckCardWrap}
                        >
                          <TabletopCardShell
                            stackCount={1}
                            art={prepArt}
                            topBarClass={CARD_ROLE_STYLE.prep.topBar}
                            filigreeClass={CARD_ROLE_STYLE.prep.filigree}
                            artTopLeft={
                              <PathTopBadge path={pDef.path} size="mini" slotLabel="PREP" />
                            }
                            artTopRight={
                              <span className="text-[8px] font-mono text-sky-100 bg-[#080C14]/85 px-1 py-0.5 rounded border border-sky-300/40">
                                START
                              </span>
                            }
                            isSelected={isSamePayload(selectedCard, payload)}
                            isDraggingSource={Boolean(
                              dragState && isSamePayload(dragState.payload, payload)
                            )}
                            borderClass={
                              isEquipped
                                ? 'border-sky-200 ring-1 ring-sky-300/60'
                                : CARD_ROLE_STYLE.prep.border
                            }
                            bgClass={CARD_ROLE_STYLE.prep.bg}
                          >
                            <div className="min-w-0">
                              <div className="font-display text-[11px] font-bold text-slate-50 truncate leading-tight">
                                {pDef.name}
                              </div>
                              <div className="text-[9px] font-mono text-sky-200/85 truncate mt-0.5">
                                {pDef.shortTag}
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-1 text-[8px] font-mono mt-1">
                              {renderQuickEquipBtn(payload, isEquipped ? 'In PREP' : null)}
                              <GripHorizontal className="w-3 h-3 text-slate-500 shrink-0" />
                            </div>
                          </TabletopCardShell>
                        </div>
                      );
                    })}

                    {availableUlts.map((uid) => {
                      const uDef = ULTIMATE_CHOICE_CATALOG[uid];
                      if (!uDef) return null;
                      const ultArt = getUltimateArt(uid);
                      const isEquipped = effectiveUltId === uid;
                      const payload: DragPayload = { kind: 'ultimate', ultimateId: uid };
                      return (
                        <div
                          key={`deck-ult-${uid}`}
                          onPointerDown={(e) =>
                            beginCardPointerDown(e, payload, () => handleDeckCardTap(payload), 'deck')
                          }
                          title={`Ultimate: ${uDef.name} — ${uDef.description}`}
                          className={deckCardWrap}
                        >
                          <TabletopCardShell
                            stackCount={1}
                            art={ultArt}
                            topBarClass={CARD_ROLE_STYLE.ultimate.topBar}
                            filigreeClass={CARD_ROLE_STYLE.ultimate.filigree}
                            foil
                            artTopLeft={
                              <PathTopBadge path={uDef.path} size="mini" slotLabel="ULT" />
                            }
                            artTopRight={
                              <span className="text-[8px] font-mono font-extrabold text-amber-200 bg-[#1B1206]/90 px-1 py-0.5 rounded border border-amber-300/50">
                                100
                              </span>
                            }
                            isSelected={isSamePayload(selectedCard, payload)}
                            isDraggingSource={Boolean(
                              dragState && isSamePayload(dragState.payload, payload)
                            )}
                            borderClass={
                              isEquipped
                                ? 'border-amber-200 ring-1 ring-amber-300/70'
                                : CARD_ROLE_STYLE.ultimate.border
                            }
                            bgClass={CARD_ROLE_STYLE.ultimate.bg}
                          >
                            <div className="min-w-0">
                              <div className="font-display text-[11px] font-bold text-amber-100 truncate leading-tight">
                                {uDef.name}
                              </div>
                              <div className="text-[9px] font-mono text-amber-200/85 truncate mt-0.5">
                                {uDef.shortTag}
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-1 text-[8px] font-mono mt-1">
                              {renderQuickEquipBtn(payload, isEquipped ? 'In ULT' : null)}
                              <GripHorizontal className="w-3 h-3 text-slate-500 shrink-0" />
                            </div>
                          </TabletopCardShell>
                        </div>
                      );
                    })}
                  </>
                )}

                {/* --- PASSIVE SKILL CARDS --- */}
                {(deckTab === 'all' || deckTab === 'passive') &&
                  ownedPassiveList.map(({ skillId, rank }) => {
                    const def = SKILL_CATALOG[skillId];
                    const passiveArt = getPassiveSkillArt(skillId);
                    const eqIdx = equippedPassives
                      .slice(0, unlockedPassiveSlots)
                      .findIndex((id) => id === skillId);
                    const payload: DragPayload = { kind: 'passive', skillId, rank };
                    return (
                      <div
                        key={`deck-pas-${skillId}`}
                        onPointerDown={(e) =>
                          beginCardPointerDown(e, payload, () => handleDeckCardTap(payload), 'deck')
                        }
                        title={`${def.name} R${rank} — ${def.descriptionByRank(rank)}`}
                        className={deckCardWrap}
                      >
                        <TabletopCardShell
                          stackCount={rank}
                          art={passiveArt}
                          topBarClass={CARD_ROLE_STYLE.passive.topBar}
                          filigreeClass={CARD_ROLE_STYLE.passive.filigree}
                          artTopLeft={
                            <PathTopBadge path={def.tree} size="mini" slotLabel="PAS" />
                          }
                          artTopRight={
                            <span className="text-[8px] font-mono font-extrabold px-1 py-0.5 rounded bg-[#161026]/90 border border-purple-300/50 text-purple-100">
                              R{rank}
                            </span>
                          }
                          isSelected={isSamePayload(selectedCard, payload)}
                          isDraggingSource={Boolean(
                            dragState && isSamePayload(dragState.payload, payload)
                          )}
                          backCardBorderClass={CARD_ROLE_STYLE.passive.backBorder}
                          borderClass={CARD_ROLE_STYLE.passive.border}
                          bgClass={CARD_ROLE_STYLE.passive.bg}
                        >
                          <div className="min-w-0">
                            <div className="font-display text-[11px] font-bold text-slate-50 truncate leading-tight">
                              {def.name}
                            </div>
                            <div className="text-[9px] font-mono text-purple-200/90 truncate mt-0.5">
                              {def.statSummary}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-1 text-[8px] font-mono mt-1">
                            {renderQuickEquipBtn(payload, eqIdx >= 0 ? `In P${eqIdx + 1}` : null)}
                            <GripHorizontal className="w-3 h-3 text-slate-500 shrink-0" />
                          </div>
                        </TabletopCardShell>
                      </div>
                    );
                  })}

                {/* --- SPARE RELIC & COMPANION CARDS --- */}
                {(deckTab === 'all' || deckTab === 'gear') && (
                  <>
                    {relicBag.map((item) => {
                      const relicArt = getRelicArt(item);
                      const payload: DragPayload = { kind: 'relic', relic: item };
                      return (
                        <div
                          key={`deck-rel-${item.id}`}
                          onPointerDown={(e) =>
                            beginCardPointerDown(e, payload, () => handleDeckCardTap(payload), 'deck')
                          }
                          title={`${item.name} (${item.isScrap ? 'Trash Scrap' : item.rarity}) — ${formatBonusLine(item.bonus)} · ${item.triggerText}`}
                          className={deckCardWrap}
                        >
                          <TabletopCardShell
                            stackCount={1}
                            art={relicArt}
                            topBarClass={item.isScrap ? 'bg-stone-600/80' : CARD_ROLE_STYLE.relic.topBar}
                            filigreeClass={item.isScrap ? 'text-stone-500/60' : CARD_ROLE_STYLE.relic.filigree}
                            foil={!item.isScrap && (item.rarity === 'epic' || item.rarity === 'legendary')}
                            artTopLeft={
                              item.isScrap ? (
                                <span className="inline-flex items-center gap-0.5 text-[8px] font-mono text-stone-300 font-bold uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                                  SCRAP
                                </span>
                              ) : item.affinityPath ? (
                                <PathTopBadge path={item.affinityPath} size="mini" slotLabel="REL" />
                              ) : (
                                <span className="inline-flex items-center gap-0.5 text-[8px] font-mono text-orange-200 font-bold uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                                  <Gem className="w-2.5 h-2.5" /> Relic
                                </span>
                              )
                            }
                            artTopRight={
                              <span
                                className={`text-[8px] font-mono uppercase px-1 py-0.5 rounded bg-[#080C14]/85 border ${
                                  item.isScrap
                                    ? 'border-stone-500/50 text-stone-400'
                                    : 'border-orange-300/40 text-orange-200'
                                }`}
                              >
                                {item.isScrap ? 'JUNK' : item.rarity.slice(0, 3)}
                              </span>
                            }
                            isSelected={isSamePayload(selectedCard, payload)}
                            isDraggingSource={Boolean(
                              dragState && isSamePayload(dragState.payload, payload)
                            )}
                            borderClass={item.isScrap ? 'border-stone-600/80' : CARD_ROLE_STYLE.relic.border}
                            bgClass={item.isScrap ? 'bg-[#171514]' : CARD_ROLE_STYLE.relic.bg}
                          >
                            <div className="min-w-0">
                              <div
                                className={`font-display text-[11px] font-bold truncate leading-tight ${
                                  item.isScrap ? 'text-stone-400' : RARITY_TEXT[item.rarity]
                                }`}
                              >
                                {item.name}
                              </div>
                              <div
                                className={`text-[9px] font-mono truncate mt-0.5 ${
                                  item.isScrap ? 'text-stone-500' : 'text-orange-200/85'
                                }`}
                              >
                                {formatBonusLine(item.bonus)}
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-1 text-[8px] font-mono mt-1">
                              {renderQuickEquipBtn(payload, null)}
                              <GripHorizontal className="w-3 h-3 text-slate-500 shrink-0" />
                            </div>
                          </TabletopCardShell>
                        </div>
                      );
                    })}

                    {ownedCompanions.map((comp) => {
                      const cDef = COMPANION_CATALOG[comp.id];
                      const compArt = getCompanionArt(comp.id);
                      const eqIdx = companions.findIndex((c) => c.id === comp.id);
                      const payload: DragPayload = { kind: 'companion', companion: comp };
                      return (
                        <div
                          key={`deck-comp-${comp.id}`}
                          onPointerDown={(e) =>
                            beginCardPointerDown(e, payload, () => handleDeckCardTap(payload), 'deck')
                          }
                          title={`${cDef.name} R${comp.rank} — ${cDef.descriptionByRank(comp.rank)}`}
                          className={deckCardWrap}
                        >
                          <TabletopCardShell
                            stackCount={comp.rank}
                            art={compArt}
                            topBarClass={CARD_ROLE_STYLE.companion.topBar}
                            filigreeClass={CARD_ROLE_STYLE.companion.filigree}
                            artTopLeft={
                              <span className="inline-flex items-center gap-0.5 text-[8px] font-mono text-emerald-200 font-bold uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                                <PawPrint className="w-2.5 h-2.5" /> Pet
                              </span>
                            }
                            artTopRight={
                              <span className="text-[8px] font-mono font-extrabold px-1 py-0.5 rounded bg-[#07241B]/90 border border-emerald-300/50 text-emerald-100">
                                R{comp.rank}
                              </span>
                            }
                            isSelected={isSamePayload(selectedCard, payload)}
                            isDraggingSource={Boolean(
                              dragState && isSamePayload(dragState.payload, payload)
                            )}
                            backCardBorderClass={CARD_ROLE_STYLE.companion.backBorder}
                            borderClass={CARD_ROLE_STYLE.companion.border}
                            bgClass={CARD_ROLE_STYLE.companion.bg}
                          >
                            <div className="min-w-0">
                              <div className="font-display text-[11px] font-bold text-emerald-100 truncate leading-tight">
                                {cDef.name}
                              </div>
                              <div className="text-[9px] font-mono text-emerald-200/85 truncate mt-0.5">
                                Every {cDef.cooldownTurns}t
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-1 text-[8px] font-mono mt-1">
                              {renderQuickEquipBtn(payload, eqIdx >= 0 ? `In C${eqIdx + 1}` : null)}
                              <GripHorizontal className="w-3 h-3 text-slate-500 shrink-0" />
                            </div>
                          </TabletopCardShell>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Floating Unplaced Card Hand Overlay (stays in view until placed — zero scrolling!) */}
      {renderFloatingHandOverlay()}

      {/* Floating Target Slots Popup (shows ONLY when picking from Your Skill Deck below) */}
      {renderFloatingTargetOverlay()}

      {/* Card Info Inspector Modal (opens on quick click/tap of any card) */}
      {inspectedCard &&
        typeof document !== 'undefined' &&
        (() => {
          const p = inspectedCard;
          let title = '';
          let roleLabel = '';
          let roleKey: CardRoleKey = 'active';
          let art: CardVisualSpec | null = null;
          let path: BuildPathId | null = null;
          let primaryDesc = '';
          let secondaryDesc = '';
          let metaLine = '';
          let statusLine = '';
          let canQuickEquip = false;
          let canRemoveFromBoard = false;

          if (p.kind === 'prep') {
            const def = PREP_SKILL_CATALOG[p.prepSkillId];
            title = def.name;
            roleLabel = 'Preparation · Start of Battle';
            roleKey = 'prep';
            art = getPrepSkillArt(p.prepSkillId);
            path = def.path;
            primaryDesc = def.description;
            secondaryDesc = def.shortTag;
            metaLine = 'Triggers automatically before Turn 1';
            const isEq = effectivePrepId === p.prepSkillId;
            statusLine = isEq ? 'Equipped in Preparation Slot' : 'Unplaced in Deck';
            canQuickEquip = !isEq;
          } else if (p.kind === 'active') {
            const def = TURN_CARD_CATALOG[p.cardId];
            const isWait = p.cardId === 'wait_focus';
            title = def.name;
            roleLabel = isWait ? 'Free Stance Card' : 'Active Combat Skill';
            roleKey = isWait ? 'free' : 'active';
            art = getTurnCardArt(p.cardId);
            path = def.path;
            primaryDesc = def.descriptionByStacks(p.stacks);
            const isAff = !isWait && hasClassAffinity(classId, p.cardId);
            secondaryDesc = isAff
              ? 'Hero Affinity Bonus active (+15% potency).'
              : def.shortTag(p.stacks);
            metaLine = isWait
              ? `CD ${def.cooldownTurns}t · Free Basic Card`
              : `Rank ×${p.stacks}/${MAX_TURN_CARD_STACKS} · CD ${def.cooldownTurns}t`;
            if (p.fromSlot !== undefined) {
              statusLine = `Equipped in Active Slot A${p.fromSlot + 1}`;
              canRemoveFromBoard = true;
            } else {
              const eqIdx = normalized.findIndex((s) => s?.cardId === p.cardId);
              statusLine =
                eqIdx >= 0 ? `Equipped in Active Slot A${eqIdx + 1}` : 'Unplaced in Deck';
              canQuickEquip = eqIdx < 0 || isWait;
            }
          } else if (p.kind === 'ultimate') {
            const def = ULTIMATE_CHOICE_CATALOG[p.ultimateId];
            title = getUltimateDisplayName(classId, p.ultimateId);
            roleLabel = 'Ultimate Finisher · 100 Energy';
            roleKey = 'ultimate';
            art = getUltimateArt(p.ultimateId);
            path = def.path;
            primaryDesc = def.description;
            secondaryDesc = def.shortTag;
            metaLine = 'Unleashes automatically at 100 Ultimate Energy';
            const isEq = effectiveUltId === p.ultimateId;
            statusLine = isEq ? 'Equipped in Ultimate Slot' : 'Unplaced in Deck';
            canQuickEquip = !isEq;
          } else if (p.kind === 'passive') {
            const def = SKILL_CATALOG[p.skillId];
            title = def.name;
            roleLabel = 'Passive Aura · Row 2';
            roleKey = 'passive';
            art = getPassiveSkillArt(p.skillId);
            path = def.tree;
            primaryDesc = def.descriptionByRank(p.rank);
            secondaryDesc = def.statSummary;
            metaLine = `Rank ${p.rank}/${def.maxRank} · ${def.tree.toUpperCase()} Path`;
            if (p.fromSlot !== undefined) {
              statusLine = `Equipped in Passive Slot P${p.fromSlot + 1}`;
              canRemoveFromBoard = true;
            } else {
              const eqIdx = equippedPassives.indexOf(p.skillId);
              statusLine =
                eqIdx >= 0 ? `Equipped in Passive Slot P${eqIdx + 1}` : 'Unplaced in Deck';
              canQuickEquip = eqIdx < 0;
            }
          } else if (p.kind === 'relic') {
            const item = p.relic;
            title = item.name;
            roleLabel = `Relic · ${item.rarity.toUpperCase()}`;
            roleKey = 'relic';
            art = getRelicArt(item);
            primaryDesc = item.triggerText || 'Grants permanent combat attributes while socketed.';
            secondaryDesc = formatBonusLine(item.bonus);
            metaLine = `Tier ${item.rarity.toUpperCase()} Artifact`;
            if (p.fromSlot !== undefined) {
              statusLine = `Equipped in Relic Slot R${p.fromSlot + 1}`;
              canRemoveFromBoard = true;
            } else {
              const eqIdx = equippedRelics.findIndex((r) => r.id === item.id);
              statusLine = eqIdx >= 0 ? `Equipped in Relic Slot R${eqIdx + 1}` : 'In Relic Bag';
              canQuickEquip = eqIdx < 0;
            }
          } else {
            const comp = p.companion;
            const cDef = COMPANION_CATALOG[comp.id];
            title = cDef.name;
            roleLabel = `Companion · ${cDef.theme}`;
            roleKey = 'companion';
            art = getCompanionArt(comp.id);
            primaryDesc = cDef.descriptionByRank(comp.rank);
            secondaryDesc = cDef.role;
            metaLine = `Rank ${comp.rank} · Acts every ${cDef.cooldownTurns}t`;
            if (p.fromSlot !== undefined) {
              statusLine = `Equipped in Companion Slot C${p.fromSlot + 1}`;
              canRemoveFromBoard = true;
            } else {
              const eqIdx = companions.findIndex((c) => c.id === comp.id);
              statusLine =
                eqIdx >= 0 ? `Equipped in Companion Slot C${eqIdx + 1}` : 'In Companion Roster';
              canQuickEquip = eqIdx < 0;
            }
          }

          const roleStyle = CARD_ROLE_STYLE[roleKey];
          const pathMeta = path ? TREE_STYLE[path] : null;
          const pathLabel = path ? `${path.charAt(0).toUpperCase()}${path.slice(1)} Path` : null;

          const handleRemoveInspected = () => {
            if (p.kind === 'active' && p.fromSlot !== undefined) {
              onRemoveSlot?.(p.fromSlot);
            } else if (p.kind === 'passive' && p.fromSlot !== undefined) {
              onRemovePassive?.(p.fromSlot);
            } else if (p.kind === 'relic' && p.fromSlot !== undefined) {
              onUnequipRelic?.(p.relic.id);
            } else if (p.kind === 'companion' && p.fromSlot !== undefined) {
              onRemoveCompanion?.(p.fromSlot);
            }
            soundFx.cardHover();
            setInspectedCard(null);
          };

          return createPortal(
            <div
              className="fixed inset-0 z-[9200] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setInspectedCard(null)}
            >
              <div
                className={`w-full max-w-md rounded-2xl border-2 bg-[#0D1322] shadow-[0_24px_64px_rgba(0,0,0,0.92)] overflow-hidden ${roleStyle.border}`}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Artwork Banner */}
                <div className="relative h-32 w-full bg-[#090D16] overflow-hidden border-b border-white/10">
                  {art && (
                    <CardArtBanner
                      art={art}
                      size="big"
                      className="h-full"
                      topLeft={
                        path ? (
                          <PathTopBadge path={path} size="compact" slotLabel={roleLabel.split(' · ')[0]} />
                        ) : (
                          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-100 bg-black/65 px-2 py-0.5 rounded border border-white/15">
                            {roleLabel}
                          </span>
                        )
                      }
                      topRight={
                        <button
                          type="button"
                          onClick={() => setInspectedCard(null)}
                          aria-label="Close card info"
                          className="w-8 h-8 rounded-lg bg-black/70 hover:bg-black/90 border border-white/20 text-slate-200 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      }
                    />
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0D1322] to-transparent" />
                </div>

                {/* Card Details Body */}
                <div className="p-4 space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-slate-50 leading-tight">
                        {title}
                      </h3>
                      {pathMeta && pathLabel && (
                        <span className={`text-[11px] font-semibold shrink-0 ${pathMeta.text}`}>
                          {pathLabel}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>{roleLabel}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-amber-300/90">{metaLine}</span>
                    </div>
                  </div>

                  {/* Complete Effect Text */}
                  <div className="rounded-xl bg-[#080C15] border border-white/10 p-3 space-y-1.5">
                    <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                      {primaryDesc}
                    </p>
                    {secondaryDesc && secondaryDesc !== primaryDesc && (
                      <p className="text-[11px] font-mono text-amber-200/90">{secondaryDesc}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      Status:{' '}
                      <strong className="text-slate-200 font-semibold">{statusLine}</strong>
                    </span>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
                    {editable ? (
                      <span className="text-[10px] text-slate-400">
                        Hold &amp; drag card to place in a specific slot
                      </span>
                    ) : (
                      <span />
                    )}
                    <div className="flex items-center gap-2 ml-auto">
                      {editable && canQuickEquip && (
                        <button
                          type="button"
                          onClick={() => {
                            quickEquipPayload(p);
                            setInspectedCard(null);
                          }}
                          className="px-3.5 py-2 min-h-[36px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap transition-colors"
                        >
                          Equip to Board
                        </button>
                      )}
                      {editable && canRemoveFromBoard && (
                        <button
                          type="button"
                          onClick={handleRemoveInspected}
                          className="px-3 py-2 min-h-[36px] rounded-lg bg-rose-950/60 hover:bg-rose-900/75 border border-rose-400/40 text-rose-200 font-semibold text-xs cursor-pointer whitespace-nowrap transition-colors"
                        >
                          Return to Deck
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setInspectedCard(null)}
                        className="px-3 py-2 min-h-[36px] rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap transition-colors"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>,
            document.body
          );
        })()}

      {/* Floating dragged card portal with trailing fanned stack layers */}
      {renderDragGhost()}
    </section>
  );
}
