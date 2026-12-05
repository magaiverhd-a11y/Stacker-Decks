export type HeroClassId = 'vanguard' | 'shadowblade' | 'pyromancer' | 'warden' | 'necromancer' | 'megumin';
export type MonsterArchetype = 'beast' | 'marauder' | 'golem' | 'wraith' | 'yeti';

export type RelicCategory = 'blade' | 'aegis' | 'charm';
export type GearRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type BuildPathId =
  | 'Warrior'
  | 'Bloodbath'
  | 'Thief'
  | 'Minstrel'
  | 'Ranger'
  | 'Beastmaster'
  | 'Wizard'
  | 'Explosion'
  | 'Necromancer'
  | 'Witch';

export type SkillTree = BuildPathId;
export type SkillKind = 'passive' | 'active';

export type SkillId =
  // 12 Warrior Path Passives
  | 'warrior_passive'
  | 'warrior_active'
  | 'warrior_thornmail'
  | 'warrior_juggernaut_heart'
  | 'warrior_steel_resolve'
  | 'warrior_warlord_might'
  | 'warrior_shield_mastery'
  | 'warrior_vengeance_vow'
  | 'warrior_second_wind'
  | 'warrior_shield_bash_reflex'
  | 'warrior_battle_fervor'
  | 'warrior_titan_grip'
  // 12 Assassin / Thief Path Passives
  | 'thief_passive'
  | 'thief_active'
  | 'thief_lethal_tempo'
  | 'thief_shadow_evasion'
  | 'thief_venom_glands'
  | 'thief_heartseeker'
  | 'thief_crimson_thirst'
  | 'thief_merciless_finisher'
  | 'thief_blade_momentum'
  | 'thief_shadow_ambush'
  | 'thief_rip_armor'
  | 'thief_phantom_guard'
  // 4 Bloodbath Path Passives
  | 'bloodbath_passive'
  | 'bloodbath_active'
  | 'bloodbath_vital_surge'
  | 'bloodbath_relentless_fury'
  // 4 Minstrel Path Passives
  | 'minstrel_passive'
  | 'minstrel_active'
  | 'minstrel_nimble_footwork'
  | 'minstrel_virtuoso_tempo'
  // 4 Ranger Path Passives
  | 'ranger_passive'
  | 'ranger_active'
  | 'ranger_quiver_tempo'
  | 'ranger_eagle_eye'
  // 4 Beastmaster Path Passives
  | 'beastmaster_passive'
  | 'beastmaster_active'
  | 'beastmaster_thick_hide'
  | 'beastmaster_feral_bond'
  // 4 Witch Path Passives
  | 'witch_passive'
  | 'witch_active'
  | 'witch_coven_elixir'
  | 'witch_malefic_hex'
  // 4 Explosion Path Passives
  | 'explosion_passive'
  | 'explosion_active'
  | 'explosion_crimson_bunker'
  | 'explosion_familiar_pact'
  // Other 2 Paths (existing Passives/Triggers)
  | 'wizard_passive'
  | 'wizard_active'
  | 'necromancer_passive'
  | 'necromancer_active';

export type PathSynergyTier = 0 | 1 | 2 | 3 | 4;

export type RoundStep =
  | 'slot_unlock'
  | 'path'
  | 'skill_1'
  | 'skill_2'
  | 'skill_3'
  | 'pre_fight_prep'
  | 'fight'
  | 'relic_reward'
  | 'shop_trip'
  | 'shop'
  | 'prepare';

export type ShopTripCategory = 'shopping' | 'scrapping' | 'gambling';

export type ShopDestinationId =
  | 'marketplace_caravan'
  | 'arcane_academy'
  | 'master_forge'
  | 'salvage_yard'
  | 'alchemist_crucible'
  | 'pawn_broker'
  | 'fortune_altar'
  | 'relic_roulette'
  | 'cursed_dice_pit';

export type SlotUnlockKind = 'passive' | 'relic' | 'companion';

export interface PathPassiveTierSpec {
  threshold: 4 | 8 | 16 | 32;
  title: string;
  shortEffect: string;
  detail: string;
}

