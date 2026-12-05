import { useEffect, useState, type ReactNode } from 'react';
import {
  Anvil,
  ArrowRight,
  Check,
  Coins,
  Dices,
  Flame,
  GitMerge,
  Hammer,
  Heart,
  Landmark,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  RARITY_BORDER,
  RARITY_HEX,
  RARITY_TEXT,
  SHOP_SCENE_THEMES,
  TREE_STYLE,
} from '../client/assets';
import { soundFx } from '../client/sound';
import {
  COMPANION_CATALOG,
  computeBankInterest,
  computeGambleOdds,
  formatBonusLine,
  getRelicUpgradeCost,
  getRelicUpgradeMaterialCost,
  getShopRerollCost,
  PREP_SKILL_CATALOG,
  RARITY_ORDER,
  SKILL_CATALOG,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
} from '../shared/gameData';
import {
  ActiveBlacksmithState,
  ActiveGambleState,
  ActiveScrapState,
  ActiveShopState,
  BuildPathId,
  PlayerState,
  RelicItem,
  ShopDestinationId,
  ShopItemOffer,
  SkillId,
  TransmuteSkillInput,
  TurnActionOutcome,
  TurnCardId,
} from '../shared/gameTypes';
import { FamiliarThemeIcon, RelicCategoryIcon } from './AffinityIcons';
import {
  CARD_ROLE_STYLE,
  CardArtBanner,
  CardCornerFiligree,
  getShopOfferArt,
  PathTopBadge,
} from './CardArtwork';
import { buildShopOfferLedgerSpec, LedgerCardBody } from './LedgerCardBody';

/** Clean title helper: strips noisy "Round N " prefixes so shop headers stay ultra-crisp */
function cleanShopTitle(raw: string): string {
  return raw.replace(/^Round\s+\d+\s*[·:-]?\s*/i, '').trim() || raw;
}

/** Shared backdrop-painted frame giving each of the 9 shops its own unmistakable interior background */
function ShopStationShell({
  shopId,
  title,
  rightControls,
  children,
}: {
  shopId: ShopDestinationId;
  title: string;
  rightControls?: ReactNode;
  children: ReactNode;
}) {
  const theme = SHOP_SCENE_THEMES[shopId];
  return (
    <section
      className={`relative overflow-hidden rounded-2xl border shadow-2xl shadow-black/60 bg-[#0B0F17] ${theme.borderClass}`}
    >
      {/* Dedicated shop interior backdrop image with readability scrim */}
      <img
        src={theme.backdropUrl}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-35 scale-[1.02]"
        style={{ filter: theme.canvasFilter }}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${theme.tintOverlay}`}
      />

      {/* Minimal Title-Only Header + Inline Compact Controls */}
      <div className="relative z-10 px-3 py-2 border-b border-white/12 bg-black/35 backdrop-blur-[2px] flex items-center justify-between gap-2 flex-wrap">
        <h3 className={`font-display text-sm sm:text-base font-extrabold tracking-tight truncate ${theme.titleClass}`}>
          {cleanShopTitle(title)}
        </h3>
        {rightControls && (
          <div className="flex items-center gap-1.5 flex-wrap shrink-0">{rightControls}</div>
        )}
      </div>

      <div className="relative z-10 p-2.5 space-y-2">{children}</div>
    </section>
  );
}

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
  toneBg: string;
}

function nextRarityLabel(rarity: RelicItem['rarity']): string {
  const idx = RARITY_ORDER.indexOf(rarity);
  if (idx < 0 || idx >= RARITY_ORDER.length - 1) return 'Legendary+';
  return RARITY_ORDER[idx + 1];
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
      toneBorder: 'border-rose-400/45',
      toneText: 'text-rose-300',
      toneBg: 'bg-rose-500/10',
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
      toneBorder: 'border-purple-400/45',
      toneText: 'text-purple-300',
      toneBg: 'bg-purple-500/10',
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
      toneBorder: 'border-sky-400/45',
      toneText: 'text-sky-300',
      toneBg: 'bg-sky-500/10',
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
      toneBorder: 'border-amber-400/50',
      toneText: 'text-amber-300',
      toneBg: 'bg-amber-500/10',
    });
  }

  return list;
}

function getShopOfferRoleStyle(item: ShopItemOffer): {
  border: string;
  bg: string;
  topBar: string;
  filigree: string;
  labelText: string;
  tag: string;
  cheerAccent: string;
} {
  if (item.kind === 'active_card') {
    const r = CARD_ROLE_STYLE.active;
    return {
      border: r.border,
      bg: r.bg,
      topBar: r.topBar,
      filigree: r.filigree,
      labelText: r.labelText,
      tag: 'Active',
      cheerAccent: '#fb7185',
    };
  }
  if (item.kind === 'passive_skill' || item.kind === 'skill_tome') {
    const r = CARD_ROLE_STYLE.passive;
    return {
      border: r.border,
      bg: r.bg,
      topBar: r.topBar,
      filigree: r.filigree,
      labelText: r.labelText,
      tag: 'Passive',
      cheerAccent: '#c084fc',
    };
  }
  if (item.kind === 'relic' && item.relic) {
    const r = CARD_ROLE_STYLE.relic;
    return {
      border: r.border,
      bg: r.bg,
      topBar: r.topBar,
      filigree: r.filigree,
      labelText: r.labelText,
      tag: `${item.relic.rarity} Relic`,
      cheerAccent: RARITY_HEX[item.relic.rarity] ?? '#fb923c',
    };
  }
  if (item.kind === 'companion_pack') {
    const r = CARD_ROLE_STYLE.companion;
    return {
      border: r.border,
      bg: r.bg,
      topBar: r.topBar,
      filigree: r.filigree,
      labelText: r.labelText,
      tag: 'Companion',
      cheerAccent: '#34d399',
    };
  }
  if (item.kind === 'forge_pack' || item.kind === 'war_tonic') {
    const r = CARD_ROLE_STYLE.relic;
    return {
      border: r.border,
      bg: r.bg,
      topBar: r.topBar,
      filigree: r.filigree,
      labelText: r.labelText,
      tag: item.kind === 'forge_pack' ? 'Materials' : 'Tonic',
      cheerAccent: '#fb923c',
    };
  }
  if (item.kind === 'crown_salve') {
    const r = CARD_ROLE_STYLE.companion;
    return {
      border: r.border,
      bg: r.bg,
      topBar: r.topBar,
      filigree: r.filigree,
      labelText: r.labelText,
      tag: 'Vitality',
      cheerAccent: '#34d399',
    };
  }
  const r = CARD_ROLE_STYLE.prep;
  return {
    border: r.border,
    bg: r.bg,
    topBar: r.topBar,
    filigree: r.filigree,
    labelText: r.labelText,
    tag: 'Supply',
    cheerAccent: '#38bdf8',
  };
}

/* ============================================================================
 * SHARED: ILLUSTRATED DIE FACE + RESOURCE DELTA CHIPS + IN-SHOP RECEIPT BANNER
 * ========================================================================== */
function IllustratedDieFace({ value, crimson }: { value: number; crimson?: boolean }) {
  const pipsByVal: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [[0, 0], [2, 2]],
    3: [[0, 0], [1, 1], [2, 2]],
    4: [[0, 0], [2, 0], [0, 2], [2, 2]],
    5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
    6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
  };
  const pips = pipsByVal[Math.min(6, Math.max(1, value))] ?? pipsByVal[1];
  return (
    <div
      className={`w-11 h-11 rounded-xl border-2 p-1.5 grid grid-cols-3 grid-rows-3 place-items-center shadow-lg ${
        crimson
          ? 'bg-gradient-to-br from-rose-50 to-rose-200 border-rose-400 shadow-rose-500/30'
          : 'bg-gradient-to-br from-amber-50 to-amber-100 border-amber-400 shadow-amber-500/30'
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const cx = idx % 3;
        const cy = Math.floor(idx / 3);
        const lit = pips.some(([px, py]) => px === cx && py === cy);
        return (
          <span
            key={idx}
            className={`w-2 h-2 rounded-full ${
              lit ? (crimson ? 'bg-rose-700' : 'bg-slate-900') : 'opacity-0'
            }`}
          />
        );
      })}
    </div>
  );
}

