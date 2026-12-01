import { useEffect, useState } from 'react';
import {
  LogOut,
  Map,
  Monitor,
  Music,
  Shield,
  Smartphone,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LayoutModeProvider, useLayoutMode } from './client/layoutMode';
import { soundFx } from './client/sound';
import { useGameSocket } from './client/useGameSocket';
import { ArenaBattleView } from './components/ArenaBattleView';
import { HeroSheetCard, StandingsCard } from './components/HeroAndStandingsRail';
import { LevelUpDraftModal } from './components/LevelUpDraftModal';
import { StageMapPanel } from './components/StageMapPanel';
import { TitleAndLobby } from './components/TitleAndLobby';
import { VictoryScreen } from './components/VictoryScreen';

type MobileTab = 'stage' | 'hero' | 'standings';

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
    equipRelic,
    unequipRelic,
    upgradeRelic,
    mergeRelics,
    scrapRelic,
    craftRelicFromMaterials,
    closeBlacksmith,
    pickLevelUpSkill,
    buyShopItem,
    closeShop,
    rollGamble,
    cancelGamble,
    finishPrepEarly,
    readyForNextStage,
    playAgain,
  } = useGameSocket();

  const { layoutMode, isPhone, setLayoutMode } = useLayoutMode();
  const [muted, setMuted] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [mobileTab, setMobileTab] = useState<MobileTab>('stage');
  const [countdownSec, setCountdownSec] = useState<number | null>(null);
  const [pvePlaying, setPvePlaying] = useState(false);

  const initialRoomParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('room')?.toUpperCase() || ''
      : '';

  useEffect(() => {
    setMobileTab('stage');
  }, [room?.phase, room?.stage]);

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

  // Switch seamlessly between the 2 soundtrack themes: 1v1 Battle anthem vs Preparation theme
  useEffect(() => {
    const targetTrack = room?.phase === 'BATTLE' ? 'battle' : 'prep';
    soundFx.setMusicTrack(targetTrack);
  }, [room?.phase]);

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

  const me = room && playerId ? room.players.find((p) => p.id === playerId) : undefined;
  const inActiveMatch = room && (room.phase === 'PREP' || room.phase === 'BATTLE') && me;
  const activeDraft =
    inActiveMatch && room.phase === 'PREP' && !pvePlaying && me.pendingLevelUps.length > 0
      ? me.pendingLevelUps[0]
      : null;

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
        {/* Compact Single-Row Top Bar with PC / Portrait Phone Layout Switcher */}
        <header className="sticky top-0 z-30 bg-[#0D1117]/95 backdrop-blur border-b border-white/10">
          <div
            className={`mx-auto flex items-center justify-between gap-2 ${
              isPhone ? 'px-2.5 h-11' : 'max-w-[1440px] px-3 sm:px-4 h-12 sm:gap-4'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`font-display font-bold tracking-wide text-slate-50 whitespace-nowrap shrink-0 ${
                  isPhone ? 'text-sm' : 'text-sm sm:text-lg'
                }`}
              >
                {isPhone ? 'Crownfall' : 'Crownfall Arena'}
              </span>
              {room && room.phase !== 'LOBBY' && (
                <span
                  className={`${
                    isPhone ? 'inline' : 'md:hidden'
                  } text-[11px] font-mono tabular-nums text-amber-300 truncate`}
                >
                  · S{room.stage}
                  {countdownSec !== null ? ` · ${countdownSec}s` : ''}
                </span>
              )}
            </div>

            {!isPhone && (
              <div className="hidden md:flex items-center gap-4 text-xs text-slate-300 whitespace-nowrap">
                {room ? (
                  <>
                    <span className="font-mono text-amber-300 font-semibold">Room {room.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {room.phase === 'LOBBY'
                        ? 'Lobby'
                        : room.phase === 'PREP'
                          ? `Stage ${room.stage} · ${room.stageTheme.name}`
                          : room.phase === 'BATTLE'
                            ? `Stage ${room.stage} · 1v1 Arena`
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
                    {connected ? 'Multiplayer Server Ready' : 'Connecting to Server...'}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5 shrink-0">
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
                  className={`inline-flex items-center gap-1 px-2 py-1.5 min-h-[32px] rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    layoutMode === 'pc'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5 shrink-0" />
                  <span>PC</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('phone')}
                  aria-pressed={layoutMode === 'phone'}
                  title="Portrait Phone Layout"
                  className={`inline-flex items-center gap-1 px-2 py-1.5 min-h-[32px] rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    layoutMode === 'phone'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span>Phone</span>
                </button>
              </div>

              <button
                type="button"
                onClick={toggleMusic}
                aria-label={musicEnabled ? 'Turn music off' : 'Turn music on'}
                aria-pressed={musicEnabled && !muted}
                title={
                  musicEnabled && !muted
                    ? room?.phase === 'BATTLE'
                      ? 'Music: 1v1 Battle Theme (Click to mute music)'
                      : 'Music: Preparation Theme (Click to mute music)'
                    : 'Music Off (Click to enable)'
                }
                className={`inline-flex items-center gap-1 px-2 py-2 min-h-[36px] rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  musicEnabled && !muted
                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-300 hover:bg-amber-500/25'
                    : 'bg-[#161C26] border-white/10 text-slate-500 hover:text-slate-300'
                }`}
              >
                <Music className="w-3.5 h-3.5 shrink-0" />
                {!isPhone && (
                  <span className="hidden sm:inline">
                    {musicEnabled && !muted
                      ? room?.phase === 'BATTLE'
                        ? 'Battle Music'
                        : 'Prep Music'
                      : 'Music Off'}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute all audio' : 'Mute all audio'}
                title={muted ? 'Unmute all audio' : 'Mute all audio'}
                className="p-2 min-h-[36px] min-w-[36px] rounded-lg bg-[#161C26] hover:bg-[#1F2735] border border-white/10 text-slate-300 transition-colors cursor-pointer flex items-center justify-center shrink-0"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {room && (
                <button
                  type="button"
                  onClick={leaveRoom}
                  aria-label="Leave room"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[36px] rounded-lg bg-[#161C26] hover:bg-[#1F2735] border border-white/10 text-xs font-medium text-slate-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
          <div className="bg-rose-950/90 border-b border-rose-500/40 px-3 py-2">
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
                    ? 'px-2.5 pt-2 pb-20'
                    : 'max-w-[1440px] px-2.5 sm:px-4 pt-2 sm:pt-3 pb-20 lg:pb-4'
                }`}
              >
                <div
                  className={`grid items-start ${
                    isPhone ? 'grid-cols-1 gap-3' : 'grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4'
                  }`}
                >
                  <div
                    className={
                      isPhone
                        ? mobileTab !== 'stage'
                          ? 'hidden'
                          : 'block'
                        : `lg:col-span-8 ${mobileTab !== 'stage' ? 'hidden lg:block' : 'block'}`
                    }
                  >
                    {room.phase === 'PREP' ? (
                      me.eliminated ? (
                        <div className="bg-[#151A24] border border-white/10 rounded-xl p-6 text-center space-y-3">
                          <h2 className="font-display text-xl font-bold text-slate-100">
                            Spectating Stage {room.stage}
                          </h2>
                          <p className="text-sm text-slate-400">
                            You were eliminated in Stage {me.eliminatedStage}. Surviving fighters are preparing for the next 1v1 clash.
                          </p>
                        </div>
                      ) : (
                        <StageMapPanel
                          room={room}
                          me={me}
                          latestOutcome={latestOutcome}
                          onPickCard={pickCard}
                          onResignToShopping={resignToShopping}
                          onBuyShopItem={buyShopItem}
                          onCloseShop={closeShop}
                          onRollGamble={rollGamble}
                          onCancelGamble={cancelGamble}
                          onUpgradeRelic={upgradeRelic}
                          onMergeRelics={mergeRelics}
                          onScrapRelic={scrapRelic}
                          onCraftRelic={craftRelicFromMaterials}
                          onCloseBlacksmith={closeBlacksmith}
                          onFinishPrep={finishPrepEarly}
                          onDismissOutcome={clearLatestOutcome}
                          onPvePlayingChange={setPvePlaying}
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

                  <aside className={isPhone ? 'space-y-3' : 'lg:col-span-4 space-y-3'}>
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

              {/* Phone Thumb-Zone Fixed Bottom Tab Bar */}
              <nav
                aria-label="Mobile match navigation"
                className={`${
                  isPhone ? 'block' : 'lg:hidden'
                } fixed bottom-0 left-0 right-0 z-40`}
              >
                <div
                  className={`mx-auto h-14 bg-[#0D1117]/95 backdrop-blur-md border-t border-white/10 ${
                    isPhone ? 'max-w-[430px] border-x border-white/10' : 'w-full'
                  }`}
                >
                  <div className="grid grid-cols-3 h-full max-w-lg mx-auto">
                    <button
                      type="button"
                      onClick={() => setMobileTab('stage')}
                      className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        mobileTab === 'stage' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Map className="w-5 h-5" />
                      <span>{room.phase === 'PREP' ? 'Play' : '1v1 Arena'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileTab('hero')}
                      className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        mobileTab === 'hero' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Shield className="w-5 h-5" />
                      <span>Hero · Lv.{me.level}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileTab('standings')}
                      className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        mobileTab === 'standings'
                          ? 'text-amber-400'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Trophy className="w-5 h-5" />
                      <span>Standings</span>
                    </button>
                  </div>
                </div>
              </nav>
            </>
          ) : null}
        </main>

        {/* Level-Up Build Progression Choice Modal */}
        {activeDraft && me && room && (
          <LevelUpDraftModal
            draft={activeDraft}
            pendingCount={me.pendingLevelUps.length}
            heroClassId={me.classId}
            existingSkills={me.skills}
            rivals={room.players.filter((p) => p.id !== me.id && !p.eliminated)}
            onPickSkill={pickLevelUpSkill}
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
