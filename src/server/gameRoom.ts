import { simulateCombat, playerToCombatant } from '../shared/combatEngine';
import {
  ALL_COMPANION_IDS,
  autofillEmptySlotsWithWait,
  BLACKSMITH_CRAFT_MATERIAL_COST,
  BOT_ROSTER,
  BUILD_PATH_META,
  canPlaceCardAtSlot,
  CLASS_STARTING_PATH,
  COMPANION_CATALOG,
  computeBankInterest,
  computeBuildProfile,
  computeBuildTitle,
  computeGambleOdds,
  computeHeroStats,
  createEmptyPathCardCounts,
  createInitialOwnedTurnCards,
  createInitialTurnSlots,
  createStarterRelic,
  draftTurnCardIntoLibrary,
  expRequiredForLevel,
  formatBonusLine,
  generateAcademyInventory,
  generateCardChoices,
  generateFightStepCards,
  generateRelicItem,
  generateRelicRewardCards,
  generateShopInventory,
  generateShoppingCardChoices,
  generateShopTripChoices,
  generateSlotUnlockCards,
  generateUnifiedSkillCards,
  getClassPrepOptions,
  getClassStarterSkillOptions,
  getClassUltimateOptions,
  getDefaultPrepSkill,
  getDefaultStarterCardId,
  getDefaultUltimateId,
  getPathPrimarySkillIds,
  getPathSynergyTier,
  getRelicUpgradeCost,
  getRelicUpgradeMaterialCost,
  getRivalPreDuelTaunt,
  getStageTheme,
  HERO_CLASSES,
  MAX_EQUIPPED_COMPANIONS,
  MAX_EQUIPPED_RELICS,
  MAX_GEAR_COMPANION_SLOTS,
  MAX_MANA,
  MAX_PASSIVE_SLOTS,
  MAX_RELIC_BAG,
  MAX_TURN_SLOTS,
  mergeTwoRelics,
  PATH_GRANDMASTER_BONUS,
  PATH_HIGH_TIER_CARD,
  PREP_SKILL_CATALOG,
  RARITY_ORDER,
  rollRarity,
  SKILL_CATALOG,
  STARTING_GOLD,
  STARTING_ROYALE_HP,
  TREE_SYNERGIES,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
  upgradeRelicStats,
  validateTurnSequence,
} from '../shared/gameData';
import {
  BuildPathId,
  CombatantSnapshot,
  CompanionId,
  DuelPairingSummary,
  GearBonus,
  GearRarity,
  HeroClassId,
  PlayerCompanion,
  PlayerState,
  PrepSkillId,
  RelicItem,
  RoomPhase,
  RoomState,
  RoomSummaryInfo,
  RoundStep,
  SkillId,
  StageCard,
  StageThemeConfig,
  TransmuteSkillInput,
  TurnActionOutcome,
  TurnCardId,
  UltimateChoiceId,
} from '../shared/gameTypes';

const ROUND_STEP_REMAINING: Record<RoundStep, number> = {
  slot_unlock: 10,
  path: 9,
  skill_1: 8,
  skill_2: 7,
  skill_3: 6,
  pre_fight_prep: 5,
  fight: 4,
  relic_reward: 3,
  shop_trip: 2,
  shop: 1,
  prepare: 0,
};

const PREP_DURATION_MULTIPLAYER_MS = 115_000;
const BATTLE_AUTO_ADVANCE_MS = 48_000;

export class GameRoom {
  public readonly code: string;
  public hostId: string;
  public phase: RoomPhase = 'LOBBY';
  public stage = 1;
  public maxPlayers: number;
  public prepDeadlineMs: number | null = null;
  public summaryDeadlineMs: number | null = null;
  public stageTheme: StageThemeConfig;
  public players: PlayerState[] = [];
  public currentDuels: DuelPairingSummary[] = [];
  public championId: string | null = null;
  public lastActivityMs: number = Date.now();
  private lastOpponents: Map<string, string> = new Map();
  private headToHead: Map<string, { stage: number; winnerId: string; winnerName: string }> =
    new Map();
  private phaseTimer: ReturnType<typeof setTimeout> | null = null;
  private onStateChanged: (room: GameRoom) => void;

  constructor(
    code: string,
    hostPlayer: PlayerState,
    maxPlayers: number,
    onStateChanged: (room: GameRoom) => void
  ) {
    this.code = code;
    this.hostId = hostPlayer.id;
    this.maxPlayers = Math.min(8, Math.max(2, maxPlayers));
    this.stageTheme = getStageTheme(1);
    this.players = [hostPlayer];
    this.onStateChanged = onStateChanged;
  }

  public isSoloHumanRoom(): boolean {
    const aliveHumans = this.players.filter((p) => !p.isBot && !p.eliminated);
    return aliveHumans.length <= 1;
  }

  public getSummary(): RoomSummaryInfo {
    const bots = this.players.filter((p) => p.isBot).length;
    const host = this.players.find((p) => p.id === this.hostId) ?? this.players[0];
    return {
      code: this.code,
      hostName: host?.name ?? 'Host',
      phase: this.phase,
      playerCount: this.players.length,
      botCount: bots,
      maxPlayers: this.maxPlayers,
      stage: this.stage,
    };
  }

  public getStateForPlayer(viewerId?: string): RoomState {
    // Players can scout other contenders' Build Paths (primary + splash), NEVER their exact individual skills!
    const sanitizedPlayers = this.players.map((p) => {
      if (!viewerId || p.id === viewerId) return p;
      return {
        ...p,
        skills: [],
        turnSlots: [],
        ownedTurnCards: {},
        ownedPrepSkills: [],
        ownedUltimates: [],
        ownedPassives: {},
        equippedPassives: [],
        ownedCompanions: [],
        pendingLevelUps: [],
        cardChoices: [],
        relicBag: [],
        activeShop: null,
        activeGamble: null,
        activeBlacksmith: null,
        activeScrap: null,
      };
    });

    return {
      code: this.code,
      hostId: this.hostId,
      phase: this.phase,
      stage: this.stage,
      maxPlayers: this.maxPlayers,
      soloMode: this.isSoloHumanRoom(),
      prepDeadlineMs: this.prepDeadlineMs,
      summaryDeadlineMs: this.summaryDeadlineMs,
      stageTheme: this.stageTheme,
      players: sanitizedPlayers,
      currentDuels: this.currentDuels,
      championId: this.championId,
      serverTimeMs: Date.now(),
    };
  }

  private getRivalPrimaryPaths(excludePlayerId: string): BuildPathId[] {
    return this.players
      .filter((p) => p.id !== excludePlayerId && !p.eliminated && p.buildProfile?.primaryPath)
      .map((p) => p.buildProfile.primaryPath as BuildPathId);
  }

  public touch(): void {
    this.lastActivityMs = Date.now();
  }

  public clearTimers(): void {
    if (this.phaseTimer) {
      clearTimeout(this.phaseTimer);
      this.phaseTimer = null;
    }
  }

  public addHumanPlayer(
    id: string,
    name: string,
    classId: HeroClassId,
    loadout?: HeroStarterLoadout
  ): PlayerState | string {
    this.touch();
    const existing = this.players.find((p) => p.id === id);
    if (existing) {
      existing.connected = true;
      return existing;
    }

    if (this.phase !== 'LOBBY') {
      return 'This match is already underway.';
    }

    if (this.players.length >= this.maxPlayers) {
      const botIndex = this.players.findIndex((p) => p.isBot);
      if (botIndex >= 0) {
        this.players.splice(botIndex, 1);
      } else {
        return 'Room is full.';
      }
    }

    const sanitizedName = name.trim().slice(0, 18) || 'Challenger';
    const player = createPlayerState(id, sanitizedName, classId, false, undefined, loadout);
    this.players.push(player);
    this.onStateChanged(this);
    return player;
  }

  public markDisconnected(playerId: string): void {
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return;
    player.connected = false;
    this.touch();

    if (this.phase === 'LOBBY') {
      this.players = this.players.filter((p) => p.id !== playerId);
      if (this.hostId === playerId) {
        const nextHuman = this.players.find((p) => !p.isBot);
        if (nextHuman) {
          this.hostId = nextHuman.id;
        }
      }
    }
    this.onStateChanged(this);
  }

  public removePlayer(playerId: string): void {
    this.players = this.players.filter((p) => p.id !== playerId);
    if (this.hostId === playerId) {
      const nextHuman = this.players.find((p) => !p.isBot);
      if (nextHuman) {
        this.hostId = nextHuman.id;
      }
    }
    this.touch();
    this.onStateChanged(this);
  }

  public hasConnectedHumans(): boolean {
    return this.players.some((p) => !p.isBot && p.connected);
  }

