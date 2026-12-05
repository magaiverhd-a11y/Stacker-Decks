import {
  ActiveShopState,
  BuildPathId,
  BuildPathMeta,
  CompanionDefinition,
  CompanionId,
  ComputedCombatStats,
  GambleOddsBreakdown,
  GearBonus,
  GearRarity,
  HeroClassDefinition,
  HeroClassId,
  MatchupEvaluation,
  MonsterArchetype,
  OpeningDraftStep,
  PathSynergyTier,
  PlayerBuildProfile,
  PlayerCompanion,
  PlayerSkill,
  PrepSkillDefinition,
  PrepSkillId,
  RelicCategory,
  RelicItem,
  RelicTriggerId,
  ShopItemOffer,
  ShopTripCategory,
  SkillDefinition,
  SkillId,
  SkillTree,
  StageCard,
  StagePickSpec,
  StageThemeConfig,
  SynergyDefinition,
  TurnCardDefinition,
  TurnCardId,
  TurnSlotEntry,
  UltimateChoiceDefinition,
  UltimateChoiceId,
} from './gameTypes';

export const MAX_PICKS_PER_STAGE = 6;
export const MAX_TURN_SLOTS = 3;
export const MAX_PASSIVE_SLOTS = 5;
export const MAX_GEAR_COMPANION_SLOTS = 5;
export const MAX_TURN_CARD_STACKS = 4;
export const MAX_EQUIPPED_RELICS = 4;
export const MAX_EQUIPPED_COMPANIONS = 4;
export const MAX_RELIC_BAG = 9;
export const STARTING_ROYALE_HP = 100;
export const STARTING_GOLD = 60;
export const MAX_MANA = 100;
export const MAX_BONUS_ULT_PER_TURN = 10;

/**
 * Deterministic Crit Cadence (NO RNG, NO percentages):
 * Higher `crit` points reduce attacks needed per guaranteed Critical Hit (minimum Every 2 Attacks).
 * - 0 pts   -> Every 6 Attacks
 * - 1-2 pts -> Every 5 Attacks
 * - 3-4 pts -> Every 4 Attacks
 * - 5-7 pts -> Every 3 Attacks
 * - 8+ pts  -> Every 2 Attacks (each extra point above 8 adds +4 flat Crit Bonus Dmg)
 */
export function getCritEveryN(critPoints: number): number {
  if (critPoints >= 8) return 2;
  if (critPoints >= 5) return 3;
  if (critPoints >= 3) return 4;
  if (critPoints >= 1) return 5;
  return 6;
}

export function getOverflowCritDamage(critPoints: number): number {
  return critPoints > 8 ? (critPoints - 8) * 4 : 0;
}

export const STAGE_PICK_PLAN: StagePickSpec[] = [
  { pickNumber: 1, mode: 'fixed', label: 'Path' },
  { pickNumber: 2, mode: 'fixed', label: 'Skills' },
  { pickNumber: 3, mode: 'fixed', label: 'Fight' },
  { pickNumber: 4, mode: 'fixed', label: 'Relic' },
  { pickNumber: 5, mode: 'fixed', label: 'Shop' },
];

/**
 * 5 Core Build Paths arranged in a symmetrical Rock-Paper-Scissors Pentagon:
 * Every Path beats 2 Paths and loses to 2 Paths.
 *  Warrior     > Thief, Ranger
 *  Thief       > Ranger, Wizard
 *  Ranger      > Wizard, Necromancer
 *  Wizard      > Necromancer, Warrior
 *  Necromancer > Warrior, Thief
 */
export const ALL_SKILL_TREES: BuildPathId[] = [
  'Warrior',
  'Thief',
  'Ranger',
  'Wizard',
  'Necromancer',
];

export const PATH_SYNERGY_THRESHOLDS = [4, 8, 16, 32] as const;

export const CLASS_STARTING_PATH: Record<HeroClassId, BuildPathId> = {
  vanguard: 'Warrior',
  shadowblade: 'Thief',
  warden: 'Ranger',
  pyromancer: 'Wizard',
  necromancer: 'Necromancer',
};

export function createEmptyPathCardCounts(): Record<BuildPathId, number> {
  return {
    Warrior: 0,
    Thief: 0,
    Ranger: 0,
    Wizard: 0,
    Necromancer: 0,
  };
}

export function getPathSynergyTier(count: number): PathSynergyTier {
  if (count >= 32) return 4;
  if (count >= 16) return 3;
  if (count >= 8) return 2;
  if (count >= 4) return 1;
  return 0;
}

export function getNextPathThreshold(count: number): 4 | 8 | 16 | 32 | null {
  for (const th of PATH_SYNERGY_THRESHOLDS) {
    if (count < th) return th;
  }
  return null;
}

export const BUILD_PATH_META: Record<BuildPathId, BuildPathMeta> = {
  Warrior: {
    id: 'Warrior',
    displayName: 'Warrior Path',
    passiveName: 'Iron Bastion',
    shortRole: 'Armor · Shields · Thorns',
    summary:
      'Frontline juggernaut path focused on heavy Armor, regenerating Shields, and punishing Thorns retaliation. Stack Warrior cards to scale Iron Bastion into an unbreakable fortress.',
    counters: ['Thief', 'Ranger'],
    weakTo: ['Wizard', 'Necromancer'],
    whyStrong: 'Thorns punishes rapid Thief strikes; heavy Shields & Armor soak Ranger pack bursts.',
    whyWeak: 'Wizard arcane beams shatter shields; Necromancer true curses ignore Armor.',
    tiers: [
      {
        threshold: 4,
        title: 'Iron Bastion I',
        shortEffect: '+30 HP · +2 ARM · +25 Shd · 18 Thorns/2 Hits',
        detail: 'Start battle with +25 Shield, +30 HP, +2 Armor, and reflect 18 flat Thorns every 2 hits taken.',
      },
      {
        threshold: 8,
        title: 'Iron Bastion II',
        shortEffect: '+65 HP · +4 ARM · +55 Shd · 32 Thorns/2 Hits',
        detail: 'Start battle with +55 Shield, +65 HP, +4 Armor, and reflect 32 flat Thorns every 2 hits taken.',
      },
      {
        threshold: 16,
        title: 'Iron Bastion III',
        shortEffect: '+120 HP · +7 ARM · +95 Shd · 50 Thorns/2 Hits',
        detail: 'Start battle with +95 Shield, +120 HP, +7 Armor, and reflect 50 flat Thorns every 2 hits taken.',
      },
      {
        threshold: 32,
        title: 'Iron Bastion IV',
        shortEffect: '+210 HP · +12 ARM · +160 Shd · 76 Thorns/2 Hits',
        detail: 'Start battle with +160 Shield, +210 HP, +12 Armor, and reflect 76 flat Thorns every 2 hits taken.',
      },
    ],
  },
  Thief: {
    id: 'Thief',
    displayName: "Thief's Path",
    passiveName: 'Shadow Tempo',
    shortRole: 'Speed · Crits · Executes',
    summary:
      'High-tempo assassin path built on rapid multi-strikes, Armor shred, faster Critical Hit cadence, and lethal low-HP executes. Stack Thief cards to accelerate Shadow Tempo.',
    counters: ['Ranger', 'Wizard'],
    weakTo: ['Warrior', 'Necromancer'],
    whyStrong: 'Blitz crits delete Rangers before pets scale & burst Wizards before shields cycle.',
    whyWeak: 'Warrior Thorns punishes rapid attacks; Necromancer drain & curses outlast chip.',
    tiers: [
      {
        threshold: 4,
        title: 'Shadow Tempo I',
        shortEffect: '+6 ATK · +1 CRIT · +12 Shock/2 Atk',
        detail: 'Gain +6 ATK, +1 Crit Tempo, and deal +12 true Shock dmg every 2nd attack.',
      },
      {
        threshold: 8,
        title: 'Shadow Tempo II',
        shortEffect: '+12 ATK · +2 CRIT · +22 Shock & -2 ARM',
        detail: 'Gain +12 ATK, +2 Crit Tempo, and deal +22 true Shock & shred -2 Armor every 2nd attack.',
      },
      {
        threshold: 16,
        title: 'Shadow Tempo III',
        shortEffect: '+22 ATK · +3 CRIT · +1 SPD · +34 Shock',
        detail: 'Gain +22 ATK, +3 Crit Tempo, +1 Attack/Turn, and +34 true Shock every 2nd attack.',
      },
      {
        threshold: 32,
        title: 'Shadow Tempo IV',
        shortEffect: '+38 ATK · +5 CRIT · +1 SPD · +52 Shock',
        detail: 'Gain +38 ATK, +5 Crit Tempo, +1 Attack/Turn, +52 true Shock, and +28 bonus Crit dmg.',
      },
    ],
  },
  Ranger: {
    id: 'Ranger',
    displayName: 'Ranger Path',
    passiveName: 'Pack Hunt',
    shortRole: 'Companions · Volleys · Sustain',
    summary:
      'Wilderness hunter path commanding empowered Battle Companions (or a Spirit Wolf if solo), piercing arrow volleys, and steady sustain. Stack Ranger cards to unleash Pack Hunt.',
    counters: ['Wizard', 'Necromancer'],
    weakTo: ['Warrior', 'Thief'],
    whyStrong: 'Dual-unit Companion pressure overwhelms Wizards & bypasses Necromancer anti-heal.',
    whyWeak: 'Warrior Armor blunts arrows; Thief speed rushes down the hero before the pack snowballs.',
    tiers: [
      {
        threshold: 4,
        title: 'Pack Hunt I',
        shortEffect: '+25 HP · +5 ATK · Spirit Wolf · +12 Pet',
        detail: 'Summon a Spirit Wolf if solo and empower all Companion actions by +12 flat power.',
      },
      {
        threshold: 8,
        title: 'Pack Hunt II',
        shortEffect: '+55 HP · +10 ATK · Pet Every Turn · +24 Pet',
        detail: 'Companion acts EVERY Turn with +24 flat power, +55 HP, and +10 ATK.',
      },
      {
        threshold: 16,
        title: 'Pack Hunt III',
        shortEffect: '+100 HP · +18 ATK · +4 Drain · +40 Pet & Heal',
        detail: 'Companion acts every turn with +40 flat power and heals Hero +15 HP per strike.',
      },
      {
        threshold: 32,
        title: 'Pack Hunt IV',
        shortEffect: '+175 HP · +30 ATK · +8 Drain · +64 Pet (Pierce)',
        detail: 'Apex Pack: Companion strikes every turn for +64 power ignoring 10 enemy Armor.',
      },
    ],
  },
  Wizard: {
    id: 'Wizard',
    displayName: 'Wizard Path',
    passiveName: 'Arcane Resonance',
    shortRole: 'Spells · Relics · Mana Surge',
    summary:
      'Spellcraft & Relic mastery path that supercharges Equipped Relics, boosts per-turn Ultimate Mana, and fires true-damage elemental blasts. Stack Wizard cards to amplify Arcane Resonance.',
    counters: ['Necromancer', 'Warrior'],
    weakTo: ['Thief', 'Ranger'],
    whyStrong: 'True fire & Relic beams shatter Warrior Armor; Arcane wards out-burst Necromancers.',
    whyWeak: 'Thief crits burst fragile mages; Ranger dual-unit Companion pressure breaks arcane wards.',
    tiers: [
      {
        threshold: 4,
        title: 'Arcane Resonance I',
        shortEffect: '+5 ATK/Relic · +15 HP/Relic · +2 ULT/t',
        detail: 'Each Equipped Relic grants +5 extra ATK & +15 HP, plus +2 ULT Mana/turn.',
      },
      {
        threshold: 8,
        title: 'Arcane Resonance II',
        shortEffect: '+9 ATK/Relic · +30 HP/Relic · +4 ULT/t · +30 Shd',
        detail: 'Each Relic grants +9 ATK & +30 HP, +4 ULT Mana/turn, and +30 opening Arcane Shield.',
      },
      {
        threshold: 16,
        title: 'Arcane Resonance III',
        shortEffect: '+15 ATK/Relic · +50 HP/Relic · +6 ULT/t · Beam',
        detail: 'Each Relic grants +15 ATK & +50 HP, +6 ULT Mana/turn, and fires a +24 true beam every 3 turns.',
      },
      {
        threshold: 32,
        title: 'Arcane Resonance IV',
        shortEffect: '+24 ATK/Relic · +80 HP/Relic · +8 ULT/t · Beam+',
        detail: 'Each Relic grants +24 ATK & +80 HP, +8 ULT Mana/turn, and fires a +48 true beam every 3 turns.',
      },
    ],
  },
  Necromancer: {
    id: 'Necromancer',
    displayName: 'Necromancer Path',
    passiveName: 'Soul Blight',
    shortRole: 'Curses · True DoT · Drain',
    summary:
      'Forbidden dark-arts path that stacks true-damage Blight Curses ignoring Armor, cuts enemy healing by a flat amount, and drains enemy HP. Stack Necromancer cards to deepen Soul Blight.',
    counters: ['Warrior', 'Thief'],
    weakTo: ['Ranger', 'Wizard'],
    whyStrong: 'True Blight Curses melt Warrior Armor; flat Drain & anti-heal out-sustain Thief strikes.',
    whyWeak: 'Ranger Companions bypass curses; Wizard elemental burst ends fights before Curses stack.',
    tiers: [
      {
        threshold: 4,
        title: 'Soul Blight I',
        shortEffect: '+5 ATK · +3 Drain · Curse (8 true/stk)',
        detail: 'Attacks inflict Blight Curse dealing 8 true dmg per stack at end of turn.',
      },
      {
        threshold: 8,
        title: 'Soul Blight II',
        shortEffect: '+11 ATK · +6 Drain · 14 true/stk · -10 Heal',
        detail: 'Curses deal 14 true dmg per stack and reduce enemy healing by 10 flat HP.',
      },
      {
        threshold: 16,
        title: 'Soul Blight III',
        shortEffect: '+20 ATK · +10 Drain · Cap 7 · 20/stk +10 HP',
        detail: 'Curse cap rises to 7, deals 20 true dmg/stack, and siphons +10 HP per tick.',
      },
      {
        threshold: 32,
        title: 'Soul Blight IV',
        shortEffect: '+34 ATK · +14 Drain · Cap 9 · 30/stk +20 HP',
        detail: 'Curse cap rises to 9, deals 30 true dmg/stack, and siphons +20 HP per tick.',
      },
    ],
  },
};

export const HERO_CLASSES: Record<HeroClassId, HeroClassDefinition> = {
  vanguard: {
    id: 'vanguard',
    name: 'Vanguard',
    role: 'Armored Bastion',
    tagline: 'High HP, flat Armor damage reduction, Shields, and fortress Ultimates.',
    ultimateName: 'Sunbreaker Cataclysm',
    ultimateDescription:
      'At 100 ULT: Slams for 50 + ATK damage and raises a +55 Shield.',
    baseStats: {
      maxHp: 185,
      atk: 19,
      def: 8,
      spd: 1,
      crit: 1,
      lifesteal: 0,
      ultRegen: 22,
    },
    growthPerLevel: {
      maxHp: 24,
      atk: 4,
      def: 2,
      spd: 0,
    },
    affinityCards: ['vanguard_shield_cleave', 'vanguard_bulwark_charge'],
    affinityBonusText: '+10–12 bonus Shield on Sunsteel Cleave or Bulwark Charge',
    prepOptions: ['vanguard_iron_bastion', 'vanguard_war_banner', 'vanguard_thorn_oath'],
    ultimateOptions: [
      'vanguard_sunbreaker',
      'vanguard_aegis_fortress',
      'vanguard_judgement_hammer',
    ],
    starterSkillOptions: [
      'vanguard_shield_cleave',
      'vanguard_bulwark_charge',
      'vanguard_oath_breaker',
    ],
  },
  shadowblade: {
    id: 'shadowblade',
    name: 'Shadowblade',
    role: 'Swift Assassin',
    tagline: 'Starts at 2 Attacks/Turn with Every-4-Attacks Critical Hits and Armor shred.',
    ultimateName: 'Eclipse Severance',
    ultimateDescription:
      'At 100 ULT: Guaranteed Critical Strike for 2×ATK + 35 dmg (ignores 12 Armor).',
    baseStats: {
      maxHp: 130,
      atk: 12,
      def: 3,
      spd: 2,
      crit: 3,
      lifesteal: 3,
      ultRegen: 18,
    },
    growthPerLevel: {
      maxHp: 18,
      atk: 3,
      def: 1,
      spd: 0,
    },
    affinityCards: ['shadowblade_twin_fang', 'shadowblade_shadow_step'],
    affinityBonusText: '+10 bonus dmg on Twin Fang or Shadow Lunge',
    prepOptions: ['shadowblade_quickstep', 'shadowblade_keen_edge', 'shadowblade_smoke_veil'],
    ultimateOptions: [
      'shadowblade_eclipse',
      'shadowblade_phantom_flurry',
      'shadowblade_crimson_reap',
    ],
    starterSkillOptions: [
      'shadowblade_twin_fang',
      'shadowblade_shadow_step',
      'shadowblade_venom_edge',
    ],
  },
  pyromancer: {
    id: 'pyromancer',
    name: 'Pyromancer',
    role: 'Ember Battlemage',
    tagline: 'Heavy single-hit ATK with +25/turn Ultimate Mana and true-damage fire spells.',
    ultimateName: 'Solar Supernova',
    ultimateDescription:
      'At 100 ULT: Calls a flame pillar for 55 + ATK true fire damage (ignores Armor) & 2 Curses.',
    baseStats: {
      maxHp: 140,
      atk: 24,
      def: 3,
      spd: 1,
      crit: 1,
      lifesteal: 0,
      ultRegen: 25,
    },
    growthPerLevel: {
      maxHp: 18,
      atk: 5,
      def: 1,
      spd: 0,
    },
    affinityCards: ['pyromancer_cinder_bolt', 'pyromancer_flame_nova'],
    affinityBonusText: '+8–12 bonus true fire dmg on Cinder Bolt or Flame Nova',
    prepOptions: ['pyromancer_arcane_conduit', 'pyromancer_ignite_rune', 'pyromancer_ember_ward'],
    ultimateOptions: [
      'pyromancer_supernova',
      'pyromancer_meteor_cataclysm',
      'pyromancer_phoenix_flare',
    ],
    starterSkillOptions: [
      'pyromancer_cinder_bolt',
      'pyromancer_flame_nova',
      'pyromancer_molten_ward',
    ],
  },
  warden: {
    id: 'warden',
    name: 'Warden',
    role: 'Precision Hunter',
    tagline: '2 Attacks/Turn with built-in HP Drain, Companion commands, and healing Ultimates.',
    ultimateName: 'Crimson Storm Volley',
    ultimateDescription:
      'At 100 ULT: Fires spirit arrows for 45 + ATK damage and heals +40 flat HP.',
    baseStats: {
      maxHp: 155,
      atk: 14,
      def: 5,
      spd: 2,
      crit: 1,
      lifesteal: 5,
      ultRegen: 18,
    },
    growthPerLevel: {
      maxHp: 20,
      atk: 3,
      def: 1,
      spd: 0,
    },
    affinityCards: ['warden_briar_arrow', 'warden_hunt_command'],
    affinityBonusText: '+10 bonus HP heal on Briar Arrow or Call of the Wild',
    prepOptions: ['warden_pack_call', 'warden_hunters_focus', 'warden_verdant_blessing'],
    ultimateOptions: [
      'warden_storm_volley',
      'warden_alpha_stampede',
      'warden_sanctuary_roots',
    ],
    starterSkillOptions: [
      'warden_briar_arrow',
      'warden_gale_barrage',
      'warden_hunt_command',
    ],
  },
  necromancer: {
    id: 'necromancer',
    name: 'Necromancer',
    role: 'Soul Harvester',
    tagline: 'Steady +22/turn Ultimate Mana with true void damage, Curses, and flat HP Drain.',
    ultimateName: 'Abyssal Soul Harvest',
    ultimateDescription:
      'At 100 ULT: Reaps for 50 + ATK true void damage (ignores Armor), heals +40 HP & applies 2 Curses.',
    baseStats: {
      maxHp: 155,
      atk: 20,
      def: 4,
      spd: 1,
      crit: 0,
      lifesteal: 6,
      ultRegen: 22,
    },
    growthPerLevel: {
      maxHp: 20,
      atk: 4,
      def: 1,
      spd: 0,
    },
    affinityCards: ['necromancer_grave_bolt', 'necromancer_wither_burst'],
    affinityBonusText: '+1 extra Blight Curse on Grave Bolt or Wither Burst',
    prepOptions: ['necromancer_hex_ritual', 'necromancer_bone_armor', 'necromancer_blood_pact'],
    ultimateOptions: [
      'necromancer_soul_harvest',
      'necromancer_plague_eruption',
      'necromancer_lich_aegis',
    ],
    starterSkillOptions: [
      'necromancer_grave_bolt',
      'necromancer_bone_spear',
      'necromancer_wither_burst',
    ],
  },
};

export const HERO_CLASS_LIST: HeroClassDefinition[] = [
  HERO_CLASSES.vanguard,
  HERO_CLASSES.shadowblade,
  HERO_CLASSES.pyromancer,
  HERO_CLASSES.warden,
  HERO_CLASSES.necromancer,
];

/**
 * 15 Bespoke Class Battle-Start Preparation Skills (3 unique choices per class).
 * Executes automatically at Battle Start before Turn 1 begins.
 */
export const PREP_SKILL_CATALOG: Record<PrepSkillId, PrepSkillDefinition> = {
  // Vanguard (3) -> Warrior
  vanguard_iron_bastion: {
    id: 'vanguard_iron_bastion',
    classId: 'vanguard',
    name: 'Iron Bastion',
    path: 'Warrior',
    shortTag: '+45 Shd · +2 ARM',
    description: 'Battle Start: Raise a +45 Shield and fortify +2 Armor for the duel.',
  },
  vanguard_war_banner: {
    id: 'vanguard_war_banner',
    classId: 'vanguard',
    name: 'War Banner',
    path: 'Warrior',
    shortTag: '+8 ATK · +22 Shd',
    description: 'Battle Start: Plant your banner for +8 ATK all battle and a +22 opening Shield.',
  },
  vanguard_thorn_oath: {
    id: 'vanguard_thorn_oath',
    classId: 'vanguard',
    name: 'Thorn Oath',
    path: 'Warrior',
    shortTag: '+30 Shd · 20 Thorn',
    description: 'Battle Start: Gain +30 Shield and reflect 20 flat Thorns damage on the first hit taken.',
  },

  // Shadowblade (3) -> Thief
  shadowblade_quickstep: {
    id: 'shadowblade_quickstep',
    classId: 'shadowblade',
    name: 'Shadow Quickstep',
    path: 'Thief',
    shortTag: '+2 Init · +10 ATK',
    description: 'Battle Start: Gain +2 Initiative on the opening Dice + SPD roll and +10 ATK.',
  },
  shadowblade_keen_edge: {
    id: 'shadowblade_keen_edge',
    classId: 'shadowblade',
    name: "Assassin's Edge",
    path: 'Thief',
    shortTag: '+2 CRIT · +6 ATK',
    description: 'Battle Start: Hone twin blades for +2 Crit Tempo and +6 ATK for the entire duel.',
  },
  shadowblade_smoke_veil: {
    id: 'shadowblade_smoke_veil',
    classId: 'shadowblade',
    name: 'Smoke Veil',
    path: 'Thief',
    shortTag: '+35 Shd · +1 CRIT',
    description: 'Battle Start: Shroud in mist for +35 opening Shield and +1 Crit Tempo.',
  },

  // Pyromancer (3) -> Wizard
  pyromancer_arcane_conduit: {
    id: 'pyromancer_arcane_conduit',
    classId: 'pyromancer',
    name: 'Arcane Conduit',
    path: 'Wizard',
    shortTag: '+25 ULT · +20 Shd',
    description: 'Battle Start: Channel +25 Ultimate Mana and +20 Shield (+6 Shield per equipped Relic).',
  },
  pyromancer_ignite_rune: {
    id: 'pyromancer_ignite_rune',
    classId: 'pyromancer',
    name: 'Ignite Rune',
    path: 'Wizard',
    shortTag: '+2 Curse · +6 ATK',
    description: 'Battle Start: Brand the foe with +2 Blight Burn stacks and gain +6 ATK.',
  },
  pyromancer_ember_ward: {
    id: 'pyromancer_ember_ward',
    classId: 'pyromancer',
    name: 'Ember Ward',
    path: 'Wizard',
    shortTag: '+35 Shd · +2 CRIT',
    description: 'Battle Start: Surround yourself in flame for +35 Shield and +2 Crit Tempo.',
  },

  // Warden (3) -> Ranger
  warden_pack_call: {
    id: 'warden_pack_call',
    classId: 'warden',
    name: 'Pack Call',
    path: 'Ranger',
    shortTag: 'Wolf Ambush · +22 Shd',
    description: 'Battle Start: Your Companion (or Spirit Wolf) ambushes immediately and grants +22 Shield.',
  },
  warden_hunters_focus: {
    id: 'warden_hunters_focus',
    classId: 'warden',
    name: "Hunter's Focus",
    path: 'Ranger',
    shortTag: '+1 Init · +1 CRIT · +5 ATK',
    description: 'Battle Start: Gain +1 Initiative on the Dice roll, +1 Crit Tempo, and +5 ATK.',
  },
  warden_verdant_blessing: {
    id: 'warden_verdant_blessing',
    classId: 'warden',
    name: 'Verdant Blessing',
    path: 'Ranger',
    shortTag: '+35 Shd · +6 Drain',
    description: 'Battle Start: Raise +35 Shield and gain +6 flat HP Drain per hit all battle.',
  },

  // Necromancer (3) -> Necromancer
  necromancer_hex_ritual: {
    id: 'necromancer_hex_ritual',
    classId: 'necromancer',
    name: 'Hex Ritual',
    path: 'Necromancer',
    shortTag: '+2 Curse · +15 ULT',
    description: 'Battle Start: Afflict the enemy with +2 Blight Curse stacks and gain +15 Ultimate Mana.',
  },
  necromancer_bone_armor: {
    id: 'necromancer_bone_armor',
    classId: 'necromancer',
    name: 'Bone Armor',
    path: 'Necromancer',
    shortTag: '+40 Shd · +2 ARM',
    description: 'Battle Start: Conjure a +40 Bone Shield and harden +2 Armor.',
  },
  necromancer_blood_pact: {
    id: 'necromancer_blood_pact',
    classId: 'necromancer',
    name: 'Blood Pact',
    path: 'Necromancer',
    shortTag: '+20 ULT · +6 Drain',
    description: 'Battle Start: Surge +20 Ultimate Mana immediately and gain +6 flat HP Drain per hit.',
  },
};

