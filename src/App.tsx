import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  LayoutGrid,
  LogOut,
  Map,
  Monitor,
  Music,
  Shield,
  Smartphone,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useHeroArtStyle } from './client/heroArtStyle';
import { LayoutModeProvider, useLayoutMode } from './client/layoutMode';
import { soundFx } from './client/sound';
import { useGameSocket } from './client/useGameSocket';
import { ArenaBattleView } from './components/ArenaBattleView';
import { HeroSheetCard, StandingsCard } from './components/HeroAndStandingsRail';
import {
  RoundTransitionData,
  RoundTransitionOverlay,
  ScreenTransitionKind,
} from './components/RoundTransitionOverlay';
import { StageMapPanel } from './components/StageMapPanel';
import { TitleAndLobby } from './components/TitleAndLobby';
import { VictoryScreen } from './components/VictoryScreen';

type MobileTab = 'stage' | 'deck' | 'hero' | 'standings';

const SHOW_SCENE_STORAGE_KEY = 'crownfall_show_game_scene_v1';

function CrownfallShell() {
  const {
    connected,
    playerId,
    room,
    openRooms,
    latestOutcome,
    errorMessage,
    clearError,
    clearLatestOutcome,
    createRoom,
    quickmatch,
    joinRoom,
    leaveRoom,
    refreshRooms,
    selectClass,
    addBot,
    removeBot,
    setMaxPlayers,
    startMatch,
    pickCard,
    resignToShopping,
    swapTurnSlots,
    removeTurnSlot,
    assignTurnSlot,
    autofillWaitSlots,
    setPrepStance,
    setUltimateChoice,
    assignPassiveSlot,
    removePassiveSlot,
    assignCompanionSlot,
    removeCompanionSlot,
    equipRelic,
    unequipRelic,
    upgradeRelic,
    mergeRelics,
    scrapRelic,
    craftRelicFromMaterials,
    closeBlacksmith,
    backToShopTrip,
    buyShopItem,
    rerollShop,
    bankSkipShop,
    transmuteShopSkills,
    closeShop,
    scrapStationRelic,
    scrapStationMaterials,
    scrapStationSkill,
    scrapStationPawnHp,
    closeScrapStation,
    rollGamble,
    rollRelicRoulette,
    rollDicePit,
    cancelGamble,
    proceedToFight,
    finishPrepEarly,
    readyForNextStage,
    playAgain,
  } = useGameSocket();

  const { layoutMode, isPhone, setLayoutMode } = useLayoutMode();
  const {
    skinIndex,
    skinCount,
    ownedSkinCount,
    skinLabel,
    skinShortLabel,
    skinAccentClass,
    toggleHeroArtStyle,
  } = useHeroArtStyle();
  const [muted, setMuted] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [mobileTab, setMobileTab] = useState<MobileTab>('stage');
  const [showGameScene, setShowGameScene] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem(SHOW_SCENE_STORAGE_KEY) !== 'false';
  });
  const [countdownSec, setCountdownSec] = useState<number | null>(null);
  const [pvePlaying, setPvePlaying] = useState(false);
  const [roundTransition, setRoundTransition] = useState<RoundTransitionData | null>(null);
  const lastTransitionKeyRef = useRef<string | null>(null);
  const transitionSeqRef = useRef(0);

  const dismissRoundTransition = useCallback(() => {
    setRoundTransition(null);
  }, []);

  const triggerScreenTransition = useCallback(
    (opts: {
      kind: ScreenTransitionKind;
      kicker?: string;
      title?: string;
      subtitle?: string;
      stage?: number;
    }) => {
      transitionSeqRef.current += 1;
      setRoundTransition({
        id: transitionSeqRef.current,
        stage: opts.stage ?? room?.stage ?? 1,
        kind: opts.kind,
        kicker: opts.kicker,
        title: opts.title,
        subtitle: opts.subtitle,
      });
    },
    [room?.stage]
  );

  const initialRoomParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('room')?.toUpperCase() || ''
      : '';

  useEffect(() => {
    setMobileTab('stage');
  }, [room?.phase, room?.stage]);

  const me = room && playerId ? room.players.find((p) => p.id === playerId) : undefined;
  const isPostDuelSlotReward = Boolean(
    room && room.phase === 'PREP' && room.stage > 1 && me && !me.eliminated && me.roundStep === 'slot_unlock'
  );

  // Cinematic between-round, 1v1 reward, & 1v1 arena transition overlay
  useEffect(() => {
    if (!room || (room.phase !== 'PREP' && room.phase !== 'BATTLE')) {
      lastTransitionKeyRef.current = null;
      setRoundTransition(null);
      return;
    }
    const phaseBucket =
      room.phase === 'BATTLE'
        ? 'BATTLE'
        : isPostDuelSlotReward
          ? 'SLOT_REWARD'
          : 'ROUND_START';
    const key = `${room.code}:${room.stage}:${phaseBucket}`;
    if (lastTransitionKeyRef.current === key) return;
    lastTransitionKeyRef.current = key;

    if (room.phase === 'BATTLE') {
      const myDuel = room.currentDuels.find(
        (d) => d.leftPlayerId === playerId || (!d.isGhostMatch && d.rightPlayerId === playerId)
      );
      const opponentName = myDuel
        ? myDuel.leftPlayerId === playerId
          ? myDuel.rightName
          : myDuel.leftName
        : undefined;
      triggerScreenTransition({
        stage: room.stage,
        kind: 'duel',
        kicker: `Round ${room.stage} · 1v1 Arena`,
        title: '1V1 DUEL',
        subtitle: opponentName ? `vs ${opponentName}` : 'Enter the Arena',
      });
    } else if (isPostDuelSlotReward) {
      triggerScreenTransition({
        stage: Math.max(1, room.stage - 1),
        kind: 'spoils',
        kicker: `Round ${Math.max(1, room.stage - 1)} · 1v1 Fight Reward`,
        title: 'UNLOCK A SLOT',
        subtitle: 'Expand Your Preparation Board',
      });
    } else {
      triggerScreenTransition({
        stage: room.stage,
        kind: 'round',
      });
    }
  }, [room?.code, room?.stage, room?.phase, isPostDuelSlotReward, playerId, triggerScreenTransition]);

  useEffect(() => {
    if (pvePlaying && mobileTab === 'deck') {
      setMobileTab('stage');
    }
  }, [pvePlaying, mobileTab]);

  useEffect(() => {
    const deadline =
      room?.phase === 'PREP'
        ? room.prepDeadlineMs
        : room?.phase === 'BATTLE'
          ? room.summaryDeadlineMs
          : null;

    if (!deadline) {
      setCountdownSec(null);
      return;
    }

    const update = () => {
      const rem = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setCountdownSec(rem);
    };
    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [room?.phase, room?.prepDeadlineMs, room?.summaryDeadlineMs]);

  // Switch seamlessly between Preparation tracks and Battle track
  useEffect(() => {
    const isBattle = room?.phase === 'BATTLE' || pvePlaying;
    const rotatePrep = room?.phase === 'PREP' && !pvePlaying;
    soundFx.setMusicTrack(isBattle ? 'battle' : 'prep', rotatePrep);
  }, [room?.phase, pvePlaying]);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    soundFx.setMuted(next);
  }

  function toggleMusic() {
    const next = !musicEnabled;
    setMusicEnabled(next);
    soundFx.setMusicEnabled(next);
  }

  function toggleGameScene() {
    soundFx.cardHover();
    setShowGameScene((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SHOW_SCENE_STORAGE_KEY, String(next));
      }
      return next;
    });
  }

  const inActiveMatch = room && (room.phase === 'PREP' || room.phase === 'BATTLE') && me;
  const canOpenDeck = Boolean(inActiveMatch && room?.phase === 'PREP' && !me?.eliminated && !pvePlaying);

  return (
    <div
      className={`min-h-screen text-slate-100 ${
        isPhone ? 'bg-[#070A0F] flex justify-center' : 'bg-[#0D1117]'
      }`}
    >
      <div
        className={`min-h-screen w-full flex flex-col bg-[#0D1117] ${
          isPhone ? 'max-w-[430px] border-x border-white/10 shadow-2xl shadow-black/70' : ''
        }`}
      >
        {/* Compact Single-Row Top Bar */}
        <header className="sticky top-0 z-30 bg-[#0D1117]/95 backdrop-blur border-b border-white/10">
          <div
            className={`mx-auto flex items-center justify-between gap-1.5 ${
              isPhone ? 'px-2 h-10' : 'max-w-[1440px] px-3 sm:px-4 h-11 sm:gap-3'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`font-display font-bold tracking-wide text-slate-50 whitespace-nowrap shrink-0 ${
                  isPhone ? 'text-xs' : 'text-sm sm:text-base'
                }`}
              >
                {isPhone ? 'Crownfall' : 'Crownfall Arena'}
              </span>
              {room && room.phase !== 'LOBBY' && (
                <span
                  className={`${
                    isPhone ? 'inline' : 'md:hidden'
                  } text-[10px] font-mono tabular-nums text-amber-300 truncate`}
                >
                  · {isPostDuelSlotReward ? `R${Math.max(1, room.stage - 1)} Reward` : `R${room.stage}`}
                  {countdownSec !== null ? ` · ${countdownSec}s` : ''}
                </span>
              )}
            </div>

            {!isPhone && (
              <div className="hidden md:flex items-center gap-3 text-xs text-slate-300 whitespace-nowrap">
                {room ? (
                  <>
                    <span className="font-mono text-amber-300 font-semibold">Room {room.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {room.phase === 'LOBBY'
                        ? 'Lobby'
                        : isPostDuelSlotReward
                          ? `Round ${Math.max(1, room.stage - 1)} · 1v1 Reward`
                          : room.phase === 'PREP'
                            ? `Round ${room.stage}`
                            : room.phase === 'BATTLE'
                              ? `Round ${room.stage} · 1v1`
                              : 'Final Results'}
                    </span>
                    {countdownSec !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-amber-300">
                          {countdownSec}s
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <span className="text-slate-400">
                    {connected ? 'Server Ready' : 'Connecting...'}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center gap-1 shrink-0">
              {/* On-Demand Deck Button on PC */}
              {!isPhone && canOpenDeck && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.cardHover();
                    setMobileTab((t) => {
                      const next = t === 'deck' ? 'stage' : 'deck';
                      if (next === 'deck') {
                        triggerScreenTransition({
                          kind: 'prep',
                          kicker: 'War Table',
                          title: 'DECK & PREP',
                          subtitle: 'Arrange Skills, Relics & Allies',
                        });
                      }
                      return next;
                    });
                  }}
                  title="Open or close Deck & Preparation board"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    mobileTab === 'deck'
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-[#161C26] hover:bg-[#1F2735] border-amber-400/40 text-amber-200'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                  <span>{mobileTab === 'deck' ? 'Play' : 'Deck'}</span>
                </button>
              )}

              {/* Switchable Game Scene Mockup Toggle (On / Off) */}
              {inActiveMatch && room.phase === 'PREP' && !me.eliminated && (
                <button
                  type="button"
                  onClick={toggleGameScene}
                  aria-pressed={showGameScene}
                  title={
                    showGameScene
                      ? 'Scene On — click to hide game scene for compact 1-screen view'
                      : 'Scene Off — click to show game scene above cards'
                  }
                  className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 min-h-[30px] rounded-lg border text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    showGameScene
                      ? 'bg-[#161C26] hover:bg-[#1F2735] border-emerald-400/40 text-emerald-300'
                      : 'bg-[#161C26] hover:bg-[#1F2735] border-white/15 text-slate-400'
                  }`}
                >
                  {showGameScene ? (
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{isPhone ? (showGameScene ? 'Scene' : 'No Scene') : `Scene: ${showGameScene ? 'On' : 'Off'}`}</span>
                </button>
              )}

              {/* Owned Hero Skin Switcher (cycles unlocked skins; unlock more in Skin Store) */}
              <button
                type="button"
                onClick={() => {
                  toggleHeroArtStyle();
                  soundFx.cardHover();
                }}
                title={
                  ownedSkinCount > 1
                    ? `Skin S${skinIndex}: ${skinLabel} (${ownedSkinCount}/${skinCount} owned) — click to switch`
                    : `Skin S${skinIndex}: ${skinLabel} (Base Skin) — unlock more skins with Fragments in Skin Store`
                }
                className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 min-h-[30px] rounded-lg border text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${skinAccentClass}`}
              >
                <Sparkles className="w-3 h-3 shrink-0 text-amber-400" />
                <span>
                  {isPhone
                    ? `S${skinIndex}`
                    : `S${skinIndex} · ${skinShortLabel} (${ownedSkinCount}/${skinCount})`}
                </span>
              </button>

              {/* Computer / Portrait Phone Layout Switcher */}
              <div
                role="group"
                aria-label="Screen layout mode"
                className="flex items-center p-0.5 rounded-lg bg-[#161C26] border border-white/10 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setLayoutMode('pc')}
                  aria-pressed={layoutMode === 'pc'}
                  title="Computer Layout"
                  className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 min-h-[28px] rounded-md text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    layoutMode === 'pc'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Monitor className="w-3 h-3 shrink-0" />
                  {!isPhone && <span>PC</span>}
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('phone')}
                  aria-pressed={layoutMode === 'phone'}
                  title="Portrait Phone Layout"
                  className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 min-h-[28px] rounded-md text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    layoutMode === 'phone'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Smartphone className="w-3 h-3 shrink-0" />
                  {!isPhone && <span>Phone</span>}
                </button>
              </div>

              <button
                type="button"
                onClick={toggleMusic}
                aria-label={musicEnabled ? 'Turn music off' : 'Turn music on'}
                aria-pressed={musicEnabled && !muted}
                title={
                  musicEnabled && !muted
                    ? `Now Playing: ${soundFx.getCurrentTrackTitle()} (Click to mute music)`
                    : 'Music Off (Click to enable)'
                }
                className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1.5 min-h-[30px] rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  musicEnabled && !muted
                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-300 hover:bg-amber-500/25'
                    : 'bg-[#161C26] border-white/10 text-slate-500 hover:text-slate-300'
                }`}
              >
                <Music className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute all audio' : 'Mute all audio'}
                title={muted ? 'Unmute all audio' : 'Mute all audio'}
                className="p-1.5 min-h-[30px] min-w-[30px] rounded-lg bg-[#161C26] hover:bg-[#1F2735] border border-white/10 text-slate-300 transition-colors cursor-pointer flex items-center justify-center shrink-0"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>

              {room && (
                <button
                  type="button"
                  onClick={leaveRoom}
                  aria-label="Leave room"
                  className="inline-flex items-center gap-1 px-2 py-1.5 min-h-[30px] rounded-lg bg-[#161C26] hover:bg-[#1F2735] border border-white/10 text-xs font-medium text-slate-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {!isPhone && <span className="hidden sm:inline">Leave</span>}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Error Notification Banner */}
        {errorMessage && (
          <div className="bg-rose-950/90 border-b border-rose-500/40 px-3 py-1.5">
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs text-rose-100">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={clearError}
                aria-label="Dismiss error"
                className="p-1 text-rose-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main Content Router */}
        <main className="flex-1">
          {!room || room.phase === 'LOBBY' ? (
            <TitleAndLobby
              connected={connected}
              room={room}
              playerId={playerId}
              openRooms={openRooms}
              initialJoinCode={initialRoomParam}
              onCreateRoom={createRoom}
              onQuickmatch={quickmatch}
              onJoinRoom={joinRoom}
              onRefreshRooms={refreshRooms}
              onSelectClass={selectClass}
              onAddBot={addBot}
              onRemoveBot={removeBot}
              onSetMaxPlayers={setMaxPlayers}
              onStartMatch={startMatch}
              onLeaveRoom={leaveRoom}
            />
          ) : room.phase === 'GAME_OVER' && playerId ? (
            <VictoryScreen
              room={room}
              playerId={playerId}
              onPlayAgain={playAgain}
              onLeaveRoom={leaveRoom}
            />
          ) : inActiveMatch ? (
            <>
              <div
                className={`mx-auto ${
                  isPhone
                    ? 'px-2 pt-1.5 pb-16'
                    : 'max-w-[1440px] px-2.5 sm:px-4 pt-2 pb-16 lg:pb-3'
                }`}
              >
                <div
                  className={`grid items-start ${
                    isPhone ? 'grid-cols-1 gap-2' : 'grid-cols-1 lg:grid-cols-12 gap-3'
                  }`}
                >
                  <div
                    className={
                      isPhone
                        ? mobileTab !== 'stage' && mobileTab !== 'deck'
                          ? 'hidden'
                          : 'block'
                        : `lg:col-span-8 ${
                            mobileTab !== 'stage' && mobileTab !== 'deck' ? 'hidden lg:block' : 'block'
                          }`
                    }
                  >
                    {room.phase === 'PREP' ? (
                      me.eliminated ? (
                        <div className="bg-[#151A24] border border-white/10 rounded-xl p-6 text-center space-y-3">
                          <h2 className="font-display text-xl font-bold text-slate-100">
                            Spectating Round {room.stage}
                          </h2>
                          <p className="text-sm text-slate-400">
                            Eliminated in Round {me.eliminatedStage}.
                          </p>
                        </div>
                      ) : (
                        <StageMapPanel
                          room={room}
                          me={me}
                          latestOutcome={latestOutcome}
                          showGameScene={showGameScene}
                          deckOpen={mobileTab === 'deck'}
                          onCloseDeck={() => setMobileTab('stage')}
                          onPickCard={pickCard}
                          onResignToShopping={resignToShopping}
                          onSwapTurnSlots={swapTurnSlots}
                          onRemoveTurnSlot={removeTurnSlot}
                          onAssignTurnSlot={assignTurnSlot}
                          onAutofillWaitSlots={autofillWaitSlots}
                          onSetPrepStance={setPrepStance}
                          onSetUltimateChoice={setUltimateChoice}
                          onAssignPassiveSlot={assignPassiveSlot}
                          onRemovePassiveSlot={removePassiveSlot}
                          onEquipRelic={equipRelic}
                          onUnequipRelic={unequipRelic}
                          onAssignCompanionSlot={assignCompanionSlot}
                          onRemoveCompanionSlot={removeCompanionSlot}
                          onBackToShopTrip={backToShopTrip}
                          onBuyShopItem={buyShopItem}
                          onRerollShop={rerollShop}
                          onBankSkipShop={bankSkipShop}
                          onTransmuteShopSkills={transmuteShopSkills}
                          onCloseShop={closeShop}
                          onScrapStationRelic={scrapStationRelic}
                          onScrapStationMaterials={scrapStationMaterials}
                          onScrapStationSkill={scrapStationSkill}
                          onScrapStationPawnHp={scrapStationPawnHp}
                          onCloseScrapStation={closeScrapStation}
                          onRollGamble={rollGamble}
                          onRollRelicRoulette={rollRelicRoulette}
                          onRollDicePit={rollDicePit}
                          onCancelGamble={cancelGamble}
                          onUpgradeRelic={upgradeRelic}
                          onMergeRelics={mergeRelics}
                          onScrapRelic={scrapRelic}
                          onCraftRelic={craftRelicFromMaterials}
                          onCloseBlacksmith={closeBlacksmith}
                          onProceedToFight={proceedToFight}
                          onFinishPrep={finishPrepEarly}
                          onDismissOutcome={clearLatestOutcome}
                          onPvePlayingChange={setPvePlaying}
                          onTriggerScreenTransition={triggerScreenTransition}
                        />
                      )
                    ) : (
                      <ArenaBattleView
                        room={room}
                        me={me}
                        onReadyNextStage={readyForNextStage}
                      />
                    )}
                  </div>

                  <aside className={isPhone ? 'space-y-2.5' : 'lg:col-span-4 space-y-3'}>
                    <div
                      className={
                        isPhone
                          ? mobileTab === 'hero'
                            ? 'block'
                            : 'hidden'
                          : mobileTab === 'hero'
                            ? 'block'
                            : 'hidden lg:block'
                      }
                    >
                      <HeroSheetCard
                        me={me}
                        canEquipRelics={room.phase === 'PREP' && !me.eliminated && !pvePlaying}
                        onEquipRelic={equipRelic}
                        onUnequipRelic={unequipRelic}
                      />
                    </div>
                    <div
                      className={
                        isPhone
                          ? mobileTab === 'standings'
                            ? 'block'
                            : 'hidden'
                          : mobileTab === 'standings'
                            ? 'block'
                            : 'hidden lg:block'
                      }
                    >
                      <StandingsCard room={room} playerId={me.id} />
                    </div>
                  </aside>
                </div>
              </div>

              {/* Phone Thumb-Zone Fixed Bottom Tab Bar (Play · Deck · Hero · Standings) */}
              <nav
                aria-label="Mobile match navigation"
                className={`${
                  isPhone ? 'block' : 'lg:hidden'
                } fixed bottom-0 left-0 right-0 z-40`}
              >
                <div
                  className={`mx-auto h-13 bg-[#0D1117]/95 backdrop-blur-md border-t border-white/10 ${
                    isPhone ? 'max-w-[430px] border-x border-white/10' : 'w-full'
                  }`}
                >
                  <div className="grid grid-cols-4 h-full max-w-lg mx-auto">
                    <button
                      type="button"
                      onClick={() => setMobileTab('stage')}
                      className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        mobileTab === 'stage' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Map className="w-4 h-4" />
                      <span>{room.phase === 'PREP' ? 'Play' : '1v1'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!canOpenDeck}
                      onClick={() => {
                        soundFx.cardHover();
                        setMobileTab((t) => {
                          const next = t === 'deck' ? 'stage' : 'deck';
                          if (next === 'deck') {
                            triggerScreenTransition({
                              kind: 'prep',
                              kicker: 'War Table',
                              title: 'DECK & PREP',
                              subtitle: 'Arrange Skills, Relics & Allies',
                            });
                          }
                          return next;
                        });
                      }}
                      className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-35 disabled:cursor-not-allowed ${
                        mobileTab === 'deck' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <LayoutGrid className="w-4 h-4" />
                      <span>Deck</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileTab('hero')}
                      className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        mobileTab === 'hero' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Shield className="w-4 h-4" />
                      <span>Pwr {me.stats.powerRating}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileTab('standings')}
                      className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        mobileTab === 'standings'
                          ? 'text-amber-400'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Trophy className="w-4 h-4" />
                      <span>Rank</span>
                    </button>
                  </div>
                </div>
              </nav>
            </>
          ) : null}
        </main>
        {roundTransition && (
          <RoundTransitionOverlay
            transition={roundTransition}
            onComplete={dismissRoundTransition}
          />
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <LayoutModeProvider>
      <CrownfallShell />
    </LayoutModeProvider>
  );
}
