import {
  COMPANION_CATALOG,
  computeBuildProfile,
  computeBuildTitle,
  computeRelicMetrics,
  evaluatePathMatchup,
  getActiveSynergiesAndCombos,
  getCritEveryN,
  getDefaultPrepSkill,
  getDefaultUltimateId,
  getOverflowCritDamage,
  getPathSynergyTier,
  getRelicTriggerValues,
  getUltimateDisplayName,
  hasClassAffinity,
  HERO_CLASSES,
  MAX_BONUS_ULT_PER_TURN,
  MAX_MANA,
  MAX_TURN_SLOTS,
  PREP_SKILL_CATALOG,
  TURN_CARD_CATALOG,
} from './gameData';
import {
  BuildPathId,
  CombatantSnapshot,
  CombatEvent,
  CombatInitiativeInfo,
  CombatReplay,
  CombatSideBreakdown,
  HeroClassId,
  PathSynergyTier,
  PlayerCompanion,
  PlayerState,
  RelicItem,
  RelicTriggerId,
  SkillId,
  TurnSlotEntry,
} from './gameTypes';

export function playerToCombatant(player: PlayerState): CombatantSnapshot {
  const relicMetrics = computeRelicMetrics(player.equippedRelics);
  const buildProfile =
    player.buildProfile ??
    computeBuildProfile(
      player.skills,
      player.pathCardCounts,
      player.unlockedPaths,
      player.turnSlots
    );
  const prepSkillId = player.prepSkillId ?? null;
  const ultimateId = player.ultimateId ?? null;
  return {
    id: player.id,
    name: player.name,
    classId: player.classId,
    level: player.level,
    isBot: player.isBot,
    maxHp: player.stats.maxHp,
    maxMana: MAX_MANA,
    atk: player.stats.atk,
    def: player.stats.def,
    spd: Math.max(1, Math.round(player.stats.spd)),
    crit: player.stats.crit,
    lifesteal: player.stats.lifesteal,
    ultRegen: player.stats.ultRegen,
    ultimateName: getUltimateDisplayName(player.classId, ultimateId),
    prepSkillId,
    ultimateId,
    skills: player.skills.map((s) => ({ ...s })),
    unlockedPaths: [...(player.unlockedPaths ?? [])],
    pathCardCounts: player.pathCardCounts ? { ...player.pathCardCounts } : undefined,
    turnSlots: (player.turnSlots ?? []).map((s) => (s ? { ...s } : null)),
    companion: player.companions?.[0]
      ? { ...player.companions[0] }
      : player.companion
        ? { ...player.companion }
        : null,
    companions: (player.companions?.length
      ? player.companions
      : player.companion
        ? [player.companion]
        : []
    ).map((c) => ({ ...c })),
    buildProfile,
    buildTitle: player.buildTitle ?? computeBuildTitle(player.classId, buildProfile),
    equippedRelics: player.equippedRelics.map((r) => ({
      ...r,
      bonus: { ...r.bonus },
    })),
    relicPowerScore: relicMetrics.relicPowerScore,
    equippedRelicCount: relicMetrics.equippedRelicCount,
    relicUpgradeTotal: relicMetrics.relicUpgradeTotal,
  };
}

type DamageCategory =
  | 'basicDmg'
  | 'skillDmg'
  | 'relicDmg'
  | 'thornsDmg'
  | 'companionDmg'
  | 'dotDmg';

interface FighterStatsAccumulator {
  basicDmg: number;
  skillDmg: number;
  relicDmg: number;
  thornsDmg: number;
  companionDmg: number;
  dotDmg: number;
  shieldAbsorbed: number;
  healingDone: number;
  critCount: number;
  relicProcs: number;
}

interface FighterRuntime {
  side: 'left' | 'right';
  snap: CombatantSnapshot;
  relics: RelicItem[];
  turnSlots: (TurnSlotEntry | null)[];
  effectiveCompanion: PlayerCompanion | null;
  effectiveCompanions: PlayerCompanion[];
  isSpiritWolf: boolean;
  hp: number;
  shield: number;
  mana: number; // 0 → 100 ULT bar
  turnCount: number;
  attackCount: number;
  critAttackCounter: number;
  hitsTaken: number;
  evasionHits: number;
  vowStacks: number;
  momentumStacks: number;
  secondWindUsed: boolean;
  sequenceCursor: number;
  bonusAtk: number;
  bonusDef: number;
  bonusCrit: number;
  bonusLifesteal: number;
  prepThornReady: boolean;
  turnBonusUltGained: number;
  curseStacks: number;
  vengeanceStacks: number;
  shreddedDef: number;
  thornsEmpowered: boolean;
  predatorMarked: boolean;
  warHornUsedThisTurn: boolean;
  flatMatchupBonus: number;
  skillRanks: Map<SkillId, number>;
  synergyIds: Set<string>;
  pathTiers: Record<BuildPathId, PathSynergyTier>;
  stats: FighterStatsAccumulator;
}

function getRank(f: FighterRuntime, id: SkillId): number {
  return f.skillRanks.get(id) ?? 0;
}

function getRelicsByTrigger(f: FighterRuntime, triggerId: RelicTriggerId): RelicItem[] {
  return f.relics.filter((r) => !r.isScrap && r.triggerId === triggerId);
}

function getCurrentAtk(f: FighterRuntime): number {
  const warRank = getRank(f, 'warrior_passive');
  const perStack = warRank > 0 || f.pathTiers.Warrior > 0 ? 2 : 1;
  return f.snap.atk + f.bonusAtk + f.vengeanceStacks * perStack;
}

function getCurrentDef(f: FighterRuntime): number {
  return Math.max(0, f.snap.def + f.bonusDef + f.vengeanceStacks - f.shreddedDef);
}

function getCurrentCrit(f: FighterRuntime): number {
  return Math.max(0, f.snap.crit + f.bonusCrit);
}

function getCurrentLifesteal(f: FighterRuntime): number {
  return Math.max(0, f.snap.lifesteal + f.bonusLifesteal);
}

/**
 * Deterministic Crit cadence: every N attacks lands a guaranteed Crit (zero RNG / zero percentages).
 */
function consumeAttackCrit(actor: FighterRuntime): boolean {
  actor.critAttackCounter += 1;
  const everyN = getCritEveryN(getCurrentCrit(actor));
  if (actor.critAttackCounter >= everyN) {
    actor.critAttackCounter = 0;
    return true;
  }
  return false;
}

/**
 * Crystal-clear flat Armor mitigation:
 * Armor directly subtracts flat damage (min 4 dmg so every strike lands meaningfully).
 */
function calcFlatMitigatedDamage(
  rawDmg: number,
  targetArmor: number,
  ignoreArmorFlat = 0,
  flatMatchupBonus = 0
): number {
  const effectiveArmor = Math.max(0, Math.round(targetArmor - ignoreArmorFlat));
  return Math.max(4, Math.round(rawDmg - effectiveArmor + flatMatchupBonus));
}

function scaleTrueDmg(raw: number, flatMatchupBonus = 0): number {
  return Math.max(4, Math.round(raw + flatMatchupBonus));
}

function createRuntime(
  side: 'left' | 'right',
  snap: CombatantSnapshot,
  flatMatchupBonus: number
): FighterRuntime {
  const skillRanks = new Map<SkillId, number>();
  for (const s of snap.skills ?? []) {
    skillRanks.set(s.id, s.rank);
  }
  const synergyIds = new Set(getActiveSynergiesAndCombos(snap.skills ?? []).map((x) => x.id));
  const counts = snap.pathCardCounts;
  const pathTiers: Record<BuildPathId, PathSynergyTier> = {
    Warrior: getPathSynergyTier(counts?.Warrior ?? 0),
    Thief: getPathSynergyTier(counts?.Thief ?? 0),
    Ranger: getPathSynergyTier(counts?.Ranger ?? 0),
    Wizard: getPathSynergyTier(counts?.Wizard ?? 0),
    Necromancer: getPathSynergyTier(counts?.Necromancer ?? 0),
  };

  const relics = snap.equippedRelics ?? [];
  const turnSlots: (TurnSlotEntry | null)[] = Array.from(
    { length: MAX_TURN_SLOTS },
    (_, i) => (snap.turnSlots?.[i] ? { ...snap.turnSlots[i]! } : null)
  );

  const warPassRank = skillRanks.get('warrior_passive') ?? 0;
  const wizPassRank = skillRanks.get('wizard_passive') ?? 0;
  const relicCount = snap.equippedRelicCount ?? relics.length;
  const relicUpgradeTotal = snap.relicUpgradeTotal ?? 0;

  let startingShield = 0;
  if (warPassRank > 0) {
    startingShield += 25 + warPassRank * 15;
  }
  if (pathTiers.Warrior > 0) {
    startingShield += [0, 25, 55, 95, 160][pathTiers.Warrior];
  }
  if (wizPassRank > 0) {
    startingShield += (15 + wizPassRank * 10) * Math.max(1, relicCount + relicUpgradeTotal);
  }
  if (pathTiers.Wizard >= 2) {
    startingShield += pathTiers.Wizard >= 4 ? 60 : 30;
  }
  if (synergyIds.has('combo_runeforged_bastion')) {
    startingShield += Math.max(1, relicCount) * 16;
  }

  const prisms = relics.filter((r) => !r.isScrap && r.triggerId === 'runeforged_prism');
  for (const prism of prisms) {
    const vals = getRelicTriggerValues('runeforged_prism', prism.rarity, prism.upgradeLevel);
    startingShield += vals.secondary;
  }

  const shieldMasteryRank = skillRanks.get('warrior_shield_mastery') ?? 0;
  if (shieldMasteryRank > 0 && startingShield > 0) {
    startingShield += [0, 10, 18, 28][shieldMasteryRank] ?? 0;
  }

  const battleFervorRank = skillRanks.get('warrior_battle_fervor') ?? 0;
  const startingMana =
    snap.classId === 'monster' || !snap.ultimateId
      ? 0
      : Math.min(MAX_MANA, [0, 15, 28, 42][battleFervorRank] ?? 0);

  const rngPassRank = skillRanks.get('ranger_passive') ?? 0;
  const rngActRank = skillRanks.get('ranger_active') ?? 0;
  const hasRanger =
    rngPassRank > 0 ||
    rngActRank > 0 ||
    pathTiers.Ranger > 0 ||
    snap.unlockedPaths?.includes('Ranger') ||
    snap.prepSkillId === 'warden_pack_call' ||
    snap.ultimateId === 'warden_alpha_stampede' ||
    turnSlots.some((s) => s && (s.cardId === 'wild_shot' || s.cardId === 'alpha_roar'));
  const rawComps: PlayerCompanion[] = snap.companions?.length
    ? snap.companions.map((c) => ({ ...c }))
    : snap.companion
      ? [{ ...snap.companion }]
      : [];
  let isSpiritWolf = false;
  if (rawComps.length === 0 && hasRanger) {
    rawComps.push({
      id: 'iron_hound',
      rank: Math.max(1, rngPassRank || rngActRank || pathTiers.Ranger || 1),
    });
    isSpiritWolf = true;
  }
  const effectiveCompanion: PlayerCompanion | null = rawComps[0] ?? null;

  return {
    side,
    snap,
    relics,
    turnSlots,
    effectiveCompanion,
    effectiveCompanions: rawComps,
    isSpiritWolf,
    hp: snap.maxHp,
    shield: startingShield,
    mana: startingMana,
    turnCount: 0,
    attackCount: 0,
    critAttackCounter: 0,
    hitsTaken: 0,
    evasionHits: 0,
    vowStacks: 0,
    momentumStacks: 0,
    secondWindUsed: false,
    sequenceCursor: 0,
    bonusAtk: 0,
    bonusDef: 0,
    bonusCrit: 0,
    bonusLifesteal: 0,
    prepThornReady: false,
    turnBonusUltGained: 0,
    curseStacks: 0,
    vengeanceStacks: 0,
    shreddedDef: 0,
    thornsEmpowered: false,
    predatorMarked: false,
    warHornUsedThisTurn: false,
    flatMatchupBonus,
    skillRanks,
    synergyIds,
    pathTiers,
    stats: {
      basicDmg: 0,
      skillDmg: 0,
      relicDmg: 0,
      thornsDmg: 0,
      companionDmg: 0,
      dotDmg: 0,
      shieldAbsorbed: 0,
      healingDone: 0,
      critCount: 0,
      relicProcs: prisms.length,
    },
  };
}

/**
 * Adds Ultimate charge.
 * - `uncapped = true`: flat turn ULT regen, Wait & Focus, and Battle-Start Preparation.
 * - `uncapped = false`: skill / passive / relic bonus ULT, capped at +25 per turn so high Attack Speed cannot spam Ultimates!
 */
function addUlt(fighter: FighterRuntime, amount: number, uncapped = false): number {
  if (fighter.snap.classId === 'monster' || !fighter.snap.ultimateId || amount <= 0) return 0;
  const rounded = Math.round(amount);
  let granted = rounded;
  if (!uncapped) {
    const remainingBudget = Math.max(0, MAX_BONUS_ULT_PER_TURN - fighter.turnBonusUltGained);
    granted = Math.min(rounded, remainingBudget);
    fighter.turnBonusUltGained += granted;
  }
  if (granted <= 0) return 0;
  fighter.mana = Math.min(MAX_MANA, fighter.mana + granted);
  return granted;
}

function addCurse(defender: FighterRuntime, attacker: FighterRuntime, stacks: number): void {
  const tierCap =
    attacker.pathTiers.Necromancer >= 4
      ? 9
      : attacker.pathTiers.Necromancer >= 3
        ? 7
        : 5;
  const maxStacks = Math.max(tierCap, attacker.synergyIds.has('syn_necromancer') ? 7 : 5);
  defender.curseStacks = Math.min(maxStacks, defender.curseStacks + stacks);
}

function buildSideBreakdown(f: FighterRuntime): CombatSideBreakdown {
  const s = f.stats;
  const rawTotal =
    s.basicDmg + s.skillDmg + s.relicDmg + s.thornsDmg + s.companionDmg + s.dotDmg;
  const totalSafe = Math.max(1, rawTotal);
  const buckets: Array<{ label: string; value: number }> = [
    { label: 'Attacks', value: s.basicDmg },
    { label: 'Cards & Ult', value: s.skillDmg },
    { label: 'Relic Triggers', value: s.relicDmg },
    { label: 'Thorns', value: s.thornsDmg },
    { label: 'Familiar', value: s.companionDmg },
    { label: 'Blight Curse', value: s.dotDmg },
  ];
  buckets.sort((a, b) => b.value - a.value);
  const top = buckets[0];
  return {
    totalDmg: rawTotal,
    basicDmg: s.basicDmg,
    skillDmg: s.skillDmg,
    relicDmg: s.relicDmg,
    thornsDmg: s.thornsDmg,
    companionDmg: s.companionDmg,
    dotDmg: s.dotDmg,
    shieldAbsorbed: s.shieldAbsorbed,
    healingDone: s.healingDone,
    critCount: s.critCount,
    relicProcs: s.relicProcs,
    topSourceLabel: top.label,
    topSourcePct: Math.round((top.value / totalSafe) * 100),
  };
}

