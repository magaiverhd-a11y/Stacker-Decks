import { useEffect, useMemo, useRef } from 'react';
import { Flame, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import { ARENA_BACKDROP_IMAGE, BIOME_FILTERS, SCENE_WILDERNESS_HUNT } from '../client/assets';
import {
  drawArenaBrazier,
  drawCompanionSprite,
  drawHeroSprite,
} from '../client/spriteRenderer';
import {
  COMPANION_CATALOG,
  MAX_MANA,
  PREP_SKILL_CATALOG,
  TURN_CARD_CATALOG,
  ULTIMATE_CHOICE_CATALOG,
} from '../shared/gameData';
import {
  ComputedCombatStats,
  HeroClassId,
  PlayerCompanion,
  PlayerSkill,
  PrepSkillId,
  TurnSlotEntry,
  UltimateChoiceId,
} from '../shared/gameTypes';
import { CardRoleKey } from './CardArtwork';

export interface PrepReactionPulse {
  key: number;
  role: CardRoleKey;
  label: string;
}

interface PrepHeroCanvasProps {
  heroClassId: HeroClassId;
  heroName: string;
  buildTitle: string;
  stats: ComputedCombatStats;
  skills: PlayerSkill[];
  companions: PlayerCompanion[];
  slots: (TurnSlotEntry | null)[];
  prepSkillId: PrepSkillId | null;
  ultimateId: UltimateChoiceId | null;
  biomeHue: string;
  stage: number;
  reactionPulse: PrepReactionPulse | null;
  compact?: boolean;
  showTimeline?: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const ROLE_FX_HEX: Record<CardRoleKey, string> = {
  prep: '#38bdf8',
  active: '#fb7185',
  ultimate: '#fbbf24',
  passive: '#c084fc',
  relic: '#fb923c',
  companion: '#34d399',
  free: '#94a3b8',
};

const LOGICAL_W = 860;
const LOGICAL_H = 220;
const GROUND_Y = 186;

export interface TurnTimelineBeat {
  turn: number | 'PREP';
  label: string;
  sub: string;
  role: CardRoleKey;
  manaAfter: number;
  ultFires?: boolean;
}

/**
 * Simulates the opening 5 turns of the player's current 3-slot Active loop + Prep + Ultimate mana rhythm
 * so players immediately see their combat tempo come alive as they arrange cards.
 */
export function buildPrepTurnPreview(
  slots: (TurnSlotEntry | null)[],
  prepSkillId: PrepSkillId | null,
  ultimateId: UltimateChoiceId | null,
  ultRegen: number
): TurnTimelineBeat[] {
  const beats: TurnTimelineBeat[] = [];
  const prepDef = prepSkillId ? PREP_SKILL_CATALOG[prepSkillId] : null;
  const ultDef = ultimateId ? ULTIMATE_CHOICE_CATALOG[ultimateId] : null;

  if (prepDef) {
    beats.push({
      turn: 'PREP',
      label: prepDef.name,
      sub: 'Battle Start',
      role: 'prep',
      manaAfter: 0,
    });
  }

  let mana = 0;
  const regen = Math.max(10, ultRegen || 22);
  const loopLen = 3;

  for (let turn = 1; turn <= 5; turn++) {
    const slotIdx = (turn - 1) % loopLen;
    const entry = slots[slotIdx];
    const def = entry ? TURN_CARD_CATALOG[entry.cardId] : null;
    const bonusMana = entry?.cardId === 'wait_focus' ? 14 : 0;
    mana = Math.min(MAX_MANA, mana + regen + bonusMana);
    const ultReady = Boolean(ultDef && mana >= MAX_MANA);

    beats.push({
      turn,
      label: def ? def.name : `Empty A${slotIdx + 1}`,
      sub: def
        ? entry && entry.stacks > 1
          ? `A${slotIdx + 1} · ×${entry.stacks}`
          : `A${slotIdx + 1} · CD${def.cooldownTurns}`
        : 'Needs Card',
      role: !def ? 'free' : def.isFree ? 'free' : 'active',
      manaAfter: mana,
      ultFires: ultReady,
    });

    if (ultReady) {
      mana = 0;
    }
  }

  return beats;
}

export function PrepHeroCanvas({
  heroClassId,
  heroName,
  buildTitle,
  stats,
  skills,
  companions,
  slots,
  prepSkillId,
  ultimateId,
  biomeHue,
  stage,
  reactionPulse,
  compact = false,
  showTimeline = true,
}: PrepHeroCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const pulseStateRef = useRef<{
    startMs: number;
    role: CardRoleKey;
    label: string;
    key: number;
  } | null>(null);

  const backdropUrl = stage >= 3 ? ARENA_BACKDROP_IMAGE : SCENE_WILDERNESS_HUNT;
  const biomeFilter = BIOME_FILTERS[biomeHue]?.filter ?? 'brightness(0.84) contrast(1.08)';

  useEffect(() => {
    const img = new Image();
    img.src = backdropUrl;
    img.onload = () => {
      bgImgRef.current = img;
    };
  }, [backdropUrl]);

  useEffect(() => {
    if (!reactionPulse) return;
    pulseStateRef.current = {
      startMs: performance.now(),
      role: reactionPulse.role,
      label: reactionPulse.label,
      key: reactionPulse.key,
    };
  }, [reactionPulse]);

  const timelineBeats = useMemo(
    () => buildPrepTurnPreview(slots, prepSkillId, ultimateId, stats.ultRegen),
    [prepSkillId, slots, stats.ultRegen, ultimateId]
  );

  const ultDef = ultimateId ? ULTIMATE_CHOICE_CATALOG[ultimateId] : null;
  const prepDef = prepSkillId ? PREP_SKILL_CATALOG[prepSkillId] : null;

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let lastHandledPulseKey = -1;
    const sparks: Spark[] = [];

    function spawnBurst(cx: number, cy: number, color: string, count: number) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 55 + Math.random() * 145;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 30,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          color,
          size: 2.2 + Math.random() * 2.8,
        });
      }
    }

    function frame(now: number) {
      const dtSec = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const timeSec = now / 1000;

      const pulse = pulseStateRef.current;
      let pulseAge = 99;
      if (pulse) {
        pulseAge = (now - pulse.startMs) / 1000;
        if (pulse.key !== lastHandledPulseKey) {
          lastHandledPulseKey = pulse.key;
          const fxColor = ROLE_FX_HEX[pulse.role];
          const burstX = pulse.role === 'companion' ? 280 : 410;
          spawnBurst(burstX, GROUND_Y - 56, fxColor, 26);
          spawnBurst(burstX, GROUND_Y - 56, '#ffffff', 8);
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          if (canvas.width !== LOGICAL_W * dpr || canvas.height !== LOGICAL_H * dpr) {
            canvas.width = LOGICAL_W * dpr;
            canvas.height = LOGICAL_H * dpr;
          }

          ctx.save();
          ctx.scale(dpr, dpr);

          // Backdrop
          ctx.fillStyle = '#090D16';
          ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
          if (bgImgRef.current) {
            ctx.save();
            ctx.filter = biomeFilter;
            ctx.drawImage(bgImgRef.current, 0, 0, LOGICAL_W, LOGICAL_H);
            ctx.restore();
          }

          // Dramatic War Camp vignette
          const scrim = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          scrim.addColorStop(0, 'rgba(9, 13, 22, 0.56)');
          scrim.addColorStop(0.55, 'rgba(9, 13, 22, 0.22)');
          scrim.addColorStop(1, 'rgba(9, 13, 22, 0.90)');
          ctx.fillStyle = scrim;
          ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

          // Ambient war-table ground spotlight under Hero
          const spotColor =
            pulse && pulseAge < 1.1 ? ROLE_FX_HEX[pulse.role] : '#f59e0b';
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const floorGlow = ctx.createRadialGradient(415, GROUND_Y, 12, 415, GROUND_Y, 165);
          floorGlow.addColorStop(0, `${spotColor}44`);
          floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = floorGlow;
          ctx.beginPath();
          ctx.ellipse(415, GROUND_Y + 2, 165, 34, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Twin flickering braziers framing the staging ground
          drawArenaBrazier(ctx, 118, GROUND_Y + 4, timeSec, false);
          drawArenaBrazier(ctx, LOGICAL_W - 118, GROUND_Y + 4, timeSec, false);

          // Ambient floating embers
          if (Math.random() < 0.22) {
            sparks.push({
              x: 110 + Math.random() * 640,
              y: GROUND_Y - 8 - Math.random() * 75,
              vx: (Math.random() - 0.5) * 16,
              vy: -22 - Math.random() * 24,
              life: 0,
              maxLife: 1.35,
              color: Math.random() < 0.5 ? '#fbbf24' : '#fb923c',
              size: 1.7,
            });
          }

          // Active reaction rings & role aura behind Hero
          if (pulse && pulseAge < 0.95) {
            const t = pulseAge / 0.95;
            const ringColor = ROLE_FX_HEX[pulse.role];
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - t) * 0.85;
            ctx.strokeStyle = ringColor;
            ctx.lineWidth = pulse.role === 'ultimate' ? 4 : 2.5;
            ctx.beginPath();
            ctx.arc(415, GROUND_Y - 56, 28 + t * 92, 0, Math.PI * 2);
            ctx.stroke();

            if (pulse.role === 'prep') {
              // Translucent sky-blue shield barrier dome
              ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
              ctx.beginPath();
              ctx.arc(415, GROUND_Y - 52, 62 + Math.sin(t * Math.PI) * 10, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // Hero animation response
          const activeAttackProg =
            pulse && pulse.role === 'active' && pulseAge < 0.58
              ? pulseAge / 0.58
              : 0;
          const heroVictory =
            Boolean(pulse && (pulse.role === 'ultimate' || pulse.role === 'relic') && pulseAge < 0.9);
          const heroXOffset =
            activeAttackProg > 0 ? Math.sin(activeAttackProg * Math.PI) * 32 : 0;

          // Draw equipped Companions flanking the Hero
          companions.slice(0, 3).forEach((comp, idx) => {
            const compX = idx === 0 ? 292 : idx === 1 ? 540 : 215;
            const compAction =
              pulse && pulse.role === 'companion' && pulseAge < 0.65
                ? pulseAge / 0.65
                : 0;
            drawCompanionSprite(ctx, comp.id, {
              x: compX,
              y: GROUND_Y,
              facing: idx === 1 ? -1 : 1,
              scale: 1.05,
              timeSec: timeSec + idx * 0.7,
              actionProgress: compAction,
              rank: comp.rank,
            });
          });

          // Draw Hero front-and-center
          drawHeroSprite(ctx, heroClassId, {
            x: 415 + heroXOffset,
            y: GROUND_Y,
            facing: 1,
            scale: 1.18,
            timeSec,
            attackProgress: activeAttackProg,
            hurtProgress: 0,
            walkPhase: 0,
            victory: heroVictory,
            skills,
          });

          // Update & draw sparks
          for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.life += dtSec;
            if (s.life >= s.maxLife) {
              sparks.splice(i, 1);
              continue;
            }
            s.x += s.vx * dtSec;
            s.y += s.vy * dtSec;
            s.vy += 90 * dtSec;
            const alpha = Math.max(0, 1 - s.life / s.maxLife);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size * alpha, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // Floating reaction callout above Hero
          if (pulse && pulseAge < 1.25) {
            const t = pulseAge / 1.25;
            const yFloat = GROUND_Y - 128 - t * 24;
            const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.55) / 0.7);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = '800 14px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#090D16';
            ctx.fillText(pulse.label, 416, yFloat + 1.5);
            ctx.fillStyle = ROLE_FX_HEX[pulse.role];
            ctx.fillText(pulse.label, 415, yFloat);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [biomeFilter, companions, heroClassId, skills]);

  return (
    <div className="rounded-xl border border-amber-400/30 bg-[#0B0F18] overflow-hidden shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
      {/* Live Animated Hero & Companion Staging Canvas */}
      <div className={`relative w-full overflow-hidden ${compact ? 'h-[126px]' : 'h-[155px] sm:h-[186px]'}`}>
        <canvas
          ref={canvasRef}
          className="w-full h-full block object-cover"
          aria-label={`${heroName} Battle Preparation Stage`}
        />

        {/* Top-Left Hero Title & Build Archetype */}
        <div className="pointer-events-none absolute top-2.5 left-3 flex flex-col">
          <span className="font-display text-sm sm:text-base font-bold text-slate-50 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] leading-tight">
            {heroName}
          </span>
          <span className="text-[10px] font-mono text-amber-300/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            {buildTitle} · Round {stage} Staging
          </span>
        </div>

        {/* Top-Right Compact Combat Stat Readout (Zero-Pill Clean Bar) */}
        <div className="pointer-events-none absolute top-2.5 right-3 flex items-center gap-2.5 px-2.5 py-1 rounded-md bg-[#090D16]/82 border border-white/12 text-[11px] font-mono tabular-nums backdrop-blur-xs">
          <span className="text-rose-300 font-bold">HP {stats.maxHp}</span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">ATK {stats.atk}</span>
          <span className="text-slate-600">·</span>
          <span className="text-sky-300 font-bold">ARM {stats.def}</span>
          <span className="text-slate-600 hidden sm:inline">·</span>
          <span className="text-emerald-300 font-bold hidden sm:inline">PWR {stats.powerRating}</span>
        </div>

        {/* Bottom-Left Equipped Stance / Ultimate / Companion quick tags */}
        <div className="pointer-events-none absolute bottom-2 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
          <div className="flex items-center gap-2.5 text-slate-200 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            <span className={prepDef ? 'text-sky-300 font-semibold' : 'text-slate-400'}>
              Prep: {prepDef ? prepDef.name : 'None'}
            </span>
            <span className="text-slate-600">·</span>
            <span className={ultDef ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
              Ult: {ultDef ? ultDef.name : 'None'}
            </span>
            {companions.length > 0 && (
              <>
                <span className="text-slate-600 hidden sm:inline">·</span>
                <span className="text-emerald-300 font-semibold hidden sm:inline">
                  {companions.map((c) => `${COMPANION_CATALOG[c.id].name} R${c.rank}`).join(', ')}
                </span>
              </>
            )}
          </div>
          <span className="text-slate-300/90 hidden md:inline drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            Equip cards below to test animations & turn loop
          </span>
        </div>
      </div>

      {/* Live 5-Turn Auto-Cast Combat Tempo Strip */}
      {showTimeline && (
        <div className="px-3 py-2 bg-[#0E1420] border-t border-white/10 flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-amber-300 shrink-0">
            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Turn Flow</span>
          </div>
          <div className="flex-1 grid grid-cols-3 sm:grid-cols-6 gap-1.5 min-w-0">
            {timelineBeats.slice(0, 6).map((beat, idx) => {
              const tone =
                beat.role === 'prep'
                  ? 'border-sky-400/50 bg-sky-950/40 text-sky-200'
                  : beat.ultFires
                    ? 'border-amber-400/80 bg-amber-950/45 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.2)]'
                    : beat.role === 'active'
                      ? 'border-rose-400/45 bg-rose-950/35 text-rose-100'
                      : 'border-slate-700/70 bg-slate-900/60 text-slate-400';
              return (
                <div
                  key={`${beat.turn}-${idx}`}
                  className={`rounded-md border px-2 py-1 min-w-0 transition-colors ${tone}`}
                >
                  <div className="flex items-center justify-between gap-1 text-[9px] font-mono font-bold">
                    <span className="inline-flex items-center gap-0.5">
                      {beat.turn === 'PREP' ? (
                        <Shield className="w-2.5 h-2.5 text-sky-300" />
                      ) : beat.ultFires ? (
                        <Flame className="w-2.5 h-2.5 text-amber-300" />
                      ) : (
                        <Swords className="w-2.5 h-2.5 text-rose-300" />
                      )}
                      {beat.turn === 'PREP' ? 'PREP' : `T${beat.turn}`}
                    </span>
                    {beat.ultFires ? (
                      <span className="text-amber-300 font-extrabold inline-flex items-center gap-0.5">
                        <Sparkles className="w-2.5 h-2.5" />
                        ULT!
                      </span>
                    ) : beat.turn !== 'PREP' ? (
                      <span className="text-slate-400 tabular-nums">{beat.manaAfter}m</span>
                    ) : null}
                  </div>
                  <div className="text-[10px] font-semibold truncate leading-tight mt-0.5">
                    {beat.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
