export type HeroClassId = 'vanguard' | 'shadowblade' | 'pyromancer' | 'warden' | 'necromancer';
export type MonsterArchetype = 'beast' | 'marauder' | 'golem' | 'wraith' | 'yeti';

export type RelicCategory = 'blade' | 'aegis' | 'charm';
export type GearRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type BuildPathId =
  | 'Juggernaut'
  | 'Flurry'
  | 'Executioner'
  | 'Beastmaster'
  | 'Artificer'
  | 'Occultist';

export type SkillTree = BuildPathId;
export type SkillKind = 'passive' | 'active';

export type SkillId =
  | 'juggernaut_passive'
  | 'juggernaut_active'
  | 'flurry_passive'
  | 'flurry_active'
  | 'executioner_passive'
  | 'executioner_active'
  | 'beastmaster_passive'
  | 'beastmaster_active'
  | 'artificer_passive'
  | 'artificer_active'
  | 'occultist_passive'
  | 'occultist_active';

export interface BuildPathMeta {
  id: BuildPathId;
  shortRole: string;
  summary: string;
  counters: [BuildPathId, BuildPathId];
  weakTo: [BuildPathId, BuildPathId];
  evenVs: BuildPathId;
  whyStrong: string;
  whyWeak: string;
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
  cooldownSec: number;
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
  cooldownSec?: number;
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
}

export interface RelicItem {
  id: string;
  name: string;
  category: RelicCategory;
  rarity: GearRarity;
  tier: number;
  upgradeLevel: number;
  bonus: GearBonus;
  powerScore: number;
  scrapValue: number;
  scrapMaterials: number;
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
  };
  growthPerLevel: {
    maxHp: number;
    atk: number;
    def: number;
    spd: number;
  };
}

export interface ComputedCombatStats {
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  crit: number;
  lifesteal: number;
  powerRating: number;
}

export type StageCardKind =
  | 'battle'
  | 'quest'
  | 'merchant_shop'
  | 'blacksmith_forge'
  | 'gamble_shrine'
  | 'relic_vault'
  | 'treasure_hunter'
  | 'skill_book'
  | 'training'
  | 'recruit';

export interface StageCard {
  id: string;
  kind: StageCardKind;
  isRare: boolean;
  title: string;
  categoryLabel: string;
  description: string;
  rewardSummary: string;
  monsterStats?: {
    name: string;
    archetype: MonsterArchetype;
    maxHp: number;
    atk: number;
    def: number;
    spd: number;
    crit: number;
    expReward: number;
    goldReward: number;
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
}

export interface StageThemeConfig {
  stage: number;
  name: string;
  regionLabel: string;
  description: string;
  biomeHue: string;
}

export type ShopItemKind = 'relic' | 'exp_scroll' | 'war_tonic' | 'crown_salve' | 'skill_tome';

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
}

export interface ActiveShopState {
  stage: number;
  title: string;
  items: ShopItemOffer[];
}

export interface ActiveGambleState {
  stage: number;
  title: string;
  minWager: number;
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
  royaleHpDelta: number;
  leveledUp: boolean;
  newLevel: number;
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
  ultimateName: string;
  skills: PlayerSkill[];
  companion?: PlayerCompanion | null;
  buildProfile?: PlayerBuildProfile;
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
  | 'matchup'
  | 'burn'
  | 'poison'
  | 'fatigue'
  | 'ko';

export interface CombatEvent {
  timeMs: number;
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

export interface CombatReplay {
  id: string;
  mode: 'pve' | 'pvp';
  stage: number;
  biomeHue?: string;
  left: CombatantSnapshot;
  right: CombatantSnapshot;
  events: CombatEvent[];
  winnerSide: 'left' | 'right';
  durationMs: number;
  royaleDamageToLoser: number;
  isGhostOpponent?: boolean;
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
  activeShop: ActiveShopState | null;
  activeGamble: ActiveGambleState | null;
  activeBlacksmith: ActiveBlacksmithState | null;
  skills: PlayerSkill[];
  buildProfile: PlayerBuildProfile;
  bonusStats: GearBonus;
  pendingLevelUps: LevelUpDraft[];
  cardChoices: StageCard[];
  shoppingDetourActive?: boolean;
  equippedRelics: RelicItem[]; // max 3 equipped relics!
  relicBag: RelicItem[]; // non-equipped relics (upgrade, equip, merge, scrap)
  companion: PlayerCompanion | null;
  stats: ComputedCombatStats;
  lastOutcome: TurnActionOutcome | null;
  stageHistory: string[];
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
export type ClientMessage =
  | { type: 'room:list' }
  | {
      type: 'room:create';
      playerName: string;
      classId: HeroClassId;
      maxPlayers?: number;
      quickSoloBots?: boolean;
    }
  | {
      type: 'room:join';
      code: string;
      playerName: string;
      classId: HeroClassId;
      playerId?: string;
    }
  | { type: 'room:leave' }
  | { type: 'lobby:select_class'; classId: HeroClassId }
  | { type: 'lobby:add_bot'; classId?: HeroClassId }
  | { type: 'lobby:remove_bot'; botId?: string }
  | { type: 'lobby:set_max_players'; maxPlayers: number }
  | { type: 'lobby:start' }
  | { type: 'prep:pick_card'; cardId: string }
  | { type: 'prep:resign_to_shopping' }
  | { type: 'relic:equip'; relicId: string; replaceRelicId?: string }
  | { type: 'relic:unequip'; relicId: string }
  | { type: 'relic:upgrade'; relicId: string; useMaterials?: boolean }
  | { type: 'relic:merge'; relicIdA: string; relicIdB: string }
  | { type: 'relic:scrap'; relicId: string }
  | { type: 'blacksmith:craft' }
  | { type: 'blacksmith:close' }
  | { type: 'shop:buy_item'; itemId: string }
  | { type: 'shop:close' }
  | { type: 'gamble:roll'; wager: number }
  | { type: 'gamble:cancel' }
  | { type: 'levelup:pick'; draftId: string; skillId: SkillId }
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
