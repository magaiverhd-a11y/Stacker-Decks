import { FastForward, Layers, ScrollText } from 'lucide-react';
import {
  COMPANION_CATALOG,
  getDefaultPrepSkill,
  getDefaultUltimateId,
  MAX_TURN_SLOTS,
  PREP_SKILL_CATALOG,
  SKILL_CATALOG,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
} from '../shared/gameData';
import {
  BuildPathId,
  CombatantSnapshot,
  CombatEvent,
  PrepSkillId,
  SkillId,
  TurnCardId,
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
} from './CardArtwork';

export type BattleCardFxMode = 'combo' | 'action_panel' | 'mini_card' | 'off';

const STORAGE_KEY = 'crownfall_battle_card_fx_v3';

export const BATTLE_CARD_FX_LABELS: Record<BattleCardFxMode, string> = {
  combo: 'Panel + Cards',
  action_panel: 'Panel',
  mini_card: 'Mini Cards',
  off: 'Off',
};

export function readBattleCardFxMode(): BattleCardFxMode {
  if (typeof window === 'undefined') return 'combo';
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === 'combo' || saved === 'action_panel' || saved === 'mini_card' || saved === 'off') {
    return saved;
  }
  return 'combo';
}

export function cycleBattleCardFxMode(current: BattleCardFxMode): BattleCardFxMode {
  const next: BattleCardFxMode =
    current === 'combo'
      ? 'action_panel'
      : current === 'action_panel'
        ? 'mini_card'
        : current === 'mini_card'
          ? 'off'
          : 'combo';
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, next);
  }
  return next;
}

export type ActionSlotKey = 'prep' | 'slot_0' | 'slot_1' | 'slot_2' | 'ult' | 'extra';

export interface ActiveBattleCardDisplay {
  id: number;
  side: 'left' | 'right';
  actorName: string;
  name: string;
  slotKey: ActionSlotKey;
  roleKey: CardRoleKey;
  roleLabel: string;
  art: CardVisualSpec;
  path: BuildPathId | null;
  badgeRight: string;
  impactLine: string;
  impactTone: 'dmg' | 'crit' | 'shield' | 'heal' | 'ult' | 'neutral';
  isFoil?: boolean;
}

function computeImpactCallout(ev: CombatEvent): {
  impactLine: string;
  impactTone: ActiveBattleCardDisplay['impactTone'];
} {
  if (ev.type === 'ultimate' && ev.damage > 0) {
    return { impactLine: `-${ev.damage}`, impactTone: 'ult' };
  }
  if (ev.type === 'crit' && ev.damage > 0) {
    return { impactLine: `-${ev.damage}!`, impactTone: 'crit' };
  }
  if (ev.damage > 0) {
    return { impactLine: `-${ev.damage}`, impactTone: 'dmg' };
  }
  if (ev.shieldGained && ev.shieldGained > 0) {
    return { impactLine: `+${ev.shieldGained}`, impactTone: 'shield' };
  }
  if (ev.healGained && ev.healGained > 0) {
    return { impactLine: `+${ev.healGained}`, impactTone: 'heal' };
  }
  return { impactLine: 'ACT', impactTone: 'neutral' };
}

