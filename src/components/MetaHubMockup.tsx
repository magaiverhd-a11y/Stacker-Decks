import { useState } from 'react';
import {
  Award,
  Check,
  Clock,
  Crown,
  Flame,
  Gem,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { useLayoutMode } from '../client/layoutMode';
import {
  PLACEMENT_PAYOUTS,
  claimMetaBounty,
  getHeroLevelProgress,
  getRankTierForLp,
  useMetaProfile,
} from '../client/metaProfile';
import { soundFx } from '../client/sound';
import { HERO_CLASSES } from '../shared/gameData';
import type { HeroClassId } from '../shared/gameTypes';

interface MetaHubMockupProps {
  playerName: string;
  selectedClass: HeroClassId;
  onStartAsyncPreview: () => void;
  onStartRankedPreview: () => void;
  onOpenSkinStore: () => void;
  onOpenDeckBase: () => void;
}

const RANK_TIERS = [
  { name: 'Bronze', min: 0, lp: '0+', color: 'text-orange-400' },
  { name: 'Silver', min: 400, lp: '400+', color: 'text-slate-300' },
  { name: 'Gold', min: 900, lp: '900+', color: 'text-amber-300' },
  { name: 'Platinum', min: 1500, lp: '1500+', color: 'text-cyan-300' },
  { name: 'Diamond', min: 2200, lp: '2200+', color: 'text-sky-300' },
  { name: 'Master', min: 3000, lp: '3000+', color: 'text-fuchsia-300' },
];

export function MetaHubMockup({
  playerName,
  selectedClass,
  onStartAsyncPreview,
  onStartRankedPreview,
  onOpenSkinStore,
  onOpenDeckBase,
}: MetaHubMockupProps) {
  const { isPhone } = useLayoutMode();
  const meta = useMetaProfile();
  const [selectedPlace, setSelectedPlace] = useState<number>(1);
  const [selectedMode, setSelectedMode] = useState<'ranked' | 'async'>('ranked');
  const [claimToast, setClaimToast] = useState<string | null>(null);

  const activeReward =
    PLACEMENT_PAYOUTS.find((r) => r.place === selectedPlace) ?? PLACEMENT_PAYOUTS[0];
  const rankTier = getRankTierForLp(meta.rankedLp);
  const heroDef = HERO_CLASSES[selectedClass];
  const heroProg = meta.heroes[selectedClass] ?? { exp: 0, matchesPlayed: 0, wins: 0, topFour: 0 };
  const heroLv = getHeroLevelProgress(heroProg.exp);

  const totalMatches = Object.values(meta.heroes).reduce((acc, h) => acc + h.matchesPlayed, 0);
  const totalTopFour = Object.values(meta.heroes).reduce((acc, h) => acc + h.topFour, 0);
  const totalWins = Object.values(meta.heroes).reduce((acc, h) => acc + h.wins, 0);

  const bounties = [
    {
      id: 'bounty_welcome',
      title: 'Arena Initiate',
      detail: 'Starter Fragment & EXP stipend for your active Champion.',
      progress: '1 / 1',
      pct: 100,
      fragments: 80,
      heroExp: 110,
      ready: true,
    },
    {
      id: 'bounty_first_match',
      title: 'Battle Tested',
      detail: 'Complete 1 match in Ranked PvP or Async Arena.',
      progress: `${Math.min(1, totalMatches)} / 1`,
      pct: Math.min(100, totalMatches * 100),
      fragments: 100,
      heroExp: 140,
      ready: totalMatches >= 1,
    },
    {
      id: 'bounty_top4',
      title: 'Top 4 Contender',
      detail: 'Finish Top 4 in any match to claim bonus Fragments & EXP.',
      progress: `${Math.min(1, totalTopFour)} / 1`,
      pct: Math.min(100, totalTopFour * 100),
      fragments: 140,
      heroExp: 180,
      ready: totalTopFour >= 1,
    },
  ];

  return (
    <div className="space-y-3">
      {/* Two Core Battle Modes: Real-Time Ranked PvP vs Asynchronous Ghost Arena */}
      <div className={`grid gap-3 ${isPhone ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
        {/* Mode 1: Real-Time Ranked PvP */}
        <div
          onClick={() => {
            soundFx.cardHover();
            setSelectedMode('ranked');
          }}
          className={`rounded-xl border p-3.5 sm:p-4 space-y-3 transition-all cursor-pointer ${
            selectedMode === 'ranked'
              ? 'bg-gradient-to-b from-[#241914] to-[#131722] border-amber-400/70 shadow-lg shadow-amber-500/10'
              : 'bg-[#141923] border-white/10 hover:border-white/25'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-bold text-amber-100">
                  Ranked Arena · Live PvP
                </h2>
              </div>
              <p className="text-xs text-slate-300">
                Real-time Battle Royale against live human opponents for Ranked LP, bonus Hero EXP &amp; Fragments.
              </p>
            </div>
            <span className={`font-mono text-[11px] font-bold shrink-0 tabular-nums ${rankTier.color}`}>
              {rankTier.name.toUpperCase()} · {meta.rankedLp} LP
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono text-[11px] tabular-nums">
            <div className="rounded-lg bg-[#0C1018] border border-white/8 p-2">
              <div className="text-[10px] text-slate-400">Opponents</div>
              <div className="font-bold text-rose-300 mt-0.5">Live PvP</div>
            </div>
            <div className="rounded-lg bg-[#0C1018] border border-white/8 p-2">
              <div className="text-[10px] text-slate-400">Turn Pace</div>
              <div className="font-bold text-amber-300 mt-0.5">45s Timer</div>
            </div>
            <div className="rounded-lg bg-[#0C1018] border border-white/8 p-2">
              <div className="text-[10px] text-slate-400">Payout</div>
              <div className="font-bold text-emerald-300 mt-0.5">LP + Frag + EXP</div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              soundFx.cardSelect(true);
              onStartRankedPreview();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.985] text-slate-950 font-bold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <Swords className="w-4 h-4" />
            Queue Live Ranked PvP
          </button>
        </div>

        {/* Mode 2: Asynchronous Ghost Arena */}
        <div
          onClick={() => {
            soundFx.cardHover();
            setSelectedMode('async');
          }}
          className={`rounded-xl border p-3.5 sm:p-4 space-y-3 transition-all cursor-pointer ${
            selectedMode === 'async'
              ? 'bg-gradient-to-b from-[#12202E] to-[#131722] border-sky-400/70 shadow-lg shadow-sky-500/10'
              : 'bg-[#141923] border-white/10 hover:border-white/25'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-400 shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-bold text-sky-100">
                  Async Arena · Play Anytime
                </h2>
              </div>
              <p className="text-xs text-slate-300">
                Zero queue wait and no turn pressure. Earn Hero EXP to unlock Deck Base cards and Fragments for skins.
              </p>
            </div>
            <span className="font-mono text-[11px] font-bold text-sky-300 shrink-0">
              NO TIMER
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono text-[11px] tabular-nums">
            <div className="rounded-lg bg-[#0C1018] border border-white/8 p-2">
              <div className="text-[10px] text-slate-400">Opponents</div>
              <div className="font-bold text-sky-300 mt-0.5">Async Ghosts</div>
            </div>
            <div className="rounded-lg bg-[#0C1018] border border-white/8 p-2">
              <div className="text-[10px] text-slate-400">Turn Pace</div>
              <div className="font-bold text-emerald-300 mt-0.5">Unlimited</div>
            </div>
            <div className="rounded-lg bg-[#0C1018] border border-white/8 p-2">
              <div className="text-[10px] text-slate-400">Payout</div>
              <div className="font-bold text-amber-300 mt-0.5">Frag + Hero EXP</div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              soundFx.cardSelect(true);
              onStartAsyncPreview();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-sky-500/20 hover:bg-sky-500/30 active:scale-[0.985] text-sky-200 border border-sky-400/50 font-bold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <Zap className="w-4 h-4 text-sky-300" />
            Play Instant Async Match
          </button>
        </div>
      </div>

      {/* Placement Rewards by Position (#1–#8): Hero EXP + Fragments + LP */}
      <section className="bg-[#141923] border border-white/10 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              Match Rewards by Position
            </h3>
            <p className="text-xs text-slate-400">
              Every match awards <strong className="text-sky-300">Hero EXP</strong> (unlocks Deck Base cards) &amp;{' '}
              <strong className="text-amber-300">Fragments</strong> (unlocks Skins).
            </p>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <button
              type="button"
              onClick={onOpenDeckBase}
              className="text-sky-300 hover:text-sky-200 underline cursor-pointer"
            >
              {heroDef.name} Lv.{heroLv.level}
            </button>
            <span className="text-slate-600">·</span>
            <button
              type="button"
              onClick={onOpenSkinStore}
              className="text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 underline cursor-pointer tabular-nums"
            >
              <Gem className="w-3 h-3" />
              {meta.fragments} Fragments
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
          {PLACEMENT_PAYOUTS.map((row) => {
            const active = row.place === selectedPlace;
            return (
              <button
                key={row.place}
                type="button"
                onClick={() => {
                  soundFx.cardHover();
                  setSelectedPlace(row.place);
                }}
                className={`py-2 px-1.5 rounded-lg border text-center font-mono transition-all cursor-pointer tabular-nums ${
                  active
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50'
                    : 'border-white/10 bg-[#0D1119] text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-extrabold">#{row.place}</div>
                <div className="text-[10px] font-semibold text-amber-300">
                  +{selectedMode === 'ranked' ? row.fragmentsRanked : row.fragmentsAsync}F
                </div>
              </button>
            );
          })}
        </div>

        <div className={`rounded-xl border p-3 ${activeReward.tone}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-black">#{activeReward.place}</span>
              <span className="font-display text-sm sm:text-base font-bold text-slate-50">
                {activeReward.title}
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-300">
              Showing {selectedMode === 'ranked' ? 'Live Ranked PvP' : 'Async Arena'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
            <div className="rounded-lg bg-[#0A0E16]/85 border border-white/8 p-2">
              <div className="text-[10px] text-slate-400">Hero EXP</div>
              <div className="font-bold text-sm text-sky-300">
                +{selectedMode === 'ranked' ? activeReward.heroExpRanked : activeReward.heroExpAsync} EXP
              </div>
            </div>
            <div className="rounded-lg bg-[#0A0E16]/85 border border-white/8 p-2">
              <div className="text-[10px] text-slate-400">Fragments</div>
              <div className="font-bold text-sm text-amber-300 inline-flex items-center gap-1">
                <Gem className="w-3.5 h-3.5" />+
                {selectedMode === 'ranked'
                  ? activeReward.fragmentsRanked
                  : activeReward.fragmentsAsync}
              </div>
            </div>
            <div className="rounded-lg bg-[#0A0E16]/85 border border-white/8 p-2">
              <div className="text-[10px] text-slate-400">Ranked LP</div>
              <div
                className={`font-bold text-sm ${
                  selectedMode === 'async'
                    ? 'text-slate-400'
                    : activeReward.rankedLp >= 0
                      ? 'text-emerald-300'
                      : 'text-rose-400'
                }`}
              >
                {selectedMode === 'async'
                  ? 'Unranked'
                  : activeReward.rankedLp >= 0
                    ? `+${activeReward.rankedLp} LP`
                    : `${activeReward.rankedLp} LP`}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Daily Bounties -> Real Hero EXP & Fragments */}
      <section className="bg-[#141923] border border-white/10 rounded-xl p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-400" />
            Bounties · Grants {heroDef.name} EXP &amp; Fragments
          </h3>
          {claimToast ? (
            <span className="text-xs font-semibold text-emerald-300 inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              {claimToast}
            </span>
          ) : (
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {totalWins} Crowns · {totalMatches} Matches
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {bounties.map((b) => {
            const claimed = meta.claimedBountyIds.includes(b.id);
            return (
              <div
                key={b.id}
                className="rounded-xl bg-[#0D1119] border border-white/10 p-3 flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100">{b.title}</span>
                    <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                      {b.progress}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">{b.detail}</p>
                  <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        b.ready ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      style={{ width: `${b.pct}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/6">
                  <span className="text-[10px] font-mono text-emerald-300 tabular-nums">
                    +{b.fragments}F · +{b.heroExp} EXP
                  </span>
                  {b.ready && (
                    <button
                      type="button"
                      disabled={claimed}
                      onClick={() => {
                        const res = claimMetaBounty({
                          bountyId: b.id,
                          classId: selectedClass,
                          fragments: b.fragments,
                          heroExp: b.heroExp,
                        });
                        if (res.ok) {
                          soundFx.relicClaim(res.leveledUp ? 'legendary' : 'rare');
                          setClaimToast(
                            res.leveledUp
                              ? `+${b.fragments} Fragments & ${heroDef.name} reached Lv. ${res.newLevel}!`
                              : `+${b.fragments} Fragments & +${b.heroExp} ${heroDef.name} EXP`
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 disabled:bg-emerald-950/60 disabled:text-emerald-300 text-slate-950 font-bold text-[10px] cursor-pointer whitespace-nowrap"
                    >
                      {claimed ? (
                        <>
                          <Check className="w-3 h-3" />
                          Claimed
                        </>
                      ) : (
                        'Claim'
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ranked Division Ladder */}
      <section className="bg-[#141923] border border-white/10 rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-slate-100 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            Ranked Ladder
          </h3>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
            {playerName || 'Commander'} ·{' '}
            {rankTier.nextTierName
              ? `${rankTier.lpToNext} LP to ${rankTier.nextTierName}`
              : 'Top Division'}
          </span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {RANK_TIERS.map((tier) => {
            const isCurrent = tier.name === rankTier.name;
            return (
              <div
                key={tier.name}
                className={`rounded-lg border p-2 text-center font-mono ${
                  isCurrent
                    ? 'border-amber-400/70 bg-amber-500/12'
                    : 'border-white/8 bg-[#0C1018]'
                }`}
              >
                <div className={`text-xs font-bold ${tier.color}`}>{tier.name}</div>
                <div className="text-[10px] text-slate-400 tabular-nums">{tier.lp} LP</div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