export interface BuildPathMeta {
  id: BuildPathId;
  displayName: string;
  passiveName: string;
  shortRole: string;
  summary: string;
  counters: BuildPathId[];
  weakTo: BuildPathId[];
  evenVs?: BuildPathId;
  whyStrong: string;
  whyWeak: string;
  tiers: [
    PathPassiveTierSpec,
    PathPassiveTierSpec,
    PathPassiveTierSpec,
    PathPassiveTierSpec,
  ];
}

export interface PlayerBuildProfile {
  primaryPath: BuildPathId | null;
  secondaryPath: BuildPathId | null;
  pathPoints: Record<BuildPathId, number>;
  totalSkills: number;
  label: string;
}

export interface MatchupEvaluation {
  status: 'advantage' | 'disadvantage' | 'patched' | 'even';
  bonusPct: number;
  headline: string;
  detail: string;
}

export type CompanionId = 'ember_fox' | 'frost_owl' | 'iron_hound' | 'sun_sprite';

export interface CompanionDefinition {
  id: CompanionId;
  name: string;
  role: string;
  theme: 'Flame' | 'Frost' | 'Steel' | 'Light';
  cooldownTurns: number;
  descriptionByRank: (rank: number) => string;
}

export interface PlayerCompanion {
  id: CompanionId;
  rank: number; // 1..3
}

export interface SkillDefinition {
  id: SkillId;
  name: string;
  tree: SkillTree;
  kind: SkillKind;
  cooldownCount?: number;
  cooldownUnit?: 'turns' | 'attacks';
  maxRank: number;
  statBonus: GearBonus;
  statSummary: string;
  descriptionByRank: (rank: number) => string;
  preferredClasses: HeroClassId[];
}

export interface SynergyDefinition {
  id: string;
  name: string;
  kind: 'tree_synergy' | 'cross_combo';
  trees: SkillTree[];
  description: string;
}

export interface PlayerSkill {
  id: SkillId;
  rank: number;
}

export type PrepSkillId =
  | 'vanguard_iron_bastion'
  | 'vanguard_war_banner'
  | 'vanguard_thorn_oath'
  | 'shadowblade_quickstep'
  | 'shadowblade_keen_edge'
  | 'shadowblade_smoke_veil'
  | 'pyromancer_arcane_conduit'
  | 'pyromancer_ignite_rune'
  | 'pyromancer_ember_ward'
  | 'warden_pack_call'
  | 'warden_hunters_focus'
  | 'warden_verdant_blessing'
  | 'necromancer_hex_ritual'
  | 'necromancer_bone_armor'
  | 'necromancer_blood_pact'
  | 'megumin_crimson_chant'
  | 'megumin_chomusuke_guard'
  | 'megumin_eyepatch_seal';

export interface PrepSkillDefinition {
  id: PrepSkillId;
  classId: HeroClassId;
  name: string;
  path: BuildPathId;
  shortTag: string;
  description: string;
}

export type UltimateChoiceId =
  | 'vanguard_sunbreaker'
  | 'vanguard_aegis_fortress'
  | 'vanguard_judgement_hammer'
  | 'shadowblade_eclipse'
  | 'shadowblade_phantom_flurry'
  | 'shadowblade_crimson_reap'
  | 'pyromancer_supernova'
  | 'pyromancer_meteor_cataclysm'
  | 'pyromancer_phoenix_flare'
  | 'warden_storm_volley'
  | 'warden_alpha_stampede'
  | 'warden_sanctuary_roots'
  | 'necromancer_soul_harvest'
  | 'necromancer_plague_eruption'
  | 'necromancer_lich_aegis'
  | 'megumin_explosion'
  | 'megumin_crimson_nova'
  | 'megumin_bakuretsu_finale';

export interface UltimateChoiceDefinition {
  id: UltimateChoiceId;
  classId: HeroClassId;
  name: string;
  path: BuildPathId;
  shortTag: string;
  description: string;
}