function OutcomeDeltaRow({ outcome }: { outcome: TurnActionOutcome }) {
  const gold = outcome.goldDelta ?? 0;
  const mats = outcome.materialsDelta ?? 0;
  const hp = outcome.royaleHpDelta ?? 0;
  if (gold === 0 && mats === 0 && hp === 0) return null;

  return (
    <div className="flex items-center gap-2 flex-wrap font-mono text-xs font-extrabold tabular-nums">
      {gold !== 0 && (
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
            gold > 0
              ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
              : 'bg-slate-900/80 border-amber-400/25 text-amber-300/80'
          }`}
        >
          <Coins className="w-3 h-3" />
          {gold > 0 ? `+${gold}g` : `${gold}g`}
        </span>
      )}
      {mats !== 0 && (
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
            mats > 0
              ? 'bg-orange-500/15 border-orange-400/45 text-orange-200'
              : 'bg-slate-900/80 border-orange-400/25 text-orange-300/80'
          }`}
        >
          <Anvil className="w-3 h-3" />
          {mats > 0 ? `+${mats}M` : `${mats}M`}
        </span>
      )}
      {hp !== 0 && (
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
            hp > 0
              ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
              : 'bg-rose-950/70 border-rose-500/45 text-rose-300'
          }`}
        >
          <Heart className="w-3 h-3" />
          {hp > 0 ? `+${hp} HP` : `${hp} HP`}
        </span>
      )}
    </div>
  );
}

export function ShopReceiptBanner({
  receipt,
  onDismiss,
}: {
  receipt: TurnActionOutcome | null;
  onDismiss?: () => void;
}) {
  if (!receipt) return null;
  const relic = receipt.relicFound;
  const accentBorder = relic
    ? RARITY_BORDER[relic.rarity]
    : receipt.success
      ? 'border-emerald-400/50'
      : 'border-rose-500/50';

  return (
    <div
      key={receipt.id}
      className={`rounded-xl border ${accentBorder} bg-gradient-to-r from-[#121A2B] via-[#151B28] to-[#0D121D] p-2.5 sm:p-3 flex items-start justify-between gap-2.5 shadow-lg shadow-black/40`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <div
          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
            relic
              ? 'bg-amber-500/15 border-amber-400/45 text-amber-300'
              : receipt.success
                ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                : 'bg-rose-500/15 border-rose-400/45 text-rose-300'
          }`}
        >
          {relic ? (
            <RelicCategoryIcon category={relic.category} className="w-4 h-4" />
          ) : (
            <Check className="w-4 h-4" />
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {receipt.badgeLabel && (
              <span className="font-mono text-[10px] font-black uppercase tracking-wider text-amber-300">
                {receipt.badgeLabel}
              </span>
            )}
            <span
              className={`font-display text-xs sm:text-sm font-bold ${
                relic ? RARITY_TEXT[relic.rarity] : 'text-slate-50'
              }`}
            >
              {receipt.title}
            </span>
          </div>
          <p className="text-[11px] text-slate-300 leading-snug">{receipt.summary}</p>
          <OutcomeDeltaRow outcome={receipt} />
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss receipt"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

/* ============================================================================
 * 0. FULL SHOP / GAMBLE RESULT SHOWCASE (SHOWN BEFORE ADVANCING TO PREPARATION)
 * ========================================================================== */
interface ShopResultShowcaseProps {
  outcome: TurnActionOutcome;
  me: PlayerState;
  onContinue: () => void;
}

export function ShopResultShowcase({ outcome, me, onContinue }: ShopResultShowcaseProps) {
  const relic = outcome.relicFound;
  const companion = outcome.companionRecruited;
  const compDef = companion ? COMPANION_CATALOG[companion.id] : null;
  const isBust = !outcome.success || Boolean(outcome.foundNothing);
  const isJackpot =
    !isBust &&
    (relic?.rarity === 'legendary' ||
      relic?.rarity === 'epic' ||
      Boolean(outcome.badgeLabel?.includes('JACKPOT')));

  const frameTone = isBust
    ? 'border-rose-500/55 bg-gradient-to-b from-[#2B101C] via-[#14131E] to-[#0B0F17]'
    : isJackpot
      ? 'border-amber-400/65 bg-gradient-to-b from-[#291E0D] via-[#151824] to-[#0B0F17]'
      : 'border-emerald-400/50 bg-gradient-to-b from-[#10241E] via-[#131824] to-[#0B0F17]';

  const headerGlow = isBust
    ? 'border-rose-500/25 bg-[radial-gradient(ellipse_at_top,rgba(244,63,94,0.22),transparent_70%)]'
    : isJackpot
      ? 'border-amber-400/30 bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.24),transparent_70%)]'
      : 'border-emerald-400/25 bg-[radial-gradient(ellipse_at_top,rgba(52,211,153,0.18),transparent_70%)]';

  return (
    <section
      className={`overflow-hidden rounded-2xl border shadow-2xl shadow-black/60 ${frameTone}`}
    >
      {/* Top Celebration / Outcome Header */}
      <div className={`px-4 py-3 border-b flex items-center justify-between gap-3 ${headerGlow}`}>
        <div className="min-w-0">
          <div
            className={`font-mono text-[10px] font-black uppercase tracking-[0.2em] ${
              isBust ? 'text-rose-300' : isJackpot ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {outcome.badgeLabel ?? (isBust ? 'NO LUCK' : 'ACQUIRED')}
          </div>
          <h3
            className={`font-display text-base sm:text-lg font-extrabold leading-tight ${
              relic ? RARITY_TEXT[relic.rarity] : isBust ? 'text-rose-100' : 'text-amber-50'
            }`}
          >
            {outcome.title}
          </h3>
        </div>

        {/* Updated Purse Snapshot */}
        <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold tabular-nums shrink-0">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#090D16]/90 border border-amber-400/35 text-amber-300">
            <Coins className="w-3 h-3" />
            {me.gold}g
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#090D16]/90 border border-orange-400/35 text-orange-300">
            <Anvil className="w-3 h-3" />
            {me.forgeMaterials}M
          </span>
        </div>
      </div>

      <div className="p-4 space-y-3.5">
        {/* Dice Pit Roll Visuals */}
        {outcome.diceRoll && (
          <div className="flex items-center justify-center gap-3 py-1">
            <IllustratedDieFace value={outcome.diceRoll[0]} crimson={isBust} />
            <span className="font-mono text-base font-black text-slate-400">+</span>
            <IllustratedDieFace value={outcome.diceRoll[1]} crimson={isBust} />
            <span className="font-mono text-base font-black text-slate-400">=</span>
            <div
              className={`px-3.5 py-2 rounded-xl border font-mono text-xl font-black tabular-nums ${
                isBust
                  ? 'bg-rose-950/70 border-rose-400/50 text-rose-200'
                  : 'bg-amber-500/15 border-amber-400/55 text-amber-200'
              }`}
            >
              {outcome.diceRoll[0] + outcome.diceRoll[1]}
            </div>
          </div>
        )}

        {/* Relic Won / Purchased Detailed Card */}
        {relic && (
          <div
            className={`rounded-xl border ${RARITY_BORDER[relic.rarity]} bg-[#0B1019]/95 p-3 flex items-start gap-3`}
          >
            <div className="w-12 h-12 rounded-xl bg-[#161E2E] border border-white/15 flex items-center justify-center shrink-0">
              <RelicCategoryIcon category={relic.category} className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className={`font-display text-sm sm:text-base font-bold ${RARITY_TEXT[relic.rarity]}`}>
                  {relic.name}
                  {relic.upgradeLevel > 0 ? ` +${relic.upgradeLevel}` : ''}
                </span>
                <span className="font-mono text-[10px] uppercase font-bold text-slate-400">
                  {relic.rarity} · {outcome.relicEquipped ? 'Equipped' : 'In Bag'}
                </span>
              </div>
              <div className="text-xs font-mono tabular-nums text-emerald-300 font-semibold">
                {formatBonusLine(relic.bonus)}
              </div>
              {relic.triggerText && (
                <p className="text-xs text-slate-300 leading-snug">
                  <span
                    className={`font-mono font-bold mr-1 ${
                      TREE_STYLE[relic.affinityPath]?.text ?? 'text-amber-300'
                    }`}
                  >
                    {relic.triggerTag}:
                  </span>
                  {relic.triggerText}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Companion Recruited / Upgraded Card */}
        {companion && compDef && (
          <div className="rounded-xl border border-emerald-400/45 bg-[#0B1418]/95 p-3 flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-400/45 flex items-center justify-center shrink-0">
              <FamiliarThemeIcon companionId={companion.id} className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-display text-sm sm:text-base font-bold text-emerald-200">
                  {compDef.name}
                </span>
                <span className="font-mono text-[11px] font-bold text-amber-300">
                  Rank {companion.rank}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-snug mt-0.5">
                {compDef.descriptionByRank(companion.rank)}
              </p>
            </div>
          </div>
        )}

        {/* Summary + Resource Deltas */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs sm:text-sm text-slate-200 leading-snug">{outcome.summary}</p>
            <OutcomeDeltaRow outcome={outcome} />
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.cardHover();
              onContinue();
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0 shadow-lg shadow-amber-500/25 transition-all"
          >
            <span>Continue to Preparation</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
 * 1. MERCHANT CARAVAN & ARCANE ACADEMY SHOPFRONT (3-CARD DRAFT + REROLL + BANK)
 * ========================================================================== */
interface MerchantShopPanelProps {
  me: PlayerState;
  shop: ActiveShopState;
  isPhone: boolean;
  onBuyItem: (itemId: string) => void;
  onReroll: () => void;
  onBankSkip: () => void;
  onClose: () => void;
  onCelebrate?: (title: string, badge: string, accent: string) => void;
}

export function MerchantShopPanel({
  me,
  shop,
  isPhone,
  onBuyItem,
  onReroll,
  onBankSkip,
  onCelebrate,
}: MerchantShopPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const isAcademy = shop.variant === 'academy' || shop.title.toLowerCase().includes('academy');
  const shopId: ShopDestinationId = isAcademy ? 'arcane_academy' : 'marketplace_caravan';
  const rerollCount = shop.rerollCount ?? 0;
  const rerollCost = shop.rerollCost ?? getShopRerollCost(rerollCount);
  const canReroll = me.gold >= rerollCost && !shop.items.some((it) => it.purchased);
  const projectedInterest = computeBankInterest(me.gold);
  const offerKey = shop.items.map((it) => it.id).join('|');

  useEffect(() => {
    setSelectedId(null);
  }, [shop.title, offerKey]);

  const triggerBuy = (item: ShopItemOffer) => {
    const role = getShopOfferRoleStyle(item);
    if (item.relic) {
      soundFx.relicClaim(item.relic.rarity);
      onCelebrate?.(
        item.relic.name,
        `${item.relic.rarity.toUpperCase()} RELIC`,
        RARITY_HEX[item.relic.rarity] ?? '#fbbf24'
      );
    } else if (item.kind === 'companion_pack') {
      soundFx.relicClaim('epic');
      onCelebrate?.(item.title, 'ALLY RECRUITED', '#34d399');
    } else if (item.kind === 'active_card') {
      soundFx.cardSelect(true);
      onCelebrate?.(item.title, 'ACTIVE BOUGHT', '#fb7185');
    } else if (item.kind === 'passive_skill' || item.kind === 'skill_tome') {
      soundFx.cardSelect(true);
      onCelebrate?.(item.title, 'PASSIVE LEARNED', '#c084fc');
    } else {
      soundFx.loot();
      onCelebrate?.(item.title, 'PURCHASED', role.cheerAccent);
    }
    onBuyItem(item.id);
    setSelectedId(null);
  };

  return (
    <ShopStationShell
      shopId={shopId}
      title={shop.title}
      rightControls={
        <>
          <button
            type="button"
            disabled={!canReroll}
            onClick={() => {
              soundFx.cardDeal();
              setSelectedId(null);
              onReroll();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-sky-400 hover:bg-sky-300 active:scale-[0.97] disabled:bg-slate-800/90 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-extrabold text-[11px] cursor-pointer whitespace-nowrap shadow-md shadow-sky-500/25 transition-all"
          >
            <RefreshCw className="w-3 h-3 shrink-0" />
            <span>Reroll</span>
            <span className="font-mono font-black tabular-nums">{rerollCost}g</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.loot();
              onCelebrate?.(
                projectedInterest > 0 ? `+${projectedInterest}g Next Round` : 'Saved Gold',
                'BANKED +20%',
                '#34d399'
              );
              onBankSkip();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-emerald-400 hover:bg-emerald-300 active:scale-[0.97] text-slate-950 font-extrabold text-[11px] cursor-pointer whitespace-nowrap shadow-md shadow-emerald-500/25 transition-all"
          >
            <Landmark className="w-3 h-3 shrink-0" />
            <span>{projectedInterest > 0 ? `Bank +${projectedInterest}g` : 'Skip'}</span>
          </button>

          <span className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-lg bg-[#090D16]/95 border border-amber-400/50 font-mono text-xs font-extrabold tabular-nums text-amber-300">
            <Coins className="w-3 h-3" />
            {me.gold}g
          </span>
        </>
      }
    >
      {/* 3 Game-Matched Color Collectible Cards (CardArtBanner + Path Badge + Ledger Body) */}
      <div className={`grid grid-cols-3 ${isPhone ? 'gap-1.5' : 'gap-2.5'}`}>
        {shop.items.slice(0, 3).map((item) => {
          const isFullHp = item.kind === 'crown_salve' && me.royaleHp >= me.maxRoyaleHp;
          const canAfford = me.gold >= item.cost;
          const isSelected = selectedId === item.id;
          const role = getShopOfferRoleStyle(item);
          const art = getShopOfferArt(item);
          const spec = buildShopOfferLedgerSpec(item, me);
          const cardPath = item.pathId ?? item.relic?.affinityPath ?? null;
          const buyDisabled = item.purchased || isFullHp || !canAfford;

          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              onClick={() => {
                soundFx.cardHover();
                setSelectedId((cur) => (cur === item.id ? null : item.id));
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  soundFx.cardHover();
                  setSelectedId((cur) => (cur === item.id ? null : item.id));
                }
              }}
              className={`group relative overflow-hidden rounded-xl border-2 text-left transition-all duration-150 cursor-pointer flex flex-col justify-between shadow-[0_12px_26px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.14)] ${
                isPhone ? 'min-h-[192px]' : 'min-h-[214px] sm:min-h-[234px]'
              } ${
                isSelected
                  ? `${role.bg} border-amber-300 ring-2 ring-amber-300/75 -translate-y-1 shadow-amber-500/25`
                  : item.purchased
                    ? 'border-emerald-500/35 bg-[#0B1018] opacity-55'
                    : `${role.border} ${role.bg} sm:hover:-translate-y-1`
              }`}
            >
              <CardCornerFiligree
                className={isSelected ? 'text-amber-300/90' : role.filigree}
                size="mini"
              />

              {/* Game-Matched Illustrated Art Banner + Solid Role Color Bar + Path Badge + Price */}
              <CardArtBanner
                art={art}
                size={isPhone ? 'mini' : 'shop'}
                topBarClass={role.topBar}
                className="border-b border-white/15 shrink-0"
                topLeft={
                  <div className="flex flex-col items-start gap-0.5">
                    {cardPath ? (
                      <PathTopBadge path={cardPath} size={isPhone ? 'compact' : 'mini'} />
                    ) : (
                      <span
                        className={`inline-block text-[9px] font-bold uppercase tracking-[0.12em] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${role.labelText}`}
                      >
                        {role.tag}
                      </span>
                    )}
                  </div>
                }
                topRight={
                  <div
                    className={`rounded-md border px-1.5 py-0.5 font-mono font-extrabold tabular-nums leading-tight shrink-0 shadow-md ${
                      item.purchased
                        ? 'border-emerald-400/60 bg-emerald-950/90 text-emerald-200 text-[10px]'
                        : canAfford && !isFullHp
                          ? 'border-amber-300/85 bg-[#221606]/95 text-amber-200 text-[11px]'
                          : 'border-rose-400/70 bg-[#2A0D16]/95 text-rose-200 text-[11px]'
                    }`}
                  >
                    {item.purchased ? 'SOLD' : `${item.cost}g`}
                  </div>
                }
              />

              {/* Unified Two-Column Icon Ledger Body */}
              <div className={`relative z-10 flex-1 flex flex-col ${isPhone ? 'gap-1 p-1.5' : 'gap-1.5 p-2'}`}>
                <LedgerCardBody
                  spec={{
                    ...spec,
                    titleColorClass: item.relic ? RARITY_TEXT[item.relic.rarity] : 'text-slate-50',
                  }}
                  isPhone={isPhone}
                />

                {/* Compact Confirm / Buy Footer */}
                <div className="pt-0.5">
                  {isSelected ? (
                    <button
                      type="button"
                      disabled={buyDisabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerBuy(item);
                      }}
                      className={`w-full inline-flex items-center justify-center gap-1 rounded-lg font-extrabold transition-all cursor-pointer active:scale-[0.98] disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed ${
                        isPhone ? 'py-1 px-1.5 text-[10px]' : 'py-1.5 px-2 text-[11px]'
                      } bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md shadow-amber-500/25`}
                    >
                      <Coins className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {item.purchased
                          ? 'Sold'
                          : isFullHp
                            ? 'HP Full'
                            : !canAfford
                              ? `Need ${item.cost}g`
                              : `Buy · ${item.cost}g`}
                      </span>
                    </button>
                  ) : (
                    <span
                      className={`block w-full text-center rounded-lg font-bold transition-colors whitespace-nowrap truncate ${
                        isPhone ? 'py-1 px-1.5 text-[10px]' : 'py-1.5 px-2 text-[11px]'
                      } ${
                        buyDisabled
                          ? 'bg-slate-900/80 text-slate-400'
                          : 'bg-white/10 text-amber-200 group-hover:bg-amber-400/25'
                      }`}
                    >
                      {item.purchased
                        ? 'Sold'
                        : isFullHp
                          ? 'HP Full'
                          : !canAfford
                            ? `Need ${item.cost}g`
                            : `Select · ${item.cost}g`}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ShopStationShell>
  );
}

/* ============================================================================
 * 2. MASTER BLACKSMITH FORGE WORKSHOP
 * ========================================================================== */
interface BlacksmithForgePanelProps {
  me: PlayerState;
  stage: number;
  blacksmith: ActiveBlacksmithState;
  isPhone: boolean;
  latestReceipt?: TurnActionOutcome | null;
  onDismissReceipt?: () => void;
  onCraftRelic: () => void;
  onUpgradeRelic: (relicId: string, useMaterials?: boolean) => void;
  onMergeRelics: (relicIdA: string, relicIdB: string) => void;
  onScrapRelic: (relicId: string) => void;
  onClose: () => void;
  onCelebrate?: (title: string, badge: string, accent: string, soundLevel?: number) => void;
}

export function BlacksmithForgePanel({
  me,
  stage,
  blacksmith,
  isPhone,
  latestReceipt = null,
  onDismissReceipt,
  onCraftRelic,
  onUpgradeRelic,
  onMergeRelics,
  onScrapRelic,
  onClose,
  onCelebrate,
}: BlacksmithForgePanelProps) {
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);

  const allRelics = [...me.equippedRelics, ...me.relicBag];
  const mergeSource = mergeSourceId
    ? allRelics.find((r) => r.id === mergeSourceId) ?? null
    : null;
  const rarityCounts: Record<string, number> = {};
  for (const r of allRelics) {
    rarityCounts[r.rarity] = (rarityCounts[r.rarity] ?? 0) + 1;
  }

  function handleMergeClick(relic: RelicItem) {
    if (!mergeSource) {
      soundFx.cardHover();
      setMergeSourceId(relic.id);
      return;
    }
    if (mergeSource.id === relic.id) {
      setMergeSourceId(null);
      return;
    }
    if (mergeSource.rarity === relic.rarity) {
      onCelebrate?.(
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

  const canCraft = me.forgeMaterials >= blacksmith.craftMaterialCost;

  return (
    <ShopStationShell
      shopId="master_forge"
      title={blacksmith.title}
      rightControls={
        <>
          <button
            type="button"
            disabled={!canCraft}
            onClick={() => {
              soundFx.forge();
              onCelebrate?.(
                `Fresh ${stage >= 3 ? 'Epic+' : 'Rare+'} Relic`,
                'FORGED',
                '#fb923c',
                2
              );
              onCraftRelic();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-orange-400 hover:bg-orange-300 active:scale-[0.97] disabled:bg-slate-800/90 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-extrabold text-[11px] cursor-pointer whitespace-nowrap shadow-md shadow-orange-500/20 transition-all"
          >
            <Hammer className="w-3 h-3" />
            <span>Craft ({blacksmith.craftMaterialCost}M)</span>
          </button>
          <span className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-lg bg-[#0A0E16]/90 border border-orange-400/45 font-mono text-xs font-bold tabular-nums text-orange-300">
            <Anvil className="w-3 h-3" />
            {me.forgeMaterials}M
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-lg bg-[#0A0E16]/90 border border-amber-400/40 font-mono text-xs font-bold tabular-nums text-amber-300">
            <Coins className="w-3 h-3" />
            {me.gold}g
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-amber-400 hover:bg-amber-300 active:scale-[0.97] text-slate-950 font-extrabold text-[11px] cursor-pointer whitespace-nowrap transition-all"
          >
            <span>Leave</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </>
      }
    >
      {/* Live Forge Receipt Banner showing the exact crafted/tempered/fused/scrapped result */}
      <ShopReceiptBanner receipt={latestReceipt} onDismiss={onDismissReceipt} />

        {/* Active Merge Guidance Ribbon */}
        {mergeSource && (
          <div className="px-3 py-2 rounded-xl bg-cyan-950/50 border border-cyan-400/55 flex items-center justify-between gap-2 text-xs text-cyan-100">
            <span>
              Fusing <strong className={RARITY_TEXT[mergeSource.rarity]}>{mergeSource.name}</strong>{' '}
              — tap another <strong className="capitalize">{mergeSource.rarity}</strong> Relic to
              evolve to <strong className="capitalize">{nextRarityLabel(mergeSource.rarity)}</strong>
            </span>
            <button
              type="button"
              onClick={() => setMergeSourceId(null)}
              className="text-amber-300 hover:text-amber-200 font-bold px-2 py-1 cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Relic Workbench Grid */}
        {allRelics.length === 0 ? (
          <div className="rounded-xl bg-[#0A0E16]/80 border border-dashed border-white/10 py-4 px-3 text-xs text-slate-400 text-center">
            No Relics on your anvil yet. Craft one above or head back to camp.
          </div>
        ) : (
          <div className={`grid gap-2.5 ${isPhone ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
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
                  className={`rounded-xl p-2.5 border transition-all space-y-2 ${
                    isMergeSelected
                      ? 'border-amber-300 ring-2 ring-amber-400/50 bg-[#1B1712]'
                      : isMergePartner
                        ? 'border-cyan-400 ring-2 ring-cyan-400/50 bg-[#0F1E28]'
                        : `${RARITY_BORDER[item.rarity]} bg-[#0D121C]`
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[#161D2C] border border-white/12 inline-flex items-center justify-center shrink-0">
                        <RelicCategoryIcon category={item.category} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`font-display text-xs sm:text-sm font-bold truncate ${RARITY_TEXT[item.rarity]}`}>
                            {item.name}
                            {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            {isEquipped ? 'Eq' : 'Bag'}
                          </span>
                        </div>
                        <div className="text-[10.5px] font-mono tabular-nums text-emerald-300/90 truncate">
                          {formatBonusLine(item.bonus)}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-mono capitalize font-bold shrink-0 ${
                        RARITY_TEXT[item.rarity]
                      }`}
                    >
                      {item.rarity}
                    </span>
                  </div>

                  {item.triggerText && (
                    <div className="text-[10.5px] text-slate-300 leading-snug px-2 py-1 rounded-lg bg-[#080C14] border border-white/6">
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

                  {/* Clean Action Row */}
                  <div className="flex items-center gap-1.5 pt-1 border-t border-white/8">
                    {isMergePartner ? (
                      <button
                        type="button"
                        onClick={() => handleMergeClick(item)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-xs cursor-pointer transition-all"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        Fuse → <span className="capitalize">{nextRarityLabel(item.rarity)}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={!canMatUpgrade}
                          onClick={() => {
                            onCelebrate?.(
                              item.name,
                              `TEMPERED +${item.upgradeLevel + 1}`,
                              '#fb923c',
                              Math.min(4, item.upgradeLevel + 2)
                            );
                            onUpgradeRelic(item.id, true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-orange-500/18 hover:bg-orange-500 hover:text-slate-950 border border-orange-400/35 disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-mono font-bold text-orange-200 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          <Hammer className="w-3 h-3" />
                          {matCost}M
                        </button>

                        <button
                          type="button"
                          disabled={!canGoldUpgrade}
                          onClick={() => {
                            onCelebrate?.(
                              item.name,
                              `UPGRADED +${item.upgradeLevel + 1}`,
                              '#fbbf24',
                              Math.min(4, item.upgradeLevel + 2)
                            );
                            onUpgradeRelic(item.id, false);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-amber-500/18 hover:bg-amber-500 hover:text-slate-950 border border-amber-400/35 disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-mono font-bold text-amber-200 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          <Coins className="w-3 h-3" />
                          {goldCost}g
                        </button>

                        {hasSameRarityPair && (
                          <button
                            type="button"
                            onClick={() => handleMergeClick(item)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors ${
                              isMergeSelected
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-cyan-500/18 hover:bg-cyan-400 hover:text-slate-950 border border-cyan-400/35 text-cyan-200'
                            }`}
                          >
                            <GitMerge className="w-3 h-3" />
                            {isMergeSelected ? 'Pick Pair' : 'Fuse'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (mergeSourceId === item.id) setMergeSourceId(null);
                            soundFx.forge();
                            onScrapRelic(item.id);
                          }}
                          title="Scrap relic into Materials + Gold"
                          className="ml-auto inline-flex items-center gap-1 px-2 py-1.5 min-h-[34px] rounded-lg bg-rose-950/50 hover:bg-rose-600 hover:text-white border border-rose-500/30 text-[10.5px] font-mono text-rose-300 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />+{item.scrapMaterials}M
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </ShopStationShell>
  );
}

/* ============================================================================
 * 3. SCRAP STATIONS (SALVAGE YARD · ALCHEMIST'S CRUCIBLE · PAWN BROKER)
 * ========================================================================== */
interface ScrapStationPanelProps {
  me: PlayerState;
  scrap: ActiveScrapState;
  isPhone: boolean;
  latestReceipt?: TurnActionOutcome | null;
  onDismissReceipt?: () => void;
  onScrapRelic: (relicId: string) => void;
  onSellMaterials: (amount: number) => void;
  onScrapSkill: (skill: TransmuteSkillInput) => void;
  onTransmuteSkills: (skills: TransmuteSkillInput[]) => void;
  onPawnHp: () => void;
  onClose: () => void;
  onCelebrate?: (title: string, badge: string, accent: string, soundLevel?: number) => void;
}

export function ScrapStationPanel({
  me,
  scrap,
  isPhone,
  latestReceipt = null,
  onDismissReceipt,
  onScrapRelic,
  onSellMaterials,
  onScrapSkill,
  onTransmuteSkills,
  onPawnHp,
  onClose,
  onCelebrate,
}: ScrapStationPanelProps) {
  const [transmuteSelection, setTransmuteSelection] = useState<TransmuteSkillInput[]>([]);
  const allRelics = [...me.equippedRelics, ...me.relicBag];
  const unplacedSkills = getUnplacedSkills(me);

  const validSelection = transmuteSelection.filter((sel) =>
    unplacedSkills.some((u) => u.input.kind === sel.kind && u.input.id === sel.id)
  );
  const selectedSkillCards = validSelection
    .map((sel) => unplacedSkills.find((u) => u.input.kind === sel.kind && u.input.id === sel.id))
    .filter((u): u is UnplacedSkillCardInfo => Boolean(u));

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

  return (
    <ShopStationShell
      shopId={scrap.mode}
      title={scrap.title}
      rightControls={
        <>
          <span className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-lg bg-[#0A0E16]/90 border border-amber-400/40 font-mono text-xs font-bold tabular-nums text-amber-300">
            <Coins className="w-3 h-3" />
            {me.gold}g
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-lg bg-[#0A0E16]/90 border border-orange-400/40 font-mono text-xs font-bold tabular-nums text-orange-300">
            <Anvil className="w-3 h-3" />
            {me.forgeMaterials}M
          </span>
          {isPawn && (
            <span className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-lg bg-[#0A0E16]/90 border border-rose-400/40 font-mono text-xs font-bold tabular-nums text-rose-300">
              <Heart className="w-3 h-3" />
              {me.royaleHp}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-amber-400 hover:bg-amber-300 active:scale-[0.97] text-slate-950 font-extrabold text-[11px] cursor-pointer whitespace-nowrap transition-all"
          >
            <span>Leave</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </>
      }
    >
      {/* Live Transaction Receipt showing every smelt, sale, transmutation, or blood pawn */}
      <ShopReceiptBanner receipt={latestReceipt} onDismiss={onDismissReceipt} />

        {/* Quick Exchange Bar (Salvage Yard & Pawn Broker) */}
        {(isSalvage || isPawn) && (
          <div className="rounded-xl bg-[#0B1019]/90 border border-white/10 p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>Liquidate Materials</span>
              <span className="font-mono text-[11px] text-slate-400">({goldPerMat}g each)</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {[1, 3, me.forgeMaterials].map((amt, idx) => {
                const label =
                  idx === 2
                    ? me.forgeMaterials > 0
                      ? `All ${me.forgeMaterials}M`
                      : 'All'
                    : `${amt}M`;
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
                    className="px-2.5 py-1.5 min-h-[34px] rounded-lg bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 border border-amber-400/35 disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-mono font-bold text-amber-200 cursor-pointer whitespace-nowrap transition-colors"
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
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-rose-950/65 hover:bg-rose-500 hover:text-white border border-rose-400/45 disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-mono font-bold text-rose-200 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Heart className="w-3 h-3" />
                  -10 HP → +75g
                </button>
              )}
            </div>
          </div>
        )}

        {/* Relic Salvage / Pawn Grid */}
        {(isSalvage || isPawn) && (
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              {isSalvage ? 'Smelt Relics (+50% Yield)' : 'Sell Relics (2.2× Gold)'}
            </div>
            {allRelics.length === 0 ? (
              <div className="rounded-xl bg-[#0A0E16]/80 border border-dashed border-white/10 py-3 px-3 text-xs text-slate-400 text-center">
                No Relics in inventory.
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
                      className={`p-2.5 rounded-xl bg-[#0D121C] border ${RARITY_BORDER[item.rarity]} flex items-center justify-between gap-2.5`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-[#161D2C] border border-white/10 inline-flex items-center justify-center shrink-0">
                          <RelicCategoryIcon category={item.category} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`font-display text-xs font-bold truncate ${RARITY_TEXT[item.rarity]}`}>
                              {item.name}
                              {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                            </span>
                            <span className="text-[10px] text-slate-500 shrink-0">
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
                        className={`inline-flex items-center gap-1 px-3 py-2 min-h-[36px] rounded-lg text-[11px] font-mono font-extrabold tabular-nums cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                          isSalvage
                            ? 'bg-orange-500/20 hover:bg-orange-500 text-orange-200 hover:text-slate-950 border border-orange-400/45'
                            : 'bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 border border-emerald-400/45'
                        }`}
                      >
                        {isSalvage ? `+${matGain}M · +${salvageGold}g` : `+${pawnGold}g`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Alchemist's Crucible: Visual 3-Slot Transmutation Bench */}
        {isCrucible && (
          <div className="space-y-3">
            <div className="rounded-xl bg-[#0B0F1A] border border-purple-400/40 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-xs sm:text-sm font-bold text-purple-100 flex items-center gap-1.5">
                  <GitMerge className="w-4 h-4 text-purple-400" />
                  3-to-1 Arcane Cauldron (Free)
                </span>
                {scrap.transmutedThisVisit ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 text-xs font-bold">
                    <Check className="w-3.5 h-3.5" /> Transmuted
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={validSelection.length !== 3}
                    onClick={() => {
                      soundFx.ultimate();
                      onCelebrate?.('Arcane Transmutation', 'TRANSMUTED', '#c084fc', 3);
                      onTransmuteSkills(validSelection);
                      setTransmuteSelection([]);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 min-h-[36px] rounded-lg bg-purple-500 hover:bg-purple-400 active:scale-[0.98] disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap transition-all"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Transmute ({validSelection.length}/3)
                  </button>
                )}
              </div>

              {/* 3 Visual Ingredient Slots */}
              {!scrap.transmutedThisVisit && (
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((slotIdx) => {
                    const filled = selectedSkillCards[slotIdx];
                    return (
                      <div
                        key={slotIdx}
                        className={`rounded-lg border px-2 py-2 text-center transition-all ${
                          filled
                            ? 'border-purple-400 bg-purple-500/15 text-purple-100'
                            : 'border-dashed border-white/15 bg-[#080B12] text-slate-500'
                        }`}
                      >
                        <div className="text-[10px] font-mono uppercase">
                          {filled ? filled.roleLabel : `Slot ${slotIdx + 1}`}
                        </div>
                        <div className="text-xs font-bold truncate mt-0.5">
                          {filled ? filled.name : 'Pick below'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {unplacedSkills.length === 0 ? (
              <div className="rounded-xl bg-[#0A0E16]/80 border border-dashed border-white/10 py-3 px-3 text-xs text-slate-400 text-center">
                No unplaced skills in your reserve deck right now.
              </div>
            ) : (
              <div
                className={`grid gap-2 ${
                  isPhone ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'
                }`}
              >
                {unplacedSkills.map((sk) => {
                  const picked = isSelected(sk.input);
                  const atCap = !picked && validSelection.length >= 3;
                  return (
                    <div
                      key={sk.key}
                      className={`p-2.5 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                        picked
                          ? 'border-purple-300 bg-purple-950/55 ring-1 ring-purple-300/70'
                          : `${sk.toneBorder} bg-[#0D121D]`
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className={`text-[10px] font-mono font-bold ${sk.toneText}`}>
                            {sk.roleLabel}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">{sk.badge}</span>
                        </div>
                        <div className="font-display text-xs font-bold text-slate-100 truncate mt-0.5">
                          {sk.name}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 pt-1 border-t border-white/8">
                        {!scrap.transmutedThisVisit && (
                          <button
                            type="button"
                            disabled={atCap}
                            onClick={() => toggleTransmuteSkill(sk.input)}
                            className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold cursor-pointer disabled:opacity-35 transition-colors ${
                              picked
                                ? 'bg-purple-400 text-slate-950'
                                : 'bg-purple-500/15 hover:bg-purple-500/30 text-purple-200 border border-purple-400/35'
                            }`}
                          >
                            {picked ? 'In Pot' : 'Add'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.forge();
                            onScrapSkill(sk.input);
                          }}
                          title="Disenchant for +25g & +2 Materials"
                          className="py-1.5 px-2 rounded-lg bg-orange-500/15 hover:bg-orange-500 hover:text-slate-950 border border-orange-400/35 text-[10px] font-mono font-bold text-orange-200 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          +25g·2M
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Pawn Broker: Sell Unplaced Skills */}
        {isPawn && (
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Sell Unplaced Skills (+40g Each)
            </div>
            {unplacedSkills.length === 0 ? (
              <div className="rounded-xl bg-[#0A0E16]/80 border border-dashed border-white/10 py-2.5 px-3 text-xs text-slate-400 text-center">
                No unplaced skills available to sell.
              </div>
            ) : (
              <div
                className={`grid gap-2 ${
                  isPhone ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'
                }`}
              >
                {unplacedSkills.map((sk) => (
                  <div
                    key={sk.key}
                    className={`p-2 rounded-xl border ${sk.toneBorder} bg-[#0D121D] flex items-center justify-between gap-2`}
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
                      className="px-2.5 py-1.5 min-h-[32px] rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 border border-emerald-400/45 text-[11px] font-mono font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                    >
                      +40g
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
    </ShopStationShell>
  );
}

/* ============================================================================
 * 4. FORTUNE GOLD ALTAR (VELVET GAMBLING TABLE)
 * ========================================================================== */
interface FortuneAltarPanelProps {
  me: PlayerState;
  stage: number;
  altar: ActiveGambleState;
  onRollGamble: (wager: number) => void;
  onCancel: () => void;
}

export function FortuneAltarPanel({
  me,
  stage,
  altar,
  onRollGamble,
  onCancel,
}: FortuneAltarPanelProps) {
  const [wager, setWager] = useState<number>(() =>
    Math.max(Math.min(me.gold, altar.minWager), Math.min(me.gold, Math.round(me.gold * 0.55)))
  );

  useEffect(() => {
    const minW = Math.min(me.gold, altar.minWager);
    setWager((prev) => Math.max(minW, Math.min(me.gold, prev)));
  }, [me.gold, altar.minWager]);

  const minW = Math.min(me.gold, altar.minWager);
  const canAffordMin = me.gold >= altar.minWager;
  const effectiveWager = canAffordMin
    ? Math.max(altar.minWager, Math.min(me.gold, wager))
    : 0;
  const odds = computeGambleOdds(Math.max(altar.minWager, effectiveWager), stage);
  const relicSharePct = 100 - odds.familiarPct;

  const quickChips = [
    { label: `${altar.minWager}g`, value: altar.minWager },
    { label: '40g Safe', value: 40 },
    { label: '50%', value: Math.max(altar.minWager, Math.round(me.gold * 0.5)) },
    { label: 'All-In', value: me.gold },
  ];

  return (
    <ShopStationShell
      shopId="fortune_altar"
      title={altar.title}
      rightControls={
        <>
          <span className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-lg bg-[#0A0E16]/90 border border-amber-400/40 font-mono text-xs font-bold tabular-nums text-amber-300 shrink-0">
            <Coins className="w-3 h-3" />
            {me.gold}g
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="px-2.5 py-1 min-h-[30px] rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap transition-all"
          >
            Leave
          </button>
        </>
      }
    >
      {/* Wager Dial + Tactile Chips */}
      <div className="rounded-xl bg-[#0B0F19]/90 border border-fuchsia-400/25 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">Gold Offering</span>
            <span className="font-mono text-base font-extrabold tabular-nums text-amber-300">
              {effectiveWager}g
            </span>
          </div>
          <input
            type="range"
            min={minW}
            max={Math.max(minW, me.gold)}
            step={1}
            disabled={!canAffordMin}
            value={effectiveWager}
            onChange={(e) => setWager(Number(e.target.value))}
            aria-label="Gold wager amount"
            className="w-full accent-fuchsia-400 h-2.5 cursor-pointer"
          />
          <div className="grid grid-cols-4 gap-1.5">
            {quickChips.map((qb) => {
              const disabled = !canAffordMin || qb.value > me.gold;
              const active = effectiveWager === qb.value && !disabled;
              return (
                <button
                  key={qb.label}
                  type="button"
                  disabled={disabled}
                  onClick={() => setWager(qb.value)}
                  className={`py-1.5 px-2 min-h-[34px] rounded-lg text-[11px] font-mono font-bold cursor-pointer disabled:opacity-35 transition-all ${
                    active
                      ? 'bg-fuchsia-500 text-slate-950 shadow-md shadow-fuchsia-500/25'
                      : 'bg-[#171C2B] hover:bg-[#232B40] text-slate-200 border border-white/10'
                  }`}
                >
                  {qb.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Visual Probability Ribbon + 5 Crisp Outcome Tiles */}
        <div className="space-y-2">
          <div className="h-3 rounded-full bg-[#090C14] overflow-hidden flex border border-white/10">
            {odds.legendaryPct > 0 && (
              <div className="bg-amber-400 h-full transition-all" style={{ width: `${odds.legendaryPct}%` }} />
            )}
            {odds.epicPct > 0 && (
              <div className="bg-violet-400 h-full transition-all" style={{ width: `${odds.epicPct}%` }} />
            )}
            {odds.rarePct > 0 && (
              <div className="bg-sky-400 h-full transition-all" style={{ width: `${odds.rarePct}%` }} />
            )}
            {odds.commonPct > 0 && (
              <div className="bg-slate-400 h-full transition-all" style={{ width: `${odds.commonPct}%` }} />
            )}
            {odds.bustPct > 0 && (
              <div className="bg-rose-500 h-full transition-all" style={{ width: `${odds.bustPct}%` }} />
            )}
          </div>
          <div className="grid grid-cols-5 gap-1.5 text-center font-mono tabular-nums">
            {[
              { label: 'LEG', pct: odds.legendaryPct, cls: 'text-amber-300 border-amber-400/35 bg-amber-950/30' },
              { label: 'EPIC', pct: odds.epicPct, cls: 'text-violet-300 border-violet-400/35 bg-violet-950/30' },
              { label: 'RARE', pct: odds.rarePct, cls: 'text-sky-300 border-sky-400/35 bg-sky-950/30' },
              { label: 'COM', pct: odds.commonPct, cls: 'text-slate-300 border-slate-500/35 bg-slate-900/50' },
              {
                label: 'BUST',
                pct: odds.bustPct,
                cls:
                  odds.bustPct === 0
                    ? 'text-emerald-300 border-emerald-400/35 bg-emerald-950/30'
                    : 'text-rose-300 border-rose-500/35 bg-rose-950/30',
              },
            ].map((tile) => (
              <div key={tile.label} className={`rounded-lg border py-1.5 px-1 ${tile.cls}`}>
                <div className="text-[9px] opacity-80">{tile.label}</div>
                <div className="text-xs font-extrabold">{tile.pct}%</div>
              </div>
            ))}
          </div>
          <div className="text-[10.5px] font-mono text-center text-cyan-300/90 tabular-nums">
            Drop Pool: {relicSharePct}% Relic · {odds.familiarPct}% Companion
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={!canAffordMin}
            onClick={() => {
              soundFx.loot();
              onRollGamble(effectiveWager);
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2 min-h-[36px] rounded-xl bg-fuchsia-400 hover:bg-fuchsia-300 active:scale-[0.98] disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap transition-all shadow-lg shadow-fuchsia-500/20"
          >
            <Dices className="w-4 h-4" />
            {canAffordMin ? `Wager ${effectiveWager}g & Roll` : `Need ${altar.minWager}g`}
          </button>
        </div>
    </ShopStationShell>
  );
}

/* ============================================================================
 * 5. RELIC ROULETTE WHEEL
 * ========================================================================== */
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

  return (
    <ShopStationShell
      shopId="relic_roulette"
      title={altar.title}
      rightControls={
        <button
          type="button"
          onClick={onCancel}
          className="px-2.5 py-1 min-h-[30px] rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap transition-all"
        >
          Leave
        </button>
      }
    >
      {/* 4 Wheel Sector Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center font-mono">
          <div className="p-2 rounded-xl bg-amber-950/35 border border-amber-400/45 text-amber-200">
            <div className="text-xs font-extrabold">20% JACKPOT</div>
            <div className="text-[10px] text-amber-300/85">+1 Tier &amp; +2 Lv</div>
          </div>
          <div className="p-2 rounded-xl bg-violet-950/35 border border-violet-400/45 text-violet-200">
            <div className="text-xs font-extrabold">40% ASCEND</div>
            <div className="text-[10px] text-violet-300/85">+1 Rarity Tier</div>
          </div>
          <div className="p-2 rounded-xl bg-sky-950/35 border border-sky-400/45 text-sky-200">
            <div className="text-xs font-extrabold">20% REFORGE</div>
            <div className="text-[10px] text-sky-300/85">New Relic + 25g</div>
          </div>
          <div className="p-2 rounded-xl bg-rose-950/35 border border-rose-500/45 text-rose-200">
            <div className="text-xs font-extrabold">20% SHATTER</div>
            <div className="text-[10px] text-rose-300/85">Breaks → 3M + 20g</div>
          </div>
        </div>

        {/* Relic Pedestal Picker */}
        {allRelics.length === 0 ? (
          <div className="rounded-xl bg-[#0A0E16]/80 border border-dashed border-white/10 py-4 px-3 text-xs text-slate-400 text-center">
            No Relics to stake on the Roulette Wheel.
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
                  className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                    isPicked
                      ? 'border-fuchsia-300 bg-fuchsia-950/45 ring-2 ring-fuchsia-400/50'
                      : `${RARITY_BORDER[item.rarity]} bg-[#0D121C] hover:bg-[#171F2E]`
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#161D2C] border border-white/10 inline-flex items-center justify-center shrink-0">
                      <RelicCategoryIcon category={item.category} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-display text-xs font-bold truncate ${RARITY_TEXT[item.rarity]}`}>
                          {item.name}
                          {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                        </span>
                        <span className="text-[10px] text-slate-500 shrink-0">
                          {isEquipped ? 'Eq' : 'Bag'}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate">
                        {formatBonusLine(item.bonus)}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-fuchsia-500/15 border border-fuchsia-400/35 text-[10px] font-mono font-bold capitalize text-fuchsia-200 shrink-0">
                    → {nextRarityLabel(item.rarity)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={!selectedRelic}
            onClick={() => {
              if (!selectedRelic) return;
              soundFx.loot();
              onSpinRelic(selectedRelic.id);
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2 min-h-[36px] rounded-xl bg-fuchsia-400 hover:bg-fuchsia-300 active:scale-[0.98] disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap transition-all shadow-lg shadow-fuchsia-500/20"
          >
            <Dices className="w-4 h-4" />
            {selectedRelic ? `Spin ${selectedRelic.name}` : 'Select a Relic'}
          </button>
        </div>
    </ShopStationShell>
  );
}

/* ============================================================================
 * 6. CURSED 2D6 DICE PIT
 * ========================================================================== */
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
    <ShopStationShell
      shopId="cursed_dice_pit"
      title={`${altar.title} · 2d6`}
      rightControls={
        <>
          <span className="px-2 py-1 min-h-[30px] inline-flex items-center rounded-lg bg-[#0A0E16]/90 border border-orange-400/40 font-mono text-xs text-orange-300 font-bold tabular-nums">
            {me.forgeMaterials}M
          </span>
          <span className="px-2 py-1 min-h-[30px] inline-flex items-center rounded-lg bg-[#0A0E16]/90 border border-rose-400/40 font-mono text-xs text-rose-300 font-bold tabular-nums">
            {me.royaleHp} HP
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="px-2.5 py-1 min-h-[30px] rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap transition-all"
          >
            Leave
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Table A: Material Dice */}
          <div className="rounded-xl bg-[#0C101A] border border-orange-400/40 p-3 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-orange-200 flex items-center gap-1.5">
                  <Anvil className="w-4 h-4 text-orange-400" />
                  Material Dice
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-orange-500/15 text-orange-300">
                  Min 2M
                </span>
              </div>
              <div className="space-y-1 text-[11px] font-mono">
                <div className="flex justify-between text-amber-300">
                  <span>11–12</span>
                  <span>2× Mats + 40g + Epic/Leg</span>
                </div>
                <div className="flex justify-between text-emerald-300">
                  <span>8–10</span>
                  <span>2× Mats + 25g</span>
                </div>
                <div className="flex justify-between text-sky-300">
                  <span>6–7</span>
                  <span>Keep Mats + 20g</span>
                </div>
                <div className="flex justify-between text-rose-400">
                  <span>2–5</span>
                  <span>Lose Wager</span>
                </div>
              </div>
              {canBetMats && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {quickMatBets.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={amt > me.forgeMaterials}
                      onClick={() => setMatBet(amt)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer disabled:opacity-35 transition-colors ${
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
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[40px] rounded-xl bg-orange-500 hover:bg-orange-400 active:scale-[0.98] disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-xs cursor-pointer transition-all"
            >
              <Dices className="w-4 h-4" />
              {canBetMats ? `Bet ${effectiveMatBet}M & Roll 2d6` : 'Need 2+ Materials'}
            </button>
          </div>

          {/* Table B: Blood Dice */}
          <div className="rounded-xl bg-[#0C101A] border border-rose-500/45 p-3 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-rose-200 flex items-center gap-1.5">
                  <Heart className="w-4 h-4 text-rose-400" />
                  Blood Dice
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/15 text-rose-300">
                  10 HP
                </span>
              </div>
              <div className="space-y-1 text-[11px] font-mono">
                <div className="flex justify-between text-amber-300">
                  <span>10–12</span>
                  <span>+110g + 6M + Epic/Leg</span>
                </div>
                <div className="flex justify-between text-emerald-300">
                  <span>6–9</span>
                  <span>+75g + 4 Mats</span>
                </div>
                <div className="flex justify-between text-rose-400">
                  <span>2–5</span>
                  <span>Lose 10 Crown HP</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={!canBetHp}
              onClick={() => {
                soundFx.ultimate();
                onRollDice('hp', 10);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[40px] rounded-xl bg-rose-500 hover:bg-rose-400 active:scale-[0.98] disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-xs cursor-pointer transition-all"
            >
              <Dices className="w-4 h-4" />
              {canBetHp ? 'Wager 10 HP & Roll 2d6' : 'Need >15 Crown HP'}
            </button>
          </div>
      </div>
    </ShopStationShell>
  );
}
