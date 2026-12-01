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
  PlayerBuildProfile,
  PlayerCompanion,
  PlayerSkill,
  RelicCategory,
  RelicItem,
  ShopItemOffer,
  SkillDefinition,
  SkillId,
  SkillTree,
  StageCard,
  StageThemeConfig,
  SynergyDefinition,
} from './gameTypes';

export const MAX_PICKS_PER_STAGE = 5;
export const MAX_EQUIPPED_RELICS = 3;
export const MAX_RELIC_BAG = 9;
export const STARTING_ROYALE_HP = 100;
export const STARTING_GOLD = 60;
export const MAX_MANA = 100;

/**
 * 6 Clear Build Paths ordered around a perfectly symmetrical Rock-Paper-Scissors Hexagon:
 * Each path beats the next 2 clockwise and is weak to the previous 2 counter-clockwise.
 * Juggernaut > Flurry, Executioner
 * Flurry > Executioner, Beastmaster
 * Executioner > Beastmaster, Artificer
 * Beastmaster > Artificer, Occultist
 * Artificer > Occultist, Juggernaut
 * Occultist > Juggernaut, Flurry
 */
export const ALL_SKILL_TREES: BuildPathId[] = [
  'Juggernaut',
  'Flurry',
  'Executioner',
  'Beastmaster',
  'Artificer',
  'Occultist',
];

export const BUILD_PATH_META: Record<BuildPathId, BuildPathMeta> = {
  Juggernaut: {
    id: 'Juggernaut',
    shortRole: 'Tank · Thorns · Vengeance',
    summary:
      'Stacks Armor, Shields, and HP. Reflects hit-back Thorns damage and grows stronger every time it is struck.',
    counters: ['Flurry', 'Executioner'],
    weakTo: ['Artificer', 'Occultist'],
    evenVs: 'Beastmaster',
    whyStrong: 'Thorns shreds rapid Flurry hits; Shields & Armor absorb Executioner crit bursts.',
    whyWeak: 'Occultist true %HP curses ignore Armor; Artificer Relic penetration shatters bulwarks.',
  },
  Flurry: {
    id: 'Flurry',
    shortRole: 'Atk Speed · On-Hit',
    summary:
      'Blistering attack speed with rapid on-hit shock procs, stacking armor shred, and multi-strike volleys.',
    counters: ['Executioner', 'Beastmaster'],
    weakTo: ['Juggernaut', 'Occultist'],
    evenVs: 'Artificer',
    whyStrong: 'Rapid procs out-tempo fragile Executioners & burst Beastmasters before familiars scale.',
    whyWeak: 'Juggernaut Thorns punishes every fast hit; Occultist lifesteal curses out-sustain chip damage.',
  },
  Executioner: {
    id: 'Executioner',
    shortRole: 'Massive Crit Burst',
    summary:
      'Devastating Critical Strikes (2.05x–2.5x damage), armor piercing, and lethal low-HP Guillotine executes.',
    counters: ['Beastmaster', 'Artificer'],
    weakTo: ['Juggernaut', 'Flurry'],
    evenVs: 'Occultist',
    whyStrong: 'Mega-crits delete Beastmasters before pets snowball & smash Artificer stat-stackers.',
    whyWeak: 'Juggernaut shields soak fatal burst; Flurry chills & interrupts glass-cannon rhythm.',
  },
  Beastmaster: {
    id: 'Beastmaster',
    shortRole: 'Companion Mastery',
    summary:
      'Supercharges your Battle Familiar (+power, faster cooldown, double strikes) and summons a Spirit Wolf if solo.',
    counters: ['Artificer', 'Occultist'],
    weakTo: ['Flurry', 'Executioner'],
    evenVs: 'Juggernaut',
    whyStrong: 'Dual-unit familiar pressure overwhelms Artificers & bypasses Occultist anti-heal curses.',
    whyWeak: 'Flurry & Executioner rush down the hero before the empowered familiar snowballs.',
  },
  Artificer: {
    id: 'Artificer',
    shortRole: 'Relic Mastery',
    summary:
      'Amplifies ALL Equipped Relics (+25% to +85% bonus stats) and unleashes Relic Overcharge blasts scaling with gear.',
    counters: ['Occultist', 'Juggernaut'],
    weakTo: ['Executioner', 'Beastmaster'],
    evenVs: 'Flurry',
    whyStrong: 'Relic Overcharge shatters Juggernaut armor & Relic wards outlast Occultist drain.',
    whyWeak: 'Executioner mega-crits pierce raw stat leads; Beastmaster dual-unit pressure breaks wards.',
  },
  Occultist: {
    id: 'Occultist',
    shortRole: 'Drain · Curse · DoT',
    summary:
      'Applies true %Max HP Blight Curses (Burn + Poison), cuts enemy healing by 35%, and siphons life via Void Harvest.',
    counters: ['Juggernaut', 'Flurry'],
    weakTo: ['Beastmaster', 'Artificer'],
    evenVs: 'Executioner',
    whyStrong: 'True %HP curses melt Juggernaut Armor; Lifesteal & anti-heal out-sustain Flurry strikes.',
    whyWeak: 'Beastmaster familiars ignore curses; Artificer Relic wards & bursts break sustain.',
  },
};