export type TurnCardId =
  | 'basic_attack'
  | 'wait_focus'
  // 12 Warrior Path Active Skills
  | 'vanguard_shield_cleave'
  | 'vanguard_bulwark_charge'
  | 'vanguard_oath_breaker'
  | 'shield_bash'
  | 'iron_fortress'
  | 'juggernaut_titan_aegis'
  | 'warrior_iron_sweep'
  | 'warrior_crushing_blow'
  | 'warrior_war_cry'
  | 'warrior_stone_skin'
  | 'warrior_steel_tempest'
  | 'warrior_colossus_slam'
  // Other 4 Paths' Starting & Core Active Skills
  | 'shadowblade_twin_fang'
  | 'shadowblade_shadow_step'
  | 'shadowblade_venom_edge'
  | 'pyromancer_cinder_bolt'
  | 'pyromancer_flame_nova'
  | 'pyromancer_molten_ward'
  | 'warden_briar_arrow'
  | 'warden_gale_barrage'
  | 'warden_hunt_command'
  | 'necromancer_grave_bolt'
  | 'necromancer_bone_spear'
  | 'necromancer_wither_burst'
  | 'twin_slash'
  | 'storm_flurry'
  | 'fireball'
  | 'guillotine_cut'
  | 'wild_shot'
  | 'alpha_roar'
  | 'aether_surge'
  | 'prism_ward'
  | 'soul_bolt'
  | 'curse_detonate'
  | 'flurry_tempest_barrage'
  | 'executioner_death_mark'
  // 5 Expanded Assassin / Thief Active Skills (completing 12 Actives)
  | 'thief_backstab'
  | 'thief_smoke_bomb'
  | 'thief_viper_flurry'
  | 'thief_eviscerate'
  | 'thief_shadow_dance'
  | 'beastmaster_primal_stampede'
  | 'artificer_omega_prism'
  | 'occultist_abyssal_ritual'
  // 6 Bloodbath Path Active Skills
  | 'bloodbath_rending_cleave'
  | 'bloodbath_crimson_flurry'
  | 'bloodbath_blood_sacrifice'
  | 'bloodbath_savage_rampage'
  | 'bloodbath_undying_roar'
  | 'bloodbath_berserker_cataclysm'
  // 6 Minstrel Path Active Skills
  | 'minstrel_flourish'
  | 'minstrel_feint_step'
  | 'minstrel_crescendo_slash'
  | 'minstrel_ballad_of_blades'
  | 'minstrel_phantom_waltz'
  | 'minstrel_grand_finale'
  // 3 Expanded Ranger Path Active Skills (ranged multi-strike & precision)
  | 'ranger_twin_volley'
  | 'ranger_heartpiercer'
  | 'ranger_deadeye_barrage'
  // 4 New Beastmaster Path Active Skills (paired with alpha_roar & beastmaster_primal_stampede)
  | 'beastmaster_fang_command'
  | 'beastmaster_wild_mend'
  | 'beastmaster_pack_ambush'
  | 'beastmaster_behemoth_roar'
  // 6 Witch Path Active Skills (Hexes, Volatile Brews & Cauldron Detonations)
  | 'witch_hex_bolt'
  | 'witch_bubbling_brew'
  | 'witch_venom_tincture'
  | 'witch_wither_ward'
  | 'witch_boil_over'
  | 'witch_grand_cauldron'
  // 3 Megumin Starter Active Skills
  | 'megumin_chant_verse'
  | 'megumin_staff_bonk'
  | 'megumin_familiar_shield'
  // 6 Explosion Path Active Skills (Ultimate Cycling, Chant Power & Familiar Escort)
  | 'explosion_mana_chant'
  | 'explosion_bodyguard_call'
  | 'explosion_aether_battery'
  | 'explosion_bunker_ward'
  | 'explosion_familiar_rally'
  | 'explosion_apocalypse_rite';

export interface TurnCardDefinition {
  id: TurnCardId;
  name: string;
  path: BuildPathId;
  kindLabel: 'Spell' | 'Strike' | 'Guard' | 'Command' | 'Wait';
  cooldownTurns: 1 | 2 | 3;
  isFree?: boolean;
  classExclusive?: HeroClassId;
  highTier?: boolean;
  shortTag: (stacks: number) => string;
  descriptionByStacks: (stacks: number) => string;
}

export type OpeningDraftStep = 'prep' | 'starter' | 'ultimate' | 'done';

export interface TurnSlotEntry {
  cardId: TurnCardId;
  stacks: number; // 1..4
}

export interface StagePickSpec {
  pickNumber: number;
  mode: 'fixed' | 'rng';
  label: string;
}

export interface LevelUpDraft {
  id: string;
  forLevel: number;
  source: 'level_up' | 'skill_book';
  options: SkillId[];
}