export function resolveBattleCardFromEvent(
  ev: CombatEvent,
  actorSnap: CombatantSnapshot,
  seqId: number
): ActiveBattleCardDisplay | null {
  if (
    ev.type === 'ko' ||
    ev.type === 'fatigue' ||
    ev.type === 'burn' ||
    ev.type === 'poison' ||
    ev.type === 'matchup'
  ) {
    return null;
  }

  const label = ev.skillLabel ?? '';
  const { impactLine, impactTone } = computeImpactCallout(ev);

  // 1. Preparation Skill (start of battle)
  if (label.startsWith('Prep:')) {
    const cleanName = label.replace(/^Prep:\s*/i, '').trim().toLowerCase();
    let prepId: PrepSkillId | null = actorSnap.prepSkillId ?? null;
    if (!prepId || PREP_SKILL_CATALOG[prepId]?.name.toLowerCase() !== cleanName) {
      const matched = (Object.keys(PREP_SKILL_CATALOG) as PrepSkillId[]).find(
        (id) => PREP_SKILL_CATALOG[id].name.toLowerCase() === cleanName
      );
      if (matched) prepId = matched;
    }
    if (prepId) {
      const def = PREP_SKILL_CATALOG[prepId];
      return {
        id: seqId,
        side: ev.actorSide,
        actorName: actorSnap.name,
        name: def.name,
        slotKey: 'prep',
        roleKey: 'prep',
        roleLabel: 'PREP',
        art: getPrepSkillArt(prepId),
        path: def.path,
        badgeRight: 'PREP',
        impactLine: impactTone === 'neutral' ? 'READY' : impactLine,
        impactTone,
      };
    }
  }

  // 2. Ultimate Finisher
  if (ev.type === 'ultimate') {
    const ultId =
      actorSnap.ultimateId ??
      (actorSnap.classId !== 'monster' ? getDefaultUltimateId(actorSnap.classId) : null);
    if (ultId) {
      const def = ULTIMATE_CHOICE_CATALOG[ultId];
      return {
        id: seqId,
        side: ev.actorSide,
        actorName: actorSnap.name,
        name: actorSnap.ultimateName || def.name,
        slotKey: 'ult',
        roleKey: 'ultimate',
        roleLabel: 'ULT',
        art: getUltimateArt(ultId),
        path: def.path,
        badgeRight: 'ULT',
        impactLine,
        impactTone: 'ult',
        isFoil: true,
      };
    }
  }

  // 3. Active Turn Slot Card
  if (ev.slotIndex !== undefined && actorSnap.turnSlots?.[ev.slotIndex]) {
    const entry = actorSnap.turnSlots[ev.slotIndex];
    if (entry) {
      const def = TURN_CARD_CATALOG[entry.cardId];
      const isWait = entry.cardId === 'wait_focus';
      const slotKey: ActionSlotKey =
        ev.slotIndex === 0 ? 'slot_0' : ev.slotIndex === 1 ? 'slot_1' : 'slot_2';
      return {
        id: seqId,
        side: ev.actorSide,
        actorName: actorSnap.name,
        name: def.name,
        slotKey,
        roleKey: isWait ? 'free' : 'active',
        roleLabel: `A${ev.slotIndex + 1}`,
        art: getTurnCardArt(entry.cardId),
        path: def.path,
        badgeRight: isWait ? 'WAIT' : `×${entry.stacks}`,
        impactLine,
        impactTone,
        isFoil: entry.stacks >= 2,
      };
    }
  }

  // 4. Companion Action
  if (ev.type === 'companion') {
    const pool =
      actorSnap.companions && actorSnap.companions.length > 0
        ? actorSnap.companions
        : actorSnap.companion
          ? [actorSnap.companion]
          : [];
    const lowerLabel = label.toLowerCase();
    const matched =
      pool.find((c) => lowerLabel.includes(COMPANION_CATALOG[c.id].name.toLowerCase())) ?? pool[0];
    if (matched) {
      const cDef = COMPANION_CATALOG[matched.id];
      return {
        id: seqId,
        side: ev.actorSide,
        actorName: actorSnap.name,
        name: cDef.name,
        slotKey: 'extra',
        roleKey: 'companion',
        roleLabel: 'PET',
        art: getCompanionArt(matched.id),
        path: null,
        badgeRight: `R${matched.rank}`,
        impactLine,
        impactTone,
      };
    }
  }

  // 5. Relic Proc
  if (ev.type === 'relic' || label.startsWith('Relic:')) {
    const cleanName = label.replace(/^Relic:\s*/i, '').toLowerCase();
    const relics = actorSnap.equippedRelics ?? [];
    const matched =
      relics.find((r) => cleanName.includes(r.name.toLowerCase())) ?? relics[0];
    if (matched) {
      return {
        id: seqId,
        side: ev.actorSide,
        actorName: actorSnap.name,
        name: matched.name,
        slotKey: 'extra',
        roleKey: 'relic',
        roleLabel: 'RELIC',
        art: getRelicArt(matched),
        path: null,
        badgeRight: matched.rarity.slice(0, 3).toUpperCase(),
        impactLine,
        impactTone,
        isFoil: matched.rarity === 'legendary' || matched.rarity === 'epic',
      };
    }
  }

  // 6. Passive Skill Proc
  if (label.startsWith('Passive:')) {
    const cleanName = label.replace(/^Passive:\s*/i, '').trim().toLowerCase();
    const matchedId = (Object.keys(SKILL_CATALOG) as SkillId[]).find(
      (id) => SKILL_CATALOG[id].name.toLowerCase() === cleanName
    );
    if (matchedId) {
      const def = SKILL_CATALOG[matchedId];
      const owned = actorSnap.skills?.find((s) => s.id === matchedId);
      const rank = owned?.rank ?? 1;
      return {
        id: seqId,
        side: ev.actorSide,
        actorName: actorSnap.name,
        name: def.name,
        slotKey: 'extra',
        roleKey: 'passive',
        roleLabel: 'PAS',
        art: getPassiveSkillArt(matchedId),
        path: def.tree,
        badgeRight: `R${rank}`,
        impactLine,
        impactTone,
      };
    }
  }

  // 7. Active Card matched by skillLabel
  if (label) {
    const lowerLabel = label.toLowerCase();
    const matchedTurnId = (Object.keys(TURN_CARD_CATALOG) as TurnCardId[]).find((id) =>
      lowerLabel.includes(TURN_CARD_CATALOG[id].name.toLowerCase())
    );
    if (matchedTurnId) {
      const def = TURN_CARD_CATALOG[matchedTurnId];
      const slotIdx = actorSnap.turnSlots?.findIndex((s) => s?.cardId === matchedTurnId) ?? -1;
      const stacks = (slotIdx >= 0 ? actorSnap.turnSlots?.[slotIdx]?.stacks : 1) ?? 1;
      const slotKey: ActionSlotKey =
        slotIdx === 0 ? 'slot_0' : slotIdx === 1 ? 'slot_1' : slotIdx === 2 ? 'slot_2' : 'extra';
      return {
        id: seqId,
        side: ev.actorSide,
        actorName: actorSnap.name,
        name: def.name,
        slotKey,
        roleKey: matchedTurnId === 'wait_focus' ? 'free' : 'active',
        roleLabel: slotIdx >= 0 ? `A${slotIdx + 1}` : 'SKILL',
        art: getTurnCardArt(matchedTurnId),
        path: def.path,
        badgeRight: matchedTurnId === 'wait_focus' ? 'WAIT' : `×${stacks}`,
        impactLine,
        impactTone,
        isFoil: stacks >= 2,
      };
    }
  }

  return null;
}