export const HERO_CLASSES: Record<HeroClassId, HeroClassDefinition> = {
  vanguard: {
    id: 'vanguard',
    name: 'Vanguard',
    role: 'Armored Bastion',
    tagline: 'High health and plate armor with shielding Sunbreaker Ultimates.',
    ultimateName: 'Sunbreaker Cataclysm',
    ultimateDescription:
      'At 100 Mana: Slams the ground for 48 + 135% ATK damage and raises a 50 + 130% DEF Shield.',
    baseStats: {
      maxHp: 175,
      atk: 18,
      def: 11,
      spd: 0.9,
      crit: 8,
      lifesteal: 0,
    },
    growthPerLevel: {
      maxHp: 22,
      atk: 3.0,
      def: 1.8,
      spd: 0.02,
    },
  },
  shadowblade: {
    id: 'shadowblade',
    name: 'Shadowblade',
    role: 'Swift Assassin',
    tagline: 'Fast attack speed and deadly armor-piercing Eclipse Ultimates.',
    ultimateName: 'Eclipse Severance',
    ultimateDescription:
      'At 100 Mana: Shadow-blinks for a guaranteed 2.15x Critical Strike ignoring 55% enemy DEF.',
    baseStats: {
      maxHp: 138,
      atk: 21,
      def: 5,
      spd: 1.18,
      crit: 22,
      lifesteal: 5,
    },
    growthPerLevel: {
      maxHp: 17,
      atk: 3.7,
      def: 1.1,
      spd: 0.04,
    },
  },
  pyromancer: {
    id: 'pyromancer',
    name: 'Pyromancer',
    role: 'Ember Battlemage',
    tagline: 'High arcane power with true-damage Solar Supernova Ultimates.',
    ultimateName: 'Solar Supernova',
    ultimateDescription:
      'At 100 Mana: Calls a flame pillar for 50 + 145% ATK true fire damage and 2 Burn stacks.',
    baseStats: {
      maxHp: 130,
      atk: 25,
      def: 4,
      spd: 1.0,
      crit: 14,
      lifesteal: 0,
    },
    growthPerLevel: {
      maxHp: 16,
      atk: 4.3,
      def: 1.0,
      spd: 0.03,
    },
  },
  warden: {
    id: 'warden',
    name: 'Warden',
    role: 'Precision Hunter',
    tagline: 'Sustained lifesteal combat with Crimson Storm Volley Ultimates.',
    ultimateName: 'Crimson Storm Volley',
    ultimateDescription:
      'At 100 Mana: Fires spirit arrows for 44 + 130% ATK damage and heals 50% of damage dealt.',
    baseStats: {
      maxHp: 152,
      atk: 20,
      def: 7,
      spd: 1.08,
      crit: 15,
      lifesteal: 12,
    },
    growthPerLevel: {
      maxHp: 19,
      atk: 3.4,
      def: 1.4,
      spd: 0.03,
    },
  },
  necromancer: {
    id: 'necromancer',
    name: 'Necromancer',
    role: 'Soul Harvester',
    tagline: 'Drains enemy life force with void scythe bolts and devastating Soul Harvest Ultimates.',
    ultimateName: 'Abyssal Soul Harvest',
    ultimateDescription:
      'At 100 Mana: Reaps the foe for 46 + 140% ATK true void damage and heals 45% of damage dealt.',
    baseStats: {
      maxHp: 146,
      atk: 22,
      def: 6,
      spd: 1.02,
      crit: 12,
      lifesteal: 9,
    },
    growthPerLevel: {
      maxHp: 18,
      atk: 3.8,
      def: 1.3,
      spd: 0.025,
    },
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
 * 4 Distinct Battle Recruits / Familiars (max 1 active companion, up to Rank 3)
 */
export const COMPANION_CATALOG: Record<CompanionId, CompanionDefinition> = {
  ember_fox: {
    id: 'ember_fox',
    name: 'Ember Fox',
    role: 'Flame Familiar',
    theme: 'Flame',
    cooldownSec: 2.6,
    descriptionByRank: (r) =>
      `Every 2.6s: Fires a scorching ember bolt for ${14 + r * 10} fire damage and applies Burn.`,
  },
  frost_owl: {
    id: 'frost_owl',
    name: 'Frost Owl',
    role: 'Frost Familiar',
    theme: 'Frost',
    cooldownSec: 3.0,
    descriptionByRank: (r) =>
      `Every 3.0s: Swoops with freezing wind for ${12 + r * 8} dmg, Chills enemy, and grants +${12 + r * 8} Shield.`,
  },
  iron_hound: {
    id: 'iron_hound',
    name: 'Iron Hound',
    role: 'Steel Recruit',
    theme: 'Steel',
    cooldownSec: 2.4,
    descriptionByRank: (r) =>
      `Every 2.4s: Lunges for ${16 + r * 10} piercing damage (ignores 40% DEF) and restores +7 Mana.`,
  },
  sun_sprite: {
    id: 'sun_sprite',
    name: 'Sun Sprite',
    role: 'Radiant Familiar',
    theme: 'Light',
    cooldownSec: 2.8,
    descriptionByRank: (r) =>
      `Every 2.8s: Restores +${16 + r * 11} Hero HP and channels +${14 + r * 5} Mana toward your Ultimate.`,
  },
};

export const ALL_COMPANION_IDS = Object.keys(COMPANION_CATALOG) as CompanionId[];

/**
 * 12 Focused Skills across 6 Clear Build Paths:
 * Juggernaut (Tank/Thorns/Vengeance), Flurry (Atk Speed/On-Hit), Executioner (Massive Crit),
 * Beastmaster (Companion Mastery), Artificer (Relic Mastery), Occultist (Curse/Drain/DoT).
 * Each path has 1 Passive + 1 Cooldown Active -> 6 Path Masteries + 15 Cross-Path Combos = 21 Combos!
 */
export const SKILL_CATALOG: Record<SkillId, SkillDefinition> = {
  juggernaut_passive: {
    id: 'juggernaut_passive',
    name: 'Spiteful Thorns',
    tree: 'Juggernaut',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 40, def: 5 },
    statSummary: '+40 HP · +5 DEF',
    descriptionByRank: (r) =>
      `Passive: Start with ${28 + r * 18} Shield. Taking hero hits reflects ${10 + r * 6} + 35% DEF Thorns dmg & stacks Vengeance (+${2 + r} ATK & +2 DEF per hit taken, up to 8 stacks).`,
    preferredClasses: ['vanguard', 'warden'],
  },
  juggernaut_active: {
    id: 'juggernaut_active',
    name: 'Aegis Bulwark',
    tree: 'Juggernaut',
    kind: 'active',
    cooldownSec: 3.5,
    maxRank: 3,
    statBonus: { maxHp: 28, def: 4 },
    statSummary: '+28 HP · +4 DEF',
    descriptionByRank: (r) =>
      `Active (3.5s CD): Raises a ${28 + r * 16} + 75% DEF Shield, slams enemy for ${16 + r * 10} + 95% DEF dmg & empowers next Thorns reflect by +50%.`,
    preferredClasses: ['vanguard', 'necromancer'],
  },
  flurry_passive: {
    id: 'flurry_passive',
    name: 'Tempest Strikes',
    tree: 'Flurry',
    kind: 'passive',
    maxRank: 3,
    statBonus: { spd: 0.18, atk: 4 },
    statSummary: '+0.18 SPD · +4 ATK',
    descriptionByRank: (r) =>
      `Passive: Every 2nd strike triggers an On-Hit Gale Shock for ${15 + r * 10} true dmg, shreds 8% enemy DEF (up to 40%), and restores +7 Mana.`,
    preferredClasses: ['shadowblade', 'warden'],
  },
  flurry_active: {
    id: 'flurry_active',
    name: 'Phantom Volley',
    tree: 'Flurry',
    kind: 'active',
    cooldownSec: 3.1,
    maxRank: 3,
    statBonus: { spd: 0.14, atk: 5 },
    statSummary: '+0.14 SPD · +5 ATK',
    descriptionByRank: (r) =>
      `Active (3.1s CD): Unleashes 3 rapid on-hit strikes (${10 + r * 6} + 36% ATK each), Chilling enemy (-18% SPD) & granting +14 Mana.`,
    preferredClasses: ['shadowblade', 'pyromancer', 'warden'],
  },
  executioner_passive: {
    id: 'executioner_passive',
    name: 'Lethal Precision',
    tree: 'Executioner',
    kind: 'passive',
    maxRank: 3,
    statBonus: { crit: 14, atk: 6 },
    statSummary: '+14% CRIT · +6 ATK',
    descriptionByRank: (r) =>
      `Passive: Boosts Critical Hit damage from 1.55x to ${(2.05 + r * 0.15).toFixed(2)}x and Crits ignore 30% of enemy DEF.`,
    preferredClasses: ['shadowblade', 'pyromancer'],
  },
  executioner_active: {
    id: 'executioner_active',
    name: 'Guillotine Strike',
    tree: 'Executioner',
    kind: 'active',
    cooldownSec: 3.4,
    maxRank: 3,
    statBonus: { crit: 10, atk: 7 },
    statSummary: '+10% CRIT · +7 ATK',
    descriptionByRank: (r) =>
      `Active (3.4s CD): Guaranteed armor-piercing Crit for ${22 + r * 14} + 110% ATK dmg (+25% Execute bonus vs foes under 50% HP).`,
    preferredClasses: ['shadowblade', 'vanguard', 'pyromancer'],
  },
  beastmaster_passive: {
    id: 'beastmaster_passive',
    name: 'Alpha Bond',
    tree: 'Beastmaster',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 26, atk: 4 },
    statSummary: '+26 HP · +4 ATK',
    descriptionByRank: (r) =>
      `Passive: Empowers your Familiar (+${40 + r * 25}% Power, 25% faster cooldown) and summons a loyal Spirit Wolf if you have no Familiar yet.`,
    preferredClasses: ['warden', 'necromancer'],
  },
  beastmaster_active: {
    id: 'beastmaster_active',
    name: 'Primal Command',
    tree: 'Beastmaster',
    kind: 'active',
    cooldownSec: 3.3,
    maxRank: 3,
    statBonus: { maxHp: 22, spd: 0.08, atk: 4 },
    statSummary: '+22 HP · +4 ATK · +0.08 SPD',
    descriptionByRank: (r) =>
      `Active (3.3s CD): Commands your Familiar to unleash an Empowered Double Strike (+${45 + r * 15}% power) & restores +14 Hero Mana.`,
    preferredClasses: ['warden', 'vanguard', 'necromancer'],
  },
  artificer_passive: {
    id: 'artificer_passive',
    name: 'Masterwork Resonance',
    tree: 'Artificer',
    kind: 'passive',
    maxRank: 3,
    statBonus: { maxHp: 20, def: 3, atk: 3 },
    statSummary: '+20 HP · +3 ATK · +3 DEF + Relic Amp',
    descriptionByRank: (r) =>
      `Passive: Amplifies ALL Equipped Relic stats by +${25 + r * 15}% and starts battle with a Relic Ward Shield (${14 + r * 8} per Equipped Relic + upgrade tier).`,
    preferredClasses: ['vanguard', 'pyromancer'],
  },
  artificer_active: {
    id: 'artificer_active',
    name: 'Relic Overcharge',
    tree: 'Artificer',
    kind: 'active',
    cooldownSec: 3.5,
    maxRank: 3,
    statBonus: { atk: 5, def: 3 },
    statSummary: '+5 ATK · +3 DEF',
    descriptionByRank: (r) =>
      `Active (3.5s CD): Channels your Equipped Relics for ${20 + r * 12} + 22% of total Relic Power Score piercing dmg (ignores 40% DEF) & +15 Mana.`,
    preferredClasses: ['pyromancer', 'vanguard', 'warden'],
  },
  occultist_passive: {
    id: 'occultist_passive',
    name: 'Soul Blight',
    tree: 'Occultist',
    kind: 'passive',
    maxRank: 3,
    statBonus: { atk: 5, lifesteal: 8 },
    statSummary: '+5 ATK · +8% LS',
    descriptionByRank: (r) =>
      `Passive: Attacks apply Blighted Curse (up to 5 stacks), dealing ${7 + r * 4} + 2.4% Enemy Max HP true dmg every 1.4s & cutting enemy healing by 35%.`,
    preferredClasses: ['necromancer', 'pyromancer'],
  },
  occultist_active: {
    id: 'occultist_active',
    name: 'Void Harvest',
    tree: 'Occultist',
    kind: 'active',
    cooldownSec: 3.6,
    maxRank: 3,
    statBonus: { atk: 6, lifesteal: 5 },
    statSummary: '+6 ATK · +5% LS',
    descriptionByRank: (r) =>
      `Active (3.6s CD): Tears a void rift for ${18 + r * 12} + 75% ATK (+11 per Curse stack) true damage, healing for 45% of dmg dealt & +14 Mana.`,
    preferredClasses: ['necromancer', 'warden'],
  },
};