export const ALL_PREP_SKILL_IDS: PrepSkillId[] = Object.keys(PREP_SKILL_CATALOG) as PrepSkillId[];

export function getClassPrepOptions(classId: HeroClassId): [PrepSkillId, PrepSkillId, PrepSkillId] {
  return HERO_CLASSES[classId].prepOptions;
}

export function getDefaultPrepSkill(classId: HeroClassId): PrepSkillId {
  return HERO_CLASSES[classId].prepOptions[0];
}

/**
 * 15 Bespoke Class Ultimates (3 unique choices per class).
 * Automatically fires the instant the Ultimate Mana bar reaches 100.
 */
export const ULTIMATE_CHOICE_CATALOG: Record<UltimateChoiceId, UltimateChoiceDefinition> = {
  // Vanguard (3) -> Warrior
  vanguard_sunbreaker: {
    id: 'vanguard_sunbreaker',
    classId: 'vanguard',
    name: 'Sunbreaker Cataclysm',
    path: 'Warrior',
    shortTag: '50+ATK dmg · +55 Shd',
    description: 'At 100 ULT: Slam for 50 + ATK damage and raise a +55 Shield.',
  },
  vanguard_aegis_fortress: {
    id: 'vanguard_aegis_fortress',
    classId: 'vanguard',
    name: 'Immortal Fortress',
    path: 'Warrior',
    shortTag: '+45 HP · +75 Shd · Slam',
    description: 'At 100 ULT: Restore +45 HP, raise +75 Shield, and slam for 25 + Armor damage.',
  },
  vanguard_judgement_hammer: {
    id: 'vanguard_judgement_hammer',
    classId: 'vanguard',
    name: 'Judgement Hammer',
    path: 'Warrior',
    shortTag: '40+ATK+2×ARM · -4 ARM',
    description: 'At 100 ULT: Crush for 40 + ATK + 2×Armor piercing damage (ignores 10 Armor) & shred -4 Armor.',
  },

  // Shadowblade (3) -> Thief
  shadowblade_eclipse: {
    id: 'shadowblade_eclipse',
    classId: 'shadowblade',
    name: 'Eclipse Severance',
    path: 'Thief',
    shortTag: 'CRIT 2×ATK+35 · Pierce 12',
    description: 'At 100 ULT: Guaranteed Critical Strike for 2×ATK + 35 dmg (ignores 12 Armor).',
  },
  shadowblade_phantom_flurry: {
    id: 'shadowblade_phantom_flurry',
    classId: 'shadowblade',
    name: 'Thousand Cuts',
    path: 'Thief',
    shortTag: '3x (22+½ATK) · -3 ARM',
    description: 'At 100 ULT: Unleash 3 rapid strikes for 22 + ½ATK dmg each and shred -3 enemy Armor.',
  },
  shadowblade_crimson_reap: {
    id: 'shadowblade_crimson_reap',
    classId: 'shadowblade',
    name: 'Crimson Reap',
    path: 'Thief',
    shortTag: '55+ATK (+35 Exec) · +30 HP',
    description: 'At 100 ULT: Strike for 55 + ATK dmg (+35 Execute if foe under half HP) & heal +30 HP.',
  },

  // Pyromancer (3) -> Wizard
  pyromancer_supernova: {
    id: 'pyromancer_supernova',
    classId: 'pyromancer',
    name: 'Solar Supernova',
    path: 'Wizard',
    shortTag: '55+ATK True · +2 Curse',
    description: 'At 100 ULT: Flame pillar deals 55 + ATK true fire damage (ignores Armor) & +2 Curses.',
  },
  pyromancer_meteor_cataclysm: {
    id: 'pyromancer_meteor_cataclysm',
    classId: 'pyromancer',
    name: 'Cataclysm Meteor',
    path: 'Wizard',
    shortTag: '70+ATK True · -4 ARM',
    description: 'At 100 ULT: Drop a meteor for 70 + ATK true damage and shatter -4 enemy Armor.',
  },
  pyromancer_phoenix_flare: {
    id: 'pyromancer_phoenix_flare',
    classId: 'pyromancer',
    name: 'Phoenix Flare',
    path: 'Wizard',
    shortTag: '45+ATK · +40 HP · +30 Shd',
    description: 'At 100 ULT: Blast for 45 + ATK fire dmg while restoring +40 HP and +30 Shield.',
  },

  // Warden (3) -> Ranger
  warden_storm_volley: {
    id: 'warden_storm_volley',
    classId: 'warden',
    name: 'Crimson Storm Volley',
    path: 'Ranger',
    shortTag: '45+ATK dmg · +40 HP',
    description: 'At 100 ULT: Fire spirit arrows for 45 + ATK damage and heal +40 flat HP.',
  },
  warden_alpha_stampede: {
    id: 'warden_alpha_stampede',
    classId: 'warden',
    name: 'Alpha Stampede',
    path: 'Ranger',
    shortTag: '2x Pet (+20) · +35 Shd',
    description: 'At 100 ULT: Raise +35 Shield and command your Companion to strike TWICE with +20 bonus dmg!',
  },
  warden_sanctuary_roots: {
    id: 'warden_sanctuary_roots',
    classId: 'warden',
    name: 'Sanctuary Roots',
    path: 'Ranger',
    shortTag: '+50 HP · +60 Shd · 30+ATK',
    description: 'At 100 ULT: Restore +50 HP, raise +60 Shield, and fire a 30 + ATK piercing shot.',
  },

  // Necromancer (3) -> Necromancer
  necromancer_soul_harvest: {
    id: 'necromancer_soul_harvest',
    classId: 'necromancer',
    name: 'Abyssal Soul Harvest',
    path: 'Necromancer',
    shortTag: '50+ATK True · +40 HP',
    description: 'At 100 ULT: Reap 50 + ATK true void damage (ignores Armor), heal +40 HP & +2 Curses.',
  },
  necromancer_plague_eruption: {
    id: 'necromancer_plague_eruption',
    classId: 'necromancer',
    name: 'Plague Eruption',
    path: 'Necromancer',
    shortTag: '+2 Curse · 22/stk True',
    description: 'At 100 ULT: Inflict +2 Curses, then detonate ALL Curse stacks for 22 true dmg each + 35 base!',
  },
  necromancer_lich_aegis: {
    id: 'necromancer_lich_aegis',
    classId: 'necromancer',
    name: "Lich's Phylactery",
    path: 'Necromancer',
    shortTag: '+45 HP · +65 Shd · +2 Curse',
    description: 'At 100 ULT: Restore +45 HP, conjure +65 Shield, and inflict +2 Blight Curses.',
  },
};

export const ALL_ULTIMATE_CHOICE_IDS: UltimateChoiceId[] = Object.keys(
  ULTIMATE_CHOICE_CATALOG
) as UltimateChoiceId[];

export function getClassUltimateOptions(
  classId: HeroClassId
): [UltimateChoiceId, UltimateChoiceId, UltimateChoiceId] {
  return HERO_CLASSES[classId].ultimateOptions;
}

export function getDefaultUltimateId(classId: HeroClassId): UltimateChoiceId {
  return HERO_CLASSES[classId].ultimateOptions[0];
}

export function getClassStarterSkillOptions(
  classId: HeroClassId
): [TurnCardId, TurnCardId, TurnCardId] {
  return HERO_CLASSES[classId].starterSkillOptions;
}

export function getDefaultStarterCardId(classId: HeroClassId): TurnCardId {
  return HERO_CLASSES[classId].starterSkillOptions[0];
}

export function getUltimateDisplayName(
  classId: HeroClassId | 'monster',
  ultimateId?: UltimateChoiceId | null
): string {
  if (classId === 'monster') return 'Wild Fury';
  if (ultimateId === null) return 'No Ultimate';
  if (ultimateId && ULTIMATE_CHOICE_CATALOG[ultimateId]) {
    return ULTIMATE_CHOICE_CATALOG[ultimateId].name;
  }
  return HERO_CLASSES[classId].ultimateName;
}

export function getUltimateDescription(
  classId: HeroClassId | 'monster',
  ultimateId?: UltimateChoiceId | null
): string {
  if (classId === 'monster') return 'Fierce monster strike.';
  if (ultimateId === null) return 'Draft an Ultimate skill card to unlock your 100-Mana finisher.';
  if (ultimateId && ULTIMATE_CHOICE_CATALOG[ultimateId]) {
    return ULTIMATE_CHOICE_CATALOG[ultimateId].description;
  }
  return HERO_CLASSES[classId].ultimateDescription;
}

/**
 * Draftable Stackable Skill Cards + 2 Free Starter Cards (Basic Attack & Wait & Focus).
 * Placed into a 3-slot looping Active sequence governed by Cooldown Spacing:
 *  - CD 1: Can repeat across all 3 slots.
 *  - CD 2 / CD 3: Max 1 copy in the 3-slot loop.
 *  - Basic Attack & Wait & Focus (FREE · CD 1): Always available to all players in unlimited copies.
 */
export const TURN_CARD_CATALOG: Record<TurnCardId, TurnCardDefinition> = {
  basic_attack: {
    id: 'basic_attack',
    name: 'Basic Attack',
    path: 'Warrior',
    kindLabel: 'Strike',
    cooldownTurns: 1,
    isFree: true,
    shortTag: () => 'ATK dmg · Free',
    descriptionByStacks: () =>
      'FREE starter strike (CD 1). Attack for your full ATK damage (builds Crit cadence).',
  },
  wait_focus: {
    id: 'wait_focus',
    name: 'Wait & Focus',
    path: 'Warrior',
    kindLabel: 'Wait',
    cooldownTurns: 1,
    isFree: true,
    shortTag: () => '+12 HP · +14 Shd · +20 ULT',
    descriptionByStacks: () =>
      'FREE spacer (CD 1). Heal +12 HP, raise +14 Shield, and charge +20 ULT.',
  },

  // === 15 ORIGINAL CLASS STARTING SKILLS (3 unique per class / Path) ===
  // Vanguard -> Warrior Path
  vanguard_shield_cleave: {
    id: 'vanguard_shield_cleave',
    name: 'Sunsteel Cleave',
    path: 'Warrior',
    kindLabel: 'Guard',
    cooldownTurns: 1,
    classExclusive: 'vanguard',
    shortTag: (s) => `${[18, 28, 40, 54][s - 1] ?? 18} dmg · +${[20, 32, 46, 62][s - 1] ?? 20} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1. Cleave for ${[18, 28, 40, 54][i]} + ATK (+Armor) dmg and raise +${[20, 32, 46, 62][i]} Shield.`;
    },
  },
  vanguard_bulwark_charge: {
    id: 'vanguard_bulwark_charge',
    name: 'Bulwark Charge',
    path: 'Warrior',
    kindLabel: 'Guard',
    cooldownTurns: 2,
    classExclusive: 'vanguard',
    shortTag: (s) => `+${[34, 50, 68, 88][s - 1] ?? 34} Shd · 2×ARM`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Raise +${[34, 50, 68, 88][i]} Shield, slam for ${[22, 34, 48, 64][i]} + 2×Armor dmg & empower next Thorns (+14).`;
    },
  },
  vanguard_oath_breaker: {
    id: 'vanguard_oath_breaker',
    name: 'Oathbreaker Blow',
    path: 'Warrior',
    kindLabel: 'Strike',
    cooldownTurns: 2,
    classExclusive: 'vanguard',
    shortTag: (s) => `${[28, 42, 58, 76][s - 1] ?? 28} dmg · -${[2, 3, 4, 5][s - 1] ?? 2} ARM`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Piercing blow (ignores 8 Armor) for ${[28, 42, 58, 76][i]} + ATK dmg, shred -${[2, 3, 4, 5][i]} Armor & +${[14, 22, 32, 44][i]} Shd.`;
    },
  },
  // Shadowblade -> Thief's Path
  shadowblade_twin_fang: {
    id: 'shadowblade_twin_fang',
    name: 'Twin Fang',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 1,
    classExclusive: 'shadowblade',
    shortTag: (s) => `2x ${[15, 22, 31, 41][s - 1] ?? 15} · -1 ARM`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1. Strike twice for ${[15, 22, 31, 41][i]} + ½ATK dmg each & shred -1 Armor.`;
    },
  },
  shadowblade_shadow_step: {
    id: 'shadowblade_shadow_step',
    name: 'Shadow Lunge',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 2,
    classExclusive: 'shadowblade',
    shortTag: (s) => `CRIT ${[26, 38, 52, 70][s - 1] ?? 26} · +${[14, 20, 28, 38][s - 1] ?? 14} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Guaranteed CRIT for ${[26, 38, 52, 70][i]} + ATK dmg (ignores 10 Armor) & +${[14, 20, 28, 38][i]} Shd.`;
    },
  },
  shadowblade_venom_edge: {
    id: 'shadowblade_venom_edge',
    name: 'Nightshade Cut',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 1,
    classExclusive: 'shadowblade',
    shortTag: (s) => `${[15, 23, 33, 45][s - 1] ?? 15} true · +2 Curse`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1. Deal ${[15, 23, 33, 45][i]} + ½ATK true venom dmg, +2 Blight Curse & shred -1 Armor.`;
    },
  },
  // Pyromancer -> Wizard Path
  pyromancer_cinder_bolt: {
    id: 'pyromancer_cinder_bolt',
    name: 'Cinder Bolt',
    path: 'Wizard',
    kindLabel: 'Spell',
    cooldownTurns: 1,
    classExclusive: 'pyromancer',
    shortTag: (s) => `${[20, 30, 42, 56][s - 1] ?? 20} true · +1 Burn`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1. Hurl a fire bolt for ${[20, 30, 42, 56][i]} + ATK true fire dmg & +1 Burn Curse.`;
    },
  },
  pyromancer_flame_nova: {
    id: 'pyromancer_flame_nova',
    name: 'Flame Nova',
    path: 'Wizard',
    kindLabel: 'Spell',
    cooldownTurns: 2,
    classExclusive: 'pyromancer',
    shortTag: (s) => `${[30, 44, 60, 78][s - 1] ?? 30} true · +2 Burn`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Blast ${[30, 44, 60, 78][i]} + ATK true fire dmg (+${[14, 22, 32, 44][i]} Execute under half HP) & +2 Burn.`;
    },
  },
  pyromancer_molten_ward: {
    id: 'pyromancer_molten_ward',
    name: 'Molten Ward',
    path: 'Wizard',
    kindLabel: 'Guard',
    cooldownTurns: 2,
    classExclusive: 'pyromancer',
    shortTag: (s) => `+${[28, 42, 58, 76][s - 1] ?? 28} Shd · +${[6, 8, 10, 10][s - 1] ?? 6} ULT`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Raise +${[28, 42, 58, 76][i]} Shield (+8/Relic), deal ${[18, 28, 40, 54][i]} true dmg & +${[6, 8, 10, 10][i]} ULT.`;
    },
  },
  // Warden -> Ranger Path
  warden_briar_arrow: {
    id: 'warden_briar_arrow',
    name: 'Briar Arrow',
    path: 'Ranger',
    kindLabel: 'Command',
    cooldownTurns: 1,
    classExclusive: 'warden',
    shortTag: (s) => `${[18, 28, 40, 54][s - 1] ?? 18} dmg · +${[14, 22, 32, 44][s - 1] ?? 14} HP`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1. Deal ${[18, 28, 40, 54][i]} + ½ATK dmg, heal +${[14, 22, 32, 44][i]} HP & cue a Companion strike.`;
    },
  },
  warden_gale_barrage: {
    id: 'warden_gale_barrage',
    name: 'Gale Barrage',
    path: 'Ranger',
    kindLabel: 'Strike',
    cooldownTurns: 2,
    classExclusive: 'warden',
    shortTag: (s) => `2x ${[17, 25, 35, 47][s - 1] ?? 17} · -${[2, 3, 4, 5][s - 1] ?? 2} ARM`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Fire 2 piercing arrows for ${[17, 25, 35, 47][i]} + ½ATK each & shred -${[2, 3, 4, 5][i]} Armor.`;
    },
  },
  warden_hunt_command: {
    id: 'warden_hunt_command',
    name: 'Call of the Wild',
    path: 'Ranger',
    kindLabel: 'Command',
    cooldownTurns: 3,
    classExclusive: 'warden',
    shortTag: (s) => `Pet +${[18, 30, 44, 60][s - 1] ?? 18} · +${[26, 38, 52, 68][s - 1] ?? 26} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 3. Gain +${[26, 38, 52, 68][i]} Shield & +${[16, 24, 34, 46][i]} HP while commanding a Companion strike (+${[18, 30, 44, 60][i]} bonus dmg).`;
    },
  },
  // Necromancer -> Necromancer Path
  necromancer_grave_bolt: {
    id: 'necromancer_grave_bolt',
    name: 'Grave Bolt',
    path: 'Necromancer',
    kindLabel: 'Spell',
    cooldownTurns: 1,
    classExclusive: 'necromancer',
    shortTag: (s) => `${[17, 27, 39, 53][s - 1] ?? 17} true · +2 Curse`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1. Deal ${[17, 27, 39, 53][i]} + ½ATK true void dmg, +2 Curse & drain +${[10, 16, 24, 34][i]} HP.`;
    },
  },
  necromancer_bone_spear: {
    id: 'necromancer_bone_spear',
    name: 'Bone Spear',
    path: 'Necromancer',
    kindLabel: 'Spell',
    cooldownTurns: 2,
    classExclusive: 'necromancer',
    shortTag: (s) => `${[24, 36, 50, 66][s - 1] ?? 24} true · +${[20, 30, 42, 56][s - 1] ?? 20} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Impale for ${[24, 36, 50, 66][i]} + ½ATK true dmg (+6/Relic), raise +${[20, 30, 42, 56][i]} Shd & +1 Curse.`;
    },
  },
  necromancer_wither_burst: {
    id: 'necromancer_wither_burst',
    name: 'Wither Burst',
    path: 'Necromancer',
    kindLabel: 'Spell',
    cooldownTurns: 3,
    classExclusive: 'necromancer',
    shortTag: (s) => `Pop Curse · +${[14, 22, 32, 44][s - 1] ?? 14} HP`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 3. Inflict +2 Curse, detonate all stacks for ${[16, 24, 34, 46][i]} true dmg each & heal +${[14, 22, 32, 44][i]} HP.`;
    },
  },

  // === 12 CORE PATH TURN CARDS ===
  shield_bash: {
    id: 'shield_bash',
    name: 'Aegis Slam',
    path: 'Warrior',
    kindLabel: 'Guard',
    cooldownTurns: 1,
    shortTag: (s) => `${[18, 28, 40, 54][s - 1] ?? 18} dmg · +${[22, 34, 48, 64][s - 1] ?? 22} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1 (Stackable). Slam for ${[18, 28, 40, 54][i]} + ATK (+Armor) dmg and raise a +${[22, 34, 48, 64][i]} Shield.`;
    },
  },
  iron_fortress: {
    id: 'iron_fortress',
    name: 'Spiked Fortress',
    path: 'Warrior',
    kindLabel: 'Guard',
    cooldownTurns: 2,
    shortTag: (s) => `+${[32, 48, 66, 86][s - 1] ?? 32} Shd · ${[16, 24, 34, 46][s - 1] ?? 16} Thorn`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Gain +${[32, 48, 66, 86][i]} Shield and lash enemy with ${[16, 24, 34, 46][i]} true Thorns dmg.`;
    },
  },
  twin_slash: {
    id: 'twin_slash',
    name: 'Twin Slash',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 1,
    shortTag: (s) => `2x ${[15, 22, 30, 40][s - 1] ?? 15} dmg`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1 (Stackable). Strike twice for ${[15, 22, 30, 40][i]} + ½ATK dmg each.`;
    },
  },
  storm_flurry: {
    id: 'storm_flurry',
    name: 'Arc Lightning',
    path: 'Wizard',
    kindLabel: 'Spell',
    cooldownTurns: 2,
    shortTag: (s) => `${[26, 38, 52, 68][s - 1] ?? 26} true · -${[2, 3, 4, 5][s - 1] ?? 2} ARM`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Deal ${[26, 38, 52, 68][i]} + ½ATK true shock dmg & shred -${[2, 3, 4, 5][i]} Armor.`;
    },
  },
  fireball: {
    id: 'fireball',
    name: 'Fireball',
    path: 'Wizard',
    kindLabel: 'Spell',
    cooldownTurns: 2,
    shortTag: (s) => `${[30, 44, 60, 78][s - 1] ?? 30} dmg · +Exec`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Hurl a Fireball for ${[30, 44, 60, 78][i]} + ATK dmg (+${[16, 26, 36, 48][i]} bonus if enemy under half HP).`;
    },
  },
  guillotine_cut: {
    id: 'guillotine_cut',
    name: 'Guillotine Cut',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 3,
    shortTag: (s) => `CRIT ${[32, 46, 62, 82][s - 1] ?? 32} · Pierce 12`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 3. Guaranteed CRIT for ${[32, 46, 62, 82][i]} + ATK dmg (ignores 12 Armor) & procs Crit Relics.`;
    },
  },
  wild_shot: {
    id: 'wild_shot',
    name: 'Pack Shot',
    path: 'Ranger',
    kindLabel: 'Command',
    cooldownTurns: 1,
    shortTag: (s) => `${[18, 28, 40, 54][s - 1] ?? 18} dmg · +${[12, 20, 30, 42][s - 1] ?? 12} HP`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1 (Stackable). Deal ${[18, 28, 40, 54][i]} + ½ATK dmg, heal +${[12, 20, 30, 42][i]} HP & command a Companion strike!`;
    },
  },
  alpha_roar: {
    id: 'alpha_roar',
    name: 'Alpha Roar',
    path: 'Ranger',
    kindLabel: 'Command',
    cooldownTurns: 3,
    shortTag: (s) => `Pet +${[20, 34, 50, 68][s - 1] ?? 20} · +${[22, 34, 48, 64][s - 1] ?? 22} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 3. Command Companion (or Spirit Wolf) with +${[20, 34, 50, 68][i]} flat bonus power & gain +${[22, 34, 48, 64][i]} Shield.`;
    },
  },
  aether_surge: {
    id: 'aether_surge',
    name: 'Aether Surge',
    path: 'Wizard',
    kindLabel: 'Spell',
    cooldownTurns: 2,
    shortTag: (s) => `${[22, 32, 44, 58][s - 1] ?? 22} dmg · +10 ULT`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Deal ${[22, 32, 44, 58][i]} + ½ATK piercing dmg (+8/Relic) & surge +10 Ultimate Mana!`;
    },
  },
  prism_ward: {
    id: 'prism_ward',
    name: 'Runic Barrier',
    path: 'Wizard',
    kindLabel: 'Guard',
    cooldownTurns: 2,
    shortTag: (s) => `+${[28, 42, 58, 76][s - 1] ?? 28} Shd · +Relic`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Gain +${[28, 42, 58, 76][i]} Shield (+10/Relic) and blast for ${[18, 28, 38, 50][i]} + ½ATK piercing dmg.`;
    },
  },
  soul_bolt: {
    id: 'soul_bolt',
    name: 'Soul Bolt',
    path: 'Necromancer',
    kindLabel: 'Spell',
    cooldownTurns: 1,
    shortTag: (s) => `${[16, 26, 38, 52][s - 1] ?? 16} true · +2 Curse`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1 (Stackable). Deal ${[16, 26, 38, 52][i]} + ½ATK true dmg, apply +2 Blight Curse & drain +${[10, 16, 24, 34][i]} HP.`;
    },
  },
  curse_detonate: {
    id: 'curse_detonate',
    name: 'Curse Detonate',
    path: 'Necromancer',
    kindLabel: 'Spell',
    cooldownTurns: 3,
    shortTag: (s) => `Pop Curse · ${[16, 24, 34, 46][s - 1] ?? 16}/stk`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 3. Apply +2 Curse, then detonate ALL Curse stacks for ${[16, 24, 34, 46][i]} true dmg each!`;
    },
  },

  // === HIGH-TIER SIGNATURE PATH SKILLS (Unlocked at Path Rank 2+) ===
  juggernaut_titan_aegis: {
    id: 'juggernaut_titan_aegis',
    name: 'Titan Aegis',
    path: 'Warrior',
    kindLabel: 'Guard',
    cooldownTurns: 3,
    highTier: true,
    shortTag: (s) => `+${[54, 74, 98, 126][s - 1] ?? 54} Shd · +HP · Thorn`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `Tier II · CD 3. Gain +${[54, 74, 98, 126][i]} (+2×Armor) Shield, heal +${[20, 30, 42, 56][i]} HP & lash ${[30, 44, 60, 78][i]} + 2×Armor true Thorns.`;
    },
  },
  flurry_tempest_barrage: {
    id: 'flurry_tempest_barrage',
    name: 'Tempest Barrage',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 2,
    highTier: true,
    shortTag: (s) => `3x ${[18, 26, 36, 48][s - 1] ?? 18} · -${[3, 4, 5, 6][s - 1] ?? 3} ARM`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `Tier II · CD 2. Unleash 3 piercing strikes for ${[18, 26, 36, 48][i]} + ½ATK each & shred -${[3, 4, 5, 6][i]} Armor.`;
    },
  },
  executioner_death_mark: {
    id: 'executioner_death_mark',
    name: 'Death Sentence',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 3,
    highTier: true,
    shortTag: (s) => `CRIT ${[46, 64, 86, 112][s - 1] ?? 46} · +Exec`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `Tier II · CD 3. Guaranteed CRIT for ${[46, 64, 86, 112][i]} + ATK (+${[28, 40, 56, 74][i]} Execute under half HP), ignores 14 Armor.`;
    },
  },
  beastmaster_primal_stampede: {
    id: 'beastmaster_primal_stampede',
    name: 'Primal Stampede',
    path: 'Ranger',
    kindLabel: 'Command',
    cooldownTurns: 3,
    highTier: true,
    shortTag: (s) => `2× Pet · +${[34, 48, 66, 86][s - 1] ?? 34} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `Tier II · CD 3. Gain +${[34, 48, 66, 86][i]} Shield & +${[20, 30, 42, 56][i]} HP, and command your Companion to strike TWICE!`;
    },
  },
  artificer_omega_prism: {
    id: 'artificer_omega_prism',
    name: 'Omega Prism',
    path: 'Wizard',
    kindLabel: 'Spell',
    cooldownTurns: 2,
    highTier: true,
    shortTag: (s) => `${[30, 44, 60, 78][s - 1] ?? 30} true · +${[36, 52, 70, 92][s - 1] ?? 36} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `Tier II · CD 2. Raise +${[36, 52, 70, 92][i]} Shield (+14/Relic), blast ${[30, 44, 60, 78][i]} true dmg (+14/Relic) & +10 ULT.`;
    },
  },
  occultist_abyssal_ritual: {
    id: 'occultist_abyssal_ritual',
    name: 'Abyssal Ritual',
    path: 'Necromancer',
    kindLabel: 'Spell',
    cooldownTurns: 3,
    highTier: true,
    shortTag: (s) => `+3 Curse · ${[22, 32, 44, 58][s - 1] ?? 22}/stk`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `Tier II · CD 3. Inflict +3 Curse, detonate ALL stacks for ${[22, 32, 44, 58][i]} true dmg each & heal +${[20, 30, 42, 56][i]} HP.`;
    },
  },

  // === 6 EXPANDED WARRIOR ACTIVE SKILLS (completing Warrior's 12 Active Skill roster) ===
  warrior_iron_sweep: {
    id: 'warrior_iron_sweep',
    name: 'Iron Sweep',
    path: 'Warrior',
    kindLabel: 'Strike',
    cooldownTurns: 1,
    shortTag: (s) => `${[20, 30, 42, 56][s - 1] ?? 20} dmg · +${[16, 24, 34, 46][s - 1] ?? 16} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1. Sweep for ${[20, 30, 42, 56][i]} + ATK dmg and raise +${[16, 24, 34, 46][i]} Shield.`;
    },
  },
  warrior_crushing_blow: {
    id: 'warrior_crushing_blow',
    name: 'Crushing Blow',
    path: 'Warrior',
    kindLabel: 'Strike',
    cooldownTurns: 2,
    shortTag: (s) => `${[30, 44, 60, 78][s - 1] ?? 30} Pierce · -${[3, 4, 5, 6][s - 1] ?? 3} ARM`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Heavy overhead smash for ${[30, 44, 60, 78][i]} + ATK dmg (ignores 10 Armor) & shred -${[3, 4, 5, 6][i]} Armor.`;
    },
  },
  warrior_war_cry: {
    id: 'warrior_war_cry',
    name: 'War Cry',
    path: 'Warrior',
    kindLabel: 'Guard',
    cooldownTurns: 2,
    shortTag: (s) => `+${[32, 48, 66, 86][s - 1] ?? 32} Shd · +${[5, 8, 12, 16][s - 1] ?? 5} ATK`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Rally for +${[32, 48, 66, 86][i]} Shield and gain +${[5, 8, 12, 16][i]} ATK for the rest of the duel.`;
    },
  },
  warrior_stone_skin: {
    id: 'warrior_stone_skin',
    name: 'Stone Skin',
    path: 'Warrior',
    kindLabel: 'Guard',
    cooldownTurns: 2,
    shortTag: (s) => `+${[42, 62, 86, 114][s - 1] ?? 42} Shd · +${[2, 3, 4, 5][s - 1] ?? 2} ARM`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Harden for +${[42, 62, 86, 114][i]} Shield, +${[2, 3, 4, 5][i]} Armor all duel & restore +${[14, 22, 32, 44][i]} HP.`;
    },
  },
  warrior_steel_tempest: {
    id: 'warrior_steel_tempest',
    name: 'Steel Tempest',
    path: 'Warrior',
    kindLabel: 'Strike',
    cooldownTurns: 1,
    shortTag: (s) => `2x ${[14, 21, 30, 41][s - 1] ?? 14} · +${[12, 18, 26, 36][s - 1] ?? 12} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1. Whirlwind twice for ${[14, 21, 30, 41][i]} + ½ATK dmg each & raise +${[12, 18, 26, 36][i]} Shield.`;
    },
  },
  warrior_colossus_slam: {
    id: 'warrior_colossus_slam',
    name: 'Colossus Slam',
    path: 'Warrior',
    kindLabel: 'Strike',
    cooldownTurns: 3,
    shortTag: (s) => `${[44, 62, 84, 110][s - 1] ?? 44}+2×ARM · +Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 3. Titan slam for ${[44, 62, 84, 110][i]} + 2×Armor dmg, raise +${[32, 46, 64, 84][i]} Shield & shred -${[3, 4, 5, 6][i]} Armor.`;
    },
  },

  // === 5 EXPANDED ASSASSIN / THIEF ACTIVE SKILLS (completing Assassin's 12 Active Skill roster) ===
  thief_backstab: {
    id: 'thief_backstab',
    name: 'Backstab',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 1,
    shortTag: (s) => `${[18, 28, 40, 54][s - 1] ?? 18} Pierce · +Exec`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 1. Strike from behind for ${[18, 28, 40, 54][i]} + ATK dmg (ignores 8 Armor) + ${[14, 22, 32, 44][i]} Execute if foe under half HP.`;
    },
  },
  thief_smoke_bomb: {
    id: 'thief_smoke_bomb',
    name: 'Smoke Bomb',
    path: 'Thief',
    kindLabel: 'Guard',
    cooldownTurns: 2,
    shortTag: (s) => `+${[28, 42, 58, 76][s - 1] ?? 28} Shd · +${[1, 2, 2, 3][s - 1] ?? 1} CRIT`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Vanish in smoke for +${[28, 42, 58, 76][i]} Shield, +${[1, 2, 2, 3][i]} Crit Tempo all duel & lash ${[16, 24, 34, 46][i]} true shadow dmg.`;
    },
  },
  thief_viper_flurry: {
    id: 'thief_viper_flurry',
    name: 'Viper Flurry',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 2,
    shortTag: (s) => `2x ${[16, 24, 34, 46][s - 1] ?? 16} true · +2 Curse`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Slash twice for ${[16, 24, 34, 46][i]} + ½ATK true venom dmg each and inflict +2 Blight Curse stacks.`;
    },
  },
  thief_eviscerate: {
    id: 'thief_eviscerate',
    name: 'Eviscerate',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 2,
    shortTag: (s) => `${[24, 36, 50, 68][s - 1] ?? 24} Pierce · +${[16, 26, 38, 52][s - 1] ?? 16} HP`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 2. Rend for ${[24, 36, 50, 68][i]} + ATK dmg (ignores 12 Armor), shred -${[2, 3, 4, 5][i]} Armor & restore +${[16, 26, 38, 52][i]} HP.`;
    },
  },
  thief_shadow_dance: {
    id: 'thief_shadow_dance',
    name: 'Shadow Dance',
    path: 'Thief',
    kindLabel: 'Strike',
    cooldownTurns: 3,
    shortTag: (s) => `3x ${[20, 30, 42, 56][s - 1] ?? 20} · +${[22, 34, 48, 64][s - 1] ?? 22} Shd`,
    descriptionByStacks: (s) => {
      const i = Math.max(0, Math.min(3, s - 1));
      return `CD 3. Unleash 3 shadow strikes for ${[20, 30, 42, 56][i]} + ½ATK each (ignores 10 Armor) and raise +${[22, 34, 48, 64][i]} Shield.`;
    },
  },
};

