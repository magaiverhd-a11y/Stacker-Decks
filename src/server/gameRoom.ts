import { simulateCombat, playerToCombatant } from '../shared/combatEngine';
import {
  ALL_COMPANION_IDS,
  ALL_SKILL_TREES,
  BLACKSMITH_CRAFT_MATERIAL_COST,
  BOT_ROSTER,
  COMPANION_CATALOG,
  computeBuildProfile,
  computeGambleOdds,
  computeHeroStats,
  createStarterRelic,
  expRequiredForLevel,
  formatBonusLine,
  generateCardChoices,
  generateLevelUpOptions,
  generateRelicItem,
  generateShopInventory,
  generateShoppingCardChoices,
  getRelicUpgradeCost,
  getRelicUpgradeMaterialCost,
  getStageTheme,
  HERO_CLASSES,
  MAX_EQUIPPED_RELICS,
  MAX_MANA,
  MAX_PICKS_PER_STAGE,
  MAX_RELIC_BAG,
  mergeTwoRelics,
  rollRarity,
  SKILL_CATALOG,
  STARTING_GOLD,
  STARTING_ROYALE_HP,
  upgradeRelicStats,
} from '../shared/gameData';
import {
  BuildPathId,
  CombatantSnapshot,
  DuelPairingSummary,
  GearBonus,
  GearRarity,
  HeroClassId,
  PlayerCompanion,
  PlayerState,
  RelicItem,
  RoomPhase,
  RoomState,
  RoomSummaryInfo,
  SkillId,
  StageCard,
  StageThemeConfig,
  TurnActionOutcome,
} from '../shared/gameTypes';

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
        pendingLevelUps: [],
        cardChoices: [],
        relicBag: [],
        activeShop: null,
        activeGamble: null,
        activeBlacksmith: null,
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

  public addHumanPlayer(id: string, name: string, classId: HeroClassId): PlayerState | string {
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
    const player = createPlayerState(id, sanitizedName, classId, false);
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

  public selectClass(playerId: string, classId: HeroClassId): string | null {
    if (this.phase !== 'LOBBY') return 'Class can only be changed in the lobby.';
    if (!HERO_CLASSES[classId]) return 'Unknown class.';
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return 'Player not found.';

    player.classId = classId;
    player.equippedRelics = [createStarterRelic(classId)];
    player.relicBag = [];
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
      preferredClass: (['vanguard', 'shadowblade', 'pyromancer', 'warden', 'necromancer'] as HeroClassId[])[
        this.players.length % 5
      ],
    };

    const classId = forcedClass ?? available.preferredClass;
    const botId = `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const bot = createPlayerState(botId, available.name, classId, true);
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
        p.picksRemaining = MAX_PICKS_PER_STAGE;
        p.maxPicksPerStage = MAX_PICKS_PER_STAGE;
        p.readyForNext = false;
        p.activeShop = null;
        p.activeGamble = null;
        p.activeBlacksmith = null;
        p.shoppingDetourActive = false;
        p.lastOutcome = null;
        p.stageHistory = [];
        p.cardChoices = generateCardChoices({
          stage: stageNum,
          battleDifficultyTier: p.battleDifficultyTier,
          hasCompanion: Boolean(p.companion),
          existingCompanionId: p.companion?.id,
          pickIndex: 1,
        });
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
    if (player.pendingLevelUps.length > 0) {
      return { error: 'Choose your pending Skill Draft before picking another card.' };
    }
    if (player.activeShop) {
      return { error: 'Finish shopping or close the Merchant Bazaar first.' };
    }
    if (player.activeGamble) {
      return { error: 'Place your wager or leave the Fortune Altar first.' };
    }
    if (player.activeBlacksmith) {
      return { error: 'Finish forging or leave the Blacksmith first.' };
    }
    if (player.picksRemaining <= 0) {
      return { error: 'All 5 card picks complete. Entering the 1v1 Arena!' };
    }

    const card = player.cardChoices.find((c) => c.id === cardId);
    if (!card) return { error: 'That event card is no longer offered.' };

    const result = this.executeCardPick(player, card);
    if (result.error) return result;

    // Advance one pick for each bot so bots build alongside you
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

  public resignToShopping(playerId: string): string | null {
    if (this.phase !== 'PREP') return 'Shopping detour is only available during Preparation.';
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return 'Player not found.';
    if (player.eliminated) return 'Eliminated players cannot visit the Shopping District.';
    if (player.pendingLevelUps.length > 0) {
      return 'Choose your pending Skill Draft before visiting the Shopping District.';
    }
    if (player.activeShop || player.activeBlacksmith || player.activeGamble) {
      return 'Finish your current town visit first.';
    }
    if (player.picksRemaining <= 0) {
      return 'No card picks remaining this stage.';
    }
    if (player.shoppingDetourActive) {
      return 'You are already viewing the 3 Shopping cards.';
    }

    const nextPickIndex = player.maxPicksPerStage - player.picksRemaining + 1;
    player.cardChoices = generateShoppingCardChoices(this.stage, nextPickIndex);
    player.shoppingDetourActive = true;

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

    if (player.equippedRelics.length < MAX_EQUIPPED_RELICS) {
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
  ): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeBlacksmith) {
      return 'Visit a Blacksmith card to temper & upgrade Relics.';
    }

    const loc = findRelicLocation(player, relicId);
    if (!loc) return 'Relic not found.';

    const relic = loc.list[loc.index];
    if (useMaterials) {
      const matCost = getRelicUpgradeMaterialCost(relic);
      if (player.forgeMaterials < matCost) {
        return `Not enough Forge Materials. Tempering ${relic.name} requires ${matCost} Materials.`;
      }
      player.forgeMaterials -= matCost;
    } else {
      const cost = getRelicUpgradeCost(relic);
      if (player.gold < cost) {
        return `Not enough Gold. Upgrading ${relic.name} requires ${cost} Gold.`;
      }
      player.gold -= cost;
    }

    loc.list[loc.index] = upgradeRelicStats(relic);
    player.stageHistory.push(`Forge: ${loc.list[loc.index].name} +${loc.list[loc.index].upgradeLevel}`);
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public mergeRelics(playerId: string, relicIdA: string, relicIdB: string): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    if (relicIdA === relicIdB) return 'Pick two different relics to merge.';
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeBlacksmith) {
      return 'Visit a Blacksmith card to merge Relics.';
    }

    const locA = findRelicLocation(player, relicIdA);
    const locB = findRelicLocation(player, relicIdB);
    if (!locA || !locB) return 'One or both relics could not be found.';

    const itemA = locA.list[locA.index];
    const itemB = locB.list[locB.index];
    if (itemA.rarity !== itemB.rarity) {
      return 'Merge requires two Relics of the same rarity (e.g., Common + Common → Rare).';
    }

    const shouldEquip =
      locA.isEquipped || locB.isEquipped || player.equippedRelics.length < MAX_EQUIPPED_RELICS;

    // Remove both source relics safely
    player.equippedRelics = player.equippedRelics.filter(
      (r) => r.id !== relicIdA && r.id !== relicIdB
    );
    player.relicBag = player.relicBag.filter((r) => r.id !== relicIdA && r.id !== relicIdB);

    const fused = mergeTwoRelics(itemA, itemB, this.stage);
    if (shouldEquip && player.equippedRelics.length < MAX_EQUIPPED_RELICS) {
      player.equippedRelics.push(fused);
    } else {
      player.relicBag.push(fused);
    }

    player.stageHistory.push(`Merged: ${fused.name} (${fused.rarity})`);
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public scrapRelic(playerId: string, relicId: string): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeBlacksmith) {
      return 'Visit a Blacksmith card to scrap Relics for Materials.';
    }

    const loc = findRelicLocation(player, relicId);
    if (!loc) return 'Relic not found.';

    const [removed] = loc.list.splice(loc.index, 1);
    player.forgeMaterials += removed.scrapMaterials;
    player.gold += removed.scrapValue;
    player.stageHistory.push(
      `Scrapped ${removed.name} (+${removed.scrapMaterials} Mat · +${removed.scrapValue}g)`
    );
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public craftRelicFromMaterials(playerId: string): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeBlacksmith) {
      return 'Visit a Blacksmith card to forge Relics from Materials.';
    }

    const cost = player.activeBlacksmith.craftMaterialCost;
    if (player.forgeMaterials < cost) {
      return `Need ${cost} Forge Materials to craft a Relic (you have ${player.forgeMaterials}).`;
    }

    player.forgeMaterials -= cost;
    const minRarity: GearRarity = this.stage >= 3 ? 'epic' : 'rare';
    const crafted = generateRelicItem(this.stage, rollRarity(this.stage, minRarity));
    grantRelicToPlayer(player, crafted);
    player.stageHistory.push(`Crafted: ${crafted.name} (${crafted.rarity})`);
    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public closeBlacksmith(playerId: string): string | null {
    if (this.phase !== 'PREP') return null;
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.activeBlacksmith) return null;

    player.activeBlacksmith = null;
    this.dealNextCardsForPlayer(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  // ---- Merchant Shop Card Actions (Only available while inside a Shop Card!) ----

  public buyShopItem(playerId: string, itemId: string): string | null {
    const err = this.validateRelicManager(playerId);
    if (err) return err;
    const player = this.players.find((p) => p.id === playerId)!;
    if (!player.activeShop) return 'Visit a Merchant Shop card first to buy items.';
    if (player.pendingLevelUps.length > 0) {
      return 'Pick your pending Skill Draft first.';
    }

    const item = player.activeShop.items.find((i) => i.id === itemId);
    if (!item) return 'That shop item is not available.';
    if (item.purchased) return 'Already purchased this item.';
    if (item.kind === 'crown_salve' && player.royaleHp >= player.maxRoyaleHp) {
      return 'Your Crown Royale HP is already full.';
    }
    if (player.gold < item.cost) {
      return `Not enough Gold. ${item.title} costs ${item.cost} Gold.`;
    }

    player.gold -= item.cost;
    item.purchased = true;

    if (item.kind === 'relic' && item.relic) {
      grantRelicToPlayer(player, item.relic);
      player.stageHistory.push(`Shop: ${item.relic.name}`);
    } else if (item.kind === 'exp_scroll' && item.expGain) {
      grantExpAndCheckLevelUp(player, item.expGain);
      player.stageHistory.push(`Shop: +${item.expGain} EXP`);
    } else if (item.kind === 'war_tonic' && item.statBonus) {
      addBonus(player.bonusStats, item.statBonus);
      player.stageHistory.push(`Shop: ${item.title}`);
    } else if (item.kind === 'crown_salve' && item.crownHpGain) {
      player.royaleHp = Math.min(player.maxRoyaleHp, player.royaleHp + item.crownHpGain);
      player.stageHistory.push(`Shop: +${item.crownHpGain} Crown HP`);
    } else if (item.kind === 'skill_tome') {
      const options = generateLevelUpOptions(
        player.classId,
        player.skills,
        this.getRivalPrimaryPaths(player.id)
      );
      if (options.length > 0) {
        player.pendingLevelUps.push({
          id: `shopbook-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          forLevel: player.level,
          source: 'skill_book',
          options,
        });
      }
      player.stageHistory.push('Shop: Skill Tome');
    }

    recomputePlayerStats(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public closeShop(playerId: string): string | null {
    if (this.phase !== 'PREP') return null;
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.activeShop) return null;

    player.activeShop = null;
    this.dealNextCardsForPlayer(player);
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
        const rankBonus = rarity === 'legendary' ? 2 : rarity === 'epic' ? 1 : 0;
        const preferActive = Boolean(
          player.companion && (rarity === 'epic' || rarity === 'legendary' || Math.random() < 0.55)
        );
        const compId =
          preferActive && player.companion
            ? player.companion.id
            : ALL_COMPANION_IDS[Math.floor(Math.random() * ALL_COMPANION_IDS.length)];
        const def = COMPANION_CATALOG[compId];

        if (player.companion && player.companion.id === compId) {
          const nextRank = Math.min(3, player.companion.rank + 1 + (rarity === 'legendary' ? 1 : 0));
          player.companion = { id: compId, rank: nextRank };
          companionRecruited = player.companion;
          title = `Altar Familiar: ${def.name} R${nextRank}`;
          summary = `Wagered ${wager}g (${rarity.toUpperCase()} roll) and empowered ${def.name} to Rank ${nextRank}!`;
        } else {
          const startRank = Math.min(3, 1 + rankBonus);
          player.companion = { id: compId, rank: startRank };
          companionRecruited = player.companion;
          title = `Altar Familiar: ${def.name} R${startRank}`;
          summary = `Wagered ${wager}g (${rarity.toUpperCase()} roll) and summoned ${def.name} at Rank ${startRank}!`;
        }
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
    this.dealNextCardsForPlayer(player);

    const outcome: TurnActionOutcome = {
      id: `gamble-${this.stage}-${pickNumber}-${Date.now()}`,
      pickNumber,
      cardId: 'gamble',
      sceneKind: 'gamble',
      actionType: 'gamble_shrine',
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

  public cancelGamble(playerId: string): string | null {
    if (this.phase !== 'PREP') return null;
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.activeGamble) return null;

    player.activeGamble = null;
    player.stageHistory.push('Altar: Walked away');
    this.dealNextCardsForPlayer(player);
    this.touch();
    this.onStateChanged(this);
    return null;
  }

  private dealNextCardsForPlayer(player: PlayerState): void {
    player.shoppingDetourActive = false;
    if (player.picksRemaining > 0) {
      const nextPickIndex = player.maxPicksPerStage - player.picksRemaining + 1;
      player.cardChoices = generateCardChoices({
        stage: this.stage,
        battleDifficultyTier: player.battleDifficultyTier,
        hasCompanion: Boolean(player.companion),
        existingCompanionId: player.companion?.id,
        pickIndex: nextPickIndex,
      });
    } else {
      player.cardChoices = [];
    }
  }

  private validateRelicManager(playerId: string): string | null {
    if (this.phase !== 'PREP') return 'Relics can only be modified during Preparation.';
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return 'Player not found.';
    if (player.eliminated) return 'Eliminated players cannot manage relics.';
    return null;
  }

  public pickLevelUpSkill(playerId: string, draftId: string, skillId: SkillId): string | null {
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return 'Player not found.';
    const draftIdx = player.pendingLevelUps.findIndex((d) => d.id === draftId);
    if (draftIdx < 0) return 'Skill draft already resolved.';
    const draft = player.pendingLevelUps[draftIdx];
    if (!draft.options.includes(skillId)) return 'Selected skill is not in this draft.';

    applySkillChoice(player, skillId);
    player.pendingLevelUps.splice(draftIdx, 1);

    this.touch();
    this.onStateChanged(this);
    return null;
  }

  public finishPrepEarly(playerId: string): string | null {
    if (this.phase !== 'PREP') return 'Not in preparation phase.';
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return 'Player not found.';
    if (player.eliminated) return null;
    if (player.pendingLevelUps.length > 0) {
      return 'Pick your pending Skill Draft before entering the 1v1 Arena!';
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

    if (card.kind === 'merchant_shop') {
      player.picksRemaining = Math.max(0, player.picksRemaining - 1);
      const inv = generateShopInventory(this.stage);
      if (player.isBot) {
        // Bots purchase up to 2 affordable items immediately
        for (const item of inv.items) {
          if (player.gold >= item.cost) {
            if (item.kind === 'crown_salve' && player.royaleHp > 65) continue;
            player.gold -= item.cost;
            item.purchased = true;
            if (item.kind === 'relic' && item.relic) grantRelicToPlayer(player, item.relic);
            else if (item.kind === 'exp_scroll' && item.expGain) grantExpAndCheckLevelUp(player, item.expGain);
            else if (item.kind === 'war_tonic' && item.statBonus) addBonus(player.bonusStats, item.statBonus);
            else if (item.kind === 'crown_salve' && item.crownHpGain) {
              player.royaleHp = Math.min(player.maxRoyaleHp, player.royaleHp + item.crownHpGain);
            } else if (item.kind === 'skill_tome') {
              const opts = generateLevelUpOptions(player.classId, player.skills);
              if (opts[0]) applySkillChoice(player, opts[0]);
            }
          }
        }
        recomputePlayerStats(player);
        this.dealNextCardsForPlayer(player);
      } else {
        player.activeShop = inv;
        player.cardChoices = [];
        player.shoppingDetourActive = false;
      }
      return {};
    }

    if (card.kind === 'blacksmith_forge') {
      player.picksRemaining = Math.max(0, player.picksRemaining - 1);
      if (player.isBot) {
        player.forgeMaterials += 3;
        this.optimizeBotRelics(player);
        this.dealNextCardsForPlayer(player);
      } else {
        player.activeBlacksmith = {
          stage: this.stage,
          title: 'Master Blacksmith Forge',
          craftMaterialCost: BLACKSMITH_CRAFT_MATERIAL_COST,
        };
        player.cardChoices = [];
        player.shoppingDetourActive = false;
      }
      return {};
    }

    if (card.kind === 'gamble_shrine') {
      player.picksRemaining = Math.max(0, player.picksRemaining - 1);
      if (player.isBot) {
        const wager = Math.min(player.gold, Math.max(20, Math.round(player.gold * 0.5)));
        if (player.gold >= 20) {
          player.gold -= wager;
          const rarity = rollRarity(this.stage, wager >= 65 ? 'epic' : 'rare');
          grantRelicToPlayer(player, generateRelicItem(this.stage, rarity));
        }
        recomputePlayerStats(player);
        this.dealNextCardsForPlayer(player);
      } else {
        player.activeGamble = {
          stage: this.stage,
          title: 'Fortune Gamble Altar',
          minWager: 10,
        };
        player.cardChoices = [];
        player.shoppingDetourActive = false;
      }
      return {};
    }

    if (card.kind === 'battle') {
      sceneKind = 'hunt';
      const m = card.monsterStats!;
      const monsterSnap: CombatantSnapshot = {
        id: `monster-${card.id}`,
        name: m.name,
        classId: 'monster',
        monsterArchetype: m.archetype,
        level: Math.max(1, this.stage + Math.floor(player.battleDifficultyTier / 2)),
        isBot: true,
        maxHp: m.maxHp,
        maxMana: MAX_MANA,
        atk: m.atk,
        def: m.def,
        spd: m.spd,
        crit: m.crit,
        lifesteal: 0,
        ultimateName: 'Wild Fury',
        skills: [],
        companion: null,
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

      if (success) {
        expGained = m.expReward;
        goldDelta = m.goldReward;
        player.gold += goldDelta;
        player.battleDifficultyTier += 1;
        summary = `Defeated ${m.name} for +${expGained} EXP and +${goldDelta} Gold! Next Battle scales to Tier ${player.battleDifficultyTier + 1}.`;
      } else {
        expGained = Math.round(m.expReward * 0.45);
        goldDelta = Math.round(m.goldReward * 0.25);
        player.gold += goldDelta;
        summary = `Driven back by ${m.name}. Gained +${expGained} EXP and +${goldDelta} Gold from battle experience.`;
      }
    } else if (card.kind === 'quest') {
      sceneKind = 'quest';
      const q = card.questInfo!;
      const goldRoll =
        q.goldMin + Math.floor(Math.random() * Math.max(1, q.goldMax - q.goldMin + 1));
      expGained = q.expReward;
      goldDelta = goldRoll;
      player.gold += goldDelta;
      summary = `Completed ${card.title}! Earned +${goldDelta} Gold and +${expGained} EXP to upgrade your Relics.`;
    } else if (card.kind === 'relic_vault') {
      sceneKind = 'forge';
      const relic = card.offeredRelic ?? generateRelicItem(this.stage);
      const placement = grantRelicToPlayer(player, relic);
      relicFound = relic;
      relicEquipped = placement.equipped;
      title = `Claimed ${relic.name}`;
      if (placement.autoScrappedGold > 0) {
        goldDelta += placement.autoScrappedGold;
        summary = `Bag was full—scrapped ${relic.name} automatically for +${placement.autoScrappedGold} Gold.`;
      } else if (placement.equipped) {
        summary = `Equipped ${relic.name} (${relic.rarity}, ${formatBonusLine(relic.bonus)}) in an open Relic slot!`;
      } else {
        summary = `Stored ${relic.name} (${relic.rarity}) in your Relic Bag. Equip, merge two of the same rarity, upgrade, or scrap anytime!`;
      }
    } else if (card.kind === 'treasure_hunter') {
      sceneKind = 'treasure';
      const q = card.questInfo!;
      const roll = Math.random();

      if (roll < 0.34) {
        const relic = generateRelicItem(this.stage, this.stage >= 3 ? 'epic' : 'rare');
        const placement = grantRelicToPlayer(player, relic);
        relicFound = relic;
        relicEquipped = placement.equipped;
        title = `Treasure: ${relic.name}`;
        if (placement.autoScrappedGold > 0) {
          goldDelta += placement.autoScrappedGold;
          summary = `Lucky Strike! Unearthed ${relic.name} (${relic.rarity}) and salvaged it for +${placement.autoScrappedGold} Gold.`;
        } else {
          summary = `Lucky Strike! Unearthed ${relic.name} (${relic.rarity}, ${formatBonusLine(relic.bonus)})${placement.equipped ? ' and equipped it!' : ' into your Relic Bag!'}`;
        }
      } else if (roll < 0.58) {
        const goldRoll =
          q.goldMin + Math.floor(Math.random() * Math.max(1, q.goldMax - q.goldMin + 1));
        goldDelta = goldRoll;
        player.gold += goldDelta;
        title = 'Treasure: Gold Jackpot';
        summary = `Lucky Strike! Cracked open a sunken strongbox for +${goldDelta} bonus Gold!`;
      } else if (roll < 0.8) {
        expGained = q.expReward;
        title = 'Treasure: Ancient EXP Tome';
        summary = `Lucky Strike! Deciphered an ancient battle manual for +${expGained} bonus EXP!`;
      } else {
        foundNothing = true;
        success = false;
        title = 'Treasure: Empty Trap';
        summary = 'Tough luck! The hidden coffer was an empty decoy — found Nothing this pick.';
      }
    } else if (card.kind === 'skill_book') {
      sceneKind = 'book';
      const options = generateLevelUpOptions(
        player.classId,
        player.skills,
        this.getRivalPrimaryPaths(player.id)
      );
      if (options.length > 0) {
        if (player.isBot) {
          const picked = pickBotSkillFromOptions(player, options);
          applySkillChoice(player, picked);
          summary = `Read Ancient Skill Tome and mastered ${SKILL_CATALOG[picked].name}!`;
        } else {
          player.pendingLevelUps.push({
            id: `book-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            forLevel: player.level,
            source: 'skill_book',
            options,
          });
          summary = 'Opened the Ancient Skill Tome! Choose 1 of 3 Skills immediately.';
        }
      } else {
        expGained = 35;
        goldDelta = 30;
        player.gold += goldDelta;
        summary = 'All skills mastered! Absorbed the Ancient Tome for +35 EXP and +30 Gold.';
      }
    } else if (card.kind === 'training') {
      sceneKind = 'training';
      const bonus = card.trainingBonus ?? { maxHp: 20, atk: 4, def: 2, spd: 0.05 };
      addBonus(player.bonusStats, bonus);
      expGained = card.trainingExp ?? 26;
      title = 'Grandmaster Training';
      summary = `Intense sparring complete! Permanently gained ${formatBonusLine(bonus)} and +${expGained} EXP.`;
    } else if (card.kind === 'recruit') {
      sceneKind = 'recruit';
      const compId = card.companionId ?? 'ember_fox';
      const def = COMPANION_CATALOG[compId];
      if (player.companion && player.companion.id === compId) {
        if (player.companion.rank < 3) {
          player.companion = { id: compId, rank: player.companion.rank + 1 };
          companionRecruited = player.companion;
          title = `${def.name} · Rank ${player.companion.rank}`;
          summary = `Bonded deeper with ${def.name}! Upgraded to Rank ${player.companion.rank}: ${def.descriptionByRank(player.companion.rank)}`;
        } else {
          expGained = 28;
          goldDelta = 35;
          player.gold += goldDelta;
          companionRecruited = player.companion;
          title = `${def.name} Max Mastery`;
          summary = `${def.name} is already Rank 3! Earned +${expGained} EXP and +${goldDelta} Gold instead.`;
        }
      } else {
        player.companion = { id: compId, rank: 1 };
        companionRecruited = player.companion;
        title = `Recruited ${def.name}`;
        summary = `${def.name} (${def.role}) joined your side! ${def.descriptionByRank(1)}`;
      }
    }

    // Apply EXP and level ups — trigger Skill Tree Draft Choices!
    const leveledUp = grantExpAndCheckLevelUp(player, expGained);

    player.picksRemaining = Math.max(0, player.picksRemaining - 1);
    recomputePlayerStats(player);

    // Deal next 3 cards if picks remain
    if (player.picksRemaining > 0) {
      const nextPickIndex = player.maxPicksPerStage - player.picksRemaining + 1;
      player.cardChoices = generateCardChoices({
        stage: this.stage,
        battleDifficultyTier: player.battleDifficultyTier,
        hasCompanion: Boolean(player.companion),
        existingCompanionId: player.companion?.id,
        pickIndex: nextPickIndex,
      });
    } else {
      player.cardChoices = [];
    }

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
      leveledUp,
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
    if (bot.eliminated || bot.picksRemaining <= 0 || bot.cardChoices.length === 0) return;

    // Prioritize Skill Book > Recruit (if none) > Training > Battle > Relic Vault > Quest > Treasure
    const priorityScore = (c: StageCard): number => {
      switch (c.kind) {
        case 'skill_book':
          return 95;
        case 'recruit':
          return !bot.companion ? 90 : bot.companion.id === c.companionId ? 82 : 45;
        case 'training':
          return 80;
        case 'battle':
          return 74 + Math.random() * 14;
        case 'relic_vault':
          return bot.equippedRelics.length < MAX_EQUIPPED_RELICS ? 84 : 66;
        case 'merchant_shop':
          return bot.gold >= 55 ? 78 : 35;
        case 'blacksmith_forge':
          return bot.equippedRelics.length + bot.relicBag.length >= 2 ? 72 : 30;
        case 'gamble_shrine':
          return bot.gold >= 50 ? 68 : 28;
        case 'quest':
          return 58 + Math.random() * 12;
        case 'treasure_hunter':
          return 54 + Math.random() * 18;
      }
    };

    const sorted = [...bot.cardChoices].sort((a, b) => priorityScore(b) - priorityScore(a));
    this.executeCardPick(bot, sorted[0]);
    this.optimizeBotRelics(bot);
  }

  private optimizeBotRelics(bot: PlayerState): void {
    // 1) Auto-merge any two same-rarity relics (prefer non-legendary pairs)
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

    // 2) Equip the top 3 strongest relics
    const combined = [...bot.equippedRelics, ...bot.relicBag].sort(
      (a, b) => b.powerScore - a.powerScore
    );
    bot.equippedRelics = combined.slice(0, MAX_EQUIPPED_RELICS);
    bot.relicBag = combined.slice(MAX_EQUIPPED_RELICS);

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
      // Auto-resolve any unpicked skill drafts if timer forced arena start
      if (p.pendingLevelUps.length > 0) {
        for (const draft of p.pendingLevelUps) {
          if (draft.options[0]) applySkillChoice(p, draft.options[0]);
        }
        p.pendingLevelUps = [];
      }

      if (p.isBot && !p.eliminated) {
        while (p.picksRemaining > 0 && p.cardChoices.length > 0) {
          this.executeBotPick(p);
        }
      }
      p.activeShop = null;
      p.activeGamble = null;
      p.activeBlacksmith = null;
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

function recomputePlayerStats(player: PlayerState): void {
  player.buildProfile = computeBuildProfile(player.skills);
  player.stats = computeHeroStats(
    player.classId,
    player.level,
    player.equippedRelics,
    player.bonusStats,
    player.skills,
    player.companion
  );
}

function grantRelicToPlayer(
  player: PlayerState,
  relic: RelicItem
): { equipped: boolean; autoScrappedGold: number } {
  if (player.equippedRelics.length < MAX_EQUIPPED_RELICS) {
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

function applySkillChoice(player: PlayerState, skillId: SkillId): void {
  const def = SKILL_CATALOG[skillId];
  if (!def) return;

  const existing = player.skills.find((s) => s.id === skillId);
  if (existing) {
    existing.rank = Math.min(def.maxRank, existing.rank + 1);
  } else {
    player.skills.push({ id: skillId, rank: 1 });
  }

  addBonus(player.bonusStats, def.statBonus);
  recomputePlayerStats(player);
}

function addBonus(target: GearBonus, delta: GearBonus): void {
  if (delta.maxHp) target.maxHp = (target.maxHp ?? 0) + delta.maxHp;
  if (delta.atk) target.atk = (target.atk ?? 0) + delta.atk;
  if (delta.def) target.def = (target.def ?? 0) + delta.def;
  if (delta.spd) target.spd = Math.round(((target.spd ?? 0) + delta.spd) * 100) / 100;
  if (delta.crit) target.crit = (target.crit ?? 0) + delta.crit;
  if (delta.lifesteal) target.lifesteal = (target.lifesteal ?? 0) + delta.lifesteal;
}

function pickBotSkillFromOptions(player: PlayerState, options: SkillId[]): SkillId {
  // Give each bot a deterministic preferred Build Path so every lobby spans diverse RPS builds!
  let hash = 0;
  for (let i = 0; i < player.id.length; i++) {
    hash = (hash * 31 + player.id.charCodeAt(i)) | 0;
  }
  const preferredPath = ALL_SKILL_TREES[Math.abs(hash) % ALL_SKILL_TREES.length];
  const currentPrimary = player.buildProfile?.primaryPath ?? preferredPath;

  const matchingPrimary = options.find((id) => SKILL_CATALOG[id]?.tree === currentPrimary);
  if (matchingPrimary && (player.skills.length < 2 || Math.random() < 0.72)) {
    return matchingPrimary;
  }
  return options[0];
}

function grantExpAndCheckLevelUp(player: PlayerState, expGained: number): boolean {
  if (expGained <= 0) return false;
  let leveledUp = false;
  player.exp += expGained;
  while (player.exp >= player.expToNext) {
    player.exp -= player.expToNext;
    player.level += 1;
    player.expToNext = expRequiredForLevel(player.level);
    leveledUp = true;

    const options = generateLevelUpOptions(player.classId, player.skills);
    if (options.length > 0) {
      if (player.isBot) {
        applySkillChoice(player, pickBotSkillFromOptions(player, options));
      } else {
        player.pendingLevelUps.push({
          id: `lvl-${player.level}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          forLevel: player.level,
          source: 'level_up',
          options,
        });
      }
    }
  }
  return leveledUp;
}

export function createPlayerState(
  id: string,
  name: string,
  classId: HeroClassId,
  isBot: boolean
): PlayerState {
  const equippedRelics = [createStarterRelic(classId)];
  const bonusStats: GearBonus = {};
  const stats = computeHeroStats(classId, 1, equippedRelics, bonusStats, [], null);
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
    picksRemaining: MAX_PICKS_PER_STAGE,
    maxPicksPerStage: MAX_PICKS_PER_STAGE,
    battleDifficultyTier: 0,
    readyForNext: false,
    wins: 0,
    losses: 0,
    winStreak: 0,
    lossStreak: 0,
    lastComebackBonus: null,
    activeShop: null,
    activeGamble: null,
    activeBlacksmith: null,
    skills: [],
    buildProfile: computeBuildProfile([]),
    bonusStats,
    pendingLevelUps: [],
    cardChoices: [],
    equippedRelics,
    relicBag: [],
    companion: null,
    stats,
    lastOutcome: null,
    stageHistory: [],
  };
}

function resetPlayerForNewMatch(player: PlayerState): void {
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
  player.picksRemaining = MAX_PICKS_PER_STAGE;
  player.maxPicksPerStage = MAX_PICKS_PER_STAGE;
  player.battleDifficultyTier = 0;
  player.readyForNext = false;
  player.wins = 0;
  player.losses = 0;
  player.winStreak = 0;
  player.lossStreak = 0;
  player.lastComebackBonus = null;
  player.activeShop = null;
  player.activeGamble = null;
  player.activeBlacksmith = null;
  player.skills = [];
  player.bonusStats = {};
  player.pendingLevelUps = [];
  player.cardChoices = [];
  player.equippedRelics = [createStarterRelic(player.classId)];
  player.relicBag = [];
  player.companion = null;
  recomputePlayerStats(player);
  player.lastOutcome = null;
  player.stageHistory = [];
}