function buildCombatVerdict(params: {
  winner: FighterRuntime;
  loser: FighterRuntime;
  winnerBreakdown: CombatSideBreakdown;
  loserBreakdown: CombatSideBreakdown;
  winnerMatchupBonusPct: number;
  mode: 'pve' | 'pvp';
}): { verdictHeadline: string; verdictTip: string } {
  const { winner, loser, winnerBreakdown, loserBreakdown, winnerMatchupBonusPct, mode } = params;
  const wName = winner.snap.name;
  const wTotal = Math.max(1, winnerBreakdown.totalDmg);
  const relicShare = winnerBreakdown.relicDmg / wTotal;
  const thornsShare = winnerBreakdown.thornsDmg / wTotal;
  const companionShare = winnerBreakdown.companionDmg / wTotal;
  const dotShare = winnerBreakdown.dotDmg / wTotal;
  const skillShare = winnerBreakdown.skillDmg / wTotal;

  if (winnerBreakdown.thornsDmg >= 40 && thornsShare >= 0.2) {
    return {
      verdictHeadline: `${wName}'s Thorns punished every strike (${winnerBreakdown.thornsDmg} reflected dmg)`,
      verdictTip:
        'Counter Thorns with Necromancer Curse cards (true damage) or Wizard burst instead of rapid attacks.',
    };
  }
  if (winnerBreakdown.relicDmg >= 40 && relicShare >= 0.24) {
    return {
      verdictHeadline: `${wName}'s Relic Triggers carried (${winnerBreakdown.relicProcs} procs · ${winnerBreakdown.relicDmg} dmg)`,
      verdictTip:
        'Counter Wizard Relic engines with Thief Crits or high-stack Turn 1 burst before procs snowball.',
    };
  }
  if (winnerBreakdown.companionDmg >= 45 && companionShare >= 0.28) {
    return {
      verdictHeadline: `${wName}'s Familiar Pack overwhelmed the duel (${winnerBreakdown.companionDmg} companion dmg)`,
      verdictTip:
        'Slot Turn 1 burst or Thief tempo to drop the hero before their Familiar cycles.',
    };
  }
  if (winnerBreakdown.dotDmg >= 45 && dotShare >= 0.26) {
    return {
      verdictHeadline: `${wName}'s Blight Curse melted armor (${winnerBreakdown.dotDmg} true curse dmg)`,
      verdictTip:
        'Put high-burst Turn Cards in Slots 1–2 to end the duel before Curse stacks explode.',
    };
  }
  if (
    winnerBreakdown.shieldAbsorbed >= 80 &&
    winnerBreakdown.shieldAbsorbed > loserBreakdown.shieldAbsorbed * 1.45
  ) {
    return {
      verdictHeadline: `${wName}'s Shields absorbed ${winnerBreakdown.shieldAbsorbed} dmg and won the attrition`,
      verdictTip:
        "Equip Executioner's Coin (shatters Shields on Crit) or stack Soul Bolt to pierce Shields.",
    };
  }
  if (
    winnerBreakdown.critCount >= 2 &&
    winnerBreakdown.basicDmg + winnerBreakdown.skillDmg >= wTotal * 0.55
  ) {
    return {
      verdictHeadline: `${wName} landed ${winnerBreakdown.critCount} Crits to break the frontline`,
      verdictTip:
        'Put Aegis Slam or Spiked Fortress in Slot 1 to absorb Turn 1 burst and reflect Thorns.',
    };
  }
  if (winnerMatchupBonusPct > 0 && mode === 'pvp') {
    return {
      verdictHeadline: `${wName} leveraged +${winnerMatchupBonusPct} flat Build Path Counter dmg`,
      verdictTip:
        'Scout rival Build Paths and splash a counter Turn Card or Trigger Relic into your 3 slots.',
    };
  }
  if (
    winnerBreakdown.healingDone >= 65 &&
    winnerBreakdown.healingDone > loserBreakdown.healingDone * 1.5
  ) {
    return {
      verdictHeadline: `${wName} out-sustained the duel with +${winnerBreakdown.healingDone} HP restored`,
      verdictTip:
        'Draft Soul Bolt (anti-heal) or stack Fireball / Guillotine Cut in Slots 3–4 for low-HP executes.',
    };
  }
  if (skillShare >= 0.36) {
    return {
      verdictHeadline: `${wName}'s Turn Sequence & Ultimate dominated (${winnerBreakdown.skillDmg} dmg)`,
      verdictTip:
        'Stack duplicate Turn Cards (x2–x4) and place Aether Surge in Slot 1 to race your 100 ULT faster.',
    };
  }
  return {
    verdictHeadline: `${wName} won on raw turn tempo (${winnerBreakdown.totalDmg} total dmg vs ${loser.snap.name})`,
    verdictTip:
      'Reorder your Turn 1–5 sequence so Shields block early and Execute/Detonate cards land mid-fight.',
  };
}