export const ALL_SKILL_IDS = Object.keys(SKILL_CATALOG) as SkillId[];

export const TREE_SYNERGIES: Record<BuildPathId, SynergyDefinition> = {
  Juggernaut: {
    id: 'syn_juggernaut',
    name: 'Unbreakable Fortress',
    kind: 'tree_synergy',
    trees: ['Juggernaut'],
    description: '2 Juggernaut: Thorns deals +60% dmg, Vengeance caps at 12 stacks, & Aegis Bulwark heals 14% missing HP.',
  },
  Flurry: {
    id: 'syn_flurry',
    name: 'Hypervelocity',
    kind: 'tree_synergy',
    trees: ['Flurry'],
    description: '2 Flurry: On-Hit Gale Shock fires on EVERY attack after 4 hits, & Phantom Volley fires 4 strikes!',
  },
  Executioner: {
    id: 'syn_executioner',
    name: 'Deathblow Sovereign',
    kind: 'tree_synergy',
    trees: ['Executioner'],
    description: '2 Executioner: +14% bonus Crit Chance & every Critical Hit triggers a +24 true Crimson Follow-up Slash.',
  },
  Beastmaster: {
    id: 'syn_beastmaster',
    name: 'Pack Sovereign',
    kind: 'tree_synergy',
    trees: ['Beastmaster'],
    description: '2 Beastmaster: Familiar gains +1 effective Rank, ignores 40% DEF & enemy Thorns, and heals Hero for 25% of its dmg.',
  },
  Artificer: {
    id: 'syn_artificer',
    name: 'Sovereign Armory',
    kind: 'tree_synergy',
    trees: ['Artificer'],
    description: '2 Artificer: +30% EXTRA Equipped Relic stat amplification & Relic Overcharge detonates TWICE!',
  },
  Occultist: {
    id: 'syn_occultist',
    name: 'Abyssal Eclipse',
    kind: 'tree_synergy',
    trees: ['Occultist'],
    description: '2 Occultist: Curse caps at 7 stacks, every Curse tick heals Hero for 35% dmg, & Void Harvest adds +22 true dmg.',
  },
};