const IMPACT_TONE_CLASS: Record<ActiveBattleCardDisplay['impactTone'], string> = {
  dmg: 'bg-rose-950/95 text-rose-200 border-rose-400/60',
  crit: 'bg-amber-400 text-slate-950 border-amber-100 font-black',
  shield: 'bg-sky-950/95 text-sky-200 border-sky-400/60',
  heal: 'bg-emerald-950/95 text-emerald-200 border-emerald-400/60',
  ult: 'bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-slate-950 border-amber-100 font-black',
  neutral: 'bg-slate-900/95 text-slate-200 border-white/25',
};

interface OrderIconItem {
  slotKey: ActionSlotKey;
  code: string;
  name: string;
  roleKey: CardRoleKey;
  art: CardVisualSpec;
}

function buildFighterActionOrder(snap: CombatantSnapshot): OrderIconItem[] {
  if (snap.classId === 'monster') return [];
  const items: OrderIconItem[] = [];

  const prepId = snap.prepSkillId ?? getDefaultPrepSkill(snap.classId);
  if (prepId && PREP_SKILL_CATALOG[prepId]) {
    items.push({
      slotKey: 'prep',
      code: 'P',
      name: PREP_SKILL_CATALOG[prepId].name,
      roleKey: 'prep',
      art: getPrepSkillArt(prepId),
    });
  }

  for (let i = 0; i < MAX_TURN_SLOTS; i++) {
    const entry = snap.turnSlots?.[i];
    if (entry && TURN_CARD_CATALOG[entry.cardId]) {
      const def = TURN_CARD_CATALOG[entry.cardId];
      items.push({
        slotKey: i === 0 ? 'slot_0' : i === 1 ? 'slot_1' : 'slot_2',
        code: `${i + 1}`,
        name: def.name,
        roleKey: entry.cardId === 'wait_focus' ? 'free' : 'active',
        art: getTurnCardArt(entry.cardId),
      });
    }
  }

  const ultId = snap.ultimateId ?? getDefaultUltimateId(snap.classId);
  if (ultId && ULTIMATE_CHOICE_CATALOG[ultId]) {
    items.push({
      slotKey: 'ult',
      code: 'U',
      name: snap.ultimateName || ULTIMATE_CHOICE_CATALOG[ultId].name,
      roleKey: 'ultimate',
      art: getUltimateArt(ultId),
    });
  }

  return items;
}