  public selectClass(
    playerId: string,
    classId: HeroClassId,
    loadout?: HeroStarterLoadout
  ): string | null {
    if (this.phase !== 'LOBBY') return 'Class can only be changed in the lobby.';
    if (!HERO_CLASSES[classId]) return 'Unknown class.';
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return 'Player not found.';

    const pathInit = createStartingPathState(classId);
    player.classId = classId;
    player.equippedRelics = [createStarterRelic(classId)];
    player.prepSkillId = null;
    player.ultimateId = null;
    player.starterCardId = 'basic_attack';
    player.ownedPrepSkills = [];
    player.ownedUltimates = [];
    player.ownedTurnCards = createInitialOwnedTurnCards();
    player.turnSlots = createInitialTurnSlots();
    player.unlockedPaths = pathInit.unlockedPaths;
    player.pathRanks = pathInit.pathRanks;
    player.pathCardCounts = pathInit.pathCardCounts;
    player.ownedPassives = pathInit.ownedPassives;
    player.equippedPassives = pathInit.equippedPassives;
    player.unlockedPassiveSlots = 2;
    player.unlockedRelicSlots = 1;
    player.unlockedCompanionSlots = 1;
    player.companions = [];
    player.ownedCompanions = [];
    player.companion = null;
    player.skills = pathInit.skills;
    player.bonusStats = pathInit.bonusStats;
    player.relicBag = [];
    player.deckBaseExcludedKeys = loadout?.deckBaseExcludedKeys
      ? loadout.deckBaseExcludedKeys.slice(0, 64)
      : undefined;
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public setMaxPlayers(requesterId: string, maxPlayers: number): string | null {
    if (this.phase !== 'LOBBY') return 'Cannot resize after match starts.';
    if (requesterId !== this.hostId) return 'Only the room host can change match size.';
    const clamped = Math.min(8, Math.max(2, maxPlayers));
    this.maxPlayers = clamped;
    while (this.players.length > clamped) {
      const botIdx = [...this.players].reverse().findIndex((p) => p.isBot);
      if (botIdx >= 0) {
        this.players.splice(this.players.length - 1 - botIdx, 1);
      } else {
        break;
      }
    }
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public addBot(requesterId: string, forcedClass?: HeroClassId): string | null {
    if (this.phase !== 'LOBBY') return 'Bots can only be added in the lobby.';
    if (requesterId !== this.hostId) return 'Only the host can manage bots.';
    if (this.players.length >= this.maxPlayers) return 'Room is already at full capacity.';

    const usedNames = new Set(this.players.map((p) => p.name));
    const available = BOT_ROSTER.find((b) => !usedNames.has(b.name)) ?? {
      name: `Bot ${this.players.length + 1}`,
      preferredClass: (
        ['vanguard', 'shadowblade', 'pyromancer', 'warden', 'necromancer', 'megumin'] as HeroClassId[]
      )[this.players.length % 6],
      motto: 'Let your build speak on the arena floor.',
    };

    const classId = forcedClass ?? available.preferredClass;
    const botId = `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const bot = createPlayerState(botId, available.name, classId, true, available.motto);
    this.players.push(bot);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public removeBot(requesterId: string, botId?: string): string | null {
    if (this.phase !== 'LOBBY') return 'Bots can only be removed in the lobby.';
    if (requesterId !== this.hostId) return 'Only the host can manage bots.';
    const idx = botId
      ? this.players.findIndex((p) => p.id === botId && p.isBot)
      : [...this.players].reverse().findIndex((p) => p.isBot) >= 0
        ? this.players.length - 1 - [...this.players].reverse().findIndex((p) => p.isBot)
        : -1;
    if (idx < 0) return 'No bots to remove.';
    this.players.splice(idx, 1);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public startMatch(requesterId: string): string | null {
    if (this.phase !== 'LOBBY') return 'Match already started.';
    if (requesterId !== this.hostId) return 'Only the host can start the match.';

    while (this.players.length < this.maxPlayers) {
      const err = this.addBot(requesterId);
      if (err) break;
    }

    if (this.players.length < 2) {
      return 'Need at least 2 fighters to begin.';
    }

    this.stage = 1;
    this.championId = null;
    this.currentDuels = [];
    this.lastOpponents.clear();
    this.headToHead.clear();

    for (const p of this.players) {
      resetPlayerForNewMatch(p);
    }

    this.enterPrepStage(1);
    return null;
  }

  public playAgain(requesterId: string): string | null {
    if (requesterId !== this.hostId && !this.isSoloHumanRoom()) {
      return 'Only the host can restart the match.';
    }
    this.clearTimers();
    this.phase = 'LOBBY';
    this.stage = 1;
    this.championId = null;
    this.currentDuels = [];
    this.headToHead.clear();
    this.prepDeadlineMs = null;
    this.summaryDeadlineMs = null;
    this.stageTheme = getStageTheme(1);

    for (const p of this.players) {
      resetPlayerForNewMatch(p);
    }

    this.touch();
    this.onStateChanged(this);
    return null;
  }

  private enterPrepStage(stageNum: number): void {
    this.clearTimers();
    this.stage = stageNum;
    this.phase = 'PREP';
    this.stageTheme = getStageTheme(stageNum);
    this.currentDuels = [];
    this.summaryDeadlineMs = null;

    for (const p of this.players) {
      if (!p.eliminated) {
        const canUnlockAnySlot =
          p.unlockedPassiveSlots < MAX_PASSIVE_SLOTS ||
          p.unlockedRelicSlots + p.unlockedCompanionSlots < MAX_GEAR_COMPANION_SLOTS;
        const startStep: RoundStep =
          stageNum === 1 ? 'skill_1' : canUnlockAnySlot ? 'slot_unlock' : 'path';
        const totalSteps = ROUND_STEP_REMAINING[startStep];

        // Pay out Royal Bank +20% interest from skipped shop in previous round
        if ((p.pendingBankInterest ?? 0) > 0) {
          const interest = p.pendingBankInterest ?? 0;
          const principal = p.bankedPrincipal ?? 0;
          p.gold += interest;
          p.lastBankPayout = {
            stage: stageNum,
            principal,
            interest,
          };
          p.pendingBankInterest = 0;
          p.bankedPrincipal = 0;
        } else if (p.lastBankPayout && p.lastBankPayout.stage < stageNum) {
          p.lastBankPayout = null;
        }

        p.openingDraftStep = 'done';
        p.roundStep = startStep;
        p.pendingRewardRarity = null;
        p.pendingFightOutcome = null;
        p.pendingFightTier = null;
        p.picksRemaining = totalSteps;
        p.maxPicksPerStage = totalSteps;
        p.readyForNext = false;
        p.activeShop = null;
        p.activeGamble = null;
        p.activeBlacksmith = null;
        p.activeScrap = null;
        p.selectedShopTrip = null;
        p.shoppingDetourActive = false;
        p.lastOutcome = null;
        p.stageHistory = [];
        this.dealCardsForRoundStep(p);
      }
    }

    const solo = this.isSoloHumanRoom();
    if (!solo) {
      this.prepDeadlineMs = Date.now() + PREP_DURATION_MULTIPLAYER_MS;
      this.phaseTimer = setTimeout(() => {
        this.resolvePrepAndStartBattle();
      }, PREP_DURATION_MULTIPLAYER_MS);
    } else {
      this.prepDeadlineMs = null;
    }

    this.touch();
    this.onStateChanged(this);

    const aliveHumans = this.players.filter((p) => !p.isBot && !p.eliminated);
    if (aliveHumans.length === 0) {
      this.resolvePrepAndStartBattle();
    }
  }

  public pickCard(
    playerId: string,
    cardId: string
  ): { outcome?: TurnActionOutcome; error?: string } {
    if (this.phase !== 'PREP') return { error: 'Cards can only be picked during Preparation.' };
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return { error: 'Player not found.' };
    if (player.eliminated) return { error: 'Eliminated players cannot pick cards.' };
    if (player.activeShop) {
      return { error: 'Finish shopping or close the shop first.' };
    }
    if (player.activeGamble) {
      return { error: 'Place your wager or leave the gambling hall first.' };
    }
    if (player.activeBlacksmith) {
      return { error: 'Finish forging or leave the Master Forge first.' };
    }
    if (player.activeScrap) {
      return { error: 'Finish scrapping or leave the station first.' };
    }
    if (player.roundStep === 'pre_fight_prep') {
      return {
        error: 'Arrange your deck and click Continue to Fight when ready.',
      };
    }
    if (player.roundStep === 'prepare' || player.picksRemaining <= 0) {
      return {
        error: 'All round steps complete. Arrange your 3x5 loadout and click Enter 1v1 Arena when ready!',
      };
    }

    const card = player.cardChoices.find((c) => c.id === cardId);
    if (!card) return { error: 'That card is no longer offered.' };

    if (card.kind === 'battle') {
      const seqCheck = validateTurnSequence(player.turnSlots);
      if (!seqCheck.valid) {
        return { error: seqCheck.reason ?? `Fill all ${MAX_TURN_SLOTS} Active Skill slots before fighting!` };
      }
    }

    const result = this.executeCardPick(player, card);
    if (result.error) return result;

    // Advance bots in lockstep with the player
    const botsToAdvance = this.players.filter(
      (b) => b.isBot && !b.eliminated && b.picksRemaining > player.picksRemaining
    );
    for (const bot of botsToAdvance) {
      this.executeBotPick(bot);
    }

    this.touch();
    this.onStateChanged(this);

    return result;
  }

  public resignToShopping(_playerId: string): string | null {
    return 'Shopping opens automatically right after your Relic Reward each round.';
  }

  // ---- Turn Sequence Slot Ordering, Cooldown Validation, Prep & Ultimate Assembly ----

  public swapTurnSlots(playerId: string, fromIndex: number, toIndex: number): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (
      !Number.isInteger(fromIndex) ||
      !Number.isInteger(toIndex) ||
      fromIndex < 0 ||
      fromIndex >= MAX_TURN_SLOTS ||
      toIndex < 0 ||
      toIndex >= MAX_TURN_SLOTS
    ) {
      return 'Invalid Turn Slot index.';
    }
    if (fromIndex === toIndex) return null;

    const nextSlots = Array.from(
      { length: MAX_TURN_SLOTS },
      (_, i) => (player.turnSlots[i] ? { ...player.turnSlots[i]! } : null)
    );
    const temp = nextSlots[fromIndex];
    nextSlots[fromIndex] = nextSlots[toIndex];
    nextSlots[toIndex] = temp;

    for (const idx of [fromIndex, toIndex]) {
      const entry = nextSlots[idx];
      if (entry) {
        const check = canPlaceCardAtSlot(nextSlots, idx, entry.cardId);
        if (!check.ok) {
          return `Cannot swap: ${TURN_CARD_CATALOG[entry.cardId].name} (${check.reason})`;
        }
      }
    }

    player.turnSlots = nextSlots;
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public removeTurnSlot(playerId: string, slotIndex: number): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_TURN_SLOTS) {
      return 'Invalid Turn Slot index.';
    }
    if (!player.turnSlots[slotIndex]) return null;

    player.turnSlots[slotIndex] = null;
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public assignTurnSlot(playerId: string, slotIndex: number, cardId: TurnCardId): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_TURN_SLOTS) {
      return 'Invalid Turn Slot index.';
    }
    const def = TURN_CARD_CATALOG[cardId];
    if (!def) return 'Unknown skill card.';
    const ownedStacks = def.isFree ? 1 : (player.ownedTurnCards[cardId] ?? 0);
    if (!def.isFree && ownedStacks <= 0) {
      return `Draft ${def.name} first before slotting it.`;
    }

    const nextSlots = Array.from(
      { length: MAX_TURN_SLOTS },
      (_, i) => (player.turnSlots[i] ? { ...player.turnSlots[i]! } : null)
    );
    const check = canPlaceCardAtSlot(nextSlots, slotIndex, cardId);
    if (!check.ok) {
      return `${def.name}: ${check.reason}`;
    }

    nextSlots[slotIndex] = { cardId, stacks: ownedStacks };
    player.turnSlots = nextSlots;
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public autofillWaitSlots(playerId: string): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    player.turnSlots = autofillEmptySlotsWithWait(player.turnSlots);
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public setPrepStance(playerId: string, prepSkillId: PrepSkillId): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    if (!PREP_SKILL_CATALOG[prepSkillId]) return 'Unknown Preparation skill.';
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.ownedPrepSkills.includes(prepSkillId)) {
      return 'Draft that Preparation skill before equipping it.';
    }
    player.prepSkillId = prepSkillId;
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public setUltimateChoice(playerId: string, ultimateId: UltimateChoiceId): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    if (!ULTIMATE_CHOICE_CATALOG[ultimateId]) return 'Unknown Ultimate.';
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.ownedUltimates.includes(ultimateId)) {
      return 'Draft that Ultimate before equipping it.';
    }
    player.ultimateId = ultimateId;
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  // ---- Row 2 Passive Slot Management (5 slots, starts with 2 open) ----

  public assignPassiveSlot(playerId: string, slotIndex: number, skillId: SkillId): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= player.unlockedPassiveSlots) {
      return 'That Passive slot is still locked. Unlock extra slots every 3 rounds!';
    }
    if (!SKILL_CATALOG[skillId]) return 'Unknown Passive skill.';
    if ((player.ownedPassives[skillId] ?? 0) <= 0) {
      return `Draft ${SKILL_CATALOG[skillId].name} first before equipping it.`;
    }

    // Ensure equippedPassives array has length MAX_PASSIVE_SLOTS
    while (player.equippedPassives.length < MAX_PASSIVE_SLOTS) {
      player.equippedPassives.push(null);
    }

    // If this passive is already equipped in another slot, swap the two slots
    const existingIdx = player.equippedPassives.findIndex(
      (id, idx) => id === skillId && idx < player.unlockedPassiveSlots
    );
    if (existingIdx >= 0 && existingIdx !== slotIndex) {
      const displaced = player.equippedPassives[slotIndex];
      player.equippedPassives[slotIndex] = skillId;
      player.equippedPassives[existingIdx] = displaced;
    } else {
      player.equippedPassives[slotIndex] = skillId;
    }

    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public removePassiveSlot(playerId: string, slotIndex: number): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= player.unlockedPassiveSlots) {
      return 'Invalid Passive slot.';
    }
    if (!player.equippedPassives[slotIndex]) return null;
    player.equippedPassives[slotIndex] = null;
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  // ---- Row 3 Companion Slot Management (starts with 1 open, expandable every 3 rounds) ----

  public assignCompanionSlot(
    playerId: string,
    slotIndex: number,
    companionId: CompanionId
  ): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (
      !Number.isInteger(slotIndex) ||
      slotIndex < 0 ||
      slotIndex >= player.unlockedCompanionSlots
    ) {
      return 'That Companion slot is still locked. Unlock extra slots every 3 rounds!';
    }
    const owned = player.ownedCompanions.find((c) => c.id === companionId);
    if (!owned) return 'Recruit that Companion first before equipping it.';

    const existingIdx = player.companions.findIndex((c) => c.id === companionId);
    if (existingIdx >= 0) {
      if (existingIdx !== slotIndex && slotIndex < player.companions.length) {
        const tmp = player.companions[slotIndex];
        player.companions[slotIndex] = { ...owned };
        player.companions[existingIdx] = tmp;
      }
    } else if (slotIndex < player.companions.length) {
      player.companions[slotIndex] = { ...owned };
    } else if (player.companions.length < player.unlockedCompanionSlots) {
      player.companions.push({ ...owned });
    } else {
      player.companions[player.unlockedCompanionSlots - 1] = { ...owned };
    }

    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public removeCompanionSlot(playerId: string, slotIndex: number): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= player.companions.length) {
      return null;
    }
    player.companions.splice(slotIndex, 1);
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  // ---- Free Relic Management during PREP (Equip / Unequip / Upgrade / Merge / Scrap) ----

  public equipRelic(playerId: string, relicId: string, replaceRelicId?: string): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;

    const bagIdx = player.relicBag.findIndex((r) => r.id === relicId);
    if (bagIdx < 0) return 'Relic not found in your unequipped bag.';

    const relic = player.relicBag[bagIdx];
    const maxSlots = Math.max(1, player.unlockedRelicSlots);

    if (player.equippedRelics.length < maxSlots) {
      player.relicBag.splice(bagIdx, 1);
      player.equippedRelics.push(relic);
    } else {
      const replaceIdx = replaceRelicId
        ? player.equippedRelics.findIndex((r) => r.id === replaceRelicId)
        : findWeakestRelicIndex(player.equippedRelics);
      if (replaceIdx < 0) return 'Choose a relic slot to swap.';
      const swappedOut = player.equippedRelics[replaceIdx];
      player.equippedRelics[replaceIdx] = relic;
      player.relicBag[bagIdx] = swappedOut;
    }

    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public unequipRelic(playerId: string, relicId: string): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;

    const eqIdx = player.equippedRelics.findIndex((r) => r.id === relicId);
    if (eqIdx < 0) return 'Relic is not currently equipped.';
    if (player.relicBag.length >= MAX_RELIC_BAG) {
      return 'Relic bag is full. Scrap or merge a relic first.';
    }

    const [removed] = player.equippedRelics.splice(eqIdx, 1);
    player.relicBag.push(removed);
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public upgradeRelic(
    playerId: string,
    relicId: string,
    useMaterials = true
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeBlacksmith) {
      return { error: 'Visit a Blacksmith card to temper & upgrade Relics.' };
    }

    const loc = findRelicLocation(player, relicId);
    if (!loc) return { error: 'Relic not found.' };

    const relic = loc.list[loc.index];
    let goldDelta = 0;
    let materialsDelta = 0;
    if (useMaterials) {
      const matCost = getRelicUpgradeMaterialCost(relic);
      if (player.forgeMaterials < matCost) {
        return {
          error: `Not enough Forge Materials. Tempering ${relic.name} requires ${matCost} Materials.`,
        };
      }
      player.forgeMaterials -= matCost;
      materialsDelta = -matCost;
    } else {
      const cost = getRelicUpgradeCost(relic);
      if (player.gold < cost) {
        return { error: `Not enough Gold. Upgrading ${relic.name} requires ${cost} Gold.` };
      }
      player.gold -= cost;
      goldDelta = -cost;
    }

    const upgraded = upgradeRelicStats(relic);
    loc.list[loc.index] = upgraded;
    player.stageHistory.push(`Forge: ${upgraded.name} +${upgraded.upgradeLevel}`);
    recomputePlayerStats(player);

    const outcome: TurnActionOutcome = {
      id: `forge-upg-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: 'blacksmith-upgrade',
      sceneKind: 'forge',
      actionType: 'blacksmith_forge',
      badgeLabel: useMaterials ? `TEMPERED +${upgraded.upgradeLevel}` : `UPGRADED +${upgraded.upgradeLevel}`,
      title: `${upgraded.name} +${upgraded.upgradeLevel}`,
      summary: `Reinforced on the anvil — now grants ${formatBonusLine(upgraded.bonus)}.`,
      success: true,
      expGained: 0,
      goldDelta,
      materialsDelta,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
      relicFound: upgraded,
      relicEquipped: loc.isEquipped,
    };
    player.lastOutcome = outcome;
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public mergeRelics(
    playerId: string,
    relicIdA: string,
    relicIdB: string
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    if (relicIdA === relicIdB) return { error: 'Pick two different relics to merge.' };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeBlacksmith) {
      return { error: 'Visit a Blacksmith card to merge Relics.' };
    }

    const locA = findRelicLocation(player, relicIdA);
    const locB = findRelicLocation(player, relicIdB);
    if (!locA || !locB) return { error: 'One or both relics could not be found.' };

    const itemA = locA.list[locA.index];
    const itemB = locB.list[locB.index];
    if (itemA.rarity !== itemB.rarity) {
      return { error: 'Merge requires two Relics of the same rarity (e.g., Common + Common → Rare).' };
    }

    const maxSlots = Math.max(1, player.unlockedRelicSlots);
    const shouldEquip =
      locA.isEquipped || locB.isEquipped || player.equippedRelics.length < maxSlots;

    // Remove both source relics safely
    player.equippedRelics = player.equippedRelics.filter(
      (r) => r.id !== relicIdA && r.id !== relicIdB
    );
    player.relicBag = player.relicBag.filter((r) => r.id !== relicIdA && r.id !== relicIdB);

    const fused = mergeTwoRelics(itemA, itemB, this.stage);
    const equippedNow = shouldEquip && player.equippedRelics.length < maxSlots;
    if (equippedNow) {
      player.equippedRelics.push(fused);
    } else {
      player.relicBag.push(fused);
    }

    player.stageHistory.push(`Merged: ${fused.name} (${fused.rarity})`);
    recomputePlayerStats(player);

    const outcome: TurnActionOutcome = {
      id: `forge-merge-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: 'blacksmith-merge',
      sceneKind: 'forge',
      actionType: 'blacksmith_forge',
      badgeLabel: `FUSED · ${fused.rarity.toUpperCase()}`,
      title: `Fused: ${fused.name}`,
      summary: `Combined ${itemA.name} + ${itemB.name} into ${fused.rarity.toUpperCase()} ${fused.name} (${formatBonusLine(fused.bonus)}).`,
      success: true,
      expGained: 0,
      goldDelta: 0,
      materialsDelta: 0,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
      relicFound: fused,
      relicEquipped: equippedNow,
    };
    player.lastOutcome = outcome;
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public scrapRelic(
    playerId: string,
    relicId: string
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeBlacksmith) {
      return { error: 'Visit a Blacksmith card to scrap Relics for Materials.' };
    }

    const loc = findRelicLocation(player, relicId);
    if (!loc) return { error: 'Relic not found.' };

    const [removed] = loc.list.splice(loc.index, 1);
    player.forgeMaterials += removed.scrapMaterials;
    player.gold += removed.scrapValue;
    player.stageHistory.push(
      `Scrapped ${removed.name} (+${removed.scrapMaterials} Mat · +${removed.scrapValue}g)`
    );
    recomputePlayerStats(player);

    const outcome: TurnActionOutcome = {
      id: `forge-scrap-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: 'blacksmith-scrap',
      sceneKind: 'forge',
      actionType: 'blacksmith_forge',
      badgeLabel: 'SMELTED',
      title: `Scrapped ${removed.name}`,
      summary: `Recovered +${removed.scrapMaterials} Forge Materials and +${removed.scrapValue} Gold.`,
      success: true,
      expGained: 0,
      goldDelta: removed.scrapValue,
      materialsDelta: removed.scrapMaterials,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
    };
    player.lastOutcome = outcome;
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public craftRelicFromMaterials(
    playerId: string
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeBlacksmith) {
      return { error: 'Visit a Blacksmith card to forge Relics from Materials.' };
    }

    const cost = player.activeBlacksmith.craftMaterialCost;
    if (player.forgeMaterials < cost) {
      return {
        error: `Need ${cost} Forge Materials to craft a Relic (you have ${player.forgeMaterials}).`,
      };
    }

    player.forgeMaterials -= cost;
    const minRarity: GearRarity = this.stage >= 3 ? 'epic' : 'rare';
    const crafted = generateRelicItem(this.stage, rollRarity(this.stage, minRarity));
    const placement = grantRelicToPlayer(player, crafted);
    player.stageHistory.push(`Crafted: ${crafted.name} (${crafted.rarity})`);
    recomputePlayerStats(player);

    const outcome: TurnActionOutcome = {
      id: `forge-craft-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: 'blacksmith-craft',
      sceneKind: 'forge',
      actionType: 'blacksmith_forge',
      badgeLabel: `FORGED · ${crafted.rarity.toUpperCase()}`,
      title: `Forged: ${crafted.name}`,
      summary: `Smelted ${cost}M into ${crafted.rarity.toUpperCase()} ${crafted.name} (${formatBonusLine(crafted.bonus)})${placement.equipped ? ' — Equipped!' : ' — Added to Relic Bag!'}`,
      success: true,
      expGained: 0,
      goldDelta: placement.autoScrappedGold,
      materialsDelta: -cost,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
      relicFound: crafted,
      relicEquipped: placement.equipped,
    };
    player.lastOutcome = outcome;
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public closeBlacksmith(playerId: string): string | null {
    if (this.phase !== 'PREP') return null;
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.activeBlacksmith) return null;

    player.activeBlacksmith = null;
    this.advanceRoundStep(player, 'prepare');
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  // ---- Merchant Shop Card Actions (Only available while inside a Shop Card!) ----

  public buyShopItem(
    playerId: string,
    itemId: string
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeShop) return { error: 'Visit a Marketplace Caravan first to buy items.' };

    if (player.activeShop.items.some((i) => i.purchased)) {
      return { error: 'Only 1 item can be purchased per Merchant Bazaar visit.' };
    }

    const item = player.activeShop.items.find((i) => i.id === itemId);
    if (!item) return { error: 'That shop item is not available.' };
    if (item.purchased) return { error: 'Already purchased this item.' };
    if (item.kind === 'crown_salve' && player.royaleHp >= player.maxRoyaleHp) {
      return { error: 'Your Crown Royale HP is already full.' };
    }
    if (player.gold < item.cost) {
      return { error: `Not enough Gold. ${item.title} costs ${item.cost} Gold.` };
    }

    const shopTitle = player.activeShop.title;
    player.gold -= item.cost;
    item.purchased = true;

    let badgeLabel = 'PURCHASED';
    let title = `Purchased: ${item.title}`;
    let summary = item.description;
    let sceneKind: TurnActionOutcome['sceneKind'] = 'treasure';
    let materialsDelta = 0;
    let royaleHpDelta = 0;
    let relicFound: RelicItem | undefined;
    let relicEquipped = false;
    let companionRecruited: PlayerCompanion | undefined;

    if (item.kind === 'relic' && item.relic) {
      const placement = grantRelicToPlayer(player, item.relic);
      relicFound = item.relic;
      relicEquipped = placement.equipped;
      badgeLabel = `${item.relic.rarity.toUpperCase()} RELIC ACQUIRED`;
      title = item.relic.name;
      summary = placement.equipped
        ? `Bought from ${shopTitle} and equipped directly into your Relic slot!`
        : `Bought from ${shopTitle} and stored in your Relic Bag.`;
      player.stageHistory.push(`Shop: ${item.relic.name}`);
    } else if (item.kind === 'active_card' && item.turnCardId) {
      const res = draftTurnCardIntoLibrary(
        player.ownedTurnCards,
        player.turnSlots,
        item.turnCardId,
        player.isBot
      );
      player.ownedTurnCards = res.nextOwned;
      player.turnSlots = res.nextSlots;
      const def = TURN_CARD_CATALOG[item.turnCardId];
      player.pathCardCounts[def.path] = (player.pathCardCounts[def.path] ?? 0) + 2;
      sceneKind = 'book';
      badgeLabel = res.newStacks > 1 ? `SKILL STACKED ×${res.newStacks}` : 'ACTIVE SKILL LEARNED';
      title = `${def.name} (×${res.newStacks})`;
      summary = `${def.descriptionByStacks(res.newStacks)} · +2 ${def.path} Path synergy.`;
      player.stageHistory.push(`Academy: ${def.name} ×${res.newStacks}`);
    } else if (item.kind === 'passive_skill' && item.passiveSkillId) {
      const def = SKILL_CATALOG[item.passiveSkillId];
      const res = grantPassiveToPlayer(player, item.passiveSkillId, 2);
      sceneKind = 'book';
      badgeLabel = `PASSIVE RANK R${res.newRank}`;
      title = `${def.name} (R${res.newRank})`;
      summary = `${def.statSummary} · Added to your Passive deck.`;
      player.stageHistory.push(`Academy: ${def.name} R${res.newRank}`);
    } else if (item.kind === 'companion_pack' && item.companionId) {
      const res = grantCompanionToPlayer(player, item.companionId, 1);
      const def = COMPANION_CATALOG[item.companionId];
      companionRecruited = res.companion;
      sceneKind = 'recruit';
      badgeLabel = res.upgraded ? `ALLY RANK R${res.companion.rank}` : 'COMPANION RECRUITED';
      title = `${def.name} (R${res.companion.rank})`;
      summary = res.upgraded
        ? `Empowered ${def.name} to Rank ${res.companion.rank}!`
        : `${def.name} joined your warband! Equip them in Preparation.`;
      player.stageHistory.push(`Shop: ${def.name} R${res.companion.rank}`);
    } else if (item.kind === 'forge_pack' && item.materialsGain) {
      player.forgeMaterials += item.materialsGain;
      materialsDelta = item.materialsGain;
      sceneKind = 'forge';
      badgeLabel = 'FORGE SUPPLIES';
      title = `+${item.materialsGain} Forge Materials`;
      summary = `Stockpiled ${item.materialsGain} Forge Materials for crafting and tempering Relics.`;
      player.stageHistory.push(`Shop: +${item.materialsGain} Forge Materials`);
    } else if (item.kind === 'war_tonic' && item.statBonus) {
      addBonus(player.bonusStats, item.statBonus);
      sceneKind = 'training';
      badgeLabel = 'PERMANENT TONIC';
      title = item.title;
      summary = `Drank ${item.title} — permanently gained ${formatBonusLine(item.statBonus)}.`;
      player.stageHistory.push(`Shop: ${item.title}`);
    } else if (item.kind === 'crown_salve' && item.crownHpGain) {
      const before = player.royaleHp;
      player.royaleHp = Math.min(player.maxRoyaleHp, player.royaleHp + item.crownHpGain);
      royaleHpDelta = player.royaleHp - before;
      badgeLabel = 'VITALITY RESTORED';
      title = `+${royaleHpDelta} Crown HP`;
      summary = `Restored Crown Royale vitality to ${player.royaleHp}/${player.maxRoyaleHp} HP.`;
      player.stageHistory.push(`Shop: +${item.crownHpGain} Crown HP`);
    }

    const outcome: TurnActionOutcome = {
      id: `shop-buy-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: item.id,
      sceneKind,
      actionType: 'merchant_shop',
      badgeLabel,
      title,
      summary,
      success: true,
      expGained: 0,
      goldDelta: -item.cost,
      materialsDelta,
      royaleHpDelta,
      leveledUp: false,
      newLevel: player.level,
      relicFound,
      relicEquipped,
      companionRecruited,
    };
    player.lastOutcome = outcome;

    // Only 1 item per visit — close shop and advance roundStep; client holds Preparation behind Shop Result Showcase!
    player.activeShop = null;
    recomputePlayerStats(player);
    this.advanceRoundStep(player, 'prepare');
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public rerollShop(playerId: string): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    const shop = player.activeShop;
    if (!shop) return 'Open a shop before rerolling.';
    if (shop.items.some((i) => i.purchased)) {
      return 'Already purchased an item this visit.';
    }
    const cost = shop.rerollCost ?? 10;
    if (player.gold < cost) {
      return `Need ${cost}g to reroll offers (you have ${player.gold}g).`;
    }

    player.gold -= cost;
    const nextRerollCount = (shop.rerollCount ?? 0) + 1;
    const excludeTitles = shop.items.map((it) => it.title);

    player.activeShop =
      shop.variant === 'academy'
        ? generateAcademyInventory({
            stage: this.stage,
            classId: player.classId,
            unlockedPaths: player.unlockedPaths,
            ownedTurnCards: player.ownedTurnCards,
            ownedPassives: player.ownedPassives,
            rerollCount: nextRerollCount,
            excludeTitles,
          })
        : generateShopInventory(this.stage, {
            rerollCount: nextRerollCount,
            excludeTitles,
            includeCrownSalve: player.royaleHp < player.maxRoyaleHp,
          });

    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public bankAndSkipShop(
    playerId: string
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeShop) return { error: 'No active shop to skip.' };

    const principal = Math.max(0, player.gold);
    const interest = computeBankInterest(principal);
    if (interest > 0) {
      player.pendingBankInterest = (player.pendingBankInterest ?? 0) + interest;
      player.bankedPrincipal = principal;
      player.stageHistory.push(`Banked ${principal}g (+${interest}g next round)`);
    } else {
      player.stageHistory.push('Skipped Shop');
    }

    const outcome: TurnActionOutcome = {
      id: `shop-bank-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: 'shop-bank-skip',
      sceneKind: 'treasure',
      actionType: 'merchant_shop',
      badgeLabel: interest > 0 ? 'ROYAL BANK · +20% INTEREST' : 'SHOP SKIPPED',
      title:
        interest > 0
          ? `Invested ${principal}g → +${interest}g Next Round`
          : 'Skipped Shop',
      summary:
        interest > 0
          ? `Your ${principal}g treasury is invested in the Royal Bank. Collect +${interest}g (+20% interest) at the start of Round ${this.stage + 1}!`
          : 'Left the shop without buying. Hold Gold when skipping to earn +20% Royal Bank interest next round.',
      success: true,
      expGained: 0,
      goldDelta: 0,
      materialsDelta: 0,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
    };

    player.lastOutcome = outcome;
    player.activeShop = null;
    this.advanceRoundStep(player, 'prepare');
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public backToShopTrip(playerId: string): string | null {
    if (this.phase !== 'PREP') return null;
    const player = this.players.find((p) => p.id === playerId);
    if (!player || player.eliminated) return null;
    if (player.roundStep !== 'shop') return null;
    if (player.activeShop || player.activeBlacksmith || player.activeGamble || player.activeScrap) {
      return 'Leave your current station first.';
    }
    player.selectedShopTrip = null;
    this.advanceRoundStep(player, 'shop_trip');
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public transmuteShopSkills(
    playerId: string,
    inputs: TransmuteSkillInput[]
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    const inCrucible = player.activeScrap?.mode === 'alchemist_crucible';
    if (!player.activeShop && !inCrucible) {
      return { error: "Visit the Alchemist's Crucible to transmute skills." };
    }
    if (player.activeShop && player.activeShop.items.some((i) => i.purchased)) {
      return { error: 'Only 1 action is allowed per shop visit.' };
    }
    if (inCrucible && player.activeScrap?.transmutedThisVisit) {
      return { error: 'You already transmuted a skill during this visit.' };
    }
    if (!Array.isArray(inputs) || inputs.length !== 3) {
      return { error: 'Select exactly 3 unplaced skills to transmute.' };
    }

    const seenKeys = new Set<string>();
    const sacrificedNames: string[] = [];
    const sacrificedIds = new Set<string>();

    for (const item of inputs) {
      if (!item || typeof item.id !== 'string') {
        return { error: 'Invalid skill selection.' };
      }
      const key = `${item.kind}:${item.id}`;
      if (seenKeys.has(key)) {
        return { error: 'Select 3 different unplaced skill cards.' };
      }
      seenKeys.add(key);
      sacrificedIds.add(item.id);

      if (item.kind === 'active') {
        const cardId = item.id as TurnCardId;
        if (cardId === 'wait_focus' || !TURN_CARD_CATALOG[cardId]) {
          return { error: 'Basic Wait & Focus cannot be transmuted.' };
        }
        const ownedCount = player.ownedTurnCards[cardId] ?? 0;
        const isEquipped = player.turnSlots.some((s) => s?.cardId === cardId);
        if (ownedCount <= 0 || isEquipped) {
          return { error: `${TURN_CARD_CATALOG[cardId].name} must be unplaced in your deck.` };
        }
        sacrificedNames.push(TURN_CARD_CATALOG[cardId].name);
      } else if (item.kind === 'passive') {
        const skillId = item.id as SkillId;
        if (!SKILL_CATALOG[skillId]) return { error: 'Unknown passive skill.' };
        const ownedRank = player.ownedPassives[skillId] ?? 0;
        const isEquipped = player.equippedPassives.includes(skillId);
        if (ownedRank <= 0 || isEquipped) {
          return { error: `${SKILL_CATALOG[skillId].name} must be unplaced in your deck.` };
        }
        sacrificedNames.push(SKILL_CATALOG[skillId].name);
      } else if (item.kind === 'prep') {
        const prepId = item.id as PrepSkillId;
        if (!PREP_SKILL_CATALOG[prepId]) return { error: 'Unknown preparation skill.' };
        if (!player.ownedPrepSkills.includes(prepId) || player.prepSkillId === prepId) {
          return { error: `${PREP_SKILL_CATALOG[prepId].name} must be unplaced in your deck.` };
        }
        sacrificedNames.push(PREP_SKILL_CATALOG[prepId].name);
      } else if (item.kind === 'ultimate') {
        const ultId = item.id as UltimateChoiceId;
        if (!ULTIMATE_CHOICE_CATALOG[ultId]) return { error: 'Unknown ultimate skill.' };
        if (!player.ownedUltimates.includes(ultId) || player.ultimateId === ultId) {
          return { error: `${ULTIMATE_CHOICE_CATALOG[ultId].name} must be unplaced in your deck.` };
        }
        sacrificedNames.push(ULTIMATE_CHOICE_CATALOG[ultId].name);
      } else {
        return { error: 'Unsupported skill type for transmutation.' };
      }
    }

    // Consume 1 copy of each of the 3 sacrificed unplaced skills
    for (const item of inputs) {
      if (item.kind === 'active') {
        const cardId = item.id as TurnCardId;
        const nextCount = (player.ownedTurnCards[cardId] ?? 1) - 1;
        if (nextCount <= 0) delete player.ownedTurnCards[cardId];
        else player.ownedTurnCards[cardId] = nextCount;
      } else if (item.kind === 'passive') {
        const skillId = item.id as SkillId;
        const nextRank = (player.ownedPassives[skillId] ?? 1) - 1;
        if (nextRank <= 0) {
          delete player.ownedPassives[skillId];
          player.skills = player.skills.filter((s) => s.id !== skillId);
        } else {
          player.ownedPassives[skillId] = nextRank;
          const existing = player.skills.find((s) => s.id === skillId);
          if (existing) existing.rank = nextRank;
        }
      } else if (item.kind === 'prep') {
        const prepId = item.id as PrepSkillId;
        player.ownedPrepSkills = player.ownedPrepSkills.filter((id) => id !== prepId);
      } else if (item.kind === 'ultimate') {
        const ultId = item.id as UltimateChoiceId;
        player.ownedUltimates = player.ownedUltimates.filter((id) => id !== ultId);
      }
    }

    // Decide reward category based on sacrificed majority (defaults to Active Skill)
    const passiveCount = inputs.filter((i) => i.kind === 'passive').length;
    const prepCount = inputs.filter((i) => i.kind === 'prep').length;
    const ultCount = inputs.filter((i) => i.kind === 'ultimate').length;
    const unlockedSet = new Set<BuildPathId>(
      player.unlockedPaths.length > 0
        ? player.unlockedPaths
        : [CLASS_STARTING_PATH[player.classId]]
    );

    let rewardName = '';
    let rewardDetail = '';

    if (passiveCount >= 2) {
      const allPassives = (Object.keys(SKILL_CATALOG) as SkillId[]).filter(
        (id) => !sacrificedIds.has(id) && (player.ownedPassives[id] ?? 0) < SKILL_CATALOG[id].maxRank
      );
      const pathUnowned = allPassives.filter(
        (id) => unlockedSet.has(SKILL_CATALOG[id].tree) && !(player.ownedPassives[id] ?? 0)
      );
      const pathPool = allPassives.filter((id) => unlockedSet.has(SKILL_CATALOG[id].tree));
      const pool =
        pathUnowned.length > 0
          ? pathUnowned
          : pathPool.length > 0
            ? pathPool
            : allPassives;
      const chosenId = pool[Math.floor(Math.random() * pool.length)] ?? (Object.keys(SKILL_CATALOG)[0] as SkillId);
      const def = SKILL_CATALOG[chosenId];
      const nextRank = Math.min(def.maxRank, (player.ownedPassives[chosenId] ?? 0) + 1);
      player.ownedPassives[chosenId] = nextRank;
      const existing = player.skills.find((s) => s.id === chosenId);
      if (existing) existing.rank = nextRank;
      else player.skills.push({ id: chosenId, rank: nextRank });
      rewardName = `${def.name} (Passive R${nextRank})`;
      rewardDetail = def.descriptionByRank(nextRank);
    } else if (prepCount >= 2) {
      const allPreps = (Object.keys(PREP_SKILL_CATALOG) as PrepSkillId[]).filter(
        (id) => !sacrificedIds.has(id) && !player.ownedPrepSkills.includes(id)
      );
      const pathPreps = allPreps.filter((id) => unlockedSet.has(PREP_SKILL_CATALOG[id].path));
      const pool =
        pathPreps.length > 0
          ? pathPreps
          : allPreps.length > 0
            ? allPreps
            : (Object.keys(PREP_SKILL_CATALOG) as PrepSkillId[]).filter((id) => !sacrificedIds.has(id));
      const chosenId = pool[Math.floor(Math.random() * pool.length)] ?? getDefaultPrepSkill(player.classId);
      const def = PREP_SKILL_CATALOG[chosenId];
      if (!player.ownedPrepSkills.includes(chosenId)) {
        player.ownedPrepSkills.push(chosenId);
      }
      rewardName = `${def.name} (Preparation)`;
      rewardDetail = def.description;
    } else if (ultCount >= 2) {
      const allUlts = (Object.keys(ULTIMATE_CHOICE_CATALOG) as UltimateChoiceId[]).filter(
        (id) => !sacrificedIds.has(id) && !player.ownedUltimates.includes(id)
      );
      const pathUlts = allUlts.filter((id) => unlockedSet.has(ULTIMATE_CHOICE_CATALOG[id].path));
      const pool =
        pathUlts.length > 0
          ? pathUlts
          : allUlts.length > 0
            ? allUlts
            : (Object.keys(ULTIMATE_CHOICE_CATALOG) as UltimateChoiceId[]).filter((id) => !sacrificedIds.has(id));
      const chosenId = pool[Math.floor(Math.random() * pool.length)] ?? getDefaultUltimateId(player.classId);
      const def = ULTIMATE_CHOICE_CATALOG[chosenId];
      if (!player.ownedUltimates.includes(chosenId)) {
        player.ownedUltimates.push(chosenId);
      }
      rewardName = `${def.name} (Ultimate)`;
      rewardDetail = def.description;
    } else {
      const allActives = (Object.keys(TURN_CARD_CATALOG) as TurnCardId[]).filter(
        (id) => id !== 'wait_focus' && !sacrificedIds.has(id)
      );
      const pathUnowned = allActives.filter(
        (id) => unlockedSet.has(TURN_CARD_CATALOG[id].path) && !(player.ownedTurnCards[id] ?? 0)
      );
      const pathPool = allActives.filter((id) => unlockedSet.has(TURN_CARD_CATALOG[id].path));
      const pool =
        pathUnowned.length > 0
          ? pathUnowned
          : pathPool.length > 0
            ? pathPool
            : allActives;
      const chosenId = pool[Math.floor(Math.random() * pool.length)] ?? getDefaultStarterCardId(player.classId);
      const drafted = draftTurnCardIntoLibrary(player.ownedTurnCards, player.turnSlots, chosenId, false);
      player.ownedTurnCards = drafted.nextOwned;
      player.turnSlots = drafted.nextSlots;
      const def = TURN_CARD_CATALOG[chosenId];
      rewardName = `${def.name} (Active ×${drafted.newStacks})`;
      rewardDetail = def.descriptionByStacks(drafted.newStacks);
    }

    player.stageHistory.push(`Transmute: ${rewardName}`);
    if (inCrucible && player.activeScrap) {
      player.activeScrap.transmutedThisVisit = true;
      player.activeScrap.actionsTaken += 1;
      recomputePlayerStats(player);
    } else {
      player.activeShop = null;
      recomputePlayerStats(player);
      this.advanceRoundStep(player, 'prepare');
    }
    this.touch();
    this.onStateChanged(this);

    const outcome: TurnActionOutcome = {
      id: `transmute-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: 'shop-transmute',
      sceneKind: 'book',
      actionType: inCrucible ? 'scrap_station' : 'merchant_shop',
      badgeLabel: 'TRANSMUTED',
      title: `Transmuted: ${rewardName}`,
      summary: `Sacrificed ${sacrificedNames.join(', ')} → forged ${rewardName}. ${rewardDetail}`,
      success: true,
      expGained: 0,
      goldDelta: 0,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
    };
    player.lastOutcome = outcome;
    return { outcome };
  }

  public closeShop(playerId: string): string | null {
    if (this.phase !== 'PREP') return null;
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.activeShop) return null;

    player.activeShop = null;
    this.advanceRoundStep(player, 'prepare');
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  // ---- Go Scrapping Station Actions (Salvage Yard / Alchemist's Crucible / Pawn Broker) ----

  public scrapStationRelic(
    playerId: string,
    relicId: string
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeScrap) return { error: 'Visit a Scrapping destination first.' };
    if (player.activeScrap.mode === 'alchemist_crucible') {
      return { error: "The Alchemist's Crucible works with unplaced Skills, not Relics." };
    }

    const loc = findRelicLocation(player, relicId);
    if (!loc) return { error: 'Relic not found.' };

    const [removed] = loc.list.splice(loc.index, 1);
    let matGain = 0;
    let goldGain = 0;
    let badgeLabel = 'SALVAGED';
    let title = '';
    let summary = '';
    if (player.activeScrap.mode === 'salvage_yard') {
      matGain = Math.max(1, Math.ceil(removed.scrapMaterials * 1.5));
      goldGain = Math.max(8, Math.round(removed.scrapValue * 1.5));
      player.forgeMaterials += matGain;
      player.gold += goldGain;
      player.stageHistory.push(`Salvage: ${removed.name} (+${matGain}M · +${goldGain}g)`);
      badgeLabel = 'SMELTED (+50%)';
      title = `Smelted ${removed.name}`;
      summary = `Extracted +${matGain} Forge Materials and +${goldGain} Gold at the Salvage Yard.`;
    } else {
      goldGain = Math.max(15, Math.round(removed.scrapValue * 2.2));
      player.gold += goldGain;
      player.stageHistory.push(`Pawned: ${removed.name} (+${goldGain}g)`);
      badgeLabel = 'PAWNED (2.2×)';
      title = `Sold ${removed.name}`;
      summary = `Cashed in ${removed.name} at the Pawn Broker for +${goldGain} Gold.`;
    }
    player.activeScrap.actionsTaken += 1;
    recomputePlayerStats(player);

    const outcome: TurnActionOutcome = {
      id: `scrap-relic-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: 'scrap-relic',
      sceneKind: 'forge',
      actionType: 'scrap_station',
      badgeLabel,
      title,
      summary,
      success: true,
      expGained: 0,
      goldDelta: goldGain,
      materialsDelta: matGain,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
    };
    player.lastOutcome = outcome;
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public scrapStationMaterials(
    playerId: string,
    rawAmount: number
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeScrap) return { error: 'Visit a Scrapping destination first.' };
    if (player.activeScrap.mode === 'alchemist_crucible') {
      return { error: 'Sell Forge Materials at the Salvage Yard or Pawn Broker.' };
    }

    const amount = Math.round(rawAmount);
    if (!Number.isFinite(amount) || amount < 1) {
      return { error: 'Choose at least 1 Forge Material to sell.' };
    }
    if (player.forgeMaterials < amount) {
      return { error: `You only have ${player.forgeMaterials} Forge Materials.` };
    }

    const goldPerMat = player.activeScrap.mode === 'pawn_broker' ? 18 : 16;
    const goldGain = amount * goldPerMat;
    player.forgeMaterials -= amount;
    player.gold += goldGain;
    player.activeScrap.actionsTaken += 1;
    player.stageHistory.push(`Sold ${amount}M → +${goldGain}g`);

    const outcome: TurnActionOutcome = {
      id: `scrap-mats-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: 'scrap-materials',
      sceneKind: 'treasure',
      actionType: 'scrap_station',
      badgeLabel: 'MATERIALS SOLD',
      title: `Sold ${amount} Materials`,
      summary: `Converted ${amount} Forge Materials into +${goldGain} Gold (${goldPerMat}g each).`,
      success: true,
      expGained: 0,
      goldDelta: goldGain,
      materialsDelta: -amount,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
    };
    player.lastOutcome = outcome;
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public scrapStationSkill(
    playerId: string,
    item: TransmuteSkillInput
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeScrap) return { error: 'Visit a Scrapping destination first.' };
    if (player.activeScrap.mode === 'salvage_yard') {
      return { error: "Disenchant Skills at the Alchemist's Crucible or sell them at the Pawn Broker." };
    }
    if (!item || typeof item.id !== 'string') return { error: 'Invalid skill selection.' };

    let skillName = '';
    if (item.kind === 'active') {
      const cardId = item.id as TurnCardId;
      if (cardId === 'wait_focus' || !TURN_CARD_CATALOG[cardId]) {
        return { error: 'Basic Wait & Focus cannot be scrapped.' };
      }
      const ownedCount = player.ownedTurnCards[cardId] ?? 0;
      if (ownedCount <= 0 || player.turnSlots.some((s) => s?.cardId === cardId)) {
        return { error: `${TURN_CARD_CATALOG[cardId].name} must be unplaced in your deck.` };
      }
      skillName = TURN_CARD_CATALOG[cardId].name;
      const nextCount = ownedCount - 1;
      if (nextCount <= 0) delete player.ownedTurnCards[cardId];
      else player.ownedTurnCards[cardId] = nextCount;
    } else if (item.kind === 'passive') {
      const skillId = item.id as SkillId;
      if (!SKILL_CATALOG[skillId]) return { error: 'Unknown passive skill.' };
      const ownedRank = player.ownedPassives[skillId] ?? 0;
      if (ownedRank <= 0 || player.equippedPassives.includes(skillId)) {
        return { error: `${SKILL_CATALOG[skillId].name} must be unplaced in your deck.` };
      }
      skillName = SKILL_CATALOG[skillId].name;
      const nextRank = ownedRank - 1;
      if (nextRank <= 0) {
        delete player.ownedPassives[skillId];
        player.skills = player.skills.filter((s) => s.id !== skillId);
      } else {
        player.ownedPassives[skillId] = nextRank;
        const existing = player.skills.find((s) => s.id === skillId);
        if (existing) existing.rank = nextRank;
      }
    } else if (item.kind === 'prep') {
      const prepId = item.id as PrepSkillId;
      if (!PREP_SKILL_CATALOG[prepId]) return { error: 'Unknown preparation skill.' };
      if (!player.ownedPrepSkills.includes(prepId) || player.prepSkillId === prepId) {
        return { error: `${PREP_SKILL_CATALOG[prepId].name} must be unplaced in your deck.` };
      }
      skillName = PREP_SKILL_CATALOG[prepId].name;
      player.ownedPrepSkills = player.ownedPrepSkills.filter((id) => id !== prepId);
    } else if (item.kind === 'ultimate') {
      const ultId = item.id as UltimateChoiceId;
      if (!ULTIMATE_CHOICE_CATALOG[ultId]) return { error: 'Unknown ultimate skill.' };
      if (!player.ownedUltimates.includes(ultId) || player.ultimateId === ultId) {
        return { error: `${ULTIMATE_CHOICE_CATALOG[ultId].name} must be unplaced in your deck.` };
      }
      skillName = ULTIMATE_CHOICE_CATALOG[ultId].name;
      player.ownedUltimates = player.ownedUltimates.filter((id) => id !== ultId);
    } else {
      return { error: 'Unsupported skill type.' };
    }

    let goldGain = 0;
    let matGain = 0;
    let badgeLabel = 'DISENCHANTED';
    if (player.activeScrap.mode === 'alchemist_crucible') {
      goldGain = 25;
      matGain = 2;
      player.gold += goldGain;
      player.forgeMaterials += matGain;
      player.stageHistory.push(`Disenchanted ${skillName} (+25g · +2M)`);
      badgeLabel = 'DISENCHANTED';
    } else {
      goldGain = 40;
      player.gold += goldGain;
      player.stageHistory.push(`Sold ${skillName} (+40g)`);
      badgeLabel = 'SKILL SOLD';
    }

    player.activeScrap.actionsTaken += 1;
    recomputePlayerStats(player);

    const outcome: TurnActionOutcome = {
      id: `scrap-skill-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: 'scrap-skill',
      sceneKind: 'book',
      actionType: 'scrap_station',
      badgeLabel,
      title: `${badgeLabel === 'DISENCHANTED' ? 'Disenchanted' : 'Sold'} ${skillName}`,
      summary:
        matGain > 0
          ? `Distilled ${skillName} into +${goldGain} Gold and +${matGain} Forge Materials.`
          : `Pawned ${skillName} for +${goldGain} Gold.`,
      success: true,
      expGained: 0,
      goldDelta: goldGain,
      materialsDelta: matGain,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
    };
    player.lastOutcome = outcome;
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public scrapStationPawnHp(
    playerId: string
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeScrap || player.activeScrap.mode !== 'pawn_broker') {
      return { error: 'Blood Pawn is only available at the Pawn Broker.' };
    }
    if (player.royaleHp <= 15) {
      return { error: 'Your Crown HP is too low to pawn vitality (need more than 15 HP).' };
    }

    player.royaleHp -= 10;
    player.gold += 75;
    player.activeScrap.actionsTaken += 1;
    player.stageHistory.push('Pawned -10 Crown HP → +75g');

    const outcome: TurnActionOutcome = {
      id: `scrap-hp-${Date.now()}`,
      pickNumber: player.stageHistory.length,
      cardId: 'scrap-pawn-hp',
      sceneKind: 'treasure',
      actionType: 'scrap_station',
      badgeLabel: 'BLOOD PAWN',
      title: 'Blood Pact Sealed',
      summary: `Traded 10 Crown HP for +75 Gold (${player.royaleHp}/${player.maxRoyaleHp} HP remaining).`,
      success: true,
      expGained: 0,
      goldDelta: 75,
      materialsDelta: 0,
      royaleHpDelta: -10,
      leveledUp: false,
      newLevel: player.level,
    };
    player.lastOutcome = outcome;
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public closeScrapStation(playerId: string): string | null {
    if (this.phase !== 'PREP') return null;
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.activeScrap) return null;

    player.activeScrap = null;
    this.advanceRoundStep(player, 'prepare');
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  // ---- Gold Gamble Altar Card Actions (More Gold = Higher Rare/Epic/Legendary & Familiar Odds) ----

  public rollGamble(
    playerId: string,
    rawWager: number
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeGamble) return { error: 'Pick a Fortune Gamble Altar card first.' };

    const wager = Math.round(rawWager);
    if (!Number.isFinite(wager) || wager < player.activeGamble.minWager) {
      return { error: `Minimum wager is ${player.activeGamble.minWager} Gold.` };
    }
    if (wager > player.gold) {
      return { error: `You only have ${player.gold} Gold available.` };
    }

    player.gold -= wager;
    const odds = computeGambleOdds(wager, this.stage);
    const pickNumber = player.maxPicksPerStage - player.picksRemaining;

    const roll = Math.random() * 100;
    let success = true;
    let foundNothing = false;
    let title = 'Fortune Gamble';
    let summary = '';
    let relicFound: RelicItem | undefined;
    let relicEquipped = false;
    let companionRecruited: PlayerCompanion | undefined;

    if (roll < odds.bustPct) {
      success = false;
      foundNothing = true;
      title = 'Altar: Cursed Coin';
      summary = `Wagered ${wager}g at the Fortune Altar — the coins vanished into smoke! Wager 40g+ to eliminate bust risk.`;
    } else {
      const rem = roll - odds.bustPct;
      let rarity: GearRarity = 'common';
      if (rem < odds.legendaryPct) rarity = 'legendary';
      else if (rem < odds.legendaryPct + odds.epicPct) rarity = 'epic';
      else if (rem < odds.legendaryPct + odds.epicPct + odds.rarePct) rarity = 'rare';

      const wonFamiliar = Math.random() * 100 < odds.familiarPct;

      if (wonFamiliar) {
        const startRank = rarity === 'legendary' ? 2 : 1;
        const preferActive = Boolean(
          player.companions[0] && (rarity === 'epic' || rarity === 'legendary' || Math.random() < 0.5)
        );
        const compId =
          preferActive && player.companions[0]
            ? player.companions[0].id
            : ALL_COMPANION_IDS[Math.floor(Math.random() * ALL_COMPANION_IDS.length)];
        const def = COMPANION_CATALOG[compId];
        const res = grantCompanionToPlayer(player, compId, startRank);
        companionRecruited = res.companion;
        title = `Altar Familiar: ${def.name} R${res.companion.rank}`;
        summary = res.upgraded
          ? `Wagered ${wager}g (${rarity.toUpperCase()} roll) and empowered ${def.name} to Rank ${res.companion.rank}!`
          : `Wagered ${wager}g (${rarity.toUpperCase()} roll) and summoned ${def.name} at Rank ${res.companion.rank}!`;
      } else {
        let relic = generateRelicItem(this.stage, rarity);
        if (wager >= 100 && (rarity === 'epic' || rarity === 'legendary')) {
          relic = upgradeRelicStats(relic);
        }
        const placement = grantRelicToPlayer(player, relic);
        relicFound = relic;
        relicEquipped = placement.equipped;
        title = `Altar ${rarity.toUpperCase()}: ${relic.name}`;
        summary =
          placement.autoScrappedGold > 0
            ? `Wagered ${wager}g and rolled ${relic.name} (${rarity}), auto-scrapped for +${placement.autoScrappedGold}g.`
            : `Wagered ${wager}g and won ${relic.name} (${rarity}, ${formatBonusLine(relic.bonus)})${
                placement.equipped ? ' — Equipped!' : ' — Added to Relic Bag!'
              }`;
      }
    }

    player.activeGamble = null;
    recomputePlayerStats(player);
    this.advanceRoundStep(player, 'prepare');

    const outcome: TurnActionOutcome = {
      id: `gamble-${this.stage}-${pickNumber}-${Date.now()}`,
      pickNumber,
      cardId: 'gamble',
      sceneKind: 'gamble',
      actionType: 'gamble_shrine',
      badgeLabel: foundNothing
        ? 'ALTAR BUST'
        : companionRecruited
          ? 'FAMILIAR SUMMONED'
          : relicFound
            ? `${relicFound.rarity.toUpperCase()} WIN`
            : 'ALTAR PRIZE',
      title,
      summary,
      success,
      foundNothing,
      expGained: 0,
      goldDelta: -wager,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
      relicFound,
      relicEquipped,
      companionRecruited,
    };

    player.lastOutcome = outcome;
    player.stageHistory.push(`Altar (-${wager}g): ${title}`);

    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public rollRelicRoulette(
    playerId: string,
    relicId: string
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeGamble || player.activeGamble.mode !== 'relic_roulette') {
      return { error: 'Enter Relic Roulette first.' };
    }

    const loc = findRelicLocation(player, relicId);
    if (!loc) return { error: 'Select a valid Relic to spin.' };

    const target = loc.list[loc.index];
    const roll = Math.random() * 100;
    const curRarityIdx = Math.max(0, RARITY_ORDER.indexOf(target.rarity));
    const nextRarity: GearRarity =
      RARITY_ORDER[Math.min(RARITY_ORDER.length - 1, curRarityIdx + 1)] ?? 'legendary';

    let success = true;
    let foundNothing = false;
    let goldDelta = 0;
    let materialsDelta = 0;
    let badgeLabel = 'ASCENDED';
    let title = '';
    let summary = '';
    let relicFound: RelicItem | undefined;

    if (roll < 20) {
      // 20% JACKPOT: Ascend +1 Rarity AND +2 Upgrade Levels
      let upgraded = generateRelicItem(
        Math.max(this.stage, target.tier),
        nextRarity,
        target.category,
        target.triggerId
      );
      upgraded = upgradeRelicStats(upgradeRelicStats(upgraded));
      loc.list[loc.index] = upgraded;
      relicFound = upgraded;
      badgeLabel = 'ROULETTE JACKPOT';
      title = `JACKPOT! ${upgraded.name} +${upgraded.upgradeLevel}`;
      summary = `Relic Roulette hit JACKPOT — evolved ${target.name} into ${upgraded.rarity.toUpperCase()} ${upgraded.name} +${upgraded.upgradeLevel}!`;
    } else if (roll < 60) {
      // 40% ASCEND: +1 Rarity Tier (or +1 Level if already Legendary)
      let ascended =
        target.rarity === 'legendary'
          ? upgradeRelicStats(target)
          : generateRelicItem(
              Math.max(this.stage, target.tier),
              nextRarity,
              target.category,
              target.triggerId
            );
      if (target.upgradeLevel > 0 && target.rarity !== 'legendary') {
        for (let i = 0; i < target.upgradeLevel; i++) {
          ascended = upgradeRelicStats(ascended);
        }
      }
      loc.list[loc.index] = ascended;
      relicFound = ascended;
      badgeLabel = 'ASCENDED +1 TIER';
      title = `Ascended: ${ascended.name}`;
      summary = `Relic Roulette evolved ${target.name} → ${ascended.rarity.toUpperCase()} ${ascended.name} (${formatBonusLine(ascended.bonus)})!`;
    } else if (roll < 80) {
      // 20% REFORGE: Fresh random Relic of same rarity + 25g
      const reforged = generateRelicItem(Math.max(this.stage, target.tier), target.rarity);
      loc.list[loc.index] = reforged;
      goldDelta = 25;
      player.gold += goldDelta;
      relicFound = reforged;
      badgeLabel = 'REFORGED +25g';
      title = `Reforged: ${reforged.name}`;
      summary = `Relic Roulette transmuted ${target.name} into ${reforged.name} (${reforged.rarity}) + 25g!`;
    } else {
      // 20% SHATTER: Breaks into +3 Materials & +20g
      loc.list.splice(loc.index, 1);
      materialsDelta = 3;
      player.forgeMaterials += materialsDelta;
      goldDelta = 20;
      player.gold += goldDelta;
      success = false;
      foundNothing = true;
      badgeLabel = 'SHATTERED';
      title = `Shattered: ${target.name}`;
      summary = `Relic Roulette shattered ${target.name} — salvaged +3 Forge Materials & +20g.`;
    }

    player.activeGamble = null;
    recomputePlayerStats(player);
    this.advanceRoundStep(player, 'prepare');

    const outcome: TurnActionOutcome = {
      id: `roulette-${this.stage}-${Date.now()}`,
      pickNumber: player.maxPicksPerStage - player.picksRemaining,
      cardId: 'relic_roulette',
      sceneKind: 'gamble',
      actionType: 'gamble_shrine',
      badgeLabel,
      title,
      summary,
      success,
      foundNothing,
      expGained: 0,
      goldDelta,
      materialsDelta,
      royaleHpDelta: 0,
      leveledUp: false,
      newLevel: player.level,
      relicFound,
      relicEquipped: loc.isEquipped,
    };

    player.lastOutcome = outcome;
    player.stageHistory.push(`Roulette: ${title}`);
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public rollDicePit(
    playerId: string,
    betKind: 'materials' | 'hp',
    rawAmount: number
  ): { outcome?: TurnActionOutcome; error?: string } {
    const err = this.validateRelicManager(playerId);
    if (err) return { error: err };
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeGamble || player.activeGamble.mode !== 'cursed_dice_pit') {
      return { error: 'Enter the Cursed Dice Pit first.' };
    }

    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    const total = d1 + d2;
    const diceText = `[${d1} + ${d2} = ${total}]`;

    let success = true;
    let foundNothing = false;
    let goldDelta = 0;
    let materialsDelta = 0;
    let royaleHpDelta = 0;
    let badgeLabel = 'DICE WIN';
    let title = '';
    let summary = '';
    let relicFound: RelicItem | undefined;
    let relicEquipped = false;

    if (betKind === 'materials') {
      const wager = Math.round(rawAmount);
      if (!Number.isFinite(wager) || wager < 2) {
        return { error: 'Minimum Material bet is 2 Forge Materials.' };
      }
      if (wager > player.forgeMaterials) {
        return { error: `You only have ${player.forgeMaterials} Forge Materials.` };
      }

      player.forgeMaterials -= wager;
      if (total >= 11) {
        const wonMats = wager * 2;
        player.forgeMaterials += wonMats;
        materialsDelta = wager; // net +wager
        goldDelta = 40;
        player.gold += goldDelta;
        const rarity: GearRarity = wager >= 6 ? 'legendary' : 'epic';
        const relic = generateRelicItem(this.stage, rarity);
        const placement = grantRelicToPlayer(player, relic);
        relicFound = relic;
        relicEquipped = placement.equipped;
        badgeLabel = 'DICE JACKPOT';
        title = `Dice Jackpot ${diceText}!`;
        summary = `Bet ${wager}M and rolled ${diceText}! Won ${wonMats}M (+${wager}M net), +40g, and ${rarity.toUpperCase()} ${relic.name}!`;
      } else if (total >= 8) {
        const wonMats = wager * 2;
        player.forgeMaterials += wonMats;
        materialsDelta = wager;
        goldDelta = 25;
        player.gold += goldDelta;
        badgeLabel = 'DICE WIN';
        title = `Dice Win ${diceText}!`;
        summary = `Bet ${wager}M and rolled ${diceText}! Doubled to ${wonMats}M (+${wager}M net) + 25g!`;
      } else if (total >= 6) {
        player.forgeMaterials += wager;
        materialsDelta = 0;
        goldDelta = 20;
        player.gold += goldDelta;
        badgeLabel = 'LUCKY PUSH';
        title = `Lucky Push ${diceText}`;
        summary = `Bet ${wager}M and rolled ${diceText}! Kept your ${wager}M + won +20g.`;
      } else {
        materialsDelta = -wager;
        success = false;
        foundNothing = true;
        badgeLabel = 'CURSED ROLL';
        title = `Cursed Roll ${diceText}`;
        summary = `Bet ${wager}M and rolled ${diceText} — the pit swallowed your ${wager} Forge Materials!`;
      }
    } else {
      const hpCost = 10;
      if (player.royaleHp <= 15) {
        return { error: 'Need more than 15 Crown HP to roll Blood Dice.' };
      }
      player.royaleHp -= hpCost;
      royaleHpDelta = -hpCost;

      if (total >= 10) {
        goldDelta = 110;
        player.gold += goldDelta;
        materialsDelta = 6;
        player.forgeMaterials += materialsDelta;
        const rarity: GearRarity = total === 12 ? 'legendary' : 'epic';
        const relic = generateRelicItem(this.stage, rarity);
        const placement = grantRelicToPlayer(player, relic);
        relicFound = relic;
        relicEquipped = placement.equipped;
        badgeLabel = 'BLOOD JACKPOT';
        title = `Blood Jackpot ${diceText}!`;
        summary = `Wagered 10 Crown HP and rolled ${diceText}! Claimed +110g, +6M, and ${rarity.toUpperCase()} ${relic.name}!`;
      } else if (total >= 6) {
        goldDelta = 75;
        player.gold += goldDelta;
        materialsDelta = 4;
        player.forgeMaterials += materialsDelta;
        badgeLabel = 'BLOOD PACT PAID';
        title = `Blood Pact Paid ${diceText}`;
        summary = `Wagered 10 Crown HP and rolled ${diceText}! Won +75g & +4 Forge Materials!`;
      } else {
        success = false;
        foundNothing = true;
        badgeLabel = 'BLOOD CURSE';
        title = `Blood Curse ${diceText}`;
        summary = `Wagered 10 Crown HP and rolled ${diceText} — the dice laughed and took your blood for nothing!`;
      }
    }

    player.activeGamble = null;
    recomputePlayerStats(player);
    this.advanceRoundStep(player, 'prepare');

    const outcome: TurnActionOutcome = {
      id: `dice-${this.stage}-${Date.now()}`,
      pickNumber: player.maxPicksPerStage - player.picksRemaining,
      cardId: 'cursed_dice_pit',
      sceneKind: 'gamble',
      actionType: 'gamble_shrine',
      badgeLabel,
      diceRoll: [d1, d2],
      title,
      summary,
      success,
      foundNothing,
      expGained: 0,
      goldDelta,
      materialsDelta,
      royaleHpDelta,
      leveledUp: false,
      newLevel: player.level,
      relicFound,
      relicEquipped,
    };

    player.lastOutcome = outcome;
    player.stageHistory.push(`Dice Pit: ${title}`);
    this.touch();
    this.onStateChanged(this);
    return { outcome };
  }

  public cancelGamble(playerId: string): string | null {
    if (this.phase !== 'PREP') return null;
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.activeGamble) return null;

    player.activeGamble = null;
    player.stageHistory.push('Gambling: Walked away');
    this.advanceRoundStep(player, 'prepare');
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  private advanceRoundStep(player: PlayerState, nextStep: RoundStep): void {
    player.roundStep = nextStep;
    player.picksRemaining = ROUND_STEP_REMAINING[nextStep];
    player.shoppingDetourActive = false;
    this.dealCardsForRoundStep(player);
  }

  private dealCardsForRoundStep(player: PlayerState): void {
    switch (player.roundStep) {
      case 'slot_unlock':
        player.cardChoices = generateSlotUnlockCards({
          unlockedPassiveSlots: player.unlockedPassiveSlots,
          unlockedRelicSlots: player.unlockedRelicSlots,
          unlockedCompanionSlots: player.unlockedCompanionSlots,
          stage: this.stage,
        });
        break;
      case 'path':
        player.cardChoices = generateCardChoices({
          stage: this.stage,
          battleDifficultyTier: player.battleDifficultyTier,
          hasCompanion: player.companions.length > 0,
          existingCompanionId: player.companions[0]?.id,
          pickIndex: 1,
          turnSlots: player.turnSlots,
          ownedTurnCards: player.ownedTurnCards,
          classId: player.classId,
          unlockedPaths: player.unlockedPaths,
          pathRanks: player.pathRanks,
          pathCardCounts: player.pathCardCounts,
          skills: player.skills,
          equippedRelicsCount: player.equippedRelics.length,
        });
        break;
      case 'skill_1':
      case 'skill_2':
      case 'skill_3':
        player.cardChoices = generateUnifiedSkillCards({
          classId: player.classId,
          unlockedPaths: player.unlockedPaths,
          pathRanks: player.pathRanks,
          ownedTurnCards: player.ownedTurnCards,
          ownedPassives: player.ownedPassives,
          ownedPrepSkills: player.ownedPrepSkills,
          ownedUltimates: player.ownedUltimates,
          turnSlots: player.turnSlots,
          excludedCardKeys: player.deckBaseExcludedKeys,
        });
        break;
      case 'pre_fight_prep':
        player.cardChoices = [];
        break;
      case 'fight':
        player.cardChoices = generateFightStepCards(this.stage, player.battleDifficultyTier);
        break;
      case 'relic_reward':
        player.cardChoices = generateRelicRewardCards(
          this.stage,
          player.pendingRewardRarity ?? 'common',
          player.ownedCompanions,
          player.pendingFightOutcome ?? 'win',
          player.pendingFightTier ?? 'normal'
        );
        break;
      case 'shop_trip':
        player.cardChoices = generateShopTripChoices(this.stage);
        break;
      case 'shop':
        player.cardChoices = generateShoppingCardChoices(
          this.stage,
          player.selectedShopTrip ?? 'shopping'
        );
        break;
      case 'prepare':
      default:
        player.cardChoices = [];
        break;
    }
  }

  private validateRelicManager(playerId: string): string | null {
    if (this.phase !== 'PREP') return 'Loadout can only be modified during Preparation.';
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return 'Player not found.';
    if (player.eliminated) return 'Eliminated players cannot manage their loadout.';
    return null;
  }

  public pickLevelUpSkill(_playerId: string, _draftId: string, _skillId: SkillId): string | null {
    // Level-up drafts have been retired in favor of the unified 3-skill draft per round.
    return null;
  }

  public proceedToFight(playerId: string): string | null {
    if (this.phase !== 'PREP') return 'Not in preparation phase.';
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return 'Player not found.';
    if (player.eliminated) return null;
    if (player.roundStep !== 'pre_fight_prep') return null;

    const seqCheck = validateTurnSequence(player.turnSlots);
    if (!seqCheck.valid) {
      return seqCheck.reason ?? `Fill all ${MAX_TURN_SLOTS} Active Skill slots before fighting!`;
    }

    this.advanceRoundStep(player, 'fight');

    // Keep bots advancing in lockstep
    const botsToAdvance = this.players.filter(
      (b) => b.isBot && !b.eliminated && b.picksRemaining > player.picksRemaining
    );
    for (const bot of botsToAdvance) {
      this.executeBotPick(bot);
    }

    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public finishPrepEarly(playerId: string): string | null {
    if (this.phase !== 'PREP') return 'Not in preparation phase.';
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return 'Player not found.';
    if (player.eliminated) return null;
    if (player.activeShop || player.activeBlacksmith || player.activeGamble || player.activeScrap) {
      return 'Close your current shop station before entering the 1v1 Arena.';
    }
    const seqCheck = validateTurnSequence(player.turnSlots);
    if (!seqCheck.valid) {
      return seqCheck.reason ?? `Fill all ${MAX_TURN_SLOTS} Active Skill slots before entering the 1v1 Arena!`;
    }

    player.readyForNext = true;
    this.touch();

    const aliveHumans = this.players.filter((p) => !p.isBot && !p.eliminated);
    const allReady = aliveHumans.every((h) => h.readyForNext);

    if (allReady) {
      this.resolvePrepAndStartBattle();
    } else {
      this.onStateChanged(this);
    }
    return null;
  }

  private executeCardPick(
    player: PlayerState,
    card: StageCard
  ): { outcome?: TurnActionOutcome; error?: string } {
    const pickNumber = player.maxPicksPerStage - player.picksRemaining + 1;
    let expGained = 0;
    let goldDelta = 0;
    const royaleHpDelta = 0;
    let success = true;
    let foundNothing = false;
    let title = card.title;
    let summary = '';
    let relicFound: RelicItem | undefined;
    let relicEquipped = false;
    let companionRecruited: PlayerCompanion | undefined;
    let pveCombat = undefined;
    let sceneKind: TurnActionOutcome['sceneKind'] = 'quest';

    if (card.kind === 'shop_trip') {
      player.selectedShopTrip = card.shopTripCategory ?? 'shopping';
      this.advanceRoundStep(player, 'shop');
      return {};
    }

    if (card.kind === 'merchant_shop') {
      const isAcademy = card.shopDestinationId === 'arcane_academy';
      const inv = isAcademy
        ? generateAcademyInventory({
            stage: this.stage,
            classId: player.classId,
            unlockedPaths: player.unlockedPaths,
            ownedTurnCards: player.ownedTurnCards,
            ownedPassives: player.ownedPassives,
          })
        : generateShopInventory(this.stage, {
            includeCrownSalve: player.royaleHp < player.maxRoyaleHp,
          });
      if (player.isBot) {
        for (const item of inv.items) {
          if (player.gold >= item.cost) {
            if (item.kind === 'crown_salve' && player.royaleHp > 65) continue;
            player.gold -= item.cost;
            item.purchased = true;
            if (item.kind === 'relic' && item.relic) grantRelicToPlayer(player, item.relic);
            else if (item.kind === 'active_card' && item.turnCardId) {
              const res = draftTurnCardIntoLibrary(
                player.ownedTurnCards,
                player.turnSlots,
                item.turnCardId,
                true
              );
              player.ownedTurnCards = res.nextOwned;
              player.turnSlots = res.nextSlots;
            } else if (item.kind === 'passive_skill' && item.passiveSkillId) {
              grantPassiveToPlayer(player, item.passiveSkillId, 2);
            } else if (item.kind === 'companion_pack' && item.companionId) {
              grantCompanionToPlayer(player, item.companionId, 1);
            } else if (item.kind === 'forge_pack' && item.materialsGain) {
              player.forgeMaterials += item.materialsGain;
            } else if (item.kind === 'war_tonic' && item.statBonus) {
              addBonus(player.bonusStats, item.statBonus);
            } else if (item.kind === 'crown_salve' && item.crownHpGain) {
              player.royaleHp = Math.min(player.maxRoyaleHp, player.royaleHp + item.crownHpGain);
            }
            break; // Only 1 item per visit
          }
        }
        recomputePlayerStats(player);
        this.advanceRoundStep(player, 'prepare');
      } else {
        player.activeShop = inv;
        player.cardChoices = [];
        player.shoppingDetourActive = false;
      }
      return {};
    }

    if (card.kind === 'blacksmith_forge') {
      if (player.isBot) {
        player.forgeMaterials += 3;
        this.optimizeBotRelics(player);
        this.advanceRoundStep(player, 'prepare');
      } else {
        player.activeBlacksmith = {
          stage: this.stage,
          title: 'Master Forge',
          craftMaterialCost: BLACKSMITH_CRAFT_MATERIAL_COST,
        };
        player.cardChoices = [];
        player.shoppingDetourActive = false;
      }
      return {};
    }

    if (card.kind === 'scrap_station') {
      const mode =
        card.shopDestinationId === 'alchemist_crucible'
          ? 'alchemist_crucible'
          : card.shopDestinationId === 'pawn_broker'
            ? 'pawn_broker'
            : 'salvage_yard';
      if (player.isBot) {
        if (player.relicBag.length > 0) {
          const scrapped = player.relicBag.pop()!;
          player.gold += Math.round(scrapped.scrapValue * 1.5);
          player.forgeMaterials += Math.ceil(scrapped.scrapMaterials * 1.5);
        } else {
          player.gold += 25;
        }
        recomputePlayerStats(player);
        this.advanceRoundStep(player, 'prepare');
      } else {
        player.activeScrap = {
          stage: this.stage,
          mode,
          title:
            mode === 'alchemist_crucible'
              ? "Alchemist's Crucible"
              : mode === 'pawn_broker'
                ? 'Pawn Broker'
                : 'Salvage Yard',
          subtitle:
            mode === 'alchemist_crucible'
              ? 'Transmute 3 unplaced Skills into 1 new Skill (free), or disenchant spares for Gold & Materials.'
              : mode === 'pawn_broker'
                ? 'Cash out Relics for 2.2× Gold, sell Materials or unplaced Skills, or pawn Crown HP.'
                : 'Break down Relics for +50% bonus Forge Materials & Gold, or sell Materials for Gold.',
          actionsTaken: 0,
          transmutedThisVisit: false,
        };
        player.cardChoices = [];
        player.shoppingDetourActive = false;
      }
      return {};
    }

    if (card.kind === 'gamble_shrine') {
      const mode =
        card.shopDestinationId === 'relic_roulette'
          ? 'relic_roulette'
          : card.shopDestinationId === 'cursed_dice_pit'
            ? 'cursed_dice_pit'
            : 'fortune_altar';
      if (player.isBot) {
        const wager = Math.min(player.gold, Math.max(20, Math.round(player.gold * 0.5)));
        if (player.gold >= 20) {
          player.gold -= wager;
          const rarity = rollRarity(this.stage, wager >= 65 ? 'epic' : 'rare');
          grantRelicToPlayer(player, generateRelicItem(this.stage, rarity));
        }
        recomputePlayerStats(player);
        this.advanceRoundStep(player, 'prepare');
      } else {
        player.activeGamble = {
          stage: this.stage,
          mode,
          title:
            mode === 'relic_roulette'
              ? 'Relic Roulette'
              : mode === 'cursed_dice_pit'
                ? 'Cursed Dice Pit'
                : 'Fortune Gold Altar',
          minWager: 10,
        };
        player.cardChoices = [];
        player.shoppingDetourActive = false;
      }
      return {};
    }

    // Determine next round step based on current step
    const nextStepFor = (cur: RoundStep): RoundStep => {
      switch (cur) {
        case 'slot_unlock':
          return 'path';
        case 'path':
          return 'skill_1';
        case 'skill_1':
          return 'skill_2';
        case 'skill_2':
          return 'skill_3';
        case 'skill_3':
          return player.isBot ? 'fight' : 'pre_fight_prep';
        case 'pre_fight_prep':
          return 'fight';
        case 'fight':
          return 'relic_reward';
        case 'relic_reward':
          return 'shop_trip';
        case 'shop_trip':
          return 'shop';
        case 'shop':
        case 'prepare':
        default:
          return 'prepare';
      }
    };

    if (card.kind === 'slot_unlock' && card.slotUnlockKind) {
      sceneKind = 'training';
      if (card.slotUnlockKind === 'passive') {
        player.unlockedPassiveSlots = Math.min(MAX_PASSIVE_SLOTS, player.unlockedPassiveSlots + 1);
        title = `Passive Slot Unlocked (${player.unlockedPassiveSlots}/${MAX_PASSIVE_SLOTS})`;
        summary = `Row 2 now supports ${player.unlockedPassiveSlots} active Passive Skills!`;
      } else if (card.slotUnlockKind === 'relic') {
        const combined = player.unlockedRelicSlots + player.unlockedCompanionSlots;
        if (combined < MAX_GEAR_COMPANION_SLOTS && player.unlockedRelicSlots < MAX_EQUIPPED_RELICS) {
          player.unlockedRelicSlots += 1;
        }
        title = `Relic Slot Unlocked (${player.unlockedRelicSlots} Open)`;
        summary = `Row 3 now supports ${player.unlockedRelicSlots} equipped Relics!`;
      } else if (card.slotUnlockKind === 'companion') {
        const combined = player.unlockedRelicSlots + player.unlockedCompanionSlots;
        if (
          combined < MAX_GEAR_COMPANION_SLOTS &&
          player.unlockedCompanionSlots < MAX_EQUIPPED_COMPANIONS
        ) {
          player.unlockedCompanionSlots += 1;
        }
        title = `Companion Slot Unlocked (${player.unlockedCompanionSlots} Open)`;
        summary = `Row 3 now supports ${player.unlockedCompanionSlots} active Companions fighting together!`;
      }
    } else if (card.kind === 'choose_prep' && card.prepSkillId) {
      sceneKind = 'training';
      const def = PREP_SKILL_CATALOG[card.prepSkillId];
      if (!player.ownedPrepSkills.includes(card.prepSkillId)) {
        player.ownedPrepSkills.push(card.prepSkillId);
      }
      if (player.isBot) {
        player.prepSkillId = card.prepSkillId;
      }
      const gain = card.pathCardGain ?? 2;
      const countPath = player.unlockedPaths.includes(def.path)
        ? def.path
        : CLASS_STARTING_PATH[player.classId];
      player.pathCardCounts[countPath] = (player.pathCardCounts[countPath] ?? 0) + gain;
      title = `Preparation: ${def.name}`;
      summary = `Added ${def.name} (${def.shortTag}) to Your Skill Deck · +${gain} ${BUILD_PATH_META[countPath].displayName} cards.`;
    } else if (card.kind === 'choose_ultimate' && card.ultimateId) {
      sceneKind = 'training';
      const def = ULTIMATE_CHOICE_CATALOG[card.ultimateId];
      if (!player.ownedUltimates.includes(card.ultimateId)) {
        player.ownedUltimates.push(card.ultimateId);
      }
      if (player.isBot) {
        player.ultimateId = card.ultimateId;
      }
      const gain = card.pathCardGain ?? 2;
      const countPath = player.unlockedPaths.includes(def.path)
        ? def.path
        : CLASS_STARTING_PATH[player.classId];
      player.pathCardCounts[countPath] = (player.pathCardCounts[countPath] ?? 0) + gain;
      title = `Ultimate: ${def.name}`;
      summary = `Added ${def.name} (${def.shortTag}) to Your Skill Deck · +${gain} ${BUILD_PATH_META[countPath].displayName} cards.`;
    } else if (card.kind === 'passive_skill' && card.passiveSkillId) {
      sceneKind = 'book';
      const def = SKILL_CATALOG[card.passiveSkillId];
      const gain = card.pathCardGain ?? 2;
      const res = grantPassiveToPlayer(player, card.passiveSkillId, gain);
      title =
        res.newRank > 1
          ? `Upgraded ${def.name} R${res.newRank}`
          : res.autoEquipped
            ? `Equipped ${def.name}`
            : `Learned ${def.name}`;
      summary = `${def.descriptionByRank(res.newRank)} (${
        res.autoEquipped ? 'Active on Row 2' : 'Added to Your Skill Deck — drag onto Row 2'
      } · +${gain} ${def.tree} cards)`;
    } else if (card.kind === 'path_unlock' && card.pathId) {
      sceneKind = 'book';
      const pathId = card.pathId;
      const pathMeta = BUILD_PATH_META[pathId];
      const wasOwned = player.unlockedPaths.includes(pathId);
      const prevRank = player.pathRanks[pathId] ?? (wasOwned ? 1 : 0);
      const nextRank = prevRank + 1;
      const prevTier = getPathSynergyTier(player.pathCardCounts[pathId] ?? 0);
      const cardGain = card.pathCardGain ?? (wasOwned ? 4 : 2);

      player.pathRanks[pathId] = nextRank;
      if (!wasOwned) {
        player.unlockedPaths.push(pathId);
      }
      player.pathCardCounts[pathId] = (player.pathCardCounts[pathId] ?? 0) + cardGain;
      const newCount = player.pathCardCounts[pathId];
      const newTier = getPathSynergyTier(newCount);

      if (card.pathSkillId) {
        grantPassiveToPlayer(player, card.pathSkillId, 0);
      }
      const skName = card.pathSkillId ? SKILL_CATALOG[card.pathSkillId]?.name : '';
      const highTierId = PATH_HIGH_TIER_CARD[pathId];
      const highTierName = TURN_CARD_CATALOG[highTierId]?.name ?? '';
      const tierSpec = newTier > 0 ? pathMeta.tiers[(newTier - 1) as 0 | 1 | 2 | 3] : null;
      const tierNote =
        newTier > prevTier && tierSpec
          ? ` Passive Tier ${newTier} (${tierSpec.threshold} cards): ${tierSpec.shortEffect}`
          : '';

      if (!wasOwned) {
        const openedNames = (card.pathUnlocksTurnCards ?? [])
          .map((id) => TURN_CARD_CATALOG[id].name)
          .join(', ');
        title = `Added ${pathMeta.displayName} (+${cardGain} cards)`;
        summary = `Added ${skName} & opened ${openedNames} in your Skill Card pool (${newCount} ${pathId} cards).${tierNote}`;
      } else if (nextRank === 2) {
        const synName = TREE_SYNERGIES[pathId].name;
        title = `Stacked ${pathMeta.displayName} (+${cardGain} → ${newCount})`;
        summary = `Upgraded ${skName}, empowered ${synName} & unlocked Tier II skill ${highTierName}!${tierNote}`;
      } else {
        const gm = PATH_GRANDMASTER_BONUS[pathId];
        addBonus(player.bonusStats, gm.bonus);
        const draftRes = draftTurnCardIntoLibrary(
          player.ownedTurnCards,
          player.turnSlots,
          highTierId,
          player.isBot
        );
        player.ownedTurnCards = draftRes.nextOwned;
        player.turnSlots = draftRes.nextSlots;
        title = `${pathMeta.displayName} Mastery (+${cardGain} → ${newCount})`;
        summary = `${skName} upgraded, ${gm.label} & granted ${highTierName} x${draftRes.newStacks}!${tierNote}`;
      }
    } else if (card.kind === 'battle') {
      sceneKind = 'hunt';
      const m = card.monsterStats!;
      const monsterSnap: CombatantSnapshot = {
        id: `monster-${card.id}`,
        name: m.name,
        classId: 'monster',
        monsterArchetype: m.archetype,
        level: m.level ?? Math.max(1, this.stage),
        isBot: true,
        maxHp: m.maxHp,
        maxMana: MAX_MANA,
        atk: m.atk,
        def: m.def,
        spd: 1,
        crit: m.crit,
        lifesteal: 0,
        ultRegen: 0,
        ultimateName: 'Wild Fury',
        skills: [],
        companion: null,
        companions: [],
      };

      const replay = simulateCombat({
        id: `pve-${player.id}-${this.stage}-${pickNumber}-${Date.now()}`,
        mode: 'pve',
        stage: this.stage,
        biomeHue: this.stageTheme.biomeHue,
        left: playerToCombatant(player),
        right: monsterSnap,
      });
      pveCombat = replay;
      success = replay.winnerSide === 'left';

      const earnedRarity: GearRarity = success
        ? (m.rewardRarity ?? 'common')
        : (m.lossRewardRarity ?? 'common');
      player.pendingRewardRarity = earnedRarity;
      player.pendingFightOutcome = success ? 'win' : 'loss';
      player.pendingFightTier = m.fightTier ?? 'normal';

      if (success) {
        goldDelta = m.goldReward;
        player.gold += goldDelta;
        player.battleDifficultyTier += 1;
        const extras: string[] = [];
        if (m.materialsReward && m.materialsReward > 0) {
          player.forgeMaterials += m.materialsReward;
          extras.push(`+${m.materialsReward} Mat`);
        }
        summary = `Victory vs ${m.name}! Earned ${earnedRarity.toUpperCase()} ${
          m.fightTier === 'challenge' ? 'Relic / R2 Companion' : 'Relic / Companion'
        } Pick · +${goldDelta}g${extras.length > 0 ? ` · ${extras.join(' · ')}` : ''}.`;
      } else {
        goldDelta = Math.round(m.goldReward * 0.3);
        player.gold += goldDelta;
        summary = `Defeated by ${m.name} — salvaged Trash Scrap spoils · +${goldDelta}g.`;
      }
    } else if (card.kind === 'turn_card' && card.turnCardId) {
      sceneKind = 'book';
      const res = draftTurnCardIntoLibrary(
        player.ownedTurnCards,
        player.turnSlots,
        card.turnCardId,
        player.isBot
      );
      player.ownedTurnCards = res.nextOwned;
      player.turnSlots = res.nextSlots;
      const def = TURN_CARD_CATALOG[card.turnCardId];
      const cardGain = card.pathCardGain ?? (def.highTier ? 3 : 2);
      player.pathCardCounts[def.path] = (player.pathCardCounts[def.path] ?? 0) + cardGain;
      const pathTotal = player.pathCardCounts[def.path];
      if (res.action === 'stacked') {
        title = `Stacked ${def.name} x${res.newStacks}`;
        summary = `Upgraded ${def.name} to x${res.newStacks} (+${cardGain} ${def.path} → ${pathTotal} cards). ${def.descriptionByStacks(res.newStacks)}`;
      } else if (res.action === 'added') {
        title = `Slotted ${def.name} (A${res.slotIndex + 1})`;
        summary = `Equipped ${def.name} in Active Slot ${res.slotIndex + 1} (+${cardGain} ${def.path} → ${pathTotal} cards).`;
      } else {
        title = `Added ${def.name} x${res.newStacks}`;
        summary = `Added ${def.name} to Your Skill Deck — drag onto Row 1 (+${cardGain} ${def.path} → ${pathTotal} cards).`;
      }
    } else if (card.kind === 'relic_vault') {
      sceneKind = 'forge';
      const relic = card.offeredRelic ?? generateRelicItem(this.stage, player.pendingRewardRarity ?? 'common');
      const placement = grantRelicToPlayer(player, relic);
      let pathNote = '';
      if (!relic.isScrap && player.unlockedPaths.includes(relic.affinityPath)) {
        player.pathCardCounts[relic.affinityPath] =
          (player.pathCardCounts[relic.affinityPath] ?? 0) + 2;
        pathNote = ` (+2 ${relic.affinityPath} → ${player.pathCardCounts[relic.affinityPath]} cards)`;
      }
      player.pendingRewardRarity = null;
      player.pendingFightOutcome = null;
      player.pendingFightTier = null;
      relicFound = relic;
      relicEquipped = placement.equipped;
      title = relic.isScrap ? `Salvaged ${relic.name}` : `Claimed ${relic.name}`;
      if (placement.autoScrappedGold > 0) {
        goldDelta += placement.autoScrappedGold;
        summary = `Bag was full—scrapped ${relic.name} for +${placement.autoScrappedGold} Gold.${pathNote}`;
      } else if (relic.isScrap) {
        summary = `Salvaged cracked Trash Scrap (${formatBonusLine(relic.bonus)}) into your Relic Bag. Scrap it at the Blacksmith for +1M.`;
      } else if (placement.equipped) {
        summary = `Equipped ${relic.name} (${relic.rarity.toUpperCase()}, ${formatBonusLine(relic.bonus)}) in Row 3!${pathNote}`;
      } else {
        summary = `Stored ${relic.name} (${relic.rarity.toUpperCase()}) in your Relic Bag — swap it into Row 3 anytime.${pathNote}`;
      }
    } else if (card.kind === 'recruit') {
      sceneKind = 'recruit';
      const compId = card.companionId ?? 'ember_fox';
      const def = COMPANION_CATALOG[compId];
      const targetRank =
        card.companionRankGrant ??
        (player.pendingRewardRarity === 'legendary' || player.pendingFightTier === 'challenge' ? 2 : 1);
      const res = grantCompanionToPlayer(player, compId, targetRank);
      player.pendingRewardRarity = null;
      player.pendingFightOutcome = null;
      player.pendingFightTier = null;
      companionRecruited = res.companion;
      if (res.wasMaxed) {
        goldDelta = 40;
        player.gold += goldDelta;
        title = `${def.name} Max Mastery`;
        summary = `${def.name} is already Rank 3 — earned +${goldDelta}g.`;
      } else if (res.upgraded) {
        title = `${def.name} · Rank ${res.companion.rank}`;
        summary = `Upgraded ${def.name} to Rank ${res.companion.rank}!`;
      } else {
        title = `Recruited ${def.name}`;
        summary = `${def.name} (${def.role}) joined your ${
          res.autoEquipped ? 'Row 3 Companion Slot' : 'Companion Bench'
        }!`;
      }
    } else if (card.kind === 'special_reward') {
      sceneKind = 'treasure';
      const gold = card.specialGold ?? 50;
      const hpHeal = card.specialCrownHp ?? 12;
      goldDelta = gold;
      player.gold += gold;
      player.royaleHp = Math.min(player.maxRoyaleHp, player.royaleHp + hpHeal);
      title = card.title || 'Crown Blessing';
      summary = `Restored +${hpHeal} Crown HP & +${gold}g.`;
    }

    recomputePlayerStats(player);
    this.advanceRoundStep(player, nextStepFor(player.roundStep));

    const outcome: TurnActionOutcome = {
      id: `pick-${this.stage}-${pickNumber}-${Date.now()}`,
      pickNumber,
      cardId: card.id,
      sceneKind,
      actionType: card.kind,
      title,
      summary,
      success,
      foundNothing,
      expGained,
      goldDelta,
      royaleHpDelta,
      leveledUp: false,
      newLevel: player.level,
      relicFound,
      relicEquipped,
      companionRecruited,
      pveCombat,
    };

    player.lastOutcome = outcome;
    player.stageHistory.push(`#${pickNumber}: ${title}`);

    return { outcome };
  }

  private executeBotPick(bot: PlayerState): void {
    if (bot.eliminated || bot.roundStep === 'prepare' || bot.cardChoices.length === 0) return;

    const priorityScore = (c: StageCard): number => {
      switch (c.kind) {
        case 'slot_unlock':
          if (c.slotUnlockKind === 'passive' && bot.unlockedPassiveSlots < 4) return 99;
          if (c.slotUnlockKind === 'relic' && bot.unlockedRelicSlots < 3) return 96;
          return 90;
        case 'path_unlock':
          return 96 + (c.pathIsOwned ? 6 : 0) + Math.random() * 4;
        case 'turn_card':
          return (c.isRare ? 94 : 88) + Math.random() * 5;
        case 'passive_skill':
          return 92 + Math.random() * 5;
        case 'choose_prep':
        case 'choose_ultimate':
          return 84 + Math.random() * 6;
        case 'battle': {
          const tier = c.monsterStats?.fightTier ?? 'normal';
          if (tier === 'easy') return this.stage <= 2 ? 93 + Math.random() * 6 : 74;
          if (tier === 'normal') return this.stage >= 2 ? 92 + Math.random() * 6 : 82;
          if (tier === 'challenge') return this.stage >= 4 ? 80 + Math.random() * 10 : 40;
          return 72;
        }
        case 'recruit':
          return bot.companions.length < bot.unlockedCompanionSlots ? 94 : 78;
        case 'relic_vault':
          return bot.equippedRelics.length < bot.unlockedRelicSlots ? 95 : 85;
        case 'shop_trip':
          if (c.shopTripCategory === 'shopping') return bot.gold >= 60 ? 92 : 64;
          if (c.shopTripCategory === 'scrapping') return bot.relicBag.length >= 2 ? 86 : 52;
          return bot.gold >= 45 ? 78 : 40;
        case 'merchant_shop':
          return bot.gold >= 75 ? 88 : 42;
        case 'blacksmith_forge':
          return bot.equippedRelics.length + bot.relicBag.length >= 2 ? 82 : 45;
        case 'scrap_station':
          return bot.relicBag.length >= 1 ? 82 : 48;
        case 'gamble_shrine':
          return bot.gold >= 50 ? 78 : 30;
        default:
          return 60;
      }
    };

    const sorted = [...bot.cardChoices].sort((a, b) => priorityScore(b) - priorityScore(a));
    this.executeCardPick(bot, sorted[0]);
    this.optimizeBotRelics(bot);
  }

  private optimizeBotRelics(bot: PlayerState): void {
    // 1) Auto-merge any two same-rarity relics
    const allRelics = [...bot.equippedRelics, ...bot.relicBag];
    for (const rarity of ['common', 'rare', 'epic'] as const) {
      const matches = allRelics.filter((r) => r.rarity === rarity);
      if (matches.length >= 2) {
        const a = matches[0];
        const b = matches[1];
        bot.equippedRelics = bot.equippedRelics.filter((r) => r.id !== a.id && r.id !== b.id);
        bot.relicBag = bot.relicBag.filter((r) => r.id !== a.id && r.id !== b.id);
        const fused = mergeTwoRelics(a, b, this.stage);
        bot.relicBag.push(fused);
        break;
      }
    }

    // 2) Equip strongest relics up to bot.unlockedRelicSlots
    const maxSlots = Math.max(1, bot.unlockedRelicSlots);
    const combined = [...bot.equippedRelics, ...bot.relicBag].sort(
      (a, b) => b.powerScore - a.powerScore
    );
    bot.equippedRelics = combined.slice(0, maxSlots);
    bot.relicBag = combined.slice(maxSlots);

    // 3) Scrap weakest bag items if bag grows big
    while (bot.relicBag.length > 4) {
      const removed = bot.relicBag.pop()!;
      bot.gold += removed.scrapValue;
    }

    // 4) Upgrade top equipped relic if affordable
    if (bot.equippedRelics[0]) {
      const cost = getRelicUpgradeCost(bot.equippedRelics[0]);
      if (bot.gold >= cost) {
        bot.gold -= cost;
        bot.equippedRelics[0] = upgradeRelicStats(bot.equippedRelics[0]);
      }
    }

    recomputePlayerStats(bot);
  }

  private resolvePrepAndStartBattle(): void {
    this.clearTimers();

    for (const p of this.players) {
      if (p.isBot && !p.eliminated) {
        let safety = 0;
        while (p.roundStep !== 'prepare' && p.cardChoices.length > 0 && safety < 16) {
          this.executeBotPick(p);
          safety += 1;
        }
      }
      // Guarantee all 3 Active Skill slots are filled (auto-pad any empty slot with Free Wait if timer expired)
      if (!validateTurnSequence(p.turnSlots).valid) {
        p.turnSlots = autofillEmptySlotsWithWait(p.turnSlots);
        recomputePlayerStats(p);
      }
      p.openingDraftStep = 'done';
      p.activeShop = null;
      p.activeGamble = null;
      p.activeBlacksmith = null;
      p.activeScrap = null;
      p.selectedShopTrip = null;
      p.readyForNext = false;
    }

    this.phase = 'BATTLE';
    this.prepDeadlineMs = null;
    this.currentDuels = this.pairAndSimulateDuels();

    const survivors = this.players.filter((p) => !p.eliminated);
    if (survivors.length === 1) {
      this.championId = survivors[0].id;
      survivors[0].placement = 1;
    } else if (survivors.length === 0) {
      const sorted = [...this.players].sort(
        (a, b) => (b.eliminatedStage ?? 0) - (a.eliminatedStage ?? 0) || b.wins - a.wins
      );
      if (sorted[0]) {
        sorted[0].eliminated = false;
        sorted[0].royaleHp = 1;
        sorted[0].placement = 1;
        this.championId = sorted[0].id;
      }
    }

    const solo = this.isSoloHumanRoom();
    if (!solo) {
      this.summaryDeadlineMs = Date.now() + BATTLE_AUTO_ADVANCE_MS;
      this.phaseTimer = setTimeout(() => {
        this.advanceAfterBattle();
      }, BATTLE_AUTO_ADVANCE_MS);
    } else {
      this.summaryDeadlineMs = null;
    }

    this.touch();
    this.onStateChanged(this);
  }

  private pairAndSimulateDuels(): DuelPairingSummary[] {
    const alive = this.players.filter((p) => !p.eliminated);
    const pool = [...alive].sort(() => Math.random() - 0.5);
    const pairings: Array<{ left: PlayerState; right: PlayerState; isGhost: boolean }> = [];

    while (pool.length >= 2) {
      const left = pool.shift()!;
      const lastOpp = this.lastOpponents.get(left.id);
      let oppIdx = pool.findIndex((p) => p.id !== lastOpp);
      if (oppIdx < 0) oppIdx = 0;
      const [right] = pool.splice(oppIdx, 1);
      pairings.push({ left, right, isGhost: false });
    }

    if (pool.length === 1) {
      const oddOne = pool[0];
      const ghostCandidates = alive.filter((p) => p.id !== oddOne.id);
      const ghostSource =
        ghostCandidates[Math.floor(Math.random() * ghostCandidates.length)] ?? oddOne;
      pairings.push({ left: oddOne, right: ghostSource, isGhost: true });
    }

    const duels: DuelPairingSummary[] = [];
    const aliveCountBefore = alive.length;
    const newlyEliminated: PlayerState[] = [];

    for (const pair of pairings) {
      const leftSnap = playerToCombatant(pair.left);
      const rightSnap = playerToCombatant(pair.right);
      if (pair.isGhost) {
        rightSnap.name = `${pair.right.name} (Mirror)`;
      }

      const replay = simulateCombat({
        id: `duel-s${this.stage}-${pair.left.id}-${pair.right.id}`,
        mode: 'pvp',
        stage: this.stage,
        left: leftSnap,
        right: rightSnap,
        isGhostOpponent: pair.isGhost,
      });

      this.lastOpponents.set(pair.left.id, pair.right.id);
      if (!pair.isGhost) {
        this.lastOpponents.set(pair.right.id, pair.left.id);
      }

      const leftWon = replay.winnerSide === 'left';
      const winner = leftWon ? pair.left : pair.right;
      const loser = leftWon ? pair.right : pair.left;
      const dmg = replay.royaleDamageToLoser;

      let loserEliminated = false;
      let loserComebackGold = 0;
      let loserComebackExp = 0;

      if (pair.isGhost) {
        if (leftWon) {
          pair.left.wins += 1;
          pair.left.winStreak += 1;
          pair.left.lossStreak = 0;
          pair.left.lastComebackBonus = null;
          pair.left.gold += 22 + Math.min(18, pair.left.winStreak * 4);
        } else {
          pair.left.losses += 1;
          pair.left.winStreak = 0;
          pair.left.lossStreak += 1;
          pair.left.gold += 14;
          pair.left.royaleHp = Math.max(0, pair.left.royaleHp - dmg);
          if (pair.left.royaleHp <= 0) {
            pair.left.eliminated = true;
            pair.left.eliminatedStage = this.stage;
            loserEliminated = true;
            newlyEliminated.push(pair.left);
          } else {
            loserComebackGold = 10 + Math.min(12, pair.left.lossStreak * 4);
            loserComebackExp =
              12 + this.stage * 4 + Math.min(12, (pair.left.lossStreak - 1) * 4);
            pair.left.gold += loserComebackGold;
            grantExpAndCheckLevelUp(pair.left, loserComebackExp);
            recomputePlayerStats(pair.left);
            pair.left.lastComebackBonus = {
              stage: this.stage,
              gold: loserComebackGold,
              exp: loserComebackExp,
              lossStreak: pair.left.lossStreak,
            };
          }
        }
      } else {
        winner.wins += 1;
        winner.winStreak += 1;
        winner.lossStreak = 0;
        winner.lastComebackBonus = null;
        winner.gold += 24 + Math.min(20, winner.winStreak * 5);

        loser.losses += 1;
        loser.winStreak = 0;
        loser.lossStreak += 1;
        loser.gold += 15;
        loser.royaleHp = Math.max(0, loser.royaleHp - dmg);
        if (loser.royaleHp <= 0) {
          loser.eliminated = true;
          loser.eliminatedStage = this.stage;
          loserEliminated = true;
          newlyEliminated.push(loser);
        } else {
          // Small comeback bonus EXP & Gold to help losing contenders stay competitive
          loserComebackGold = 10 + Math.min(12, loser.lossStreak * 4);
          loserComebackExp =
            12 + this.stage * 4 + Math.min(12, (loser.lossStreak - 1) * 4);
          loser.gold += loserComebackGold;
          grantExpAndCheckLevelUp(loser, loserComebackExp);
          recomputePlayerStats(loser);
          loser.lastComebackBonus = {
            stage: this.stage,
            gold: loserComebackGold,
            exp: loserComebackExp,
            lossStreak: loser.lossStreak,
          };
        }
      }

      const pairKey = [pair.left.id, pair.right.id].sort().join('|');
      const prevMeeting = this.headToHead.get(pairKey);
      const focusPlayer = !pair.left.isBot
        ? pair.left
        : !pair.right.isBot
          ? pair.right
          : pair.left;
      const rivalPlayer = focusPlayer.id === pair.left.id ? pair.right : pair.left;

      let rematchLabel: string | undefined;
      let rematchOutcome: 'rival_won' | 'you_won' | null = null;
      if (prevMeeting) {
        if (prevMeeting.winnerId === rivalPlayer.id) {
          rematchOutcome = 'rival_won';
          rematchLabel = `REMATCH · ${prevMeeting.winnerName} won Stage ${prevMeeting.stage}`;
        } else {
          rematchOutcome = 'you_won';
          rematchLabel = `REMATCH · ${prevMeeting.winnerName} won Stage ${prevMeeting.stage}`;
        }
      }

      const rivalTaunt = getRivalPreDuelTaunt({
        rivalMotto: rivalPlayer.personalityMotto,
        rivalPath: rivalPlayer.buildProfile?.primaryPath ?? null,
        rematchOutcome,
        rematchStage: prevMeeting?.stage,
        seed: this.stage * 13 + duels.length * 7 + rivalPlayer.name.length,
      });

      if (!pair.isGhost) {
        this.headToHead.set(pairKey, {
          stage: this.stage,
          winnerId: winner.id,
          winnerName: winner.name,
        });
      }

      duels.push({
        id: replay.id,
        leftPlayerId: pair.left.id,
        rightPlayerId: pair.right.id,
        leftName: leftSnap.name,
        rightName: rightSnap.name,
        winnerPlayerId: winner.id,
        loserPlayerId: loser.id,
        royaleDamage: dmg,
        loserEliminated,
        loserComebackGold: loserComebackGold > 0 ? loserComebackGold : undefined,
        loserComebackExp: loserComebackExp > 0 ? loserComebackExp : undefined,
        isGhostMatch: pair.isGhost,
        rematchLabel,
        rivalTaunt,
        replay,
      });
    }

    if (newlyEliminated.length > 0) {
      newlyEliminated.sort((a, b) => b.wins - a.wins);
      let rank = aliveCountBefore;
      for (const elim of newlyEliminated.reverse()) {
        elim.placement = rank;
        rank -= 1;
      }
    }

    return duels;
  }

  public readyForNextStage(playerId: string): string | null {
    if (this.phase !== 'BATTLE') return null;
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return 'Player not found.';

    player.readyForNext = true;
    this.touch();

    const connectedHumans = this.players.filter((p) => !p.isBot && p.connected);
    const activeHumans = connectedHumans.filter((p) => !p.eliminated);
    const voters = activeHumans.length > 0 ? activeHumans : connectedHumans;

    if (voters.every((h) => h.readyForNext)) {
      this.advanceAfterBattle();
    } else {
      this.onStateChanged(this);
    }
    return null;
  }

  private advanceAfterBattle(): void {
    this.clearTimers();
    const survivors = this.players.filter((p) => !p.eliminated);
    if (survivors.length <= 1 || this.championId) {
      this.phase = 'GAME_OVER';
      this.summaryDeadlineMs = null;
      this.prepDeadlineMs = null;
      this.touch();
      this.onStateChanged(this);
      return;
    }

    this.enterPrepStage(this.stage + 1);
  }
}

function syncSkillsFromEquippedPassives(player: PlayerState): void {
  const active: { id: SkillId; rank: number }[] = [];
  const limit = Math.min(MAX_PASSIVE_SLOTS, Math.max(0, player.unlockedPassiveSlots));
  const seen = new Set<SkillId>();
  for (let i = 0; i < limit; i++) {
    const id = player.equippedPassives[i];
    if (!id || seen.has(id)) continue;
    const rank = player.ownedPassives[id] ?? 0;
    if (rank > 0) {
      seen.add(id);
      active.push({ id, rank });
    }
  }
  player.skills = active;
}

function grantPassiveToPlayer(
  player: PlayerState,
  skillId: SkillId,
  pathCardGain = 2
): { newRank: number; autoEquipped: boolean } {
  const def = SKILL_CATALOG[skillId];
  if (!def) return { newRank: 0, autoEquipped: false };

  const curRank = player.ownedPassives[skillId] ?? 0;
  const newRank = Math.min(def.maxRank, curRank + 1);
  player.ownedPassives[skillId] = newRank;

  while (player.equippedPassives.length < MAX_PASSIVE_SLOTS) {
    player.equippedPassives.push(null);
  }

  let autoEquipped = false;
  const alreadyEquipped = player.equippedPassives
    .slice(0, player.unlockedPassiveSlots)
    .includes(skillId);
  if (alreadyEquipped) {
    autoEquipped = true;
  } else if (player.isBot) {
    for (let i = 0; i < player.unlockedPassiveSlots; i++) {
      if (!player.equippedPassives[i]) {
        player.equippedPassives[i] = skillId;
        autoEquipped = true;
        break;
      }
    }
  }

  if (pathCardGain > 0) {
    player.pathCardCounts[def.tree] = (player.pathCardCounts[def.tree] ?? 0) + pathCardGain;
  }

  syncSkillsFromEquippedPassives(player);
  return { newRank, autoEquipped };
}

function grantCompanionToPlayer(
  player: PlayerState,
  companionId: CompanionId,
  initialRank = 1
): { companion: PlayerCompanion; upgraded: boolean; autoEquipped: boolean; wasMaxed: boolean } {
  const existingOwned = player.ownedCompanions.find((c) => c.id === companionId);
  if (existingOwned) {
    if (existingOwned.rank >= 3) {
      return { companion: { ...existingOwned }, upgraded: false, autoEquipped: false, wasMaxed: true };
    }
    existingOwned.rank = Math.min(3, Math.max(existingOwned.rank + 1, initialRank));
    const eq = player.companions.find((c) => c.id === companionId);
    if (eq) {
      eq.rank = existingOwned.rank;
    }
    player.companion = player.companions[0] ?? null;
    return {
      companion: { ...existingOwned },
      upgraded: true,
      autoEquipped: Boolean(eq),
      wasMaxed: false,
    };
  }

  const created: PlayerCompanion = { id: companionId, rank: Math.min(3, Math.max(1, initialRank)) };
  player.ownedCompanions.push({ ...created });
  let autoEquipped = false;
  if (player.isBot && player.companions.length < player.unlockedCompanionSlots) {
    player.companions.push({ ...created });
    autoEquipped = true;
  }
  player.companion = player.companions[0] ?? null;
  return { companion: created, upgraded: false, autoEquipped, wasMaxed: false };
}

function recomputePlayerStats(player: PlayerState): void {
  syncSkillsFromEquippedPassives(player);
  player.companion = player.companions[0] ?? null;
  player.buildProfile = computeBuildProfile(
    player.skills,
    player.pathCardCounts,
    player.unlockedPaths,
    player.turnSlots
  );
  player.buildTitle = computeBuildTitle(player.classId, player.buildProfile);
  player.stats = computeHeroStats(
    player.classId,
    player.level,
    player.equippedRelics,
    player.bonusStats,
    player.skills,
    player.companions,
    player.pathCardCounts,
    Math.max(1, player.unlockedRelicSlots)
  );
}

function grantRelicToPlayer(
  player: PlayerState,
  relic: RelicItem
): { equipped: boolean; autoScrappedGold: number } {
  const maxSlots = Math.max(1, player.unlockedRelicSlots);
  if (player.isBot && player.equippedRelics.length < maxSlots) {
    player.equippedRelics.push(relic);
    return { equipped: true, autoScrappedGold: 0 };
  }
  if (player.relicBag.length < MAX_RELIC_BAG) {
    player.relicBag.push(relic);
    return { equipped: false, autoScrappedGold: 0 };
  }
  player.gold += relic.scrapValue;
  player.forgeMaterials += relic.scrapMaterials;
  return { equipped: false, autoScrappedGold: relic.scrapValue };
}

function findRelicLocation(
  player: PlayerState,
  relicId: string
): { list: RelicItem[]; index: number; isEquipped: boolean } | null {
  const eqIdx = player.equippedRelics.findIndex((r) => r.id === relicId);
  if (eqIdx >= 0) return { list: player.equippedRelics, index: eqIdx, isEquipped: true };
  const bagIdx = player.relicBag.findIndex((r) => r.id === relicId);
  if (bagIdx >= 0) return { list: player.relicBag, index: bagIdx, isEquipped: false };
  return null;
}

function findWeakestRelicIndex(relics: RelicItem[]): number {
  let weakestIdx = 0;
  for (let i = 1; i < relics.length; i++) {
    if (relics[i].powerScore < relics[weakestIdx].powerScore) {
      weakestIdx = i;
    }
  }
  return weakestIdx;
}

function addBonus(target: GearBonus, delta: GearBonus): void {
  if (delta.maxHp) target.maxHp = (target.maxHp ?? 0) + delta.maxHp;
  if (delta.atk) target.atk = (target.atk ?? 0) + delta.atk;
  if (delta.def) target.def = (target.def ?? 0) + delta.def;
  if (delta.spd) target.spd = (target.spd ?? 0) + Math.round(delta.spd);
  if (delta.crit) target.crit = (target.crit ?? 0) + delta.crit;
  if (delta.lifesteal) target.lifesteal = (target.lifesteal ?? 0) + delta.lifesteal;
  if (delta.ultRegen) target.ultRegen = (target.ultRegen ?? 0) + delta.ultRegen;
}

function grantExpAndCheckLevelUp(_player: PlayerState, _expGained: number): boolean {
  // Level-up drafts removed: progression comes from the 3 unified Skill Cards, Fight → Relic Rarity, Shop, and 3-round Slot Unlocks.
  return false;
}

export interface HeroStarterLoadout {
  prepSkillId?: PrepSkillId;
  ultimateId?: UltimateChoiceId;
  starterCardId?: TurnCardId;
  deckBaseExcludedKeys?: string[];
}

function resolveClassLoadout(
  classId: HeroClassId,
  loadout: HeroStarterLoadout | undefined,
  randomizeIfMissing: boolean
): { prepSkillId: PrepSkillId; ultimateId: UltimateChoiceId; starterCardId: TurnCardId } {
  const prepOptions = getClassPrepOptions(classId);
  const ultOptions = getClassUltimateOptions(classId);
  const starterOptions = getClassStarterSkillOptions(classId);

  const prepSkillId =
    loadout?.prepSkillId && prepOptions.includes(loadout.prepSkillId)
      ? loadout.prepSkillId
      : randomizeIfMissing
        ? prepOptions[Math.floor(Math.random() * prepOptions.length)]
        : getDefaultPrepSkill(classId);

  const ultimateId =
    loadout?.ultimateId && ultOptions.includes(loadout.ultimateId)
      ? loadout.ultimateId
      : randomizeIfMissing
        ? ultOptions[Math.floor(Math.random() * ultOptions.length)]
        : getDefaultUltimateId(classId);

  const starterCardId =
    loadout?.starterCardId && starterOptions.includes(loadout.starterCardId)
      ? loadout.starterCardId
      : randomizeIfMissing
        ? starterOptions[Math.floor(Math.random() * starterOptions.length)]
        : getDefaultStarterCardId(classId);

  return { prepSkillId, ultimateId, starterCardId };
}

function createStartingPathState(classId: HeroClassId): {
  unlockedPaths: BuildPathId[];
  pathRanks: Partial<Record<BuildPathId, number>>;
  pathCardCounts: Record<BuildPathId, number>;
  ownedPassives: Partial<Record<SkillId, number>>;
  equippedPassives: (SkillId | null)[];
  skills: { id: SkillId; rank: number }[];
  bonusStats: GearBonus;
} {
  const startPath = CLASS_STARTING_PATH[classId];
  const pathCardCounts = createEmptyPathCardCounts();
  const ownedPassives: Partial<Record<SkillId, number>> = {};
  const equippedPassives: (SkillId | null)[] = Array.from(
    { length: MAX_PASSIVE_SLOTS },
    () => null
  );
  const skills: { id: SkillId; rank: number }[] = [];

  return {
    unlockedPaths: [startPath],
    pathRanks: { [startPath]: 1 },
    pathCardCounts,
    ownedPassives,
    equippedPassives,
    skills,
    bonusStats: {},
  };
}

export function createPlayerState(
  id: string,
  name: string,
  classId: HeroClassId,
  isBot: boolean,
  personalityMotto?: string,
  loadout?: HeroStarterLoadout
): PlayerState {
  const equippedRelics = [createStarterRelic(classId)];
  const ownedTurnCards = createInitialOwnedTurnCards();
  const turnSlots = createInitialTurnSlots();
  const pathInit = createStartingPathState(classId);
  const buildProfile = computeBuildProfile(
    pathInit.skills,
    pathInit.pathCardCounts,
    pathInit.unlockedPaths,
    turnSlots
  );
  const stats = computeHeroStats(
    classId,
    1,
    equippedRelics,
    pathInit.bonusStats,
    pathInit.skills,
    [],
    pathInit.pathCardCounts,
    1
  );
  return {
    id,
    name,
    isBot,
    connected: true,
    classId,
    royaleHp: STARTING_ROYALE_HP,
    maxRoyaleHp: STARTING_ROYALE_HP,
    eliminated: false,
    eliminatedStage: null,
    placement: null,
    level: 1,
    exp: 0,
    expToNext: expRequiredForLevel(1),
    gold: STARTING_GOLD,
    forgeMaterials: 0,
    picksRemaining: ROUND_STEP_REMAINING.skill_1,
    maxPicksPerStage: ROUND_STEP_REMAINING.skill_1,
    battleDifficultyTier: 0,
    readyForNext: false,
    wins: 0,
    losses: 0,
    winStreak: 0,
    lossStreak: 0,
    lastComebackBonus: null,
    pendingBankInterest: 0,
    bankedPrincipal: 0,
    lastBankPayout: null,
    activeShop: null,
    activeGamble: null,
    activeBlacksmith: null,
    activeScrap: null,
    selectedShopTrip: null,
    skills: pathInit.skills,
    unlockedPaths: pathInit.unlockedPaths,
    pathRanks: pathInit.pathRanks,
    pathCardCounts: pathInit.pathCardCounts,
    openingDraftStep: 'done',
    roundStep: 'skill_1',
    pendingRewardRarity: null,
    pendingFightOutcome: null,
    pendingFightTier: null,
    prepSkillId: null,
    ultimateId: null,
    starterCardId: 'basic_attack',
    ownedPrepSkills: [],
    ownedUltimates: [],
    ownedTurnCards,
    turnSlots,
    ownedPassives: pathInit.ownedPassives,
    equippedPassives: pathInit.equippedPassives,
    unlockedPassiveSlots: 2,
    unlockedRelicSlots: 1,
    unlockedCompanionSlots: 1,
    buildProfile,
    buildTitle: computeBuildTitle(classId, buildProfile),
    personalityMotto,
    bonusStats: pathInit.bonusStats,
    pendingLevelUps: [],
    cardChoices: [],
    equippedRelics,
    relicBag: [],
    companion: null,
    companions: [],
    ownedCompanions: [],
    stats,
    lastOutcome: null,
    stageHistory: [],
    deckBaseExcludedKeys: loadout?.deckBaseExcludedKeys
      ? loadout.deckBaseExcludedKeys.slice(0, 64)
      : undefined,
  };
}

function resetPlayerForNewMatch(player: PlayerState): void {
  const pathInit = createStartingPathState(player.classId);
  player.royaleHp = STARTING_ROYALE_HP;
  player.maxRoyaleHp = STARTING_ROYALE_HP;
  player.eliminated = false;
  player.eliminatedStage = null;
  player.placement = null;
  player.level = 1;
  player.exp = 0;
  player.expToNext = expRequiredForLevel(1);
  player.gold = STARTING_GOLD;
  player.forgeMaterials = 0;
  player.picksRemaining = ROUND_STEP_REMAINING.skill_1;
  player.maxPicksPerStage = ROUND_STEP_REMAINING.skill_1;
  player.battleDifficultyTier = 0;
  player.readyForNext = false;
  player.wins = 0;
  player.losses = 0;
  player.winStreak = 0;
  player.lossStreak = 0;
  player.lastComebackBonus = null;
  player.pendingBankInterest = 0;
  player.bankedPrincipal = 0;
  player.lastBankPayout = null;
  player.activeShop = null;
  player.activeGamble = null;
  player.activeBlacksmith = null;
  player.activeScrap = null;
  player.selectedShopTrip = null;
  player.skills = pathInit.skills;
  player.unlockedPaths = pathInit.unlockedPaths;
  player.pathRanks = pathInit.pathRanks;
  player.pathCardCounts = pathInit.pathCardCounts;
  player.openingDraftStep = 'done';
  player.roundStep = 'skill_1';
  player.pendingRewardRarity = null;
  player.pendingFightOutcome = null;
  player.pendingFightTier = null;
  player.prepSkillId = null;
  player.ultimateId = null;
  player.starterCardId = 'basic_attack';
  player.ownedPrepSkills = [];
  player.ownedUltimates = [];
  player.ownedTurnCards = createInitialOwnedTurnCards();
  player.turnSlots = createInitialTurnSlots();
  player.ownedPassives = pathInit.ownedPassives;
  player.equippedPassives = pathInit.equippedPassives;
  player.unlockedPassiveSlots = 2;
  player.unlockedRelicSlots = 1;
  player.unlockedCompanionSlots = 1;
  player.bonusStats = pathInit.bonusStats;
  player.pendingLevelUps = [];
  player.cardChoices = [];
  player.equippedRelics = [createStarterRelic(player.classId)];
  player.relicBag = [];
  player.companion = null;
  player.companions = [];
  player.ownedCompanions = [];
  recomputePlayerStats(player);
  player.lastOutcome = null;
  player.stageHistory = [];
}