export interface GearBonus {
  maxHp?: number;
  atk?: number;
  def?: number;
  spd?: number;
  crit?: number;
  lifesteal?: number;
  ultRegen?: number;
}

export type RelicTriggerId =
  | 'spiked_bulwark'
  | 'vengeance_hammer'
  | 'twinfang_daggers'
  | 'stormcoil_bracer'
  | 'executioners_coin'
  | 'crimson_guillotine'
  | 'alpha_war_horn'
  | 'packleader_aegis'
  | 'runeforged_prism'
  | 'aether_scepter'
  | 'blighted_chalice'
  | 'soul_ward_mantle'
  | 'berserker_fang'
  | 'gilded_lute'
  | 'deadeye_longbow'
  | 'primal_totem'
  | 'coven_cauldron'
  | 'crimson_staff';

export interface RelicItem {
  id: string;
  name: string;
  category: RelicCategory;
  rarity: GearRarity;
  tier: number;
  upgradeLevel: number;
  bonus: GearBonus;
  triggerId: RelicTriggerId;
  triggerTag: string;
  triggerText: string;
  affinityPath: BuildPathId;
  powerScore: number;
  scrapValue: number;
  scrapMaterials: number;
  isScrap?: boolean;
}

export interface HeroClassDefinition {
  id: HeroClassId;
  name: string;
  role: string;
  tagline: string;
  ultimateName: string;
  ultimateDescription: string;
  baseStats: {
    maxHp: number;
    atk: number;
    def: number;
    spd: number;
    crit: number;
    lifesteal: number;
    ultRegen: number;
  };
  growthPerLevel: {
    maxHp: number;
    atk: number;
    def: number;
    spd: number;
  };
  affinityCards: [TurnCardId, TurnCardId];
  affinityBonusText: string;
  prepOptions: [PrepSkillId, PrepSkillId, PrepSkillId];
  ultimateOptions: [UltimateChoiceId, UltimateChoiceId, UltimateChoiceId];
  starterSkillOptions: [TurnCardId, TurnCardId, TurnCardId];
}

export interface ComputedCombatStats {
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  crit: number;
  lifesteal: number;
  ultRegen: number;
  powerRating: number;
}

export type StageCardKind =
  | 'choose_prep'
  | 'choose_starter'
  | 'choose_ultimate'
  | 'path_unlock'
  | 'passive_skill'
  | 'slot_unlock'
  | 'battle'
  | 'turn_card'
  | 'quest'
  | 'shop_trip'
  | 'merchant_shop'
  | 'blacksmith_forge'
  | 'scrap_station'
  | 'gamble_shrine'
  | 'relic_vault'
  | 'treasure_hunter'
  | 'skill_book'
  | 'training'
  | 'recruit'
  | 'special_reward';

export type SpecialRewardType = 'relic_temper' | 'royal_blessing';

export interface StageCard {
  id: string;
  kind: StageCardKind;
  isRare: boolean;
  title: string;
  categoryLabel: string;
  description: string;
  rewardSummary: string;
  prepSkillId?: PrepSkillId;
  ultimateId?: UltimateChoiceId;
  passiveSkillId?: SkillId;
  slotUnlockKind?: SlotUnlockKind;
  pathId?: BuildPathId;
  pathSkillId?: SkillId;
  pathNextRank?: number;
  pathIsOwned?: boolean;
  pathCardGain?: number;
  pathExplanation?: string;
  pathComboHint?: string;
  pathHighTierCardId?: TurnCardId;
  pathUnlocksTurnCards?: TurnCardId[];
  turnCardId?: TurnCardId;
  fightTier?: 'easy' | 'normal' | 'challenge';
  monsterStats?: {
    name: string;
    archetype: MonsterArchetype;
    level?: number;
    fightTier?: 'easy' | 'normal' | 'challenge';
    rewardRarity?: GearRarity;
    lossRewardRarity?: GearRarity;
    maxHp: number;
    atk: number;
    def: number;
    spd: number;
    crit: number;
    expReward: number;
    goldReward: number;
    materialsReward?: number;
    bonusRelicOnWin?: boolean;
  };
  questInfo?: {
    goldMin: number;
    goldMax: number;
    expReward: number;
  };
  offeredRelic?: RelicItem;
  relicCost?: number;
  trainingBonus?: GearBonus;
  trainingExp?: number;
  companionId?: CompanionId;
  companionRankGrant?: number;
  specialRewardType?: SpecialRewardType;
  specialGold?: number;
  specialCrownHp?: number;
  specialMaterials?: number;
  specialExp?: number;
  shopTripCategory?: ShopTripCategory;
  shopDestinationId?: ShopDestinationId;
}

