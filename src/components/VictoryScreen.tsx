import { useEffect, useRef, useState } from 'react';
import { Crown, Gem, LogOut, RotateCcw, Sparkles } from 'lucide-react';
import { ARENA_BACKDROP_IMAGE, RARITY_TEXT } from '../client/assets';
import {
  MatchRewardReceipt,
  awardMatchRewards,
  getHeroLevelProgress,
  getPlacementPayout,
  useMetaProfile,
} from '../client/metaProfile';
import { soundFx } from '../client/sound';
import {
  drawArenaBrazier,
  drawCompanionSprite,
  drawHeroSprite,
  drawPixelCrown,
  drawPixelVictoryPillar,
} from '../client/spriteRenderer';
import {
  COMPANION_CATALOG,
  HERO_CLASSES,
  SKILL_CATALOG,
  TURN_CARD_CATALOG,
} from '../shared/gameData';
import { PlayerState, RoomState } from '../shared/gameTypes';
import { BuildPathInline } from './AffinityIcons';
import { HeroAvatar } from './HeroAvatar';

interface VictoryScreenProps {
  room: RoomState;
  playerId: string;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

function ChampionPodiumCanvas({ champion }: { champion: PlayerState }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.src = ARENA_BACKDROP_IMAGE;
    img.onload = () => {
      bgImgRef.current = img;
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    const startMs = performance.now();
    let lastTs = startMs;
    const W = 720;
    const H = 240;
    const GROUND_Y = 200;

    const embers: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
      life: number;
      maxLife: number;
    }> = [];

    function frame(now: number) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const timeSec = now / 1000;
      const elapsed = Math.min(1, (now - startMs) / 700);

      if (Math.random() < 0.55) {
        const colors = ['#fef08a', '#fbbf24', '#f59e0b', '#ffffff'];
        embers.push({
          x: 20 + Math.random() * (W - 40),
          y: -4,
          vx: (Math.random() - 0.5) * 32,
          vy: 28 + Math.random() * 44,
          size: 3 + Math.random() * 3,
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 0,
          maxLife: 3.2 + Math.random() * 1.4,
        });
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
            canvas.width = W * dpr;
            canvas.height = H * dpr;
          }
          ctx.save();
          ctx.scale(dpr, dpr);

          ctx.fillStyle = '#0c0f16';
          ctx.fillRect(0, 0, W, H);
          if (bgImgRef.current) {
            ctx.save();
            ctx.filter = 'brightness(0.58) contrast(1.15)';
            ctx.drawImage(bgImgRef.current, 0, 0, W, H);
            ctx.restore();
          }

          const vig = ctx.createLinearGradient(0, 0, 0, H);
          vig.addColorStop(0, 'rgba(12, 15, 22, 0.58)');
          vig.addColorStop(0.55, 'rgba(12, 15, 22, 0.16)');
          vig.addColorStop(1, 'rgba(12, 15, 22, 0.92)');
          ctx.fillStyle = vig;
          ctx.fillRect(0, 0, W, H);

          // Cathedral Victory Light Pillar
          drawPixelVictoryPillar(ctx, W / 2, GROUND_Y, timeSec, elapsed);

          // Carved Dark-Fantasy Obsidian Stone Pedestal
          ctx.fillStyle = '#090b10';
          ctx.fillRect(W / 2 - 112, GROUND_Y - 2, 224, 34);
          ctx.fillStyle = '#1e2433';
          ctx.fillRect(W / 2 - 108, GROUND_Y, 216, 28);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(W / 2 - 108, GROUND_Y, 216, 3);
          ctx.fillStyle = '#475569';
          ctx.fillRect(W / 2 - 96, GROUND_Y + 6, 192, 4);

          // Flanking Celebratory Golden Arena Braziers
          drawArenaBrazier(ctx, 130, GROUND_Y + 8, timeSec, true);
          drawArenaBrazier(ctx, W - 130, GROUND_Y + 8, timeSec, true);

          // Victorious Champion Pixel Sprite
          drawHeroSprite(ctx, champion.classId, {
            x: W / 2,
            y: GROUND_Y,
            facing: 1,
            scale: 1.24,
            timeSec,
            attackProgress: 0,
            hurtProgress: 0,
            victory: true,
            skills: champion.skills,
          });

          // Champion's Familiar beside them
          if (champion.companion) {
            drawCompanionSprite(ctx, champion.companion.id, {
              x: W / 2 - 84,
              y: GROUND_Y + 2,
              facing: 1,
              scale: 1.12,
              timeSec,
              actionProgress: (timeSec * 0.7) % 1,
              rank: champion.companion.rank,
            });
          }

          // Floating Golden Pixel Crown above Champion
          drawPixelCrown(ctx, W / 2, GROUND_Y - 142, timeSec, elapsed, 1.2);

          // Falling Golden Pixel Embers / Confetti
          for (let i = embers.length - 1; i >= 0; i--) {
            const e = embers[i];
            e.life += dt;
            e.x += (e.vx + Math.sin(timeSec * 4 + i) * 22) * dt;
            e.y += e.vy * dt;
            if (e.life >= e.maxLife || e.y > H + 8) {
              embers.splice(i, 1);
              continue;
            }
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, 1 - e.life / e.maxLife);
            ctx.fillStyle = e.color;
            const s = Math.round(e.size);
            ctx.fillRect(Math.round(e.x), Math.round(e.y), s, s);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [champion.id, champion.classId, champion.companion?.id, champion.companion?.rank]);