export const ALL_TURN_CARD_IDS: TurnCardId[] = (
  Object.keys(TURN_CARD_CATALOG) as TurnCardId[]
).filter((id) => !TURN_CARD_CATALOG[id].isFree);

export const PATH_HIGH_TIER_CARD: Record<BuildPathId, TurnCardId> = {
  Warrior: 'juggernaut_titan_aegis',
  Thief: 'executioner_death_mark',
  Ranger: 'beastmaster_primal_stampede',
  Wizard: 'artificer_omega_prism',
  Necromancer: 'occultist_abyssal_ritual',
};

export const PATH_GRANDMASTER_BONUS: Record<BuildPathId, { bonus: GearBonus; label: string }> = {
  Warrior: { bonus: { maxHp: 45, def: 4 }, label: '+45 HP · +4 ARM' },
  Thief: { bonus: { atk: 8, crit: 2 }, label: '+8 ATK · +2 CRIT' },
  Ranger: { bonus: { maxHp: 35, atk: 6 }, label: '+35 HP · +6 ATK' },
  Wizard: { bonus: { maxHp: 30, atk: 6, ultRegen: 4 }, label: '+30 HP · +6 ATK · +4 ULT/t' },
  Necromancer: { bonus: { atk: 7, lifesteal: 4 }, label: '+7 ATK · +4 Drain' },
};

export function getPathTurnCards(path: BuildPathId, includeHighTier = false): TurnCardId[] {
  return ALL_TURN_CARD_IDS.filter((id) => {
    const def = TURN_CARD_CATALOG[id];
    if (def.path !== path) return false;
    if (def.highTier && !includeHighTier) return false;
    return true;
  });
}

export function getClassBasicTurnCards(classId: HeroClassId): TurnCardId[] {
  const cls = HERO_CLASSES[classId];
  return Array.from(new Set<TurnCardId>([...cls.starterSkillOptions]));
}

/**
 * STRICT Owned-Path Card Gating:
 * Players can ONLY draft Skill Cards belonging to Paths they currently own (`unlockedPaths`).
 * Adding more Paths unlocks cross-path combos, at the cost of widening (diluting) the draft pool!
 */
export function getAllowedSkillCards(
  unlockedPaths: BuildPathId[],
  pathRanks: Partial<Record<BuildPathId, number>> = {}
): TurnCardId[] {
  const allowed = new Set<TurnCardId>();
  for (const path of unlockedPaths) {
    const rank = pathRanks[path] ?? 1;
    // Warrior & Thief expose all 12 Active skills immediately; other paths unlock high-tier at rank 2+
    const includeHigh = path === 'Warrior' || path === 'Thief' || rank >= 2;
    for (const id of getPathTurnCards(path, includeHigh)) {
      allowed.add(id);
    }
  }
  return Array.from(allowed);
}

export function getPathPrepSkills(path: BuildPathId): PrepSkillId[] {
  return ALL_PREP_SKILL_IDS.filter((id) => PREP_SKILL_CATALOG[id].path === path);
}

export function getPathUltimates(path: BuildPathId): UltimateChoiceId[] {
  return ALL_ULTIMATE_CHOICE_IDS.filter((id) => ULTIMATE_CHOICE_CATALOG[id].path === path);
}

export function getPathPassives(path: BuildPathId): SkillId[] {
  return ALL_SKILL_IDS.filter((id) => SKILL_CATALOG[id].tree === path);
}

export function getPathPrimarySkillIds(path: BuildPathId): [SkillId, SkillId] {
  const map: Record<BuildPathId, [SkillId, SkillId]> = {
    Warrior: ['warrior_passive', 'warrior_active'],
    Thief: ['thief_passive', 'thief_active'],
    Ranger: ['ranger_passive', 'ranger_active'],
    Wizard: ['wizard_passive', 'wizard_active'],
    Necromancer: ['necromancer_passive', 'necromancer_active'],
  };
  return map[path];
}

export function hasClassAffinity(classId: HeroClassId | 'monster', cardId: TurnCardId): boolean {
  if (classId === 'monster') return false;
  return HERO_CLASSES[classId].affinityCards.includes(cardId);
}

/**
 * Shortest step distance around the 3-slot cyclic Active sequence ring (0..2).
 */
export function getCyclicSlotDistance(slotA: number, slotB: number): number {
  const diff = Math.abs(slotA - slotB);
  return Math.min(diff, MAX_TURN_SLOTS - diff);
}

/**
 * Checks whether `cardId` can legally occupy `slotIndex` in the 3-slot Active bar:
 *  - CD 1: Can repeat back-to-back across all 3 Active slots.
 *  - CD 2 / CD 3: At most 1 copy in the 3-slot loop (needs cooldown turn(s) between casts).
 */
export function canPlaceCardAtSlot(
  slots: (TurnSlotEntry | null)[],
  slotIndex: number,
  cardId: TurnCardId
): { ok: boolean; reason?: string } {
  const def = TURN_CARD_CATALOG[cardId];
  if (!def) return { ok: false, reason: 'Unknown skill card.' };
  if (def.cooldownTurns <= 1) return { ok: true };

  for (let i = 0; i < MAX_TURN_SLOTS; i++) {
    if (i === slotIndex) continue;
    const other = slots[i];
    if (!other || other.cardId !== cardId) continue;
    if (getCyclicSlotDistance(slotIndex, i) < def.cooldownTurns) {
      return {
        ok: false,
        reason: `CD ${def.cooldownTurns} max 1 copy in 3-slot loop (already in Slot ${i + 1})`,
      };
    }
  }
  return { ok: true };
}

/**
 * Validates that ALL 3 Active slots are filled and every slot respects its Cooldown Spacing rule.
 */
export function validateTurnSequence(slots: (TurnSlotEntry | null)[]): {
  valid: boolean;
  emptyCount: number;
  reason?: string;
} {
  let emptyCount = 0;
  for (let i = 0; i < MAX_TURN_SLOTS; i++) {
    if (!slots[i]) emptyCount += 1;
  }
  if (emptyCount > 0) {
    return {
      valid: false,
      emptyCount,
      reason: `Fill all ${MAX_TURN_SLOTS} active skill slots (${emptyCount} empty) — use Free Wait if needed.`,
    };
  }
  for (let i = 0; i < MAX_TURN_SLOTS; i++) {
    const entry = slots[i]!;
    const check = canPlaceCardAtSlot(slots, i, entry.cardId);
    if (!check.ok) {
      return {
        valid: false,
        emptyCount: 0,
        reason: `Slot ${i + 1} (${TURN_CARD_CATALOG[entry.cardId].name}): ${check.reason}`,
      };
    }
  }
  return { valid: true, emptyCount: 0 };
}

export function createInitialOwnedTurnCards(
  _classId?: HeroClassId,
  _starterCardId?: TurnCardId
): Partial<Record<TurnCardId, number>> {
  // All players start with NO drafted skills — only free Basic Attack & Wait & Focus!
  return {};
}

export function createInitialTurnSlots(
  _classId?: HeroClassId,
  _starterCardId?: TurnCardId
): (TurnSlotEntry | null)[] {
  // Identical starting board for every player: Basic Attack, Basic Attack, Wait & Focus
  return [
    { cardId: 'basic_attack', stacks: 1 },
    { cardId: 'basic_attack', stacks: 1 },
    { cardId: 'wait_focus', stacks: 1 },
  ];
}

export function autofillEmptySlotsWithWait(
  slots: (TurnSlotEntry | null)[]
): (TurnSlotEntry | null)[] {
  return Array.from({ length: MAX_TURN_SLOTS }, (_, i) =>
    slots[i] ? { ...slots[i]! } : { cardId: 'wait_focus', stacks: 1 }
  );
}

/**
 * Drafts a Turn Card into the player's Owned Library (unlocking x1 or upgrading x1 → x4)
 * and syncs stack levels across all slotted copies. Only auto-equips into board slots
 * when autoEquip is true (used for AI bots); human players manually equip from their Skill Deck.
 */
export function draftTurnCardIntoLibrary(
  owned: Partial<Record<TurnCardId, number>>,
  slots: (TurnSlotEntry | null)[],
  cardId: TurnCardId,
  autoEquip = false
): {
  nextOwned: Partial<Record<TurnCardId, number>>;
  nextSlots: (TurnSlotEntry | null)[];
  slotIndex: number;
  action: 'stacked' | 'added' | 'unlocked_library';
  newStacks: number;
} {
  const nextOwned: Partial<Record<TurnCardId, number>> = { ...owned };
  const prevStacks = nextOwned[cardId] ?? 0;
  const newStacks = Math.min(MAX_TURN_CARD_STACKS, prevStacks + 1);
  nextOwned[cardId] = newStacks;

  const nextSlots: (TurnSlotEntry | null)[] = Array.from(
    { length: MAX_TURN_SLOTS },
    (_, i) => (slots[i] ? { ...slots[i]! } : null)
  );

  // Upgrade every copy already in the active slots
  let firstMatchingIdx = -1;
  for (let i = 0; i < MAX_TURN_SLOTS; i++) {
    if (nextSlots[i]?.cardId === cardId) {
      nextSlots[i]!.stacks = newStacks;
      if (firstMatchingIdx < 0) firstMatchingIdx = i;
    }
  }

  if (prevStacks > 0 && firstMatchingIdx >= 0) {
    return {
      nextOwned,
      nextSlots,
      slotIndex: firstMatchingIdx,
      action: 'stacked',
      newStacks,
    };
  }

  // Only auto-place newly drafted cards when explicitly requested (e.g. AI bots)
  if (autoEquip) {
    for (const mode of ['empty', 'wait', 'basic'] as const) {
      for (let i = 0; i < MAX_TURN_SLOTS; i++) {
        const cur = nextSlots[i];
        const eligible =
          mode === 'empty'
            ? cur === null
            : mode === 'wait'
              ? cur?.cardId === 'wait_focus'
              : cur?.cardId === 'basic_attack';
        if (!eligible) continue;
        if (canPlaceCardAtSlot(nextSlots, i, cardId).ok) {
          nextSlots[i] = { cardId, stacks: newStacks };
          return {
            nextOwned,
            nextSlots,
            slotIndex: i,
            action: 'added',
            newStacks,
          };
        }
      }
    }
  }

  return {
    nextOwned,
    nextSlots,
    slotIndex: firstMatchingIdx >= 0 ? firstMatchingIdx : 0,
    action: prevStacks > 0 ? 'stacked' : 'unlocked_library',
    newStacks,
  };
}

/**
 * 4 Distinct Battle Recruits / Familiars (max 1 active companion, up to Rank 3)
 * Cooldowns measured strictly in clear whole Turns!
 */
export const COMPANION_CATALOG: Record<CompanionId, CompanionDefinition> = {
  ember_fox: {
    id: 'ember_fox',
    name: 'Ember Fox',
    role: 'Flame Familiar',
    theme: 'Flame',
    cooldownTurns: 2,
    descriptionByRank: (r) =>
      `Every 2 Turns: Fires a scorching bolt for ${20 + (r - 1) * 14} flat fire dmg & inflicts 1 Blight Curse.`,
  },
  frost_owl: {
    id: 'frost_owl',
    name: 'Frost Owl',
    role: 'Frost Familiar',
    theme: 'Frost',
    cooldownTurns: 2,
    descriptionByRank: (r) =>
      `Every 2 Turns: Strikes for ${16 + (r - 1) * 12} dmg & grants Hero +${20 + (r - 1) * 14} Shield.`,
  },
  iron_hound: {
    id: 'iron_hound',
    name: 'Iron Hound',
    role: 'Steel Recruit',
    theme: 'Steel',
    cooldownTurns: 2,
    descriptionByRank: (r) =>
      `Every 2 Turns: Lunges for ${24 + (r - 1) * 15} piercing dmg (ignores 10 Armor).`,
  },
  sun_sprite: {
    id: 'sun_sprite',
    name: 'Sun Sprite',
    role: 'Radiant Familiar',
    theme: 'Light',
    cooldownTurns: 2,
    descriptionByRank: (r) =>
      `Every 2 Turns: Restores +${22 + (r - 1) * 14} Hero HP & charges +10 ULT.`,
  },
};

export const ALL_COMPANION_IDS = Object.keys(COMPANION_CATALOG) as CompanionId[];

/**
 * 10 Focused Skills across the 5 Core Paths (1 Passive + 1 Active per Path).
 */