export const CROSS_COMBOS: SynergyDefinition[] = [
  {
    id: 'combo_spiked_tempest',
    name: 'Spiked Tempest',
    kind: 'cross_combo',
    trees: ['Juggernaut', 'Flurry'],
    description: 'Juggernaut + Flurry: Thorns reflects zap the attacker for +16 true shock dmg & +6 Mana.',
  },
  {
    id: 'combo_juggernaut_cleave',
    name: 'Juggernaut Cleave',
    kind: 'cross_combo',
    trees: ['Juggernaut', 'Executioner'],
    description: 'Juggernaut + Executioner: Crits grant +22 Shield; Shielded strikes deal +20 bonus piercing dmg.',
  },
  {
    id: 'combo_guardian_pack',
    name: 'Guardian Pack',
    kind: 'cross_combo',
    trees: ['Juggernaut', 'Beastmaster'],
    description: 'Juggernaut + Beastmaster: Familiar grants Hero +18 Shield per action & adds 50% of Hero DEF as bonus dmg.',
  },
  {
    id: 'combo_runeforged_bastion',
    name: 'Runeforged Bastion',
    kind: 'cross_combo',
    trees: ['Juggernaut', 'Artificer'],
    description: 'Juggernaut + Artificer: Each Equipped Relic boosts Thorns by +20% and grants +16 Starting Shield.',
  },
  {
    id: 'combo_cursed_iron',
    name: 'Cursed Iron',
    kind: 'cross_combo',
    trees: ['Juggernaut', 'Occultist'],
    description: 'Juggernaut + Occultist: Thorns reflects apply Blighted Curse & heal Hero for 35% of reflected damage.',
  },
  {
    id: 'combo_razor_blitz',
    name: 'Razor Blitz',
    kind: 'cross_combo',
    trees: ['Flurry', 'Executioner'],
    description: 'Flurry + Executioner: Every 3rd Hero strike is a Guaranteed Crit with +18 true shock burst!',
  },
  {
    id: 'combo_frenzied_hunt',
    name: 'Frenzied Hunt',
    kind: 'cross_combo',
    trees: ['Flurry', 'Beastmaster'],
    description: 'Flurry + Beastmaster: Every 3rd Hero attack commands an immediate free Familiar bonus strike!',
  },
  {
    id: 'combo_clockwork_overdrive',
    name: 'Clockwork Overdrive',
    kind: 'cross_combo',
    trees: ['Flurry', 'Artificer'],
    description: 'Flurry + Artificer: On-Hit shocks add +12% of Equipped Relic Power Score as true dmg & +5 Mana.',
  },
  {
    id: 'combo_venomous_flurry',
    name: 'Venomous Flurry',
    kind: 'cross_combo',
    trees: ['Flurry', 'Occultist'],
    description: 'Flurry + Occultist: On-Hit procs apply Blighted Curse & detonate stacks every 4.2s for 12 true dmg each.',
  },
  {
    id: 'combo_predators_mark',
    name: "Predator's Mark",
    kind: 'cross_combo',
    trees: ['Executioner', 'Beastmaster'],
    description: 'Executioner + Beastmaster: Hero Crits mark enemy so Familiar strikes deal +70% Critical Damage!',
  },
  {
    id: 'combo_gilded_execution',
    name: 'Gilded Execution',
    kind: 'cross_combo',
    trees: ['Executioner', 'Artificer'],
    description: 'Executioner + Artificer: Each Equipped Relic grants +5% Crit Chance & +15% Crit Damage multiplier!',
  },
  {
    id: 'combo_reapers_verdict',
    name: "Reaper's Verdict",
    kind: 'cross_combo',
    trees: ['Executioner', 'Occultist'],
    description: 'Executioner + Occultist: Crits detonate enemy Curse stacks for +12 true void dmg each & heal 30%.',
  },
  {
    id: 'combo_relic_bound_familiar',
    name: 'Relic-Bound Familiar',
    kind: 'cross_combo',
    trees: ['Beastmaster', 'Artificer'],
    description: 'Beastmaster + Artificer: Your Familiar inherits +22% of your Equipped Relic Power Score as bonus dmg/heal!',
  },
  {
    id: 'combo_plague_hound',
    name: 'Plague Hound',
    kind: 'cross_combo',
    trees: ['Beastmaster', 'Occultist'],
    description: 'Beastmaster + Occultist: Familiar actions apply Blighted Curse & siphon +16 HP to Hero.',
  },
  {
    id: 'combo_forbidden_reliquary',
    name: 'Forbidden Reliquary',
    kind: 'cross_combo',
    trees: ['Artificer', 'Occultist'],
    description: 'Artificer + Occultist: Relic Overcharge adds +4% Enemy Max HP true void dmg (+8 per Curse stack) & heals +20 HP.',
  },
];

