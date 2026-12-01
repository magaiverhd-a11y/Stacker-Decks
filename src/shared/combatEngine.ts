import {
  COMPANION_CATALOG,
  computeBuildProfile,
  computeRelicMetrics,
  evaluatePathMatchup,
  getActiveSynergiesAndCombos,
  HERO_CLASSES,
  MAX_MANA,
} from './gameData';
import {
  CombatantSnapshot,
  CombatEvent,
  CombatReplay,
  HeroClassId,
  PlayerCompanion,
  PlayerState,
  SkillId,
} from './gameTypes';

export function playerToCombatant(player: PlayerState): CombatantSnapshot {
  const cls = HERO_CLASSES[player.classId];
  const relicMetrics = computeRelicMetrics(player.equippedRelics);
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
    spd: player.stats.spd,
    crit: player.stats.crit,
    lifesteal: player.stats.lifesteal,
    ultimateName: cls.ultimateName,
    skills: player.skills.map((s) => ({ ...s })),
    companion: player.companion ? { ...player.companion } : null,
    buildProfile: player.buildProfile ?? computeBuildProfile(player.skills),
    relicPowerScore: relicMetrics.relicPowerScore,
    equippedRelicCount: relicMetrics.equippedRelicCount,
    relicUpgradeTotal: relicMetrics.relicUpgradeTotal,
  };
}

interface ActiveCooldown {
  skillId:
    | 'juggernaut_active'
    | 'flurry_active'
    | 'executioner_active'
    | 'beastmaster_active'
    | 'artificer_active'
    | 'occultist_active';
  cooldownMs: number;
  nextReadyMs: number;
  rank: number;
}

interface FighterRuntime {
  side: 'left' | 'right';
  snap: CombatantSnapshot;
  effectiveCompanion: PlayerCompanion | null;
  isSpiritWolf: boolean;
  hp: number;
  shield: number;
  mana: number;
  attackCount: number;
  nextAttackMs: number;
  actives: ActiveCooldown[];
  nextCompanionMs: number;
  nextVenomDetonateMs: number;
  curseStacks: number;
  nextCurseMs: number;
  vengeanceStacks: number;
  thornsEmpowered: boolean;
  predatorMarked: boolean;
  chilledRatio: number;
  corrodedRatio: number;
  damageMult: number;
  skillRanks: Map<SkillId, number>;
  synergyIds: Set<string>;
}

function getRank(f: FighterRuntime, id: SkillId): number {
  return f.skillRanks.get(id) ?? 0;
}

function getCurrentAtk(f: FighterRuntime): number {
  const jugRank = getRank(f, 'juggernaut_passive');
  const vengeanceAtk = jugRank > 0 ? f.vengeanceStacks * (2 + jugRank) : 0;
  return f.snap.atk + vengeanceAtk;
}

function getCurrentDef(f: FighterRuntime): number {
  const vengeanceDef = f.vengeanceStacks * 2;
  return f.snap.def + vengeanceDef;
}

function calcMitigatedDamage(
  rawAtk: number,
  targetDef: number,
  armorPenRatio = 0,
  targetCorrodedRatio = 0,
  attackerDamageMult = 1
): number {
  const totalPen = Math.min(0.85, armorPenRatio + targetCorrodedRatio);
  const effectiveDef = Math.max(0, targetDef * (1 - totalPen));
  const reduction = effectiveDef / (effectiveDef + 48);
  return Math.max(5, Math.round(rawAtk * attackerDamageMult * (1 - reduction)));
}

function scaleTrueDmg(raw: number, attackerDamageMult = 1): number {
  return Math.max(4, Math.round(raw * attackerDamageMult));
}