export const SKILL_CATALOG: Record<SkillId, SkillDefinition> = {
  warrior_passive: {
    id: 'warrior_passive',
    name: 'Iron Bastion',
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 45, def: 4 },
    statSummary: '+45 HP · +4 ARM',
    descriptionByRank: (r) =>
      `Warrior Passive: Start with +${40 + (r - 1) * 30} Shield. Every 2 hits taken, reflect ${18 + (r - 1) * 10} flat Thorns & gain +2 ATK/+1 Armor (max 8).`,
    preferredClasses: ['vanguard'],
  },
  warrior_active: {
    id: 'warrior_active',
    name: 'Aegis Bulwark',
    tree: 'Warrior',
    kind: 'active',
    cooldownCount: 3,
    cooldownUnit: 'turns',
    maxRank: 3,
    statBonus: { maxHp: 30, def: 3 },
    statSummary: '+30 HP · +3 ARM',
    descriptionByRank: (r) =>
      `Every 3 Turns: Gain +${35 + (r - 1) * 20} Shield, slam for ${25 + (r - 1) * 15} + Armor dmg & empower next Thorns (+14).`,
    preferredClasses: ['vanguard'],
  },
  thief_passive: {
    id: 'thief_passive',
    name: 'Shadow Tempo',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 5, crit: 2 },
    statSummary: '+5 ATK · +2 CRIT',
    descriptionByRank: (r) =>
      `Thief Passive: Critical Hits deal +${20 + (r - 1) * 12} bonus dmg & ignore 10 Armor. Every 2nd Attack deals +${14 + (r - 1) * 9} true Shock & shreds -2 Armor.`,
    preferredClasses: ['shadowblade'],
  },
  thief_active: {
    id: 'thief_active',
    name: 'Guillotine Volley',
    tree: 'Thief',
    kind: 'active',
    cooldownCount: 3,
    cooldownUnit: 'attacks',
    maxRank: 3,
    statBonus: { atk: 7, crit: 1 },
    statSummary: '+7 ATK · +1 CRIT',
    descriptionByRank: (r) =>
      `Every 3 Attacks: Guaranteed Crit for ${30 + (r - 1) * 18} + ATK dmg (ignores 10 Armor; +28 flat Execute under half HP) & shreds -2 Armor.`,
    preferredClasses: ['shadowblade'],
  },
  ranger_passive: {
    id: 'ranger_passive',
    name: 'Pack Hunt',
    tree: 'Ranger',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 30, atk: 4 },
    statSummary: '+30 HP · +4 ATK',
    descriptionByRank: (r) =>
      `Ranger Passive: Companion acts EVERY Turn with +${15 + (r - 1) * 14} flat power. Summons a Spirit Wolf if solo.`,
    preferredClasses: ['warden'],
  },
  ranger_active: {
    id: 'ranger_active',
    name: 'Primal Command',
    tree: 'Ranger',
    kind: 'active',
    cooldownCount: 3,
    cooldownUnit: 'turns',
    maxRank: 3,
    statBonus: { maxHp: 25, atk: 4 },
    statSummary: '+25 HP · +4 ATK',
    descriptionByRank: (r) =>
      `Every 3 Turns: Commands your Companion to immediately act TWICE with +${12 + (r - 1) * 10} flat bonus power each!`,
    preferredClasses: ['warden'],
  },
  wizard_passive: {
    id: 'wizard_passive',
    name: 'Arcane Resonance',
    tree: 'Wizard',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 20, atk: 4, ultRegen: 3 },
    statSummary: '+20 HP · +4 ATK · +3 ULT/t',
    descriptionByRank: (r) =>
      `Wizard Passive: Each Equipped Relic grants +${5 + (r - 1) * 4} ATK, +${20 + (r - 1) * 15} HP & +${22 + (r - 1) * 14} start Shield.`,
    preferredClasses: ['pyromancer'],
  },
  wizard_active: {
    id: 'wizard_active',
    name: 'Arcane Overcharge',
    tree: 'Wizard',
    kind: 'active',
    cooldownCount: 3,
    cooldownUnit: 'turns',
    maxRank: 3,
    statBonus: { atk: 6, def: 2 },
    statSummary: '+6 ATK · +2 ARM',
    descriptionByRank: (r) =>
      `Every 3 Turns: Fires an Arcane Relic Beam for ${30 + (r - 1) * 15} + 15 per Equipped Relic true dmg & +10 ULT.`,
    preferredClasses: ['pyromancer'],
  },
  necromancer_passive: {
    id: 'necromancer_passive',
    name: 'Soul Blight',
    tree: 'Necromancer',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 5, lifesteal: 4 },
    statSummary: '+5 ATK · +4 Drain',
    descriptionByRank: (r) =>
      `Necromancer Passive: Every Attack inflicts 1 Blight Curse (max 5). End of Turn: each stack deals ${10 + (r - 1) * 6} true dmg & cuts enemy heals by 10 HP.`,
    preferredClasses: ['necromancer'],
  },
  necromancer_active: {
    id: 'necromancer_active',
    name: 'Void Harvest',
    tree: 'Necromancer',
    kind: 'active',
    cooldownCount: 3,
    cooldownUnit: 'turns',
    maxRank: 3,
    statBonus: { atk: 6, lifesteal: 3 },
    statSummary: '+6 ATK · +3 Drain',
    descriptionByRank: (r) =>
      `Every 3 Turns: Deals ${25 + (r - 1) * 15} + 12 per Curse stack true dmg (ignores Armor) & restores +${20 + (r - 1) * 10} HP.`,
    preferredClasses: ['necromancer'],
  },

  // === 10 EXPANDED WARRIOR PASSIVES (completing Warrior's 12 Passive Skill roster) ===
  warrior_thornmail: {
    id: 'warrior_thornmail',
    name: 'Thornmail Plate',
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 20, def: 2 },
    statSummary: '+20 HP · +2 ARM',
    descriptionByRank: (r) =>
      `Warrior Passive: Every 2 hits taken, reflect ${[24, 40, 60][r - 1] ?? 24} flat Thorns damage back to the attacker.`,
    preferredClasses: ['vanguard'],
  },
  warrior_juggernaut_heart: {
    id: 'warrior_juggernaut_heart',
    name: 'Juggernaut Heart',
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 45, def: 1 },
    statSummary: '+45 HP · +1 ARM',
    descriptionByRank: (r) =>
      `Warrior Passive: Regenerate +${[12, 20, 30][r - 1] ?? 12} HP every 2nd turn of combat.`,
    preferredClasses: ['vanguard'],
  },
  warrior_steel_resolve: {
    id: 'warrior_steel_resolve',
    name: 'Steel Resolve',
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 25, def: 3 },
    statSummary: '+25 HP · +3 ARM',
    descriptionByRank: (r) =>
      `Warrior Passive: Reduce incoming attack & skill hit damage by ${[5, 9, 14][r - 1] ?? 5} flat damage.`,
    preferredClasses: ['vanguard'],
  },
  warrior_warlord_might: {
    id: 'warrior_warlord_might',
    name: "Warlord's Might",
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 5, def: 2 },
    statSummary: '+5 ATK · +2 ARM',
    descriptionByRank: (r) =>
      `Warrior Passive: Every 2nd Attack deals +${[12, 20, 30][r - 1] ?? 12} (+ your Armor) bonus damage.`,
    preferredClasses: ['vanguard'],
  },
  warrior_shield_mastery: {
    id: 'warrior_shield_mastery',
    name: 'Shield Mastery',
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 20, def: 2 },
    statSummary: '+20 HP · +2 ARM',
    descriptionByRank: (r) =>
      `Warrior Passive: Whenever you gain Shield in combat, add +${[10, 18, 28][r - 1] ?? 10} extra Shield.`,
    preferredClasses: ['vanguard'],
  },
  warrior_vengeance_vow: {
    id: 'warrior_vengeance_vow',
    name: 'Vengeance Vow',
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 20, atk: 3 },
    statSummary: '+20 HP · +3 ATK',
    descriptionByRank: (r) =>
      `Warrior Passive: When hit, gain +${[2, 3, 4][r - 1] ?? 2} ATK & +1 Armor for the rest of the duel (up to 6 stacks).`,
    preferredClasses: ['vanguard'],
  },
  warrior_second_wind: {
    id: 'warrior_second_wind',
    name: 'Second Wind',
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 35 },
    statSummary: '+35 HP',
    descriptionByRank: (r) =>
      `Warrior Passive: Once per duel when HP drops under half, heal +${[55, 90, 130][r - 1] ?? 55} HP & raise +${[45, 75, 110][r - 1] ?? 45} Shield.`,
    preferredClasses: ['vanguard'],
  },
  warrior_shield_bash_reflex: {
    id: 'warrior_shield_bash_reflex',
    name: 'Counter Slam',
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 25, def: 2 },
    statSummary: '+25 HP · +2 ARM',
    descriptionByRank: (r) =>
      `Warrior Passive: Every 2 hits taken, counter-bash the attacker for ${[18, 30, 44][r - 1] ?? 18} + Armor damage.`,
    preferredClasses: ['vanguard'],
  },
  warrior_battle_fervor: {
    id: 'warrior_battle_fervor',
    name: 'Battle Fervor',
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 4, ultRegen: 3 },
    statSummary: '+4 ATK · +3 ULT/t',
    descriptionByRank: (r) =>
      `Warrior Passive: Begin every battle with +${[15, 28, 42][r - 1] ?? 15} starting Ultimate Mana.`,
    preferredClasses: ['vanguard'],
  },
  warrior_titan_grip: {
    id: 'warrior_titan_grip',
    name: "Titan's Grip",
    tree: 'Warrior',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 4, crit: 1 },
    statSummary: '+4 ATK · +1 CRIT',
    descriptionByRank: (r) =>
      `Warrior Passive: Whenever you land a Critical Hit, raise a +${[22, 36, 52][r - 1] ?? 22} Shield.`,
    preferredClasses: ['vanguard'],
  },

  // === 10 EXPANDED ASSASSIN / THIEF PASSIVES (completing Assassin's 12 Passive Skill roster) ===
  thief_lethal_tempo: {
    id: 'thief_lethal_tempo',
    name: 'Lethal Cadence',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 4, crit: 2 },
    statSummary: '+4 ATK · +2 CRIT',
    descriptionByRank: (r) =>
      `Assassin Passive: Every 3rd Attack deals +${[24, 40, 60][r - 1] ?? 24} bonus piercing damage (ignores 10 Armor).`,
    preferredClasses: ['shadowblade'],
  },
  thief_shadow_evasion: {
    id: 'thief_shadow_evasion',
    name: 'Smoke Step',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 20, crit: 1 },
    statSummary: '+20 HP · +1 CRIT',
    descriptionByRank: (r) =>
      `Assassin Passive: Every ${r >= 3 ? 2 : 3} hits taken, sidestep into smoke to cut that hit by ${[22, 36, 45][r - 1] ?? 22} flat dmg & gain +${[14, 22, 32][r - 1] ?? 14} Shield.`,
    preferredClasses: ['shadowblade'],
  },
  thief_venom_glands: {
    id: 'thief_venom_glands',
    name: 'Venom Coating',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 4, lifesteal: 2 },
    statSummary: '+4 ATK · +2 Drain',
    descriptionByRank: (r) =>
      `Assassin Passive: Every 2nd Attack inflicts +${r >= 2 ? 2 : 1} Blight Curse & deals +${[10, 18, 28][r - 1] ?? 10} true venom damage.`,
    preferredClasses: ['shadowblade'],
  },
  thief_heartseeker: {
    id: 'thief_heartseeker',
    name: 'Heartseeker',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 5, crit: 2 },
    statSummary: '+5 ATK · +2 CRIT',
    descriptionByRank: (r) =>
      `Assassin Passive: Every Critical Hit deals +${[18, 30, 46][r - 1] ?? 18} bonus dmg & shreds -${[2, 3, 4][r - 1] ?? 2} enemy Armor.`,
    preferredClasses: ['shadowblade'],
  },
  thief_crimson_thirst: {
    id: 'thief_crimson_thirst',
    name: 'Crimson Thirst',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 3, lifesteal: 4 },
    statSummary: '+3 ATK · +4 Drain',
    descriptionByRank: (r) =>
      `Assassin Passive: Whenever you land a Critical Hit, restore +${[18, 30, 45][r - 1] ?? 18} flat HP.`,
    preferredClasses: ['shadowblade'],
  },
  thief_merciless_finisher: {
    id: 'thief_merciless_finisher',
    name: 'Merciless Execution',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 6, crit: 1 },
    statSummary: '+6 ATK · +1 CRIT',
    descriptionByRank: (r) =>
      `Assassin Passive: Every attack against an enemy under half HP deals +${[16, 28, 42][r - 1] ?? 16} true Execute damage.`,
    preferredClasses: ['shadowblade'],
  },
  thief_blade_momentum: {
    id: 'thief_blade_momentum',
    name: 'Blade Momentum',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 4, crit: 1 },
    statSummary: '+4 ATK · +1 CRIT',
    descriptionByRank: (r) =>
      `Assassin Passive: Every 2nd Attack sharpens blades for +${[3, 5, 7][r - 1] ?? 3} ATK all duel (up to 6 stacks).`,
    preferredClasses: ['shadowblade'],
  },
  thief_shadow_ambush: {
    id: 'thief_shadow_ambush',
    name: 'First Blood',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 5, crit: 1 },
    statSummary: '+5 ATK · +1 CRIT',
    descriptionByRank: (r) =>
      `Assassin Passive: At Battle Start, ambush immediately for ${[28, 46, 68][r - 1] ?? 28} piercing dmg (ignores 10 Armor) & shred -${[2, 3, 4][r - 1] ?? 2} Armor.`,
    preferredClasses: ['shadowblade'],
  },
  thief_rip_armor: {
    id: 'thief_rip_armor',
    name: 'Serrated Blades',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 5, def: 1 },
    statSummary: '+5 ATK · +1 ARM',
    descriptionByRank: (r) =>
      `Assassin Passive: Every Attack shreds -${[1, 2, 3][r - 1] ?? 1} Armor; vs 0 Armor foes, deal +${[12, 20, 30][r - 1] ?? 12} bonus damage.`,
    preferredClasses: ['shadowblade'],
  },
  thief_phantom_guard: {
    id: 'thief_phantom_guard',
    name: 'Phantom Riposte',
    tree: 'Thief',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 25, atk: 3 },
    statSummary: '+25 HP · +3 ATK',
    descriptionByRank: (r) =>
      `Assassin Passive: Every 2 hits taken, counter-slash the attacker for ${[20, 34, 50][r - 1] ?? 20} + ½ATK piercing dmg (ignores 8 Armor).`,
    preferredClasses: ['shadowblade'],
  },
};

export const ALL_SKILL_IDS = Object.keys(SKILL_CATALOG) as SkillId[];

export const TREE_SYNERGIES: Record<BuildPathId, SynergyDefinition> = {
  Warrior: {
    id: 'syn_warrior',
    name: 'Unbreakable Fortress',
    kind: 'tree_synergy',
    trees: ['Warrior'],
    description: '2 Warrior Skills: +16 flat bonus Thorns dmg, Vengeance caps at 12 stacks, & Aegis Bulwark heals +25 HP.',
  },
  Thief: {
    id: 'syn_thief',
    name: 'Phantom Executioner',
    kind: 'tree_synergy',
    trees: ['Thief'],
    description: '2 Thief Skills: +2 Crit Tempo, Shock triggers EVERY attack from #4, & Crits slice for +22 true follow-up dmg.',
  },
  Ranger: {
    id: 'syn_ranger',
    name: 'Pack Sovereign',
    kind: 'tree_synergy',
    trees: ['Ranger'],
    description: '2 Ranger Skills: Companion gains +15 flat power, ignores 10 Armor, and heals Hero for +15 HP per action.',
  },
  Wizard: {
    id: 'syn_wizard',
    name: 'Archmage Armory',
    kind: 'tree_synergy',
    trees: ['Wizard'],
    description: '2 Wizard Skills: +10 extra flat ATK per Equipped Relic & Arcane Overcharge fires TWICE!',
  },
  Necromancer: {
    id: 'syn_necromancer',
    name: 'Abyssal Eclipse',
    kind: 'tree_synergy',
    trees: ['Necromancer'],
    description: '2 Necromancer Skills: Curse caps at 7 stacks, every Curse tick heals Hero +12 HP, & Void Harvest adds +25 true dmg.',
  },
};

export const CROSS_COMBOS: SynergyDefinition[] = [
  {
    id: 'combo_juggernaut_cleave',
    name: 'Iron Assassin',
    kind: 'cross_combo',
    trees: ['Warrior', 'Thief'],
    description: 'Warrior + Thief: Crits grant +22 Shield; Thorns reflects zap the attacker for +16 true shock dmg.',
  },
  {
    id: 'combo_guardian_pack',
    name: 'Guardian Pack',
    kind: 'cross_combo',
    trees: ['Warrior', 'Ranger'],
    description: 'Warrior + Ranger: Companion grants Hero +18 Shield per action & adds your Armor as bonus dmg.',
  },
  {
    id: 'combo_runeforged_bastion',
    name: 'Runeforged Bastion',
    kind: 'cross_combo',
    trees: ['Warrior', 'Wizard'],
    description: 'Warrior + Wizard: Each Equipped Relic adds +8 flat Thorns dmg and +16 Starting Shield.',
  },
  {
    id: 'combo_cursed_iron',
    name: 'Cursed Iron',
    kind: 'cross_combo',
    trees: ['Warrior', 'Necromancer'],
    description: 'Warrior + Necromancer: Thorns reflects apply 1 Blight Curse & heal Hero +12 flat HP.',
  },
  {
    id: 'combo_predators_mark',
    name: "Predator's Mark",
    kind: 'cross_combo',
    trees: ['Thief', 'Ranger'],
    description: 'Thief + Ranger: Hero Crits mark enemy (+24 bonus Companion dmg) & every 3rd attack cues a free Companion strike!',
  },
  {
    id: 'combo_gilded_execution',
    name: 'Spellblade Overdrive',
    kind: 'cross_combo',
    trees: ['Thief', 'Wizard'],
    description: 'Thief + Wizard: Each Equipped Relic grants +1 Crit Tempo & On-Hit shocks add +10 true dmg per Relic.',
  },
  {
    id: 'combo_reapers_verdict',
    name: "Reaper's Verdict",
    kind: 'cross_combo',
    trees: ['Thief', 'Necromancer'],
    description: 'Thief + Necromancer: Crits detonate enemy Curse stacks for +12 true void dmg each & heal +14 HP.',
  },
  {
    id: 'combo_relic_bound_familiar',
    name: 'Arcane Familiar',
    kind: 'cross_combo',
    trees: ['Ranger', 'Wizard'],
    description: 'Ranger + Wizard: Your Companion gains +12 flat bonus power for every Equipped Relic!',
  },
  {
    id: 'combo_plague_hound',
    name: 'Plague Hound',
    kind: 'cross_combo',
    trees: ['Ranger', 'Necromancer'],
    description: 'Ranger + Necromancer: Companion actions apply Blight Curse & siphon +16 HP to Hero.',
  },
  {
    id: 'combo_forbidden_reliquary',
    name: 'Forbidden Reliquary',
    kind: 'cross_combo',
    trees: ['Wizard', 'Necromancer'],
    description: 'Wizard + Necromancer: Arcane Overcharge adds +18 true void dmg (+8 per Curse stack) & heals +20 HP.',
  },
];

export function getTreeAffinityCounts(skills: PlayerSkill[]): Record<BuildPathId, number> {
  const counts: Record<BuildPathId, number> = {
    Warrior: 0,
    Thief: 0,
    Ranger: 0,
    Wizard: 0,
    Necromancer: 0,
  };
  for (const s of skills) {
    const def = SKILL_CATALOG[s.id];
    if (def) counts[def.tree] += 1;
  }
  return counts;
}

export function computeRelicMetrics(equippedRelics: RelicItem[]): {
  relicPowerScore: number;
  equippedRelicCount: number;
  relicUpgradeTotal: number;
} {
  const active = equippedRelics.slice(0, MAX_EQUIPPED_RELICS);
  let relicPowerScore = 0;
  let relicUpgradeTotal = 0;
  for (const item of active) {
    relicPowerScore += item.powerScore ?? 0;
    relicUpgradeTotal += item.upgradeLevel ?? 0;
  }
  return {
    relicPowerScore: Math.round(relicPowerScore),
    equippedRelicCount: active.length,
    relicUpgradeTotal,
  };
}

export function computeBuildProfile(
  skills: PlayerSkill[],
  pathCardCounts?: Partial<Record<BuildPathId, number>>,
  unlockedPaths?: BuildPathId[],
  turnSlots?: (TurnSlotEntry | null)[]
): PlayerBuildProfile {
  const pathPoints: Record<BuildPathId, number> = {
    Warrior: 0,
    Thief: 0,
    Ranger: 0,
    Wizard: 0,
    Necromancer: 0,
  };

  for (const p of ALL_SKILL_TREES) {
    const c = pathCardCounts?.[p] ?? 0;
    if (c > 0) pathPoints[p] += c * 2;
  }

  for (const p of unlockedPaths ?? []) {
    if (pathPoints[p] !== undefined) pathPoints[p] += 2;
  }

  for (const s of skills) {
    const def = SKILL_CATALOG[s.id];
    if (!def) continue;
    pathPoints[def.tree] += 2 + s.rank;
  }

  if (turnSlots) {
    const seenCardIds = new Set<TurnCardId>();
    for (const slot of turnSlots) {
      if (!slot) continue;
      const def = TURN_CARD_CATALOG[slot.cardId];
      if (!def || def.isFree || seenCardIds.has(slot.cardId)) continue;
      seenCardIds.add(slot.cardId);
      pathPoints[def.path] += 1 + slot.stacks;
    }
  }

  const ranked = ALL_SKILL_TREES.map((path) => ({ path, pts: pathPoints[path] }))
    .filter((entry) => entry.pts > 0)
    .sort((a, b) => b.pts - a.pts);

  const primaryPath = ranked[0]?.path ?? null;
  const secondaryPath = ranked[1]?.path ?? null;

  let label = 'Uncommitted';
  if (primaryPath && secondaryPath) {
    label = `${primaryPath} · ${secondaryPath} Splash`;
  } else if (primaryPath) {
    const cardsInPrimary = pathCardCounts?.[primaryPath] ?? 0;
    const countInPrimary = skills.filter((s) => SKILL_CATALOG[s.id]?.tree === primaryPath).length;
    label = cardsInPrimary >= 4 || countInPrimary >= 2 ? `Pure ${primaryPath}` : primaryPath;
  }

  return {
    primaryPath,
    secondaryPath,
    pathPoints,
    totalSkills: skills.length,
    label,
  };
}

/**
 * Evaluates Rock-Paper-Scissors matchup between two players' Build Profiles.
 * Hybridizing (splashing a counter path) mitigates your natural weakness!
 */
export function evaluatePathMatchup(
  myProfile: PlayerBuildProfile | undefined | null,
  enemyProfile: PlayerBuildProfile | undefined | null
): MatchupEvaluation {
  const myPrimary = myProfile?.primaryPath ?? null;
  const enemyPrimary = enemyProfile?.primaryPath ?? null;
  if (!myPrimary || !enemyPrimary || myPrimary === enemyPrimary) {
    return {
      status: 'even',
      bonusPct: 0,
      headline: myPrimary && enemyPrimary ? 'Mirror Matchup' : 'Even Matchup',
      detail: 'No path counter edge — pure stats, skills & combos decide this duel.',
    };
  }

  const myMeta = BUILD_PATH_META[myPrimary];
  const mySecondary = myProfile?.secondaryPath ?? null;
  const enemySecondary = enemyProfile?.secondaryPath ?? null;

  if (myMeta.counters.includes(enemyPrimary)) {
    const enemyPatched =
      enemySecondary !== null && BUILD_PATH_META[enemySecondary].counters.includes(myPrimary);
    if (enemyPatched) {
      return {
        status: 'advantage',
        bonusPct: 3,
        headline: `Edge vs ${enemyPrimary} (Patched)`,
        detail: `${myPrimary} counters ${enemyPrimary}, but their ${enemySecondary} splash trims your edge to +3 flat dmg.`,
      };
    }
    return {
      status: 'advantage',
      bonusPct: 6,
      headline: `Counters ${enemyPrimary}`,
      detail: `${myMeta.whyStrong} (+6 flat Tactical Counter dmg)`,
    };
  }

  if (myMeta.weakTo.includes(enemyPrimary)) {
    const iPatched =
      mySecondary !== null && BUILD_PATH_META[mySecondary].counters.includes(enemyPrimary);
    if (iPatched) {
      return {
        status: 'patched',
        bonusPct: -2,
        headline: `Weakness Covered (${mySecondary})`,
        detail: `${mySecondary} splash counters ${enemyPrimary}, cutting your penalty down to -2 flat dmg!`,
      };
    }
    return {
      status: 'disadvantage',
      bonusPct: -5,
      headline: `Weak vs ${enemyPrimary}`,
      detail: `${myMeta.whyWeak} Splash ${BUILD_PATH_META[enemyPrimary].weakTo.join(' or ')} to patch!`,
    };
  }

  return {
    status: 'even',
    bonusPct: 0,
    headline: 'Balanced Matchup',
    detail: `${myPrimary} vs ${enemyPrimary} is a neutral skill matchup.`,
  };
}

export interface SynergyProgressItem {
  synergy: SynergyDefinition;
  active: boolean;
  missingCount: number; // 0 = active, 1 = 1 skill away, 2 = 2 skills away
  formulaTrees: [BuildPathId, BuildPathId];
}

export function getAllSynergyStatuses(skills: PlayerSkill[]): SynergyProgressItem[] {
  const counts = getTreeAffinityCounts(skills);
  const items: SynergyProgressItem[] = [];

  for (const tree of ALL_SKILL_TREES) {
    const c = counts[tree];
    items.push({
      synergy: TREE_SYNERGIES[tree],
      active: c >= 2,
      missingCount: Math.max(0, 2 - c),
      formulaTrees: [tree, tree],
    });
  }

  for (const combo of CROSS_COMBOS) {
    const [t1, t2] = combo.trees;
    const have1 = counts[t1] >= 1 ? 1 : 0;
    const have2 = counts[t2] >= 1 ? 1 : 0;
    const missing = 2 - have1 - have2;
    items.push({
      synergy: combo,
      active: missing === 0,
      missingCount: missing,
      formulaTrees: [t1, t2],
    });
  }

  return items;
}

export function getActiveSynergiesAndCombos(skills: PlayerSkill[]): SynergyDefinition[] {
  return getAllSynergyStatuses(skills)
    .filter((item) => item.active)
    .map((item) => item.synergy);
}

export function previewUnlockForSkill(
  currentSkills: PlayerSkill[],
  candidateId: SkillId
): SynergyDefinition[] {
  const beforeIds = new Set(getActiveSynergiesAndCombos(currentSkills).map((x) => x.id));
  const simulated = currentSkills.some((s) => s.id === candidateId)
    ? currentSkills
    : [...currentSkills, { id: candidateId, rank: 1 }];
  return getActiveSynergiesAndCombos(simulated).filter((x) => !beforeIds.has(x.id));
}

/**
 * STRICT Owned-Path Skill Drafting:
 * Only offers Level-Up / Skill Book options belonging to Paths the player currently owns!
 */