export function simulateCombat(params: {
  id: string;
  mode: 'pve' | 'pvp';
  stage: number;
  biomeHue?: string;
  left: CombatantSnapshot;
  right: CombatantSnapshot;
  isGhostOpponent?: boolean;
}): CombatReplay {
  const { id, mode, stage, biomeHue, left, right, isGhostOpponent } = params;

  const leftProfile =
    left.buildProfile ??
    computeBuildProfile(left.skills ?? [], left.pathCardCounts, left.unlockedPaths, left.turnSlots);
  const rightProfile =
    right.buildProfile ??
    computeBuildProfile(
      right.skills ?? [],
      right.pathCardCounts,
      right.unlockedPaths,
      right.turnSlots
    );

  const leftMatchup =
    mode === 'pvp'
      ? evaluatePathMatchup(leftProfile, rightProfile)
      : { status: 'even' as const, bonusPct: 0, headline: 'PvE Hunt', detail: '' };
  const rightMatchup =
    mode === 'pvp'
      ? evaluatePathMatchup(rightProfile, leftProfile)
      : { status: 'even' as const, bonusPct: 0, headline: 'PvE Hunt', detail: '' };

  const leftMatchupBonus = mode === 'pvp' ? leftMatchup.bonusPct : 0;
  const rightMatchupBonus = mode === 'pvp' ? rightMatchup.bonusPct : 0;

  const fighters: { left: FighterRuntime; right: FighterRuntime } = {
    left: createRuntime('left', left, leftMatchupBonus),
    right: createRuntime('right', right, rightMatchupBonus),
  };

  const events: CombatEvent[] = [];
  let clockMs = 120;

  const nextTime = (stepMs = 480) => {
    clockMs += stepMs;
    return clockMs;
  };

  const snapState = () => ({
    leftHp: fighters.left.hp,
    leftShield: fighters.left.shield,
    leftMana: fighters.left.mana,
    rightHp: fighters.right.hp,
    rightShield: fighters.right.shield,
    rightMana: fighters.right.mana,
  });

  // Determine Turn Order: Roll 1d6 + Attack Speed (+Prep Initiative bonus)
  const getPrepInitBonus = (prepId?: string | null) =>
    prepId === 'shadowblade_quickstep' ? 2 : prepId === 'warden_hunters_focus' ? 1 : 0;
  const leftDice = 1 + Math.floor(Math.random() * 6);
  const rightDice = 1 + Math.floor(Math.random() * 6);
  const leftPrepBonus = getPrepInitBonus(fighters.left.snap.prepSkillId);
  const rightPrepBonus = getPrepInitBonus(fighters.right.snap.prepSkillId);
  const leftTotal = leftDice + fighters.left.snap.spd + leftPrepBonus;
  const rightTotal = rightDice + fighters.right.snap.spd + rightPrepBonus;

  const firstSide: 'left' | 'right' =
    rightTotal > leftTotal
      ? 'right'
      : leftTotal > rightTotal
        ? 'left'
        : fighters.right.snap.spd > fighters.left.snap.spd
          ? 'right'
          : fighters.left.snap.spd > fighters.right.snap.spd
            ? 'left'
            : fighters.right.snap.atk > fighters.left.snap.atk
              ? 'right'
              : 'left';
  const secondSide: 'left' | 'right' = firstSide === 'left' ? 'right' : 'left';
  const turnOrder: ['left' | 'right', 'left' | 'right'] = [firstSide, secondSide];

  const initiative: CombatInitiativeInfo = {
    leftDice,
    leftSpd: fighters.left.snap.spd,
    leftPrepBonus,
    leftTotal,
    rightDice,
    rightSpd: fighters.right.snap.spd,
    rightPrepBonus,
    rightTotal,
    firstSide,
  };

  function applyHealToTarget(
    target: FighterRuntime,
    rawHeal: number,
    opponent: FighterRuntime,
    overhealToShield = false
  ): { healed: number; overflowShield: number } {
    if (rawHeal <= 0) return { healed: 0, overflowShield: 0 };
    const hasAntiHeal =
      opponent.skillRanks.has('necromancer_passive') || opponent.pathTiers.Necromancer >= 2;
    const antiHealPenalty = target.curseStacks > 0 && hasAntiHeal ? 10 : 0;
    const actual = Math.max(1, Math.round(rawHeal) - antiHealPenalty);
    const missing = Math.max(0, target.snap.maxHp - target.hp);
    const healed = Math.min(missing, actual);
    const overflowShield = overhealToShield ? Math.max(0, actual - healed) : 0;
    target.hp = Math.min(target.snap.maxHp, target.hp + healed);
    if (overflowShield > 0) {
      target.shield += overflowShield;
    }
    target.stats.healingDone += healed;
    return { healed, overflowShield };
  }

  function applyCrimsonGuillotineBonus(
    actor: FighterRuntime,
    defender: FighterRuntime,
    baseDmg: number
  ): { finalDmg: number; bonusDmg: number } {
    if (defender.hp > defender.snap.maxHp * 0.5 || baseDmg <= 0) {
      return { finalDmg: baseDmg, bonusDmg: 0 };
    }
    const guillotines = getRelicsByTrigger(actor, 'crimson_guillotine');
    if (guillotines.length === 0) return { finalDmg: baseDmg, bonusDmg: 0 };
    let bonusDmg = 0;
    for (const rel of guillotines) {
      bonusDmg += getRelicTriggerValues('crimson_guillotine', rel.rarity, rel.upgradeLevel)
        .primary;
    }
    actor.stats.relicDmg += bonusDmg;
    actor.stats.relicProcs += guillotines.length;
    return { finalDmg: baseDmg + bonusDmg, bonusDmg };
  }

  function triggerVengeanceHammer(
    holder: FighterRuntime,
    enemy: FighterRuntime,
    turn: number,
    reason: 'Shield Break' | '4th Attack'
  ) {
    if (holder.hp <= 0 || enemy.hp <= 0) return;
    const hammers = getRelicsByTrigger(holder, 'vengeance_hammer');
    if (hammers.length === 0) return;
    let totalSlam = 0;
    let totalShield = 0;
    for (const rel of hammers) {
      const vals = getRelicTriggerValues('vengeance_hammer', rel.rarity, rel.upgradeLevel);
      totalSlam += scaleTrueDmg(vals.primary, holder.flatMatchupBonus);
      totalShield += vals.secondary;
    }
    holder.shield += totalShield;
    holder.stats.relicProcs += hammers.length;
    applyDamageToTarget(enemy, totalSlam, holder, 'relicDmg', turn, false);
    events.push({
      timeMs: nextTime(220),
      turnNumber: turn,
      actorSide: holder.side,
      targetSide: enemy.side,
      type: 'relic',
      damage: totalSlam,
      shieldGained: totalShield,
      fxTag: 'relic_trigger',
      skillLabel: `Relic: Vengeance Hammer (${reason})`,
      ...snapState(),
      note: `RELIC! ${holder.snap.name}'s Vengeance Hammer slams for ${totalSlam} dmg & +${totalShield} Shield!`,
    });
  }

  function gainShield(f: FighterRuntime, rawAmount: number): number {
    if (rawAmount <= 0) return 0;
    const masteryRank = getRank(f, 'warrior_shield_mastery');
    const flatBonus = masteryRank > 0 ? [0, 10, 18, 28][masteryRank] ?? 0 : 0;
    const finalAmt = Math.round(rawAmount) + flatBonus;
    f.shield += finalAmt;
    return finalAmt;
  }

  function applyDamageToTarget(
    target: FighterRuntime,
    rawDmg: number,
    source: FighterRuntime | null,
    category: DamageCategory | null,
    turn: number,
    allowShieldBreakTrigger = true
  ): void {
    let remaining = Math.max(0, Math.round(rawDmg));
    if (remaining > 0 && (category === 'basicDmg' || category === 'skillDmg')) {
      const resolveRank = getRank(target, 'warrior_steel_resolve');
      if (resolveRank > 0) {
        const flatRed = [0, 5, 9, 14][resolveRank] ?? 0;
        remaining = Math.max(4, remaining - flatRed);
      }
      // Assassin Passive: Smoke Step (every 3 hits taken, or every 2 at R3, sidestep to reduce dmg & gain Shield)
      const evaRank = getRank(target, 'thief_shadow_evasion');
      if (evaRank > 0) {
        target.evasionHits += 1;
        const interval = evaRank >= 3 ? 2 : 3;
        if (target.evasionHits % interval === 0) {
          const cut = [0, 22, 36, 45][evaRank] ?? 22;
          const smokeShd = gainShield(target, [0, 14, 22, 32][evaRank] ?? 14);
          remaining = Math.max(4, remaining - cut);
          events.push({
            timeMs: nextTime(170),
            turnNumber: turn,
            actorSide: target.side,
            targetSide: target.side,
            type: 'combo',
            damage: 0,
            shieldGained: smokeShd,
            fxTag: 'shadow',
            skillLabel: 'Passive: Smoke Step',
            ...snapState(),
            note: `PASSIVE! ${target.snap.name}'s Smoke Step cuts ${cut} dmg & raises +${smokeShd} Shield!`,
          });
        }
      }
    }
    if (source && category && remaining > 0) {
      source.stats[category] += remaining;
    }
    const hadShield = target.shield > 0;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      target.stats.shieldAbsorbed += absorbed;
      remaining -= absorbed;
    }
    target.hp = Math.max(0, target.hp - remaining);

    // Warrior Passive: Second Wind (once per battle below half HP)
    const swRank = getRank(target, 'warrior_second_wind');
    if (
      swRank > 0 &&
      !target.secondWindUsed &&
      target.hp > 0 &&
      target.hp < Math.round(target.snap.maxHp / 2)
    ) {
      target.secondWindUsed = true;
      const opp = target.side === 'left' ? fighters.right : fighters.left;
      const swHeal = applyHealToTarget(target, [0, 55, 90, 130][swRank] ?? 55, opp).healed;
      const swShield = gainShield(target, [0, 45, 75, 110][swRank] ?? 45);
      events.push({
        timeMs: nextTime(220),
        turnNumber: turn,
        actorSide: target.side,
        targetSide: target.side,
        type: 'combo',
        damage: 0,
        healGained: swHeal || undefined,
        shieldGained: swShield || undefined,
        fxTag: 'juggernaut',
        skillLabel: 'Passive: Second Wind',
        ...snapState(),
        note: `PASSIVE! ${target.snap.name}'s Second Wind triggers (+${swHeal} HP, +${swShield} Shield)!`,
      });
    }

    if (allowShieldBreakTrigger && hadShield && target.shield === 0 && target.hp > 0 && source) {
      triggerVengeanceHammer(target, source, turn, 'Shield Break');
    }
  }

  function triggerAetherScepter(actor: FighterRuntime, defender: FighterRuntime, turn: number) {
    if (actor.hp <= 0 || defender.hp <= 0) return;
    const scepters = getRelicsByTrigger(actor, 'aether_scepter');
    if (scepters.length === 0) return;
    let totalSurge = 0;
    for (const rel of scepters) {
      const vals = getRelicTriggerValues('aether_scepter', rel.rarity, rel.upgradeLevel);
      totalSurge += scaleTrueDmg(vals.primary, actor.flatMatchupBonus);
    }
    actor.stats.relicProcs += scepters.length;
    applyDamageToTarget(defender, totalSurge, actor, 'relicDmg', turn, true);
    events.push({
      timeMs: nextTime(220),
      turnNumber: turn,
      actorSide: actor.side,
      targetSide: defender.side,
      type: 'relic',
      damage: totalSurge,
      fxTag: 'relic_trigger',
      skillLabel: 'Relic: Aether Scepter',
      ...snapState(),
      note: `RELIC! ${actor.snap.name}'s Aether Scepter surges for ${totalSurge} true dmg!`,
    });
  }

  function fireCompanionAction(
    actor: FighterRuntime,
    defender: FighterRuntime,
    turn: number,
    flatPowerBonus = 0,
    customLabel?: string,
    damageBucket: DamageCategory = 'companionDmg',
    specificComp?: PlayerCompanion
  ) {
    const comp = specificComp ?? actor.effectiveCompanion;
    if (!comp || actor.hp <= 0 || defender.hp <= 0) return;

    const def = COMPANION_CATALOG[comp.id];
    const rngPassRank = getRank(actor, 'ranger_passive');
    const rngTier = actor.pathTiers.Ranger;
    const hasPackSov = actor.synergyIds.has('syn_ranger');
    const effRank = comp.rank + (hasPackSov ? 1 : 0);
    const bmFlatBonus = rngPassRank * 10 + flatPowerBonus;
    const tierFlatBonus = [0, 12, 24, 40, 64][rngTier];
    const predatorBonus =
      actor.synergyIds.has('combo_predators_mark') && defender.predatorMarked ? 24 : 0;
    if (predatorBonus > 0) defender.predatorMarked = false;

    const relicBonus = actor.synergyIds.has('combo_relic_bound_familiar')
      ? (actor.snap.equippedRelicCount ?? 0) * 12
      : 0;
    const guardianArmorBonus = actor.synergyIds.has('combo_guardian_pack')
      ? getCurrentDef(actor)
      : 0;
    const ignoreArmorFlat = hasPackSov || rngTier >= 4 ? 12 : 4;
    const compName = actor.isSpiritWolf ? 'Spirit Wolf' : def.name;
    const label = customLabel ?? `${compName} R${effRank}`;

    let dmg = 0;
    let shieldGained = 0;
    let healGained = 0;
    let fxTag: CombatEvent['fxTag'] = 'beastmaster';
    let note = '';

    if (comp.id === 'ember_fox') {
      const raw =
        20 +
        (effRank - 1) * 14 +
        tierFlatBonus +
        bmFlatBonus +
        predatorBonus +
        relicBonus +
        guardianArmorBonus;
      dmg = calcFlatMitigatedDamage(raw, getCurrentDef(defender), ignoreArmorFlat, actor.flatMatchupBonus);
      applyDamageToTarget(defender, dmg, actor, damageBucket, turn, true);
      addCurse(defender, actor, 1);
      fxTag = 'fire';
      note = `${label} fires an Ember Bolt for ${dmg} dmg & +1 Curse!`;
    } else if (comp.id === 'frost_owl') {
      const raw =
        16 +
        (effRank - 1) * 12 +
        tierFlatBonus +
        bmFlatBonus +
        predatorBonus +
        relicBonus +
        guardianArmorBonus;
      dmg = calcFlatMitigatedDamage(raw, getCurrentDef(defender), ignoreArmorFlat, actor.flatMatchupBonus);
      shieldGained = gainShield(
        actor,
        20 + (effRank - 1) * 14 + Math.round(tierFlatBonus / 2) + Math.max(0, bmFlatBonus)
      );
      applyDamageToTarget(defender, dmg, actor, damageBucket, turn, true);
      fxTag = 'frost';
      note = `${label} chills ${defender.snap.name} (${dmg} dmg, +${shieldGained} Shield)`;
    } else if (comp.id === 'iron_hound') {
      const raw =
        24 +
        (effRank - 1) * 15 +
        tierFlatBonus +
        bmFlatBonus +
        predatorBonus +
        relicBonus +
        guardianArmorBonus;
      dmg = calcFlatMitigatedDamage(
        raw,
        getCurrentDef(defender),
        Math.max(10, ignoreArmorFlat),
        actor.flatMatchupBonus
      );
      applyDamageToTarget(defender, dmg, actor, damageBucket, turn, true);
      fxTag = predatorBonus > 0 ? 'predators_mark' : 'beastmaster';
      note = `${label} lunges for ${dmg} piercing dmg (ignores ${Math.max(10, ignoreArmorFlat)} Armor)`;
    } else {
      healGained = applyHealToTarget(
        actor,
        22 + (effRank - 1) * 14 + Math.round(tierFlatBonus / 2) + Math.max(0, bmFlatBonus),
        defender
      ).healed;
      const ultGain = addUlt(actor, 10);
      if (rngPassRank > 0 || hasPackSov || rngTier > 0) {
        dmg = scaleTrueDmg(
          14 + effRank * 8 + tierFlatBonus + Math.max(0, bmFlatBonus),
          actor.flatMatchupBonus
        );
        applyDamageToTarget(defender, dmg, actor, damageBucket, turn, true);
      }
      fxTag = 'heal';
      note = `${label} restores +${healGained} HP${ultGain > 0 ? ` & +${ultGain} ULT` : ''}${dmg ? ` (${dmg} radiant dmg)` : ''}`;
    }

    if ((hasPackSov || rngTier >= 3) && dmg > 0) {
      healGained += applyHealToTarget(actor, 16, defender).healed;
    }
    if (actor.synergyIds.has('combo_guardian_pack')) {
      shieldGained += gainShield(actor, 18);
      fxTag = 'guardian_pack';
    }
    if (actor.synergyIds.has('combo_plague_hound')) {
      addCurse(defender, actor, 1);
      healGained += applyHealToTarget(actor, 14, defender).healed;
      fxTag = 'plague_hound';
    }
    if (actor.synergyIds.has('combo_relic_bound_familiar') && relicBonus > 0) {
      fxTag = 'relic_bound_familiar';
    }

    const packAegisRelics = getRelicsByTrigger(actor, 'packleader_aegis');
    if (packAegisRelics.length > 0) {
      let aegisShield = 0;
      let aegisHeal = 0;
      for (const rel of packAegisRelics) {
        const vals = getRelicTriggerValues('packleader_aegis', rel.rarity, rel.upgradeLevel);
        aegisShield += vals.primary;
        aegisHeal += vals.secondary;
      }
      shieldGained += gainShield(actor, aegisShield);
      const healed = applyHealToTarget(actor, aegisHeal, defender).healed;
      healGained += healed;
      actor.stats.relicProcs += packAegisRelics.length;
      note += ` · Packleader Aegis (+${aegisShield} Shield, +${healed} HP)`;
    }

    events.push({
      timeMs: nextTime(360),
      turnNumber: turn,
      actorSide: actor.side,
      targetSide: dmg > 0 ? defender.side : actor.side,
      type: damageBucket === 'relicDmg' ? 'relic' : 'companion',
      damage: dmg,
      shieldGained: shieldGained || undefined,
      healGained: healGained || undefined,
      fxTag: damageBucket === 'relicDmg' ? 'relic_trigger' : fxTag,
      skillLabel: label,
      ...snapState(),
      note,
    });
  }

  function triggerAlphaWarHorn(
    actor: FighterRuntime,
    defender: FighterRuntime,
    turn: number,
    isUltimate: boolean
  ) {
    if (actor.hp <= 0 || defender.hp <= 0) return;
    const horns = getRelicsByTrigger(actor, 'alpha_war_horn');
    if (horns.length === 0) return;
    if (!isUltimate && actor.warHornUsedThisTurn) return;
    actor.warHornUsedThisTurn = true;

    let flatBonus = 0;
    for (const rel of horns) {
      flatBonus += getRelicTriggerValues('alpha_war_horn', rel.rarity, rel.upgradeLevel).primary;
    }
    actor.stats.relicProcs += horns.length;

    if (actor.effectiveCompanion) {
      fireCompanionAction(
        actor,
        defender,
        turn,
        flatBonus,
        'Relic: Alpha War-Horn Strike',
        'relicDmg'
      );
    } else {
      const fangDmg = calcFlatMitigatedDamage(
        getCurrentAtk(actor) + 14 + flatBonus,
        getCurrentDef(defender),
        10,
        actor.flatMatchupBonus
      );
      applyDamageToTarget(defender, fangDmg, actor, 'relicDmg', turn, true);
      events.push({
        timeMs: nextTime(240),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'relic',
        damage: fangDmg,
        fxTag: 'relic_trigger',
        skillLabel: 'Relic: Alpha War-Horn (Spectral Fang)',
        ...snapState(),
        note: `RELIC! ${actor.snap.name}'s Alpha War-Horn summons a Spectral Fang for ${fangDmg} dmg!`,
      });
    }
  }

  function triggerCritFollowups(actor: FighterRuntime, defender: FighterRuntime, turn: number) {
    if (defender.hp <= 0) return;
    actor.stats.critCount += 1;

    if (actor.synergyIds.has('combo_predators_mark')) {
      defender.predatorMarked = true;
    }
    if (actor.synergyIds.has('combo_juggernaut_cleave')) {
      gainShield(actor, 20);
    }
    const titanGripRank = getRank(actor, 'warrior_titan_grip');
    if (titanGripRank > 0) {
      const tgShd = gainShield(actor, [0, 22, 36, 52][titanGripRank] ?? 22);
      events.push({
        timeMs: nextTime(180),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: actor.side,
        type: 'combo',
        damage: 0,
        shieldGained: tgShd,
        fxTag: 'shield',
        skillLabel: "Passive: Titan's Grip",
        ...snapState(),
        note: `PASSIVE! ${actor.snap.name}'s Titan's Grip raises +${tgShd} Shield on Crit!`,
      });
    }

    // Assassin Passive: Heartseeker (shred -2/-3/-4 Armor on Crit; bonus dmg applied directly in critFlatBonus)
    const hsRank = getRank(actor, 'thief_heartseeker');
    if (hsRank > 0) {
      defender.shreddedDef += [0, 2, 3, 4][hsRank] ?? 2;
    }

    // Assassin Passive: Crimson Thirst (heal +18/+30/+45 HP on Crit)
    const ctRank = getRank(actor, 'thief_crimson_thirst');
    if (ctRank > 0 && actor.hp > 0) {
      const ctHeal = applyHealToTarget(actor, [0, 18, 30, 45][ctRank] ?? 18, defender).healed;
      if (ctHeal > 0) {
        events.push({
          timeMs: nextTime(170),
          turnNumber: turn,
          actorSide: actor.side,
          targetSide: actor.side,
          type: 'combo',
          damage: 0,
          healGained: ctHeal,
          fxTag: 'heal',
          skillLabel: 'Passive: Crimson Thirst',
          ...snapState(),
          note: `PASSIVE! ${actor.snap.name}'s Crimson Thirst drains +${ctHeal} HP on Crit!`,
        });
      }
    }

    const coins = getRelicsByTrigger(actor, 'executioners_coin');
    if (coins.length > 0 && defender.hp > 0) {
      let totalBurst = 0;
      let totalShatter = 0;
      for (const rel of coins) {
        const vals = getRelicTriggerValues('executioners_coin', rel.rarity, rel.upgradeLevel);
        totalBurst += scaleTrueDmg(vals.primary, actor.flatMatchupBonus);
        totalShatter += vals.secondary;
      }
      const shatteredShield = Math.min(defender.shield, totalShatter);
      if (shatteredShield > 0) {
        defender.shield -= shatteredShield;
      }
      actor.stats.relicProcs += coins.length;
      applyDamageToTarget(defender, totalBurst, actor, 'relicDmg', turn, true);
      events.push({
        timeMs: nextTime(210),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'relic',
        damage: totalBurst,
        fxTag: 'relic_trigger',
        skillLabel: "Relic: Executioner's Coin",
        ...snapState(),
        note: `RELIC! Executioner's Coin deals ${totalBurst} true crit burst${
          shatteredShield > 0 ? ` & shatters ${shatteredShield} Shield` : ''
        }!`,
      });
    }

    triggerAlphaWarHorn(actor, defender, turn, false);

    if (actor.synergyIds.has('syn_thief') && defender.hp > 0) {
      const followDmg = scaleTrueDmg(22, actor.flatMatchupBonus);
      applyDamageToTarget(defender, followDmg, actor, 'skillDmg', turn, true);
      events.push({
        timeMs: nextTime(210),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: followDmg,
        fxTag: 'executioner',
        skillLabel: 'Phantom Slash',
        ...snapState(),
        note: `MASTERY! Phantom Executioner slices for +${followDmg} true follow-up damage!`,
      });
    }

    if (
      actor.synergyIds.has('combo_reapers_verdict') &&
      defender.curseStacks > 0 &&
      defender.hp > 0
    ) {
      const stacks = defender.curseStacks;
      const rvDmg = scaleTrueDmg(stacks * 12, actor.flatMatchupBonus);
      applyDamageToTarget(defender, rvDmg, actor, 'skillDmg', turn, true);
      const rvHeal = applyHealToTarget(actor, 14, defender).healed;
      events.push({
        timeMs: nextTime(220),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: rvDmg,
        healGained: rvHeal || undefined,
        fxTag: 'reapers_verdict',
        skillLabel: "Combo: Reaper's Verdict",
        ...snapState(),
        note: `COMBO! Reaper's Verdict detonates ${stacks} Curse stacks (${rvDmg} true dmg, +${rvHeal} HP)`,
      });
    }
  }

  function triggerThornsOnHit(victim: FighterRuntime, attacker: FighterRuntime, turn: number) {
    if (victim.hp <= 0 || attacker.hp <= 0) return;
    victim.hitsTaken += 1;

    // Warrior Passive: Vengeance Vow (gain ATK + Armor on hit, up to 6 stacks)
    const vowRank = getRank(victim, 'warrior_vengeance_vow');
    if (vowRank > 0 && victim.vowStacks < 6) {
      victim.vowStacks += 1;
      victim.bonusAtk += [0, 2, 3, 4][vowRank] ?? 2;
      victim.bonusDef += 1;
    }

    // Warrior Passive: Counter Slam (every 2 hits taken counters for 18/30/44 + Armor dmg)
    const reflexRank = getRank(victim, 'warrior_shield_bash_reflex');
    if (reflexRank > 0 && victim.hitsTaken % 2 === 0 && attacker.hp > 0) {
      const cRaw = ([0, 18, 30, 44][reflexRank] ?? 18) + getCurrentDef(victim);
      const cDmg = calcFlatMitigatedDamage(cRaw, getCurrentDef(attacker), 0, victim.flatMatchupBonus);
      applyDamageToTarget(attacker, cDmg, victim, 'skillDmg', turn, true);
      events.push({
        timeMs: nextTime(200),
        turnNumber: turn,
        actorSide: victim.side,
        targetSide: attacker.side,
        type: 'combo',
        damage: cDmg,
        fxTag: 'juggernaut',
        skillLabel: 'Passive: Counter Slam',
        ...snapState(),
        note: `COUNTER! ${victim.snap.name}'s Counter Slam bashes ${attacker.snap.name} for ${cDmg} dmg!`,
      });
      if (attacker.hp <= 0) return;
    }

    // Assassin Passive: Phantom Riposte (every 2 hits taken counter-slashes for 20/34/50 + 1/2 ATK piercing dmg)
    const riposteRank = getRank(victim, 'thief_phantom_guard');
    if (riposteRank > 0 && victim.hitsTaken % 2 === 0 && attacker.hp > 0) {
      const rRaw = ([0, 20, 34, 50][riposteRank] ?? 20) + Math.round(getCurrentAtk(victim) / 2);
      const rDmg = calcFlatMitigatedDamage(rRaw, getCurrentDef(attacker), 8, victim.flatMatchupBonus);
      applyDamageToTarget(attacker, rDmg, victim, 'skillDmg', turn, true);
      events.push({
        timeMs: nextTime(200),
        turnNumber: turn,
        actorSide: victim.side,
        targetSide: attacker.side,
        type: 'combo',
        damage: rDmg,
        fxTag: 'shadow',
        skillLabel: 'Passive: Phantom Riposte',
        ...snapState(),
        note: `RIPOSTE! ${victim.snap.name}'s Phantom Riposte slashes ${attacker.snap.name} for ${rDmg} piercing dmg!`,
      });
      if (attacker.hp <= 0) return;
    }

    const prepThornBonus = victim.prepThornReady ? 20 : 0;
    if (victim.prepThornReady) victim.prepThornReady = false;

    // Deterministic reflect cadence: Thorns reflect every 2 hits taken (zero % chance!)
    const isReflectHit = victim.hitsTaken % 2 === 0;
    const warRank = isReflectHit ? getRank(victim, 'warrior_passive') : 0;
    const thornmailRank = isReflectHit ? getRank(victim, 'warrior_thornmail') : 0;
    const thornmailFlat = [0, 24, 40, 60][thornmailRank] ?? 0;
    const warTier = isReflectHit ? victim.pathTiers.Warrior : 0;
    const tierThorns = [0, 18, 32, 50, 76][warTier];
    const bulwarks = isReflectHit ? getRelicsByTrigger(victim, 'spiked_bulwark') : [];
    if (
      warRank <= 0 &&
      thornmailFlat <= 0 &&
      tierThorns <= 0 &&
      bulwarks.length === 0 &&
      prepThornBonus <= 0
    ) {
      return;
    }

    const maxVengeance = victim.synergyIds.has('syn_warrior') ? 12 : 8;
    let bulwarkThorns = 0;
    let bulwarkVeng = 0;
    for (const rel of bulwarks) {
      const vals = getRelicTriggerValues('spiked_bulwark', rel.rarity, rel.upgradeLevel);
      bulwarkThorns += vals.primary;
      bulwarkVeng += vals.secondary;
    }

    if (warRank > 0 || warTier > 0 || bulwarkVeng > 0) {
      victim.vengeanceStacks = Math.min(
        maxVengeance,
        victim.vengeanceStacks + Math.max(1, (warRank > 0 || warTier > 0 ? 1 : 0) + bulwarkVeng)
      );
    }

    let skillThorns = prepThornBonus + tierThorns + thornmailFlat;
    if (warRank > 0) {
      const baseThorns = 18 + (warRank - 1) * 10;
      const synBonus = victim.synergyIds.has('syn_warrior') ? 16 : 0;
      const empBonus = victim.thornsEmpowered ? 14 : 0;
      victim.thornsEmpowered = false;
      skillThorns += baseThorns + synBonus + empBonus;
    }
    if (victim.synergyIds.has('combo_runeforged_bastion') && skillThorns > 0) {
      const rc = Math.max(1, victim.snap.equippedRelicCount ?? victim.relics.length);
      skillThorns += rc * 8;
    }

    let thornsDmg = scaleTrueDmg(skillThorns + bulwarkThorns, victim.flatMatchupBonus);
    let healGained = 0;
    let fxTag: CombatEvent['fxTag'] =
      warRank > 0 || warTier > 0 || thornmailFlat > 0 ? 'thorns' : 'relic_trigger';
    let label =
      (warRank > 0 || warTier > 0 || thornmailFlat > 0) && bulwarks.length > 0
        ? `Spiked Bulwark + Thorns (x${victim.vengeanceStacks})`
        : bulwarks.length > 0
          ? `Relic: Spiked Bulwark (x${victim.vengeanceStacks})`
          : thornmailFlat > 0 && warRank <= 0
            ? 'Thornmail Plate'
            : prepThornBonus > 0 && warRank <= 0 && warTier <= 0
              ? 'Thorn Oath Reflect'
              : `Iron Bastion Thorns (x${victim.vengeanceStacks})`;

    if ((warRank > 0 || warTier > 0) && victim.synergyIds.has('combo_juggernaut_cleave')) {
      thornsDmg += 16;
      fxTag = 'spiked_tempest';
      label = 'Combo: Iron Assassin';
    }
    if ((warRank > 0 || warTier > 0) && victim.synergyIds.has('combo_cursed_iron')) {
      addCurse(attacker, victim, 1);
      healGained = applyHealToTarget(victim, 12, attacker).healed;
      fxTag = 'cursed_iron';
      label = 'Combo: Cursed Iron';
    }

    if (bulwarks.length > 0) {
      victim.stats.relicProcs += bulwarks.length;
    }

    applyDamageToTarget(attacker, thornsDmg, victim, 'thornsDmg', turn, true);
    events.push({
      timeMs: nextTime(220),
      turnNumber: turn,
      actorSide: victim.side,
      targetSide: attacker.side,
      type: warRank > 0 || warTier > 0 || thornmailFlat > 0 ? 'thorns' : 'relic',
      damage: thornsDmg,
      healGained: healGained || undefined,
      fxTag,
      skillLabel: label,
      ...snapState(),
      note: `${victim.snap.name}'s ${label} reflects ${thornsDmg} true dmg!`,
    });
  }

  function maybeFireUltimate(actor: FighterRuntime, defender: FighterRuntime, turn: number) {
    if (
      actor.snap.classId === 'monster' ||
      !actor.snap.ultimateId ||
      actor.mana < MAX_MANA ||
      actor.hp <= 0 ||
      defender.hp <= 0
    ) {
      return;
    }
    actor.mana = 0;
    const clsId = actor.snap.classId as HeroClassId;
    const ultimateId = actor.snap.ultimateId;
    const ultName = getUltimateDisplayName(clsId, ultimateId);
    const curAtk = getCurrentAtk(actor);
    const halfAtk = Math.round(curAtk / 2);
    const curArmor = getCurrentDef(actor);
    const enemyArmor = getCurrentDef(defender);

    let baseDmg = 0;
    let shieldGained = 0;
    let healGained = 0;
    let note = '';
    let isStampede = false;

    switch (ultimateId) {
      // ---- VANGUARD ----
      case 'vanguard_sunbreaker': {
        baseDmg = calcFlatMitigatedDamage(50 + curAtk, enemyArmor, 0, actor.flatMatchupBonus);
        shieldGained = gainShield(actor, 55);
        break;
      }
      case 'vanguard_aegis_fortress': {
        shieldGained = gainShield(actor, 75);
        healGained = applyHealToTarget(actor, 45, defender).healed;
        baseDmg = calcFlatMitigatedDamage(25 + curArmor, enemyArmor, 0, actor.flatMatchupBonus);
        break;
      }
      case 'vanguard_judgement_hammer': {
        baseDmg = calcFlatMitigatedDamage(40 + curAtk + curArmor * 2, enemyArmor, 12, actor.flatMatchupBonus);
        defender.shreddedDef += 4;
        break;
      }

      // ---- SHADOWBLADE ----
      case 'shadowblade_eclipse': {
        baseDmg = calcFlatMitigatedDamage(curAtk * 2 + 35, enemyArmor, 14, actor.flatMatchupBonus);
        actor.stats.critCount += 1;
        break;
      }
      case 'shadowblade_phantom_flurry': {
        const hit = calcFlatMitigatedDamage(22 + halfAtk, enemyArmor, 6, actor.flatMatchupBonus);
        baseDmg = hit * 3;
        defender.shreddedDef += 3;
        break;
      }
      case 'shadowblade_crimson_reap': {
        const execBonus = defender.hp <= Math.round(defender.snap.maxHp / 2) ? 35 : 0;
        baseDmg = calcFlatMitigatedDamage(55 + curAtk + execBonus, enemyArmor, 8, actor.flatMatchupBonus);
        healGained = applyHealToTarget(actor, 30, defender).healed;
        break;
      }

      // ---- PYROMANCER ----
      case 'pyromancer_supernova': {
        baseDmg = scaleTrueDmg(55 + curAtk, actor.flatMatchupBonus);
        addCurse(defender, actor, 2);
        break;
      }
      case 'pyromancer_meteor_cataclysm': {
        baseDmg = scaleTrueDmg(70 + curAtk, actor.flatMatchupBonus);
        defender.shreddedDef += 4;
        break;
      }
      case 'pyromancer_phoenix_flare': {
        baseDmg = calcFlatMitigatedDamage(45 + curAtk, enemyArmor, 8, actor.flatMatchupBonus);
        healGained = applyHealToTarget(actor, 40, defender).healed;
        shieldGained = gainShield(actor, 30);
        break;
      }

      // ---- WARDEN ----
      case 'warden_storm_volley': {
        baseDmg = calcFlatMitigatedDamage(45 + curAtk, enemyArmor, 0, actor.flatMatchupBonus);
        break;
      }
      case 'warden_alpha_stampede': {
        isStampede = true;
        shieldGained = gainShield(actor, 35);
        break;
      }
      case 'warden_sanctuary_roots': {
        healGained = applyHealToTarget(actor, 50, defender).healed;
        shieldGained = gainShield(actor, 60);
        baseDmg = calcFlatMitigatedDamage(30 + curAtk, enemyArmor, 10, actor.flatMatchupBonus);
        break;
      }

      // ---- NECROMANCER ----
      case 'necromancer_soul_harvest': {
        baseDmg = scaleTrueDmg(50 + curAtk, actor.flatMatchupBonus);
        addCurse(defender, actor, 2);
        break;
      }
      case 'necromancer_plague_eruption': {
        addCurse(defender, actor, 2);
        baseDmg = scaleTrueDmg(35 + Math.max(1, defender.curseStacks) * 22, actor.flatMatchupBonus);
        break;
      }
      case 'necromancer_lich_aegis': {
        healGained = applyHealToTarget(actor, 45, defender).healed;
        shieldGained = gainShield(actor, 65);
        addCurse(defender, actor, 2);
        break;
      }
    }

    const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseDmg);
    if (baseDmg > 0) {
      applyDamageToTarget(defender, baseDmg, actor, 'skillDmg', turn, true);
    }
    if (bonusDmg > 0) {
      applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
    }

    if ((ultimateId === 'warden_storm_volley' || ultimateId === 'necromancer_soul_harvest') && finalDmg > 0) {
      healGained = applyHealToTarget(actor, 40, defender).healed;
    }

    const parts: string[] = [];
    if (finalDmg > 0) parts.push(`${finalDmg} dmg`);
    if (healGained > 0) parts.push(`+${healGained} HP`);
    if (shieldGained > 0) parts.push(`+${shieldGained} Shield`);
    if (isStampede) parts.push('2x Alpha Familiar Strikes');
    note = `ULTIMATE! ${actor.snap.name} unleashes ${ultName} (${parts.join(', ')})!`;

    events.push({
      timeMs: nextTime(520),
      turnNumber: turn,
      actorSide: actor.side,
      targetSide: finalDmg > 0 ? defender.side : actor.side,
      type: 'ultimate',
      damage: finalDmg,
      shieldGained: shieldGained || undefined,
      healGained: healGained || undefined,
      fxTag: 'ultimate',
      skillLabel: bonusDmg > 0 ? `${ultName} (EXECUTE!)` : ultName,
      ...snapState(),
      note,
    });

    if (isStampede && defender.hp > 0 && actor.hp > 0) {
      fireCompanionAction(actor, defender, turn, 14, `${ultName} (Strike 1)`);
      if (defender.hp > 0 && actor.hp > 0) {
        fireCompanionAction(actor, defender, turn, 14, `${ultName} (Strike 2)`);
      }
    }

    triggerAetherScepter(actor, defender, turn);
    triggerAlphaWarHorn(actor, defender, turn, true);
  }

  /**
   * Battle-Start Preparation Skill (1 of 3 class-specific openers, executed once before Turn 1).
   */
  function runPreparationSkill(actor: FighterRuntime, defender: FighterRuntime) {
    if (actor.snap.classId === 'monster' || actor.hp <= 0 || defender.hp <= 0) return;

    // Assassin Passive: First Blood (Battle Start immediate piercing ambush)
    const ambushRank = getRank(actor, 'thief_shadow_ambush');
    if (ambushRank > 0 && defender.hp > 0) {
      const aRaw = [0, 28, 46, 68][ambushRank] ?? 28;
      const aShred = [0, 2, 3, 4][ambushRank] ?? 2;
      const aDmg = calcFlatMitigatedDamage(aRaw, getCurrentDef(defender), 10, actor.flatMatchupBonus);
      defender.shreddedDef += aShred;
      applyDamageToTarget(defender, aDmg, actor, 'skillDmg', 1, true);
      events.push({
        timeMs: nextTime(260),
        turnNumber: 1,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: aDmg,
        fxTag: 'shadow',
        skillLabel: 'Passive: First Blood',
        ...snapState(),
        note: `AMBUSH! ${actor.snap.name}'s First Blood strikes for ${aDmg} piercing dmg (-${aShred} Armor)!`,
      });
      if (defender.hp <= 0) return;
    }

    const prepId = actor.snap.prepSkillId;
    if (!prepId) return;
    const prepDef = PREP_SKILL_CATALOG[prepId];
    if (!prepDef) return;

    const relicCount = actor.snap.equippedRelicCount ?? actor.relics.length;
    let shieldGained = 0;
    let fxTag: CombatEvent['fxTag'] = 'shield';
    let targetSide: 'left' | 'right' = actor.side;
    let note = '';

    switch (prepId) {
      // ---- VANGUARD ----
      case 'vanguard_iron_bastion': {
        shieldGained = gainShield(actor, 45);
        actor.bonusDef += 2;
        fxTag = 'juggernaut';
        note = `PREP! ${actor.snap.name} raises ${prepDef.name} (+${shieldGained} Shield, +2 Armor).`;
        break;
      }
      case 'vanguard_war_banner': {
        shieldGained = gainShield(actor, 22);
        actor.bonusAtk += 8;
        fxTag = 'executioner';
        note = `PREP! ${actor.snap.name} plants ${prepDef.name} (+8 ATK, +${shieldGained} Shield).`;
        break;
      }
      case 'vanguard_thorn_oath': {
        shieldGained = gainShield(actor, 30);
        actor.prepThornReady = true;
        fxTag = 'thorns';
        note = `PREP! ${actor.snap.name} swears ${prepDef.name} (+${shieldGained} Shield & 20 reflect on first hit).`;
        break;
      }

      // ---- SHADOWBLADE ----
      case 'shadowblade_quickstep': {
        actor.bonusAtk += 10;
        fxTag = 'flurry';
        note = `PREP! ${actor.snap.name} steps into ${prepDef.name} (+2 Dice Init, +10 ATK).`;
        break;
      }
      case 'shadowblade_keen_edge': {
        actor.bonusCrit += 2;
        actor.bonusAtk += 6;
        fxTag = 'executioner';
        note = `PREP! ${actor.snap.name} hones ${prepDef.name} (+2 CRIT, +6 ATK).`;
        break;
      }
      case 'shadowblade_smoke_veil': {
        shieldGained = gainShield(actor, 35);
        actor.bonusCrit += 1;
        fxTag = 'flurry';
        note = `PREP! ${actor.snap.name} vanishes in ${prepDef.name} (+${shieldGained} Shield, +1 CRIT).`;
        break;
      }

      // ---- PYROMANCER ----
      case 'pyromancer_arcane_conduit': {
        shieldGained = gainShield(actor, 20 + relicCount * 6);
        addUlt(actor, 25, true);
        fxTag = 'artificer';
        note = `PREP! ${actor.snap.name} channels ${prepDef.name} (+25 ULT, +${shieldGained} Shield).`;
        break;
      }
      case 'pyromancer_ignite_rune': {
        addCurse(defender, actor, 2);
        actor.bonusAtk += 6;
        targetSide = defender.side;
        fxTag = 'fire';
        note = `PREP! ${actor.snap.name} brands ${prepDef.name} (+2 Burn Curses on ${defender.snap.name}, +6 ATK).`;
        break;
      }
      case 'pyromancer_ember_ward': {
        shieldGained = gainShield(actor, 35);
        actor.bonusCrit += 2;
        fxTag = 'fire';
        note = `PREP! ${actor.snap.name} ignites ${prepDef.name} (+${shieldGained} Shield, +2 CRIT).`;
        break;
      }

      // ---- WARDEN ----
      case 'warden_pack_call': {
        shieldGained = gainShield(actor, 22);
        fxTag = 'beastmaster';
        note = `PREP! ${actor.snap.name} sounds ${prepDef.name} (+${shieldGained} Shield & opening Familiar ambush!).`;
        events.push({
          timeMs: nextTime(260),
          turnNumber: 1,
          actorSide: actor.side,
          targetSide: actor.side,
          type: 'active_skill',
          damage: 0,
          shieldGained,
          fxTag,
          skillLabel: `Prep: ${prepDef.name}`,
          ...snapState(),
          note,
        });
        fireCompanionAction(actor, defender, 1, 0, 'Prep: Pack Call Ambush');
        return;
      }
      case 'warden_hunters_focus': {
        actor.bonusCrit += 1;
        actor.bonusAtk += 5;
        fxTag = 'flurry';
        note = `PREP! ${actor.snap.name} locks ${prepDef.name} (+1 Dice Init, +1 CRIT, +5 ATK).`;
        break;
      }
      case 'warden_verdant_blessing': {
        shieldGained = gainShield(actor, 35);
        actor.bonusLifesteal += 6;
        fxTag = 'heal';
        note = `PREP! ${actor.snap.name} invokes ${prepDef.name} (+${shieldGained} Shield, +6 Drain/hit).`;
        break;
      }

      // ---- NECROMANCER ----
      case 'necromancer_hex_ritual': {
        addCurse(defender, actor, 2);
        addUlt(actor, 15, true);
        targetSide = defender.side;
        fxTag = 'occultist';
        note = `PREP! ${actor.snap.name} weaves ${prepDef.name} (+2 Blight Curse on ${defender.snap.name}, +15 ULT).`;
        break;
      }
      case 'necromancer_bone_armor': {
        shieldGained = gainShield(actor, 40);
        actor.bonusDef += 2;
        fxTag = 'juggernaut';
        note = `PREP! ${actor.snap.name} conjures ${prepDef.name} (+${shieldGained} Shield, +2 Armor).`;
        break;
      }
      case 'necromancer_blood_pact': {
        addUlt(actor, 20, true);
        actor.bonusLifesteal += 6;
        fxTag = 'occultist';
        note = `PREP! ${actor.snap.name} seals ${prepDef.name} (+20 ULT, +6 Drain/hit).`;
        break;
      }
    }

    events.push({
      timeMs: nextTime(260),
      turnNumber: 1,
      actorSide: actor.side,
      targetSide,
      type: 'active_skill',
      damage: 0,
      shieldGained: shieldGained || undefined,
      fxTag,
      skillLabel: `Prep: ${prepDef.name}`,
      ...snapState(),
      note,
    });
  }

  /**
   * Executes one step of the Hero's 5-Slot Skill Sequence at `slotIndex` (0..4).
   * A hero with Attack Speed N executes N sequential slots per turn, wrapping S5 → S1!
   */
  function executeTurnSlotCard(
    actor: FighterRuntime,
    defender: FighterRuntime,
    turn: number,
    slotIndex: number
  ) {
    if (actor.hp <= 0 || defender.hp <= 0) return;
    const entry = actor.turnSlots[slotIndex] ?? { cardId: 'wait_focus' as const, stacks: 1 };
    const def = TURN_CARD_CATALOG[entry.cardId];

    // FREE Wait & Focus spacer card: restores HP, Shield & uncapped +20 ULT without triggering Thorns
    if (entry.cardId === 'wait_focus') {
      const healGained = applyHealToTarget(actor, 12, defender).healed;
      const shieldGained = gainShield(actor, 14);
      addUlt(actor, 20, true);
      events.push({
        timeMs: nextTime(360),
        turnNumber: turn,
        slotIndex,
        actorSide: actor.side,
        targetSide: actor.side,
        type: 'active_skill',
        damage: 0,
        shieldGained,
        healGained: healGained || undefined,
        fxTag: 'heal',
        skillLabel: `S${slotIndex + 1} · Wait & Focus`,
        ...snapState(),
        note: `S${slotIndex + 1} · ${actor.snap.name} Waits & Focuses (+${healGained} HP, +${shieldGained} Shield, +20 ULT).`,
      });
      return;
    }

    // Balanced ULT Economy: Normal skill casts do NOT grant automatic per-hit ULT;
    // ULT charges steadily via per-turn Mana regen, Wait & Focus, and capped (+10/turn) Mana-themed skills.
    actor.attackCount += 1;

    const stacks = Math.max(1, Math.min(4, entry.stacks));
    const idx = stacks - 1;
    const isAffinity = hasClassAffinity(actor.snap.classId, entry.cardId);
    const affinityTag = isAffinity ? ' ★' : '';
    const cardLabel = `S${slotIndex + 1} · ${def.name} x${stacks}${affinityTag}`;
    const curAtk = getCurrentAtk(actor);
    const halfAtk = Math.round(curAtk / 2);
    const enemyArmor = getCurrentDef(defender);
    const relicCount = actor.snap.equippedRelicCount ?? actor.relics.length;
    const execPassRank = getRank(actor, 'thief_passive');
    const thiefTier = actor.pathTiers.Thief;

    const forcedCrit =
      entry.cardId === 'guillotine_cut' ||
      entry.cardId === 'shadowblade_shadow_step' ||
      entry.cardId === 'executioner_death_mark';
    const canCrit =
      entry.cardId !== 'alpha_roar' &&
      entry.cardId !== 'warden_hunt_command' &&
      entry.cardId !== 'beastmaster_primal_stampede' &&
      entry.cardId !== 'warrior_war_cry' &&
      entry.cardId !== 'warrior_stone_skin';
    const isCrit = canCrit && (forcedCrit || consumeAttackCrit(actor));
    const heartseekerRank = getRank(actor, 'thief_heartseeker');
    const critFlatBonus = isCrit
      ? 18 +
        getOverflowCritDamage(getCurrentCrit(actor)) +
        (execPassRank > 0 ? 20 + (execPassRank - 1) * 12 : 0) +
        (heartseekerRank > 0 ? ([0, 18, 30, 46][heartseekerRank] ?? 18) : 0) +
        (thiefTier >= 4 ? 28 : 0)
      : 0;
    const critArmorIgnore = isCrit && (execPassRank > 0 || thiefTier >= 3) ? 10 : 0;

    let dmg = 0;
    let shieldGained = 0;
    let healGained = 0;
    let fxTag: CombatEvent['fxTag'] = 'artificer';
    let note = '';

    const applyLifestealAndOccult = (dealt: number) => {
      if (dealt <= 0) return;
      const flatDrain = getCurrentLifesteal(actor);
      if (flatDrain > 0 && actor.hp > 0) {
        healGained += applyHealToTarget(actor, flatDrain, defender).healed;
      }
      if (getRank(actor, 'necromancer_passive') > 0 || actor.pathTiers.Necromancer >= 1) {
        addCurse(defender, actor, 1);
      }
    };

    const wmRank = getRank(actor, 'warrior_warlord_might');
    const warlordMightBonus =
      wmRank > 0 && actor.attackCount % 2 === 0
        ? ([0, 12, 20, 30][wmRank] ?? 12) + getCurrentDef(actor)
        : 0;

    switch (entry.cardId) {
      // === FREE BASIC ATTACK ===
      case 'basic_attack': {
        const raw = curAtk + warlordMightBonus + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        applyDamageToTarget(defender, baseHit, actor, 'basicDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = isCrit ? 'executioner' : 'steel';
        note = `S${slotIndex + 1} · Basic Attack${isCrit ? ' CRIT' : ''}: ${dmg} dmg!`;
        break;
      }

      // === 15 ORIGINAL CLASS STARTING SKILLS ===
      // Vanguard
      case 'vanguard_shield_cleave': {
        const raw =
          [18, 28, 40, 54][idx] + curAtk + warlordMightBonus + getCurrentDef(actor) + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        shieldGained = gainShield(actor, [20, 32, 46, 62][idx] + (isAffinity ? 10 : 0));
        applyDamageToTarget(defender, baseHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'juggernaut';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} dmg & +${shieldGained} Shield!`;
        break;
      }
      case 'vanguard_bulwark_charge': {
        shieldGained = gainShield(actor, [34, 50, 68, 88][idx] + (isAffinity ? 12 : 0));
        const raw = [22, 34, 48, 64][idx] + getCurrentDef(actor) * 2 + warlordMightBonus + critFlatBonus;
        dmg = calcFlatMitigatedDamage(raw, enemyArmor, 6 + critArmorIgnore, actor.flatMatchupBonus);
        actor.thornsEmpowered = true;
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'thorns';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: +${shieldGained} Shield & ${dmg} armor slam (Thorns +14)!`;
        break;
      }
      case 'vanguard_oath_breaker': {
        const raw = [28, 42, 58, 76][idx] + curAtk + warlordMightBonus + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, 10 + critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        defender.shreddedDef += [2, 3, 4, 5][idx];
        shieldGained = gainShield(actor, [14, 22, 32, 44][idx]);
        applyDamageToTarget(defender, baseHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'executioner';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} piercing dmg, -${[2, 3, 4, 5][idx]} Armor & +${shieldGained} Shd!`;
        break;
      }
      // Shadowblade
      case 'shadowblade_twin_fang': {
        const perHit = [15, 22, 31, 41][idx] + halfAtk + (isAffinity ? 5 : 0);
        const h1 = calcFlatMitigatedDamage(perHit, enemyArmor, 4 + critArmorIgnore, actor.flatMatchupBonus);
        const h2 = calcFlatMitigatedDamage(
          perHit + critFlatBonus,
          enemyArmor,
          4 + critArmorIgnore,
          actor.flatMatchupBonus
        );
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, h1 + h2);
        dmg = finalDmg;
        defender.shreddedDef += 1;
        applyDamageToTarget(defender, h1 + h2, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'flurry';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: 2 slashes (${h1}+${h2} = ${dmg} dmg, -1 Armor)!`;
        break;
      }
      case 'shadowblade_shadow_step': {
        const base = [26, 38, 52, 70][idx] + curAtk + (isAffinity ? 10 : 0) + critFlatBonus;
        const rawHit = calcFlatMitigatedDamage(base, enemyArmor, 12 + critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, rawHit);
        dmg = finalDmg;
        shieldGained = gainShield(actor, [14, 20, 28, 38][idx]);
        applyDamageToTarget(defender, rawHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'shadow';
        note = `${cardLabel}: Guaranteed CRIT for ${dmg} dmg & +${shieldGained} Shd!`;
        break;
      }
      case 'shadowblade_venom_edge': {
        const raw = [15, 23, 33, 45][idx] + halfAtk + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        addCurse(defender, actor, 2);
        defender.shreddedDef += 1;
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'venom';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} true venom dmg, +2 Curse & -1 Armor!`;
        break;
      }
      // Pyromancer
      case 'pyromancer_cinder_bolt': {
        const raw = [20, 30, 42, 56][idx] + curAtk + (isAffinity ? 8 : 0) + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        addCurse(defender, actor, 1);
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'fire';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} true fire dmg & +1 Burn Curse!`;
        break;
      }
      case 'pyromancer_flame_nova': {
        const base = [30, 44, 60, 78][idx] + curAtk + (isAffinity ? 12 : 0);
        const execBonus = defender.hp <= Math.round(defender.snap.maxHp / 2) ? [14, 22, 32, 44][idx] : 0;
        const raw = base + execBonus + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        addCurse(defender, actor, 2);
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'fire';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} true Flame Nova & +2 Burn!`;
        break;
      }
      case 'pyromancer_molten_ward': {
        shieldGained = gainShield(actor, [28, 42, 58, 76][idx] + relicCount * 8);
        const raw = [18, 28, 40, 54][idx] + halfAtk + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        const ultGain = addUlt(actor, [6, 8, 10, 10][idx]);
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'artificer';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: +${shieldGained} Shd, ${dmg} fire blast${ultGain > 0 ? ` & +${ultGain} ULT` : ''}!`;
        break;
      }
      // Warden
      case 'warden_briar_arrow': {
        const raw = [18, 28, 40, 54][idx] + halfAtk + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, 6 + critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        applyDamageToTarget(defender, baseHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        healGained = applyHealToTarget(actor, [14, 22, 32, 44][idx] + (isAffinity ? 10 : 0), defender).healed;
        applyLifestealAndOccult(dmg);
        fxTag = 'beastmaster';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} dmg & +${healGained} HP — cues Familiar!`;
        break;
      }
      case 'warden_gale_barrage': {
        const perHit = [17, 25, 35, 47][idx] + halfAtk;
        const h1 = calcFlatMitigatedDamage(perHit, enemyArmor, 6 + critArmorIgnore, actor.flatMatchupBonus);
        const h2 = calcFlatMitigatedDamage(
          perHit + critFlatBonus,
          enemyArmor,
          6 + critArmorIgnore,
          actor.flatMatchupBonus
        );
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, h1 + h2);
        dmg = finalDmg;
        defender.shreddedDef += [2, 3, 4, 5][idx];
        applyDamageToTarget(defender, h1 + h2, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'flurry';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: 2 arrows (${dmg} dmg) & -${[2, 3, 4, 5][idx]} Armor!`;
        break;
      }
      case 'warden_hunt_command': {
        shieldGained = gainShield(actor, [26, 38, 52, 68][idx]);
        healGained = applyHealToTarget(actor, [16, 24, 34, 46][idx] + (isAffinity ? 10 : 0), defender).healed;
        fxTag = 'beastmaster';
        note = `${cardLabel}: +${shieldGained} Shd & +${healGained} HP — unleashes Familiar!`;
        break;
      }
      // Necromancer
      case 'necromancer_grave_bolt': {
        const raw = [17, 27, 39, 53][idx] + halfAtk + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        const curses = 2 + (isAffinity ? 1 : 0);
        addCurse(defender, actor, curses);
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        healGained = applyHealToTarget(actor, [10, 16, 24, 34][idx], defender).healed;
        applyLifestealAndOccult(dmg);
        fxTag = 'occultist';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} true dmg, +${curses} Curse & +${healGained} HP!`;
        break;
      }
      case 'necromancer_bone_spear': {
        const raw = [24, 36, 50, 66][idx] + halfAtk + relicCount * 6 + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        shieldGained = gainShield(actor, [20, 30, 42, 56][idx]);
        addCurse(defender, actor, 1);
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'shadow';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} true Bone Spear, +${shieldGained} Shd & +1 Curse!`;
        break;
      }
      case 'necromancer_wither_burst': {
        const added = 2 + (isAffinity ? 1 : 0);
        addCurse(defender, actor, added);
        const stacksOnEnemy = Math.max(1, defender.curseStacks);
        const perStack = [16, 24, 34, 46][idx];
        const raw = stacksOnEnemy * perStack + halfAtk + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        applyDamageToTarget(defender, dmg, actor, 'dotDmg', turn, true);
        healGained = applyHealToTarget(actor, [14, 22, 32, 44][idx], defender).healed;
        applyLifestealAndOccult(dmg);
        fxTag = 'occultist';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: Withered ${stacksOnEnemy} Curses for ${dmg} true dmg & +${healGained} HP!`;
        break;
      }

      // === 6 HIGH-TIER SIGNATURE PATH SKILLS (Path Rank 2+) ===
      case 'juggernaut_titan_aegis': {
        shieldGained = gainShield(actor, [54, 74, 98, 126][idx] + getCurrentDef(actor) * 2);
        healGained = applyHealToTarget(actor, [20, 30, 42, 56][idx], defender).healed;
        const raw = [30, 44, 60, 78][idx] + getCurrentDef(actor) * 2 + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        actor.thornsEmpowered = true;
        applyDamageToTarget(defender, dmg, actor, 'thornsDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'juggernaut';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: +${shieldGained} Shd, +${healGained} HP & ${dmg} true Titan Thorns!`;
        break;
      }
      case 'flurry_tempest_barrage': {
        const perHit = [18, 26, 36, 48][idx] + halfAtk;
        const h1 = calcFlatMitigatedDamage(perHit, enemyArmor, 6 + critArmorIgnore, actor.flatMatchupBonus);
        const h2 = calcFlatMitigatedDamage(perHit, enemyArmor, 6 + critArmorIgnore, actor.flatMatchupBonus);
        const h3 = calcFlatMitigatedDamage(
          perHit + critFlatBonus,
          enemyArmor,
          6 + critArmorIgnore,
          actor.flatMatchupBonus
        );
        const sumHits = h1 + h2 + h3;
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, sumHits);
        dmg = finalDmg;
        defender.shreddedDef += [3, 4, 5, 6][idx];
        applyDamageToTarget(defender, sumHits, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'storm';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: 3x Tempest hits (${dmg} dmg) & -${[3, 4, 5, 6][idx]} Armor!`;
        break;
      }
      case 'executioner_death_mark': {
        const base = [46, 64, 86, 112][idx] + curAtk + critFlatBonus;
        const execBonus = defender.hp <= Math.round(defender.snap.maxHp / 2) ? [28, 40, 56, 74][idx] : 0;
        const rawHit = calcFlatMitigatedDamage(
          base + execBonus,
          enemyArmor,
          16 + critArmorIgnore,
          actor.flatMatchupBonus
        );
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, rawHit);
        dmg = finalDmg;
        applyDamageToTarget(defender, rawHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'executioner';
        note = `${cardLabel}: Guaranteed CRIT for ${dmg} dmg${execBonus > 0 ? ' (EXECUTE!)' : ''}!`;
        break;
      }
      case 'beastmaster_primal_stampede': {
        shieldGained = gainShield(actor, [34, 48, 66, 86][idx]);
        healGained = applyHealToTarget(actor, [20, 30, 42, 56][idx], defender).healed;
        fxTag = 'beastmaster';
        note = `${cardLabel}: +${shieldGained} Shd, +${healGained} HP — Double Familiar Stampede!`;
        break;
      }
      case 'artificer_omega_prism': {
        shieldGained = gainShield(actor, [36, 52, 70, 92][idx] + relicCount * 14);
        const raw = [30, 44, 60, 78][idx] + halfAtk + relicCount * 14 + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        const ultGain = addUlt(actor, 10);
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'artificer';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: +${shieldGained} Shd, ${dmg} Omega blast${ultGain > 0 ? ` & +${ultGain} ULT` : ''}!`;
        break;
      }
      case 'occultist_abyssal_ritual': {
        addCurse(defender, actor, 3);
        const stacksOnEnemy = Math.max(1, defender.curseStacks);
        const perStack = [22, 32, 44, 58][idx];
        const raw = stacksOnEnemy * perStack + halfAtk + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        applyDamageToTarget(defender, dmg, actor, 'dotDmg', turn, true);
        healGained = applyHealToTarget(actor, [20, 30, 42, 56][idx], defender).healed;
        applyLifestealAndOccult(dmg);
        fxTag = 'occultist';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: +3 Curse & detonated ${stacksOnEnemy} stacks for ${dmg} true dmg (+${healGained} HP)!`;
        break;
      }

      case 'shield_bash': {
        const raw = [18, 28, 40, 54][idx] + curAtk + getCurrentDef(actor) + warlordMightBonus + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        shieldGained = gainShield(actor, [22, 34, 48, 64][idx] + (isAffinity ? 12 : 0));
        applyDamageToTarget(defender, baseHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'juggernaut';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} dmg & +${shieldGained} Shield!`;
        break;
      }
      case 'iron_fortress': {
        shieldGained = gainShield(actor, [32, 48, 66, 86][idx] + (isAffinity ? 12 : 0));
        const raw = [16, 24, 34, 46][idx] + halfAtk + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        actor.thornsEmpowered = true;
        applyDamageToTarget(defender, dmg, actor, 'thornsDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'thorns';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: +${shieldGained} Shield & ${dmg} true Thorns lash!`;
        break;
      }
      case 'twin_slash': {
        const perHit = [15, 22, 30, 40][idx] + halfAtk + (isAffinity ? 6 : 0);
        const h1 = calcFlatMitigatedDamage(perHit, enemyArmor, critArmorIgnore, actor.flatMatchupBonus);
        const h2 = calcFlatMitigatedDamage(
          perHit + critFlatBonus,
          enemyArmor,
          critArmorIgnore,
          actor.flatMatchupBonus
        );
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, h1 + h2);
        dmg = finalDmg;
        applyDamageToTarget(defender, h1 + h2, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'flurry';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: 2 strikes (${h1}+${h2} = ${dmg} dmg)!`;
        break;
      }
      case 'storm_flurry': {
        const raw = [26, 38, 52, 68][idx] + halfAtk + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        const shred = [2, 3, 4, 5][idx];
        defender.shreddedDef += shred;
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'storm';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} true shock & -${shred} Armor!`;
        break;
      }
      case 'fireball': {
        const base = [30, 44, 60, 78][idx] + curAtk + (isAffinity ? 14 : 0);
        const execBonus = defender.hp <= Math.round(defender.snap.maxHp / 2) ? [16, 26, 36, 48][idx] : 0;
        const raw = base + execBonus + critFlatBonus;
        const rawHit = calcFlatMitigatedDamage(raw, enemyArmor, 8 + critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, rawHit);
        dmg = finalDmg;
        applyDamageToTarget(defender, rawHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'fire';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: Fireball blasts for ${dmg} dmg${execBonus > 0 ? ' (EXECUTE!)' : ''}!`;
        break;
      }
      case 'guillotine_cut': {
        const base = [32, 46, 62, 82][idx] + curAtk + (isAffinity ? 12 : 0) + critFlatBonus;
        const rawHit = calcFlatMitigatedDamage(base, enemyArmor, 14 + critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, rawHit);
        dmg = finalDmg;
        applyDamageToTarget(defender, rawHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'executioner';
        note = `${cardLabel}: Guaranteed CRIT for ${dmg} dmg (ignores 14 Armor)!`;
        break;
      }
      case 'wild_shot': {
        const raw = [18, 28, 40, 54][idx] + halfAtk + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, 6 + critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        applyDamageToTarget(defender, baseHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        healGained = applyHealToTarget(
          actor,
          [12, 20, 30, 42][idx] + (isAffinity ? 12 : 0),
          defender
        ).healed;
        applyLifestealAndOccult(dmg);
        fxTag = 'beastmaster';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} dmg & +${healGained} HP — calls Familiar!`;
        break;
      }
      case 'alpha_roar': {
        shieldGained = gainShield(actor, [22, 34, 48, 64][idx]);
        if (isAffinity) {
          healGained = applyHealToTarget(actor, 12, defender).healed;
        }
        fxTag = 'beastmaster';
        note = `${cardLabel}: +${shieldGained} Shield${healGained ? ` & +${healGained} HP` : ''} — empowers Familiar!`;
        break;
      }
      case 'aether_surge': {
        const raw = [22, 32, 44, 58][idx] + halfAtk + relicCount * 8 + (isAffinity ? 14 : 0) + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        const ultGain = addUlt(actor, 10);
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = isAffinity ? 'fire' : 'artificer';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} piercing dmg${ultGain > 0 ? ` & +${ultGain} ULT` : ''}!`;
        break;
      }
      case 'prism_ward': {
        shieldGained = gainShield(actor, [28, 42, 58, 76][idx] + relicCount * 10);
        const raw = [18, 28, 38, 50][idx] + halfAtk + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'artificer';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: +${shieldGained} Shield & ${dmg} piercing blast!`;
        break;
      }
      case 'soul_bolt': {
        const raw = [16, 26, 38, 52][idx] + halfAtk + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        const curses = 2 + (isAffinity ? 1 : 0);
        addCurse(defender, actor, curses);
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        healGained = applyHealToTarget(actor, [10, 16, 24, 34][idx], defender).healed;
        applyLifestealAndOccult(dmg);
        fxTag = 'occultist';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} true void dmg, +${curses} Curse & +${healGained} HP!`;
        break;
      }
      case 'curse_detonate': {
        const added = 2 + (isAffinity ? 1 : 0);
        addCurse(defender, actor, added);
        const stacksOnEnemy = Math.max(1, defender.curseStacks);
        const perStack = [16, 24, 34, 46][idx];
        const raw = stacksOnEnemy * perStack + halfAtk + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        applyDamageToTarget(defender, dmg, actor, 'dotDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'shadow';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: Detonated ${stacksOnEnemy} Curse stacks for ${dmg} true dmg!`;
        break;
      }

      // === 6 EXPANDED WARRIOR ACTIVE SKILLS ===
      case 'warrior_iron_sweep': {
        const raw = [20, 30, 42, 56][idx] + curAtk + warlordMightBonus + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        shieldGained = gainShield(actor, [16, 24, 34, 46][idx]);
        applyDamageToTarget(defender, baseHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'steel';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: ${dmg} dmg & +${shieldGained} Shield!`;
        break;
      }
      case 'warrior_crushing_blow': {
        const raw = [30, 44, 60, 78][idx] + curAtk + warlordMightBonus + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, 12 + critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        const shred = [3, 4, 5, 6][idx];
        defender.shreddedDef += shred;
        applyDamageToTarget(defender, baseHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'executioner';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: Crushed for ${dmg} dmg (ignores 12 Armor) & -${shred} Armor!`;
        break;
      }
      case 'warrior_war_cry': {
        shieldGained = gainShield(actor, [32, 48, 66, 86][idx]);
        const atkBoost = [5, 8, 12, 16][idx];
        actor.bonusAtk += atkBoost;
        fxTag = 'radiant';
        note = `${cardLabel}: +${shieldGained} Shield & +${atkBoost} ATK all duel!`;
        break;
      }
      case 'warrior_stone_skin': {
        shieldGained = gainShield(actor, [42, 62, 86, 114][idx]);
        const defBoost = [2, 3, 4, 5][idx];
        actor.bonusDef += defBoost;
        healGained = applyHealToTarget(actor, [14, 22, 32, 44][idx], defender).healed;
        fxTag = 'juggernaut';
        note = `${cardLabel}: +${shieldGained} Shield, +${defBoost} Armor all duel & +${healGained} HP!`;
        break;
      }
      case 'warrior_steel_tempest': {
        const perHit = [14, 21, 30, 41][idx] + halfAtk + Math.round(warlordMightBonus / 2);
        const h1 = calcFlatMitigatedDamage(perHit, enemyArmor, 4 + critArmorIgnore, actor.flatMatchupBonus);
        const h2 = calcFlatMitigatedDamage(
          perHit + critFlatBonus,
          enemyArmor,
          4 + critArmorIgnore,
          actor.flatMatchupBonus
        );
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, h1 + h2);
        dmg = finalDmg;
        shieldGained = gainShield(actor, [12, 18, 26, 36][idx]);
        applyDamageToTarget(defender, h1 + h2, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'steel';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: 2 whirlwinds (${h1}+${h2} = ${dmg} dmg) & +${shieldGained} Shd!`;
        break;
      }
      case 'warrior_colossus_slam': {
        const raw = [44, 62, 84, 110][idx] + getCurrentDef(actor) * 2 + warlordMightBonus + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, 8 + critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        shieldGained = gainShield(actor, [32, 46, 64, 84][idx]);
        const shred = [3, 4, 5, 6][idx];
        defender.shreddedDef += shred;
        applyDamageToTarget(defender, baseHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'juggernaut';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: Colossus slams for ${dmg} dmg, +${shieldGained} Shd & -${shred} Armor!`;
        break;
      }

      // === 5 EXPANDED ASSASSIN / THIEF ACTIVE SKILLS ===
      case 'thief_backstab': {
        const isLow = defender.hp <= Math.round(defender.snap.maxHp / 2);
        const execFlat = isLow ? [14, 22, 32, 44][idx] : 0;
        const raw = [18, 28, 40, 54][idx] + curAtk + execFlat + warlordMightBonus + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, 8 + critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        applyDamageToTarget(defender, baseHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'shadow';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: Backstabs for ${dmg} dmg${execFlat > 0 ? ` (+${execFlat} Execute!)` : ''}!`;
        break;
      }
      case 'thief_smoke_bomb': {
        shieldGained = gainShield(actor, [28, 42, 58, 76][idx]);
        const critBoost = [1, 2, 2, 3][idx];
        actor.bonusCrit += critBoost;
        const raw = [16, 24, 34, 46][idx] + critFlatBonus;
        dmg = scaleTrueDmg(raw, actor.flatMatchupBonus);
        applyDamageToTarget(defender, dmg, actor, 'skillDmg', turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'shadow';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: +${shieldGained} Shield, +${critBoost} CRIT & ${dmg} true shadow dmg!`;
        break;
      }
      case 'thief_viper_flurry': {
        const perHit = [16, 24, 34, 46][idx] + halfAtk;
        const h1 = scaleTrueDmg(perHit, actor.flatMatchupBonus);
        const h2 = scaleTrueDmg(perHit + critFlatBonus, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, h1 + h2);
        dmg = finalDmg;
        addCurse(defender, actor, 2);
        applyDamageToTarget(defender, h1 + h2, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'venom';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: 2 venom slashes (${h1}+${h2} = ${dmg} true dmg, +2 Curse)!`;
        break;
      }
      case 'thief_eviscerate': {
        const raw = [24, 36, 50, 68][idx] + curAtk + warlordMightBonus + critFlatBonus;
        const baseHit = calcFlatMitigatedDamage(raw, enemyArmor, 12 + critArmorIgnore, actor.flatMatchupBonus);
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseHit);
        dmg = finalDmg;
        const shred = [2, 3, 4, 5][idx];
        defender.shreddedDef += shred;
        applyDamageToTarget(defender, baseHit, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        healGained = applyHealToTarget(actor, [16, 26, 38, 52][idx], defender).healed;
        applyLifestealAndOccult(dmg);
        fxTag = 'executioner';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: Eviscerates for ${dmg} dmg (-${shred} Armor, +${healGained} HP)!`;
        break;
      }
      case 'thief_shadow_dance': {
        const perHit = [20, 30, 42, 56][idx] + halfAtk + Math.round(warlordMightBonus / 3);
        const h1 = calcFlatMitigatedDamage(perHit, enemyArmor, 10 + critArmorIgnore, actor.flatMatchupBonus);
        const h2 = calcFlatMitigatedDamage(perHit, enemyArmor, 10 + critArmorIgnore, actor.flatMatchupBonus);
        const h3 = calcFlatMitigatedDamage(
          perHit + critFlatBonus,
          enemyArmor,
          10 + critArmorIgnore,
          actor.flatMatchupBonus
        );
        const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, h1 + h2 + h3);
        dmg = finalDmg;
        shieldGained = gainShield(actor, [22, 34, 48, 64][idx]);
        applyDamageToTarget(defender, h1 + h2 + h3, actor, 'skillDmg', turn, true);
        if (bonusDmg > 0) applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
        applyLifestealAndOccult(dmg);
        fxTag = 'shadow';
        note = `${cardLabel}${isCrit ? ' CRIT' : ''}: 3 shadow strikes (${h1}+${h2}+${h3} = ${dmg} dmg) & +${shieldGained} Shd!`;
        break;
      }
    }

    events.push({
      timeMs: nextTime(440),
      turnNumber: turn,
      slotIndex,
      actorSide: actor.side,
      targetSide: dmg > 0 ? defender.side : actor.side,
      type: isCrit ? 'crit' : entry.cardId === 'basic_attack' ? 'attack' : 'active_skill',
      damage: dmg,
      shieldGained: shieldGained || undefined,
      healGained: healGained || undefined,
      fxTag,
      skillLabel: cardLabel,
      ...snapState(),
      note,
    });

    if ((entry.cardId === 'wild_shot' || entry.cardId === 'warden_briar_arrow') && defender.hp > 0) {
      fireCompanionAction(actor, defender, turn, 0, `${cardLabel} · Pack Strike`);
    } else if ((entry.cardId === 'alpha_roar' || entry.cardId === 'warden_hunt_command') && defender.hp > 0) {
      const flatBonus = [12, 20, 30, 42][idx];
      fireCompanionAction(actor, defender, turn, flatBonus, `${cardLabel} · Alpha Strike`);
    } else if (entry.cardId === 'beastmaster_primal_stampede' && defender.hp > 0) {
      const flatBonus = [10, 18, 28, 40][idx];
      fireCompanionAction(actor, defender, turn, flatBonus, `${cardLabel} · Stampede I`);
      if (defender.hp > 0) {
        fireCompanionAction(actor, defender, turn, flatBonus, `${cardLabel} · Stampede II`);
      }
    }

    if (isCrit && defender.hp > 0) {
      triggerCritFollowups(actor, defender, turn);
    }

    if (dmg > 0 && defender.hp > 0 && actor.hp > 0) {
      triggerThornsOnHit(defender, actor, turn);
    }

    triggerAetherScepter(actor, defender, turn);
    runOnAttackProcs(actor, defender, turn);
  }

  function runBasicAttack(actor: FighterRuntime, defender: FighterRuntime, turn: number) {
    if (actor.hp <= 0 || defender.hp <= 0) return;
    actor.attackCount += 1;
    const curAtk = getCurrentAtk(actor);
    const enemyArmor = getCurrentDef(defender);
    const execPassRank = getRank(actor, 'thief_passive');
    const thiefTier = actor.pathTiers.Thief;

    const isCrit = consumeAttackCrit(actor);

    let raw = curAtk;
    let ignoreArmorFlat = 0;
    if (isCrit) {
      const heartseekerRank = getRank(actor, 'thief_heartseeker');
      const flatCritBonus =
        18 +
        getOverflowCritDamage(getCurrentCrit(actor)) +
        (execPassRank > 0 ? 20 + (execPassRank - 1) * 12 : 0) +
        (heartseekerRank > 0 ? ([0, 18, 30, 46][heartseekerRank] ?? 18) : 0) +
        (thiefTier >= 4 ? 28 : 0);
      raw = curAtk + flatCritBonus;
      if (execPassRank > 0 || thiefTier >= 3) {
        ignoreArmorFlat = 10;
      }
    }

    const baseDmg = calcFlatMitigatedDamage(raw, enemyArmor, ignoreArmorFlat, actor.flatMatchupBonus);
    const { finalDmg, bonusDmg } = applyCrimsonGuillotineBonus(actor, defender, baseDmg);

    applyDamageToTarget(defender, baseDmg, actor, 'basicDmg', turn, true);
    if (bonusDmg > 0) {
      applyDamageToTarget(defender, bonusDmg, null, null, turn, true);
    }

    let healGained = 0;
    const flatDrain = getCurrentLifesteal(actor);
    if (flatDrain > 0 && finalDmg > 0 && actor.hp > 0) {
      healGained = applyHealToTarget(actor, flatDrain, defender).healed;
    }

    if (getRank(actor, 'necromancer_passive') > 0 || actor.pathTiers.Necromancer >= 1) {
      addCurse(defender, actor, 1);
    }

    events.push({
      timeMs: nextTime(440),
      turnNumber: turn,
      actorSide: actor.side,
      targetSide: defender.side,
      type: isCrit ? 'crit' : 'attack',
      damage: finalDmg,
      healGained: healGained || undefined,
      fxTag: isCrit ? 'executioner' : undefined,
      skillLabel: bonusDmg > 0 ? 'Execute Strike' : undefined,
      ...snapState(),
      note: `${actor.snap.name} ${isCrit ? 'CRITS' : 'strikes'} ${defender.snap.name} for ${finalDmg}${
        bonusDmg > 0 ? ` (+${bonusDmg} Guillotine)` : ''
      }${healGained ? ` (+${healGained} HP)` : ''}`,
    });

    if (isCrit) {
      triggerCritFollowups(actor, defender, turn);
    }

    // Defender Thorns & Spiked Bulwark
    if (defender.hp > 0 && actor.hp > 0) {
      triggerThornsOnHit(defender, actor, turn);
    }

    runOnAttackProcs(actor, defender, turn);
  }

  function runOnAttackProcs(actor: FighterRuntime, defender: FighterRuntime, turn: number) {
    if (actor.hp <= 0 || defender.hp <= 0) return;
    const curAtk = getCurrentAtk(actor);

    // Attack-Count Passive: Thief Shadow Tempo (Every 2nd Attack, or every attack from #4 with 2-Thief Mastery)
    const thiefPassRank = getRank(actor, 'thief_passive');
    const thiefTier = actor.pathTiers.Thief;
    const tierShock = [0, 12, 22, 34, 52][thiefTier];
    if (
      (thiefPassRank > 0 || tierShock > 0) &&
      (actor.attackCount % 2 === 0 || (actor.synergyIds.has('syn_thief') && actor.attackCount >= 4))
    ) {
      const baseShock = thiefPassRank > 0 ? 14 + (thiefPassRank - 1) * 9 : 0;
      const spellbladeBonus = actor.synergyIds.has('combo_gilded_execution')
        ? (actor.snap.equippedRelicCount ?? actor.relics.length) * 10
        : 0;
      const shockDmg = scaleTrueDmg(baseShock + tierShock + spellbladeBonus, actor.flatMatchupBonus);
      if (thiefPassRank > 0 || thiefTier >= 2) {
        defender.shreddedDef += 2;
      }
      applyDamageToTarget(defender, shockDmg, actor, 'skillDmg', turn, true);
      events.push({
        timeMs: nextTime(220),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: shockDmg,
        fxTag: 'flurry',
        skillLabel: 'Shadow Tempo',
        ...snapState(),
        note: `PASSIVE! Shadow Tempo shocks for ${shockDmg} true dmg (-2 Armor)!`,
      });
    }

    // Attack-Count Active: Thief Guillotine Volley (Every 3 Attacks)
    const thiefActRank = getRank(actor, 'thief_active');
    if (thiefActRank > 0 && actor.attackCount % 3 === 0 && defender.hp > 0) {
      const baseRaw = 30 + (thiefActRank - 1) * 18 + curAtk;
      const execBonus = defender.hp <= Math.round(defender.snap.maxHp / 2) ? 28 : 0;
      const hitDmg = calcFlatMitigatedDamage(
        baseRaw + execBonus,
        getCurrentDef(defender),
        12,
        actor.flatMatchupBonus
      );
      defender.shreddedDef += 2;
      applyDamageToTarget(defender, hitDmg, actor, 'skillDmg', turn, true);
      events.push({
        timeMs: nextTime(380),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'crit',
        damage: hitDmg,
        fxTag: 'executioner',
        skillLabel: execBonus > 0 ? 'Guillotine Volley (EXECUTE!)' : 'Guillotine Volley',
        ...snapState(),
        note: `SKILL! Guillotine Volley CRITS for ${hitDmg} dmg (-2 Armor${execBonus > 0 ? ', +28 Execute!' : ''})!`,
      });
      triggerCritFollowups(actor, defender, turn);
      triggerAetherScepter(actor, defender, turn);
    }

    // Assassin Passive: Serrated Blades (every attack shreds Armor; vs 0 Armor deals bonus dmg)
    const ripRank = getRank(actor, 'thief_rip_armor');
    if (ripRank > 0 && defender.hp > 0) {
      const wasZero = getCurrentDef(defender) <= 0;
      defender.shreddedDef += [0, 1, 2, 3][ripRank] ?? 1;
      if (wasZero) {
        const ripDmg = scaleTrueDmg([0, 12, 20, 30][ripRank] ?? 12, actor.flatMatchupBonus);
        applyDamageToTarget(defender, ripDmg, actor, 'skillDmg', turn, true);
        events.push({
          timeMs: nextTime(180),
          turnNumber: turn,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'combo',
          damage: ripDmg,
          fxTag: 'executioner',
          skillLabel: 'Passive: Serrated Blades',
          ...snapState(),
          note: `PASSIVE! Serrated Blades shreds open flesh (0 Armor) for +${ripDmg} dmg!`,
        });
      }
    }

    // Assassin Passive: Merciless Execution (every attack vs enemy under half HP deals true Execute dmg)
    const mercRank = getRank(actor, 'thief_merciless_finisher');
    if (
      mercRank > 0 &&
      defender.hp > 0 &&
      defender.hp <= Math.round(defender.snap.maxHp / 2)
    ) {
      const mDmg = scaleTrueDmg([0, 16, 28, 42][mercRank] ?? 16, actor.flatMatchupBonus);
      applyDamageToTarget(defender, mDmg, actor, 'skillDmg', turn, true);
      events.push({
        timeMs: nextTime(180),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: mDmg,
        fxTag: 'executioner',
        skillLabel: 'Passive: Merciless Execution',
        ...snapState(),
        note: `EXECUTE! Merciless Execution cuts low-HP ${defender.snap.name} for +${mDmg} true dmg!`,
      });
    }

    // Assassin Passive: Venom Coating (Every 2nd Attack inflicts Blight Curse & true venom dmg)
    const venomRank = getRank(actor, 'thief_venom_glands');
    if (venomRank > 0 && actor.attackCount % 2 === 0 && defender.hp > 0) {
      const cAdd = venomRank >= 2 ? 2 : 1;
      addCurse(defender, actor, cAdd);
      const vDmg = scaleTrueDmg([0, 10, 18, 28][venomRank] ?? 10, actor.flatMatchupBonus);
      applyDamageToTarget(defender, vDmg, actor, 'skillDmg', turn, true);
      events.push({
        timeMs: nextTime(180),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: vDmg,
        fxTag: 'venom',
        skillLabel: 'Passive: Venom Coating',
        ...snapState(),
        note: `PASSIVE! Venom Coating deals ${vDmg} true venom dmg & +${cAdd} Curse!`,
      });
    }

    // Assassin Passive: Blade Momentum (Every 2nd Attack sharpens blades for +3/5/7 ATK up to 6 stacks)
    const momRank = getRank(actor, 'thief_blade_momentum');
    if (momRank > 0 && actor.attackCount % 2 === 0 && actor.momentumStacks < 6 && defender.hp > 0) {
      actor.momentumStacks += 1;
      const atkGain = [0, 3, 5, 7][momRank] ?? 3;
      actor.bonusAtk += atkGain;
      events.push({
        timeMs: nextTime(160),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: actor.side,
        type: 'combo',
        damage: 0,
        fxTag: 'flurry',
        skillLabel: 'Passive: Blade Momentum',
        ...snapState(),
        note: `PASSIVE! Blade Momentum sharpens blades (+${atkGain} ATK · ${actor.momentumStacks}/6)!`,
      });
    }

    // Assassin Passive: Lethal Cadence (Every 3rd Attack deals +24/40/60 piercing dmg)
    const ltRank = getRank(actor, 'thief_lethal_tempo');
    if (ltRank > 0 && actor.attackCount % 3 === 0 && defender.hp > 0) {
      const ltDmg = calcFlatMitigatedDamage(
        [0, 24, 40, 60][ltRank] ?? 24,
        getCurrentDef(defender),
        10,
        actor.flatMatchupBonus
      );
      applyDamageToTarget(defender, ltDmg, actor, 'skillDmg', turn, true);
      events.push({
        timeMs: nextTime(190),
        turnNumber: turn,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: ltDmg,
        fxTag: 'shadow',
        skillLabel: 'Passive: Lethal Cadence',
        ...snapState(),
        note: `PASSIVE! Lethal Cadence strikes for ${ltDmg} piercing bonus dmg!`,
      });
    }

    // Named Trigger Relic: Stormcoil Bracer (Every 2 Attacks — true shock + Armor shred, no ULT spam)
    if (actor.attackCount % 2 === 0 && defender.hp > 0) {
      const bracers = getRelicsByTrigger(actor, 'stormcoil_bracer');
      if (bracers.length > 0) {
        let zap = 0;
        let totalShred = 0;
        for (const rel of bracers) {
          const vals = getRelicTriggerValues('stormcoil_bracer', rel.rarity, rel.upgradeLevel);
          zap += scaleTrueDmg(vals.primary, actor.flatMatchupBonus);
          totalShred += vals.secondary;
        }
        defender.shreddedDef += totalShred;
        actor.stats.relicProcs += bracers.length;
        applyDamageToTarget(defender, zap, actor, 'relicDmg', turn, true);
        events.push({
          timeMs: nextTime(220),
          turnNumber: turn,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'relic',
          damage: zap,
          fxTag: 'relic_trigger',
          skillLabel: 'Relic: Stormcoil Bracer',
          ...snapState(),
          note: `RELIC! Stormcoil Bracer zaps for ${zap} true dmg & -${totalShred} Armor!`,
        });
      }

      // Named Trigger Relic: Blighted Chalice (Every 2nd Attack)
      const chalices = getRelicsByTrigger(actor, 'blighted_chalice');
      if (chalices.length > 0 && defender.hp > 0) {
        let drain = 0;
        let curses = 0;
        for (const rel of chalices) {
          const vals = getRelicTriggerValues('blighted_chalice', rel.rarity, rel.upgradeLevel);
          drain += scaleTrueDmg(vals.primary, actor.flatMatchupBonus);
          curses += vals.secondary;
        }
        addCurse(defender, actor, curses);
        actor.stats.relicProcs += chalices.length;
        applyDamageToTarget(defender, drain, actor, 'relicDmg', turn, true);
        const healed = applyHealToTarget(actor, drain, defender).healed;
        events.push({
          timeMs: nextTime(220),
          turnNumber: turn,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'relic',
          damage: drain,
          healGained: healed || undefined,
          fxTag: 'relic_trigger',
          skillLabel: 'Relic: Blighted Chalice',
          ...snapState(),
          note: `RELIC! Blighted Chalice applies +${curses} Curse & drains ${drain} HP!`,
        });
      }
    }

    // Named Trigger Relic: Twinfang Daggers (Every 3rd Attack)
    if (actor.attackCount % 3 === 0 && defender.hp > 0) {
      const daggers = getRelicsByTrigger(actor, 'twinfang_daggers');
      if (daggers.length > 0) {
        let twinDmg = 0;
        let shred = 0;
        for (const rel of daggers) {
          const vals = getRelicTriggerValues('twinfang_daggers', rel.rarity, rel.upgradeLevel);
          twinDmg += calcFlatMitigatedDamage(
            vals.primary,
            getCurrentDef(defender),
            0,
            actor.flatMatchupBonus
          );
          shred += vals.secondary;
        }
        defender.shreddedDef += shred;
        actor.stats.relicProcs += daggers.length;
        applyDamageToTarget(defender, twinDmg, actor, 'relicDmg', turn, true);
        events.push({
          timeMs: nextTime(220),
          turnNumber: turn,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'relic',
          damage: twinDmg,
          fxTag: 'relic_trigger',
          skillLabel: 'Relic: Twinfang Daggers',
          ...snapState(),
          note: `RELIC! Twinfang Daggers slices for ${twinDmg} bonus dmg (-${shred} Armor)!`,
        });
      }

      if (actor.synergyIds.has('combo_predators_mark') && defender.hp > 0) {
        fireCompanionAction(actor, defender, turn, 0, "Combo: Predator's Mark");
      }
    }

    // Named Trigger Relic: Vengeance Hammer (Every 4th Attack)
    if (actor.attackCount % 4 === 0 && defender.hp > 0) {
      triggerVengeanceHammer(actor, defender, turn, '4th Attack');
    }
  }

  function runTurnCadenceEffects(actor: FighterRuntime, defender: FighterRuntime, turn: number) {
    if (actor.hp <= 0 || defender.hp <= 0) return;

    // 0) Warrior Passive: Juggernaut Heart (Every 2nd Turn heal +12/20/30 HP)
    const jhRank = getRank(actor, 'warrior_juggernaut_heart');
    if (jhRank > 0 && actor.turnCount % 2 === 0 && actor.hp < actor.snap.maxHp) {
      const jhHeal = applyHealToTarget(actor, [0, 12, 20, 30][jhRank] ?? 12, defender).healed;
      if (jhHeal > 0) {
        events.push({
          timeMs: nextTime(200),
          turnNumber: turn,
          actorSide: actor.side,
          targetSide: actor.side,
          type: 'active_skill',
          damage: 0,
          healGained: jhHeal,
          fxTag: 'heal',
          skillLabel: 'Passive: Juggernaut Heart',
          ...snapState(),
          note: `PASSIVE! ${actor.snap.name}'s Juggernaut Heart restores +${jhHeal} HP!`,
        });
      }
    }

    // 1) All equipped Companions act every 2 Turns (or EVERY Turn with Ranger Passive or Ranger Tier II / 8+ cards!)
    if (actor.effectiveCompanions.length > 0) {
      const interval =
        getRank(actor, 'ranger_passive') > 0 || actor.pathTiers.Ranger >= 2 ? 1 : 2;
      if (actor.turnCount % interval === 0) {
        for (const comp of actor.effectiveCompanions) {
          if (actor.hp <= 0 || defender.hp <= 0) break;
          fireCompanionAction(actor, defender, turn, 0, undefined, 'companionDmg', comp);
        }
      }
    }
    if (actor.hp <= 0 || defender.hp <= 0) return;

    // 2) Turn-based Active Skills, Path Tier Beams & Relics (Every 3 Turns)
    if (actor.turnCount % 3 === 0) {
      // Runeforged Prism
      const prisms = getRelicsByTrigger(actor, 'runeforged_prism');
      if (prisms.length > 0 && defender.hp > 0) {
        let totalBeam = 0;
        let totalShield = 0;
        const upgBonus = (actor.snap.relicUpgradeTotal ?? 0) * 6;
        for (const rel of prisms) {
          const vals = getRelicTriggerValues('runeforged_prism', rel.rarity, rel.upgradeLevel);
          totalBeam += scaleTrueDmg(vals.primary + upgBonus, actor.flatMatchupBonus);
          totalShield += vals.secondary;
        }
        totalShield = gainShield(actor, totalShield);
        actor.stats.relicProcs += prisms.length;
        applyDamageToTarget(defender, totalBeam, actor, 'relicDmg', turn, true);
        events.push({
          timeMs: nextTime(280),
          turnNumber: turn,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'relic',
          damage: totalBeam,
          shieldGained: totalShield,
          fxTag: 'relic_trigger',
          skillLabel: 'Relic: Runeforged Prism',
          ...snapState(),
          note: `RELIC! Runeforged Prism fires ${totalBeam} dmg & +${totalShield} Shield!`,
        });
      }

      // Wizard 16/32-card Passive Beam (Arcane Resonance III/IV)
      if (actor.pathTiers.Wizard >= 3 && defender.hp > 0) {
        const relicCount = Math.max(1, actor.snap.equippedRelicCount ?? actor.relics.length);
        const beamBase = actor.pathTiers.Wizard >= 4 ? 48 : 24;
        const beamDmg = scaleTrueDmg(beamBase + relicCount * 10, actor.flatMatchupBonus);
        applyDamageToTarget(defender, beamDmg, actor, 'skillDmg', turn, true);
        events.push({
          timeMs: nextTime(260),
          turnNumber: turn,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'combo',
          damage: beamDmg,
          fxTag: 'artificer',
          skillLabel: `Arcane Resonance ${actor.pathTiers.Wizard >= 4 ? 'IV' : 'III'}`,
          ...snapState(),
          note: `PASSIVE! Arcane Resonance fires a ${beamDmg} true beam!`,
        });
      }

      // Warrior Active: Aegis Bulwark
      const warAct = getRank(actor, 'warrior_active');
      if (warAct > 0 && defender.hp > 0) {
        const shd = gainShield(actor, 35 + (warAct - 1) * 20);
        const slam = calcFlatMitigatedDamage(
          25 + (warAct - 1) * 15 + getCurrentDef(actor),
          getCurrentDef(defender),
          0,
          actor.flatMatchupBonus
        );
        actor.thornsEmpowered = true;
        const synHeal = actor.synergyIds.has('syn_warrior')
          ? applyHealToTarget(actor, 25, defender).healed
          : 0;
        applyDamageToTarget(defender, slam, actor, 'skillDmg', turn, true);
        events.push({
          timeMs: nextTime(360),
          turnNumber: turn,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'active_skill',
          damage: slam,
          shieldGained: shd,
          healGained: synHeal || undefined,
          fxTag: 'juggernaut',
          skillLabel: 'Aegis Bulwark',
          ...snapState(),
          note: `SKILL! Aegis Bulwark raises +${shd} Shield & slams for ${slam} dmg${synHeal ? ` (+${synHeal} HP)` : ''}!`,
        });
        triggerAetherScepter(actor, defender, turn);
      }

      // Ranger Active: Primal Command
      const rngAct = getRank(actor, 'ranger_active');
      if (rngAct > 0 && defender.hp > 0) {
        const flatBonus = rngAct * 10;
        fireCompanionAction(actor, defender, turn, flatBonus, 'Primal Command (Strike 1)');
        if (defender.hp > 0 && actor.hp > 0) {
          fireCompanionAction(actor, defender, turn, flatBonus, 'Primal Command (Strike 2)');
        }
        triggerAetherScepter(actor, defender, turn);
      }

      // Wizard Active: Arcane Overcharge
      const wizAct = getRank(actor, 'wizard_active');
      if (wizAct > 0 && defender.hp > 0) {
        const relicCount = Math.max(1, actor.snap.equippedRelicCount ?? actor.relics.length);
        const casts = actor.synergyIds.has('syn_wizard') ? 2 : 1;
        for (let c = 0; c < casts; c++) {
          if (defender.hp <= 0) break;
          let rawBlast = 30 + (wizAct - 1) * 15 + relicCount * 15;
          let forbiddenHeal = 0;
          if (actor.synergyIds.has('combo_forbidden_reliquary')) {
            rawBlast += 18 + defender.curseStacks * 8;
            forbiddenHeal = applyHealToTarget(actor, 20, defender).healed;
          }
          const blast = scaleTrueDmg(rawBlast, actor.flatMatchupBonus);
          const shd = gainShield(actor, 25 + (wizAct - 1) * 10);
          addUlt(actor, 10);
          applyDamageToTarget(defender, blast, actor, 'skillDmg', turn, true);
          events.push({
            timeMs: nextTime(360),
            turnNumber: turn,
            actorSide: actor.side,
            targetSide: defender.side,
            type: 'active_skill',
            damage: blast,
            shieldGained: shd,
            healGained: forbiddenHeal || undefined,
            fxTag: 'artificer',
            skillLabel: casts > 1 ? `Arcane Overcharge (${c + 1}/2)` : 'Arcane Overcharge',
            ...snapState(),
            note: `SKILL! Arcane Overcharge blasts for ${blast} true dmg & +${shd} Shield!`,
          });
        }
        triggerAetherScepter(actor, defender, turn);
      }

      // Necromancer Active: Void Harvest
      const necAct = getRank(actor, 'necromancer_active');
      if (necAct > 0 && defender.hp > 0) {
        addCurse(defender, actor, 2);
        const synBonus = actor.synergyIds.has('syn_necromancer') ? 25 : 0;
        const drain = scaleTrueDmg(
          25 + (necAct - 1) * 15 + defender.curseStacks * 12 + synBonus,
          actor.flatMatchupBonus
        );
        applyDamageToTarget(defender, drain, actor, 'skillDmg', turn, true);
        const healed = applyHealToTarget(actor, 20 + (necAct - 1) * 10, defender).healed;
        events.push({
          timeMs: nextTime(360),
          turnNumber: turn,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'active_skill',
          damage: drain,
          healGained: healed || undefined,
          fxTag: 'occultist',
          skillLabel: 'Void Harvest',
          ...snapState(),
          note: `SKILL! Void Harvest reaps ${drain} true dmg, +2 Curse & +${healed} HP!`,
        });
        triggerAetherScepter(actor, defender, turn);
      }
    }
  }

  function tickCurseOnDefender(actor: FighterRuntime, defender: FighterRuntime, turn: number) {
    if (defender.curseStacks <= 0 || defender.hp <= 0 || actor.hp <= 0) return;
    const necRank = getRank(actor, 'necromancer_passive');
    const necTier = actor.pathTiers.Necromancer;
    const skillPerStack = necRank > 0 ? 10 + (necRank - 1) * 6 : 8;
    const tierPerStack = [0, 8, 14, 20, 30][necTier];
    const perStack = Math.max(skillPerStack, tierPerStack);
    const curseDmg = scaleTrueDmg(defender.curseStacks * perStack, actor.flatMatchupBonus);
    applyDamageToTarget(defender, curseDmg, actor, 'dotDmg', turn, true);

    let healGained = 0;
    let shieldGained = 0;
    if (actor.synergyIds.has('syn_necromancer')) {
      healGained += applyHealToTarget(actor, 12, defender).healed;
    }
    if (necTier >= 3) {
      healGained += applyHealToTarget(actor, necTier >= 4 ? 20 : 10, defender).healed;
    }

    const mantles = getRelicsByTrigger(actor, 'soul_ward_mantle');
    if (mantles.length > 0 && actor.hp > 0) {
      let totalFlatHeal = 0;
      for (const rel of mantles) {
        totalFlatHeal += getRelicTriggerValues('soul_ward_mantle', rel.rarity, rel.upgradeLevel)
          .primary;
      }
      const res = applyHealToTarget(actor, totalFlatHeal, defender, true);
      healGained += res.healed;
      shieldGained += res.overflowShield;
      actor.stats.relicProcs += mantles.length;
    }

    events.push({
      timeMs: nextTime(260),
      turnNumber: turn,
      actorSide: actor.side,
      targetSide: defender.side,
      type: 'poison',
      damage: curseDmg,
      healGained: healGained || undefined,
      shieldGained: shieldGained || undefined,
      fxTag: 'occultist',
      skillLabel: `Blight Curse x${defender.curseStacks}`,
      ...snapState(),
      note: `${defender.snap.name} suffers ${curseDmg} true Blight Curse dmg${
        healGained ? ` (+${healGained} HP)` : ''
      }${shieldGained ? ` (+${shieldGained} Shield)` : ''}`,
    });
  }

  // Opening Dice + SPD Initiative Roll + PvP Matchup Callout
  const firstFighter = fighters[firstSide];
  const secondFighter = fighters[secondSide];
  const fmtInit = (side: 'left' | 'right') => {
    const dice = side === 'left' ? initiative.leftDice : initiative.rightDice;
    const spd = side === 'left' ? initiative.leftSpd : initiative.rightSpd;
    const bonus = side === 'left' ? initiative.leftPrepBonus : initiative.rightPrepBonus;
    const total = side === 'left' ? initiative.leftTotal : initiative.rightTotal;
    return `🎲${dice}+SPD ${spd}${bonus ? `+${bonus}` : ''}=${total}`;
  };
  const matchupSuffix =
    mode === 'pvp' && leftMatchup.bonusPct !== 0
      ? ` · ${
          leftMatchup.bonusPct > 0
            ? `${fighters.left.snap.name}: ${leftMatchup.headline}`
            : `${fighters.right.snap.name}: ${rightMatchup.headline}`
        }`
      : '';
  events.push({
    timeMs: 90,
    turnNumber: 1,
    actorSide: firstSide,
    targetSide: secondSide,
    type: 'matchup',
    damage: 0,
    fxTag: 'matchup',
    skillLabel: `Initiative: ${firstFighter.snap.name} First (${fmtInit(firstSide)} vs ${fmtInit(secondSide)})`,
    ...snapState(),
    note: `INITIATIVE ROLL! ${firstFighter.snap.name} (${fmtInit(firstSide)}) acts before ${secondFighter.snap.name} (${fmtInit(secondSide)})${matchupSuffix}`,
  });

  // Opening Shields (Iron Bastion / Arcane Resonance / Runeforged Prism)
  for (const side of turnOrder) {
    const f = fighters[side];
    if (f.shield > 0) {
      const hasWiz = getRank(f, 'wizard_passive') > 0 || f.pathTiers.Wizard >= 2;
      const hasWar = getRank(f, 'warrior_passive') > 0 || f.pathTiers.Warrior > 0;
      const hasPrism = getRelicsByTrigger(f, 'runeforged_prism').length > 0;
      const label =
        hasWar && hasWiz
          ? 'Runeforged Ward'
          : hasPrism && !hasWar && !hasWiz
            ? 'Relic: Runeforged Prism'
            : hasWiz
              ? 'Arcane Ward'
              : 'Iron Bastion';
      events.push({
        timeMs: nextTime(200),
        turnNumber: 1,
        actorSide: side,
        targetSide: side,
        type: hasPrism && !hasWar && !hasWiz ? 'relic' : 'active_skill',
        damage: 0,
        shieldGained: f.shield,
        fxTag: hasPrism && !hasWar && !hasWiz ? 'relic_trigger' : 'shield',
        skillLabel: label,
        ...snapState(),
        note: `${f.snap.name} starts with +${f.shield} ${label} Shield`,
      });
    }
  }

  // Battle-Start Preparation Phase (both heroes execute their assigned Preparation skill before Turn 1!)
  for (const side of turnOrder) {
    const actor = fighters[side];
    const defender = fighters[side === 'left' ? 'right' : 'left'];
    if (actor.hp > 0 && defender.hp > 0) {
      runPreparationSkill(actor, defender);
    }
  }

  // ==================== MAIN TURN-BY-TURN SPEED-CURSOR COMBAT LOOP ====================
  const MAX_TURNS = 16;
  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    if (fighters.left.hp <= 0 || fighters.right.hp <= 0) break;

    for (const side of turnOrder) {
      const actor = fighters[side];
      const defender = fighters[side === 'left' ? 'right' : 'left'];
      if (actor.hp <= 0 || defender.hp <= 0) break;

      actor.turnCount += 1;
      actor.warHornUsedThisTurn = false;
      actor.turnBonusUltGained = 0;

      // 1) Execute SPD sequential steps through the 5-Slot Sequence (or monster basic attacks)
      //    Example: SPD 1 runs S1 on Turn 1, S2 on Turn 2... wrapping S5 → S1.
      //    Example: SPD 4 runs S1-S4 on Turn 1, S5 then S1-S3 on Turn 2!
      const stepsThisTurn = Math.max(1, Math.min(4, Math.round(actor.snap.spd)));
      if (actor.snap.classId === 'monster') {
        for (let hit = 0; hit < stepsThisTurn; hit++) {
          if (actor.hp <= 0 || defender.hp <= 0) break;
          runBasicAttack(actor, defender, turn);
          if (actor.hp <= 0 || defender.hp <= 0) break;
          maybeFireUltimate(defender, actor, turn);
        }
      } else {
        for (let step = 0; step < stepsThisTurn; step++) {
          if (actor.hp <= 0 || defender.hp <= 0) break;
          const slotIdx = actor.sequenceCursor;
          actor.sequenceCursor = (actor.sequenceCursor + 1) % MAX_TURN_SLOTS;
          executeTurnSlotCard(actor, defender, turn, slotIdx);
          if (actor.hp <= 0 || defender.hp <= 0) break;
          maybeFireUltimate(actor, defender, turn);
          maybeFireUltimate(defender, actor, turn);
        }
      }
      if (actor.hp <= 0 || defender.hp <= 0) break;

      // 2) Familiar & Every-3-Turns Passive/Relic Cadence
      runTurnCadenceEffects(actor, defender, turn);
      if (actor.hp <= 0 || defender.hp <= 0) break;

      // 3) Flat End-of-Turn Ultimate Charge (+ultRegen/turn, uncapped → fires immediately at 100 ULT!)
      if (actor.snap.ultRegen > 0) {
        addUlt(actor, actor.snap.ultRegen, true);
      }
      maybeFireUltimate(actor, defender, turn);
      if (actor.hp <= 0 || defender.hp <= 0) break;

      // 4) Flat Blight Curse DoT tick on defender
      tickCurseOnDefender(actor, defender, turn);
      if (actor.hp <= 0 || defender.hp <= 0) break;
    }

    // Sudden Death Arena Collapse after Turn 10 so every match finishes decisively
    if (turn >= 11 && fighters.left.hp > 0 && fighters.right.hp > 0) {
      const fatigueDmg = 25 * (turn - 10);
      fighters.left.hp = Math.max(0, fighters.left.hp - fatigueDmg);
      fighters.right.hp = Math.max(0, fighters.right.hp - fatigueDmg);
      events.push({
        timeMs: nextTime(360),
        turnNumber: turn,
        actorSide: 'left',
        targetSide: 'right',
        type: 'fatigue',
        damage: fatigueDmg,
        ...snapState(),
        note: `Turn ${turn} Arena Collapse deals ${fatigueDmg} true damage to both fighters!`,
      });
    }
  }

  let winnerSide: 'left' | 'right';
  if (fighters.left.hp > 0 && fighters.right.hp <= 0) {
    winnerSide = 'left';
  } else if (fighters.right.hp > 0 && fighters.left.hp <= 0) {
    winnerSide = 'right';
  } else {
    const leftPct = fighters.left.hp / Math.max(1, fighters.left.snap.maxHp);
    const rightPct = fighters.right.hp / Math.max(1, fighters.right.snap.maxHp);
    winnerSide = leftPct >= rightPct ? 'left' : 'right';
  }

  const loserSide: 'left' | 'right' = winnerSide === 'left' ? 'right' : 'left';
  const winner = fighters[winnerSide];
  const loser = fighters[loserSide];

  events.push({
    timeMs: nextTime(320),
    turnNumber: Math.max(1, fighters.left.turnCount, fighters.right.turnCount),
    actorSide: winnerSide,
    targetSide: loserSide,
    type: 'ko',
    damage: 0,
    ...snapState(),
    note: `${winner.snap.name} wins on Turn ${Math.max(1, winner.turnCount)}!`,
  });

  const winnerHpPct = winner.hp / Math.max(1, winner.snap.maxHp);
  const royaleDamageToLoser =
    mode === 'pvp' ? Math.round(10 + stage * 4 + winnerHpPct * 8) : 0;

  const leftBreakdown = buildSideBreakdown(fighters.left);
  const rightBreakdown = buildSideBreakdown(fighters.right);
  const winnerBreakdown = winnerSide === 'left' ? leftBreakdown : rightBreakdown;
  const loserBreakdown = loserSide === 'left' ? leftBreakdown : rightBreakdown;
  const winnerMatchupBonusPct =
    winnerSide === 'left' ? leftMatchup.bonusPct : rightMatchup.bonusPct;
  const { verdictHeadline, verdictTip } = buildCombatVerdict({
    winner,
    loser,
    winnerBreakdown,
    loserBreakdown,
    winnerMatchupBonusPct,
    mode,
  });

  return {
    id,
    mode,
    stage,
    biomeHue,
    left,
    right,
    initiative,
    events,
    winnerSide,
    durationMs: clockMs + 500,
    royaleDamageToLoser,
    isGhostOpponent,
    breakdown: {
      left: leftBreakdown,
      right: rightBreakdown,
      verdictHeadline,
      verdictTip,
    },
  };
}