function createRuntime(
  side: 'left' | 'right',
  snap: CombatantSnapshot,
  damageMult: number
): FighterRuntime {
  const skillRanks = new Map<SkillId, number>();
  for (const s of snap.skills ?? []) {
    skillRanks.set(s.id, s.rank);
  }
  const synergyIds = new Set(getActiveSynergiesAndCombos(snap.skills ?? []).map((x) => x.id));

  const jugPassRank = skillRanks.get('juggernaut_passive') ?? 0;
  const artPassRank = skillRanks.get('artificer_passive') ?? 0;
  const relicCount = snap.equippedRelicCount ?? 0;
  const relicUpgradeTotal = snap.relicUpgradeTotal ?? 0;

  let startingShield = 0;
  if (jugPassRank > 0) {
    startingShield += 28 + jugPassRank * 18;
  }
  if (artPassRank > 0) {
    startingShield += (14 + artPassRank * 8) * Math.max(1, relicCount + relicUpgradeTotal);
  }
  if (synergyIds.has('combo_runeforged_bastion')) {
    startingShield += Math.max(1, relicCount) * 16;
  }

  const actives: ActiveCooldown[] = [];
  const jAct = skillRanks.get('juggernaut_active') ?? 0;
  if (jAct > 0) {
    actives.push({
      skillId: 'juggernaut_active',
      cooldownMs: 3500,
      nextReadyMs: side === 'left' ? 1800 : 2000,
      rank: jAct,
    });
  }
  const flAct = skillRanks.get('flurry_active') ?? 0;
  if (flAct > 0) {
    actives.push({
      skillId: 'flurry_active',
      cooldownMs: 3100,
      nextReadyMs: side === 'left' ? 1450 : 1650,
      rank: flAct,
    });
  }
  const exAct = skillRanks.get('executioner_active') ?? 0;
  if (exAct > 0) {
    actives.push({
      skillId: 'executioner_active',
      cooldownMs: 3400,
      nextReadyMs: side === 'left' ? 1600 : 1800,
      rank: exAct,
    });
  }
  const bmAct = skillRanks.get('beastmaster_active') ?? 0;
  if (bmAct > 0) {
    actives.push({
      skillId: 'beastmaster_active',
      cooldownMs: 3300,
      nextReadyMs: side === 'left' ? 1550 : 1750,
      rank: bmAct,
    });
  }
  const artAct = skillRanks.get('artificer_active') ?? 0;
  if (artAct > 0) {
    actives.push({
      skillId: 'artificer_active',
      cooldownMs: 3500,
      nextReadyMs: side === 'left' ? 1750 : 1950,
      rank: artAct,
    });
  }
  const occAct = skillRanks.get('occultist_active') ?? 0;
  if (occAct > 0) {
    actives.push({
      skillId: 'occultist_active',
      cooldownMs: 3600,
      nextReadyMs: side === 'left' ? 1850 : 2050,
      rank: occAct,
    });
  }

  // Beastmaster automatically fights alongside a loyal Spirit Wolf if hero has no recruited Familiar yet
  const bmPassRank = skillRanks.get('beastmaster_passive') ?? 0;
  const hasBeastmaster = bmPassRank > 0 || bmAct > 0;
  let effectiveCompanion: PlayerCompanion | null = snap.companion ? { ...snap.companion } : null;
  let isSpiritWolf = false;
  if (!effectiveCompanion && hasBeastmaster) {
    effectiveCompanion = {
      id: 'iron_hound',
      rank: Math.max(1, bmPassRank || bmAct),
    };
    isSpiritWolf = true;
  }

  const companionDef = effectiveCompanion ? COMPANION_CATALOG[effectiveCompanion.id] : null;
  const cdMult = bmPassRank > 0 ? 0.75 : 1.0;
  const nextCompanionMs = companionDef
    ? Math.round(companionDef.cooldownSec * 520 * cdMult) + (side === 'left' ? 0 : 240)
    : 999_999;

  return {
    side,
    snap,
    effectiveCompanion,
    isSpiritWolf,
    hp: snap.maxHp,
    shield: startingShield,
    mana: 0,
    attackCount: 0,
    nextAttackMs: Math.round((side === 'left' ? 920 : 1080) / Math.max(0.5, snap.spd)),
    actives,
    nextCompanionMs,
    nextVenomDetonateMs: synergyIds.has('combo_venomous_flurry')
      ? side === 'left'
        ? 3600
        : 3900
      : 999_999,
    curseStacks: 0,
    nextCurseMs: 999_999,
    vengeanceStacks: 0,
    thornsEmpowered: false,
    predatorMarked: false,
    chilledRatio: 0,
    corrodedRatio: 0,
    damageMult,
    skillRanks,
    synergyIds,
  };
}

function applyDamageToTarget(target: FighterRuntime, rawDmg: number): void {
  let remaining = Math.max(0, rawDmg);
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, remaining);
    target.shield -= absorbed;
    remaining -= absorbed;
  }
  target.hp = Math.max(0, target.hp - remaining);
}

function applyHealToTarget(
  target: FighterRuntime,
  rawHeal: number,
  opponent: FighterRuntime
): number {
  if (rawHeal <= 0) return 0;
  // Occultist Soul Blight cuts enemy healing by 35% when cursed
  const healMult =
    target.curseStacks > 0 && opponent.skillRanks.has('occultist_passive') ? 0.65 : 1.0;
  const actual = Math.max(1, Math.round(rawHeal * healMult));
  target.hp = Math.min(target.snap.maxHp, target.hp + actual);
  return actual;
}

function addMana(fighter: FighterRuntime, amount: number): void {
  if (fighter.snap.classId === 'monster') return;
  fighter.mana = Math.min(MAX_MANA, fighter.mana + amount);
}