export function getTreeAffinityCounts(skills: PlayerSkill[]): Record<BuildPathId, number> {
  const counts: Record<BuildPathId, number> = {
    Juggernaut: 0,
    Flurry: 0,
    Executioner: 0,
    Beastmaster: 0,
    Artificer: 0,
    Occultist: 0,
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

export function computeBuildProfile(skills: PlayerSkill[]): PlayerBuildProfile {
  const pathPoints: Record<BuildPathId, number> = {
    Juggernaut: 0,
    Flurry: 0,
    Executioner: 0,
    Beastmaster: 0,
    Artificer: 0,
    Occultist: 0,
  };

  for (const s of skills) {
    const def = SKILL_CATALOG[s.id];
    if (!def) continue;
    pathPoints[def.tree] += 2 + s.rank;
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
    const countInPrimary = skills.filter((s) => SKILL_CATALOG[s.id]?.tree === primaryPath).length;
    label = countInPrimary >= 2 ? `Pure ${primaryPath}` : primaryPath;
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
        bonusPct: 6,
        headline: `Edge vs ${enemyPrimary} (Patched)`,
        detail: `${myPrimary} counters ${enemyPrimary}, but their ${enemySecondary} splash trims your edge to +6%.`,
      };
    }
    return {
      status: 'advantage',
      bonusPct: 14,
      headline: `Counters ${enemyPrimary}`,
      detail: `${myMeta.whyStrong} (+14% Tactical Counter Edge)`,
    };
  }

  if (myMeta.weakTo.includes(enemyPrimary)) {
    const iPatched =
      mySecondary !== null && BUILD_PATH_META[mySecondary].counters.includes(enemyPrimary);
    if (iPatched) {
      return {
        status: 'patched',
        bonusPct: -4,
        headline: `Weakness Covered (${mySecondary})`,
        detail: `${mySecondary} splash counters ${enemyPrimary}, cutting your natural weakness down to -4%!`,
      };
    }
    return {
      status: 'disadvantage',
      bonusPct: -12,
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

export function generateLevelUpOptions(
  classId: HeroClassId,
  existingSkills: PlayerSkill[],
  rivalPaths: BuildPathId[] = []
): SkillId[] {
  const rankMap = new Map<SkillId, number>();
  for (const s of existingSkills) {
    rankMap.set(s.id, s.rank);
  }

  const candidates = ALL_SKILL_IDS.filter(
    (id) => (rankMap.get(id) ?? 0) < SKILL_CATALOG[id].maxRank
  );
  if (candidates.length <= 3) return candidates;

  const myProfile = computeBuildProfile(existingSkills);
  const ownedTrees = new Set(
    existingSkills.map((s) => SKILL_CATALOG[s.id]?.tree).filter(Boolean) as BuildPathId[]
  );

  // Identify paths that counter active rivals or cover our own primary weakness!
  const tacticalCoverTrees = new Set<BuildPathId>();
  if (myProfile.primaryPath) {
    const weakTo = BUILD_PATH_META[myProfile.primaryPath].weakTo;
    for (const enemyWeakPath of weakTo) {
      for (const counter of BUILD_PATH_META[enemyWeakPath].weakTo) {
        if (counter !== myProfile.primaryPath) tacticalCoverTrees.add(counter);
      }
    }
  }
  for (const rPath of rivalPaths) {
    for (const counter of BUILD_PATH_META[rPath].weakTo) {
      tacticalCoverTrees.add(counter);
    }
  }

  const shuffledTrees = [...ALL_SKILL_TREES].sort(() => Math.random() - 0.5);
  const prioritizedTrees: BuildPathId[] = [];

  for (const t of shuffledTrees) {
    if (ownedTrees.has(t) && prioritizedTrees.length < 1) {
      prioritizedTrees.push(t);
    }
  }
  for (const t of shuffledTrees) {
    if (!prioritizedTrees.includes(t) && tacticalCoverTrees.has(t) && prioritizedTrees.length < 2) {
      prioritizedTrees.push(t);
    }
  }
  for (const t of shuffledTrees) {
    if (!prioritizedTrees.includes(t)) {
      prioritizedTrees.push(t);
    }
  }

  const picked: SkillId[] = [];
  for (const tree of prioritizedTrees) {
    if (picked.length >= 3) break;
    const inTree = candidates.filter((id) => SKILL_CATALOG[id].tree === tree);
    if (inTree.length === 0) continue;
    const unowned = inTree.filter((id) => !rankMap.has(id));
    const pool = unowned.length > 0 ? unowned : inTree;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    picked.push(chosen);
  }

  for (const id of candidates) {
    if (picked.length >= 3) break;
    if (!picked.includes(id)) picked.push(id);
  }

  return picked.sort((a, b) => {
    const aPref = SKILL_CATALOG[a].preferredClasses.includes(classId) ? 1 : 0;
    const bPref = SKILL_CATALOG[b].preferredClasses.includes(classId) ? 1 : 0;
    return bPref - aPref + (Math.random() - 0.5) * 0.4;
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
  const relicB = generateRelicItem(stage, rollRarity(stage, stage >= 3 ? 'epic' : 'rare'));
  const expGain = Math.round(28 + stage * 11);
  const atkGain = Math.round(4 + stage * 1.2);
  const hpGain = Math.round(18 + stage * 5);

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
      description: `${relicA.rarity.toUpperCase()} ${relicA.category} · ${formatBonusLine(relicA.bonus)}`,
      cost: Math.round(rarityPriceMult[relicA.rarity] + stage * 6),
      purchased: false,
      relic: relicA,
    },
    {
      id: uid('shop-relB'),
      kind: 'relic',
      title: relicB.name,
      description: `${relicB.rarity.toUpperCase()} ${relicB.category} · ${formatBonusLine(relicB.bonus)}`,
      cost: Math.round(rarityPriceMult[relicB.rarity] + stage * 7),
      purchased: false,
      relic: relicB,
    },
    {
      id: uid('shop-exp'),
      kind: 'exp_scroll',
      title: 'Tactical Scroll',
      description: `Instant +${expGain} EXP (can trigger Level-Up Skill Draft!)`,
      cost: Math.round(24 + stage * 6),
      purchased: false,
      expGain,
    },
    {
      id: uid('shop-tonic'),
      kind: 'war_tonic',
      title: 'Elixir of Might',
      description: `Permanent +${atkGain} ATK · +${hpGain} HP · +3% CRIT`,
      cost: Math.round(28 + stage * 6),
      purchased: false,
      statBonus: { atk: atkGain, maxHp: hpGain, crit: 3 },
    },
    {
      id: uid('shop-salve'),
      kind: 'crown_salve',
      title: 'Crown Salve',
      description: 'Restores +12 Crown Royale HP immediately',
      cost: Math.round(36 + stage * 7),
      purchased: false,
      crownHpGain: 12,
    },
  ];

  // 45% chance to stock a rare Forbidden Skill Tome in the Merchant Shop!
  if (Math.random() < 0.45) {
    items.push({
      id: uid('shop-tome'),
      kind: 'skill_tome',
      title: 'Skill Tome',
      description: 'Instantly open a bonus 3-Skill Draft to complete Combos',
      cost: Math.round(52 + stage * 10),
      purchased: false,
    });
  }

  return {
    stage,
    title: `Stage ${stage} Merchant Bazaar`,
    items,
  };
}

export const BOT_ROSTER: Array<{ name: string; preferredClass: HeroClassId }> = [
  { name: 'Sir Kaelen', preferredClass: 'vanguard' },
  { name: 'Vexra', preferredClass: 'shadowblade' },
  { name: 'Ignis', preferredClass: 'pyromancer' },
  { name: 'Thorn', preferredClass: 'warden' },
  { name: 'Malakor', preferredClass: 'necromancer' },
  { name: 'Bramwell', preferredClass: 'vanguard' },
  { name: 'Nyx', preferredClass: 'shadowblade' },
  { name: 'Solara', preferredClass: 'pyromancer' },
  { name: 'Rowan', preferredClass: 'warden' },
  { name: 'Sable', preferredClass: 'necromancer' },
];

export function expRequiredForLevel(level: number): number {
  return Math.round(30 + (level - 1) * 26 + Math.pow(level - 1, 1.25) * 8);
}

export function scoreGearBonus(bonus: GearBonus): number {
  return Math.round(
    (bonus.maxHp ?? 0) * 0.45 +
      (bonus.atk ?? 0) * 3.8 +
      (bonus.def ?? 0) * 3.2 +
      (bonus.spd ?? 0) * 95 +
      (bonus.crit ?? 0) * 1.9 +
      (bonus.lifesteal ?? 0) * 2.1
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

export function createStarterRelic(classId: HeroClassId): RelicItem {
  const presets: Record<HeroClassId, { name: string; category: RelicCategory; bonus: GearBonus }> = {
    vanguard: {
      name: 'Recruit Kite Relic',
      category: 'aegis',
      bonus: { maxHp: 22, def: 3 },
    },
    shadowblade: {
      name: 'Twin Fang Relic',
      category: 'blade',
      bonus: { atk: 5, crit: 5 },
    },
    pyromancer: {
      name: 'Ashwood Focus Relic',
      category: 'charm',
      bonus: { atk: 6, spd: 0.05 },
    },
    warden: {
      name: 'Yew Hunter Relic',
      category: 'blade',
      bonus: { atk: 5, lifesteal: 4 },
    },
    necromancer: {
      name: 'Soul Lantern Relic',
      category: 'charm',
      bonus: { atk: 5, lifesteal: 5 },
    },
  };
  const p = presets[classId];
  const relic: RelicItem = {
    id: `starter-${classId}-${Math.random().toString(36).slice(2, 6)}`,
    name: p.name,
    category: p.category,
    rarity: 'common',
    tier: 1,
    upgradeLevel: 0,
    bonus: { ...p.bonus },
    powerScore: scoreGearBonus(p.bonus),
    scrapValue: 10,
    scrapMaterials: 2,
  };
  relic.scrapValue = computeRelicScrapValue(relic);
  relic.scrapMaterials = computeRelicScrapMaterials(relic);
  return relic;
}

const RELIC_PREFIXES: Record<GearRarity, string[]> = {
  common: ['Iron', 'Tempered', 'Worn', 'Frontier'],
  rare: ['Runic', 'Gilded', 'Valkyrie', 'Warden'],
  epic: ['Dreadforged', 'Stormborn', 'Crimson', 'Obsidian'],
  legendary: ['Crownfall', 'Sunforged', 'Sovereign', 'Mythic'],
};

const RELIC_BASES: Record<RelicCategory, string[]> = {
  blade: ['Warblade', 'Sun-Axe', 'Twin Fang', 'Rune Spear', 'Cleaver'],
  aegis: ['Plate Aegis', 'Bastion Crest', 'Titan Mail', 'Iron Ward', 'Cuirass'],
  charm: ['Crown Sigil', 'Bloodstone', 'Gale Idol', 'Phoenix Ring', 'Star Prism'],
};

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
  forcedCategory?: RelicCategory
): RelicItem {
  const cats: RelicCategory[] = ['blade', 'aegis', 'charm'];
  const category = forcedCategory ?? cats[Math.floor(Math.random() * cats.length)];
  const rarity = forcedRarity ?? rollRarity(stage, 'common');
  const mult = RARITY_MULTIPLIER[rarity] * (1 + (stage - 1) * 0.24);

  const prefixes = RELIC_PREFIXES[rarity];
  const bases = RELIC_BASES[category];
  const name = `${prefixes[Math.floor(Math.random() * prefixes.length)]} ${
    bases[Math.floor(Math.random() * bases.length)]
  }`;

  const bonus: GearBonus = {};
  if (category === 'blade') {
    bonus.atk = Math.round(7.5 * mult);
    bonus.crit = Math.round(3.5 * RARITY_MULTIPLIER[rarity]);
    if (rarity === 'epic' || rarity === 'legendary') {
      bonus.spd = Math.round(0.06 * RARITY_MULTIPLIER[rarity] * 100) / 100;
    }
  } else if (category === 'aegis') {
    bonus.maxHp = Math.round(34 * mult);
    bonus.def = Math.round(4.2 * mult);
    if (rarity !== 'common') {
      bonus.lifesteal = Math.round(2.5 * RARITY_MULTIPLIER[rarity]);
    }
  } else {
    bonus.spd = Math.round((0.06 + stage * 0.012) * RARITY_MULTIPLIER[rarity] * 100) / 100;
    bonus.crit = Math.round(4.5 * RARITY_MULTIPLIER[rarity]);
    bonus.lifesteal = Math.round(3.5 * RARITY_MULTIPLIER[rarity]);
    bonus.atk = Math.round(3 * mult);
    bonus.maxHp = Math.round(16 * mult);
  }

  const relic: RelicItem = {
    id: `relic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    category,
    rarity,
    tier: stage,
    upgradeLevel: 0,
    bonus,
    powerScore: scoreGearBonus(bonus),
    scrapValue: 12,
    scrapMaterials: 2,
  };
  relic.scrapValue = computeRelicScrapValue(relic);
  relic.scrapMaterials = computeRelicScrapMaterials(relic);
  return relic;
}

export function upgradeRelicStats(relic: RelicItem): RelicItem {
  const next: RelicItem = {
    ...relic,
    upgradeLevel: relic.upgradeLevel + 1,
    bonus: { ...relic.bonus },
  };
  const step = 1 + relic.tier * 0.18;
  if (relic.category === 'blade') {
    next.bonus.atk = (next.bonus.atk ?? 0) + Math.round(4 * step);
    next.bonus.crit = (next.bonus.crit ?? 0) + 2;
  } else if (relic.category === 'aegis') {
    next.bonus.maxHp = (next.bonus.maxHp ?? 0) + Math.round(22 * step);
    next.bonus.def = (next.bonus.def ?? 0) + Math.round(2.5 * step);
  } else {
    next.bonus.spd = Math.round(((next.bonus.spd ?? 0) + 0.05) * 100) / 100;
    next.bonus.lifesteal = (next.bonus.lifesteal ?? 0) + 2;
    next.bonus.atk = (next.bonus.atk ?? 0) + Math.round(2.5 * step);
  }
  next.powerScore = scoreGearBonus(next.bonus);
  next.scrapValue = computeRelicScrapValue(next);
  next.scrapMaterials = computeRelicScrapMaterials(next);
  return next;
}

export function mergeTwoRelics(a: RelicItem, b: RelicItem, stage: number): RelicItem {
  const idx = RARITY_ORDER.indexOf(a.rarity);
  const nextRarity = RARITY_ORDER[Math.min(RARITY_ORDER.length - 1, idx + 1)];
  const merged = generateRelicItem(Math.max(stage, a.tier, b.tier), nextRarity, a.category);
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
  companion?: PlayerCompanion | null
): ComputedCombatStats {
  const def = HERO_CLASSES[classId];
  const lvlDelta = Math.max(0, level - 1);

  let maxHp = def.baseStats.maxHp + def.growthPerLevel.maxHp * lvlDelta;
  let atk = def.baseStats.atk + def.growthPerLevel.atk * lvlDelta;
  let armor = def.baseStats.def + def.growthPerLevel.def * lvlDelta;
  let spd = def.baseStats.spd + def.growthPerLevel.spd * lvlDelta;
  let crit = def.baseStats.crit;
  let lifesteal = def.baseStats.lifesteal;

  const activeSynergies = getActiveSynergiesAndCombos(skills ?? []);
  const synergyIds = new Set(activeSynergies.map((s) => s.id));

  // Artificer Passive & Sovereign Armory Mastery directly amplify ALL Equipped Relic stats!
  const artificerPassRank = (skills ?? []).find((s) => s.id === 'artificer_passive')?.rank ?? 0;
  const relicStatMult =
    1 +
    (artificerPassRank > 0 ? 0.25 + artificerPassRank * 0.15 : 0) +
    (synergyIds.has('syn_artificer') ? 0.3 : 0);

  const activeRelics = equippedRelics.slice(0, MAX_EQUIPPED_RELICS);
  for (const item of activeRelics) {
    maxHp += (item.bonus.maxHp ?? 0) * relicStatMult;
    atk += (item.bonus.atk ?? 0) * relicStatMult;
    armor += (item.bonus.def ?? 0) * relicStatMult;
    spd += (item.bonus.spd ?? 0) * relicStatMult;
    crit += (item.bonus.crit ?? 0) * relicStatMult;
    lifesteal += (item.bonus.lifesteal ?? 0) * relicStatMult;
  }

  if (bonusStats) {
    maxHp += bonusStats.maxHp ?? 0;
    atk += bonusStats.atk ?? 0;
    armor += bonusStats.def ?? 0;
    spd += bonusStats.spd ?? 0;
    crit += bonusStats.crit ?? 0;
    lifesteal += bonusStats.lifesteal ?? 0;
  }

  // Deathblow Sovereign (2 Executioner) & Gilded Execution (Executioner + Artificer) Crit boosts
  if (synergyIds.has('syn_executioner')) {
    crit += 14;
  }
  if (synergyIds.has('combo_gilded_execution')) {
    crit += activeRelics.length * 5;
  }

  const finalMaxHp = Math.round(maxHp);
  const finalAtk = Math.round(atk);
  const finalDef = Math.round(armor);
  const finalSpd = Math.round(Math.min(2.6, spd) * 100) / 100;
  const finalCrit = Math.min(90, Math.round(crit));
  const finalLifesteal = Math.min(60, Math.round(lifesteal));
  const skillPower =
    (skills ?? []).reduce((sum, s) => sum + s.rank * 32, 0) + activeSynergies.length * 48;
  const hasBeastmaster = (skills ?? []).some(
    (s) => s.id === 'beastmaster_passive' || s.id === 'beastmaster_active'
  );
  const companionPower = companion
    ? (50 + companion.rank * 35) * (hasBeastmaster ? 1.45 : 1)
    : hasBeastmaster
      ? 55
      : 0;

  const powerRating = Math.round(
    finalMaxHp * 0.4 +
      finalAtk * 4.2 +
      finalDef * 3.4 +
      finalSpd * 80 +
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
    description: 'Draft 5 Event Cards: battle monsters, visit the Merchant Shop, or gamble Gold at the Fortune Altar.',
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
    description: 'Stronger Relics, rare Skill Books, and escalating Battles sharpen your 6-path build & counters.',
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
 * Generates 3 distinct Event Cards for the current pick!
 * Includes: Battle, Merchant Shop (only way to buy items!), Fortune Gamble Altar,
 * Quest, Relic Vault, Skill Book, Martial Training, and Recruit/Familiar.
 */
export function generateCardChoices(params: {
  stage: number;
  battleDifficultyTier: number;
  hasCompanion: boolean;
  existingCompanionId?: CompanionId;
  pickIndex: number;
}): StageCard[] {
  const { stage, battleDifficultyTier, hasCompanion, existingCompanionId, pickIndex } = params;
  const idx = Math.min(stage - 1, STAGE_TEMPLATES.length - 1);
  const tpl = STAGE_TEMPLATES[idx];
  const baseScale = 1 + (stage - 1) * 0.38;
  const escScale = baseScale * (1 + battleDifficultyTier * 0.22);

  const makeBattleCard = (): StageCard => {
    const isBossTier = battleDifficultyTier > 0 && battleDifficultyTier % 2 === 1;
    const mTpl = tpl.monsters[isBossTier ? 1 : 0];
    const expReward = Math.round((46 + (isBossTier ? 14 : 0)) * escScale);
    const goldReward = Math.round((24 + (isBossTier ? 8 : 0)) * escScale);
    return {
      id: uid('card-battle'),
      kind: 'battle',
      isRare: false,
      title: `${mTpl.name} (T${battleDifficultyTier + 1})`,
      categoryLabel: 'Escalating Battle',
      description: 'Fight a scaling monster to level up faster and earn extra Gold.',
      rewardSummary: `+${expReward} EXP · +${goldReward} Gold`,
      monsterStats: {
        name: `${mTpl.name} T${battleDifficultyTier + 1}`,
        archetype: mTpl.archetype,
        maxHp: Math.round(96 * escScale),
        atk: Math.round(12 * escScale),
        def: Math.round(3 + stage * 1.4 + battleDifficultyTier * 1.1),
        spd: 0.88 + stage * 0.04 + battleDifficultyTier * 0.02,
        crit: 7 + stage * 2,
        expReward,
        goldReward,
      },
    };
  };

  const makeQuestCard = (): StageCard => {
    const goldMin = Math.round(48 * baseScale);
    const goldMax = Math.round(70 * baseScale);
    const expReward = Math.round(14 * baseScale);
    return {
      id: uid('card-quest'),
      kind: 'quest',
      isRare: false,
      title: tpl.questTitle,
      categoryLabel: 'Gold Quest',
      description: 'Reliable contract for extra Gold to spend in Shops or wager at the Altar.',
      rewardSummary: `+${goldMin}–${goldMax} Gold · +${expReward} EXP`,
      questInfo: { goldMin, goldMax, expReward },
    };
  };

  const makeMerchantShopCard = (): StageCard => ({
    id: uid('card-shop'),
    kind: 'merchant_shop',
    isRare: false,
    title: 'Traveling Merchant',
    categoryLabel: 'Item Shop',
    description: 'Enter the bazaar to buy Relics, EXP Scrolls, Elixirs, Crown Salve, or a Skill Tome.',
    rewardSummary: 'Spend Gold on 5–6 Curated Items',
  });

  const makeBlacksmithCard = (): StageCard => ({
    id: uid('card-blacksmith'),
    kind: 'blacksmith_forge',
    isRare: false,
    title: 'Master Blacksmith',
    categoryLabel: 'Forge & Scrap',
    description:
      'Merge 2 same-rarity Relics, scrap spare Relics for Forge Materials, temper gear, or craft a new Relic.',
    rewardSummary: 'Merge · Scrap for Materials · Temper · Craft',
  });

  const makeGambleShrineCard = (): StageCard => ({
    id: uid('card-gamble'),
    kind: 'gamble_shrine',
    isRare: false,
    title: 'Fortune Gamble Altar',
    categoryLabel: 'Gold Gamble',
    description: 'Wager any amount of Gold for a Relic or Familiar — more Gold boosts Epic & Legendary odds!',
    rewardSummary: 'Choose Gold Wager → Relic or Familiar',
  });

  const makeRelicVaultCard = (): StageCard => {
    const minRarity: GearRarity = stage >= 4 ? 'epic' : stage >= 2 ? 'rare' : 'common';
    const relic = generateRelicItem(stage, rollRarity(stage, minRarity));
    return {
      id: uid('card-relic'),
      kind: 'relic_vault',
      isRare: false,
      title: relic.name,
      categoryLabel: 'Free Relic',
      description: `Claim this ${relic.rarity} Relic immediately—equip (max 3) or save for the Blacksmith Forge.`,
      rewardSummary: formatBonusLine(relic.bonus),
      offeredRelic: relic,
    };
  };

  const makeSkillBookCard = (): StageCard => ({
    id: uid('card-book'),
    kind: 'skill_book',
    isRare: true,
    title: 'Ancient Skill Tome',
    categoryLabel: 'Rare · Skill Book',
    description: 'Read a forbidden combat tome to immediately draft a new Passive or Active Skill.',
    rewardSummary: '+1 Instant Skill Draft Choice',
  });

  const makeTrainingCard = (): StageCard => {
    const bonus: GearBonus = {
      maxHp: Math.round(24 * baseScale),
      atk: Math.round(5 * baseScale),
      def: Math.round(2.5 * baseScale),
      spd: 0.05,
    };
    const trainingExp = Math.round(30 * baseScale);
    return {
      id: uid('card-training'),
      kind: 'training',
      isRare: true,
      title: 'Grandmaster Training',
      categoryLabel: 'Rare · Training',
      description: 'Intense sparring that permanently boosts all combat stats plus bonus EXP.',
      rewardSummary: `${formatBonusLine(bonus)} · +${trainingExp} EXP`,
      trainingBonus: bonus,
      trainingExp,
    };
  };

  const makeRecruitCard = (): StageCard => {
    const companionId: CompanionId =
      existingCompanionId && Math.random() < 0.42
        ? existingCompanionId
        : ALL_COMPANION_IDS[Math.floor(Math.random() * ALL_COMPANION_IDS.length)];
    const def = COMPANION_CATALOG[companionId];
    const isRankUp = existingCompanionId === companionId;
    return {
      id: uid('card-recruit'),
      kind: 'recruit',
      isRare: true,
      title: isRankUp ? `Rank Up ${def.name}` : `Recruit ${def.name}`,
      categoryLabel: isRankUp ? 'Rare · Familiar +1' : `Rare · ${def.role}`,
      description: def.descriptionByRank(isRankUp ? 2 : 1),
      rewardSummary: isRankUp
        ? 'Upgrades active Familiar Rank (+Power)'
        : 'Fights beside your Hero in every battle',
      companionId,
    };
  };

  const cards: StageCard[] = [];

  // Slot 1: Battle (72%) or Free Relic Vault (28%)
  cards.push(Math.random() < 0.72 ? makeBattleCard() : makeRelicVaultCard());

  // Slot 2: Economy, Forge & Gold Spending — guarantees Shop (Pick 3), Gamble (Pick 4), Blacksmith (Pick 5)
  if (pickIndex === 3) {
    cards.push(makeMerchantShopCard());
  } else if (pickIndex === 4) {
    cards.push(makeGambleShrineCard());
  } else if (pickIndex === 5) {
    cards.push(makeBlacksmithCard());
  } else {
    const s2 = Math.random();
    if (s2 < 0.3) cards.push(makeQuestCard());
    else if (s2 < 0.56) cards.push(makeMerchantShopCard());
    else if (s2 < 0.8) cards.push(makeBlacksmithCard());
    else cards.push(makeGambleShrineCard());
  }

  // Slot 3: Rare Build Accelerators (Skill Book, Training, Recruit) or Forge/Relic variety
  const rareRoll = Math.random();
  if (stage === 1 && pickIndex === 2 && !hasCompanion) {
    cards.push(makeRecruitCard());
  } else if (rareRoll < 0.25) {
    cards.push(makeSkillBookCard());
  } else if (rareRoll < 0.46) {
    cards.push(makeTrainingCard());
  } else if (rareRoll < 0.68) {
    cards.push(makeRecruitCard());
  } else {
    const used = new Set(cards.map((c) => c.kind));
    if (!used.has('blacksmith_forge') && pickIndex >= 2) cards.push(makeBlacksmithCard());
    else if (!used.has('gamble_shrine')) cards.push(makeGambleShrineCard());
    else if (!used.has('merchant_shop')) cards.push(makeMerchantShopCard());
    else if (!used.has('quest')) cards.push(makeQuestCard());
    else cards.push(makeRelicVaultCard());
  }

  return cards;
}

/**
 * Generates the 3 Town Shopping District cards when a player resigns their current event hand:
 * 1) Traveling Marketplace, 2) Master Blacksmith Forge, 3) Fortune Gamble Altar.
 */
export function generateShoppingCardChoices(stage: number, pickIndex: number): StageCard[] {
  const uid = () => `${stage}-shop-${pickIndex}-${Math.random().toString(36).slice(2, 7)}`;

  const marketplaceCard: StageCard = {
    id: uid(),
    kind: 'merchant_shop',
    title: 'Marketplace Caravan',
    categoryLabel: 'Marketplace',
    isRare: true,
    description:
      'Spend Gold on rare Relics, EXP Scrolls, permanent War Tonics, Crown Salves, or a Skill Tome.',
    rewardSummary: 'Buy Relics, Tomes & Tonics with Gold',
  };

  const blacksmithCard: StageCard = {
    id: uid(),
    kind: 'blacksmith_forge',
    title: 'Master Blacksmith',
    categoryLabel: 'Blacksmith',
    isRare: true,
    description:
      'Merge 2 same-rarity Relics into a stronger tier, scrap spares for Materials, temper gear, or craft a Relic.',
    rewardSummary: 'Merge, Scrap, Temper & Craft Relics',
  };

  const fortuneAltarCard: StageCard = {
    id: uid(),
    kind: 'gamble_shrine',
    title: 'Fortune Gamble Altar',
    categoryLabel: 'Fortune Altar',
    isRare: true,
    description:
      'Wager your Gold for high-stakes Epic & Legendary Relics or a loyal Battle Familiar (40g+ removes Bust).',
    rewardSummary: 'Wager Gold → Rare Relics or Familiar',
  };

  return [marketplaceCard, blacksmithCard, fortuneAltarCard];
}

export function formatBonusLine(bonus: GearBonus): string {
  const parts: string[] = [];
  if (bonus.maxHp) parts.push(`+${bonus.maxHp} HP`);
  if (bonus.atk) parts.push(`+${bonus.atk} ATK`);
  if (bonus.def) parts.push(`+${bonus.def} DEF`);
  if (bonus.spd) parts.push(`+${bonus.spd.toFixed(2)} SPD`);
  if (bonus.crit) parts.push(`+${bonus.crit}% CRIT`);
  if (bonus.lifesteal) parts.push(`+${bonus.lifesteal}% LS`);
  return parts.join(' · ');
}