export interface StageThemeConfig {
  stage: number;
  name: string;
  regionLabel: string;
  description: string;
  biomeHue: string;
}

export type ShopItemKind =
  | 'relic'
  | 'exp_scroll'
  | 'war_tonic'
  | 'crown_salve'
  | 'skill_tome'
  | 'forge_pack'
  | 'companion_pack'
  | 'active_card'
  | 'passive_skill';

export interface ShopItemOffer {
  id: string;
  kind: ShopItemKind;
  title: string;
  description: string;
  cost: number;
  purchased: boolean;
  relic?: RelicItem;
  expGain?: number;
  statBonus?: GearBonus;
  crownHpGain?: number;
  materialsGain?: number;
  companionId?: CompanionId;
  turnCardId?: TurnCardId;
  passiveSkillId?: SkillId;
  pathId?: BuildPathId;
}

export interface ActiveShopState {
  stage: number;
  title: string;
  variant?: 'bazaar' | 'academy';
  items: ShopItemOffer[];
  rerollCount: number;
  rerollCost: number;
}

export interface BankPayoutInfo {
  stage: number;
  principal: number;
  interest: number;
}

export type GambleStationMode = 'fortune_altar' | 'relic_roulette' | 'cursed_dice_pit';

export interface ActiveGambleState {
  stage: number;
  mode: GambleStationMode;
  title: string;
  minWager: number;
}

export type ScrapStationMode = 'salvage_yard' | 'alchemist_crucible' | 'pawn_broker';

export interface ActiveScrapState {
  stage: number;
  mode: ScrapStationMode;
  title: string;
  subtitle: string;
  actionsTaken: number;
  transmutedThisVisit?: boolean;
}

export interface ActiveBlacksmithState {
  stage: number;
  title: string;
  craftMaterialCost: number;
}

export interface GambleOddsBreakdown {
  wager: number;
  bustPct: number;
  commonPct: number;
  rarePct: number;
  epicPct: number;
  legendaryPct: number;
  familiarPct: number;
}

export interface ComebackBonusInfo {
  stage: number;
  gold: number;
  exp: number;
  lossStreak: number;
}

export interface TurnActionOutcome {
  id: string;
  pickNumber: number;
  cardId: string;
  sceneKind:
    | 'hunt'
    | 'quest'
    | 'treasure'
    | 'forge'
    | 'book'
    | 'training'
    | 'recruit'
    | 'gamble';
  actionType: StageCardKind;
  title: string;
  summary: string;
  success: boolean;
  foundNothing?: boolean;
  expGained: number;
  goldDelta: number;
  materialsDelta?: number;
  royaleHpDelta: number;
  leveledUp: boolean;
  newLevel: number;
  badgeLabel?: string;
  diceRoll?: [number, number];
  relicFound?: RelicItem;
  relicEquipped?: boolean;
  companionRecruited?: PlayerCompanion;
  pveCombat?: CombatReplay;
}

export interface CombatantSnapshot {
  id: string;
  name: string;
  classId: HeroClassId | 'monster';
  monsterArchetype?: MonsterArchetype;
  level: number;
  isBot: boolean;
  maxHp: number;
  maxMana: number;
  atk: number;
  def: number;
  spd: number;
  crit: number;
  lifesteal: number;
  ultRegen: number;
  ultimateName: string;
  prepSkillId?: PrepSkillId | null;
  ultimateId?: UltimateChoiceId | null;
  skills: PlayerSkill[];
  unlockedPaths?: BuildPathId[];
  pathCardCounts?: Record<BuildPathId, number>;
  turnSlots?: (TurnSlotEntry | null)[];
  companion?: PlayerCompanion | null;
  companions?: PlayerCompanion[];
  buildProfile?: PlayerBuildProfile;
  buildTitle?: string;
  equippedRelics?: RelicItem[];
  relicPowerScore?: number;
  equippedRelicCount?: number;
  relicUpgradeTotal?: number;
}

