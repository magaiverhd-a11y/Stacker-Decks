import { useEffect, useState } from 'react';
import { ArrowRight, Coins, Crown, Skull, Sparkles, TrendingUp, Trophy } from 'lucide-react';
import { useLayoutMode } from '../client/layoutMode';
import { evaluatePathMatchup } from '../shared/gameData';
import { DuelPairingSummary, PlayerState, RoomState } from '../shared/gameTypes';
import { BuildPathInline, MatchupTag } from './AffinityIcons';
import { CombatStageCanvas } from './CombatStageCanvas';

interface ArenaBattleViewProps {
  room: RoomState;
  me: PlayerState;
  onReadyNextStage: () => void;
}

export function ArenaBattleView({ room, me, onReadyNextStage }: ArenaBattleViewProps) {
  const { isPhone } = useLayoutMode();
  const myDuel =
    room.currentDuels.find(
      (d) => d.leftPlayerId === me.id || (!d.isGhostMatch && d.rightPlayerId === me.id)
    ) ?? room.currentDuels[0];

  const [activeDuelId, setActiveDuelId] = useState<string>(myDuel?.id ?? '');
  const [replayDone, setReplayDone] = useState(false);
  const [spectatingOther, setSpectatingOther] = useState(false);
  const [autoAdvanceSec, setAutoAdvanceSec] = useState<number | null>(null);

  useEffect(() => {
    setActiveDuelId(myDuel?.id ?? '');
    setReplayDone(false);
    setSpectatingOther(false);
    setAutoAdvanceSec(null);
  }, [room.stage, myDuel?.id]);

  // Automatic progression back to the next Stage Map after a crisp 2-second victory beat
  useEffect(() => {
    if (!replayDone || spectatingOther || me.readyForNext) {
      setAutoAdvanceSec(null);
      return;
    }

    setAutoAdvanceSec(2);
    const t1 = setTimeout(() => setAutoAdvanceSec(1), 1000);
    const goId = setTimeout(() => {
      onReadyNextStage();
    }, 2000);

    return () => {
      clearTimeout(t1);
      clearTimeout(goId);
    };
  }, [replayDone, spectatingOther, me.readyForNext, onReadyNextStage]);

  const activeDuel: DuelPairingSummary | undefined =
    room.currentDuels.find((d) => d.id === activeDuelId) ?? myDuel;

  const survivorsRemaining = room.players.filter((p) => !p.eliminated).length;
  const matchConcluding = survivorsRemaining <= 1 || Boolean(room.championId);

  if (!activeDuel) {
    return (
      <div className="bg-[#151A24] border border-white/10 rounded-xl p-6 text-center space-y-4">
        <p className="text-sm text-slate-300">No active duels in this stage.</p>
        <button
          type="button"
          onClick={onReadyNextStage}
          className="px-5 py-2.5 min-h-[44px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
        >
          Continue
        </button>
      </div>
    );
  }

  const iAmInActiveDuel =
    activeDuel.leftPlayerId === me.id ||
    (!activeDuel.isGhostMatch && activeDuel.rightPlayerId === me.id);
  const iWon = iAmInActiveDuel && activeDuel.winnerPlayerId === me.id;

  const leftSnap = activeDuel.replay.left;
  const rightSnap = activeDuel.replay.right;
  const viewerOnRight = !activeDuel.isGhostMatch && activeDuel.rightPlayerId === me.id;
  const perspectiveMatchup = viewerOnRight
    ? evaluatePathMatchup(rightSnap.buildProfile, leftSnap.buildProfile)
    : evaluatePathMatchup(leftSnap.buildProfile, rightSnap.buildProfile);

  return (
    <div className="space-y-3">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-amber-400">
            Stage {room.stage} · 1v1 Arena Duels
          </p>
          <h2 className="text-base sm:text-xl font-bold text-slate-50 leading-tight truncate">
            {activeDuel.leftName} vs {activeDuel.rightName}
          </h2>
        </div>

        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
          {room.currentDuels.length} {room.currentDuels.length === 1 ? 'Duel' : 'Duels'}
        </span>
      </div>

      {/* Tactical Build Path Matchup Strip (RPS Counter & Weakness Coverage) */}
      <div className="px-3 py-2 rounded-xl bg-[#131822] border border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <BuildPathInline profile={leftSnap.buildProfile} compact={isPhone} />
          <span className="text-[10px] font-mono text-slate-500 uppercase">vs</span>
          <BuildPathInline profile={rightSnap.buildProfile} compact={isPhone} />
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <MatchupTag matchup={perspectiveMatchup} />
          {!isPhone && (
            <span className="text-[11px] text-slate-400 truncate max-w-[300px]">
              {perspectiveMatchup.detail}
            </span>
          )}
        </div>
      </div>

      {/* TOP ZONE: Live Animated 1v1 Combat Arena */}
      <CombatStageCanvas
        replay={activeDuel.replay}
        viewerPlayerId={me.id}
        onFinished={() => setReplayDone(true)}
      />

      {/* BOTTOM ZONE: Outcome, Primary Continue Action & Matchup Choices Below */}
      {replayDone && iAmInActiveDuel && (
        <div
          className={`relative overflow-hidden px-3.5 py-3 rounded-xl border flex gap-3 ${
            isPhone ? 'flex-col' : 'flex-col sm:flex-row sm:items-center justify-between sm:px-4 sm:py-3.5'
          } ${
            iWon
              ? 'bg-gradient-to-r from-[#1a160c] via-[#1b1810] to-[#11191a] border-amber-400/55 shadow-lg shadow-amber-500/10'
              : 'bg-gradient-to-r from-rose-950/45 via-[#181116] to-[#12161f] border-rose-500/40'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {iWon ? (
                <Crown className="w-5 h-5 text-amber-400 shrink-0" />
              ) : (
                <Skull className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span
                className={`font-display text-sm sm:text-base font-bold tracking-wide ${
                  iWon ? 'text-amber-200' : 'text-rose-300'
                }`}
              >
                {iWon
                  ? '1v1 Arena Victory'
                  : me.eliminated
                    ? 'Eliminated from the Battle Royale'
                    : `Arena Defeat (-${activeDuel.royaleDamage} Crown HP)`}
              </span>
              {iWon && me.winStreak > 1 && (
                <span className="text-xs font-mono tabular-nums text-emerald-300 font-semibold">
                  · {me.winStreak} Win Streak
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300">
              {iWon
                ? `You dealt ${activeDuel.royaleDamage} Crown HP damage to ${
                    activeDuel.isGhostMatch
                      ? 'the mirror opponent'
                      : activeDuel.rightPlayerId === me.id
                        ? activeDuel.leftName
                        : activeDuel.rightName
                  }${activeDuel.loserEliminated ? ' and eliminated them from the arena' : ''}, claiming victory gold.`
                : me.eliminated
                  ? `You finished in #${me.placement ?? '?'} place. You may spectate the remaining stages or start a new match.`
                  : `You have ${me.royaleHp}/${me.maxRoyaleHp} Crown HP remaining. Moving to Stage ${room.stage + 1} automatically.`}
            </p>
          </div>

          {iWon && (
            <div className="px-3.5 py-2 rounded-lg bg-[#0E1117]/80 border border-amber-400/35 shrink-0 flex items-center gap-3 text-xs font-mono tabular-nums">
              <span className="text-rose-300 font-semibold">
                -{activeDuel.royaleDamage} Enemy Crown
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                Victory Spoils
              </span>
            </div>
          )}

          {!iWon && !me.eliminated && (activeDuel.loserComebackGold || activeDuel.loserComebackExp) && (
            <div className="px-3 py-2 rounded-lg bg-[#121824] border border-amber-400/40 shrink-0 space-y-0.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                <TrendingUp className="w-3.5 h-3.5" />
                Comeback Bonus
              </div>
              <div className="flex items-center gap-2.5 text-xs font-mono tabular-nums">
                {activeDuel.loserComebackGold ? (
                  <span className="inline-flex items-center gap-1 text-amber-200 font-semibold">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />+{activeDuel.loserComebackGold}g
                  </span>
                ) : null}
                {activeDuel.loserComebackExp ? (
                  <span className="inline-flex items-center gap-1 text-sky-300 font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-sky-400" />+{activeDuel.loserComebackExp} EXP
                  </span>
                ) : null}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Primary Next Stage Action (Thumb-Reachable Below Arena on Phone & PC) */}
      <button
        type="button"
        onClick={onReadyNextStage}
        disabled={me.readyForNext}
        className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl font-semibold text-sm transition-all active:scale-[0.99] cursor-pointer whitespace-nowrap ${
          replayDone
            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/15'
            : 'bg-[#1A2230] hover:bg-[#242F42] text-slate-200 border border-white/12'
        } disabled:opacity-50`}
      >
        {me.readyForNext ? (
          'Advancing to Next Stage...'
        ) : matchConcluding ? (
          <>
            <Trophy className="w-4 h-4" />
            {autoAdvanceSec !== null
              ? `Champion Screen in ${autoAdvanceSec}s`
              : 'View Champion'}
          </>
        ) : (
          <>
            {autoAdvanceSec !== null
              ? `Next Map in ${autoAdvanceSec}s`
              : `Continue to Stage ${room.stage + 1}`}
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </button>

      {/* All Stage 1v1 Matchups Selector */}
      <div className="bg-[#151A24] border border-white/10 rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-200">
            All Stage {room.stage} 1v1 Matchups
          </h3>
          <span className="text-[11px] text-slate-400">
            {spectatingOther
              ? 'Auto-advance paused while spectating'
              : 'Tap any duel to watch above'}
          </span>
        </div>

        <div className={`grid gap-2 ${isPhone ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
          {room.currentDuels.map((d) => {
            const selected = d.id === activeDuel.id;
            const leftWon = d.winnerPlayerId === d.leftPlayerId;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setActiveDuelId(d.id);
                  setReplayDone(false);
                  setSpectatingOther(true);
                }}
                className={`text-left px-3 py-2.5 min-h-[48px] rounded-lg border transition-colors active:scale-[0.98] cursor-pointer ${
                  selected
                    ? 'bg-[#1D2534] border-amber-400/70'
                    : 'bg-[#0E131B] border-white/8 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-xs">
                  <span
                    className={`truncate font-semibold ${
                      replayDone && leftWon ? 'text-emerald-300' : 'text-slate-200'
                    }`}
                  >
                    {d.leftName}
                  </span>
                  <span className="text-slate-500 font-mono text-[10px]">vs</span>
                  <span
                    className={`truncate font-semibold text-right ${
                      replayDone && !leftWon ? 'text-emerald-300' : 'text-slate-200'
                    }`}
                  >
                    {d.rightName}
                  </span>
                </div>
                {replayDone && (
                  <div className="mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
                    <span className="truncate">
                      Win: {leftWon ? d.leftName : d.rightName}
                    </span>
                    <span className="text-rose-400 shrink-0">
                      -{d.royaleDamage} HP{d.loserEliminated ? ' · KO' : ''}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
