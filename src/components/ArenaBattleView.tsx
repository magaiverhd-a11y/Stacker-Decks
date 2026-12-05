import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Coins,
  Crown,
  Flame,
  Lightbulb,
  Pause,
  Skull,
  Sparkles,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { useLayoutMode } from '../client/layoutMode';
import {
  CombatSideBreakdown,
  DuelPairingSummary,
  PlayerState,
  RoomState,
} from '../shared/gameTypes';
import { CombatStageCanvas } from './CombatStageCanvas';

interface ArenaBattleViewProps {
  room: RoomState;
  me: PlayerState;
  onReadyNextStage: () => void;
}

function DamageBreakdownRow({
  name,
  buildTitle,
  isWinner,
  isMe,
  stats,
}: {
  name: string;
  buildTitle?: string;
  isWinner: boolean;
  isMe: boolean;
  stats: CombatSideBreakdown;
}) {
  const total = Math.max(1, stats.totalDmg);
  const segments = [
    { key: 'basic', label: 'Atk', value: stats.basicDmg, bar: 'bg-slate-400', text: 'text-slate-300' },
    { key: 'skill', label: 'Skills', value: stats.skillDmg, bar: 'bg-amber-400', text: 'text-amber-300' },
    { key: 'relic', label: 'Relics', value: stats.relicDmg, bar: 'bg-sky-400', text: 'text-sky-300' },
    { key: 'thorns', label: 'Thorns', value: stats.thornsDmg, bar: 'bg-cyan-300', text: 'text-cyan-300' },
    { key: 'comp', label: 'Familiar', value: stats.companionDmg, bar: 'bg-emerald-400', text: 'text-emerald-300' },
    { key: 'dot', label: 'Curse', value: stats.dotDmg, bar: 'bg-violet-400', text: 'text-violet-300' },
  ].filter((s) => s.value > 0);

  return (
    <div className="p-2.5 rounded-lg bg-[#0D1119] border border-white/8 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`font-bold truncate ${isWinner ? 'text-amber-200' : 'text-slate-200'}`}>
              {name}
            </span>
            {isMe && <span className="text-[10px] text-amber-400 font-semibold shrink-0">(You)</span>}
            {isWinner && (
              <span className="text-[10px] font-mono uppercase text-emerald-300 font-semibold shrink-0">
                Winner
              </span>
            )}
          </div>
          {buildTitle && (
            <div className="text-[10px] text-slate-400 truncate">{buildTitle}</div>
          )}
        </div>
        <div className="text-right font-mono tabular-nums shrink-0">
          <div className="text-xs font-bold text-slate-100">{stats.totalDmg} dmg</div>
          <div className="text-[10px] text-slate-400">
            Top: {stats.topSourceLabel} {stats.topSourcePct}%
          </div>
        </div>
      </div>

      {/* Stacked Damage Composition Bar */}
      <div className="h-2 rounded bg-[#080B10] overflow-hidden flex border border-white/10">
        {segments.map((seg) => (
          <div
            key={seg.key}
            title={`${seg.label}: ${seg.value} dmg (${Math.round((seg.value / total) * 100)}%)`}
            className={`${seg.bar} h-full`}
            style={{ width: `${Math.max(2, (seg.value / total) * 100)}%` }}
          />
        ))}
      </div>

      {/* Damage Sources + Mitigation Numbers */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          {segments.map((seg) => (
            <span key={seg.key} className={seg.text}>
              {seg.label} {seg.value}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-slate-400">
          {stats.shieldAbsorbed > 0 && (
            <span className="text-sky-300">Blocked {stats.shieldAbsorbed}</span>
          )}
          {stats.healingDone > 0 && (
            <span className="text-emerald-300">Healed {stats.healingDone}</span>
          )}
          {stats.critCount > 0 && (
            <span className="text-amber-300">{stats.critCount} Crits</span>
          )}
          {stats.relicProcs > 0 && (
            <span className="text-cyan-300">{stats.relicProcs} Relic Procs</span>
          )}
        </div>
      </div>
    </div>
  );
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
  const [pauseAutoAdvance, setPauseAutoAdvance] = useState(false);
  const [autoAdvanceSec, setAutoAdvanceSec] = useState<number | null>(null);

  useEffect(() => {
    setActiveDuelId(myDuel?.id ?? '');
    setReplayDone(false);
    setSpectatingOther(false);
    setPauseAutoAdvance(false);
    setAutoAdvanceSec(null);
  }, [room.stage, myDuel?.id]);

  // Automatic progression back to the next Stage Map after a crisp 2-second victory beat (unless paused to inspect)
  useEffect(() => {
    if (!replayDone || spectatingOther || pauseAutoAdvance || me.readyForNext) {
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
  }, [replayDone, spectatingOther, pauseAutoAdvance, me.readyForNext, onReadyNextStage]);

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
  const breakdown = activeDuel.replay.breakdown;

  return (
    <div className="space-y-3">
      {/* Compact Header with Champion Build Titles */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-[11px] sm:text-xs font-medium text-amber-400">
              Stage {room.stage} · 1v1 Arena Duels
            </p>
            {activeDuel.rematchLabel && (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wide text-rose-300">
                <Flame className="w-3 h-3 text-rose-400" />
                {activeDuel.rematchLabel}
              </span>
            )}
          </div>
          <h2 className="text-base sm:text-xl font-bold text-slate-50 leading-tight truncate">
            {activeDuel.leftName} vs {activeDuel.rightName}
          </h2>
          {(leftSnap.buildTitle || rightSnap.buildTitle) && (
            <p className="text-[11px] text-amber-300/85 truncate">
              {leftSnap.buildTitle ?? 'Challenger'} · vs · {rightSnap.buildTitle ?? 'Challenger'}
            </p>
          )}
        </div>

        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0 pt-0.5">
          {room.currentDuels.length} {room.currentDuels.length === 1 ? 'Duel' : 'Duels'}
        </span>
      </div>

      {/* TOP ZONE: Live Animated 1v1 Combat Arena */}
      <CombatStageCanvas
        replay={activeDuel.replay}
        viewerPlayerId={me.id}
        onFinished={() => setReplayDone(true)}
      />

      {/* BOTTOM ZONE: Outcome, "Why You Won/Lost" Breakdown, Continue Action & Matchup Selector */}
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
            <div className="flex items-center gap-2 flex-wrap">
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
                  : `You have ${me.royaleHp}/${me.maxRoyaleHp} Crown HP remaining.`}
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

      {/* Clear "Why You Won / Lost" Combat Breakdown Panel */}
      {replayDone && breakdown && (
        <section className="bg-[#141A25] border border-white/12 rounded-xl p-3 sm:p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <h3 className="font-display text-xs sm:text-sm font-bold text-slate-100">
                  Why {activeDuel.replay.winnerSide === 'left' ? activeDuel.leftName : activeDuel.rightName} Won
                </h3>
                <p className="text-[11px] text-amber-200/95 leading-snug">
                  {breakdown.verdictHeadline}
                </p>
              </div>
            </div>

            {!spectatingOther && !me.readyForNext && (
              <button
                type="button"
                onClick={() => setPauseAutoAdvance((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  pauseAutoAdvance
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                    : 'bg-[#0D121B] border-white/12 text-slate-300 hover:border-amber-400/50 hover:text-amber-200'
                }`}
              >
                <Pause className="w-3 h-3" />
                {pauseAutoAdvance ? 'Inspecting (Paused)' : 'Hold to Inspect'}
              </button>
            )}
          </div>

          <div className={`grid gap-2 ${isPhone ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
            <DamageBreakdownRow
              name={activeDuel.leftName}
              buildTitle={leftSnap.buildTitle}
              isWinner={activeDuel.replay.winnerSide === 'left'}
              isMe={activeDuel.leftPlayerId === me.id}
              stats={breakdown.left}
            />
            <DamageBreakdownRow
              name={activeDuel.rightName}
              buildTitle={rightSnap.buildTitle}
              isWinner={activeDuel.replay.winnerSide === 'right'}
              isMe={!activeDuel.isGhostMatch && activeDuel.rightPlayerId === me.id}
              stats={breakdown.right}
            />
          </div>

          <div className="pt-1.5 border-t border-white/8 flex items-start gap-2 text-[11px] text-slate-300">
            <Lightbulb className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-sky-300">Next Stage Counter Tip:</strong> {breakdown.verdictTip}
            </span>
          </div>
        </section>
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
              ? `1v1 Reward in ${autoAdvanceSec}s`
              : 'Claim 1v1 Reward'}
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