export type CombatEventType =
  | 'attack'
  | 'crit'
  | 'active_skill'
  | 'ultimate'
  | 'combo'
  | 'companion'
  | 'thorns'
  | 'relic'
  | 'matchup'
  | 'burn'
  | 'poison'
  | 'fatigue'
  | 'ko';

export interface CombatEvent {
  timeMs: number;
  turnNumber?: number;
  slotIndex?: number;
  actorSide: 'left' | 'right';
  targetSide: 'left' | 'right';
  type: CombatEventType;
  damage: number;
  shieldGained?: number;
  healGained?: number;
  fxTag?:
    | 'fire'
    | 'frost'
    | 'steel'
    | 'storm'
    | 'venom'
    | 'shadow'
    | 'radiant'
    | 'thorns'
    | 'relic_trigger'
    | 'juggernaut'
    | 'flurry'
    | 'executioner'
    | 'beastmaster'
    | 'artificer'
    | 'occultist'
    | 'spiked_tempest'
    | 'juggernaut_cleave'
    | 'guardian_pack'
    | 'runeforged_bastion'
    | 'cursed_iron'
    | 'razor_blitz'
    | 'frenzied_hunt'
    | 'clockwork_overdrive'
    | 'venomous_flurry'
    | 'predators_mark'
    | 'gilded_execution'
    | 'reapers_verdict'
    | 'relic_bound_familiar'
    | 'plague_hound'
    | 'forbidden_reliquary'
    | 'shield'
    | 'heal'
    | 'ultimate'
    | 'matchup';
  skillLabel?: string;
  leftHp: number;
  leftShield: number;
  leftMana: number;
  rightHp: number;
  rightShield: number;
  rightMana: number;
  note: string;
}

export interface CombatSideBreakdown {
  basicDmg: number;
  skillDmg: number;
  relicDmg: number;
  thornsDmg: number;
  companionDmg: number;
  dotDmg: number;
  totalDmg: number;
  shieldAbsorbed: number;
  healingDone: number;
  critCount: number;
  relicProcs: number;
  topSourceLabel: string;
  topSourcePct: number;
}

export interface CombatInitiativeInfo {
  leftDice: number;
  leftSpd: number;
  leftPrepBonus: number;
  leftTotal: number;
  rightDice: number;
  rightSpd: number;
  rightPrepBonus: number;
  rightTotal: number;
  firstSide: 'left' | 'right';
}

export interface CombatReplay {
  id: string;
  mode: 'pve' | 'pvp';
  stage: number;
  biomeHue?: string;
  left: CombatantSnapshot;
  right: CombatantSnapshot;
  initiative?: CombatInitiativeInfo;
  events: CombatEvent[];
  winnerSide: 'left' | 'right';
  durationMs: number;
  royaleDamageToLoser: number;
  isGhostOpponent?: boolean;
  breakdown?: {
    left: CombatSideBreakdown;
    right: CombatSideBreakdown;
    verdictHeadline: string;
    verdictTip: string;
  };
}