export function generateLevelUpOptions(
  classId: HeroClassId,
  existingSkills: PlayerSkill[],
  rivalPaths: BuildPathId[] = [],
  unlockedPaths: BuildPathId[] = []
): SkillId[] {
  const rankMap = new Map<SkillId, number>();
  for (const s of existingSkills) {
    rankMap.set(s.id, s.rank);
  }

  const effectiveOwned =
    unlockedPaths.length > 0 ? unlockedPaths : [CLASS_STARTING_PATH[classId]];
  const unlockedSet = new Set<BuildPathId>(effectiveOwned);

  const allUnmaxed = ALL_SKILL_IDS.filter(
    (id) => (rankMap.get(id) ?? 0) < SKILL_CATALOG[id].maxRank
  );
  const ownedCandidates = allUnmaxed.filter((id) => unlockedSet.has(SKILL_CATALOG[id].tree));

  // Strictly stay inside owned paths; only fall back if every single skill in every owned path is already maxed
  const candidates = ownedCandidates.length > 0 ? ownedCandidates : allUnmaxed;
  if (candidates.length <= 3) return candidates;

  const prioritizedTrees = [...effectiveOwned].sort(() => Math.random() - 0.5);
  const picked: SkillId[] = [];

  for (const tree of prioritizedTrees) {
    if (picked.length >= 3) break;
    const inTree = candidates.filter((id) => SKILL_CATALOG[id].tree === tree && !picked.includes(id));
    if (inTree.length === 0) continue;
    const unowned = inTree.filter((id) => !rankMap.has(id));
    const pool = unowned.length > 0 ? unowned : inTree;
    picked.push(pool[Math.floor(Math.random() * pool.length)]);
  }

  const remaining = candidates.filter((id) => !picked.includes(id)).sort(() => Math.random() - 0.5);
  for (const id of remaining) {
    if (picked.length >= 3) break;
    picked.push(id);
  }

  // Slight tie-break favoring counters vs known rivals
  const counterTrees = new Set<BuildPathId>();
  for (const rPath of rivalPaths) {
    if (BUILD_PATH_META[rPath]) {
      for (const c of BUILD_PATH_META[rPath].weakTo) counterTrees.add(c);
    }
  }
  return picked.sort((a, b) => {
    const aCounter = counterTrees.has(SKILL_CATALOG[a].tree) ? 1 : 0;
    const bCounter = counterTrees.has(SKILL_CATALOG[b].tree) ? 1 : 0;
    return bCounter - aCounter;
  });
}

/**
 * Computes transparent odds for the Gold Gamble Altar.
 * More Gold wagered = dramatically higher odds of Epic/Legendary Relics & Battle Familiars!
 */
export function computeGambleOdds(wager: number, stage: number): GambleOddsBreakdown {
  const safeWager = Math.max(0, Math.round(wager));
  // Effective power ratio scales smoothly from 10g up to 180g+
  const tierScale = Math.min(1, safeWager / (135 + stage * 18));

  // Bust chance only exists for tiny wagers under 40g
  const bustPct = safeWager < 10 ? 100 : safeWager >= 40 ? 0 : Math.round(((40 - safeWager) / 30) * 18);

  const rawLeg = safeWager < 25 ? 2 : Math.min(48, Math.round(4 + Math.pow(tierScale, 1.35) * 42 + stage * 1.5));
  const rawEpic = safeWager < 15 ? 8 : Math.min(44, Math.round(12 + tierScale * 30 + stage * 1.5));
  const rawRare = Math.max(12, Math.round(38 - tierScale * 14));

  const remaining = Math.max(0, 100 - bustPct);
  const legPct = Math.min(remaining, rawLeg);
  const epicPct = Math.min(remaining - legPct, rawEpic);
  const rarePct = Math.min(remaining - legPct - epicPct, rawRare);
  const commonPct = Math.max(0, remaining - legPct - epicPct - rarePct);

  // Chance that a winning roll yields a Battle Familiar / Rank-Up instead of a Relic
  const familiarPct = Math.min(48, Math.round(22 + tierScale * 24));

  return {
    wager: safeWager,
    bustPct,
    commonPct,
    rarePct,
    epicPct,
    legendaryPct: legPct,
    familiarPct,
  };
}

/**
 * Generates curated Gold Shop stock strictly accessible when the player picks a Shop Card.
 */
export function generateShopInventory(stage: number): ActiveShopState {
  const minRarity: GearRarity = stage >= 4 ? 'epic' : stage >= 2 ? 'rare' : 'common';
  const relicA = generateRelicItem(stage, rollRarity(stage, minRarity));
  const otherTriggers = ALL_RELIC_TRIGGER_IDS.filter((id) => id !== relicA.triggerId);
  const triggerB = otherTriggers[Math.floor(Math.random() * otherTriggers.length)];
  const relicB = generateRelicItem(
    stage,
    rollRarity(stage, stage >= 3 ? 'epic' : 'rare'),
    undefined,
    triggerB
  );
  const atkGain = Math.round(5 + stage * 1.4);
  const hpGain = Math.round(22 + stage * 6);
  const matsGain = 4 + Math.min(4, stage);
  const compId = ALL_COMPANION_IDS[Math.floor(Math.random() * ALL_COMPANION_IDS.length)];
  const compDef = COMPANION_CATALOG[compId];

  const rarityPriceMult: Record<GearRarity, number> = {
    common: 26,
    rare: 42,
    epic: 64,
    legendary: 92,
  };

  const items: ShopItemOffer[] = [
    {
      id: uid('shop-relA'),
      kind: 'relic',
      title: relicA.name,
      description: `${relicA.triggerTag}: ${relicA.triggerText} (${formatBonusLine(relicA.bonus)})`,
      cost: Math.round((rarityPriceMult[relicA.rarity] + stage * 6) * 2),
      purchased: false,
      relic: relicA,
    },
    {
      id: uid('shop-relB'),
      kind: 'relic',
      title: relicB.name,
      description: `${relicB.triggerTag}: ${relicB.triggerText} (${formatBonusLine(relicB.bonus)})`,
      cost: Math.round((rarityPriceMult[relicB.rarity] + stage * 7) * 2),
      purchased: false,
      relic: relicB,
    },
    {
      id: uid('shop-comp'),
      kind: 'companion_pack',
      title: `${compDef.name} Contract`,
      description: `Recruit or Rank-Up ${compDef.name} (${compDef.role}) for your Companion slots.`,
      cost: Math.round((38 + stage * 7) * 2),
      purchased: false,
      companionId: compId,
    },
    {
      id: uid('shop-tonic'),
      kind: 'war_tonic',
      title: 'Elixir of Might',
      description: `Permanent +${atkGain} ATK · +${hpGain} HP · +1 CRIT`,
      cost: Math.round((28 + stage * 6) * 2),
      purchased: false,
      statBonus: { atk: atkGain, maxHp: hpGain, crit: 1 },
    },
    {
      id: uid('shop-mats'),
      kind: 'forge_pack',
      title: 'Runic Forge Crate',
      description: `Gain +${matsGain} Forge Materials to temper or craft Relics.`,
      cost: Math.round((24 + stage * 5) * 2),
      purchased: false,
      materialsGain: matsGain,
    },
    {
      id: uid('shop-salve'),
      kind: 'crown_salve',
      title: 'Crown Salve',
      description: 'Restores +14 Crown Royale HP immediately',
      cost: Math.round((34 + stage * 7) * 2),
      purchased: false,
      crownHpGain: 14,
    },
  ];

  return {
    stage,
    variant: 'bazaar',
    title: `Round ${stage} Marketplace Caravan · Pick 1 Item`,
    items,
  };
}

/**
 * Generates curated Arcane Academy stock (Go Shopping #2):
 * Spend Gold on Path Active Skills, Passive Tomes, Companion Contracts & Grandmaster Training.
 */
export function generateAcademyInventory(params: {
  stage: number;
  classId: HeroClassId;
  unlockedPaths: BuildPathId[];
  ownedTurnCards: Partial<Record<TurnCardId, number>>;
  ownedPassives: Partial<Record<SkillId, number>>;
}): ActiveShopState {
  const { stage, classId, unlockedPaths, ownedTurnCards, ownedPassives } = params;
  const activePaths = new Set<BuildPathId>(
    unlockedPaths.length > 0 ? unlockedPaths : [CLASS_STARTING_PATH[classId]]
  );

  // Pick 2 distinct Active Skill Cards from unlocked Paths (preferring stackable / unmaxed)
  const activePool = (Object.keys(TURN_CARD_CATALOG) as TurnCardId[]).filter(
    (id) =>
      id !== 'wait_focus' &&
      id !== 'basic_attack' &&
      activePaths.has(TURN_CARD_CATALOG[id].path) &&
      (ownedTurnCards[id] ?? 0) < MAX_TURN_CARD_STACKS
  );
  const shuffledActives = [...activePool].sort(() => Math.random() - 0.5);
  const fallbackActives = (Object.keys(TURN_CARD_CATALOG) as TurnCardId[]).filter(
    (id) => id !== 'wait_focus' && id !== 'basic_attack'
  );
  const actA = shuffledActives[0] ?? fallbackActives[0];
  const actB = shuffledActives[1] ?? fallbackActives.find((id) => id !== actA) ?? actA;

  // Pick 2 distinct Passive Skills from unlocked Paths (unmaxed)
  const passivePool = (Object.keys(SKILL_CATALOG) as SkillId[]).filter(
    (id) =>
      activePaths.has(SKILL_CATALOG[id].tree) &&
      (ownedPassives[id] ?? 0) < SKILL_CATALOG[id].maxRank
  );
  const shuffledPassives = [...passivePool].sort(() => Math.random() - 0.5);
  const fallbackPassives = Object.keys(SKILL_CATALOG) as SkillId[];
  const pasA = shuffledPassives[0] ?? fallbackPassives[0];
  const pasB = shuffledPassives[1] ?? fallbackPassives.find((id) => id !== pasA) ?? pasA;

  const compId = ALL_COMPANION_IDS[Math.floor(Math.random() * ALL_COMPANION_IDS.length)];
  const compDef = COMPANION_CATALOG[compId];
  const atkGain = Math.round(7 + stage * 1.8);
  const defGain = Math.round(3 + stage * 0.9);
  const hpGain = Math.round(32 + stage * 8);

  const actADef = TURN_CARD_CATALOG[actA];
  const actAStacks = Math.min(MAX_TURN_CARD_STACKS, (ownedTurnCards[actA] ?? 0) + 1);
  const actBDef = TURN_CARD_CATALOG[actB];
  const actBStacks = Math.min(MAX_TURN_CARD_STACKS, (ownedTurnCards[actB] ?? 0) + 1);

  const pasADef = SKILL_CATALOG[pasA];
  const pasARank = Math.min(pasADef.maxRank, (ownedPassives[pasA] ?? 0) + 1);
  const pasBDef = SKILL_CATALOG[pasB];
  const pasBRank = Math.min(pasBDef.maxRank, (ownedPassives[pasB] ?? 0) + 1);

  const items: ShopItemOffer[] = [
    {
      id: uid('acad-actA'),
      kind: 'active_card',
      title: `${actADef.name} (${actAStacks > 1 ? `→ ×${actAStacks}` : 'Active'})`,
      description: actADef.descriptionByStacks(actAStacks),
      cost: Math.round((30 + stage * 5 + (actADef.highTier ? 16 : 0)) * 1.6),
      purchased: false,
      turnCardId: actA,
      pathId: actADef.path,
    },
    {
      id: uid('acad-actB'),
      kind: 'active_card',
      title: `${actBDef.name} (${actBStacks > 1 ? `→ ×${actBStacks}` : 'Active'})`,
      description: actBDef.descriptionByStacks(actBStacks),
      cost: Math.round((30 + stage * 5 + (actBDef.highTier ? 16 : 0)) * 1.6),
      purchased: false,
      turnCardId: actB,
      pathId: actBDef.path,
    },
    {
      id: uid('acad-pasA'),
      kind: 'passive_skill',
      title: `${pasADef.name} (R${pasARank})`,
      description: `${pasADef.statSummary} · ${pasADef.descriptionByRank(pasARank)}`,
      cost: Math.round((28 + stage * 5) * 1.6),
      purchased: false,
      passiveSkillId: pasA,
      pathId: pasADef.tree,
    },
    {
      id: uid('acad-pasB'),
      kind: 'passive_skill',
      title: `${pasBDef.name} (R${pasBRank})`,
      description: `${pasBDef.statSummary} · ${pasBDef.descriptionByRank(pasBRank)}`,
      cost: Math.round((28 + stage * 5) * 1.6),
      purchased: false,
      passiveSkillId: pasB,
      pathId: pasBDef.tree,
    },
    {
      id: uid('acad-comp'),
      kind: 'companion_pack',
      title: `${compDef.name} Tutor`,
      description: `Recruit or Rank-Up ${compDef.name} (${compDef.role}) for Row 3.`,
      cost: Math.round((36 + stage * 6) * 1.75),
      purchased: false,
      companionId: compId,
    },
    {
      id: uid('acad-train'),
      kind: 'war_tonic',
      title: 'Grandmaster Drill',
      description: `Permanent +${atkGain} ATK · +${defGain} ARM · +${hpGain} HP · +2 CRIT`,
      cost: Math.round((32 + stage * 6) * 1.65),
      purchased: false,
      statBonus: { atk: atkGain, def: defGain, maxHp: hpGain, crit: 2 },
    },
  ];

  return {
    stage,
    variant: 'academy',
    title: `Round ${stage} Arcane Academy · Pick 1 Lesson`,
    items,
  };
}

export const BOT_ROSTER: Array<{
  name: string;
  preferredClass: HeroClassId;
  motto: string;
}> = [
  {
    name: 'Sir Kaelen',
    preferredClass: 'vanguard',
    motto: 'Strike my shield and break your own blade.',
  },
  {
    name: 'Vexra',
    preferredClass: 'shadowblade',
    motto: 'Two cuts before you finish blinking.',
  },
  {
    name: 'Ignis',
    preferredClass: 'pyromancer',
    motto: 'Every relic is just kindling for my crown.',
  },
  {
    name: 'Thorn',
    preferredClass: 'warden',
    motto: 'My hounds never lose a scent twice.',
  },
  {
    name: 'Malakor',
    preferredClass: 'necromancer',
    motto: 'Wait long enough and the blight claims all.',
  },
  {
    name: 'Bramwell',
    preferredClass: 'vanguard',
    motto: 'Iron patience outlasts every gambit.',
  },
  {
    name: 'Nyx',
    preferredClass: 'shadowblade',
    motto: 'One flaw in your guard is all I need.',
  },
  {
    name: 'Solara',
    preferredClass: 'pyromancer',
    motto: 'Gold forged into lightning wins crowns.',
  },
  {
    name: 'Rowan',
    preferredClass: 'warden',
    motto: 'Stand with the pack or fall beneath it.',
  },
  {
    name: 'Sable',
    preferredClass: 'necromancer',
    motto: 'Your armor cannot block a whisper of rot.',
  },
];

const PURE_PATH_TITLES: Record<BuildPathId, string> = {
  Warrior: 'The Iron Bastion',
  Thief: 'The Shadow Executioner',
  Ranger: 'The Pack Sovereign',
  Wizard: 'The Grand Archmage',
  Necromancer: 'The Blight Sovereign',
};

const HYBRID_PATH_TITLES: Record<string, string> = {
  'Thief+Warrior': 'The Iron Assassin',
  'Ranger+Warrior': 'The Shieldbound Warden',
  'Warrior+Wizard': 'The Runeforged Battlemage',
  'Necromancer+Warrior': 'The Dread Dreadnought',
  'Ranger+Thief': 'The Apex Stalker',
  'Thief+Wizard': 'The Arcane Spellblade',
  'Necromancer+Thief': 'The Soul Reaper',
  'Ranger+Wizard': 'The Astral Tamer',
  'Necromancer+Ranger': 'The Plague Shepherd',
  'Necromancer+Wizard': 'The Forbidden Alchemist',
};

const UNCOMMITTED_CLASS_TITLES: Record<HeroClassId, string> = {
  vanguard: 'Iron Oathbreaker',
  shadowblade: 'Gloomstreet Duelist',
  pyromancer: 'Cinder Prodigy',
  warden: 'Wildland Ranger',
  necromancer: 'Graveyard Scholar',
};

export function computeBuildTitle(
  classId: HeroClassId,
  profile?: PlayerBuildProfile
): string {
  if (!profile || !profile.primaryPath) {
    return UNCOMMITTED_CLASS_TITLES[classId] ?? 'Arena Challenger';
  }
  if (profile.secondaryPath) {
    const key = [profile.primaryPath, profile.secondaryPath].sort().join('+');
    if (HYBRID_PATH_TITLES[key]) return HYBRID_PATH_TITLES[key];
  }
  return PURE_PATH_TITLES[profile.primaryPath];
}

const PATH_TAUNTS: Record<BuildPathId, string[]> = {
  Warrior: [
    'Go ahead—hit my shield as fast as you can.',
    'My thorns are sharpened just for you.',
  ],
  Thief: [
    'One clean crit and your guard is dust.',
    'Slow steel loses before the first breath.',
  ],
  Ranger: [
    'Watch my familiar, not just my bow.',
    'Two against one is still a fair arena duel.',
  ],
  Wizard: [
    'Every relic on my belt is primed to fire.',
    'Steel bends; arcane fire conquers.',
  ],
  Necromancer: [
    'Armor will not save you from the blight.',
    'Every turn this drags on belongs to me.',
  ],
};

export function getRivalPreDuelTaunt(params: {
  rivalMotto?: string;
  rivalPath?: BuildPathId | null;
  rematchOutcome?: 'rival_won' | 'you_won' | null;
  rematchStage?: number;
  seed: number;
}): string {
  const { rivalMotto, rivalPath, rematchOutcome, rematchStage, seed } = params;
  if (rematchOutcome === 'rival_won') {
    return `Back for more after Stage ${rematchStage ?? 1}? My build only got deadlier.`;
  }
  if (rematchOutcome === 'you_won') {
    return `You stole Stage ${rematchStage ?? 1}—I retooled my relics for payback.`;
  }
  if (rivalPath && PATH_TAUNTS[rivalPath]?.length) {
    const lines = PATH_TAUNTS[rivalPath];
    if (seed % 2 === 0 || !rivalMotto) {
      return lines[Math.abs(seed) % lines.length];
    }
  }
  return rivalMotto || 'Let your build speak on the arena floor.';
}

export function expRequiredForLevel(level: number): number {
  return Math.round(30 + (level - 1) * 26 + Math.pow(level - 1, 1.25) * 8);
}

export function scoreGearBonus(bonus: GearBonus): number {
  return Math.round(
    (bonus.maxHp ?? 0) * 0.45 +
      (bonus.atk ?? 0) * 3.8 +
      (bonus.def ?? 0) * 4.0 +
      (bonus.spd ?? 0) * 42 +
      (bonus.crit ?? 0) * 1.9 +
      (bonus.lifesteal ?? 0) * 2.1 +
      (bonus.ultRegen ?? 0) * 3.5
  );
}

export const RARITY_ORDER: GearRarity[] = ['common', 'rare', 'epic', 'legendary'];

const RARITY_MULTIPLIER: Record<GearRarity, number> = {
  common: 1.0,
  rare: 1.45,
  epic: 1.95,
  legendary: 2.6,
};

const RARITY_SCRAP_BASE: Record<GearRarity, number> = {
  common: 10,
  rare: 18,
  epic: 30,
  legendary: 48,
};

const RARITY_MATERIAL_BASE: Record<GearRarity, number> = {
  common: 2,
  rare: 4,
  epic: 7,
  legendary: 12,
};

export const BLACKSMITH_CRAFT_MATERIAL_COST = 6;

export function getRelicUpgradeCost(relic: RelicItem): number {
  const rarityIdx = RARITY_ORDER.indexOf(relic.rarity);
  return Math.round(24 + rarityIdx * 12 + relic.upgradeLevel * 18 + relic.tier * 4);
}

export function getRelicUpgradeMaterialCost(relic: RelicItem): number {
  const rarityIdx = RARITY_ORDER.indexOf(relic.rarity);
  return 2 + rarityIdx + relic.upgradeLevel * 2;
}

export function computeRelicScrapValue(relic: RelicItem): number {
  return Math.round(RARITY_SCRAP_BASE[relic.rarity] + relic.upgradeLevel * 8 + relic.tier * 2);
}

export function computeRelicScrapMaterials(relic: RelicItem): number {
  return RARITY_MATERIAL_BASE[relic.rarity] + relic.upgradeLevel * 2;
}

export interface RelicTriggerSpec {
  id: RelicTriggerId;
  name: string;
  category: RelicCategory;
  affinityPath: BuildPathId;
  triggerTag: string;
  baseBonus: GearBonus;
  upgradeStep: GearBonus;
  buildTriggerText: (rarity: GearRarity, upgradeLevel: number) => string;
}

export function getRelicTriggerValues(
  triggerId: RelicTriggerId,
  rarity: GearRarity,
  upgradeLevel: number
): { primary: number; secondary: number } {
  const rIdx = Math.max(0, RARITY_ORDER.indexOf(rarity));
  const up = Math.max(0, upgradeLevel);
  switch (triggerId) {
    case 'spiked_bulwark': {
      const thorns = [16, 24, 34, 48][rIdx] + up * 6;
      const veng = [1, 1, 2, 2][rIdx];
      return { primary: thorns, secondary: veng };
    }
    case 'vengeance_hammer': {
      const slam = [22, 34, 48, 65][rIdx] + up * 9;
      const shield = [18, 26, 36, 48][rIdx] + up * 6;
      return { primary: slam, secondary: shield };
    }
    case 'twinfang_daggers': {
      const dmg = [14, 22, 32, 45][rIdx] + up * 6;
      const shred = [2, 3, 4, 5][rIdx];
      return { primary: dmg, secondary: shred };
    }
    case 'stormcoil_bracer': {
      const zap = [16, 24, 34, 48][rIdx] + up * 6;
      const shred = [1, 1, 2, 2][rIdx];
      return { primary: zap, secondary: shred };
    }
    case 'executioners_coin': {
      const burst = [16, 26, 38, 52][rIdx] + up * 7;
      const shatterFlat = [35, 55, 80, 115][rIdx] + up * 12;
      return { primary: burst, secondary: shatterFlat };
    }
    case 'crimson_guillotine': {
      const bonusFlat = [14, 22, 32, 44][rIdx] + up * 6;
      return { primary: bonusFlat, secondary: 0 };
    }
    case 'alpha_war_horn': {
      const bonusFlat = [12, 20, 30, 44][rIdx] + up * 6;
      return { primary: bonusFlat, secondary: 1 };
    }
    case 'packleader_aegis': {
      const shield = [18, 26, 36, 48][rIdx] + up * 6;
      const heal = [12, 18, 25, 34][rIdx] + up * 4;
      return { primary: shield, secondary: heal };
    }
    case 'runeforged_prism': {
      const beam = [18, 28, 40, 54][rIdx] + up * 8;
      const shield = [24, 36, 50, 65][rIdx] + up * 8;
      return { primary: beam, secondary: shield };
    }
    case 'aether_scepter': {
      const surge = [20, 32, 46, 62][rIdx] + up * 8;
      return { primary: surge, secondary: 0 };
    }
    case 'blighted_chalice': {
      const drain = [12, 18, 26, 36][rIdx] + up * 5;
      return { primary: drain, secondary: 1 };
    }
    case 'soul_ward_mantle': {
      const flatHeal = [12, 20, 30, 42][rIdx] + up * 5;
      return { primary: flatHeal, secondary: 0 };
    }
  }
}