  return (
    <div className="w-full max-w-2xl mx-auto rounded-xl overflow-hidden border border-amber-400/40 bg-[#0c0f16] shadow-2xl shadow-amber-500/15">
      <div className="aspect-[720/240] w-full max-h-[225px]">
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain block mx-auto"
          aria-label={`Animated pixel-art champion podium for ${champion.name}`}
        />
      </div>
    </div>
  );
}

export function VictoryScreen({
  room,
  playerId,
  onPlayAgain,
  onLeaveRoom,
}: VictoryScreenProps) {
  const sorted = [...room.players].sort((a, b) => {
    if (a.id === room.championId) return -1;
    if (b.id === room.championId) return 1;
    return (a.placement ?? 99) - (b.placement ?? 99);
  });

  const champion = sorted[0];
  const iWon = champion?.id === playerId;
  const canRestart = room.hostId === playerId || room.soloMode;
  const meta = useMetaProfile();
  const [rewardReceipt, setRewardReceipt] = useState<MatchRewardReceipt | null>(null);

  const myIndex = sorted.findIndex((p) => p.id === playerId);
  const myPlayer = myIndex >= 0 ? sorted[myIndex] : undefined;
  const myPlacement = myIndex >= 0 ? myIndex + 1 : sorted.length;
  const humanCount = room.players.filter((p) => !p.isBot).length;
  const isRankedMatch = !room.soloMode && humanCount > 1;
  const matchKey = `${room.code}:${room.stage}:${room.championId ?? 'done'}:${myPlacement}:${myPlayer?.wins ?? 0}:${myPlayer?.losses ?? 0}`;

  useEffect(() => {
    if (!myPlayer) return;
    const receipt = awardMatchRewards({
      matchKey,
      classId: myPlayer.classId,
      placement: myPlacement,
      isRanked: isRankedMatch,
    });
    setRewardReceipt(receipt);
  }, [matchKey, myPlayer?.classId, myPlacement, isRankedMatch]);

  useEffect(() => {
    const id = setTimeout(() => {
      if (iWon) soundFx.championVictory();
      else soundFx.victory();
    }, 120);
    return () => clearTimeout(id);
  }, [iWon, room.championId]);

  const myHeroProgress = myPlayer
    ? getHeroLevelProgress(meta.heroes[myPlayer.classId]?.exp ?? 0)
    : null;
  const myPayoutMeta = getPlacementPayout(myPlacement);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Champion Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-amber-400/45 bg-[#151A24] p-6 sm:p-9 text-center shadow-2xl shadow-amber-500/10">
        <img
          src={ARENA_BACKDROP_IMAGE}
          alt="Crownfall arena victory"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1117] via-[#0D1117]/80 to-[#141008]/75" />

        <div className="relative z-10 flex flex-col items-center space-y-4">
          <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-semibold tracking-wide">
            <Crown className="w-4 h-4" />
            <span>
              {iWon ? 'You Claimed the Crown' : 'Crownfall Battle Royale Complete'} · Stage {room.stage}
            </span>
          </div>

          {champion && (
            <>
              <ChampionPodiumCanvas champion={champion} />

              <div className="space-y-1.5">
                <h1 className="text-3xl sm:text-4xl font-bold text-amber-100 [text-wrap:balance]">
                  {champion.name} Stands Victorious
                </h1>
                {champion.buildTitle && (
                  <p className="font-display text-sm sm:text-base font-semibold text-amber-300">
                    {champion.buildTitle}
                  </p>
                )}
                <p className="text-sm text-slate-300">
                  {HERO_CLASSES[champion.classId].name} · {champion.wins}W–{champion.losses}L · {champion.royaleHp} Crown HP Remaining
                </p>
                <div className="flex justify-center pt-0.5">
                  <BuildPathInline profile={champion.buildProfile} />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums text-slate-300 pt-1">
                <span>HP {champion.stats.maxHp}</span>
                <span>ATK {champion.stats.atk}</span>
                <span>ARM {champion.stats.def}</span>
                <span>SPD {champion.stats.spd}/t</span>
                <span>ULT +{champion.stats.ultRegen}/t</span>
                <span>Power {champion.stats.powerRating}</span>
              </div>

              {champion.turnSlots && champion.turnSlots.some(Boolean) && (
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-sky-300">
                  {champion.turnSlots.map((slot, idx) =>
                    slot ? (
                      <span key={`${slot.cardId}-${idx}`}>
                        T{idx + 1}: {TURN_CARD_CATALOG[slot.cardId]?.name ?? slot.cardId} x
                        {slot.stacks}
                      </span>
                    ) : null
                  )}
                </div>
              )}

              {champion.skills.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-amber-300">
                  {champion.skills.map((s) => (
                    <span key={s.id}>
                      {SKILL_CATALOG[s.id]?.name ?? s.id} R{s.rank}
                    </span>
                  ))}
                </div>
              )}

              {champion.companion && (
                <div className="text-xs text-cyan-300 font-semibold">
                  Familiar: {COMPANION_CATALOG[champion.companion.id].name} · Rank{' '}
                  {champion.companion.rank}
                </div>
              )}

              {champion.equippedRelics.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-400">
                  {champion.equippedRelics.map((item) => (
                    <span key={item.id} className={RARITY_TEXT[item.rarity]}>
                      {item.name}
                      {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                    </span>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Post-Match Out-of-Game Rewards (Hero EXP & Fragments) */}
          {rewardReceipt && myPlayer && myHeroProgress && (
            <div className="w-full max-w-xl rounded-xl bg-[#0D121C]/90 border border-amber-400/40 p-3.5 sm:p-4 text-left space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-black text-amber-300">
                    #{rewardReceipt.placement}
                  </span>
                  <span className="font-display text-sm font-bold text-slate-100">
                    {myPayoutMeta.title} Rewards
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {rewardReceipt.isRanked ? 'Live Ranked PvP' : 'Async Arena'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                <div className="rounded-lg bg-[#141A26] border border-sky-400/25 p-2">
                  <div className="text-[10px] text-slate-400">
                    {HERO_CLASSES[myPlayer.classId].name} EXP
                  </div>
                  <div className="font-bold text-sm text-sky-300">
                    +{rewardReceipt.expGained} EXP
                  </div>
                </div>
                <div className="rounded-lg bg-[#141A26] border border-amber-400/30 p-2">
                  <div className="text-[10px] text-slate-400">Fragments Earned</div>
                  <div className="font-bold text-sm text-amber-300 inline-flex items-center gap-1">
                    <Gem className="w-3.5 h-3.5" />+{rewardReceipt.fragmentsGained}
                    <span className="text-[10px] text-slate-400 font-normal">
                      ({meta.fragments})
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-[#141A26] border border-white/10 p-2 col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-slate-400">Hero Level</div>
                  <div className="font-bold text-sm text-emerald-300">
                    Lv. {myHeroProgress.level}
                    {rewardReceipt.levelAfter > rewardReceipt.levelBefore && (
                      <span className="ml-1 text-[10px] text-amber-300">UP!</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                  <span>
                    {HERO_CLASSES[myPlayer.classId].name} · Lv. {myHeroProgress.level}
                  </span>
                  <span>
                    {myHeroProgress.isMax
                      ? 'MAX LEVEL'
                      : `${myHeroProgress.expIntoLevel}/${myHeroProgress.expNeededForNext} EXP`}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#070A10] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all duration-500"
                    style={{ width: `${Math.max(5, myHeroProgress.pct)}%` }}
                  />
                </div>
              </div>

              {rewardReceipt.newlyUnlockedCardNames.length > 0 && (
                <div className="rounded-lg bg-amber-500/12 border border-amber-400/45 px-2.5 py-2 text-xs text-amber-200 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">New Deck Base Cards Unlocked: </span>
                    <span className="text-slate-100">
                      {rewardReceipt.newlyUnlockedCardNames.join(', ')}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Post-Match Out-of-Game Rewards (Hero EXP & Fragments) */}
          {rewardReceipt && myPlayer && myHeroProgress && (
            <div className="w-full max-w-xl rounded-xl bg-[#0D121C]/90 border border-amber-400/40 p-3.5 sm:p-4 text-left space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-black text-amber-300">
                    #{rewardReceipt.placement}
                  </span>
                  <span className="font-display text-sm font-bold text-slate-100">
                    {myPayoutMeta.title} Rewards
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {rewardReceipt.isRanked ? 'Live Ranked PvP' : 'Async Arena'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                <div className="rounded-lg bg-[#141A26] border border-sky-400/25 p-2">
                  <div className="text-[10px] text-slate-400">
                    {HERO_CLASSES[myPlayer.classId].name} EXP
                  </div>
                  <div className="font-bold text-sm text-sky-300">
                    +{rewardReceipt.expGained} EXP
                  </div>
                </div>
                <div className="rounded-lg bg-[#141A26] border border-amber-400/30 p-2">
                  <div className="text-[10px] text-slate-400">Fragments Earned</div>
                  <div className="font-bold text-sm text-amber-300 inline-flex items-center gap-1">
                    <Gem className="w-3.5 h-3.5" />+{rewardReceipt.fragmentsGained}
                    <span className="text-[10px] text-slate-400 font-normal">
                      ({meta.fragments})
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-[#141A26] border border-white/10 p-2 col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-slate-400">Hero Level</div>
                  <div className="font-bold text-sm text-emerald-300">
                    Lv. {myHeroProgress.level}
                    {rewardReceipt.levelAfter > rewardReceipt.levelBefore && (
                      <span className="ml-1 text-[10px] text-amber-300">UP!</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                  <span>
                    {HERO_CLASSES[myPlayer.classId].name} · Lv. {myHeroProgress.level}
                  </span>
                  <span>
                    {myHeroProgress.isMax
                      ? 'MAX LEVEL'
                      : `${myHeroProgress.expIntoLevel}/${myHeroProgress.expNeededForNext} EXP`}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#070A10] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all duration-500"
                    style={{ width: `${Math.max(5, myHeroProgress.pct)}%` }}
                  />
                </div>
              </div>

              {rewardReceipt.newlyUnlockedCardNames.length > 0 && (
                <div className="rounded-lg bg-amber-500/12 border border-amber-400/45 px-2.5 py-2 text-xs text-amber-200 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">New Deck Base Cards Unlocked: </span>
                    <span className="text-slate-100">
                      {rewardReceipt.newlyUnlockedCardNames.join(', ')}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
            {canRestart && (
              <button
                type="button"
                onClick={onPlayAgain}
                className="inline-flex items-center gap-2 px-6 py-3 min-h-[46px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
            )}
            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex items-center gap-2 px-5 py-3 min-h-[46px] rounded-lg bg-[#1F2735] hover:bg-[#293346] text-slate-200 border border-white/10 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Return to Title
            </button>
          </div>
        </div>
      </section>

      {/* Final Standings Table */}
      <section className="bg-[#151A24] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-100">Final Match Standings</h2>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {room.players.length} Contenders · {room.stage} Stages
          </span>
        </div>

        <div className="divide-y divide-white/6">
          {sorted.map((p, idx) => {
            const isMe = p.id === playerId;
            return (
              <div
                key={p.id}
                className={`px-5 py-3.5 flex items-center justify-between gap-4 ${
                  isMe ? 'bg-amber-500/8' : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`w-7 font-mono text-sm font-bold tabular-nums shrink-0 ${
                      idx === 0 ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <HeroAvatar classId={p.classId} name={p.name} size="sm" />
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold text-slate-100 truncate">
                      {p.name}
                      {p.buildTitle && (
                        <span className="text-amber-300/85 font-normal ml-1.5 text-xs">
                          · {p.buildTitle}
                        </span>
                      )}
                      {isMe && <span className="text-amber-400 ml-1.5 text-xs">(You)</span>}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap text-xs text-slate-400">
                      <span>
                        Lv.{p.level} {HERO_CLASSES[p.classId].name} · {p.isBot ? 'AI Bot' : 'Human'}
                      </span>
                      <BuildPathInline profile={p.buildProfile} compact />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-5 text-xs font-mono tabular-nums shrink-0">
                  <span className="hidden sm:inline text-slate-400">Power {p.stats.powerRating}</span>
                  <span className="text-slate-200">
                    {p.wins}W-{p.losses}L
                  </span>
                  <span className={idx === 0 ? 'text-amber-300 font-semibold' : 'text-slate-500'}>
                    {idx === 0 ? 'Champion' : `Stage ${p.eliminatedStage ?? room.stage}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
