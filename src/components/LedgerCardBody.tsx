import {
  Anvil,
  Crosshair,
  Droplets,
  Flame,
  Heart,
  Layers,
  PawPrint,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import {
  BUILD_PATH_META,
  COMPANION_CATALOG,
  getNextPathThreshold,
  getPathSynergyTier,
  hasClassAffinity,
  MAX_TURN_CARD_STACKS,
  PATH_HIGH_TIER_CARD,
  PREP_SKILL_CATALOG,
  SKILL_CATALOG,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
} from '../shared/gameData';
import {
  BuildPathId,
  GearBonus,
  PlayerState,
  RelicItem,
  ShopItemOffer,
  SkillId,
  StageCard,
} from '../shared/gameTypes';

export type LedgerIconKind =
  | 'atk'
  | 'hp'
  | 'armor'
  | 'shield'
  | 'crit'
  | 'dodge'
  | 'drain'
  | 'curse'
  | 'dmg'
  | 'heal'
  | 'ult'
  | 'cards'
  | 'pet'
  | 'mats'
  | 'spark';

export type LedgerTone =
  | 'purple'
  | 'rose'
  | 'emerald'
  | 'sky'
  | 'amber'
  | 'orange'
  | 'fuchsia'
  | 'slate';

export interface LedgerStatRow {
  icon: LedgerIconKind;
  label: string;
  value: string;
  tone: LedgerTone;
}

export interface LedgerEffectRow {
  trigger: string;
  detail: string;
  metric?: string;
}

export interface LedgerCardSpec {
  title: string;
  roleLine: string;
  pathAccent?: BuildPathId | null;
  stats: LedgerStatRow[];
  rows: LedgerEffectRow[];
  footer: string;
  isUpgrade?: boolean;
  classBonus?: boolean;
  titleColorClass?: string;
}

function LedgerGlyph({ kind, className = 'w-3 h-3' }: { kind: LedgerIconKind; className?: string }) {
  switch (kind) {
    case 'atk':
      return <Swords className={className} />;
    case 'hp':
    case 'heal':
      return <Heart className={className} />;
    case 'armor':
    case 'shield':
      return <Shield className={className} />;
    case 'crit':
      return <Crosshair className={className} />;
    case 'dodge':
      return <Wind className={className} />;
    case 'drain':
      return <Droplets className={className} />;
    case 'curse':
      return <Skull className={className} />;
    case 'dmg':
      return <Flame className={className} />;
    case 'ult':
      return <Zap className={className} />;
    case 'cards':
      return <Layers className={className} />;
    case 'pet':
      return <PawPrint className={className} />;
    case 'mats':
      return <Anvil className={className} />;
    case 'spark':
      return <Sparkles className={className} />;
  }
}

const TONE_TEXT: Record<LedgerTone, string> = {
  purple: 'text-purple-300',
  rose: 'text-rose-300',
  emerald: 'text-emerald-300',
  sky: 'text-sky-300',
  amber: 'text-amber-300',
  orange: 'text-orange-300',
  fuchsia: 'text-fuchsia-300',
  slate: 'text-slate-200',
};

const PATH_LEDGER_ACCENT: Record<
  BuildPathId,
  { border: string; trigger: string; titleHover: string }
> = {
  Warrior: { border: 'border-sky-400/25', trigger: 'text-sky-300', titleHover: 'group-hover:text-sky-200' },
  Bloodbath: { border: 'border-red-400/25', trigger: 'text-red-300', titleHover: 'group-hover:text-red-200' },
  Thief: { border: 'border-yellow-400/25', trigger: 'text-yellow-300', titleHover: 'group-hover:text-yellow-200' },
  Minstrel: { border: 'border-pink-400/25', trigger: 'text-pink-300', titleHover: 'group-hover:text-pink-200' },
  Ranger: { border: 'border-emerald-400/25', trigger: 'text-emerald-300', titleHover: 'group-hover:text-emerald-200' },
  Beastmaster: { border: 'border-lime-400/25', trigger: 'text-lime-300', titleHover: 'group-hover:text-lime-200' },
  Wizard: { border: 'border-amber-400/25', trigger: 'text-amber-300', titleHover: 'group-hover:text-amber-200' },
  Explosion: { border: 'border-orange-400/25', trigger: 'text-orange-300', titleHover: 'group-hover:text-orange-200' },
  Necromancer: { border: 'border-purple-400/25', trigger: 'text-purple-300', titleHover: 'group-hover:text-purple-200' },
  Witch: { border: 'border-fuchsia-400/25', trigger: 'text-fuchsia-300', titleHover: 'group-hover:text-fuchsia-200' },
};

function bonusToLedgerRows(bonus?: GearBonus): LedgerStatRow[] {
  if (!bonus) return [];
  const out: LedgerStatRow[] = [];
  if (bonus.maxHp) out.push({ icon: 'hp', label: 'Max HP', value: `+${bonus.maxHp}`, tone: 'emerald' });
  if (bonus.atk) out.push({ icon: 'atk', label: 'ATK', value: `+${bonus.atk}`, tone: 'amber' });
  if (bonus.def) out.push({ icon: 'armor', label: 'Armor', value: `+${bonus.def}`, tone: 'sky' });
  if (bonus.crit) out.push({ icon: 'crit', label: 'Crit', value: `+${bonus.crit}%`, tone: 'amber' });
  if (bonus.lifesteal) out.push({ icon: 'drain', label: 'Drain', value: `+${bonus.lifesteal}`, tone: 'rose' });
  if (bonus.ultRegen) out.push({ icon: 'ult', label: 'ULT Regen', value: `+${bonus.ultRegen}`, tone: 'amber' });
  return out;
}

/**
 * Parses a shortTag like "17 true · +2 Curse" or "+32 Shd · 16 Thorn" into crisp Icon Ledger rows.
 */
function parseShortTagToRows(shortTag: string): LedgerStatRow[] {
  const parts = shortTag
    .split('·')
    .map((p) => p.trim())
    .filter(Boolean);
  const rows: LedgerStatRow[] = [];

  for (const part of parts.slice(0, 3)) {
    const low = part.toLowerCase();
    if (low.includes('shd') || low.includes('shield')) {
      rows.push({
        icon: 'shield',
        label: 'Shield',
        value: part.replace(/\bshd\b|\bshield\b/gi, '').trim() || part,
        tone: 'sky',
      });
    } else if (low.includes('chant')) {
      rows.push({
        icon: 'dmg',
        label: 'Chant',
        value: part.replace(/\bchants?\b/gi, '').trim() || part,
        tone: 'orange',
      });
    } else if (low.includes('faint')) {
      rows.push({
        icon: 'spark',
        label: 'Recoil',
        value: part,
        tone: 'rose',
      });
    } else if (low.includes('brew')) {
      rows.push({
        icon: 'curse',
        label: 'Brew',
        value: part.replace(/\bbrews?\b/gi, '').trim() || part,
        tone: 'fuchsia',
      });
    } else if (low.includes('detonate')) {
      rows.push({
        icon: 'dmg',
        label: 'Cauldron',
        value: part,
        tone: 'fuchsia',
      });
    } else if (low.includes('hex')) {
      rows.push({
        icon: 'curse',
        label: 'Hex',
        value: part.replace(/\bhex\b/gi, '').trim() || 'Debuff',
        tone: 'fuchsia',
      });
    } else if (low.includes('curse') || low.includes('blight')) {
      rows.push({
        icon: 'curse',
        label: 'Curse',
        value: part.replace(/\bcurse\b|\bblight\b/gi, '').trim() || part,
        tone: 'purple',
      });
    } else if (low.includes('drain') || low.includes('bleed') || low.includes('fury')) {
      rows.push({
        icon: 'drain',
        label: low.includes('drain') ? 'Drain' : 'Blood',
        value: part.replace(/\bdrain\b/gi, '').trim() || part,
        tone: 'rose',
      });
    } else if (low.includes('hp') || low.includes('heal')) {
      rows.push({
        icon: 'heal',
        label: 'Heal',
        value: part.replace(/\bhp\b|\bheal\b/gi, '').trim() || part,
        tone: 'emerald',
      });
    } else if (low.includes('ult') || low.includes('mana')) {
      rows.push({
        icon: 'ult',
        label: 'ULT',
        value: part.replace(/\bult\b|\bmana\b/gi, '').trim() || part,
        tone: 'amber',
      });
    } else if (low.includes('arm')) {
      rows.push({
        icon: 'armor',
        label: 'Armor',
        value: part.replace(/\barm\b|\barmor\b/gi, '').trim() || part,
        tone: 'sky',
      });
    } else if (low.includes('dodge') || low.includes('perf')) {
      rows.push({
        icon: 'dodge',
        label: low.includes('dodge') ? 'Dodge' : 'Tempo',
        value: part.replace(/\bdodge\b/gi, '').trim() || part,
        tone: 'fuchsia',
      });
    } else if (low.includes('pet')) {
      rows.push({
        icon: 'pet',
        label: 'Companion',
        value: part.replace(/\bpet\b/gi, '').trim() || part,
        tone: 'emerald',
      });
    } else if (low.includes('thorn')) {
      rows.push({
        icon: 'shield',
        label: 'Thorns',
        value: part.replace(/\bthorns?\b/gi, '').trim() || part,
        tone: 'sky',
      });
    } else if (low.includes('crit') || low.includes('exec') || low.includes('pierce')) {
      rows.push({
        icon: 'crit',
        label: low.includes('crit') ? 'Crit' : low.includes('exec') ? 'Execute' : 'Pierce',
        value: part.replace(/\bcrit\b|\bexec\b/gi, '').trim() || part,
        tone: 'amber',
      });
    } else if (low.includes('true')) {
      rows.push({
        icon: 'dmg',
        label: 'True Dmg',
        value: part.replace(/\btrue\b/gi, '').trim() || part,
        tone: 'purple',
      });
    } else if (low.includes('dmg') || low.includes('2x') || low.includes('3x')) {
      rows.push({
        icon: 'atk',
        label: 'Damage',
        value: part.replace(/\bdmg\b/gi, '').trim() || part,
        tone: 'orange',
      });
    } else {
      rows.push({
        icon: 'spark',
        label: 'Effect',
        value: part,
        tone: 'amber',
      });
    }
  }
  return rows;
}

function cleanPassiveDescription(raw: string): { trigger: string; detail: string } {
  // Strip redundant "<Path> Passive: " prefix
  let text = raw.replace(/^[A-Za-z' ]+Passive:\s*/i, '').trim();
  const everyMatch = text.match(/^(Every\s+\d+\s+[A-Za-z]+):\s*(.*)$/i);
  if (everyMatch) {
    return { trigger: everyMatch[1], detail: everyMatch[2] };
  }
  const colonIdx = text.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 24) {
    return {
      trigger: text.slice(0, colonIdx).trim(),
      detail: text.slice(colonIdx + 1).trim(),
    };
  }
  return { trigger: 'Passive', detail: text };
}

function cleanActiveDescription(raw: string): string {
  return raw
    .replace(/^Tier\s+II\s*·\s*/i, '')
    .replace(/^CD\s+\d+\s*(\(Stackable\))?\.\s*/i, '')
    .trim();
}

/**
 * Builds an Icon Ledger spec for any Passive Skill (used in both StageMapPanel and LevelUpDraftModal).
 */
export function buildPassiveLedgerSpec(
  skillId: SkillId,
  currentRank: number,
  opts?: { pathCardGain?: number; classMatch?: boolean }
): LedgerCardSpec | null {
  const def = SKILL_CATALOG[skillId];
  if (!def) return null;
  const nextRank = Math.min(def.maxRank, currentRank + 1);
  const isUpgrade = currentRank > 0;
  const stats = bonusToLedgerRows(def.statBonus);
  if (opts?.pathCardGain) {
    stats.push({ icon: 'cards', label: 'Path', value: `+${opts.pathCardGain}`, tone: 'purple' });
  }

  let rows: LedgerEffectRow[];
  if (skillId === 'necromancer_passive') {
    const dmgPerStack = 10 + (nextRank - 1) * 6;
    rows = [
      { trigger: 'On Attack', detail: 'Inflicts +1 Blight Curse (max 5)', metric: '+1 Curse' },
      { trigger: 'Turn End', detail: 'True dmg per stack · cuts foe heals', metric: `${dmgPerStack}/stk · -10` },
    ];
  } else if (skillId === 'necromancer_active') {
    const baseDmg = 25 + (nextRank - 1) * 15;
    const heal = 20 + (nextRank - 1) * 10;
    rows = [
      { trigger: 'Every 3 Turns', detail: 'True void dmg (ignores Armor)', metric: `${baseDmg}+12/stk` },
      { trigger: 'Siphon', detail: 'Restores Hero health on cast', metric: `+${heal} HP` },
    ];
  } else {
    const parsed = cleanPassiveDescription(def.descriptionByRank(nextRank));
    rows = [{ trigger: parsed.trigger, detail: parsed.detail }];
  }

  return {
    title: def.name,
    roleLine: isUpgrade
      ? `Passive · Upgrade R${currentRank} → R${nextRank}`
      : def.kind === 'active' && def.cooldownCount
        ? `Passive · Every ${def.cooldownCount} ${def.cooldownUnit === 'attacks' ? 'Atk' : 'Turns'}`
        : `Passive · Rank 1 / ${def.maxRank}`,
    pathAccent: def.tree,
    stats,
    rows,
    footer: opts?.pathCardGain
      ? `Passive Slot · +${opts.pathCardGain} ${def.tree}`
      : `Passive Slot · Max R${def.maxRank}`,
    isUpgrade,
    classBonus: opts?.classMatch,
  };
}

/**
 * Builds an Icon Ledger spec for any Relic (used in Victory Spoils & Merchant Caravan).
 */
export function buildRelicLedgerSpec(relic: RelicItem): LedgerCardSpec {
  const stats = bonusToLedgerRows(relic.bonus);
  stats.push({
    icon: 'mats',
    label: 'Scrap Value',
    value: `+${relic.scrapMaterials}M`,
    tone: 'orange',
  });
  return {
    title: relic.name,
    roleLine: relic.isScrap
      ? 'Salvaged Scrap · Row 3'
      : `${relic.rarity.toUpperCase()} Relic · ${relic.affinityPath}`,
    pathAccent: relic.affinityPath,
    stats,
    rows: relic.triggerText
      ? [{ trigger: relic.triggerTag || 'Trigger', detail: relic.triggerText }]
      : [],
    footer: relic.isScrap ? 'Scrap at Forge for Materials' : 'Row 3 · Relic Slot',
  };
}

/**
 * Builds an Icon Ledger spec for any StageCard across all 10 paths!
 */
export function buildStageCardLedgerSpec(card: StageCard, me: PlayerState): LedgerCardSpec {
  const pathGain = card.pathCardGain ?? 2;

  // 1) Passive Skill card
  if (card.kind === 'passive_skill' && card.passiveSkillId) {
    const ownedRank = me.ownedPassives?.[card.passiveSkillId] ?? 0;
    const built = buildPassiveLedgerSpec(card.passiveSkillId, ownedRank, {
      pathCardGain: pathGain,
      classMatch: SKILL_CATALOG[card.passiveSkillId]?.preferredClasses.includes(me.classId),
    });
    if (built) return built;
  }

  // 2) Path Unlock / Stack Owned Path
  if (card.kind === 'path_unlock' && card.pathId) {
    const path = card.pathId;
    const meta = BUILD_PATH_META[path];
    const curCards = me.pathCardCounts?.[path] ?? 0;
    const nextCards = curCards + pathGain;
    const curTier = getPathSynergyTier(curCards);
    const nextTier = getPathSynergyTier(nextCards);
    const nextMilestone = getNextPathThreshold(nextCards);
    const unlockedTier =
      nextTier > curTier ? meta.tiers[nextTier - 1] : meta.tiers[Math.max(0, curTier - 1)];
    const highTierName = TURN_CARD_CATALOG[PATH_HIGH_TIER_CARD[path]]?.name ?? 'Signature';
    const coreSkill = card.pathSkillId ? SKILL_CATALOG[card.pathSkillId] : null;
    const displayPath = path === 'Thief' ? 'Assassin' : path;

    const stats: LedgerStatRow[] = [
      { icon: 'cards', label: `${displayPath} Cards`, value: `+${pathGain}`, tone: 'amber' },
      ...bonusToLedgerRows(coreSkill?.statBonus).slice(0, 2),
    ];

    const rows: LedgerEffectRow[] = card.pathIsOwned
      ? [
          {
            trigger: nextTier > curTier ? `Unlocks T${nextTier}` : 'Path Progress',
            detail:
              nextTier > curTier
                ? `${unlockedTier.title}: ${unlockedTier.shortEffect}`
                : nextMilestone
                  ? `${nextMilestone - nextCards} more card${nextMilestone - nextCards === 1 ? '' : 's'} to ${meta.passiveName} Tier ${getPathSynergyTier(nextMilestone)}`
                  : `MAX Tier IV ${meta.passiveName} Active!`,
            metric: `${curCards}→${nextCards}`,
          },
          {
            trigger: 'Tier II Skill',
            detail: `Keeps pool focused & unlocks ${highTierName}`,
            metric: highTierName,
          },
        ]
      : [
          {
            trigger: meta.passiveName,
            detail: meta.tiers[0].detail,
            metric: '4/8/16/32',
          },
          ...(coreSkill
            ? [
                {
                  trigger: 'Core Passive',
                  detail: `Grants ${coreSkill.name} & opens ${displayPath} cards`,
                  metric: coreSkill.statSummary,
                },
              ]
            : []),
        ];

    return {
      title: card.pathIsOwned ? `${meta.displayName} · Stack` : meta.displayName,
      roleLine: card.pathIsOwned
        ? `Owned Path · ${curCards} → ${nextCards} Cards`
        : meta.shortRole,
      pathAccent: path,
      stats,
      rows,
      footer: card.pathIsOwned
        ? `Focused Draft Pool · +${pathGain} ${displayPath}`
        : `Scales at 4 · 8 · 16 · 32 Cards`,
      isUpgrade: Boolean(card.pathIsOwned),
    };
  }

  // 3) Active Turn Card / Starter Card
  if ((card.kind === 'turn_card' || card.kind === 'choose_starter') && card.turnCardId) {
    const def = TURN_CARD_CATALOG[card.turnCardId];
    const ownedStacks = me.ownedTurnCards?.[card.turnCardId] ?? 0;
    const isStack = card.kind === 'turn_card' && ownedStacks > 0 && ownedStacks < MAX_TURN_CARD_STACKS;
    const targetStacks = isStack ? Math.min(MAX_TURN_CARD_STACKS, ownedStacks + 1) : 1;
    const classBonus = hasClassAffinity(me.classId, card.turnCardId);

    const stats = parseShortTagToRows(def.shortTag(targetStacks));
    if (card.kind === 'turn_card') {
      stats.push({ icon: 'cards', label: `${def.path === 'Thief' ? 'Assassin' : def.path}`, value: `+${pathGain}`, tone: 'purple' });
    }

    return {
      title: def.name,
      roleLine: isStack
        ? `Active ${def.kindLabel} · Stack ×${ownedStacks} → ×${targetStacks}`
        : def.highTier
          ? `Tier II Signature · CD ${def.cooldownTurns}`
          : `Active ${def.kindLabel} · CD ${def.cooldownTurns}`,
      pathAccent: def.path,
      stats,
      rows: [
        {
          trigger: `CD ${def.cooldownTurns}`,
          detail: cleanActiveDescription(def.descriptionByStacks(targetStacks)),
          metric: isStack ? `×${targetStacks}` : undefined,
        },
      ],
      footer: `Row 1 · Active Slot · CD ${def.cooldownTurns}`,
      isUpgrade: isStack,
      classBonus,
    };
  }

  // 4) Preparation Skill
  if (card.kind === 'choose_prep' && card.prepSkillId) {
    const def = PREP_SKILL_CATALOG[card.prepSkillId];
    const stats = parseShortTagToRows(def.shortTag);
    stats.push({ icon: 'cards', label: def.path === 'Thief' ? 'Assassin' : def.path, value: `+${pathGain}`, tone: 'sky' });
    return {
      title: def.name,
      roleLine: 'Preparation · Triggers Battle Start',
      pathAccent: def.path,
      stats,
      rows: [
        {
          trigger: 'Battle Start',
          detail: def.description.replace(/^Battle Start:\s*/i, '').trim(),
          metric: 'Turn 0',
        },
      ],
      footer: 'Row 1 · Preparation Slot',
    };
  }

  // 5) Ultimate Skill
  if (card.kind === 'choose_ultimate' && card.ultimateId) {
    const def = ULTIMATE_CHOICE_CATALOG[card.ultimateId];
    const stats = parseShortTagToRows(def.shortTag);
    stats.push({ icon: 'ult', label: 'Mana Cost', value: '100 ULT', tone: 'amber' });
    return {
      title: def.name,
      roleLine: 'Ultimate · Fires at 100 Mana',
      pathAccent: def.path,
      stats,
      rows: [
        {
          trigger: 'At 100 ULT',
          detail: def.description.replace(/^At 100 ULT:\s*/i, '').trim(),
        },
      ],
      footer: `Row 1 · Ultimate Slot · +${pathGain} Path`,
    };
  }

  // 6) Relic Vault card
  if (card.offeredRelic) {
    return buildRelicLedgerSpec(card.offeredRelic);
  }

  // 7) Companion Recruit card
  if (card.companionId) {
    const compDef = COMPANION_CATALOG[card.companionId];
    const ownedComp = me.ownedCompanions?.find((c) => c.id === card.companionId);
    const targetRank = card.companionRankGrant ?? (ownedComp ? Math.min(3, ownedComp.rank + 1) : 1);
    return {
      title: compDef.name,
      roleLine: ownedComp
        ? `Companion · Upgrade R${ownedComp.rank} → R${targetRank}`
        : `Companion · Rank ${targetRank}`,
      pathAccent: 'Beastmaster',
      stats: [
        { icon: 'pet', label: 'Role', value: compDef.role, tone: 'emerald' },
        { icon: 'ult', label: 'Cadence', value: `Every ${compDef.cooldownTurns}T`, tone: 'sky' },
      ],
      rows: [
        {
          trigger: `Rank ${targetRank}`,
          detail: compDef.descriptionByRank(targetRank),
        },
      ],
      footer: 'Row 3 · Companion Slot',
      isUpgrade: Boolean(ownedComp),
    };
  }

  // 8) Slot Unlock / Special Reward / Training / Generic
  const stats = parseShortTagToRows(card.rewardSummary);
  return {
    title: card.title,
    roleLine: card.categoryLabel,
    pathAccent: card.pathId ?? null,
    stats,
    rows: [{ trigger: 'Effect', detail: card.description }],
    footer: card.kind === 'slot_unlock' ? 'Permanent Board Expansion' : 'Round Reward',
  };
}

/**
 * Builds an Icon Ledger spec for any Merchant Caravan or Arcane Academy Shop Offer!
 */
export function buildShopOfferLedgerSpec(item: ShopItemOffer, me: PlayerState): LedgerCardSpec {
  if (item.kind === 'relic' && item.relic) {
    return buildRelicLedgerSpec(item.relic);
  }

  if (item.kind === 'active_card' && item.turnCardId) {
    const def = TURN_CARD_CATALOG[item.turnCardId];
    const owned = me.ownedTurnCards?.[item.turnCardId] ?? 0;
    const nextStacks = Math.min(MAX_TURN_CARD_STACKS, owned + 1);
    const isStack = owned > 0;
    const stats = parseShortTagToRows(def.shortTag(nextStacks));
    stats.push({ icon: 'cards', label: def.path === 'Thief' ? 'Assassin' : def.path, value: '+2', tone: 'purple' });
    return {
      title: def.name,
      roleLine: isStack ? `Active · Stack ×${owned} → ×${nextStacks}` : `Active ${def.kindLabel} · CD ${def.cooldownTurns}`,
      pathAccent: def.path,
      stats,
      rows: [
        {
          trigger: `CD ${def.cooldownTurns}`,
          detail: cleanActiveDescription(def.descriptionByStacks(nextStacks)),
        },
      ],
      footer: 'Row 1 · Active Skill',
      isUpgrade: isStack,
      classBonus: hasClassAffinity(me.classId, item.turnCardId),
    };
  }

  if (item.kind === 'passive_skill' && item.passiveSkillId) {
    const ownedRank = me.ownedPassives?.[item.passiveSkillId] ?? 0;
    const built = buildPassiveLedgerSpec(item.passiveSkillId, ownedRank, {
      pathCardGain: 2,
      classMatch: SKILL_CATALOG[item.passiveSkillId]?.preferredClasses.includes(me.classId),
    });
    if (built) return built;
  }

  if (item.kind === 'companion_pack' && item.companionId) {
    const compDef = COMPANION_CATALOG[item.companionId];
    const owned = me.ownedCompanions?.find((c) => c.id === item.companionId);
    const nextRank = owned ? Math.min(3, owned.rank + 1) : 1;
    return {
      title: compDef.name,
      roleLine: owned ? `Upgrade R${owned.rank} → R${nextRank}` : 'Companion Contract · R1',
      pathAccent: 'Beastmaster',
      stats: [
        { icon: 'pet', label: 'Role', value: compDef.role, tone: 'emerald' },
        { icon: 'ult', label: 'Cadence', value: `Every ${compDef.cooldownTurns}T`, tone: 'sky' },
      ],
      rows: [{ trigger: `Rank ${nextRank}`, detail: compDef.descriptionByRank(nextRank) }],
      footer: 'Row 3 · Companion Slot',
      isUpgrade: Boolean(owned),
    };
  }

  if (item.kind === 'war_tonic' && item.statBonus) {
    return {
      title: item.title,
      roleLine: 'Permanent Hero Upgrade',
      stats: bonusToLedgerRows(item.statBonus),
      rows: [{ trigger: 'Permanent', detail: 'Applied immediately to your Hero stats for the whole run.' }],
      footer: 'Instant Stat Boost',
    };
  }

  if (item.kind === 'forge_pack' && item.materialsGain) {
    return {
      title: item.title,
      roleLine: 'Blacksmith Supplies',
      stats: [
        { icon: 'mats', label: 'Materials', value: `+${item.materialsGain}M`, tone: 'orange' },
        { icon: 'spark', label: 'Owned', value: `${me.forgeMaterials}M`, tone: 'slate' },
      ],
      rows: [{ trigger: 'Forge Use', detail: 'Craft, temper, or upgrade Relics at the Blacksmith Forge.' }],
      footer: 'Instant Resource Gain',
    };
  }

  if (item.kind === 'crown_salve' && item.crownHpGain) {
    const missing = Math.max(0, me.maxRoyaleHp - me.royaleHp);
    const actualHeal = Math.min(missing, item.crownHpGain);
    return {
      title: item.title,
      roleLine: 'Crown Vitality Tonic',
      stats: [
        { icon: 'heal', label: 'Crown HP', value: `+${actualHeal}`, tone: 'emerald' },
        { icon: 'hp', label: 'Current', value: `${me.royaleHp}/${me.maxRoyaleHp}`, tone: 'rose' },
      ],
      rows: [{ trigger: 'Immediate', detail: 'Restores Crown Royale HP to keep you alive longer in Arena.' }],
      footer: 'Instant Vitality Heal',
    };
  }

  return {
    title: item.title,
    roleLine: 'Shop Ware',
    stats: [],
    rows: [{ trigger: 'Effect', detail: item.description }],
    footer: 'Merchant Offer',
  };
}

/**
 * Approved "2 · Ledger" unified card body:
 * Clean two-column RPG spec sheet with zero clipped text and zero harsh black boxes.
 */
export function LedgerCardBody({
  spec,
  isPhone = false,
}: {
  spec: LedgerCardSpec;
  isPhone?: boolean;
}) {
  const accent = spec.pathAccent
    ? PATH_LEDGER_ACCENT[spec.pathAccent]
    : { border: 'border-amber-400/20', trigger: 'text-amber-300', titleHover: 'group-hover:text-amber-200' };

  return (
    <div className={`flex-1 flex flex-col ${isPhone ? 'gap-1.5' : 'gap-2'}`}>
      <div>
        <h3
          className={`font-display font-bold transition-colors leading-tight ${
            spec.titleColorClass ?? 'text-slate-50'
          } ${accent.titleHover} ${isPhone ? 'text-[11px]' : 'text-[15px] sm:text-base'}`}
        >
          {spec.title}
        </h3>
        <span className={`block font-mono text-slate-400 mt-0.5 ${isPhone ? 'text-[8px]' : 'text-[10px]'}`}>
          {spec.roleLine}
        </span>
      </div>

      {/* Soft Translucent Two-Column Ledger */}
      <div className={`rounded-lg bg-white/[0.04] border ${accent.border} divide-y divide-white/8 flex-1`}>
        {spec.stats.map((st, idx) => (
          <div
            key={`st-${idx}`}
            className={`flex items-center justify-between gap-1.5 ${
              isPhone ? 'px-1.5 py-1 text-[9px]' : 'px-2.5 py-1 text-[11px]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 text-slate-300 min-w-0">
              <LedgerGlyph kind={st.icon} className={`w-3 h-3 shrink-0 ${TONE_TEXT[st.tone]}`} />
              <span className="truncate">{st.label}</span>
            </span>
            <span className={`font-mono font-bold tabular-nums shrink-0 ${TONE_TEXT[st.tone]}`}>
              {st.value}
            </span>
          </div>
        ))}
        {spec.rows.map((row, idx) => (
          <div
            key={`rw-${idx}`}
            className={`${isPhone ? 'px-1.5 py-1 text-[9px]' : 'px-2.5 py-1.5 text-[11px]'} space-y-0.5`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className={`font-mono text-[9px] uppercase tracking-wider font-semibold ${accent.trigger}`}>
                {row.trigger}
              </span>
              {row.metric && (
                <span className="font-mono font-bold tabular-nums text-[10px] text-amber-200 shrink-0">
                  {row.metric}
                </span>
              )}
            </div>
            <p className="text-slate-200/95 leading-snug">{row.detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-auto text-[9px] sm:text-[10px] font-mono text-slate-400 flex items-center justify-between gap-1">
        <span className="truncate">{spec.footer}</span>
        {spec.classBonus ? (
          <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold shrink-0">
            <Sparkles className="w-2.5 h-2.5" />
            Class Bonus
          </span>
        ) : spec.isUpgrade ? (
          <span className="text-emerald-300 font-semibold shrink-0">UPGRADE</span>
        ) : null}
      </div>
    </div>
  );
}