function addCurse(
  defender: FighterRuntime,
  attacker: FighterRuntime,
  stacks: number,
  timeMs: number
): void {
  const maxStacks = attacker.synergyIds.has('syn_occultist') ? 7 : 5;
  if (defender.curseStacks === 0) defender.nextCurseMs = timeMs + 1400;
  defender.curseStacks = Math.min(maxStacks, defender.curseStacks + stacks);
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

  const leftProfile = left.buildProfile ?? computeBuildProfile(left.skills ?? []);
  const rightProfile = right.buildProfile ?? computeBuildProfile(right.skills ?? []);

  const leftMatchup =
    mode === 'pvp'
      ? evaluatePathMatchup(leftProfile, rightProfile)
      : { status: 'even' as const, bonusPct: 0, headline: 'PvE Hunt', detail: '' };
  const rightMatchup =
    mode === 'pvp'
      ? evaluatePathMatchup(rightProfile, leftProfile)
      : { status: 'even' as const, bonusPct: 0, headline: 'PvE Hunt', detail: '' };

  const leftDmgMult = mode === 'pvp' ? 1 + leftMatchup.bonusPct / 100 : 1;
  const rightDmgMult = mode === 'pvp' ? 1 + rightMatchup.bonusPct / 100 : 1;

  const fighters: { left: FighterRuntime; right: FighterRuntime } = {
    left: createRuntime('left', left, leftDmgMult),
    right: createRuntime('right', right, rightDmgMult),
  };

  const events: CombatEvent[] = [];
  let timeMs = 0;
  let nextFatigueMs = 19000;
  const maxDurationMs = 30000;

  const snapState = () => ({
    leftHp: fighters.left.hp,
    leftShield: fighters.left.shield,
    leftMana: fighters.left.mana,
    rightHp: fighters.right.hp,
    rightShield: fighters.right.shield,
    rightMana: fighters.right.mana,
  });

  // Opening Tactical Counter Matchup callout in PvP!
  if (mode === 'pvp' && leftMatchup.bonusPct !== 0) {
    const advantagedSide: 'left' | 'right' = leftMatchup.bonusPct > 0 ? 'left' : 'right';
    const advFighter = fighters[advantagedSide];
    const advMatchup = advantagedSide === 'left' ? leftMatchup : rightMatchup;
    events.push({
      timeMs: 90,
      actorSide: advantagedSide,
      targetSide: advantagedSide === 'left' ? 'right' : 'left',
      type: 'matchup',
      damage: 0,
      fxTag: 'matchup',
      skillLabel: advMatchup.headline,
      ...snapState(),
      note: `MATCHUP: ${advFighter.snap.name} (${advMatchup.headline}) — ${advMatchup.detail}`,
    });
  }

  // Announce starting Bastion / Relic Ward Shields
  for (const side of ['left', 'right'] as const) {
    const f = fighters[side];
    if (f.shield > 0) {
      const hasArt = getRank(f, 'artificer_passive') > 0;
      const hasJug = getRank(f, 'juggernaut_passive') > 0;
      const label =
        hasJug && hasArt
          ? 'Runeforged Ward'
          : hasArt
            ? 'Relic Ward'
            : 'Iron Bulwark';
      events.push({
        timeMs: 160,
        actorSide: side,
        targetSide: side,
        type: 'active_skill',
        damage: 0,
        shieldGained: f.shield,
        fxTag: 'shield',
        skillLabel: label,
        ...snapState(),
        note: `${f.snap.name} enters battle wrapped in a ${f.shield} ${label} Shield`,
      });
    }
  }

  function triggerThornsOnHit(
    victim: FighterRuntime,
    attacker: FighterRuntime,
    nowMs: number,
    isFromCompanion: boolean
  ) {
    if (isFromCompanion || victim.hp <= 0 || attacker.hp <= 0) return;
    const jugRank = getRank(victim, 'juggernaut_passive');
    if (jugRank <= 0) return;

    // Vengeance stacks every time the Juggernaut is struck
    const maxVengeance = victim.synergyIds.has('syn_juggernaut') ? 12 : 8;
    if (victim.vengeanceStacks < maxVengeance) {
      victim.vengeanceStacks += 1;
    }

    const synMult = victim.synergyIds.has('syn_juggernaut') ? 1.6 : 1.0;
    const empMult = victim.thornsEmpowered ? 1.5 : 1.0;
    victim.thornsEmpowered = false;
    const relicBoost = victim.synergyIds.has('combo_runeforged_bastion')
      ? 1 + 0.2 * Math.max(1, victim.snap.equippedRelicCount ?? 0)
      : 1.0;

    const rawThorns =
      (10 + jugRank * 6 + getCurrentDef(victim) * 0.35) * synMult * empMult * relicBoost;
    let thornsDmg = scaleTrueDmg(rawThorns, victim.damageMult);
    let healGained = 0;
    let fxTag: CombatEvent['fxTag'] = 'thorns';
    let label = `Thorns (Vengeance x${victim.vengeanceStacks})`;

    if (victim.synergyIds.has('combo_spiked_tempest')) {
      thornsDmg += 16;
      addMana(victim, 6);
      fxTag = 'spiked_tempest';
      label = 'Combo: Spiked Tempest';
    }
    if (victim.synergyIds.has('combo_cursed_iron')) {
      addCurse(attacker, victim, 1, nowMs);
      healGained = applyHealToTarget(victim, Math.round(thornsDmg * 0.35), attacker);
      fxTag = 'cursed_iron';
      label = 'Combo: Cursed Iron';
    }

    applyDamageToTarget(attacker, thornsDmg);

    events.push({
      timeMs: nowMs + 115,
      actorSide: victim.side,
      targetSide: attacker.side,
      type: 'thorns',
      damage: thornsDmg,
      healGained: healGained || undefined,
      fxTag,
      skillLabel: label,
      ...snapState(),
      note: `${victim.snap.name}'s ${label} strikes back for ${thornsDmg} reflected dmg!`,
    });
  }

  function fireCompanionAction(
    actor: FighterRuntime,
    defender: FighterRuntime,
    nowMs: number,
    powerBonusMult = 1.0,
    customLabel?: string
  ) {
    const comp = actor.effectiveCompanion;
    if (!comp || actor.hp <= 0 || defender.hp <= 0) return;

    const def = COMPANION_CATALOG[comp.id];
    const bmPassRank = getRank(actor, 'beastmaster_passive');
    const hasPackSov = actor.synergyIds.has('syn_beastmaster');
    const effRank = comp.rank + (hasPackSov ? 1 : 0);
    const bmPowerMult =
      (1 + (bmPassRank > 0 ? 0.4 + bmPassRank * 0.25 : 0)) * powerBonusMult;
    const predatorMult =
      actor.synergyIds.has('combo_predators_mark') && defender.predatorMarked ? 1.7 : 1.0;
    if (predatorMult > 1) defender.predatorMarked = false;

    const relicBonus = actor.synergyIds.has('combo_relic_bound_familiar')
      ? Math.round((actor.snap.relicPowerScore ?? 0) * 0.22)
      : 0;
    const guardianDefBonus = actor.synergyIds.has('combo_guardian_pack')
      ? Math.round(getCurrentDef(actor) * 0.5)
      : 0;
    const armorPen = hasPackSov ? 0.4 : 0.15;
    const compName = actor.isSpiritWolf ? 'Spirit Wolf' : def.name;
    const label = customLabel ?? `${compName} R${effRank}`;

    let dmg = 0;
    let shieldGained = 0;
    let healGained = 0;
    let fxTag: CombatEvent['fxTag'] = 'beastmaster';
    let note = '';

    if (comp.id === 'ember_fox') {
      const raw = (16 + effRank * 11 + getCurrentAtk(actor) * 0.3 + relicBonus + guardianDefBonus) * bmPowerMult * predatorMult;
      dmg = calcMitigatedDamage(raw, getCurrentDef(defender), Math.max(0.25, armorPen), defender.corrodedRatio, actor.damageMult);
      applyDamageToTarget(defender, dmg);
      addCurse(defender, actor, 1, nowMs);
      fxTag = 'fire';
      note = `${label} fires an Ember Bolt for ${dmg} dmg!`;
    } else if (comp.id === 'frost_owl') {
      const raw = (14 + effRank * 9 + getCurrentAtk(actor) * 0.26 + relicBonus + guardianDefBonus) * bmPowerMult * predatorMult;
      dmg = calcMitigatedDamage(raw, getCurrentDef(defender), armorPen, defender.corrodedRatio, actor.damageMult);
      shieldGained = Math.round((12 + effRank * 8 + relicBonus * 0.5) * bmPowerMult);
      actor.shield += shieldGained;
      defender.chilledRatio = Math.max(defender.chilledRatio, 0.18);
      applyDamageToTarget(defender, dmg);
      fxTag = 'frost';
      note = `${label} chills ${defender.snap.name} (${dmg} dmg, +${shieldGained} Shield)`;
    } else if (comp.id === 'iron_hound') {
      const raw = (18 + effRank * 11 + getCurrentAtk(actor) * 0.34 + relicBonus + guardianDefBonus) * bmPowerMult * predatorMult;
      dmg = calcMitigatedDamage(raw, getCurrentDef(defender), Math.max(0.4, armorPen), defender.corrodedRatio, actor.damageMult);
      applyDamageToTarget(defender, dmg);
      addMana(actor, 9);
      fxTag = predatorMult > 1 ? 'predators_mark' : 'beastmaster';
      note = `${label} lunges for ${dmg} piercing dmg (+9 Mana)`;
    } else {
      healGained = applyHealToTarget(
        actor,
        Math.round((16 + effRank * 11 + relicBonus * 0.6) * bmPowerMult),
        defender
      );
      const manaGain = Math.round((14 + effRank * 5) * Math.min(1.5, bmPowerMult));
      addMana(actor, manaGain);
      if (bmPassRank > 0 || hasPackSov) {
        // Empowered Sun Sprite also sears the foe
        dmg = scaleTrueDmg(Math.round((12 + effRank * 8 + relicBonus * 0.5) * bmPowerMult), actor.damageMult);
        applyDamageToTarget(defender, dmg);
      }
      fxTag = 'heal';
      note = `${label} restores +${healGained} HP & +${manaGain} Mana${dmg ? ` (${dmg} radiant dmg)` : ''}`;
    }

    if (hasPackSov && dmg > 0) {
      healGained += applyHealToTarget(actor, Math.round(dmg * 0.25), defender);
    }
    if (actor.synergyIds.has('combo_guardian_pack')) {
      shieldGained += 18;
      actor.shield += 18;
      fxTag = 'guardian_pack';
    }
    if (actor.synergyIds.has('combo_plague_hound')) {
      addCurse(defender, actor, 1, nowMs);
      healGained += applyHealToTarget(actor, 16, defender);
      fxTag = 'plague_hound';
    }
    if (actor.synergyIds.has('combo_relic_bound_familiar') && relicBonus > 0) {
      fxTag = 'relic_bound_familiar';
    }

    events.push({
      timeMs: nowMs,
      actorSide: actor.side,
      targetSide: dmg > 0 ? defender.side : actor.side,
      type: 'companion',
      damage: dmg,
      shieldGained: shieldGained || undefined,
      healGained: healGained || undefined,
      fxTag,
      skillLabel: label,
      ...snapState(),
      note,
    });
  }

  function maybeFireUltimate(actor: FighterRuntime, defender: FighterRuntime, nowMs: number) {
    if (
      actor.snap.classId === 'monster' ||
      actor.mana < MAX_MANA ||
      actor.hp <= 0 ||
      defender.hp <= 0
    ) {
      return;
    }
    actor.mana = 0;
    const clsId = actor.snap.classId as HeroClassId;
    const ultName = HERO_CLASSES[clsId].ultimateName;
    const variance = 0.95 + Math.random() * 0.1;
    const curAtk = getCurrentAtk(actor);
    const curDef = getCurrentDef(actor);
    const defDef = getCurrentDef(defender);

    let dmg = 0;
    let shieldGained = 0;
    let healGained = 0;
    let note = '';

    if (clsId === 'vanguard') {
      dmg = calcMitigatedDamage(
        (48 + curAtk * 1.35) * variance,
        defDef,
        0,
        defender.corrodedRatio,
        actor.damageMult
      );
      shieldGained = Math.round(50 + curDef * 1.3);
      actor.shield += shieldGained;
      applyDamageToTarget(defender, dmg);
      note = `ULTIMATE! ${actor.snap.name} unleashes ${ultName} (${dmg} dmg, +${shieldGained} Shield)`;
    } else if (clsId === 'shadowblade') {
      dmg = calcMitigatedDamage(
        curAtk * 2.25 * variance,
        defDef,
        0.55,
        defender.corrodedRatio,
        actor.damageMult
      );
      applyDamageToTarget(defender, dmg);
      note = `ULTIMATE! ${actor.snap.name} executes ${ultName} for ${dmg} armor-piercing crit!`;
    } else if (clsId === 'pyromancer') {
      dmg = scaleTrueDmg((50 + curAtk * 1.45) * variance, actor.damageMult);
      applyDamageToTarget(defender, dmg);
      addCurse(defender, actor, 2, nowMs);
      note = `ULTIMATE! ${actor.snap.name} invokes ${ultName} for ${dmg} true fire damage!`;
    } else if (clsId === 'necromancer') {
      dmg = scaleTrueDmg((46 + curAtk * 1.4) * variance, actor.damageMult);
      applyDamageToTarget(defender, dmg);
      healGained = applyHealToTarget(actor, Math.round(dmg * 0.45), defender);
      addCurse(defender, actor, 2, nowMs);
      note = `ULTIMATE! ${actor.snap.name} reaps with ${ultName} (${dmg} true void dmg, +${healGained} HP)!`;
    } else {
      dmg = calcMitigatedDamage(
        (44 + curAtk * 1.3) * variance,
        defDef,
        0,
        defender.corrodedRatio,
        actor.damageMult
      );
      healGained = applyHealToTarget(actor, Math.round(dmg * 0.5), defender);
      applyDamageToTarget(defender, dmg);
      note = `ULTIMATE! ${actor.snap.name} unleashes ${ultName} (${dmg} dmg, +${healGained} HP)`;
    }

    addMana(defender, 12);

    events.push({
      timeMs: nowMs + 180,
      actorSide: actor.side,
      targetSide: defender.side,
      type: 'ultimate',
      damage: dmg,
      shieldGained: shieldGained || undefined,
      healGained: healGained || undefined,
      fxTag: 'ultimate',
      skillLabel: ultName,
      ...snapState(),
      note,
    });
  }

  function triggerCritFollowups(
    actor: FighterRuntime,
    defender: FighterRuntime,
    nowMs: number
  ) {
    if (defender.hp <= 0) return;
    if (actor.synergyIds.has('combo_predators_mark')) {
      defender.predatorMarked = true;
    }
    if (actor.synergyIds.has('combo_juggernaut_cleave')) {
      actor.shield += 22;
    }
    if (actor.synergyIds.has('syn_executioner')) {
      const followDmg = scaleTrueDmg(24, actor.damageMult);
      applyDamageToTarget(defender, followDmg);
      events.push({
        timeMs: nowMs + 125,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: followDmg,
        fxTag: 'executioner',
        skillLabel: 'Deathblow Slash',
        ...snapState(),
        note: `MASTERY! Deathblow Sovereign slices for +${followDmg} true follow-up damage!`,
      });
    }
    if (actor.synergyIds.has('combo_reapers_verdict') && defender.curseStacks > 0 && defender.hp > 0) {
      const stacks = defender.curseStacks;
      const rvDmg = scaleTrueDmg(stacks * 12, actor.damageMult);
      applyDamageToTarget(defender, rvDmg);
      const rvHeal = applyHealToTarget(actor, Math.round(rvDmg * 0.3), defender);
      events.push({
        timeMs: nowMs + 145,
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

  while (fighters.left.hp > 0 && fighters.right.hp > 0 && timeMs < maxDurationMs) {
    type NextAction =
      | { time: number; kind: 'fatigue' }
      | { time: number; kind: 'curse'; target: 'left' | 'right' }
      | { time: number; kind: 'venom_detonate'; actor: 'left' | 'right' }
      | { time: number; kind: 'companion'; actor: 'left' | 'right' }
      | { time: number; kind: 'active'; actor: 'left' | 'right'; cd: ActiveCooldown }
      | { time: number; kind: 'basic'; actor: 'left' | 'right' };

    const candidates: NextAction[] = [
      { time: nextFatigueMs, kind: 'fatigue' },
      { time: fighters.left.nextAttackMs, kind: 'basic', actor: 'left' },
      { time: fighters.right.nextAttackMs, kind: 'basic', actor: 'right' },
    ];

    for (const side of ['left', 'right'] as const) {
      const f = fighters[side];
      if (f.curseStacks > 0) {
        candidates.push({ time: f.nextCurseMs, kind: 'curse', target: side });
      }
      if (f.nextVenomDetonateMs < 999_999) {
        candidates.push({ time: f.nextVenomDetonateMs, kind: 'venom_detonate', actor: side });
      }
      if (f.nextCompanionMs < 999_999 && f.effectiveCompanion) {
        candidates.push({ time: f.nextCompanionMs, kind: 'companion', actor: side });
      }
      for (const cd of f.actives) {
        candidates.push({ time: cd.nextReadyMs, kind: 'active', actor: side, cd });
      }
    }

    candidates.sort((a, b) => a.time - b.time);
    const next = candidates[0];
    timeMs = next.time;

    if (next.kind === 'fatigue') {
      nextFatigueMs += 1500;
      const fatigueDmg = Math.round(16 + (timeMs - 17000) / 260);
      fighters.left.hp = Math.max(0, fighters.left.hp - fatigueDmg);
      fighters.right.hp = Math.max(0, fighters.right.hp - fatigueDmg);
      events.push({
        timeMs,
        actorSide: 'left',
        targetSide: 'right',
        type: 'fatigue',
        damage: fatigueDmg,
        ...snapState(),
        note: `Arena Collapse deals ${fatigueDmg} true damage to both fighters`,
      });
      continue;
    }

    if (next.kind === 'curse') {
      const cursed = fighters[next.target];
      const source = fighters[next.target === 'left' ? 'right' : 'left'];
      cursed.nextCurseMs = timeMs + 1400;
      const occRank = Math.max(1, getRank(source, 'occultist_passive'));
      const flatTick = cursed.curseStacks * (7 + occRank * 4);
      const pctTick = Math.round(cursed.snap.maxHp * 0.024 * Math.min(3, cursed.curseStacks));
      const curseDmg = scaleTrueDmg(flatTick + pctTick, source.damageMult);
      applyDamageToTarget(cursed, curseDmg);
      let healGained = 0;
      if (source.synergyIds.has('syn_occultist')) {
        healGained = applyHealToTarget(source, Math.round(curseDmg * 0.35), cursed);
      }
      events.push({
        timeMs,
        actorSide: source.side,
        targetSide: cursed.side,
        type: 'poison',
        damage: curseDmg,
        healGained: healGained || undefined,
        fxTag: 'occultist',
        skillLabel: source.synergyIds.has('syn_occultist')
          ? `Abyssal Curse x${cursed.curseStacks}`
          : `Blight Curse x${cursed.curseStacks}`,
        ...snapState(),
        note: `${cursed.snap.name} suffers ${curseDmg} true Blight Curse damage${healGained ? ` (+${healGained} HP)` : ''}`,
      });
      continue;
    }

    if (next.kind === 'venom_detonate') {
      const actor = fighters[next.actor];
      const defender = fighters[next.actor === 'left' ? 'right' : 'left'];
      actor.nextVenomDetonateMs = timeMs + 4200;
      const stacks = Math.max(2, defender.curseStacks);
      const dmg = scaleTrueDmg(stacks * 12 + getCurrentAtk(actor) * 0.3, actor.damageMult);
      applyDamageToTarget(defender, dmg);
      addMana(actor, 8);
      events.push({
        timeMs,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: dmg,
        fxTag: 'venomous_flurry',
        skillLabel: 'Combo: Venomous Flurry',
        ...snapState(),
        note: `COMBO! Venomous Flurry detonates ${stacks} Curse stacks for ${dmg} true dmg!`,
      });
      maybeFireUltimate(actor, defender, timeMs);
      continue;
    }

    if (next.kind === 'companion') {
      const actor = fighters[next.actor];
      const defender = fighters[next.actor === 'left' ? 'right' : 'left'];
      const comp = actor.effectiveCompanion!;
      const def = COMPANION_CATALOG[comp.id];
      const cdMult = getRank(actor, 'beastmaster_passive') > 0 ? 0.75 : 1.0;
      actor.nextCompanionMs = timeMs + Math.round(def.cooldownSec * 1000 * cdMult);

      fireCompanionAction(actor, defender, timeMs, 1.0);
      maybeFireUltimate(actor, defender, timeMs);
      continue;
    }

    if (next.kind === 'active') {
      const actor = fighters[next.actor];
      const defender = fighters[next.actor === 'left' ? 'right' : 'left'];
      const cd = next.cd;
      cd.nextReadyMs = timeMs + cd.cooldownMs;
      const curAtk = getCurrentAtk(actor);
      const curDef = getCurrentDef(actor);
      const defDef = getCurrentDef(defender);

      if (cd.skillId === 'juggernaut_active') {
        const hasSyn = actor.synergyIds.has('syn_juggernaut');
        const shieldGained = Math.round(28 + cd.rank * 16 + curDef * 0.75);
        actor.shield += shieldGained;
        actor.thornsEmpowered = true;
        const dmg = calcMitigatedDamage(
          16 + cd.rank * 10 + curDef * 0.95,
          defDef,
          0.15,
          defender.corrodedRatio,
          actor.damageMult
        );
        applyDamageToTarget(defender, dmg);
        let healGained = 0;
        if (hasSyn) {
          const missing = Math.max(0, actor.snap.maxHp - actor.hp);
          healGained = applyHealToTarget(actor, Math.round(missing * 0.14 + 10), defender);
        }
        addMana(actor, 14);
        addMana(defender, 8);
        events.push({
          timeMs,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'active_skill',
          damage: dmg,
          shieldGained,
          healGained: healGained || undefined,
          fxTag: 'juggernaut',
          skillLabel: hasSyn ? 'Fortress Bulwark' : 'Aegis Bulwark',
          ...snapState(),
          note: `${actor.snap.name} slams Aegis Bulwark (${dmg} dmg, +${shieldGained} Shield)`,
        });
        triggerThornsOnHit(defender, actor, timeMs, false);
      } else if (cd.skillId === 'flurry_active') {
        const hasSyn = actor.synergyIds.has('syn_flurry');
        const hits = hasSyn ? 4 : 3;
        const singleDmg = calcMitigatedDamage(
          10 + cd.rank * 6 + curAtk * 0.36,
          defDef,
          0.1,
          defender.corrodedRatio,
          actor.damageMult
        );
        const totalDmg = singleDmg * hits;
        applyDamageToTarget(defender, totalDmg);
        defender.chilledRatio = Math.max(defender.chilledRatio, 0.18);
        defender.corrodedRatio = Math.min(0.4, defender.corrodedRatio + 0.08);
        if (actor.synergyIds.has('combo_venomous_flurry')) {
          addCurse(defender, actor, 1, timeMs);
        }
        addMana(actor, 14);
        addMana(defender, 8);
        events.push({
          timeMs,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'active_skill',
          damage: totalDmg,
          fxTag: 'flurry',
          skillLabel: hasSyn ? 'Hyper Phantom Volley' : 'Phantom Volley',
          ...snapState(),
          note: `${actor.snap.name} unleashes ${hits}x Phantom Volley (${totalDmg} dmg & Chill!)`,
        });
        // Multi-hit volley triggers enemy Juggernaut Thorns!
        triggerThornsOnHit(defender, actor, timeMs, false);
      } else if (cd.skillId === 'executioner_active') {
        const lowHpMult = defender.hp <= defender.snap.maxHp * 0.5 ? 1.25 : 1.0;
        const dmg = calcMitigatedDamage(
          (22 + cd.rank * 14 + curAtk * 1.1) * lowHpMult,
          defDef,
          0.4,
          defender.corrodedRatio,
          actor.damageMult
        );
        applyDamageToTarget(defender, dmg);
        addMana(actor, 14);
        addMana(defender, 8);
        events.push({
          timeMs,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'crit',
          damage: dmg,
          fxTag: 'executioner',
          skillLabel: lowHpMult > 1 ? 'Guillotine EXECUTE!' : 'Guillotine Strike',
          ...snapState(),
          note: `${actor.snap.name} lands Guillotine Strike CRIT for ${dmg} armor-piercing dmg!`,
        });
        triggerCritFollowups(actor, defender, timeMs);
        triggerThornsOnHit(defender, actor, timeMs, false);
      } else if (cd.skillId === 'beastmaster_active') {
        const boost = 1.45 + cd.rank * 0.15;
        addMana(actor, 14);
        fireCompanionAction(actor, defender, timeMs, boost, 'Primal Command Strike I');
        if (defender.hp > 0) {
          fireCompanionAction(actor, defender, timeMs + 160, boost * 0.8, 'Primal Command Strike II');
        }
      } else if (cd.skillId === 'artificer_active') {
        const hasSyn = actor.synergyIds.has('syn_artificer');
        const relicScore = actor.snap.relicPowerScore ?? 0;
        const singleDmg = calcMitigatedDamage(
          20 + cd.rank * 12 + relicScore * 0.22 + curAtk * 0.45,
          defDef,
          0.4,
          defender.corrodedRatio,
          actor.damageMult
        );
        const totalDmg = hasSyn ? Math.round(singleDmg * 1.75) : singleDmg;
        applyDamageToTarget(defender, totalDmg);
        addMana(actor, 15);
        addMana(defender, 8);
        events.push({
          timeMs,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'active_skill',
          damage: totalDmg,
          fxTag: 'artificer',
          skillLabel: hasSyn ? 'Double Relic Overcharge' : 'Relic Overcharge',
          ...snapState(),
          note: `${actor.snap.name} channels Relic Overcharge for ${totalDmg} piercing dmg!`,
        });

        if (actor.synergyIds.has('combo_forbidden_reliquary') && defender.hp > 0) {
          const frDmg = scaleTrueDmg(
            Math.round(defender.snap.maxHp * 0.04) + defender.curseStacks * 8 + 12,
            actor.damageMult
          );
          applyDamageToTarget(defender, frDmg);
          const frHeal = applyHealToTarget(actor, 20, defender);
          events.push({
            timeMs: timeMs + 145,
            actorSide: actor.side,
            targetSide: defender.side,
            type: 'combo',
            damage: frDmg,
            healGained: frHeal || undefined,
            fxTag: 'forbidden_reliquary',
            skillLabel: 'Combo: Forbidden Reliquary',
            ...snapState(),
            note: `COMBO! Forbidden Reliquary drains ${frDmg} true void dmg (+${frHeal} HP)`,
          });
        }
        triggerThornsOnHit(defender, actor, timeMs, false);
      } else if (cd.skillId === 'occultist_active') {
        const hasSyn = actor.synergyIds.has('syn_occultist');
        const raw =
          18 +
          cd.rank * 12 +
          curAtk * 0.75 +
          defender.curseStacks * 11 +
          (hasSyn ? 22 : 0);
        const dmg = scaleTrueDmg(raw, actor.damageMult);
        applyDamageToTarget(defender, dmg);
        addCurse(defender, actor, 1, timeMs);
        const healGained = applyHealToTarget(actor, Math.round(dmg * 0.45), defender);
        addMana(actor, 14);
        addMana(defender, 8);
        events.push({
          timeMs,
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'active_skill',
          damage: dmg,
          healGained: healGained || undefined,
          fxTag: 'occultist',
          skillLabel: hasSyn ? 'Abyssal Void Harvest' : 'Void Harvest',
          ...snapState(),
          note: `${actor.snap.name} casts Void Harvest (${dmg} true dmg, +${healGained} HP)`,
        });
        triggerThornsOnHit(defender, actor, timeMs, false);
      }

      maybeFireUltimate(actor, defender, timeMs);
      maybeFireUltimate(defender, actor, timeMs);
      continue;
    }

    // --- BASIC ATTACK ---
    const actor = fighters[next.actor];
    const defender = fighters[next.actor === 'left' ? 'right' : 'left'];
    actor.attackCount += 1;

    const effectiveSpd = Math.max(0.45, actor.snap.spd * (1 - actor.chilledRatio));
    actor.nextAttackMs = timeMs + Math.round(1150 / effectiveSpd);

    const curAtk = getCurrentAtk(actor);
    const defDef = getCurrentDef(defender);

    const execPassRank = getRank(actor, 'executioner_passive');
    const razorBlitzGuaranteed =
      actor.synergyIds.has('combo_razor_blitz') && actor.attackCount % 3 === 0;
    const isCrit = razorBlitzGuaranteed || Math.random() * 100 < actor.snap.crit;

    // Massive Crit Damage Multiplier for Executioner!
    const gildedCritBonus = actor.synergyIds.has('combo_gilded_execution')
      ? (actor.snap.equippedRelicCount ?? 0) * 0.15
      : 0;
    const critMult = isCrit
      ? execPassRank > 0
        ? 2.05 + execPassRank * 0.15 + gildedCritBonus
        : 1.55 + gildedCritBonus
      : 1.0;

    const armorPen = isCrit && execPassRank > 0 ? 0.3 : 0;
    const variance = 0.93 + Math.random() * 0.14;
    let dmg = calcMitigatedDamage(
      curAtk * critMult * variance,
      defDef,
      armorPen,
      defender.corrodedRatio,
      actor.damageMult
    );

    if (actor.synergyIds.has('combo_juggernaut_cleave') && actor.shield > 0) {
      dmg += 20;
    }

    applyDamageToTarget(defender, dmg);

    let healGained = 0;
    if (actor.snap.lifesteal > 0) {
      healGained = applyHealToTarget(
        actor,
        Math.round((dmg * actor.snap.lifesteal) / 100),
        defender
      );
    }

    addMana(actor, isCrit ? 16 : 12);
    addMana(defender, 9);

    if (getRank(actor, 'occultist_passive') > 0) {
      addCurse(defender, actor, 1, timeMs);
    }

    events.push({
      timeMs,
      actorSide: actor.side,
      targetSide: defender.side,
      type: isCrit ? 'crit' : 'attack',
      damage: dmg,
      healGained: healGained || undefined,
      fxTag: isCrit && execPassRank > 0 ? 'executioner' : undefined,
      skillLabel: razorBlitzGuaranteed ? 'Razor Blitz Crit' : undefined,
      ...snapState(),
      note: isCrit
        ? `${actor.snap.name} lands a MASSIVE CRIT (${critMult.toFixed(2)}x) for ${dmg} dmg!`
        : `${actor.snap.name} strikes ${defender.snap.name} for ${dmg} dmg`,
    });

    // Flurry On-Hit Gale Shock
    const flurryPassRank = getRank(actor, 'flurry_passive');
    const flurryEveryHit = actor.synergyIds.has('syn_flurry') && actor.attackCount >= 4;
    if (
      flurryPassRank > 0 &&
      defender.hp > 0 &&
      (flurryEveryHit || actor.attackCount % 2 === 0)
    ) {
      const clockworkBonus = actor.synergyIds.has('combo_clockwork_overdrive')
        ? Math.round((actor.snap.relicPowerScore ?? 0) * 0.12)
        : 0;
      const shockDmg = scaleTrueDmg(15 + flurryPassRank * 10 + clockworkBonus, actor.damageMult);
      applyDamageToTarget(defender, shockDmg);
      defender.corrodedRatio = Math.min(0.4, defender.corrodedRatio + 0.08);
      addMana(actor, actor.synergyIds.has('combo_clockwork_overdrive') ? 12 : 7);
      if (actor.synergyIds.has('combo_venomous_flurry')) {
        addCurse(defender, actor, 1, timeMs);
      }
      events.push({
        timeMs: timeMs + 95,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: shockDmg,
        fxTag: actor.synergyIds.has('combo_clockwork_overdrive')
          ? 'clockwork_overdrive'
          : 'flurry',
        skillLabel: actor.synergyIds.has('combo_clockwork_overdrive')
          ? 'Combo: Clockwork Shock'
          : 'On-Hit Gale Shock',
        ...snapState(),
        note: `${actor.snap.name} triggers On-Hit Gale Shock for +${shockDmg} true dmg (-8% DEF)!`,
      });
    }

    // Razor Blitz extra burst on every 3rd hit
    if (razorBlitzGuaranteed && defender.hp > 0) {
      const rbDmg = scaleTrueDmg(18, actor.damageMult);
      applyDamageToTarget(defender, rbDmg);
      events.push({
        timeMs: timeMs + 110,
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'combo',
        damage: rbDmg,
        fxTag: 'razor_blitz',
        skillLabel: 'Combo: Razor Blitz',
        ...snapState(),
        note: `COMBO! Razor Blitz chains +${rbDmg} true shock crit burst!`,
      });
    }

    // Frenzied Hunt: every 3rd Hero strike triggers immediate free Familiar bonus strike!
    if (
      actor.synergyIds.has('combo_frenzied_hunt') &&
      actor.attackCount % 3 === 0 &&
      defender.hp > 0
    ) {
      fireCompanionAction(actor, defender, timeMs + 135, 0.9, 'Combo: Frenzied Hunt');
    }

    if (isCrit) {
      triggerCritFollowups(actor, defender, timeMs);
    }

    // Juggernaut Hit-Back Thorns & Vengeance
    triggerThornsOnHit(defender, actor, timeMs, false);

    maybeFireUltimate(actor, defender, timeMs);
    maybeFireUltimate(defender, actor, timeMs);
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

  const winner = fighters[winnerSide];
  const loserSide: 'left' | 'right' = winnerSide === 'left' ? 'right' : 'left';
  const loser = fighters[loserSide];

  events.push({
    timeMs: timeMs + 220,
    actorSide: winnerSide,
    targetSide: loserSide,
    type: 'ko',
    damage: 0,
    ...snapState(),
    note: `${winner.snap.name} defeats ${loser.snap.name}!`,
  });

  const winnerRemainingRatio = Math.max(0, winner.hp / Math.max(1, winner.snap.maxHp));
  const royaleDamageToLoser =
    mode === 'pvp'
      ? Math.round(13 + stage * 5 + Math.round(winnerRemainingRatio * 10))
      : 0;

  return {
    id,
    mode,
    stage,
    biomeHue,
    left,
    right,
    events,
    winnerSide,
    durationMs: timeMs + 600,
    royaleDamageToLoser,
    isGhostOpponent,
  };
}