export interface PlayerState {
  id: string;
  name: string;
  isBot: boolean;
  connected: boolean;
  classId: HeroClassId;
  royaleHp: number;
  maxRoyaleHp: number;
  eliminated: boolean;
  eliminatedStage: number | null;
  placement: number | null;
  level: number;
  exp: number;
  expToNext: number;
  gold: number;
  forgeMaterials: number;
  picksRemaining: number;
  maxPicksPerStage: number;
  battleDifficultyTier: number;
  readyForNext: boolean;
  wins: number;
  losses: number;
  winStreak: number;
  lossStreak: number;
  lastComebackBonus: ComebackBonusInfo | null;
  pendingBankInterest?: number;
  bankedPrincipal?: number;
  lastBankPayout?: BankPayoutInfo | null;
  activeShop: ActiveShopState | null;
  activeGamble: ActiveGambleState | null;
  activeBlacksmith: ActiveBlacksmithState | null;
  activeScrap: ActiveScrapState | null;
  selectedShopTrip?: ShopTripCategory | null;
  skills: PlayerSkill[];
  unlockedPaths: BuildPathId[]; // Owned Build Paths (strictly gates all drafted cards)
  pathRanks: Partial<Record<BuildPathId, number>>; // Number of times each Path has been picked
  pathCardCounts: Record<BuildPathId, number>; // Card count per Path driving 4 / 8 / 16 / 32 passive synergy scaling
  openingDraftStep: OpeningDraftStep;
  roundStep: RoundStep; // Explicit per-round progression: slot_unlock -> path -> skill_1..3 -> fight -> relic_reward -> shop_trip -> shop -> prepare
  pendingRewardRarity?: GearRarity | null;
  pendingFightOutcome?: 'win' | 'loss' | null;
  pendingFightTier?: 'easy' | 'normal' | 'challenge' | null;
  prepSkillId: PrepSkillId | null; // Equipped Battle-Start Preparation Skill (Row 1 Slot 1)
  ultimateId: UltimateChoiceId | null; // Equipped Ultimate Skill (Row 1 Slot 5)
  starterCardId: TurnCardId; // Default starting Active Skill
  ownedPrepSkills: PrepSkillId[]; // Drafted Preparation Skills available to equip
  ownedUltimates: UltimateChoiceId[]; // Drafted Ultimate Skills available to equip
  ownedPassives: Partial<Record<SkillId, number>>; // Drafted Passive Skills & rank (1..3)
  equippedPassives: (SkillId | null)[]; // Row 2: 5 Passive Slots (2 open initially, unlockable to 5)
  unlockedPassiveSlots: number; // Starts at 2, max 5
  unlockedRelicSlots: number; // Row 3 Relic slots (starts at 1, combined Relic+Companion max 5)
  unlockedCompanionSlots: number; // Row 3 Companion slots (starts at 1, combined Relic+Companion max 5)
  ownedTurnCards: Partial<Record<TurnCardId, number>>; // Owned Active Skill Cards & stack level (1..4)
  turnSlots: (TurnSlotEntry | null)[]; // Row 1 Slots 2–4: 3 ordered Active Skill slots
  buildProfile: PlayerBuildProfile;
  buildTitle: string;
  personalityMotto?: string;
  bonusStats: GearBonus;
  pendingLevelUps: LevelUpDraft[];
  cardChoices: StageCard[];
  shoppingDetourActive?: boolean;
  equippedRelics: RelicItem[]; // Active Relics (up to unlockedRelicSlots)
  relicBag: RelicItem[]; // Non-equipped relics (upgrade, equip, merge, scrap)
  companion: PlayerCompanion | null; // Primary companion (synced to companions[0] ?? null for canvas)
  companions: PlayerCompanion[]; // Active Companions (up to unlockedCompanionSlots)
  ownedCompanions: PlayerCompanion[]; // All recruited companions available to equip
  stats: ComputedCombatStats;
  lastOutcome: TurnActionOutcome | null;
  stageHistory: string[];
  deckBaseExcludedKeys?: string[];
}

export type RoomPhase = 'LOBBY' | 'PREP' | 'BATTLE' | 'ROUND_SUMMARY' | 'GAME_OVER';

export interface RoomSummaryInfo {
  code: string;
  hostName: string;
  phase: RoomPhase;
  playerCount: number;
  botCount: number;
  maxPlayers: number;
  stage: number;
}

export interface DuelPairingSummary {
  id: string;
  leftPlayerId: string;
  rightPlayerId: string;
  leftName: string;
  rightName: string;
  winnerPlayerId: string;
  loserPlayerId: string;
  royaleDamage: number;
  loserEliminated: boolean;
  loserComebackGold?: number;
  loserComebackExp?: number;
  isGhostMatch: boolean;
  rematchLabel?: string;
  rivalTaunt?: string;
  replay: CombatReplay;
}

export interface RoomState {
  code: string;
  hostId: string;
  phase: RoomPhase;
  stage: number;
  maxPlayers: number;
  soloMode: boolean;
  prepDeadlineMs: number | null;
  summaryDeadlineMs: number | null;
  stageTheme: StageThemeConfig;
  players: PlayerState[];
  currentDuels: DuelPairingSummary[];
  championId: string | null;
  serverTimeMs: number;
}

// Client -> Server WebSocket Messages
export interface TransmuteSkillInput {
  kind: 'active' | 'passive' | 'prep' | 'ultimate';
  id: string;
}