export const RELIC_TRIGGER_CATALOG: Record<RelicTriggerId, RelicTriggerSpec> = {
  spiked_bulwark: {
    id: 'spiked_bulwark',
    name: 'Spiked Bulwark',
    category: 'aegis',
    affinityPath: 'Warrior',
    triggerTag: 'EVERY 2 HITS TAKEN',
    baseBonus: { maxHp: 28, def: 3 },
    upgradeStep: { maxHp: 18, def: 1 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('spiked_bulwark', r, u);
      return `Reflects ${v.primary} flat Thorns dmg & gains +${v.secondary} ATK/Armor.`;
    },
  },
  vengeance_hammer: {
    id: 'vengeance_hammer',
    name: 'Vengeance Hammer',
    category: 'blade',
    affinityPath: 'Warrior',
    triggerTag: 'SHIELD BREAK / 4TH ATK',
    baseBonus: { maxHp: 22, atk: 6, def: 2 },
    upgradeStep: { maxHp: 14, atk: 4, def: 1 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('vengeance_hammer', r, u);
      return `Slams for ${v.primary} flat shockwave dmg & grants +${v.secondary} Shield.`;
    },
  },
  twinfang_daggers: {
    id: 'twinfang_daggers',
    name: 'Twinfang Daggers',
    category: 'blade',
    affinityPath: 'Thief',
    triggerTag: 'EVERY 3RD ATTACK',
    baseBonus: { atk: 4, spd: 1 },
    upgradeStep: { atk: 4, crit: 1 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('twinfang_daggers', r, u);
      return `Bonus Twin Strike for ${v.primary} flat dmg & shreds -${v.secondary} enemy Armor.`;
    },
  },
  stormcoil_bracer: {
    id: 'stormcoil_bracer',
    name: 'Stormcoil Bracer',
    category: 'charm',
    affinityPath: 'Wizard',
    triggerTag: 'EVERY 2ND ATTACK',
    baseBonus: { atk: 5, maxHp: 18 },
    upgradeStep: { atk: 4, maxHp: 12 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('stormcoil_bracer', r, u);
      return `Zaps for ${v.primary} true lightning dmg & shreds -${v.secondary} Armor.`;
    },
  },
  executioners_coin: {
    id: 'executioners_coin',
    name: "Executioner's Coin",
    category: 'charm',
    affinityPath: 'Thief',
    triggerTag: 'ON CRIT',
    baseBonus: { atk: 5, crit: 2 },
    upgradeStep: { atk: 3, crit: 1 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('executioners_coin', r, u);
      return `Shatters ${v.secondary} enemy Shield & deals +${v.primary} flat true burst.`;
    },
  },
  crimson_guillotine: {
    id: 'crimson_guillotine',
    name: 'Crimson Guillotine',
    category: 'blade',
    affinityPath: 'Thief',
    triggerTag: 'VS FOE UNDER HALF HP',
    baseBonus: { atk: 8, crit: 1 },
    upgradeStep: { atk: 5, crit: 1 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('crimson_guillotine', r, u);
      return `All strikes & skills deal +${v.primary} flat bonus Execute dmg.`;
    },
  },
  alpha_war_horn: {
    id: 'alpha_war_horn',
    name: 'Alpha War-Horn',
    category: 'charm',
    affinityPath: 'Ranger',
    triggerTag: 'ON CRIT OR ULTIMATE',
    baseBonus: { atk: 5, maxHp: 16, crit: 1 },
    upgradeStep: { atk: 3, maxHp: 12 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('alpha_war_horn', r, u);
      return `Commands Companion (or Spectral Fang) to strike immediately (+${v.primary} flat bonus dmg).`;
    },
  },
  packleader_aegis: {
    id: 'packleader_aegis',
    name: 'Packleader Aegis',
    category: 'aegis',
    affinityPath: 'Ranger',
    triggerTag: 'WHEN COMPANION ACTS',
    baseBonus: { maxHp: 26, def: 2, lifesteal: 3 },
    upgradeStep: { maxHp: 16, def: 1 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('packleader_aegis', r, u);
      return `Grants Hero +${v.primary} Shield & restores +${v.secondary} HP.`;
    },
  },
  runeforged_prism: {
    id: 'runeforged_prism',
    name: 'Runeforged Prism',
    category: 'charm',
    affinityPath: 'Wizard',
    triggerTag: 'START & EVERY 3 TURNS',
    baseBonus: { maxHp: 20, atk: 5, def: 2 },
    upgradeStep: { maxHp: 14, atk: 3, def: 1 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('runeforged_prism', r, u);
      return `Grants +${v.secondary} Shield & fires a Relic Beam for ${v.primary} flat dmg.`;
    },
  },
  aether_scepter: {
    id: 'aether_scepter',
    name: 'Aether Scepter',
    category: 'blade',
    affinityPath: 'Wizard',
    triggerTag: 'ON SKILL OR ULTIMATE',
    baseBonus: { atk: 7, ultRegen: 2 },
    upgradeStep: { atk: 5, ultRegen: 2 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('aether_scepter', r, u);
      return `Overcharges for ${v.primary} flat true arcane dmg.`;
    },
  },
  blighted_chalice: {
    id: 'blighted_chalice',
    name: 'Blighted Chalice',
    category: 'charm',
    affinityPath: 'Necromancer',
    triggerTag: 'EVERY 2ND ATTACK',
    baseBonus: { atk: 5, lifesteal: 3 },
    upgradeStep: { atk: 3, lifesteal: 1 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('blighted_chalice', r, u);
      return `Inflicts 1 Blight Curse & drains ${v.primary} flat HP from the target.`;
    },
  },
  soul_ward_mantle: {
    id: 'soul_ward_mantle',
    name: 'Soul-Ward Mantle',
    category: 'aegis',
    affinityPath: 'Necromancer',
    triggerTag: 'ON ENEMY CURSE TICK',
    baseBonus: { maxHp: 24, def: 2, lifesteal: 3 },
    upgradeStep: { maxHp: 16, def: 1, lifesteal: 1 },
    buildTriggerText: (r, u) => {
      const v = getRelicTriggerValues('soul_ward_mantle', r, u);
      return `Restores +${v.primary} flat HP whenever Curse ticks (excess becomes Shield).`;
    },
  },
};

export const ALL_RELIC_TRIGGER_IDS: RelicTriggerId[] = Object.keys(
  RELIC_TRIGGER_CATALOG
) as RelicTriggerId[];

function buildScaledRelicBonus(
  spec: RelicTriggerSpec,
  rarity: GearRarity,
  stage: number
): GearBonus {
  const mult = RARITY_MULTIPLIER[rarity] * (1 + (Math.max(1, stage) - 1) * 0.14);
  const rIdx = RARITY_ORDER.indexOf(rarity);
  const b: GearBonus = {};
  if (spec.baseBonus.maxHp) b.maxHp = Math.round(spec.baseBonus.maxHp * mult);
  if (spec.baseBonus.atk) b.atk = Math.round(spec.baseBonus.atk * mult);
  if (spec.baseBonus.def) b.def = Math.round(spec.baseBonus.def * Math.min(2.2, mult));
  if (spec.baseBonus.spd) {
    // Always a crisp whole integer (+1 Attack/Turn!)
    b.spd = spec.baseBonus.spd;
  }
  if (spec.baseBonus.crit) {
    b.crit = spec.baseBonus.crit + Math.floor(rIdx / 2);
  }
  if (spec.baseBonus.lifesteal) {
    b.lifesteal = spec.baseBonus.lifesteal + rIdx * 2;
  }
  if (spec.baseBonus.ultRegen) {
    b.ultRegen = spec.baseBonus.ultRegen + rIdx * 2;
  }
  return b;
}

export function createStarterRelic(classId: HeroClassId): RelicItem {
  const starterMap: Record<HeroClassId, RelicTriggerId> = {
    vanguard: 'spiked_bulwark',
    shadowblade: 'twinfang_daggers',
    pyromancer: 'aether_scepter',
    warden: 'packleader_aegis',
    necromancer: 'blighted_chalice',
  };
  const relic = generateRelicItem(1, 'common', undefined, starterMap[classId]);
  relic.id = `starter-${classId}-${Math.random().toString(36).slice(2, 6)}`;
  return relic;
}

export function rollRarity(stage: number, minRarity: GearRarity = 'common'): GearRarity {
  const minIdx = RARITY_ORDER.indexOf(minRarity);
  const roll = Math.random() * 100;
  const legChance = Math.min(28, Math.max(2, (stage - 2) * 9));
  const epicChance = Math.min(42, Math.max(8, (stage - 1) * 12));
  const rareChance = Math.min(55, 28 + stage * 9);

  let picked: GearRarity = 'common';
  if (roll < legChance) picked = 'legendary';
  else if (roll < legChance + epicChance) picked = 'epic';
  else if (roll < legChance + epicChance + rareChance) picked = 'rare';

  return RARITY_ORDER[Math.max(minIdx, RARITY_ORDER.indexOf(picked))];
}

export function generateRelicItem(
  stage: number,
  forcedRarity?: GearRarity,
  forcedCategory?: RelicCategory,
  forcedTriggerId?: RelicTriggerId
): RelicItem {
  const rarity = forcedRarity ?? rollRarity(stage, 'common');
  let triggerId: RelicTriggerId;
  if (forcedTriggerId && RELIC_TRIGGER_CATALOG[forcedTriggerId]) {
    triggerId = forcedTriggerId;
  } else if (forcedCategory) {
    const pool = ALL_RELIC_TRIGGER_IDS.filter(
      (id) => RELIC_TRIGGER_CATALOG[id].category === forcedCategory
    );
    triggerId = pool[Math.floor(Math.random() * pool.length)] ?? ALL_RELIC_TRIGGER_IDS[0];
  } else {
    triggerId =
      ALL_RELIC_TRIGGER_IDS[Math.floor(Math.random() * ALL_RELIC_TRIGGER_IDS.length)];
  }

  const spec = RELIC_TRIGGER_CATALOG[triggerId];
  const bonus = buildScaledRelicBonus(spec, rarity, stage);
  const rarityBonusScore = RARITY_ORDER.indexOf(rarity) * 24;

  const relic: RelicItem = {
    id: `relic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: spec.name,
    category: spec.category,
    rarity,
    tier: stage,
    upgradeLevel: 0,
    triggerId: spec.id,
    triggerTag: spec.triggerTag,
    triggerText: spec.buildTriggerText(rarity, 0),
    affinityPath: spec.affinityPath,
    bonus,
    powerScore: scoreGearBonus(bonus) + 28 + rarityBonusScore,
    scrapValue: 12,
    scrapMaterials: 2,
  };
  relic.scrapValue = computeRelicScrapValue(relic);
  relic.scrapMaterials = computeRelicScrapMaterials(relic);
  return relic;
}

const TRASH_RELIC_TEMPLATES: Array<{
  name: string;
  category: RelicCategory;
  bonus: GearBonus;
  affinityPath: BuildPathId;
}> = [
  { name: 'Cracked Wooden Buckler', category: 'aegis', bonus: { maxHp: 5, def: 1 }, affinityPath: 'Warrior' },
  { name: 'Bent Tin Shiv', category: 'blade', bonus: { atk: 1 }, affinityPath: 'Thief' },
  { name: 'Chipped Glass Charm', category: 'charm', bonus: { maxHp: 4, ultRegen: 2 }, affinityPath: 'Wizard' },
  { name: 'Rusted Iron Band', category: 'aegis', bonus: { maxHp: 3, def: 1 }, affinityPath: 'Warrior' },
  { name: 'Soggy Leather Boot', category: 'charm', bonus: { maxHp: 6 }, affinityPath: 'Ranger' },
  { name: 'Dented Pewter Cup', category: 'charm', bonus: { maxHp: 3, atk: 1 }, affinityPath: 'Necromancer' },
];

export function generateTrashRelicItem(stage: number, forcedIndex?: number): RelicItem {
  const idx =
    typeof forcedIndex === 'number'
      ? Math.abs(forcedIndex) % TRASH_RELIC_TEMPLATES.length
      : Math.floor(Math.random() * TRASH_RELIC_TEMPLATES.length);
  const tpl = TRASH_RELIC_TEMPLATES[idx];
  return {
    id: `trash-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: tpl.name,
    category: tpl.category,
    rarity: 'common',
    tier: Math.max(1, stage),
    upgradeLevel: 0,
    triggerId: 'spiked_bulwark',
    triggerTag: 'Trash · Cracked',
    triggerText: 'Broken junk scavenged from a lost fight. No combat trigger — scrap at Blacksmith for +1M.',
    affinityPath: tpl.affinityPath,
    bonus: { ...tpl.bonus },
    powerScore: 8,
    scrapValue: 5,
    scrapMaterials: 1,
    isScrap: true,
  };
}

export function upgradeRelicStats(relic: RelicItem): RelicItem {
  const spec = RELIC_TRIGGER_CATALOG[relic.triggerId];
  const nextLevel = relic.upgradeLevel + 1;
  const next: RelicItem = {
    ...relic,
    upgradeLevel: nextLevel,
    bonus: { ...relic.bonus },
  };
  const stepScale = 1 + relic.tier * 0.14;
  if (spec) {
    if (spec.upgradeStep.maxHp) {
      next.bonus.maxHp = (next.bonus.maxHp ?? 0) + Math.round(spec.upgradeStep.maxHp * stepScale);
    }
    if (spec.upgradeStep.atk) {
      next.bonus.atk = (next.bonus.atk ?? 0) + Math.round(spec.upgradeStep.atk * stepScale);
    }
    if (spec.upgradeStep.def) {
      next.bonus.def = (next.bonus.def ?? 0) + Math.round(spec.upgradeStep.def * stepScale);
    }
    if (spec.upgradeStep.spd) {
      next.bonus.spd = (next.bonus.spd ?? 0) + spec.upgradeStep.spd;
    }
    if (spec.upgradeStep.crit) {
      next.bonus.crit = (next.bonus.crit ?? 0) + spec.upgradeStep.crit;
    }
    if (spec.upgradeStep.lifesteal) {
      next.bonus.lifesteal = (next.bonus.lifesteal ?? 0) + spec.upgradeStep.lifesteal;
    }
    if (spec.upgradeStep.ultRegen) {
      next.bonus.ultRegen = (next.bonus.ultRegen ?? 0) + spec.upgradeStep.ultRegen;
    }
    next.triggerText = spec.buildTriggerText(next.rarity, nextLevel);
  }
  const rarityBonusScore = RARITY_ORDER.indexOf(next.rarity) * 24;
  next.powerScore = scoreGearBonus(next.bonus) + 28 + rarityBonusScore + nextLevel * 18;
  next.scrapValue = computeRelicScrapValue(next);
  next.scrapMaterials = computeRelicScrapMaterials(next);
  return next;
}

/**
 * Merging 2 same-rarity Relics preserves the FIRST Relic's Named Trigger Effect
 * and promotes it to the next Rarity tier (Common -> Rare -> Epic -> Legendary)!
 */
export function mergeTwoRelics(a: RelicItem, b: RelicItem, stage: number): RelicItem {
  const idx = RARITY_ORDER.indexOf(a.rarity);
  const nextRarity = RARITY_ORDER[Math.min(RARITY_ORDER.length - 1, idx + 1)];
  const merged = generateRelicItem(
    Math.max(stage, a.tier, b.tier),
    nextRarity,
    a.category,
    a.triggerId
  );
  const carryUpgrades = Math.min(4, Math.max(a.upgradeLevel, b.upgradeLevel) + (idx === 3 ? 2 : 0));
  let result = merged;
  for (let i = 0; i < carryUpgrades; i++) {
    result = upgradeRelicStats(result);
  }
  return result;
}

export function computeHeroStats(
  classId: HeroClassId,
  level: number,
  equippedRelics: RelicItem[],
  bonusStats?: GearBonus,
  skills?: PlayerSkill[],
  companionOrCompanions?: PlayerCompanion | PlayerCompanion[] | null,
  pathCardCounts?: Partial<Record<BuildPathId, number>>,
  maxRelicSlots = MAX_EQUIPPED_RELICS
): ComputedCombatStats {
  const def = HERO_CLASSES[classId];
  const lvlDelta = Math.max(0, level - 1);

  let maxHp = def.baseStats.maxHp + def.growthPerLevel.maxHp * lvlDelta;
  let atk = def.baseStats.atk + def.growthPerLevel.atk * lvlDelta;
  let armor = def.baseStats.def + def.growthPerLevel.def * lvlDelta;
  let spd = def.baseStats.spd + def.growthPerLevel.spd * lvlDelta;
  let crit = def.baseStats.crit;
  let lifesteal = def.baseStats.lifesteal;
  let ultRegen = def.baseStats.ultRegen;

  const equippedSkills = skills ?? [];
  const activeSynergies = getActiveSynergiesAndCombos(equippedSkills);
  const synergyIds = new Set(activeSynergies.map((s) => s.id));

  // Derive passive stat bonuses dynamically from currently equipped Passives (Row 2)
  for (const s of equippedSkills) {
    const sDef = SKILL_CATALOG[s.id];
    if (!sDef?.statBonus) continue;
    const mult = Math.max(1, s.rank);
    maxHp += (sDef.statBonus.maxHp ?? 0) * mult;
    atk += (sDef.statBonus.atk ?? 0) * mult;
    armor += (sDef.statBonus.def ?? 0) * mult;
    spd += (sDef.statBonus.spd ?? 0) * mult;
    crit += (sDef.statBonus.crit ?? 0) * mult;
    lifesteal += (sDef.statBonus.lifesteal ?? 0) * mult;
    ultRegen += (sDef.statBonus.ultRegen ?? 0) * mult;
  }

  const activeRelics = equippedRelics.slice(0, Math.max(1, maxRelicSlots));
  for (const item of activeRelics) {
    maxHp += item.bonus.maxHp ?? 0;
    atk += item.bonus.atk ?? 0;
    armor += item.bonus.def ?? 0;
    spd += item.bonus.spd ?? 0;
    crit += item.bonus.crit ?? 0;
    lifesteal += item.bonus.lifesteal ?? 0;
    ultRegen += item.bonus.ultRegen ?? 0;
  }

  // Wizard Passive & Archmage Armory Mastery give clean flat bonuses per Equipped Relic
  const wizardPassRank = equippedSkills.find((s) => s.id === 'wizard_passive')?.rank ?? 0;
  if (wizardPassRank > 0 && activeRelics.length > 0) {
    atk += activeRelics.length * (5 + (wizardPassRank - 1) * 4);
    maxHp += activeRelics.length * (20 + (wizardPassRank - 1) * 15);
  }
  if (synergyIds.has('syn_wizard') && activeRelics.length > 0) {
    atk += activeRelics.length * 10;
  }

  // 4 / 8 / 16 / 32 Path Card-Count Passive Scaling
  const wTier = getPathSynergyTier(pathCardCounts?.Warrior ?? 0);
  if (wTier > 0) {
    maxHp += [0, 30, 65, 120, 210][wTier];
    armor += [0, 2, 4, 7, 12][wTier];
  }
  const tTier = getPathSynergyTier(pathCardCounts?.Thief ?? 0);
  if (tTier > 0) {
    atk += [0, 6, 12, 22, 38][tTier];
    crit += [0, 1, 2, 3, 5][tTier];
    if (tTier >= 3) spd += 1;
  }
  const rTier = getPathSynergyTier(pathCardCounts?.Ranger ?? 0);
  if (rTier > 0) {
    maxHp += [0, 25, 55, 100, 175][rTier];
    atk += [0, 5, 10, 18, 30][rTier];
    if (rTier >= 3) lifesteal += rTier >= 4 ? 8 : 4;
  }
  const zTier = getPathSynergyTier(pathCardCounts?.Wizard ?? 0);
  if (zTier > 0) {
    const relicCount = Math.max(1, activeRelics.length);
    atk += relicCount * [0, 5, 9, 15, 24][zTier];
    maxHp += relicCount * [0, 15, 30, 50, 80][zTier];
    ultRegen += [0, 2, 4, 6, 8][zTier];
  }
  const nTier = getPathSynergyTier(pathCardCounts?.Necromancer ?? 0);
  if (nTier > 0) {
    atk += [0, 5, 11, 20, 34][nTier];
    lifesteal += [0, 3, 6, 10, 14][nTier];
  }

  if (bonusStats) {
    maxHp += bonusStats.maxHp ?? 0;
    atk += bonusStats.atk ?? 0;
    armor += bonusStats.def ?? 0;
    spd += bonusStats.spd ?? 0;
    crit += bonusStats.crit ?? 0;
    lifesteal += bonusStats.lifesteal ?? 0;
    ultRegen += bonusStats.ultRegen ?? 0;
  }

  // Phantom Executioner (2 Thief) & Spellblade Overdrive (Thief + Wizard) Crit Tempo boosts
  if (synergyIds.has('syn_thief')) {
    crit += 2;
  }
  if (synergyIds.has('combo_gilded_execution')) {
    crit += activeRelics.length;
  }

  const finalMaxHp = Math.round(maxHp);
  const finalAtk = Math.round(atk);
  const finalDef = Math.round(armor);
  // Flat Attacks per Turn: 1 to 4 whole integer!
  const finalSpd = Math.min(4, Math.max(1, Math.round(spd)));
  const finalCrit = Math.max(0, Math.round(crit));
  const finalLifesteal = Math.max(0, Math.round(lifesteal));
  const finalUltRegen = Math.min(35, Math.max(12, Math.round(ultRegen)));
  const totalPathTiers = wTier + tTier + rTier + zTier + nTier;
  const skillPower =
    equippedSkills.reduce((sum, s) => sum + s.rank * 32, 0) +
    activeSynergies.length * 48 +
    totalPathTiers * 34;
  const hasRanger =
    rTier > 0 ||
    equippedSkills.some((s) => s.id === 'ranger_passive' || s.id === 'ranger_active');

  const compList: PlayerCompanion[] = Array.isArray(companionOrCompanions)
    ? companionOrCompanions
    : companionOrCompanions
      ? [companionOrCompanions]
      : [];
  const companionPower =
    compList.length > 0
      ? compList.reduce((sum, c) => sum + (50 + c.rank * 35) * (hasRanger ? 1.45 : 1), 0)
      : hasRanger
        ? 55
        : 0;

  const powerRating = Math.round(
    finalMaxHp * 0.4 +
      finalAtk * 4.2 * (0.7 + finalSpd * 0.35) +
      finalDef * 4.2 +
      finalUltRegen * 2.4 +
      finalCrit * 1.8 +
      finalLifesteal * 2.0 +
      skillPower +
      companionPower
  );

  return {
    maxHp: finalMaxHp,
    atk: finalAtk,
    def: finalDef,
    spd: finalSpd,
    crit: finalCrit,
    lifesteal: finalLifesteal,
    ultRegen: finalUltRegen,
    powerRating,
  };
}

interface StageTemplate {
  name: string;
  regionLabel: string;
  description: string;
  biomeHue: string;
  monsters: Array<{ name: string; archetype: MonsterArchetype }>;
  questTitle: string;
  treasureTitle: string;
}

const STAGE_TEMPLATES: StageTemplate[] = [
  {
    name: 'Sunlit Timberlands',
    regionLabel: 'Stage 1 · Woodland Frontier',
    description: 'Draft 5 Event Cards: battle monsters, stack Turn Cards, claim Relics — or detour to Town Shopping anytime.',
    biomeHue: 'timberlands',
    monsters: [
      { name: 'Timber Wolf Pack', archetype: 'beast' },
      { name: 'Bandit War-Captain', archetype: 'marauder' },
    ],
    questTitle: 'Merchant Escort Contract',
    treasureTitle: 'Sunken Ruin Vault',
  },
  {
    name: 'Ashen Quarry',
    regionLabel: 'Stage 2 · Basalt Caldera',
    description: 'Stronger Relics, rare Skill Books, and escalating Battles sharpen your 5-Path build & combos.',
    biomeHue: 'quarry',
    monsters: [
      { name: 'Cinder Stalker', archetype: 'beast' },
      { name: 'Obsidian Golem', archetype: 'golem' },
    ],
    questTitle: 'Smelter Gold Contract',
    treasureTitle: 'Dwarven Treasure Crypt',
  },
  {
    name: 'Sunken Citadel',
    regionLabel: 'Stage 3 · Flooded Keep',
    description: 'Stack Tree Synergies, Cross-Tree Combos, and high-wager Altar pulls.',
    biomeHue: 'citadel',
    monsters: [
      { name: 'Mire Revenant', archetype: 'wraith' },
      { name: 'Drowned Paladin', archetype: 'marauder' },
    ],
    questTitle: 'Harbor Salvage Contract',
    treasureTitle: 'Belltower Reliquary',
  },
  {
    name: 'Frostspire Ridge',
    regionLabel: 'Stage 4 · Glacial Peaks',
    description: 'Frozen peak where maxed Familiars and Epic/Legendary Relics dominate the arena.',
    biomeHue: 'frostspire',
    monsters: [
      { name: 'Glacier Fang', archetype: 'beast' },
      { name: 'Runebound Yeti', archetype: 'yeti' },
    ],
    questTitle: 'Frost Caravan Contract',
    treasureTitle: 'Runic Glacier Vault',
  },
  {
    name: 'Obsidian Sanctum',
    regionLabel: 'Final Grounds · Crown Citadel',
    description: 'Final preparation deck before the crowning 1v1 duels.',
    biomeHue: 'sanctum',
    monsters: [
      { name: 'Sanctum Sentinel', archetype: 'golem' },
      { name: 'Ashen Warlord', archetype: 'marauder' },
    ],
    questTitle: 'Imperial Bounty Contract',
    treasureTitle: 'Throne Reliquary',
  },
];