/**
 * Dedicated Action Panel Strip (sits in its own layer outside the combat canvas):
 * Shows the fighter's skill order (Prep -> 1 -> 2 -> 3 -> Ult) as miniature card-art icons.
 * When any skill activates, its icon grows slightly and emits a growing, fading card-art pulse!
 */
function FighterActionPanelStrip({
  snap,
  side,
  activeCard,
  isPhone,
  compact,
}: {
  snap: CombatantSnapshot;
  side: 'left' | 'right';
  activeCard: ActiveBattleCardDisplay | null;
  isPhone: boolean;
  compact: boolean;
}) {
  const orderIcons = buildFighterActionOrder(snap);
  const isLeft = side === 'left';
  const showExtraBurst = Boolean(activeCard && activeCard.slotKey === 'extra');

  if (orderIcons.length === 0 && !showExtraBurst) {
    return <div className="min-w-[1px]" />;
  }

  const tileSize = isPhone
    ? 'w-[24px] h-[30px]'
    : compact
      ? 'w-[30px] h-[36px]'
      : 'w-[34px] h-[42px]';

  return (
    <div
      className={`relative flex items-center gap-1 min-w-0 ${
        isLeft ? 'flex-row justify-start' : 'flex-row-reverse justify-start'
      }`}
    >
      {/* Skill Order Icon Strip */}
      {orderIcons.length > 0 && (
        <div
          className={`flex items-center ${
            isPhone ? 'gap-0.5' : 'gap-1'
          }`}
        >
          {orderIcons.map((item) => {
            const isFiring = Boolean(activeCard && activeCard.slotKey === item.slotKey);
            const roleStyle = CARD_ROLE_STYLE[item.roleKey];

            return (
              <div key={item.slotKey} className="relative">
                {/* Base Miniature Skill Order Icon */}
                <div
                  title={item.name}
                  className={`relative rounded-[6px] border overflow-hidden transition-all duration-200 ${tileSize} ${
                    isFiring
                      ? `${roleStyle.border} scale-[1.16] -translate-y-0.5 ring-1 ring-amber-300/90 shadow-[0_0_12px_rgba(251,191,36,0.65)] opacity-100`
                      : `${roleStyle.border} opacity-70`
                  }`}
                >
                  <CardArtBanner art={item.art} size="mini" className="h-full" />
                  <span
                    className={`absolute bottom-0 inset-x-0 text-center font-mono font-extrabold leading-none bg-black/80 text-slate-100 ${
                      isPhone ? 'text-[7px] py-[1px]' : 'text-[8px] py-[1.5px]'
                    }`}
                  >
                    {item.code}
                  </span>
                </div>

                {/* Growing & Fading Activation Ghost popping cleanly above the Action Panel layer */}
                {isFiring && activeCard && (
                  <div
                    key={activeCard.id}
                    className={`pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 z-40 animate-action-icon-fire ${
                      isPhone ? 'w-[30px]' : compact ? 'w-[36px]' : 'w-[42px]'
                    }`}
                  >
                    <div
                      className={`rounded-[7px] border-2 overflow-hidden shadow-[0_0_18px_rgba(251,191,36,0.8)] ${roleStyle.border} bg-[#080C15]`}
                    >
                      <div className={isPhone ? 'h-[26px]' : compact ? 'h-[32px]' : 'h-[38px]'}>
                        <CardArtBanner art={activeCard.art} size="mini" className="h-full" />
                      </div>
                      <div
                        className={`text-center font-mono font-extrabold leading-tight px-0.5 py-[1px] border-t tabular-nums truncate ${
                          isPhone ? 'text-[7px]' : 'text-[8px]'
                        } ${IMPACT_TONE_CLASS[activeCard.impactTone]}`}
                      >
                        {activeCard.impactLine}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bonus Proc Ghost Icon (Relic / Passive / Companion growing & fading beside the strip) */}
      {showExtraBurst && activeCard && (
        <div
          key={activeCard.id}
          className={`pointer-events-none z-40 animate-action-icon-fire shrink-0 ${
            isPhone ? 'w-[28px]' : compact ? 'w-[34px]' : 'w-[40px]'
          }`}
        >
          <div
            className={`rounded-[7px] border-2 overflow-hidden shadow-[0_0_18px_rgba(251,191,36,0.75)] ${
              CARD_ROLE_STYLE[activeCard.roleKey].border
            } bg-[#080C15]`}
          >
            <div className={isPhone ? 'h-[24px]' : compact ? 'h-[30px]' : 'h-[36px]'}>
              <CardArtBanner art={activeCard.art} size="mini" className="h-full" />
            </div>
            <div
              className={`text-center font-mono font-extrabold leading-tight px-0.5 py-[1px] border-t tabular-nums truncate ${
                isPhone ? 'text-[7px]' : 'text-[8px]'
              } ${IMPACT_TONE_CLASS[activeCard.impactTone]}`}
            >
              {activeCard.impactLine}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Much Smaller Mini Card Flash (PC: 84px, Phone: 58px) that grows slightly and fades cleanly.
 */
function MiniSideBattleCard({
  card,
  isPhone,
  compact,
}: {
  card: ActiveBattleCardDisplay;
  isPhone: boolean;
  compact: boolean;
}) {
  const roleStyle = CARD_ROLE_STYLE[card.roleKey];
  const isLeft = card.side === 'left';

  return (
    <div
      key={card.id}
      className={`pointer-events-none absolute z-20 animate-mini-card-fade ${
        isLeft ? 'left-1.5 sm:left-2.5 bottom-1.5 sm:bottom-2.5' : 'right-1.5 sm:right-2.5 bottom-1.5 sm:bottom-2.5'
      } ${isPhone ? 'w-[54px]' : compact ? 'w-[70px]' : 'w-[82px]'}`}
    >
      <div
        className={`relative rounded-[8px] border overflow-hidden shadow-[0_10px_24px_rgba(0,0,0,0.85)] ${roleStyle.border} ${roleStyle.bg} ${
          card.isFoil ? 'ring-1 ring-amber-300/60' : ''
        }`}
      >
        <div className={`h-[2px] w-full ${roleStyle.topBar}`} />
        {!isPhone && <CardCornerFiligree className={roleStyle.filigree} size="mini" />}

        <div className={isPhone ? 'h-[28px]' : compact ? 'h-[36px]' : 'h-[42px]'}>
          <CardArtBanner
            art={card.art}
            size="mini"
            className="h-full"
            topRight={
              <span
                className={`font-mono font-extrabold text-amber-200 bg-[#080C14]/88 px-1 rounded ${
                  isPhone ? 'text-[6px]' : 'text-[7px]'
                }`}
              >
                {card.badgeRight}
              </span>
            }
          />
        </div>

        <div className={isPhone ? 'px-1 py-0.5 space-y-0.5 bg-[#080C15]/95' : 'px-1.5 py-1 space-y-0.5 bg-[#080C15]/95'}>
          <div
            className={`font-display font-bold text-slate-50 truncate leading-tight ${
              isPhone ? 'text-[7px]' : 'text-[9px]'
            }`}
          >
            {card.name}
          </div>
          <div
            className={`text-center font-mono font-bold px-1 rounded border tabular-nums truncate ${
              isPhone ? 'text-[7px] py-0' : 'text-[8px] py-[1px]'
            } ${IMPACT_TONE_CLASS[card.impactTone]}`}
          >
            {card.impactLine}
          </div>
        </div>
      </div>
    </div>
  );
}

interface BattleCardOverlayProps {
  mode: BattleCardFxMode;
  onCycleMode: () => void;
  leftSnap: CombatantSnapshot;
  rightSnap: CombatantSnapshot;
  leftCard: ActiveBattleCardDisplay | null;
  rightCard: ActiveBattleCardDisplay | null;
  isPhone: boolean;
  compact?: boolean;
  speed?: 0.5 | 1 | 2;
  onCycleSpeed?: () => void;
  finished?: boolean;
  onSkip?: () => void;
  logOpen?: boolean;
  onToggleLog?: () => void;
}

/**
 * Dedicated Action Panel Layer sitting ABOVE the combat canvas (never covers fighters).
 * Shows both fighters' skill-order strips + minimal Skip / Speed / Log controls in the center.
 */
export function BattleActionPanelLayer({
  mode,
  onCycleMode,
  leftSnap,
  rightSnap,
  leftCard,
  rightCard,
  isPhone,
  compact = false,
  speed = 1,
  onCycleSpeed,
  finished = false,
  onSkip,
  logOpen = false,
  onToggleLog,
}: BattleCardOverlayProps) {
  const showPanels = mode === 'combo' || mode === 'action_panel';

  return (
    <div
      className={`relative z-30 overflow-visible rounded-t-xl bg-[#090E18] border-b border-white/10 flex items-center justify-between gap-1.5 sm:gap-2 ${
        showPanels
          ? isPhone
            ? 'px-1.5 py-1'
            : 'px-2.5 sm:px-3 py-1.5'
          : 'px-2 sm:px-3 py-1'
      }`}
    >
      {showPanels ? (
        <FighterActionPanelStrip
          snap={leftSnap}
          side="left"
          activeCard={leftCard}
          isPhone={isPhone}
          compact={compact}
        />
      ) : (
        <div className="min-w-[1px]" />
      )}

      {/* Compact Center Utility Cluster (Speed · Skip · Display Mode) */}
      <div className="flex items-center gap-1 shrink-0">
        {onCycleSpeed && (
          <button
            type="button"
            onClick={onCycleSpeed}
            title="Cycle battle speed"
            className="px-1.5 py-0.5 min-h-[24px] rounded-md border border-white/12 bg-[#121928] hover:bg-[#1B253A] text-slate-200 font-mono text-[10px] font-semibold cursor-pointer active:scale-95 transition-all whitespace-nowrap"
          >
            {speed}x
          </button>
        )}
        {!finished && onSkip && (
          <button
            type="button"
            onClick={onSkip}
            title="Skip combat animation"
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 min-h-[24px] rounded-md border border-amber-400/35 bg-[#161E2F] hover:bg-[#1F2A42] text-amber-300 text-[10px] font-semibold cursor-pointer active:scale-95 transition-all whitespace-nowrap"
          >
            <FastForward className="w-2.5 h-2.5 shrink-0" />
            <span>Skip</span>
          </button>
        )}
        {onToggleLog && (
          <button
            type="button"
            onClick={onToggleLog}
            aria-expanded={logOpen}
            title={logOpen ? 'Hide combat log' : 'Read fight log'}
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 min-h-[24px] rounded-md border text-[9px] sm:text-[10px] font-semibold transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
              logOpen
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-[#121928] hover:bg-[#1B253A] border-white/12 text-slate-300'
            }`}
          >
            <ScrollText className="w-2.5 h-2.5 shrink-0" />
            {!isPhone && <span>Log</span>}
          </button>
        )}
        <button
          type="button"
          onClick={onCycleMode}
          title={`Card FX: ${BATTLE_CARD_FX_LABELS[mode]} (click to cycle)`}
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 min-h-[24px] rounded-md border text-[9px] sm:text-[10px] font-semibold transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
            mode === 'off'
              ? 'bg-[#101624] border-white/12 text-slate-500'
              : 'bg-[#121B2D] hover:bg-[#19253D] border-amber-400/40 text-amber-200'
          }`}
        >
          <Layers className="w-3 h-3 text-amber-400 shrink-0" />
          {!isPhone && <span>{BATTLE_CARD_FX_LABELS[mode]}</span>}
        </button>
      </div>

      {showPanels ? (
        <FighterActionPanelStrip
          snap={rightSnap}
          side="right"
          activeCard={rightCard}
          isPhone={isPhone}
          compact={compact}
        />
      ) : (
        <div className="min-w-[1px]" />
      )}
    </div>
  );
}

/**
 * Edge Mini-Card flash inside the combat canvas (active in both 'combo' and 'mini_card' modes).
 */
export function BattleMiniCardOverlay({
  mode,
  leftCard,
  rightCard,
  isPhone,
  compact = false,
}: Pick<BattleCardOverlayProps, 'mode' | 'leftCard' | 'rightCard' | 'isPhone' | 'compact'>) {
  if (mode !== 'combo' && mode !== 'mini_card') return null;
  return (
    <>
      {leftCard && <MiniSideBattleCard card={leftCard} isPhone={isPhone} compact={compact} />}
      {rightCard && <MiniSideBattleCard card={rightCard} isPhone={isPhone} compact={compact} />}
    </>
  );
}
