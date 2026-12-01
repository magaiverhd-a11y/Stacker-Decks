import { useEffect, useRef, useState } from 'react';
import { FastForward, Shield } from 'lucide-react';
import {
  ARENA_BACKDROP_IMAGE,
  BIOME_FILTERS,
  SCENE_WILDERNESS_HUNT,
} from '../client/assets';
import { useLayoutMode } from '../client/layoutMode';
import { soundFx } from '../client/sound';
import {
  drawArenaBrazier,
  drawCompanionSprite,
  drawHeroSprite,
  drawMonsterSprite,
  drawPixelCrown,
  drawPixelVictoryPillar,
} from '../client/spriteRenderer';
import {
  COMPANION_CATALOG,
  getActiveSynergiesAndCombos,
  SKILL_CATALOG,
} from '../shared/gameData';
import { CombatEvent, CombatReplay, HeroClassId } from '../shared/gameTypes';
import { BuildPathInline } from './AffinityIcons';

interface CombatStageCanvasProps {
  replay: CombatReplay;
  compact?: boolean;
  viewerPlayerId?: string;
  onFinished?: () => void;
}

interface CastLaunchFx {
  x: number;
  y: number;
  facing: 1 | -1;
  startMs: number;
  durationMs: number;
  kind:
    | 'fire_cast'
    | 'frost_cast'
    | 'storm_cast'
    | 'venom_cast'
    | 'shadow_cast'
    | 'radiant_cast'
    | 'arrow_cast';
}

interface SkillVisualFx {
  kind:
    | 'ember_pillar'
    | 'fireball_explosion'
    | 'melee_slash'
    | 'claw_rend'
    | 'arrow_impact'
    | 'shadow_rift'
    | 'radiant_pillar'
    | 'lightning_strike'
    | 'phantom_x'
    | 'bulwark_slam'
    | 'frost_spikes'
    | 'thorns_burst'
    | 'venom_cloud'
    | 'heal_spiral'
    | 'crit_starburst'
    | 'execute_slash';
  x: number;
  y: number;
  facing: 1 | -1;
  startMs: number;
  durationMs: number;
  accent?: string;
}

interface ParticleFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  isBlood?: boolean;
  shiny?: boolean;
}

interface BloodStain {
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
}

interface FloatingTextFx {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  startMs: number;
  durationMs: number;
}

interface GhostCloneFx {
  classId: HeroClassId;
  x: number;
  y: number;
  facing: 1 | -1;
  attackProgress: number;
  startMs: number;
  durationMs: number;
}

const LOGICAL_W = 860;
const LOGICAL_H = 385;
const GROUND_Y = 318;
const LEFT_BASE_X = 215;
const RIGHT_BASE_X = 645;

// PvE stays snappy below the cards; 1v1 Arena duels run deliberately slower so every attack, skill, and combo is crystal clear
const PVE_BASE_PLAYBACK_RATE = 0.92;
const PVP_BASE_PLAYBACK_RATE = 0.52;