export function getStageTheme(stage: number): StageThemeConfig {
  const idx = Math.min(stage - 1, STAGE_TEMPLATES.length - 1);
  const tpl = STAGE_TEMPLATES[idx];
  return {
    stage,
    name:
      stage > STAGE_TEMPLATES.length
        ? `${tpl.name} ${stage - STAGE_TEMPLATES.length + 1}`
        : tpl.name,
    regionLabel:
      stage > STAGE_TEMPLATES.length ? `Stage ${stage} · Endless Sanctum` : tpl.regionLabel,
    description: tpl.description,
    biomeHue: tpl.biomeHue,
  };
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Generates the 3 Class Opening Draft cards on Stage 1 BEFORE the 5 Stage Picks:
 *  Step 1 ('prep'): 3 Original Class Preparation Skills
 *  Step 2 ('starter'): 3 Original Class Starting Skills
 *  Step 3 ('ultimate'): 3 Original Class Ultimate Skills
 */
export function generateOpeningDraftCards(
  classId: HeroClassId,
  step: Exclude<OpeningDraftStep, 'done'>
): StageCard[] {
  const cls = HERO_CLASSES[classId];
  if (step === 'prep') {
    return cls.prepOptions.map((pid) => {
      const def = PREP_SKILL_CATALOG[pid];
      return {
        id: uid(`open-prep-${pid}`),
        kind: 'choose_prep',
        isRare: false,
        title: def.name,
        categoryLabel: `${def.path} · Preparation`,
        description: def.description,
        rewardSummary: def.shortTag,
        prepSkillId: pid,
        pathId: def.path,
      };
    });
  }
  if (step === 'starter') {
    return cls.starterSkillOptions.map((cid) => {
      const def = TURN_CARD_CATALOG[cid];
      const isAffinity = hasClassAffinity(classId, cid);
      return {
        id: uid(`open-starter-${cid}`),
        kind: 'choose_starter',
        isRare: isAffinity,
        title: def.name,
        categoryLabel: `${def.path} · CD ${def.cooldownTurns}`,
        description: def.descriptionByStacks(1),
        rewardSummary: `${def.shortTag(1)}${isAffinity ? ' · Class Bonus' : ''}`,
        turnCardId: cid,
        pathId: def.path,
      };
    });
  }
  return cls.ultimateOptions.map((ultId) => {
    const def = ULTIMATE_CHOICE_CATALOG[ultId];
    return {
      id: uid(`open-ult-${ultId}`),
      kind: 'choose_ultimate',
      isRare: true,
      title: def.name,
      categoryLabel: `${def.path} · Ultimate`,
      description: def.description,
      rewardSummary: def.shortTag,
      ultimateId: ultId,
      pathId: def.path,
    };
  });
}

/**
 * Generates 3 focused cards for each of the 5 Stage Picks:
 *  - Pick 1 (Path): 3 Build Path cards — Wide (new Path + cards + passive) vs. Deep (same Path -> Mastery + High-Tier Skill + Grandmaster bonus)
 *  - Pick 2 (Skills): 3 Skill Cards from the player's Class Basic Pool + Unlocked Paths (+ High-Tier cards at Path Rank 2+)
 *  - Pick 3 (Fight): 3 Fight tiers — Skirmish, Arena Hunt (+Materials), Champion Boss (+Relic)
 *  - Pick 4 (Relics): 3 choices of Named Trigger Relics & Battle Familiars
 *  - Pick 5 (Special): 3 Special Rewards — Extra Skill, Familiar/Rank-Up, Relic Temper, Training, or Royal Blessing
 * Town Shopping (Marketplace, Blacksmith, Fortune Altar) is exclusively via the Go Shopping button.
 */
export function generateCardChoices(params: {
  stage: number;
  battleDifficultyTier: number;
  hasCompanion: boolean;
  existingCompanionId?: CompanionId;
  pickIndex: number;
  turnSlots?: (TurnSlotEntry | null)[];
  ownedTurnCards?: Partial<Record<TurnCardId, number>>;
  classId?: HeroClassId;
  unlockedPaths?: BuildPathId[];
  pathRanks?: Partial<Record<BuildPathId, number>>;
  pathCardCounts?: Partial<Record<BuildPathId, number>>;
  skills?: PlayerSkill[];
  equippedRelicsCount?: number;
}): StageCard[] {
  const {
    stage,
    battleDifficultyTier,
    hasCompanion,
    existingCompanionId,
    pickIndex,
    turnSlots = [],
    ownedTurnCards = {},
    classId,
    unlockedPaths = [],
    pathRanks = {},
    pathCardCounts = {},
    skills = [],
    equippedRelicsCount = 1,
  } = params;
  const effectivePaths: BuildPathId[] =
    unlockedPaths.length > 0
      ? unlockedPaths
      : classId
        ? [CLASS_STARTING_PATH[classId]]
        : ['Warrior'];
  const idx = Math.min(stage - 1, STAGE_TEMPLATES.length - 1);
  const tpl = STAGE_TEMPLATES[idx];
  const baseScale = 1 + (stage - 1) * 0.38;
  const escScale = baseScale * (1 + battleDifficultyTier * 0.2);

  const skillRankMap = new Map<SkillId, number>();
  for (const s of skills) skillRankMap.set(s.id, s.rank);

  const getOwnedStacks = (cardId: TurnCardId): number => {
    const lib = ownedTurnCards[cardId] ?? 0;
    if (lib > 0) return lib;
    const slotted = turnSlots.find((s) => s && s.cardId === cardId);
    return slotted?.stacks ?? 0;
  };

  // --- 1) PATH CARDS ---
  // Slot 0 is ALWAYS 1 of the player's owned Paths (stacks +4 cards toward 4/8/16/32 without diluting pool).
  // Slots 1 & 2 are New Paths to add (+2 cards, unlocks Cross-Path Combos, widens Skill Card draft pool).
  const makePathUnlockCard = (path: BuildPathId): StageCard => {
    const meta = BUILD_PATH_META[path];
    const [passiveId, activeId] = getPathPrimarySkillIds(path);
    const passiveRank = skillRankMap.get(passiveId) ?? 0;
    const activeRank = skillRankMap.get(activeId) ?? 0;
    const isOwned = effectivePaths.includes(path);
    const curPathRank = pathRanks[path] ?? (isOwned ? 1 : 0);
    const nextPathRank = curPathRank + 1;
    const curCards = pathCardCounts[path] ?? 0;
    const cardGain = isOwned ? 4 : 2;
    const nextCards = curCards + cardGain;
    const curTier = getPathSynergyTier(curCards);
    const nextTier = getPathSynergyTier(nextCards);
    const nextMilestone = getNextPathThreshold(nextCards);
    const highTierId = PATH_HIGH_TIER_CARD[path];
    const highTierDef = TURN_CARD_CATALOG[highTierId];
    const coreCards = getPathTurnCards(path, false);

    let targetSkillId: SkillId = passiveId;
    if (passiveRank === 0) {
      targetSkillId = passiveId;
    } else if (activeRank === 0) {
      targetSkillId = activeId;
    } else if (passiveRank <= activeRank && passiveRank < SKILL_CATALOG[passiveId].maxRank) {
      targetSkillId = passiveId;
    } else if (activeRank < SKILL_CATALOG[activeId].maxRank) {
      targetSkillId = activeId;
    } else {
      targetSkillId = passiveId;
    }

    const currentPoolCount = getAllowedSkillCards(effectivePaths, pathRanks).length;

    if (!isOwned) {
      const nextPoolCount = getAllowedSkillCards([...effectivePaths, path], {
        ...pathRanks,
        [path]: 1,
      }).length;
      const comboMatch = CROSS_COMBOS.find(
        (c) =>
          c.trees.includes(path) &&
          effectivePaths.some((op) => op !== path && c.trees.includes(op))
      );
      const comboHint = comboMatch
        ? `Cross-Combo: ${comboMatch.name} (${comboMatch.trees.join(' + ')}) · Draft pool grows ${currentPoolCount} → ${nextPoolCount} cards`
        : `Opens ${coreCards.length} ${meta.displayName} cards · Draft pool grows ${currentPoolCount} → ${nextPoolCount} cards`;

      return {
        id: uid(`card-path-${path.toLowerCase()}`),
        kind: 'path_unlock',
        isRare: false,
        title: meta.displayName,
        categoryLabel: `Add Path · ${meta.shortRole}`,
        pathExplanation: meta.summary,
        description: `Passive ${meta.passiveName}: ${meta.tiers[0].shortEffect} at 4 cards (scales at 4 / 8 / 16 / 32).`,
        rewardSummary: `+${cardGain} ${path} Cards · Passive ${meta.passiveName}`,
        pathComboHint: comboHint,
        pathId: path,
        pathSkillId: targetSkillId,
        pathNextRank: 1,
        pathIsOwned: false,
        pathCardGain: cardGain,
        pathUnlocksTurnCards: coreCards,
      };
    }

    const unlockedTierSpec = nextTier > curTier ? meta.tiers[nextTier - 1] : null;
    const tierNote = unlockedTierSpec
      ? `UNLOCKS ${unlockedTierSpec.title} (${unlockedTierSpec.threshold} cards): ${unlockedTierSpec.shortEffect}`
      : nextMilestone
        ? `${curCards} → ${nextCards} cards (${nextMilestone - nextCards} more for ${meta.passiveName} Tier ${getPathSynergyTier(nextMilestone)})`
        : `${curCards} → ${nextCards} cards · MAX Tier IV ${meta.passiveName} Active!`;

    const comboHint =
      curPathRank === 1
        ? `Keeps draft pool focused (${currentPoolCount} cards) & unlocks Tier II ${highTierDef.name}!`
        : `Keeps draft pool focused (${currentPoolCount} cards) · +${PATH_GRANDMASTER_BONUS[path].label} & ${highTierDef.name} copy`;

    return {
      id: uid(`card-path-${path.toLowerCase()}`),
      kind: 'path_unlock',
      isRare: true,
      title: `${meta.displayName} · Owned`,
      categoryLabel: `Stack Owned Path · ${curCards} → ${nextCards} Cards`,
      pathExplanation: meta.summary,
      description: tierNote,
      rewardSummary: `+${cardGain} ${path} Cards${curPathRank >= 1 ? ` · Tier II ${highTierDef.name}` : ''}`,
      pathComboHint: comboHint,
      pathId: path,
      pathSkillId: targetSkillId,
      pathNextRank: nextPathRank,
      pathIsOwned: true,
      pathCardGain: cardGain,
      pathHighTierCardId: highTierId,
      pathUnlocksTurnCards: [...coreCards, highTierId],
    };
  };

  const pickThreePathCards = (): StageCard[] => {
    const owned = ALL_SKILL_TREES.filter((p) => effectivePaths.includes(p)).sort(
      (a, b) => (pathCardCounts[b] ?? 0) - (pathCardCounts[a] ?? 0) + (Math.random() - 0.5) * 2
    );
    const unowned = ALL_SKILL_TREES.filter((p) => !effectivePaths.includes(p)).sort(
      () => Math.random() - 0.5
    );

    const chosen: BuildPathId[] = [];
    // GUARANTEED: Slot 0 is ALWAYS 1 of the player's owned Paths!
    if (owned.length > 0) {
      chosen.push(owned[0]);
    }
    // Slots 1 & 2: offer up to 2 NEW Paths to add (widening pool for Cross-Path Combos)
    for (const p of unowned) {
      if (chosen.length >= 3) break;
      chosen.push(p);
    }
    // If player already owns 4 or 5 paths, fill remaining slots with other owned paths
    for (const p of owned) {
      if (chosen.length >= 3) break;
      if (!chosen.includes(p)) chosen.push(p);
    }
    return chosen.map(makePathUnlockCard);
  };

  // --- 2) SKILL CARDS (STRICTLY ONLY from Paths the player owns!) ---
  const makeTurnCardChoice = (cardId: TurnCardId): StageCard => {
    const def = TURN_CARD_CATALOG[cardId];
    const currentStacks = getOwnedStacks(cardId);
    const isStackUpgrade = currentStacks > 0 && currentStacks < MAX_TURN_CARD_STACKS;
    const targetStacks = currentStacks > 0 ? Math.min(MAX_TURN_CARD_STACKS, currentStacks + 1) : 1;
    const isAffinity = classId ? hasClassAffinity(classId, cardId) : false;
    const pathCardGain = def.highTier ? 3 : 2;

    return {
      id: uid('card-turn'),
      kind: 'turn_card',
      isRare: Boolean(def.highTier || isStackUpgrade || isAffinity),
      title: def.name,
      categoryLabel: `${def.highTier ? 'Tier II · ' : ''}${def.path} · CD ${def.cooldownTurns}`,
      description: def.descriptionByStacks(targetStacks),
      rewardSummary: isStackUpgrade
        ? `STACK x${currentStacks} → x${targetStacks} · +${pathCardGain} ${def.path} Cards`
        : `CD ${def.cooldownTurns} · ${def.shortTag(1)} · +${pathCardGain} ${def.path} Cards`,
      turnCardId: cardId,
      pathId: def.path,
      pathCardGain,
    };
  };

  const pickThreeClassAndPathSkills = (): StageCard[] => {
    // STRICTLY gated to cards inside the player's owned Paths!
    const allowedPool = getAllowedSkillCards(effectivePaths, pathRanks);
    const unmaxedPool = allowedPool.filter((id) => getOwnedStacks(id) < MAX_TURN_CARD_STACKS);
    const sourcePool = unmaxedPool.length >= 3 ? unmaxedPool : allowedPool;

    // Shuffle across the ENTIRE owned-path pool so adding extra paths genuinely widens/dilutes the pool!
    const shuffled = [...sourcePool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, 3);

    return chosen.map(makeTurnCardChoice);
  };

  // --- 3) FIGHT CARDS (3 Distinct Combat Tiers: Skirmish / Hunt / Champion Boss) ---
  const makeBattleCard = (tier: 'skirmish' | 'hunt' | 'boss'): StageCard => {
    const mTpl = tier === 'boss' ? tpl.monsters[1] : tpl.monsters[0];
    const mult = tier === 'skirmish' ? 0.84 : tier === 'hunt' ? 1.02 : 1.26;
    const expReward = Math.round((tier === 'skirmish' ? 36 : tier === 'hunt' ? 50 : 68) * escScale);
    const goldReward = Math.round((tier === 'skirmish' ? 22 : tier === 'hunt' ? 32 : 44) * escScale);
    const materialsReward = tier === 'skirmish' ? 0 : tier === 'hunt' ? 2 : 3;
    const bonusRelicOnWin = tier === 'boss';

    const label =
      tier === 'skirmish'
        ? 'Skirmish Fight'
        : tier === 'hunt'
          ? 'Arena Hunt'
          : 'Champion Boss';

    const title =
      tier === 'skirmish'
        ? `Scout ${mTpl.name} (T${battleDifficultyTier + 1})`
        : tier === 'hunt'
          ? `${mTpl.name} (T${battleDifficultyTier + 1})`
          : `Boss ${mTpl.name} (T${battleDifficultyTier + 1})`;

    const rewardParts = [`+${expReward} EXP`, `+${goldReward}g`];
    if (materialsReward > 0) rewardParts.push(`+${materialsReward}M`);
    if (bonusRelicOnWin) rewardParts.push('+Relic');

    return {
      id: uid(`card-${tier}`),
      kind: 'battle',
      isRare: tier === 'boss',
      title,
      categoryLabel: label,
      description:
        tier === 'skirmish'
          ? 'Lighter foe for safe Gold & EXP.'
          : tier === 'hunt'
            ? 'Balanced arena battle with Forge Materials.'
            : 'High-stakes boss fight — drops a bonus Relic on win.',
      rewardSummary: rewardParts.join(' · '),
      monsterStats: {
        name: title,
        archetype: mTpl.archetype,
        maxHp: Math.round(88 * escScale * mult),
        atk: Math.round(13 * escScale * mult),
        def: Math.round((2 + stage + battleDifficultyTier) * (tier === 'boss' ? 1.2 : tier === 'skirmish' ? 0.85 : 1)),
        spd: tier === 'boss' && stage >= 2 ? 2 : battleDifficultyTier >= 3 && tier !== 'skirmish' ? 2 : 1,
        crit: (tier === 'boss' ? 14 : tier === 'hunt' ? 8 : 5) + stage * 2,
        expReward,
        goldReward,
        materialsReward,
        bonusRelicOnWin,
      },
    };
  };

  // --- 4) RELIC & FAMILIAR CARDS (1 of 3 Relics or Familiars) ---
  const makeRelicVaultCard = (
    minOverride?: GearRarity,
    excludeTriggers: RelicTriggerId[] = []
  ): StageCard => {
    const minRarity: GearRarity =
      minOverride ?? (stage >= 4 ? 'epic' : stage >= 2 ? 'rare' : 'common');
    const triggerPool = ALL_RELIC_TRIGGER_IDS.filter((id) => !excludeTriggers.includes(id));
    const chosenTrigger =
      triggerPool[Math.floor(Math.random() * triggerPool.length)] ?? ALL_RELIC_TRIGGER_IDS[0];
    const relic = generateRelicItem(stage, rollRarity(stage, minRarity), undefined, chosenTrigger);
    return {
      id: uid('card-relic'),
      kind: 'relic_vault',
      isRare: relic.rarity === 'epic' || relic.rarity === 'legendary',
      title: relic.name,
      categoryLabel: `${relic.affinityPath} Relic`,
      description: `${relic.triggerTag}: ${relic.triggerText}`,
      rewardSummary: `${relic.rarity.toUpperCase()} · ${formatBonusLine(relic.bonus)}`,
      offeredRelic: relic,
    };
  };

  const makeRecruitCard = (excludeCompanions: CompanionId[] = []): StageCard => {
    let companionId: CompanionId;
    if (
      existingCompanionId &&
      !excludeCompanions.includes(existingCompanionId) &&
      Math.random() < 0.55
    ) {
      companionId = existingCompanionId;
    } else {
      const pool = ALL_COMPANION_IDS.filter((id) => !excludeCompanions.includes(id));
      companionId = pool[Math.floor(Math.random() * pool.length)] ?? ALL_COMPANION_IDS[0];
    }
    const def = COMPANION_CATALOG[companionId];
    const isRankUp = existingCompanionId === companionId;
    return {
      id: uid('card-recruit'),
      kind: 'recruit',
      isRare: true,
      title: isRankUp ? `Upgrade ${def.name}` : def.name,
      categoryLabel: isRankUp ? 'Familiar +1 Rank' : `Familiar · ${def.role}`,
      description: def.descriptionByRank(isRankUp ? 2 : 1),
      rewardSummary: isRankUp
        ? 'Rank +1 Familiar Power'
        : `Acts every ${def.cooldownTurns} Turns`,
      companionId,
    };
  };

  const pickThreeRelicsOrFamiliars = (): StageCard[] => {
    const relic1 = makeRelicVaultCard(stage >= 2 ? 'rare' : undefined);
    const usedTriggers: RelicTriggerId[] = relic1.offeredRelic
      ? [relic1.offeredRelic.triggerId]
      : [];

    // Mix 2 Relics + 1 Familiar (or 1 Relic + 2 Familiars 30% of the time if player wants a companion)
    if (!hasCompanion && Math.random() < 0.35) {
      const fam1 = makeRecruitCard();
      const fam2 = makeRecruitCard(fam1.companionId ? [fam1.companionId] : []);
      return [relic1, fam1, fam2];
    }
    const relic2 = makeRelicVaultCard(stage >= 3 ? 'epic' : 'rare', usedTriggers);
    const fam = makeRecruitCard();
    return [relic1, relic2, fam];
  };

  // --- 5) SPECIAL REWARD CARDS (1 of 3 Special Rewards) ---
  const makeSkillBookCard = (): StageCard => ({
    id: uid('card-book'),
    kind: 'skill_book',
    isRare: true,
    title: 'Extra Passive Skill',
    categoryLabel: 'Special · Skill Tome',
    description: 'Draft 1 extra Passive or Active Skill from your Class & Paths.',
    rewardSummary: '+1 Skill Draft (3 Choices)',
  });

  const makeRelicTemperCard = (): StageCard => {
    const mats = 3 + Math.min(3, stage);
    return {
      id: uid('card-temper'),
      kind: 'special_reward',
      specialRewardType: 'relic_temper',
      specialMaterials: mats,
      isRare: true,
      title: 'Relic Awakening',
      categoryLabel: 'Special · Forge',
      description: 'Temper your strongest equipped Relic +1 and claim Forge Materials.',
      rewardSummary: `Top Relic +1 · +${mats} Materials`,
    };
  };

  const makeTrainingCard = (): StageCard => {
    const bonus: GearBonus = {
      maxHp: Math.round(25 * baseScale),
      atk: Math.round(5 * baseScale),
      def: Math.round(2 * baseScale),
      ultRegen: 5,
    };
    const trainingExp = Math.round(28 * baseScale);
    return {
      id: uid('card-training'),
      kind: 'training',
      isRare: true,
      title: 'Grandmaster Training',
      categoryLabel: 'Special · Stats',
      description: 'Permanent flat combat stat & ULT Regen boost.',
      rewardSummary: `${formatBonusLine(bonus)} · +${trainingExp} EXP`,
      trainingBonus: bonus,
      trainingExp,
    };
  };

  const makeRoyalBlessingCard = (): StageCard => {
    const gold = Math.round(45 * baseScale);
    const crownHp = 12;
    const exp = Math.round(22 * baseScale);
    return {
      id: uid('card-blessing'),
      kind: 'special_reward',
      specialRewardType: 'royal_blessing',
      specialGold: gold,
      specialCrownHp: crownHp,
      specialExp: exp,
      isRare: true,
      title: 'Crown Blessing',
      categoryLabel: 'Special · Bounty',
      description: 'Restore Crown Royale HP and claim a treasury pouch.',
      rewardSummary: `+${crownHp} Crown HP · +${gold}g · +${exp} EXP`,
    };
  };

  const pickThreeSpecialCards = (): StageCard[] => {
    // Always include Extra Skill + Familiar/Upgrade + 1 rotating Special (Relic Awakening / Training / Blessing)
    const thirdPool: Array<() => StageCard> = [
      ...(equippedRelicsCount > 0 ? [makeRelicTemperCard] : []),
      makeTrainingCard,
      makeRoyalBlessingCard,
    ];
    const third = thirdPool[Math.floor(Math.random() * thirdPool.length)]();
    return [makeSkillBookCard(), makeRecruitCard(), third];
  };

  // === PICK 1: PATH CARDS (1 of 3 Paths) ===
  if (pickIndex === 1) {
    return pickThreePathCards();
  }

  // === PICK 2: SKILL CARDS (1 of 3 from Class + Unlocked Paths) ===
  if (pickIndex === 2) {
    return pickThreeClassAndPathSkills();
  }

  // === PICK 3: FIGHT CARDS (3 Fight Tiers) ===
  if (pickIndex === 3) {
    return [makeBattleCard('skirmish'), makeBattleCard('hunt'), makeBattleCard('boss')];
  }

  // === PICK 4: RELICS & FAMILIARS (1 of 3 Relics or Familiars) ===
  if (pickIndex === 4) {
    return pickThreeRelicsOrFamiliars();
  }

  // === PICK 5: SPECIAL REWARDS (1 of 3 Special Rewards) ===
  return pickThreeSpecialCards();
}

/**
 * After each 1v1 battle (Round 2+), player chooses to unlock +1 Passive Slot, +1 Relic Slot, or +1 Companion Slot.
 */
export function generateSlotUnlockCards(params: {
  unlockedPassiveSlots: number;
  unlockedRelicSlots: number;
  unlockedCompanionSlots: number;
  stage: number;
}): StageCard[] {
  const { unlockedPassiveSlots, unlockedRelicSlots, unlockedCompanionSlots, stage } = params;
  const canPassive = unlockedPassiveSlots < MAX_PASSIVE_SLOTS;
  const canRow3 = unlockedRelicSlots + unlockedCompanionSlots < MAX_GEAR_COMPANION_SLOTS;

  const cards: StageCard[] = [];

  if (canPassive) {
    cards.push({
      id: uid('slot-passive'),
      kind: 'slot_unlock',
      slotUnlockKind: 'passive',
      isRare: true,
      title: 'Unlock +1 Passive Slot',
      categoryLabel: `Row 2 · ${unlockedPassiveSlots}/${MAX_PASSIVE_SLOTS} Open`,
      description: 'Permanently open an additional Passive Skill slot on Row 2 of your Preparation Board.',
      rewardSummary: `${unlockedPassiveSlots} → ${unlockedPassiveSlots + 1} Active Passives`,
    });
  }

  if (canRow3 && unlockedRelicSlots < MAX_EQUIPPED_RELICS) {
    cards.push({
      id: uid('slot-relic'),
      kind: 'slot_unlock',
      slotUnlockKind: 'relic',
      isRare: true,
      title: 'Unlock +1 Relic Slot',
      categoryLabel: `Row 3 · ${unlockedRelicSlots} Relic / ${unlockedCompanionSlots} Companion`,
      description: 'Permanently open an additional Relic slot on Row 3 so you can equip another triggered Relic.',
      rewardSummary: `${unlockedRelicSlots} → ${unlockedRelicSlots + 1} Equipped Relics`,
    });
  }

  if (canRow3 && unlockedCompanionSlots < MAX_EQUIPPED_COMPANIONS) {
    cards.push({
      id: uid('slot-companion'),
      kind: 'slot_unlock',
      slotUnlockKind: 'companion',
      isRare: true,
      title: 'Unlock +1 Companion Slot',
      categoryLabel: `Row 3 · ${unlockedRelicSlots} Relic / ${unlockedCompanionSlots} Companion`,
      description: 'Permanently open an additional Companion slot on Row 3 so multiple Familiars fight beside you!',
      rewardSummary: `${unlockedCompanionSlots} → ${unlockedCompanionSlots + 1} Active Companions`,
    });
  }

  // Fallback if all slots are already unlocked in deep endless rounds
  while (cards.length < 3) {
    const gold = Math.round(50 + stage * 12);
    cards.push({
      id: uid(`slot-bonus-${cards.length}`),
      kind: 'special_reward',
      specialRewardType: 'royal_blessing',
      specialGold: gold,
      specialCrownHp: 12,
      isRare: true,
      title: 'Royal Arsenal Cache',
      categoryLabel: 'All Slots Unlocked',
      description: 'Your Preparation Board slots are maxed — claim treasury Gold and Crown HP instead.',
      rewardSummary: `+${gold}g · +12 Crown HP`,
    });
  }

  return cards.slice(0, 3);
}

/**
 * Unified Skill Card Pool (Skill Picks 1, 2, and 3 each round):
 * Draws 3 cards STRICTLY from the player's owned Paths — mixing Active Skills,
 * Passive Skills, Preparation Skills, and Ultimates into ONE unified draft!
 */
export function generateUnifiedSkillCards(params: {
  classId: HeroClassId;
  unlockedPaths: BuildPathId[];
  pathRanks?: Partial<Record<BuildPathId, number>>;
  ownedTurnCards?: Partial<Record<TurnCardId, number>>;
  ownedPassives?: Partial<Record<SkillId, number>>;
  ownedPrepSkills?: PrepSkillId[];
  ownedUltimates?: UltimateChoiceId[];
  turnSlots?: (TurnSlotEntry | null)[];
  excludedCardKeys?: string[];
}): StageCard[] {
  const {
    classId,
    unlockedPaths,
    pathRanks = {},
    ownedTurnCards = {},
    ownedPassives = {},
    ownedPrepSkills = [],
    ownedUltimates = [],
    turnSlots = [],
    excludedCardKeys = [],
  } = params;
  const excludedSet = new Set(excludedCardKeys);

  const effectivePaths: BuildPathId[] =
    unlockedPaths.length > 0 ? unlockedPaths : [CLASS_STARTING_PATH[classId]];

  const getOwnedStacks = (cardId: TurnCardId): number => {
    const lib = ownedTurnCards[cardId] ?? 0;
    if (lib > 0) return lib;
    return turnSlots.find((s) => s && s.cardId === cardId)?.stacks ?? 0;
  };

  type PoolCandidate = { key: string; bucket: 'active' | 'passive' | 'prep' | 'ult'; card: StageCard };
  const activePool: PoolCandidate[] = [];
  const passivePool: PoolCandidate[] = [];
  const prepPool: PoolCandidate[] = [];
  const ultPool: PoolCandidate[] = [];

  for (const path of effectivePaths) {
    // 1) Active Turn Cards in owned path
    const activeIds = getPathTurnCards(
      path,
      path === 'Warrior' || path === 'Thief' || (pathRanks[path] ?? 1) >= 2
    );
    for (const cardId of activeIds) {
      const def = TURN_CARD_CATALOG[cardId];
      const currentStacks = getOwnedStacks(cardId);
      if (currentStacks >= MAX_TURN_CARD_STACKS) continue;
      const targetStacks = currentStacks + 1;
      const isStackUpgrade = currentStacks > 0;
      const pathCardGain = def.highTier ? 3 : 2;
      activePool.push({
        key: `active:${cardId}`,
        bucket: 'active',
        card: {
          id: uid(`card-act-${cardId}`),
          kind: 'turn_card',
          isRare: Boolean(def.highTier || isStackUpgrade),
          title: def.name,
          categoryLabel: `${def.path} · Active · CD ${def.cooldownTurns}`,
          description: def.descriptionByStacks(targetStacks),
          rewardSummary: isStackUpgrade
            ? `UPGRADE x${currentStacks} → x${targetStacks} · +${pathCardGain} ${def.path} Cards`
            : `${def.shortTag(1)} · +${pathCardGain} ${def.path} Cards`,
          turnCardId: cardId,
          pathId: def.path,
          pathCardGain,
        },
      });
    }

    // 2) Passive Skills in owned path
    for (const skillId of getPathPassives(path)) {
      const def = SKILL_CATALOG[skillId];
      const curRank = ownedPassives[skillId] ?? 0;
      if (curRank >= def.maxRank) continue;
      const nextRank = curRank + 1;
      const pathCardGain = 2;
      passivePool.push({
        key: `passive:${skillId}`,
        bucket: 'passive',
        card: {
          id: uid(`card-pas-${skillId}`),
          kind: 'passive_skill',
          isRare: curRank > 0,
          title: def.name,
          categoryLabel: `${def.tree} · Passive · R${nextRank}`,
          description: def.descriptionByRank(nextRank),
          rewardSummary:
            curRank > 0
              ? `RANK ${curRank} → ${nextRank} · ${def.statSummary} · +${pathCardGain} ${def.tree} Cards`
              : `${def.statSummary} · +${pathCardGain} ${def.tree} Cards`,
          passiveSkillId: skillId,
          pathId: def.tree,
          pathCardGain,
        },
      });
    }

    // 3) Preparation Skills in owned path (only offer unowned preps)
    for (const prepId of getPathPrepSkills(path)) {
      if (ownedPrepSkills.includes(prepId)) continue;
      const def = PREP_SKILL_CATALOG[prepId];
      prepPool.push({
        key: `prep:${prepId}`,
        bucket: 'prep',
        card: {
          id: uid(`card-prep-${prepId}`),
          kind: 'choose_prep',
          isRare: false,
          title: def.name,
          categoryLabel: `${def.path} · Preparation`,
          description: def.description,
          rewardSummary: `${def.shortTag} · +2 ${def.path} Cards`,
          prepSkillId: prepId,
          pathId: def.path,
          pathCardGain: 2,
        },
      });
    }

    // 4) Ultimate Skills in owned path (only offer unowned ultimates)
    for (const ultId of getPathUltimates(path)) {
      if (ownedUltimates.includes(ultId)) continue;
      const def = ULTIMATE_CHOICE_CATALOG[ultId];
      ultPool.push({
        key: `ult:${ultId}`,
        bucket: 'ult',
        card: {
          id: uid(`card-ult-${ultId}`),
          kind: 'choose_ultimate',
          isRare: true,
          title: def.name,
          categoryLabel: `${def.path} · Ultimate`,
          description: def.description,
          rewardSummary: `${def.shortTag} · +2 ${def.path} Cards`,
          ultimateId: ultId,
          pathId: def.path,
          pathCardGain: 2,
        },
      });
    }
  }

  const applyDeckFilter = (pool: PoolCandidate[]): PoolCandidate[] => {
    if (excludedSet.size === 0) return pool;
    const allowed = pool.filter((c) => !excludedSet.has(c.key));
    return allowed.length > 0 ? allowed : pool;
  };

  const filteredActivePool = applyDeckFilter(activePool);
  const filteredPassivePool = applyDeckFilter(passivePool);
  const filteredPrepPool = applyDeckFilter(prepPool);
  const filteredUltPool = applyDeckFilter(ultPool);

  const shuffle = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);
  const chosen: PoolCandidate[] = [];
  const usedKeys = new Set<string>();

  const takeFrom = (pool: PoolCandidate[]) => {
    const avail = shuffle(pool).filter((c) => !usedKeys.has(c.key));
    if (avail.length === 0) return false;
    usedKeys.add(avail[0].key);
    chosen.push(avail[0]);
    return true;
  };

  // Guarantee a rewarding mix: 1 Active + 1 Passive + 1 Wildcard (Prep, Ultimate, Active, or Passive)
  takeFrom(filteredActivePool);
  takeFrom(filteredPassivePool);

  const wildcardPool: PoolCandidate[] = [
    ...filteredPrepPool,
    ...filteredUltPool,
    ...filteredActivePool,
    ...filteredPassivePool,
  ];
  // 40% chance to highlight an unowned Prep or Ultimate in Slot 3 if available
  const specialPool = [...filteredPrepPool, ...filteredUltPool];
  if (specialPool.length > 0 && Math.random() < 0.42) {
    takeFrom(specialPool);
  }
  while (chosen.length < 3 && takeFrom(wildcardPool)) {
    // filled
  }
  // Ultimate safety net if filtered pool had < 3 total candidates
  if (chosen.length < 3) {
    const fallbackAll = [...activePool, ...passivePool, ...prepPool, ...ultPool];
    while (chosen.length < 3 && takeFrom(fallbackAll)) {
      // filled
    }
  }

  return chosen.map((c) => c.card);
}