export type ClientMessage =
  | { type: 'room:list' }
  | {
      type: 'room:create';
      playerName: string;
      classId: HeroClassId;
      prepSkillId?: PrepSkillId;
      ultimateId?: UltimateChoiceId;
      starterCardId?: TurnCardId;
      deckBaseExcludedKeys?: string[];
      maxPlayers?: number;
      quickSoloBots?: boolean;
    }
  | {
      type: 'room:join';
      code: string;
      playerName: string;
      classId: HeroClassId;
      prepSkillId?: PrepSkillId;
      ultimateId?: UltimateChoiceId;
      starterCardId?: TurnCardId;
      deckBaseExcludedKeys?: string[];
      playerId?: string;
    }
  | {
      type: 'room:quickmatch';
      playerName: string;
      classId: HeroClassId;
      deckBaseExcludedKeys?: string[];
      maxPlayers?: number;
    }
  | { type: 'room:leave' }
  | {
      type: 'lobby:select_class';
      classId: HeroClassId;
      prepSkillId?: PrepSkillId;
      ultimateId?: UltimateChoiceId;
      starterCardId?: TurnCardId;
      deckBaseExcludedKeys?: string[];
    }
  | { type: 'lobby:add_bot'; classId?: HeroClassId }
  | { type: 'lobby:remove_bot'; botId?: string }
  | { type: 'lobby:set_max_players'; maxPlayers: number }
  | { type: 'lobby:start' }
  | { type: 'prep:pick_card'; cardId: string }
  | { type: 'prep:resign_to_shopping' }
  | { type: 'slots:swap'; fromIndex: number; toIndex: number }
  | { type: 'slots:assign'; slotIndex: number; cardId: TurnCardId }
  | { type: 'slots:remove'; slotIndex: number }
  | { type: 'slots:autofill_wait' }
  | { type: 'passive:assign'; slotIndex: number; skillId: SkillId }
  | { type: 'passive:remove'; slotIndex: number }
  | { type: 'companion:assign'; slotIndex: number; companionId: CompanionId }
  | { type: 'companion:remove'; slotIndex: number }
  | { type: 'prep:set_stance'; prepSkillId: PrepSkillId }
  | { type: 'prep:set_ultimate'; ultimateId: UltimateChoiceId }
  | { type: 'relic:equip'; relicId: string; replaceRelicId?: string }
  | { type: 'relic:unequip'; relicId: string }
  | { type: 'relic:upgrade'; relicId: string; useMaterials?: boolean }
  | { type: 'relic:merge'; relicIdA: string; relicIdB: string }
  | { type: 'relic:scrap'; relicId: string }
  | { type: 'blacksmith:craft' }
  | { type: 'blacksmith:close' }
  | { type: 'shop:back_to_trip' }
  | { type: 'shop:buy_item'; itemId: string }
  | { type: 'shop:reroll' }
  | { type: 'shop:bank_skip' }
  | { type: 'shop:transmute_skills'; skills: TransmuteSkillInput[] }
  | { type: 'shop:close' }
  | { type: 'scrap:relic'; relicId: string }
  | { type: 'scrap:materials'; amount: number }
  | { type: 'scrap:skill'; skill: TransmuteSkillInput }
  | { type: 'scrap:pawn_hp' }
  | { type: 'scrap:close' }
  | { type: 'gamble:roll'; wager: number }
  | { type: 'gamble:relic_spin'; relicId: string }
  | { type: 'gamble:dice_roll'; betKind: 'materials' | 'hp'; amount: number }
  | { type: 'gamble:cancel' }
  | { type: 'levelup:pick'; draftId: string; skillId: SkillId }
  | { type: 'prep:proceed_to_fight' }
  | { type: 'prep:finish_early' }
  | { type: 'battle:ready_next' }
  | { type: 'game:play_again' };

// Server -> Client WebSocket Messages
export type ServerMessage =
  | { type: 'connected'; clientId: string }
  | { type: 'room:list_result'; rooms: RoomSummaryInfo[] }
  | { type: 'room:joined'; roomCode: string; playerId: string; room: RoomState }
  | { type: 'room:state'; room: RoomState }
  | { type: 'turn:outcome'; playerId: string; outcome: TurnActionOutcome }
  | { type: 'error'; message: string };