export function CombatStageCanvas({
  replay,
  compact = false,
  viewerPlayerId,
  onFinished,
}: CombatStageCanvasProps) {
  const { isPhone } = useLayoutMode();
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [leftHp, setLeftHp] = useState(replay.left.maxHp);
  const [rightHp, setRightHp] = useState(replay.right.maxHp);
  const [leftShield, setLeftShield] = useState(0);
  const [rightShield, setRightShield] = useState(0);
  const [leftMana, setLeftMana] = useState(0);
  const [rightMana, setRightMana] = useState(0);
  const [logLines, setLogLines] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  const animRef = useRef({
    simTimeMs: 0,
    nextEventIdx: 0,
    nextAllowedRealMs: 0,
    done: false,
    leftX: LEFT_BASE_X,
    rightX: RIGHT_BASE_X,
    leftHp: replay.left.maxHp,
    rightHp: replay.right.maxHp,
    leftShield: 0,
    rightShield: 0,
    leftAttackEndMs: 0,
    leftAttackStartMs: 0,
    rightAttackEndMs: 0,
    rightAttackStartMs: 0,
    leftCompStartMs: 0,
    leftCompEndMs: 0,
    rightCompStartMs: 0,
    rightCompEndMs: 0,
    leftHurtEndMs: 0,
    rightHurtEndMs: 0,
    leftDashTargetX: LEFT_BASE_X,
    rightDashTargetX: RIGHT_BASE_X,
    leftDodgeEndMs: 0,
    rightDodgeEndMs: 0,
    activeActorSide: null as 'left' | 'right' | null,
    activeActorEndMs: 0,
    koSide: null as 'left' | 'right' | null,
    koStartMs: 0,
    victoryStartMs: 0,
    shakeEndMs: 0,
    shakeMag: 5,
    flashEndMs: 0,
    flashColor: 'rgba(255,255,255,0.2)',
    bannerText: null as string | null,
    bannerTone: 'gold' as 'gold' | 'left' | 'right',
    bannerEndMs: 0,
    castLaunches: [] as CastLaunchFx[],
    skillFx: [] as SkillVisualFx[],
    particles: [] as ParticleFx[],
    bloodStains: [] as BloodStain[],
    ghosts: [] as GhostCloneFx[],
    texts: [] as FloatingTextFx[],
  });

  const backdropUrl =
    replay.mode === 'pvp' ? ARENA_BACKDROP_IMAGE : SCENE_WILDERNESS_HUNT;
  const biomeFilter =
    replay.mode === 'pve' && replay.biomeHue
      ? BIOME_FILTERS[replay.biomeHue]?.filter ?? 'none'
      : 'brightness(0.84) contrast(1.08)';

  useEffect(() => {
    const img = new Image();
    img.src = backdropUrl;
    img.onload = () => {
      bgImgRef.current = img;
    };
  }, [backdropUrl]);

  useEffect(() => {
    const isPvp = replay.mode === 'pvp';
    const state = animRef.current;
    state.simTimeMs = 0;
    state.nextEventIdx = 0;
    state.nextAllowedRealMs = performance.now() + (isPvp ? 550 : 120);
    state.done = false;
    state.leftX = LEFT_BASE_X;
    state.rightX = RIGHT_BASE_X;
    state.leftHp = replay.left.maxHp;
    state.rightHp = replay.right.maxHp;
    state.leftShield = 0;
    state.rightShield = 0;
    state.leftAttackEndMs = 0;
    state.leftAttackStartMs = 0;
    state.rightAttackEndMs = 0;
    state.rightAttackStartMs = 0;
    state.leftCompStartMs = 0;
    state.leftCompEndMs = 0;
    state.rightCompStartMs = 0;
    state.rightCompEndMs = 0;
    state.leftHurtEndMs = 0;
    state.rightHurtEndMs = 0;
    state.leftDashTargetX = LEFT_BASE_X;
    state.rightDashTargetX = RIGHT_BASE_X;
    state.leftDodgeEndMs = 0;
    state.rightDodgeEndMs = 0;
    state.activeActorSide = null;
    state.activeActorEndMs = 0;
    state.koSide = null;
    state.koStartMs = 0;
    state.victoryStartMs = 0;
    state.shakeEndMs = 0;
    state.flashEndMs = 0;
    state.bannerText = isPvp ? `${replay.left.name} vs ${replay.right.name}` : null;
    state.bannerTone = 'gold';
    state.bannerEndMs = isPvp ? performance.now() + 900 : 0;
    state.castLaunches = [];
    state.skillFx = [];
    state.particles = [];
    state.bloodStains = [];
    state.ghosts = [];
    state.texts = [];

    setLeftHp(replay.left.maxHp);
    setRightHp(replay.right.maxHp);
    setLeftShield(0);
    setRightShield(0);
    setLeftMana(0);
    setRightMana(0);
    setLogLines([`${replay.left.name} faces ${replay.right.name}!`]);
    setFinished(false);

    let rafId = 0;
    let fanfareTimer: ReturnType<typeof setTimeout> | null = null;
    let lastTs = performance.now();

    const viewerSide: 'left' | 'right' | null = viewerPlayerId
      ? replay.left.id === viewerPlayerId
        ? 'left'
        : replay.right.id === viewerPlayerId
          ? 'right'
          : null
      : 'left';
    const isSpectating = Boolean(viewerPlayerId && viewerSide === null);
    const isViewerWinner = viewerSide !== null ? replay.winnerSide === viewerSide : true;

    function spawnSparks(cx: number, cy: number, color: string, count: number, shiny = true) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 230;
        state.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 70,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.45,
          color,
          size: 2.2 + Math.random() * 3.8,
          shiny,
        });
      }
    }

    function spawnBloodSpray(
      cx: number,
      cy: number,
      awayDir: 1 | -1,
      intensity: 'normal' | 'heavy' | 'ko'
    ) {
      const count = intensity === 'ko' ? 38 : intensity === 'heavy' ? 24 : 13;
      const reds = ['#7f1d1d', '#991b1b', '#dc2626', '#ef4444'];
      for (let i = 0; i < count; i++) {
        // Directional spray cone bursting away from the strike
        const spread = (Math.random() - 0.35) * 1.35;
        const speedMult = intensity === 'ko' ? 270 : intensity === 'heavy' ? 230 : 175;
        const spd = 75 + Math.random() * speedMult;
        const vx = awayDir * Math.cos(spread) * spd + (Math.random() - 0.5) * 65;
        const vy = -Math.abs(Math.sin(spread)) * spd - 45 - Math.random() * 80;
        state.particles.push({
          x: cx + (Math.random() - 0.5) * 14,
          y: cy + (Math.random() - 0.5) * 18,
          vx,
          vy,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.45,
          color: reds[Math.floor(Math.random() * reds.length)],
          size: intensity === 'ko' ? 3.5 + Math.random() * 4.5 : 2.5 + Math.random() * 3.6,
          isBlood: true,
        });
      }
    }

    function triggerEvent(ev: CombatEvent, nowMs: number) {
      const prevTargetHp = ev.targetSide === 'left' ? state.leftHp : state.rightHp;
      const nextTargetHp = ev.targetSide === 'left' ? ev.leftHp : ev.rightHp;
      const fleshDamageTaken = Math.max(0, prevTargetHp - nextTargetHp);

      state.leftHp = ev.leftHp;
      state.rightHp = ev.rightHp;
      state.leftShield = ev.leftShield;
      state.rightShield = ev.rightShield;
      setLeftHp(ev.leftHp);
      setRightHp(ev.rightHp);
      setLeftShield(ev.leftShield);
      setRightShield(ev.rightShield);
      setLeftMana(ev.leftMana);
      setRightMana(ev.rightMana);
      setLogLines((prev) => [ev.note, ...prev].slice(0, 4));

      if (ev.type === 'ko') {
        const koX = ev.targetSide === 'left' ? LEFT_BASE_X : RIGHT_BASE_X;
        const winX = ev.actorSide === 'left' ? LEFT_BASE_X : RIGHT_BASE_X;
        const awayDir: 1 | -1 = ev.targetSide === 'left' ? -1 : 1;
        spawnBloodSpray(koX, GROUND_Y - 56, awayDir, 'ko');
        spawnSparks(koX, GROUND_Y - 56, '#fde047', 26, true);
        spawnSparks(winX, GROUND_Y - 72, '#fef08a', isPvp ? 38 : 22, true);
        spawnSparks(winX, GROUND_Y - 72, '#f59e0b', isPvp ? 28 : 14, true);

        state.skillFx.push({
          kind: 'bulwark_slam',
          x: koX,
          y: GROUND_Y,
          facing: awayDir,
          startMs: nowMs,
          durationMs: 780,
        });
        state.flashEndMs = nowMs + (isPvp ? 320 : 180);
        state.flashColor =
          isSpectating || isViewerWinner
            ? 'rgba(254, 240, 138, 0.34)'
            : 'rgba(220, 38, 38, 0.28)';
        state.shakeEndMs = nowMs + (isPvp ? 440 : 300);
        state.shakeMag = isPvp ? 11 : 8;
        state.koSide = ev.targetSide;
        state.koStartMs = nowMs;
        state.victoryStartMs = nowMs;
        state.bannerEndMs = 0;
        state.done = true;
        setFinished(true);

        soundFx.koImpact();
        fanfareTimer = setTimeout(() => {
          if (isPvp) {
            if (isSpectating || isViewerWinner) soundFx.pvpVictory();
            else soundFx.defeat();
          } else if (isViewerWinner) {
            soundFx.victory();
          } else {
            soundFx.defeat();
          }
        }, 170);

        onFinishedRef.current?.();
        return;
      }

      if (ev.type === 'fatigue') {
        state.leftHurtEndMs = nowMs + 360;
        state.rightHurtEndMs = nowMs + 360;
        state.shakeEndMs = nowMs + 240;
        state.shakeMag = 5;
        spawnBloodSpray(LEFT_BASE_X, GROUND_Y - 58, -1, 'normal');
        spawnBloodSpray(RIGHT_BASE_X, GROUND_Y - 58, 1, 'normal');
        state.texts.push(
          {
            x: LEFT_BASE_X,
            y: GROUND_Y - 122,
            text: `-${ev.damage}`,
            color: '#fb7185',
            size: 20,
            startMs: nowMs,
            durationMs: 1100,
          },
          {
            x: RIGHT_BASE_X,
            y: GROUND_Y - 122,
            text: `-${ev.damage}`,
            color: '#fb7185',
            size: 20,
            startMs: nowMs,
            durationMs: 1100,
          }
        );
        soundFx.hit();
        return;
      }

      const actorSnap = ev.actorSide === 'left' ? replay.left : replay.right;
      const actorBaseX = ev.actorSide === 'left' ? LEFT_BASE_X : RIGHT_BASE_X;
      const targetBaseX = ev.targetSide === 'left' ? LEFT_BASE_X : RIGHT_BASE_X;
      const actorFacing: 1 | -1 = ev.actorSide === 'left' ? 1 : -1;
      const awayDir: 1 | -1 = ev.targetSide === 'left' ? -1 : 1;

      if (ev.skillLabel) {
        state.bannerText = isPvp
          ? `${actorSnap.name} · ${ev.skillLabel}${ev.damage > 0 ? ` (-${ev.damage})` : ''}`
          : ev.skillLabel;
        state.bannerTone =
          ev.type === 'ultimate' || ev.type === 'combo'
            ? 'gold'
            : ev.actorSide === 'left'
              ? 'left'
              : 'right';
        state.bannerEndMs = nowMs + (isPvp ? 1650 : 1350);
      } else if (isPvp) {
        const moveLabel =
          ev.type === 'crit'
            ? `Critical Strike (-${ev.damage})`
            : ev.type === 'burn'
              ? `Burn Tick (-${ev.damage})`
              : ev.type === 'poison'
                ? `Venom Tick (-${ev.damage})`
                : ev.damage > 0
                  ? `Attack (-${ev.damage})`
                  : ev.healGained
                    ? `Heal (+${ev.healGained} HP)`
                    : ev.shieldGained
                      ? `Shield (+${ev.shieldGained})`
                      : 'Action';
        state.bannerText = `${actorSnap.name} · ${moveLabel}`;
        state.bannerTone = ev.actorSide === 'left' ? 'left' : 'right';
        state.bannerEndMs = nowMs + 1250;
      }

      if (isPvp) {
        state.activeActorSide = ev.actorSide;
        state.activeActorEndMs = nowMs + (isPvp ? 880 / speedRef.current : 560);
      }

      // Companion Action Pulse (triggers companion sprite animation instead of hero swing)
      if (ev.type === 'companion') {
        const cDur = (isPvp ? 720 : 520) / speedRef.current;
        if (ev.actorSide === 'left') {
          state.leftCompStartMs = nowMs;
          state.leftCompEndMs = nowMs + cDur;
        } else {
          state.rightCompStartMs = nowMs;
          state.rightCompEndMs = nowMs + cDur;
        }
      }

      // Self-buffs (Shield / Heal — including Sun Sprite)
      if (ev.actorSide === ev.targetSide) {
        if (ev.shieldGained) {
          spawnSparks(actorBaseX, GROUND_Y - 55, '#7dd3fc', 20, true);
          state.texts.push({
            x: actorBaseX,
            y: GROUND_Y - 130,
            text: `+${ev.shieldGained} SHIELD`,
            color: '#7dd3fc',
            size: 17,
            startMs: nowMs,
            durationMs: isPvp ? 1450 : 1150,
          });
        }
        if (ev.healGained) {
          state.skillFx.push({
            kind: 'heal_spiral',
            x: actorBaseX,
            y: GROUND_Y,
            facing: actorFacing,
            startMs: nowMs,
            durationMs: isPvp ? 920 : 750,
          });
          spawnSparks(actorBaseX, GROUND_Y - 55, '#34d399', 18, true);
          state.texts.push({
            x: actorBaseX,
            y: GROUND_Y - 152,
            text: `+${ev.healGained} HP`,
            color: '#34d399',
            size: 19,
            startMs: nowMs,
            durationMs: isPvp ? 1450 : 1150,
          });
        }
        soundFx.passive();
        return;
      }

      // Deliberate movement glide (940ms in 1v1 PvP so every lunge, swing, and recoil is clearly readable)
      const isRanged =
        actorSnap.classId === 'pyromancer' ||
        actorSnap.classId === 'warden' ||
        actorSnap.classId === 'necromancer' ||
        ev.fxTag === 'fire' ||
        ev.fxTag === 'frost' ||
        ev.fxTag === 'storm' ||
        ev.fxTag === 'venom' ||
        ev.fxTag === 'shadow' ||
        ev.fxTag === 'radiant' ||
        ev.fxTag === 'artificer' ||
        ev.fxTag === 'occultist' ||
        ev.fxTag === 'beastmaster' ||
        ev.fxTag === 'cursed_iron' ||
        ev.fxTag === 'venomous_flurry' ||
        ev.fxTag === 'clockwork_overdrive' ||
        ev.fxTag === 'reapers_verdict' ||
        ev.fxTag === 'plague_hound' ||
        ev.fxTag === 'forbidden_reliquary' ||
        ev.fxTag === 'runeforged_bastion' ||
        ev.fxTag === 'relic_bound_familiar';

      const launchOriginX =
        actorBaseX + (ev.type === 'companion' ? -actorFacing * 50 : actorFacing * 34);
      const launchOriginY = GROUND_Y - (ev.type === 'companion' ? 40 : 66);

      function spawnLaunch(kind: CastLaunchFx['kind'], delayMs = 35) {
        state.castLaunches.push({
          x: launchOriginX,
          y: launchOriginY,
          facing: actorFacing,
          startMs: nowMs + delayMs,
          durationMs: 240,
          kind,
        });
      }

      if (ev.type !== 'burn' && ev.type !== 'poison' && ev.type !== 'companion') {
        const dur = (isPvp ? 940 : 740) / speedRef.current;
        if (ev.actorSide === 'left') {
          state.leftAttackStartMs = nowMs;
          state.leftAttackEndMs = nowMs + dur;
          state.leftDashTargetX = isRanged ? LEFT_BASE_X + 34 : RIGHT_BASE_X - 102;
        } else {
          state.rightAttackStartMs = nowMs;
          state.rightAttackEndMs = nowMs + dur;
          state.rightDashTargetX = isRanged ? RIGHT_BASE_X - 34 : LEFT_BASE_X + 102;
        }

        // Shadowblade / Flurry / Executioner ghost afterimages
        if (
          actorSnap.classId !== 'monster' &&
          (actorSnap.classId === 'shadowblade' ||
            ev.fxTag === 'steel' ||
            ev.fxTag === 'flurry' ||
            ev.fxTag === 'executioner' ||
            ev.fxTag === 'razor_blitz' ||
            ev.fxTag === 'gilded_execution')
        ) {
          for (let g = 0; g < 2; g++) {
            const frac = g === 0 ? 0.32 : 0.65;
            state.ghosts.push({
              classId: actorSnap.classId as HeroClassId,
              x: actorBaseX + (targetBaseX - actorBaseX) * frac * (isRanged ? 0.25 : 0.85),
              y: GROUND_Y,
              facing: actorFacing,
              attackProgress: 0.45,
              startMs: nowMs + g * 75,
              durationMs: 420,
            });
          }
        }
      }

      // 100-Mana Class Ultimates (Launch Beat → Landing Detonation on Enemy)
      if (ev.type === 'ultimate') {
        if (actorSnap.classId === 'vanguard') {
          state.skillFx.push({
            kind: 'bulwark_slam',
            x: targetBaseX,
            y: GROUND_Y,
            facing: actorFacing,
            startMs: nowMs + 120,
            durationMs: 720,
          });
          state.skillFx.push({
            kind: 'melee_slash',
            x: targetBaseX,
            y: GROUND_Y - 58,
            facing: actorFacing,
            startMs: nowMs + 110,
            durationMs: 460,
            accent: '#fbbf24',
          });
          state.flashEndMs = nowMs + 190;
          state.flashColor = 'rgba(251, 191, 36, 0.26)';
        } else if (actorSnap.classId === 'shadowblade') {
          state.skillFx.push({
            kind: 'phantom_x',
            x: targetBaseX,
            y: GROUND_Y - 56,
            facing: actorFacing,
            startMs: nowMs + 110,
            durationMs: 650,
          });
          state.flashEndMs = nowMs + 180;
          state.flashColor = 'rgba(224, 242, 254, 0.24)';
        } else if (actorSnap.classId === 'pyromancer') {
          spawnLaunch('fire_cast', 25);
          state.skillFx.push({
            kind: 'fireball_explosion',
            x: targetBaseX,
            y: GROUND_Y - 56,
            facing: actorFacing,
            startMs: nowMs + 150,
            durationMs: 660,
          });
          state.skillFx.push({
            kind: 'ember_pillar',
            x: targetBaseX,
            y: GROUND_Y,
            facing: actorFacing,
            startMs: nowMs + 160,
            durationMs: 780,
          });
          state.flashEndMs = nowMs + 200;
          state.flashColor = 'rgba(249, 115, 22, 0.28)';
        } else if (actorSnap.classId === 'necromancer') {
          spawnLaunch('shadow_cast', 25);
          state.skillFx.push({
            kind: 'shadow_rift',
            x: targetBaseX,
            y: GROUND_Y - 58,
            facing: actorFacing,
            startMs: nowMs + 150,
            durationMs: 740,
          });
          state.flashEndMs = nowMs + 200;
          state.flashColor = 'rgba(168, 85, 247, 0.28)';
        } else if (actorSnap.classId === 'warden') {
          spawnLaunch('arrow_cast', 25);
          state.skillFx.push({
            kind: 'arrow_impact',
            x: targetBaseX,
            y: GROUND_Y - 58,
            facing: actorFacing,
            startMs: nowMs + 150,
            durationMs: 560,
          });
          state.skillFx.push({
            kind: 'arrow_impact',
            x: targetBaseX + awayDir * 14,
            y: GROUND_Y - 72,
            facing: actorFacing,
            startMs: nowMs + 210,
            durationMs: 520,
          });
          state.flashEndMs = nowMs + 170;
          state.flashColor = 'rgba(52, 211, 153, 0.22)';
        } else {
          state.skillFx.push({
            kind: 'execute_slash',
            x: targetBaseX,
            y: GROUND_Y - 56,
            facing: actorFacing,
            startMs: nowMs + 100,
            durationMs: 560,
          });
        }
      }

      // Opening Tactical Rock-Paper-Scissors Matchup Banner
      if (ev.type === 'matchup') {
        state.bannerText = ev.skillLabel ?? 'Tactical Counter Matchup';
        state.bannerTone = ev.actorSide;
        state.bannerEndMs = nowMs + 1450;
      }

      // 6 Build Paths & 15 Cross-Path Combos (Spell Leaving -> Impact Landing on Enemy)
      if (
        ev.type === 'thorns' ||
        ev.fxTag === 'thorns' ||
        ev.fxTag === 'spiked_tempest' ||
        ev.fxTag === 'cursed_iron' ||
        ev.fxTag === 'runeforged_bastion'
      ) {
        state.skillFx.push({
          kind: 'thorns_burst',
          x: actorBaseX,
          y: GROUND_Y - 52,
          facing: actorFacing,
          startMs: nowMs + 35,
          durationMs: 480,
        });
        if (ev.fxTag === 'spiked_tempest') {
          state.skillFx.push({
            kind: 'lightning_strike',
            x: targetBaseX,
            y: GROUND_Y,
            facing: actorFacing,
            startMs: nowMs + 95,
            durationMs: 460,
            accent: '#fde047',
          });
        } else if (ev.fxTag === 'cursed_iron') {
          state.skillFx.push({
            kind: 'shadow_rift',
            x: targetBaseX,
            y: GROUND_Y - 56,
            facing: actorFacing,
            startMs: nowMs + 95,
            durationMs: 520,
          });
        }
      } else if (ev.fxTag === 'juggernaut' || ev.fxTag === 'juggernaut_cleave') {
        state.skillFx.push({
          kind: 'bulwark_slam',
          x: targetBaseX,
          y: GROUND_Y,
          facing: actorFacing,
          startMs: nowMs + 110,
          durationMs: 620,
        });
        if (ev.fxTag === 'juggernaut_cleave') {
          state.skillFx.push({
            kind: 'execute_slash',
            x: targetBaseX,
            y: GROUND_Y - 58,
            facing: actorFacing,
            startMs: nowMs + 130,
            durationMs: 520,
          });
        }
        state.flashEndMs = nowMs + 150;
        state.flashColor = 'rgba(56, 189, 248, 0.22)';
      } else if (
        ev.fxTag === 'flurry' ||
        ev.fxTag === 'storm' ||
        ev.fxTag === 'razor_blitz' ||
        ev.fxTag === 'clockwork_overdrive'
      ) {
        spawnLaunch('storm_cast', 20);
        state.skillFx.push({
          kind: 'lightning_strike',
          x: targetBaseX,
          y: GROUND_Y,
          facing: actorFacing,
          startMs: nowMs + 115,
          durationMs: 480,
          accent: ev.fxTag === 'clockwork_overdrive' ? '#fbbf24' : '#fde047',
        });
        if (ev.fxTag === 'razor_blitz') {
          state.skillFx.push({
            kind: 'phantom_x',
            x: targetBaseX,
            y: GROUND_Y - 58,
            facing: actorFacing,
            startMs: nowMs + 130,
            durationMs: 520,
          });
        }
        state.flashEndMs = nowMs + 150;
        state.flashColor = 'rgba(250, 204, 21, 0.22)';
      } else if (
        ev.fxTag === 'executioner' ||
        ev.fxTag === 'gilded_execution' ||
        ev.fxTag === 'reapers_verdict'
      ) {
        state.skillFx.push({
          kind: 'execute_slash',
          x: targetBaseX,
          y: GROUND_Y - 58,
          facing: actorFacing,
          startMs: nowMs + 95,
          durationMs: 560,
        });
        if (ev.fxTag === 'reapers_verdict') {
          state.skillFx.push({
            kind: 'shadow_rift',
            x: targetBaseX,
            y: GROUND_Y - 56,
            facing: actorFacing,
            startMs: nowMs + 130,
            durationMs: 560,
          });
        }
        state.flashEndMs = nowMs + 160;
        state.flashColor = 'rgba(244, 63, 94, 0.24)';
      } else if (
        ev.fxTag === 'beastmaster' ||
        ev.fxTag === 'guardian_pack' ||
        ev.fxTag === 'frenzied_hunt' ||
        ev.fxTag === 'predators_mark' ||
        ev.fxTag === 'relic_bound_familiar' ||
        ev.fxTag === 'plague_hound'
      ) {
        state.skillFx.push({
          kind: 'claw_rend',
          x: targetBaseX,
          y: GROUND_Y - 58,
          facing: actorFacing,
          startMs: nowMs + 95,
          durationMs: 520,
        });
        if (ev.fxTag === 'plague_hound') {
          state.skillFx.push({
            kind: 'venom_cloud',
            x: targetBaseX,
            y: GROUND_Y,
            facing: actorFacing,
            startMs: nowMs + 125,
            durationMs: 560,
          });
        } else if (ev.fxTag === 'relic_bound_familiar') {
          state.skillFx.push({
            kind: 'radiant_pillar',
            x: targetBaseX,
            y: GROUND_Y,
            facing: actorFacing,
            startMs: nowMs + 125,
            durationMs: 580,
          });
        }
      } else if (ev.fxTag === 'artificer' || ev.fxTag === 'forbidden_reliquary') {
        spawnLaunch('radiant_cast', 25);
        state.skillFx.push({
          kind: 'radiant_pillar',
          x: targetBaseX,
          y: GROUND_Y,
          facing: actorFacing,
          startMs: nowMs + 140,
          durationMs: 640,
        });
        if (ev.fxTag === 'forbidden_reliquary') {
          state.skillFx.push({
            kind: 'shadow_rift',
            x: targetBaseX,
            y: GROUND_Y - 56,
            facing: actorFacing,
            startMs: nowMs + 165,
            durationMs: 600,
          });
        }
        state.flashEndMs = nowMs + 175;
        state.flashColor = 'rgba(251, 191, 36, 0.26)';
      } else if (
        ev.fxTag === 'occultist' ||
        ev.fxTag === 'shadow' ||
        ev.fxTag === 'venomous_flurry' ||
        ev.type === 'poison'
      ) {
        if (ev.type !== 'poison') spawnLaunch('shadow_cast', 25);
        state.skillFx.push({
          kind: ev.type === 'poison' ? 'venom_cloud' : 'shadow_rift',
          x: targetBaseX,
          y: ev.type === 'poison' ? GROUND_Y : GROUND_Y - 56,
          facing: actorFacing,
          startMs: nowMs + (ev.type === 'poison' ? 35 : 140),
          durationMs: 600,
        });
        if (ev.fxTag === 'venomous_flurry') {
          state.skillFx.push({
            kind: 'lightning_strike',
            x: targetBaseX,
            y: GROUND_Y,
            facing: actorFacing,
            startMs: nowMs + 130,
            durationMs: 480,
            accent: '#a855f7',
          });
        }
      } else if (ev.fxTag === 'frost') {
        spawnLaunch('frost_cast', 25);
        state.skillFx.push({
          kind: 'frost_spikes',
          x: targetBaseX,
          y: GROUND_Y,
          facing: actorFacing,
          startMs: nowMs + 140,
          durationMs: 650,
        });
      } else if (ev.fxTag === 'fire' && (ev.type === 'active_skill' || ev.type === 'companion')) {
        spawnLaunch('fire_cast', 25);
        state.skillFx.push({
          kind: 'fireball_explosion',
          x: targetBaseX,
          y: GROUND_Y - 56,
          facing: actorFacing,
          startMs: nowMs + 150,
          durationMs: 620,
        });
        state.skillFx.push({
          kind: 'ember_pillar',
          x: targetBaseX,
          y: GROUND_Y,
          facing: actorFacing,
          startMs: nowMs + 175,
          durationMs: 540,
        });
      } else if (ev.fxTag === 'radiant') {
        spawnLaunch('radiant_cast', 25);
        state.skillFx.push({
          kind: 'radiant_pillar',
          x: targetBaseX,
          y: GROUND_Y,
          facing: actorFacing,
          startMs: nowMs + 145,
          durationMs: 660,
        });
      } else if (ev.type === 'burn') {
        state.skillFx.push({
          kind: 'fireball_explosion',
          x: targetBaseX,
          y: GROUND_Y - 54,
          facing: actorFacing,
          startMs: nowMs + 20,
          durationMs: 460,
        });
      }

      // Basic Attacks: Crisp "Spell Leaving → Landing Explosion" for Ranged, and Direct Slash / Claw Marks ON Enemy for Melee!
      if (ev.type === 'attack' || ev.type === 'crit') {
        if (actorSnap.classId === 'pyromancer') {
          spawnLaunch('fire_cast', 35);
          state.skillFx.push({
            kind: 'fireball_explosion',
            x: targetBaseX,
            y: GROUND_Y - 56,
            facing: actorFacing,
            startMs: nowMs + 165,
            durationMs: ev.type === 'crit' ? 600 : 480,
          });
        } else if (actorSnap.classId === 'warden') {
          spawnLaunch('arrow_cast', 35);
          state.skillFx.push({
            kind: 'arrow_impact',
            x: targetBaseX,
            y: GROUND_Y - 58,
            facing: actorFacing,
            startMs: nowMs + 155,
            durationMs: ev.type === 'crit' ? 540 : 440,
          });
        } else if (actorSnap.classId === 'necromancer') {
          spawnLaunch('shadow_cast', 35);
          state.skillFx.push({
            kind: 'shadow_rift',
            x: targetBaseX,
            y: GROUND_Y - 58,
            facing: actorFacing,
            startMs: nowMs + 160,
            durationMs: ev.type === 'crit' ? 580 : 460,
          });
        } else if (actorSnap.classId === 'monster') {
          state.skillFx.push({
            kind: 'claw_rend',
            x: targetBaseX,
            y: GROUND_Y - 58,
            facing: actorFacing,
            startMs: nowMs + 145,
            durationMs: 440,
          });
        } else {
          // Melee Champions (Vanguard & Shadowblade): Crisp slash marks directly across the enemy!
          const slashAccent =
            actorSnap.classId === 'vanguard'
              ? '#fbbf24'
              : ev.type === 'crit'
                ? '#fb7185'
                : '#38bdf8';
          state.skillFx.push({
            kind: ev.type === 'crit' && actorSnap.classId === 'shadowblade' ? 'phantom_x' : 'melee_slash',
            x: targetBaseX,
            y: GROUND_Y - 58,
            facing: actorFacing,
            startMs: nowMs + 145,
            durationMs: ev.type === 'crit' ? 480 : 400,
            accent: slashAccent,
          });
        }
      }

      // Impact Flash, Blood Spray & Shiny Hit Starbursts
      if (ev.damage > 0) {
        const hurtDur = isPvp ? 440 : 340;
        if (ev.targetSide === 'left') state.leftHurtEndMs = nowMs + hurtDur;
        else state.rightHurtEndMs = nowMs + hurtDur;

        const heavyHit =
          ev.type === 'crit' ||
          ev.type === 'ultimate' ||
          ev.type === 'combo' ||
          ev.type === 'active_skill';

        // Real Blood Spray when flesh HP is lost; Shiny Blue Shield Sparks if absorbed by Shield!
        if (fleshDamageTaken > 0) {
          spawnBloodSpray(
            targetBaseX,
            GROUND_Y - 56,
            awayDir,
            heavyHit ? 'heavy' : 'normal'
          );
        } else {
          spawnSparks(targetBaseX, GROUND_Y - 56, '#7dd3fc', 18, true);
        }

        // Shiny metallic/arcane sparks on top of impact
        const sparkColor =
          ev.fxTag === 'occultist' ||
          ev.fxTag === 'shadow' ||
          ev.fxTag === 'cursed_iron' ||
          ev.fxTag === 'reapers_verdict' ||
          ev.fxTag === 'venomous_flurry' ||
          ev.fxTag === 'forbidden_reliquary'
            ? '#c084fc'
            : ev.fxTag === 'artificer' ||
                ev.fxTag === 'radiant' ||
                ev.fxTag === 'gilded_execution' ||
                ev.fxTag === 'clockwork_overdrive' ||
                ev.fxTag === 'relic_bound_familiar'
              ? '#fbbf24'
              : ev.fxTag === 'juggernaut' ||
                  ev.fxTag === 'thorns' ||
                  ev.fxTag === 'frost' ||
                  ev.fxTag === 'runeforged_bastion'
                ? '#7dd3fc'
                : ev.fxTag === 'beastmaster' ||
                    ev.fxTag === 'guardian_pack' ||
                    ev.fxTag === 'frenzied_hunt' ||
                    ev.fxTag === 'plague_hound'
                  ? '#34d399'
                  : ev.fxTag === 'flurry' || ev.fxTag === 'spiked_tempest' || ev.fxTag === 'razor_blitz'
                    ? '#fde047'
                    : ev.fxTag === 'executioner' || ev.fxTag === 'juggernaut_cleave'
                      ? '#fb7185'
                      : ev.type === 'ultimate'
                        ? '#fbbf24'
                        : heavyHit
                          ? '#fef08a'
                          : '#f8fafc';

        spawnSparks(targetBaseX, GROUND_Y - 56, sparkColor, heavyHit ? 22 : 12, true);

        if (heavyHit) {
          state.skillFx.push({
            kind: 'crit_starburst',
            x: targetBaseX,
            y: GROUND_Y - 58,
            facing: actorFacing,
            startMs: nowMs + 130,
            durationMs: 420,
          });
          state.shakeEndMs = nowMs + 260;
          state.shakeMag = ev.type === 'ultimate' || ev.type === 'combo' ? 8 : 6;
        } else {
          state.shakeEndMs = nowMs + 130;
          state.shakeMag = 3;
        }

        const textColor =
          ev.type === 'thorns'
            ? '#7dd3fc'
            : ev.type === 'combo'
              ? '#f0abfc'
              : ev.type === 'ultimate'
                ? '#fbbf24'
                : ev.fxTag === 'occultist' || ev.fxTag === 'shadow' || ev.type === 'poison'
                  ? '#c084fc'
                  : ev.fxTag === 'artificer' || ev.fxTag === 'radiant'
                    ? '#fbbf24'
                    : ev.fxTag === 'beastmaster'
                      ? '#34d399'
                      : ev.fxTag === 'flurry' || ev.fxTag === 'storm'
                        ? '#fde047'
                        : ev.fxTag === 'juggernaut' || ev.fxTag === 'frost'
                          ? '#38bdf8'
                          : ev.type === 'crit'
                            ? '#fde047'
                            : '#f87171';

        const label =
          ev.type === 'thorns'
            ? `THORNS -${ev.damage}`
            : ev.type === 'combo'
              ? `COMBO -${ev.damage}`
              : ev.type === 'ultimate'
                ? `ULT -${ev.damage}`
                : ev.type === 'crit'
                  ? `CRIT -${ev.damage}`
                  : ev.type === 'burn'
                    ? `BURN -${ev.damage}`
                    : ev.type === 'poison'
                      ? `CURSE -${ev.damage}`
                      : `-${ev.damage}`;

        // Stagger vertical height if another popup is already active over this fighter
        const recentNearCount = state.texts.filter(
          (ft) => Math.abs(ft.x - targetBaseX) < 60 && nowMs - ft.startMs < 550
        ).length;
        state.texts.push({
          x: targetBaseX + (Math.random() * 24 - 12),
          y: GROUND_Y - 122 - recentNearCount * 26,
          text: label,
          color: textColor,
          size: ev.type === 'ultimate' || ev.type === 'combo' ? 25 : heavyHit ? 22 : 19,
          startMs: nowMs,
          durationMs: isPvp ? 1500 : 1180,
        });
      }

      if (ev.healGained) {
        state.skillFx.push({
          kind: 'heal_spiral',
          x: actorBaseX,
          y: GROUND_Y,
          facing: actorFacing,
          startMs: nowMs,
          durationMs: 650,
        });
        spawnSparks(actorBaseX, GROUND_Y - 56, '#34d399', 12, true);
        state.texts.push({
          x: actorBaseX,
          y: GROUND_Y - 144,
          text: `+${ev.healGained} HP`,
          color: '#34d399',
          size: 17,
          startMs: nowMs,
          durationMs: 1100,
        });
      }
      if (ev.shieldGained) {
        spawnSparks(actorBaseX, GROUND_Y - 56, '#7dd3fc', 14, true);
        state.texts.push({
          x: actorBaseX,
          y: GROUND_Y - 164,
          text: `+${ev.shieldGained} Shield`,
          color: '#7dd3fc',
          size: 16,
          startMs: nowMs,
          durationMs: 1100,
        });
      }

      if (ev.type === 'ultimate' || ev.type === 'combo') {
        soundFx.ultimate();
      } else if (ev.type === 'active_skill') {
        soundFx.passive();
      } else if (ev.type === 'crit') {
        soundFx.crit();
      } else {
        soundFx.hit();
      }
    }

    function frame(now: number) {
      const dtSec = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (!state.done) {
        const baseRate = isPvp ? PVP_BASE_PLAYBACK_RATE : PVE_BASE_PLAYBACK_RATE;
        const nextEv = replay.events[state.nextEventIdx];

        if (isPvp) {
          // Beat-by-beat 1v1 pacing: never pile multiple attacks/skills on the same frame
          if (nextEv) {
            if (state.simTimeMs < nextEv.timeMs) {
              state.simTimeMs = Math.min(
                nextEv.timeMs,
                state.simTimeMs + dtSec * 1000 * baseRate * speedRef.current
              );
            }
            if (state.simTimeMs >= nextEv.timeMs && now >= state.nextAllowedRealMs) {
              triggerEvent(nextEv, now);
              state.nextEventIdx += 1;
              const isBigCast =
                nextEv.type === 'ultimate' ||
                nextEv.type === 'combo' ||
                nextEv.type === 'active_skill';
              const isTick = nextEv.type === 'burn' || nextEv.type === 'poison';
              const minBeatMs =
                nextEv.type === 'ko'
                  ? 0
                  : isBigCast
                    ? 860
                    : isTick
                      ? 420
                      : 620;
              state.nextAllowedRealMs = now + minBeatMs / speedRef.current;
            }
          }
        } else {
          state.simTimeMs += dtSec * 1000 * baseRate * speedRef.current;
          while (
            state.nextEventIdx < replay.events.length &&
            replay.events[state.nextEventIdx].timeMs <= state.simTimeMs
          ) {
            triggerEvent(replay.events[state.nextEventIdx], now);
            state.nextEventIdx += 1;
          }
        }
      }

      // Ambient drifting golden arena embers (surges into celebratory golden shower on Victory!)
      if (state.done && state.victoryStartMs > 0) {
        const celebrative = isSpectating || isViewerWinner;
        if (Math.random() < (isPvp ? 0.62 : 0.34)) {
          const palette = celebrative
            ? ['#fef08a', '#fbbf24', '#f59e0b', '#ffffff', '#34d399']
            : ['#94a3b8', '#ef4444', '#7f1d1d'];
          state.particles.push({
            x: 30 + Math.random() * (LOGICAL_W - 60),
            y: -6,
            vx: (Math.random() - 0.5) * 44,
            vy: 38 + Math.random() * 58,
            life: 0,
            maxLife: 2.2 + Math.random() * 1.4,
            color: palette[Math.floor(Math.random() * palette.length)],
            size: celebrative ? 3 + Math.random() * 3.5 : 2.5 + Math.random() * 2,
            shiny: celebrative,
          });
        }
      } else if (Math.random() < 0.28) {
        state.particles.push({
          x: Math.random() * LOGICAL_W,
          y: LOGICAL_H - 12,
          vx: (Math.random() - 0.5) * 26,
          vy: -30 - Math.random() * 45,
          life: 0,
          maxLife: 1.8 + Math.random() * 1.4,
          color: '#fbbf24',
          size: 2.5 + Math.random() * 2,
          shiny: true,
        });
      }

      drawFrame(now, dtSec);
      rafId = requestAnimationFrame(frame);
    }

    function drawFrame(now: number, dtSec: number) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = LOGICAL_W * dpr;
      const targetH = LOGICAL_H * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      if (now < state.shakeEndMs) {
        const mag = ((state.shakeEndMs - now) / 260) * state.shakeMag;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // Backdrop
      ctx.fillStyle = '#0d1117';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      if (bgImgRef.current) {
        ctx.save();
        ctx.filter = biomeFilter;
        ctx.drawImage(bgImgRef.current, 0, 0, LOGICAL_W, LOGICAL_H);
        ctx.restore();
      }

      const vignette = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      vignette.addColorStop(0, 'rgba(13, 17, 23, 0.5)');
      vignette.addColorStop(0.55, 'rgba(13, 17, 23, 0.14)');
      vignette.addColorStop(1, 'rgba(13, 17, 23, 0.8)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Persistent Crimson Blood Splatters on Arena Floor
      for (const stain of state.bloodStains) {
        ctx.save();
        ctx.fillStyle = `rgba(127, 29, 29, ${stain.alpha})`;
        ctx.beginPath();
        ctx.ellipse(stain.x, stain.y, stain.rx, stain.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(185, 28, 28, ${stain.alpha * 0.55})`;
        ctx.beginPath();
        ctx.ellipse(stain.x - stain.rx * 0.2, stain.y - 0.5, stain.rx * 0.55, stain.ry * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const timeSec = now / 1000;

      // Dark-Fantasy Pixel Arena Braziers flanking 1v1 Colosseum
      if (isPvp) {
        const brazierCeleb = state.done && (isSpectating || isViewerWinner);
        drawArenaBrazier(ctx, 56, GROUND_Y + 6, timeSec, brazierCeleb);
        drawArenaBrazier(ctx, LOGICAL_W - 56, GROUND_Y + 6, timeSec, brazierCeleb);
      }

      // Golden Cathedral Victory Light Pillar descending onto the Victor
      if (state.done && state.victoryStartMs > 0) {
        const vicT = Math.min(1, (now - state.victoryStartMs) / 680);
        const winnerX = replay.winnerSide === 'left' ? LEFT_BASE_X : RIGHT_BASE_X;
        drawPixelVictoryPillar(ctx, winnerX, GROUND_Y, timeSec, vicT);
      }

      // Shadow Afterimage Ghost Clones
      state.ghosts = state.ghosts.filter((g) => now - g.startMs <= g.durationMs);
      for (const g of state.ghosts) {
        if (now < g.startMs) continue;
        const t = (now - g.startMs) / g.durationMs;
        drawHeroSprite(ctx, g.classId, {
          x: g.x,
          y: g.y,
          facing: g.facing,
          scale: 1.2,
          timeSec,
          attackProgress: g.attackProgress,
          hurtProgress: 0,
          ghostAlpha: (1 - t) * 0.42,
        });
      }

      // Compute weighted dash curve for melee fighters
      const leftAtkProg =
        now < state.leftAttackEndMs
          ? (now - state.leftAttackStartMs) /
            Math.max(1, state.leftAttackEndMs - state.leftAttackStartMs)
          : 0;
      const rightAtkProg =
        now < state.rightAttackEndMs
          ? (now - state.rightAttackStartMs) /
            Math.max(1, state.rightAttackEndMs - state.rightAttackStartMs)
          : 0;

      // Smooth, slow-feeling cubic ease-in-out glide with deliberate strike hold
      const smoothstep = (u: number) => u * u * (3 - 2 * u);
      const dashEase = (p: number) => {
        if (p <= 0) return 0;
        if (p < 0.36) return smoothstep(p / 0.36);
        if (p < 0.56) return 1;
        return Math.max(0, 1 - smoothstep((p - 0.56) / 0.44));
      };

      const leftDodge =
        now < state.leftDodgeEndMs
          ? -44 * Math.sin(((state.leftDodgeEndMs - now) / 460) * Math.PI)
          : 0;
      const rightDodge =
        now < state.rightDodgeEndMs
          ? 44 * Math.sin(((state.rightDodgeEndMs - now) / 460) * Math.PI)
          : 0;

      state.leftX =
        LEFT_BASE_X + (state.leftDashTargetX - LEFT_BASE_X) * dashEase(leftAtkProg) + leftDodge;
      state.rightX =
        RIGHT_BASE_X +
        (state.rightDashTargetX - RIGHT_BASE_X) * dashEase(rightAtkProg) +
        rightDodge;

      const leftHurt = now < state.leftHurtEndMs ? (state.leftHurtEndMs - now) / 340 : 0;
      const rightHurt = now < state.rightHurtEndMs ? (state.rightHurtEndMs - now) / 340 : 0;

      const leftKo =
        state.koSide === 'left' ? Math.min(1, (now - state.koStartMs) / 620) : 0;
      const rightKo =
        state.koSide === 'right' ? Math.min(1, (now - state.koStartMs) / 620) : 0;

      const leftCompProg =
        now < state.leftCompEndMs
          ? (now - state.leftCompStartMs) /
            Math.max(1, state.leftCompEndMs - state.leftCompStartMs)
          : 0;
      const rightCompProg =
        now < state.rightCompEndMs
          ? (now - state.rightCompStartMs) /
            Math.max(1, state.rightCompEndMs - state.rightCompStartMs)
          : 0;

      // Active Attacker Spotlight Ring in 1v1 so you immediately see who is acting
      if (isPvp && state.activeActorSide && now < state.activeActorEndMs && !state.done) {
        const spotX = state.activeActorSide === 'left' ? state.leftX : state.rightX;
        const spotColor =
          state.activeActorSide === 'left'
            ? 'rgba(52, 211, 153, 0.55)'
            : 'rgba(251, 113, 133, 0.55)';
        ctx.save();
        ctx.strokeStyle = spotColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(spotX, GROUND_Y + 4, 46, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Left Companion Familiar (or Spirit Wolf for Beastmaster path!)
      const leftComp =
        replay.left.companion ??
        (replay.left.skills?.some(
          (s) => s.id === 'beastmaster_passive' || s.id === 'beastmaster_active'
        )
          ? { id: 'iron_hound' as const, rank: 1 }
          : null);
      if (leftComp && leftKo < 0.8) {
        drawCompanionSprite(ctx, leftComp.id, {
          x: LEFT_BASE_X - 78,
          y: GROUND_Y + 4,
          facing: 1,
          scale: 1.05,
          timeSec,
          actionProgress: leftCompProg,
          rank: leftComp.rank,
        });
      }

      // Left Fighter
      if (replay.left.classId === 'monster') {
        drawMonsterSprite(ctx, replay.left.monsterArchetype ?? 'beast', {
          x: state.leftX,
          y: GROUND_Y,
          facing: 1,
          scale: 1.2,
          timeSec,
          attackProgress: leftAtkProg,
          hurtProgress: leftHurt,
          koProgress: leftKo,
        });
      } else {
        drawHeroSprite(ctx, replay.left.classId as HeroClassId, {
          x: state.leftX,
          y: GROUND_Y,
          facing: 1,
          scale: 1.22,
          timeSec,
          attackProgress: leftAtkProg,
          hurtProgress: leftHurt,
          koProgress: leftKo,
          victory: state.done && replay.winnerSide === 'left',
          shield: state.leftShield,
          skills: replay.left.skills,
        });
      }

      // Right Companion Familiar (or Spirit Wolf for Beastmaster path!)
      const rightComp =
        replay.right.companion ??
        (replay.right.skills?.some(
          (s) => s.id === 'beastmaster_passive' || s.id === 'beastmaster_active'
        )
          ? { id: 'iron_hound' as const, rank: 1 }
          : null);
      if (rightComp && rightKo < 0.8) {
        drawCompanionSprite(ctx, rightComp.id, {
          x: RIGHT_BASE_X + 78,
          y: GROUND_Y + 4,
          facing: -1,
          scale: 1.05,
          timeSec,
          actionProgress: rightCompProg,
          rank: rightComp.rank,
        });
      }

      // Right Fighter
      if (replay.right.classId === 'monster') {
        drawMonsterSprite(ctx, replay.right.monsterArchetype ?? 'beast', {
          x: state.rightX,
          y: GROUND_Y,
          facing: -1,
          scale: 1.22,
          timeSec,
          attackProgress: rightAtkProg,
          hurtProgress: rightHurt,
          koProgress: rightKo,
        });
      } else {
        drawHeroSprite(ctx, replay.right.classId as HeroClassId, {
          x: state.rightX,
          y: GROUND_Y,
          facing: -1,
          scale: 1.22,
          timeSec,
          attackProgress: rightAtkProg,
          hurtProgress: rightHurt,
          koProgress: rightKo,
          victory: state.done && replay.winnerSide === 'right',
          shield: state.rightShield,
          skills: replay.right.skills,
        });
      }

      // Descending Golden Pixel Crown hovering above the victorious champion
      if (state.done && state.victoryStartMs > 0) {
        const vicT = Math.min(1, (now - state.victoryStartMs) / 680);
        const winnerX = replay.winnerSide === 'left' ? LEFT_BASE_X : RIGHT_BASE_X;
        drawPixelCrown(ctx, winnerX, GROUND_Y - 144, timeSec, vicT, isPvp ? 1.15 : 0.95);
      }

      // Draw Beat 1: Spells / Arrows Leaving the Caster (crisp launch muzzle burst, no slow mid-screen drag)
      state.castLaunches = state.castLaunches.filter((c) => now - c.startMs <= c.durationMs);
      for (const c of state.castLaunches) {
        if (now < c.startMs) continue;
        const t = Math.min(1, (now - c.startMs) / c.durationMs);
        drawCastLaunch(ctx, c, t);
      }

      // Draw Beat 2: Landing Impact Slashes, Fireball Explosions & Skill Effects directly ON Enemy
      state.skillFx = state.skillFx.filter((fx) => now - fx.startMs <= fx.durationMs);
      for (const fx of state.skillFx) {
        if (now < fx.startMs) continue;
        const t = Math.min(1, (now - fx.startMs) / fx.durationMs);
        drawSkillVisual(ctx, fx, t);
      }

      // Update & Draw Pixel Blood Droplets + Crisp Pixel Sparks & Victory Confetti
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life += dtSec;
        pt.x += pt.vx * dtSec;
        pt.y += pt.vy * dtSec;
        if (pt.isBlood) {
          pt.vy += 580 * dtSec;
          if (pt.y >= GROUND_Y + 2) {
            if (state.bloodStains.length < 75) {
              state.bloodStains.push({
                x: pt.x,
                y: GROUND_Y + (Math.random() * 10 - 2),
                rx: pt.size * (1.8 + Math.random() * 1.4),
                ry: pt.size * (0.45 + Math.random() * 0.35),
                alpha: 0.55 + Math.random() * 0.3,
              });
            }
            state.particles.splice(i, 1);
            continue;
          }
        } else if (pt.vy > 0 && state.done) {
          // Gentle celebratory flutter drift for falling victory confetti
          pt.vx += Math.sin(timeSec * 5 + i) * 28 * dtSec;
        } else {
          pt.vy += 190 * dtSec;
        }

        if (pt.life >= pt.maxLife) {
          state.particles.splice(i, 1);
          continue;
        }

        const alpha = 1 - pt.life / pt.maxLife;
        ctx.save();
        if (pt.shiny) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.shadowColor = pt.color;
          ctx.shadowBlur = 7;
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        const sz = Math.max(2, Math.round(pt.size));
        ctx.fillRect(Math.round(pt.x - sz / 2), Math.round(pt.y - sz / 2), sz, sz);
        ctx.restore();
      }

      // Brief impact screen sheen flash on signature skills
      if (now < state.flashEndMs) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = state.flashColor;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
        ctx.restore();
      }

      // Floating Damage / Skill Popups
      state.texts = state.texts.filter((ft) => now - ft.startMs <= ft.durationMs);
      for (const ft of state.texts) {
        const t = (now - ft.startMs) / ft.durationMs;
        const yOff = -t * 54;
        ctx.save();
        ctx.globalAlpha = t < 0.16 ? t / 0.16 : Math.max(0, 1 - (t - 0.55) / 0.45);
        ctx.font = `700 ${ft.size}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.strokeText(ft.text, ft.x, ft.y + yOff);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y + yOff);
        ctx.restore();
      }

      // Ornate Dark-Fantasy Victory / Defeat Crest Banner when battle finishes
      if (state.done && state.victoryStartMs > 0) {
        const vicT = Math.min(1, (now - state.victoryStartMs) / 480);
        const ease = 1 - Math.pow(1 - vicT, 3);
        const winnerName =
          replay.winnerSide === 'left' ? replay.left.name : replay.right.name;
        const isGold = isSpectating || isViewerWinner;
        const headline = isSpectating
          ? `${winnerName.toUpperCase()} WINS`
          : isViewerWinner
            ? 'VICTORY'
            : 'DEFEAT';
        const subline = isPvp
          ? `${winnerName} Claims the Duel${
              replay.royaleDamageToLoser > 0
                ? ` · -${replay.royaleDamageToLoser} Crown HP`
                : ''
            }`
          : isViewerWinner
            ? `${winnerName} Slays ${replay.right.name}`
            : `${replay.right.name} Overpowered ${replay.left.name}`;

        const bw = isPvp ? 420 : 330;
        const bh = isPvp ? 78 : 60;
        const bx = LOGICAL_W / 2;
        const by = (isPvp ? 24 : 16) + (1 - ease) * -18;

        ctx.save();
        ctx.globalAlpha = ease;
        // Dark obsidian crest backing
        ctx.fillStyle = isGold ? 'rgba(13, 14, 20, 0.92)' : 'rgba(22, 10, 14, 0.92)';
        ctx.strokeStyle = isGold ? '#f59e0b' : '#dc2626';
        ctx.lineWidth = 2.5;
        ctx.fillRect(Math.round(bx - bw / 2), Math.round(by), bw, bh);
        ctx.strokeRect(Math.round(bx - bw / 2), Math.round(by), bw, bh);

        // Inner pixel-gothic double gold/crimson trim
        ctx.strokeStyle = isGold ? 'rgba(254, 240, 138, 0.55)' : 'rgba(251, 113, 133, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(bx - bw / 2 + 5), Math.round(by + 5), bw - 10, bh - 10);

        // Corner pixel rivets
        const rivetCol = isGold ? '#fef08a' : '#fca5a5';
        for (const [rx, ry] of [
          [bx - bw / 2 - 2, by - 2],
          [bx + bw / 2 - 4, by - 2],
          [bx - bw / 2 - 2, by + bh - 4],
          [bx + bw / 2 - 4, by + bh - 4],
        ]) {
          ctx.fillStyle = rivetCol;
          ctx.fillRect(Math.round(rx), Math.round(ry), 6, 6);
        }

        ctx.textAlign = 'center';
        ctx.shadowColor = isGold ? '#f59e0b' : '#dc2626';
        ctx.shadowBlur = 14;
        ctx.font = `700 ${isPvp ? 26 : 20}px "Cinzel", serif`;
        ctx.fillStyle = isGold ? '#fef08a' : '#fecdd3';
        ctx.fillText(headline, bx, by + (isPvp ? 38 : 30));
        ctx.shadowBlur = 0;

        ctx.font = `600 ${isPvp ? 13 : 11}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = isGold ? '#fde68a' : '#fda4af';
        ctx.fillText(subline, bx, by + (isPvp ? 60 : 48));
        ctx.restore();
      } else if (state.bannerText && now < state.bannerEndMs) {
        // Live 1v1 Action / Skill Callout Banner
        ctx.save();
        ctx.font = '700 14px "Cinzel", serif';
        ctx.textAlign = 'center';
        const textW = Math.min(LOGICAL_W - 40, ctx.measureText(state.bannerText).width + 38);
        ctx.fillStyle = 'rgba(13, 17, 23, 0.9)';
        ctx.strokeStyle =
          state.bannerTone === 'left'
            ? 'rgba(52, 211, 153, 0.8)'
            : state.bannerTone === 'right'
              ? 'rgba(251, 113, 133, 0.8)'
              : 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(LOGICAL_W / 2 - textW / 2, 14, textW, 32, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle =
          state.bannerTone === 'left'
            ? '#a7f3d0'
            : state.bannerTone === 'right'
              ? '#fecdd3'
              : '#fde68a';
        ctx.fillText(state.bannerText, LOGICAL_W / 2, 35);
        ctx.restore();
      }

      ctx.restore();
    }

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      if (fanfareTimer) clearTimeout(fanfareTimer);
    };
  }, [replay.id, biomeFilter, viewerPlayerId]);

  function skipToEnd() {
    const last = replay.events[replay.events.length - 1];
    const state = animRef.current;
    const wasDone = state.done;
    if (last) {
      state.leftHp = last.leftHp;
      state.rightHp = last.rightHp;
      state.leftShield = last.leftShield;
      state.rightShield = last.rightShield;
      state.koSide = last.targetSide;
      state.koStartMs = performance.now() - 700;
      state.victoryStartMs = performance.now();
      state.bannerEndMs = 0;
      setLeftHp(last.leftHp);
      setRightHp(last.rightHp);
      setLeftShield(last.leftShield);
      setRightShield(last.rightShield);
      setLeftMana(last.leftMana);
      setRightMana(last.rightMana);
      setLogLines(
        replay.events
          .slice(-3)
          .reverse()
          .map((e) => e.note)
      );
    }
    state.nextEventIdx = replay.events.length;
    state.done = true;
    setFinished(true);
    if (!wasDone) {
      const vSide = viewerPlayerId
        ? replay.left.id === viewerPlayerId
          ? 'left'
          : replay.right.id === viewerPlayerId
            ? 'right'
            : null
        : 'left';
      const vWon = vSide !== null ? replay.winnerSide === vSide : true;
      if (replay.mode === 'pvp') {
        if (vWon) soundFx.pvpVictory();
        else soundFx.defeat();
      } else if (vWon) {
        soundFx.victory();
      } else {
        soundFx.defeat();
      }
    }
    onFinishedRef.current?.();
  }

  const leftPct = Math.max(0, Math.min(100, (leftHp / Math.max(1, replay.left.maxHp)) * 100));
  const rightPct = Math.max(0, Math.min(100, (rightHp / Math.max(1, replay.right.maxHp)) * 100));
  const leftManaPct = Math.max(
    0,
    Math.min(100, (leftMana / Math.max(1, replay.left.maxMana || 100)) * 100)
  );
  const rightManaPct = Math.max(
    0,
    Math.min(100, (rightMana / Math.max(1, replay.right.maxMana || 100)) * 100)
  );
  const leftSynergies = getActiveSynergiesAndCombos(replay.left.skills ?? []);
  const rightSynergies = getActiveSynergiesAndCombos(replay.right.skills ?? []);

  return (
    <div className="rounded-xl overflow-hidden border border-white/12 bg-[#121721]">
      {/* Top HUD Bar (HP + 100 Mana Ultimate Bar) */}
      <div
        className={`px-2.5 sm:px-3.5 bg-[#10151E] border-b border-white/8 grid grid-cols-11 gap-1.5 sm:gap-2 items-center ${
          compact ? 'py-2' : 'py-2.5 sm:py-3'
        }`}
      >
        <div className="col-span-5 space-y-1 sm:space-y-1.5">
          <div className="flex items-center justify-between gap-1.5 text-xs sm:text-sm font-semibold">
            <span className="truncate text-slate-100">{replay.left.name}</span>
            <span className="font-mono text-[11px] sm:text-xs text-slate-400 shrink-0">
              Lv.{replay.left.level}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-900 border border-white/10 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-200"
              style={{ width: `${leftPct}%` }}
            />
          </div>
          {/* Mana Bar (fills to 100 to unleash Ultimate) */}
          <div
            className="h-1.5 rounded-full bg-slate-950 border border-white/8 overflow-hidden"
            title={`${replay.left.ultimateName} (triggers at 100 Mana)`}
          >
            <div
              className={`h-full transition-all duration-200 ${
                leftManaPct >= 85 ? 'bg-amber-400' : 'bg-sky-400'
              }`}
              style={{ width: `${leftManaPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono tabular-nums text-slate-300">
            <span>
              {leftHp}/{replay.left.maxHp}
              {leftShield > 0 && (
                <span className="text-sky-300 ml-1 inline-flex items-center gap-0.5">
                  <Shield className="w-3 h-3" />+{leftShield}
                </span>
              )}
            </span>
            <span className="text-sky-300">
              {leftMana}/{replay.left.maxMana || 100} MP
            </span>
          </div>
        </div>

        <div className="col-span-1 flex flex-col items-center justify-center gap-1">
          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 0.5 : s === 0.5 ? 2 : 1))}
            title="Cycle battle speed (1x → 0.5x Slow → 2x Fast)"
            className="px-2 py-1 min-h-[30px] min-w-[38px] rounded bg-[#1B2331] hover:bg-[#253042] active:scale-95 border border-white/12 font-mono text-[11px] text-slate-200 cursor-pointer whitespace-nowrap transition-transform"
          >
            {speed}x
          </button>
          {!finished && (
            <button
              type="button"
              onClick={skipToEnd}
              aria-label="Skip battle animation"
              className="inline-flex items-center justify-center gap-0.5 px-1.5 py-0.5 min-h-[26px] text-[11px] text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
            >
              <FastForward className="w-3 h-3" />
              Skip
            </button>
          )}
        </div>

        <div className="col-span-5 space-y-1 sm:space-y-1.5">
          <div className="flex items-center justify-between gap-1.5 text-xs sm:text-sm font-semibold">
            <span className="font-mono text-[11px] sm:text-xs text-slate-400 shrink-0">
              Lv.{replay.right.level}
            </span>
            <span className="truncate text-slate-100 text-right">{replay.right.name}</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-900 border border-white/10 overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-all duration-200 ml-auto"
              style={{ width: `${rightPct}%` }}
            />
          </div>
          <div
            className="h-1.5 rounded-full bg-slate-950 border border-white/8 overflow-hidden"
            title={`${replay.right.ultimateName} (triggers at 100 Mana)`}
          >
            <div
              className={`h-full transition-all duration-200 ml-auto ${
                rightManaPct >= 85 ? 'bg-amber-400' : 'bg-sky-400'
              }`}
              style={{ width: `${rightManaPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono tabular-nums text-slate-300">
            <span className="text-sky-300">
              {rightMana}/{replay.right.maxMana || 100} MP
            </span>
            <span>
              {rightShield > 0 && (
                <span className="text-sky-300 mr-1 inline-flex items-center gap-0.5">
                  <Shield className="w-3 h-3" />+{rightShield}
                </span>
              )}
              {rightHp}/{replay.right.maxHp}
            </span>
          </div>
        </div>
      </div>

      {/* 60fps Animated Sprite Combat Canvas */}
      <div
        className={`relative w-full bg-[#0D1117] ${
          compact
            ? isPhone
              ? 'aspect-[860/320] max-h-[205px]'
              : 'aspect-[860/320] sm:aspect-[860/310] max-h-[215px] sm:max-h-[260px]'
            : isPhone
              ? 'aspect-[16/7.4] max-h-[245px]'
              : 'aspect-[16/7.4] sm:aspect-[860/340] max-h-[275px] sm:max-h-[340px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain block mx-auto"
          aria-label={`Animated sprite battle between ${replay.left.name} and ${replay.right.name}`}
        />
      </div>

      {/* Build Path, Active Familiar & Viewer Skills Strip (Rivals reveal Path only, never exact skills!) */}
      {(Boolean(replay.left.buildProfile?.primaryPath) ||
        Boolean(replay.right.buildProfile?.primaryPath) ||
        (replay.left.skills?.length ?? 0) > 0 ||
        (replay.right.skills?.length ?? 0) > 0 ||
        Boolean(replay.left.companion) ||
        Boolean(replay.right.companion)) && (
        <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-[#0F141D] border-t border-white/8 grid grid-cols-2 gap-3 sm:gap-4 text-[11px] text-slate-400">
          <div className="truncate space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <BuildPathInline profile={replay.left.buildProfile} compact={isPhone} />
              {replay.left.companion && (
                <span className="truncate text-sky-300 font-medium text-[10px]">
                  · {COMPANION_CATALOG[replay.left.companion.id].name} R{replay.left.companion.rank}
                </span>
              )}
            </div>
            {(!viewerPlayerId || replay.left.id === viewerPlayerId) ? (
              <>
                <div className="truncate text-[10px]">
                  <span className="text-slate-500 mr-1">Skills:</span>
                  {(replay.left.skills ?? []).length > 0
                    ? replay.left.skills
                        .map((s) => `${SKILL_CATALOG[s.id]?.name ?? s.id} R${s.rank}`)
                        .join(' · ')
                    : 'Basic Attacks + Ultimate'}
                </div>
                {leftSynergies.length > 0 && (
                  <div className="truncate text-amber-300 font-medium text-[10px]">
                    {leftSynergies.map((sy) => sy.name).join(' · ')}
                  </div>
                )}
              </>
            ) : (
              <div className="truncate text-[10px] text-slate-500">
                Rival Path Intel · Exact skills hidden
              </div>
            )}
          </div>
          <div className="truncate text-right space-y-0.5">
            <div className="flex items-center justify-end gap-2 min-w-0">
              {replay.right.companion && (
                <span className="truncate text-sky-300 font-medium text-[10px]">
                  {COMPANION_CATALOG[replay.right.companion.id].name} R{replay.right.companion.rank} ·
                </span>
              )}
              {replay.right.classId === 'monster' ? (
                <span className="text-[10px] text-slate-400">Wild Monster</span>
              ) : (
                <BuildPathInline profile={replay.right.buildProfile} compact={isPhone} />
              )}
            </div>
            {replay.right.classId !== 'monster' &&
              (viewerPlayerId && replay.right.id === viewerPlayerId ? (
                <>
                  <div className="truncate text-[10px]">
                    {(replay.right.skills ?? []).length > 0
                      ? replay.right.skills
                          .map((s) => `${SKILL_CATALOG[s.id]?.name ?? s.id} R${s.rank}`)
                          .join(' · ')
                      : 'Basic Attacks + Ultimate'}
                  </div>
                  {rightSynergies.length > 0 && (
                    <div className="truncate text-amber-300 font-medium text-[10px]">
                      {rightSynergies.map((sy) => sy.name).join(' · ')}
                    </div>
                  )}
                </>
              ) : (
                <div className="truncate text-[10px] text-slate-500">
                  Rival Path Intel · Exact skills hidden
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Combat Event Feed */}
      <div
        className={`px-2.5 sm:px-3.5 bg-[#0C1017] border-t border-white/8 text-xs text-slate-400 space-y-0.5 ${
          compact ? 'py-1.5' : 'py-2 sm:py-2.5'
        }`}
      >
        {logLines.slice(0, compact ? 1 : 3).map((line, i) => (
          <div key={i} className={i === 0 ? 'text-slate-200 font-medium truncate' : 'truncate opacity-70'}>
            {line}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Beat 1 ("Spell Leaving"): Short, punchy launch burst leaving the caster's hands/weapon
 * before the landing explosion/impact triggers directly on the target.
 */
function drawCastLaunch(ctx: CanvasRenderingContext2D, c: CastLaunchFx, t: number): void {
  const fade = Math.max(0, 1 - t);
  const travel = t * 58;
  const cx = c.x + c.facing * travel;
  const cy = c.y;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (c.kind === 'fire_cast') {
    // Blazing fireball ejecting from caster's hands with short ember streak
    const streakTail = cx - c.facing * (34 * (1 - t * 0.4));
    const grad = ctx.createLinearGradient(cx, cy, streakTail, cy);
    grad.addColorStop(0, `rgba(254, 240, 138, ${0.95 * fade})`);
    grad.addColorStop(0.55, `rgba(249, 115, 22, ${0.75 * fade})`);
    grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 14 * fade + 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(streakTail, cy);
    ctx.stroke();

    const orb = ctx.createRadialGradient(cx, cy, 2, cx, cy, 20 * (0.7 + fade * 0.4));
    orb.addColorStop(0, `rgba(255, 255, 255, ${fade})`);
    orb.addColorStop(0.4, `rgba(253, 224, 71, ${0.9 * fade})`);
    orb.addColorStop(0.75, `rgba(249, 115, 22, ${0.75 * fade})`);
    orb.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'arrow_cast') {
    // Bow release glint + departing emerald-gold arrow streak
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - c.facing * 36, cy);
    ctx.lineTo(cx + c.facing * 18, cy);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(cx + c.facing * 24, cy);
    ctx.lineTo(cx + c.facing * 12, cy - 5);
    ctx.lineTo(cx + c.facing * 12, cy + 5);
    ctx.closePath();
    ctx.fill();
    // Muzzle bow ring
    ctx.strokeStyle = `rgba(110, 231, 183, ${0.7 * fade})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 4 + t * 8, 14 + t * 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (c.kind === 'shadow_cast') {
    // Amethyst void orb + dark wispy streak leaving Necromancer's scythe
    const tail = cx - c.facing * 36;
    const grad = ctx.createLinearGradient(cx, cy, tail, cy);
    grad.addColorStop(0, `rgba(243, 232, 255, ${0.95 * fade})`);
    grad.addColorStop(0.5, `rgba(168, 85, 247, ${0.8 * fade})`);
    grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 12 * fade + 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tail, cy);
    ctx.stroke();

    const orb = ctx.createRadialGradient(cx, cy, 2, cx, cy, 20);
    orb.addColorStop(0, `rgba(255, 255, 255, ${fade})`);
    orb.addColorStop(0.45, `rgba(192, 132, 252, ${0.9 * fade})`);
    orb.addColorStop(1, 'rgba(126, 34, 206, 0)');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'radiant_cast') {
    // Golden solar halo flaring at caster
    ctx.strokeStyle = `rgba(254, 240, 138, ${0.95 * fade})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y - 8, 10 + t * 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(253, 224, 71, ${0.65 * fade})`;
    ctx.beginPath();
    ctx.arc(c.x, c.y - 8, 12 * fade, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'frost_cast') {
    // Sharp crystalline lance shard ejecting forward
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(cx + c.facing * 24, cy);
    ctx.lineTo(cx - c.facing * 14, cy - 7);
    ctx.lineTo(cx - c.facing * 8, cy);
    ctx.lineTo(cx - c.facing * 14, cy + 7);
    ctx.closePath();
    ctx.fill();
  } else if (c.kind === 'storm_cast') {
    // Crackling lightning discharge arc leaving caster's hands
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x + c.facing * 18, c.y - 12);
    ctx.lineTo(c.x + c.facing * 32, c.y + 6);
    ctx.lineTo(cx + c.facing * 14, cy - 8);
    ctx.stroke();
  } else {
    // Venom spray puff leaving caster
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 18);
    g.addColorStop(0, `rgba(110, 231, 183, ${0.9 * fade})`);
    g.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Beat 2 ("Landing Impact"): Crisp attack slashes, claw marks, fireball explosions,
 * shadow scythe rifts, and golden radiant pillars landing directly ON the target.
 */
function drawSkillVisual(ctx: CanvasRenderingContext2D, fx: SkillVisualFx, t: number): void {
  const fade = Math.max(0, 1 - t);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (fx.kind === 'melee_slash') {
    // Crisp glowing diagonal blade slash directly across the enemy's torso
    const grow = Math.min(1, t * 3.4);
    const len = 50 * grow;
    const dx = fx.facing * len;
    const dy = len * 0.82;
    ctx.globalAlpha = fade;
    ctx.shadowColor = fx.accent ?? '#fbbf24';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = fx.accent ?? '#fbbf24';
    ctx.lineWidth = 9 * fade + 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx.x - dx, fx.y - dy);
    ctx.quadraticCurveTo(fx.x + fx.facing * 12, fx.y - 6, fx.x + dx, fx.y + dy);
    ctx.stroke();

    // White-hot inner steel core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2 * fade + 1;
    ctx.stroke();
  } else if (fx.kind === 'claw_rend') {
    // Triple crimson-white monster claw slashes raking across the target
    const grow = Math.min(1, t * 3.5);
    const len = 40 * grow;
    ctx.globalAlpha = fade;
    ctx.lineCap = 'round';
    for (const off of [-14, 0, 14]) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5.5 * fade + 1.5;
      ctx.beginPath();
      ctx.moveTo(fx.x - fx.facing * len + off * 0.5, fx.y - len * 0.75 + off);
      ctx.lineTo(fx.x + fx.facing * len + off * 0.5, fx.y + len * 0.75 + off);
      ctx.stroke();

      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else if (fx.kind === 'fireball_explosion') {
    // Explosive pixel-fantasy fireball detonation right on the enemy!
    const blastR = 18 + Math.pow(t, 0.55) * 64;
    const grad = ctx.createRadialGradient(fx.x, fx.y, 4, fx.x, fx.y, blastR);
    grad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * fade})`);
    grad.addColorStop(0.28, `rgba(254, 240, 138, ${0.92 * fade})`);
    grad.addColorStop(0.58, `rgba(249, 115, 22, ${0.78 * fade})`);
    grad.addColorStop(0.85, `rgba(220, 38, 38, ${0.42 * fade})`);
    grad.addColorStop(1, 'rgba(153, 27, 27, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, blastR, 0, Math.PI * 2);
    ctx.fill();

    // Expanding fiery shockwave ring
    ctx.strokeStyle = `rgba(254, 240, 138, ${0.9 * fade})`;
    ctx.lineWidth = 4.5 * fade + 1;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, 14 + t * 62, 0, Math.PI * 2);
    ctx.stroke();

    // 8 radial pixel flame chunks bursting outward
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 + 0.3;
      const dist = 14 + t * 58;
      const px = Math.round(fx.x + Math.cos(ang) * dist);
      const py = Math.round(fx.y + Math.sin(ang) * dist);
      ctx.globalAlpha = fade;
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb923c';
      const sz = Math.max(3, Math.round(8 * fade));
      ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
    }
  } else if (fx.kind === 'arrow_impact') {
    // Piercing emerald-gold arrow pinning & bursting on the enemy
    ctx.globalAlpha = fade;
    const penetration = (1 - Math.min(1, t * 4)) * 22;
    const tipX = fx.x + fx.facing * (8 - penetration);
    const tailX = tipX - fx.facing * 44;
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(tailX, fx.y - 4);
    ctx.lineTo(tipX, fx.y);
    ctx.stroke();

    // Impact shock ring on enemy
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.9 * fade})`;
    ctx.lineWidth = 3 * fade + 1;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, 10 + t * 38, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp 4-way emerald spark rays
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + t * 0.4;
      ctx.beginPath();
      ctx.moveTo(fx.x + Math.cos(a) * (8 + t * 12), fx.y + Math.sin(a) * (8 + t * 12));
      ctx.lineTo(fx.x + Math.cos(a) * (20 + t * 30), fx.y + Math.sin(a) * (20 + t * 30));
      ctx.stroke();
    }
  } else if (fx.kind === 'shadow_rift') {
    // Amethyst Void Scythe crescent tear + imploding dark-violet soul explosion
    const rad = 20 + Math.pow(t, 0.6) * 56;
    const grad = ctx.createRadialGradient(fx.x, fx.y, 4, fx.x, fx.y, rad);
    grad.addColorStop(0, `rgba(250, 232, 255, ${0.95 * fade})`);
    grad.addColorStop(0.42, `rgba(168, 85, 247, ${0.82 * fade})`);
    grad.addColorStop(0.8, `rgba(88, 28, 135, ${0.45 * fade})`);
    grad.addColorStop(1, 'rgba(59, 7, 100, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, rad, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping Void Scythe crescent arc right across target
    ctx.globalAlpha = fade;
    ctx.shadowColor = '#a855f7';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 8 * fade + 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(
      fx.x - fx.facing * 12,
      fx.y,
      44 + t * 12,
      fx.facing === 1 ? -1.15 : Math.PI - 1.15,
      fx.facing === 1 ? 1.15 : Math.PI + 1.15
    );
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (fx.kind === 'radiant_pillar') {
    // Blinding golden Pillar of Celestial Judgment slamming down from the sky onto the enemy
    const beamW = (44 + Math.sin(t * Math.PI) * 26) * (0.65 + fade * 0.35);
    const beamH = 290;
    const g = ctx.createLinearGradient(fx.x, fx.y, fx.x, fx.y - beamH);
    g.addColorStop(0, `rgba(255, 255, 255, ${0.96 * fade})`);
    g.addColorStop(0.35, `rgba(254, 240, 138, ${0.85 * fade})`);
    g.addColorStop(0.75, `rgba(251, 191, 36, ${0.5 * fade})`);
    g.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx.x - beamW / 2, fx.y - beamH, beamW, beamH + 4);

    // Sanctified golden floor rings
    ctx.strokeStyle = `rgba(254, 240, 138, ${0.95 * fade})`;
    ctx.lineWidth = 4 * fade + 1;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, 24 + t * 72, 8 + t * 22, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'lightning_strike') {
    // Instant jagged vertical sky-to-enemy lightning bolt + ground shock ring
    const col = fx.accent ?? '#38bdf8';
    ctx.globalAlpha = fade;
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? col : '#ffffff';
      ctx.lineWidth = pass === 0 ? 8 * fade + 2 : 2.8;
      ctx.beginPath();
      ctx.moveTo(fx.x + (Math.random() - 0.5) * 18, fx.y - 285);
      for (let s = 1; s < 7; s++) {
        const ly = fx.y - 285 + (s / 7) * 240;
        const lx = fx.x + (Math.random() - 0.5) * 34;
        ctx.lineTo(lx, ly);
      }
      ctx.lineTo(fx.x, fx.y - 36);
      ctx.stroke();
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = 3 * fade + 1;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, 18 + t * 56, 6 + t * 18, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'ember_pillar') {
    // Towering golden-crimson flame pillar erupting beneath target
    const width = 46 + Math.sin(t * Math.PI) * 32;
    const height = 220 * Math.min(1, t * 2.4);
    const g = ctx.createLinearGradient(fx.x, fx.y, fx.x, fx.y - height);
    g.addColorStop(0, `rgba(254, 240, 138, ${0.95 * fade})`);
    g.addColorStop(0.4, `rgba(249, 115, 22, ${0.8 * fade})`);
    g.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(fx.x - width * 0.5, fx.y + 4);
    ctx.quadraticCurveTo(fx.x - width * 0.7, fx.y - height * 0.5, fx.x, fx.y - height);
    ctx.quadraticCurveTo(fx.x + width * 0.7, fx.y - height * 0.5, fx.x + width * 0.5, fx.y + 4);
    ctx.closePath();
    ctx.fill();

    // Expanding ground ember ring
    ctx.strokeStyle = `rgba(251, 146, 60, ${0.85 * fade})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, 26 + t * 66, 8 + t * 20, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'phantom_x') {
    // Giant gleaming silver-crimson X slash across target
    const len = 68 * Math.min(1, t * 3.5);
    ctx.globalAlpha = fade;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 7 * fade + 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx.x - len, fx.y - len * 0.85);
    ctx.lineTo(fx.x + len, fx.y + len * 0.85);
    ctx.moveTo(fx.x + len, fx.y - len * 0.85);
    ctx.lineTo(fx.x - len, fx.y + len * 0.85);
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (fx.kind === 'bulwark_slam') {
    // Golden hammer shockwave ring
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.95 * fade})`;
    ctx.lineWidth = 5 * fade + 1;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, 20 + t * 88, 7 + t * 26, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(56, 189, 248, ${0.75 * fade})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, 12 + t * 56, 4 + t * 16, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'frost_spikes') {
    // Jagged ice crystals erupting around chilled target
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#bae6fd';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    for (const off of [-34, -12, 12, 34]) {
      const h = (38 + Math.abs(off) * 0.4) * Math.min(1, t * 3);
      ctx.beginPath();
      ctx.moveTo(fx.x + off - 8, fx.y + 2);
      ctx.lineTo(fx.x + off, fx.y - h);
      ctx.lineTo(fx.x + off + 8, fx.y + 2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (fx.kind === 'venom_cloud') {
    // Bubbling emerald-lime toxic mist & rising poison orbs
    const rad = 28 + t * 52;
    const g = ctx.createRadialGradient(fx.x, fx.y - 44, 6, fx.x, fx.y - 44, rad);
    g.addColorStop(0, `rgba(110, 231, 183, ${0.85 * fade})`);
    g.addColorStop(0.55, `rgba(16, 185, 129, ${0.55 * fade})`);
    g.addColorStop(1, 'rgba(6, 78, 59, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y - 44, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(52, 211, 153, ${0.9 * fade})`;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const ox = fx.x + Math.cos(i * 1.1 + t * 4) * (16 + t * 28);
      const oy = fx.y - 24 - t * 65 - (i % 3) * 14;
      ctx.beginPath();
      ctx.arc(ox, oy, 4 + (i % 2) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (fx.kind === 'thorns_burst') {
    // Outward bursting steel spikes
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10;
      const r1 = 18 + t * 24;
      const r2 = 34 + t * 48;
      ctx.beginPath();
      ctx.moveTo(fx.x + Math.cos(a) * r1, fx.y + Math.sin(a) * r1);
      ctx.lineTo(fx.x + Math.cos(a) * r2, fx.y + Math.sin(a) * r2);
      ctx.stroke();
    }
  } else if (fx.kind === 'heal_spiral') {
    // Rising emerald-gold healing light ribbon
    ctx.strokeStyle = `rgba(52, 211, 153, ${0.9 * fade})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y - t * 95, 36 * (1 - t * 0.3), 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(254, 240, 138, ${0.75 * fade})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y - t * 125, 24, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'execute_slash') {
    // Crimson guillotine cleave glint
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#ef4444';
    ctx.shadowColor = '#dc2626';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 8 * fade + 2;
    ctx.beginPath();
    ctx.moveTo(fx.x - 52, fx.y - 68);
    ctx.lineTo(fx.x + 56, fx.y + 42);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (fx.kind === 'crit_starburst') {
    // Shiny 4-point specular starburst gleam on crits & passives
    ctx.globalAlpha = fade;
    const r = 18 + t * 42;
    ctx.fillStyle = '#fef9c3';
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(fx.x, fx.y - r);
    ctx.lineTo(fx.x + 7, fx.y - 7);
    ctx.lineTo(fx.x + r, fx.y);
    ctx.lineTo(fx.x + 7, fx.y + 7);
    ctx.lineTo(fx.x, fx.y + r);
    ctx.lineTo(fx.x - 7, fx.y + 7);
    ctx.lineTo(fx.x - r, fx.y);
    ctx.lineTo(fx.x - 7, fx.y - 7);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}