/**
 * Fight Step: Easy / Normal / Challenge — determines the Relic Rarity you pick next!
 *  - Easy Fight: Escalates from Lv 1 (+1 Lv per round: Lv 1, 2, 3, 4...) → Common Relic on win
 *  - Normal Fight: Escalates from Lv 3 (+1 Lv per round: Lv 3, 4, 5, 6...) → Rare Relic on win
 *  - Challenge Fight: Escalates from Lv 4 (+2 Lv per round: Lv 4, 6, 8, 10...) — impossible early, brutal at every stage → Epic/Legendary Relic on win
 */
export function generateFightStepCards(stage: number, _battleDifficultyTier: number): StageCard[] {
  const idx = Math.min(stage - 1, STAGE_TEMPLATES.length - 1);
  const tpl = STAGE_TEMPLATES[idx];
  const baseScale = 1 + (stage - 1) * 0.34;
  const easyWinRarity: GearRarity = stage >= 5 ? 'rare' : 'common';
  const normalWinRarity: GearRarity = stage >= 4 ? 'epic' : 'rare';
  const challengeWinRarity: GearRarity = stage >= 3 ? 'legendary' : 'epic';

  const makeTier = (
    tier: 'easy' | 'normal' | 'challenge',
    monsterLevel: number,
    winRarity: GearRarity,
    lossRarity: GearRarity,
    goldBase: number,
    mats: number
  ): StageCard => {
    const mTpl = tier === 'challenge' ? tpl.monsters[1] : tpl.monsters[0];
    const goldReward = Math.round(goldBase * baseScale);
    const d = Math.max(0, monsterLevel - 1);

    // Unified level-based combat power curve
    const hpBase = 105 + d * 42 + Math.round(Math.pow(d, 1.38) * 14);
    const atkBase = 15 + d * 5.2 + Math.round(Math.pow(d, 1.2) * 1.4);
    const armBase = 2 + Math.round(d * 1.8);

    const maxHp =
      tier === 'challenge'
        ? Math.round(hpBase * 1.35)
        : tier === 'normal'
          ? Math.round(hpBase * 1.0)
          : Math.round(hpBase * 0.95);
    const atk =
      tier === 'challenge'
        ? Math.round(atkBase * 1.22)
        : tier === 'normal'
          ? Math.round(atkBase * 0.98)
          : Math.round(atkBase * 0.92);
    const def = tier === 'challenge' ? armBase + 3 : armBase;
    const spd =
      tier === 'challenge'
        ? monsterLevel >= 8
          ? 3
          : 2
        : monsterLevel >= 5
          ? 2
          : 1;
    const crit =
      tier === 'challenge'
        ? Math.min(5, Math.floor(monsterLevel / 2) + 1)
        : tier === 'normal'
          ? monsterLevel >= 4
            ? 2
            : 1
          : 0;

    const tierTitle = `Lv ${monsterLevel} · ${mTpl.name}`;

    return {
      id: uid(`fight-${tier}`),
      kind: 'battle',
      fightTier: tier,
      isRare: tier === 'challenge',
      title: tierTitle,
      categoryLabel:
        tier === 'easy'
          ? `Easy Fight · Lv ${monsterLevel}`
          : tier === 'normal'
            ? `Normal Fight · Lv ${monsterLevel}`
            : `Challenge Boss · Lv ${monsterLevel}`,
      description:
        tier === 'easy'
          ? `Lv ${monsterLevel} foe (+1 Lv/round). Safer fight for ${winRarity.toUpperCase()} spoils. Losing drops Trash Scrap.`
          : tier === 'normal'
            ? `Lv ${monsterLevel} veteran (+1 Lv/round). Higher-grade ${winRarity.toUpperCase()} Relics & stronger Companions.`
            : `Lv ${monsterLevel} boss (+2 Lv/round). Brutal fight — grants ${winRarity.toUpperCase()} Relics & Rank 2 Elite Companions!`,
      rewardSummary:
        tier === 'challenge'
          ? `Win → ${winRarity.toUpperCase()} Relic / R2 Ally · +${goldReward}g · +${mats}M`
          : `Win → ${winRarity.toUpperCase()} Relic${tier === 'normal' ? ' / Ally' : ''} · +${goldReward}g${mats > 0 ? ` · +${mats}M` : ''}`,
      monsterStats: {
        name: tierTitle,
        archetype: mTpl.archetype,
        level: monsterLevel,
        fightTier: tier,
        rewardRarity: winRarity,
        lossRewardRarity: lossRarity,
        maxHp,
        atk,
        def,
        spd,
        crit,
        expReward: 0,
        goldReward,
        materialsReward: mats,
        bonusRelicOnWin: false,
      },
    };
  };

  const easyLevel = Math.max(1, stage);
  const normalLevel = 3 + (stage - 1);
  const challengeLevel = 4 + (stage - 1) * 2;

  return [
    makeTier('easy', easyLevel, easyWinRarity, 'common', 26, 1),
    makeTier('normal', normalLevel, normalWinRarity, 'common', 38, 2),
    makeTier('challenge', challengeLevel, challengeWinRarity, 'common', 58, 4),
  ];
}

/**
 * Relic & Companion Reward Step after the NPC Fight:
 * - DEFEAT: 3 Trashy Cracked Scrap Relics (weak stats, no combat trigger — worst quality spoils!)
 * - EASY WIN: Common (or late Rare) Relics + 45% chance of Rank 1 Companion
 * - NORMAL WIN: Rare (or late Epic) Relics + 65% chance of Rank 1–2 Companion
 * - CHALLENGE WIN: Epic/Legendary Relics + guaranteed Elite Rank 2 (or +2 Rank) Companion!
 */
export function generateRelicRewardCards(
  stage: number,
  rarity: GearRarity,
  ownedCompanions: PlayerCompanion[] = [],
  fightOutcome: 'win' | 'loss' = 'win',
  fightTier: 'easy' | 'normal' | 'challenge' = 'normal'
): StageCard[] {
  if (fightOutcome === 'loss') {
    const shuffledIndices = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5).slice(0, 3);
    return shuffledIndices.map((tplIdx) => {
      const trash = generateTrashRelicItem(stage, tplIdx);
      return {
        id: uid('reward-trash'),
        kind: 'relic_vault',
        isRare: false,
        title: trash.name,
        categoryLabel: 'DEFEAT SCRAP · TRASH RELIC',
        description: trash.triggerText,
        rewardSummary: `TRASH · ${formatBonusLine(trash.bonus)}`,
        offeredRelic: trash,
      };
    });
  }

  const usedTriggers: RelicTriggerId[] = [];

  const makeExactRelic = (): StageCard => {
    const pool = ALL_RELIC_TRIGGER_IDS.filter((id) => !usedTriggers.includes(id));
    const trigger = pool[Math.floor(Math.random() * pool.length)] ?? ALL_RELIC_TRIGGER_IDS[0];
    usedTriggers.push(trigger);
    const relic = generateRelicItem(stage, rarity, undefined, trigger);
    return {
      id: uid('reward-relic'),
      kind: 'relic_vault',
      isRare: rarity === 'epic' || rarity === 'legendary',
      title: relic.name,
      categoryLabel: `${rarity.toUpperCase()} · ${relic.affinityPath} Relic`,
      description: `${relic.triggerTag}: ${relic.triggerText}`,
      rewardSummary: `${rarity.toUpperCase()} · ${formatBonusLine(relic.bonus)}`,
      offeredRelic: relic,
    };
  };

  const r1 = makeExactRelic();
  const r2 = makeExactRelic();

  const companionChance =
    fightTier === 'challenge' ? 1.0 : fightTier === 'normal' ? 0.68 : 0.45;

  if (Math.random() < companionChance) {
    const unowned = ALL_COMPANION_IDS.filter(
      (cid) => !ownedCompanions.some((oc) => oc.id === cid)
    );
    const pickPool = unowned.length > 0 && Math.random() < 0.65 ? unowned : ALL_COMPANION_IDS;
    const companionId = pickPool[Math.floor(Math.random() * pickPool.length)] ?? ALL_COMPANION_IDS[0];
    const existing = ownedCompanions.find((c) => c.id === companionId);
    const def = COMPANION_CATALOG[companionId];

    const startRankForTier =
      fightTier === 'challenge'
        ? rarity === 'legendary' && stage >= 5
          ? 3
          : 2
        : fightTier === 'normal' && (rarity === 'epic' || stage >= 5)
          ? 2
          : 1;
    const rankStep = fightTier === 'challenge' ? 2 : 1;
    const targetRank = existing
      ? Math.min(3, existing.rank + rankStep)
      : startRankForTier;

    return [
      r1,
      r2,
      {
        id: uid('reward-comp'),
        kind: 'recruit',
        isRare: fightTier === 'challenge' || rarity === 'epic' || rarity === 'legendary',
        title: existing ? `Upgrade ${def.name}` : fightTier === 'challenge' ? `Elite ${def.name}` : def.name,
        categoryLabel: existing
          ? `${fightTier === 'challenge' ? 'ELITE ' : ''}Companion · Rank ${existing.rank} → ${targetRank}`
          : `${fightTier === 'challenge' ? 'ELITE ' : ''}Companion · ${def.role}`,
        description: def.descriptionByRank(targetRank),
        rewardSummary: existing
          ? `Rank ${targetRank} Companion`
          : `Starts Rank ${targetRank} · Every ${def.cooldownTurns} Turns`,
        companionId,
        companionRankGrant: targetRank,
      },
    ];
  }

  return [r1, r2, makeExactRelic()];
}

/**
 * Shop Stage — Segment 1 of 2: Choose Your Town Trip (3 Categories).
 * 1) Go Shopping (spend Gold & Materials)
 * 2) Go Scrapping (sell, salvage, or transmute current resources)
 * 3) Go Gambling (risk Gold, Relics, Materials, or HP for huge rewards)
 */
export function generateShopTripChoices(stage: number): StageCard[] {
  const mkId = (slug: string) => `${stage}-trip-${slug}-${Math.random().toString(36).slice(2, 6)}`;

  return [
    {
      id: mkId('shopping'),
      kind: 'shop_trip',
      shopTripCategory: 'shopping',
      title: 'Go Shopping',
      categoryLabel: 'Trip 1/2 · Spend',
      isRare: false,
      description:
        'Spend Gold and Forge Materials on curated Relics, Path Skills, Companions, or Master Forge upgrades.',
      rewardSummary: '3 Places: Caravan · Academy · Forge',
    },
    {
      id: mkId('scrapping'),
      kind: 'shop_trip',
      shopTripCategory: 'scrapping',
      title: 'Go Scrapping',
      categoryLabel: 'Trip 1/2 · Salvage',
      isRare: false,
      description:
        'Sell or recycle Relics, Materials, and unplaced Skills for bonus Gold, Materials, or Skill Transmutation.',
      rewardSummary: '3 Places: Salvage · Crucible · Pawn',
    },
    {
      id: mkId('gambling'),
      kind: 'shop_trip',
      shopTripCategory: 'gambling',
      title: 'Go Gambling',
      categoryLabel: 'Trip 1/2 · Wager',
      isRare: true,
      description:
        'Risk your Gold, Relics, Forge Materials, or Crown HP for Epic/Legendary upgrades and jackpots.',
      rewardSummary: '3 Places: Altar · Roulette · Dice Pit',
    },
  ];
}

/**
 * Shop Stage — Segment 2 of 2: Choose 1 of 3 Destinations inside the chosen Trip (9 total options).
 */
export function generateShoppingCardChoices(
  stage: number,
  trip: ShopTripCategory = 'shopping'
): StageCard[] {
  const mkId = (slug: string) => `${stage}-shop-${slug}-${Math.random().toString(36).slice(2, 6)}`;

  if (trip === 'scrapping') {
    return [
      {
        id: mkId('salvage'),
        kind: 'scrap_station',
        shopTripCategory: 'scrapping',
        shopDestinationId: 'salvage_yard',
        title: 'Salvage Yard',
        categoryLabel: 'Scrapping · +50% Yield',
        isRare: false,
        description:
          'Break down Relics for +50% bonus Forge Materials & Gold, or liquidate spare Materials into Gold.',
        rewardSummary: '+50% Relic Scrap · Sell Materials',
      },
      {
        id: mkId('crucible'),
        kind: 'scrap_station',
        shopTripCategory: 'scrapping',
        shopDestinationId: 'alchemist_crucible',
        title: "Alchemist's Crucible",
        categoryLabel: 'Scrapping · Skills',
        isRare: true,
        description:
          'Transmute 3 unplaced Skills into 1 brand-new Skill (free), or disenchant spare Skills for Gold + Materials.',
        rewardSummary: '3 Skills → 1 New · Disenchant',
      },
      {
        id: mkId('pawn'),
        kind: 'scrap_station',
        shopTripCategory: 'scrapping',
        shopDestinationId: 'pawn_broker',
        title: 'Pawn Broker',
        categoryLabel: 'Scrapping · Cash Out',
        isRare: false,
        description:
          'Cash out Relics for 2.2× Gold, sell Materials or unplaced Skills for Gold, or pawn Crown HP for instant Gold.',
        rewardSummary: '2.2× Gold Sales · Blood Pawn',
      },
    ];
  }

  if (trip === 'gambling') {
    return [
      {
        id: mkId('altar'),
        kind: 'gamble_shrine',
        shopTripCategory: 'gambling',
        shopDestinationId: 'fortune_altar',
        title: 'Fortune Gold Altar',
        categoryLabel: 'Gambling · Gold',
        isRare: false,
        description:
          'Wager Gold on the altar for Rare, Epic, or Legendary Relics and Familiars. Wager 40g+ for zero bust risk.',
        rewardSummary: 'Bet Gold · 40g+ = 0% Bust',
      },
      {
        id: mkId('roulette'),
        kind: 'gamble_shrine',
        shopTripCategory: 'gambling',
        shopDestinationId: 'relic_roulette',
        title: 'Relic Roulette',
        categoryLabel: 'Gambling · Relic',
        isRare: true,
        description:
          'Spin an existing Relic: 60% chance to Ascend Rarity (+2 on Jackpot!), 20% Reforge +25g, 20% Shatter.',
        rewardSummary: 'Bet Relic · Evolve +1 Rarity',
      },
      {
        id: mkId('dice'),
        kind: 'gamble_shrine',
        shopTripCategory: 'gambling',
        shopDestinationId: 'cursed_dice_pit',
        title: 'Cursed Dice Pit',
        categoryLabel: 'Gambling · High Stakes',
        isRare: true,
        description:
          'Roll 2d6 wagering Forge Materials (2×–3× Mats & Relic jackpot) or 10 Crown HP for massive Gold & loot.',
        rewardSummary: 'Bet Mats or HP · 2d6 Jackpot',
      },
    ];
  }

  // Default: Go Shopping (3 places to spend Gold & Forge Materials)
  return [
    {
      id: mkId('caravan'),
      kind: 'merchant_shop',
      shopTripCategory: 'shopping',
      shopDestinationId: 'marketplace_caravan',
      title: 'Marketplace Caravan',
      categoryLabel: 'Shopping · Goods',
      isRare: false,
      description:
        'Spend Gold on curated Relics, Companion Contracts, War Tonics, Forge Crates, or Crown Salve.',
      rewardSummary: 'Pick 1 Item · Relics & Tonics',
    },
    {
      id: mkId('academy'),
      kind: 'merchant_shop',
      shopTripCategory: 'shopping',
      shopDestinationId: 'arcane_academy',
      title: 'Arcane Academy',
      categoryLabel: 'Shopping · Skills',
      isRare: true,
      description:
        'Spend Gold to learn or stack Active Skills, Passive Tomes from your Paths, Companions, or Grandmaster Drills.',
      rewardSummary: 'Buy Path Skills & Training',
    },
    {
      id: mkId('forge'),
      kind: 'blacksmith_forge',
      shopTripCategory: 'shopping',
      shopDestinationId: 'master_forge',
      title: 'Master Forge',
      categoryLabel: 'Shopping · Craft',
      isRare: false,
      description:
        'Spend Forge Materials and Gold to craft Rare+/Epic+ Relics, temper gear levels, or fuse matching Relics.',
      rewardSummary: 'Craft · Temper · Merge',
    },
  ];
}

export function formatBonusLine(bonus: GearBonus): string {
  const parts: string[] = [];
  if (bonus.maxHp) parts.push(`+${bonus.maxHp} HP`);
  if (bonus.atk) parts.push(`+${bonus.atk} ATK`);
  if (bonus.def) parts.push(`+${bonus.def} ARM`);
  if (bonus.spd) parts.push(`+${bonus.spd} SPD`);
  if (bonus.ultRegen) parts.push(`+${bonus.ultRegen} ULT/t`);
  if (bonus.crit) parts.push(`+${bonus.crit} CRIT`);
  if (bonus.lifesteal) parts.push(`+${bonus.lifesteal} Drain`);
  return parts.join(' · ');
}
