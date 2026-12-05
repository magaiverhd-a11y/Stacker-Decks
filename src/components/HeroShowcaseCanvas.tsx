import { useEffect, useRef } from 'react';
import { ARENA_BACKDROP_IMAGE } from '../client/assets';
import { soundFx } from '../client/sound';
import { drawArenaBrazier, drawHeroSprite } from '../client/spriteRenderer';
import { HeroClassId } from '../shared/gameTypes';

interface HeroShowcaseCanvasProps {
  classId: HeroClassId;
  heroName: string;
  role: string;
  ultimateName: string;
  compact?: boolean;
  externalUltTrigger?: number;
}

const CLASS_STAGE_THEME: Record<
  HeroClassId,
  {
    glow: string;
    rim: string;
    beam: string;
    emberColors: string[];
    filter: string;
    strikeDmg: number;
    ultDmg: number;
  }
> = {
  vanguard: {
    glow: 'rgba(251, 191, 36, 0.42)',
    rim: '#fbbf24',
    beam: 'rgba(253, 224, 71, 0.24)',
    emberColors: ['#fef08a', '#fbbf24', '#f59e0b'],
    filter: 'brightness(0.54) contrast(1.14) saturate(0.96)',
    strikeDmg: 84,
    ultDmg: 215,
  },
  shadowblade: {
    glow: 'rgba(244, 63, 94, 0.34)',
    rim: '#fb7185',
    beam: 'rgba(226, 232, 240, 0.16)',
    emberColors: ['#f8fafc', '#cbd5e1', '#fb7185'],
    filter: 'brightness(0.42) contrast(1.24) hue-rotate(-14deg) saturate(0.9)',
    strikeDmg: 128,
    ultDmg: 268,
  },
  pyromancer: {
    glow: 'rgba(249, 115, 22, 0.46)',
    rim: '#fb923c',
    beam: 'rgba(251, 146, 60, 0.22)',
    emberColors: ['#fef08a', '#fb923c', '#ef4444'],
    filter: 'brightness(0.50) contrast(1.2) hue-rotate(-10deg) saturate(1.2)',
    strikeDmg: 112,
    ultDmg: 285,
  },
  warden: {
    glow: 'rgba(52, 211, 153, 0.38)',
    rim: '#34d399',
    beam: 'rgba(110, 231, 183, 0.20)',
    emberColors: ['#a7f3d0', '#34d399', '#fde047'],
    filter: 'brightness(0.48) contrast(1.15) hue-rotate(36deg) saturate(1.08)',
    strikeDmg: 96,
    ultDmg: 235,
  },
  necromancer: {
    glow: 'rgba(168, 85, 247, 0.46)',
    rim: '#c084fc',
    beam: 'rgba(192, 132, 252, 0.24)',
    emberColors: ['#f3e8ff', '#c084fc', '#9333ea'],
    filter: 'brightness(0.44) contrast(1.24) hue-rotate(-68deg) saturate(1.15)',
    strikeDmg: 108,
    ultDmg: 262,
  },
  megumin: {
    glow: 'rgba(239, 68, 68, 0.54)',
    rim: '#ef4444',
    beam: 'rgba(251, 146, 60, 0.28)',
    emberColors: ['#fef08a', '#fb923c', '#ef4444', '#dc2626'],
    filter: 'brightness(0.46) contrast(1.26) sepia(0.28) hue-rotate(-24deg) saturate(1.38)',
    strikeDmg: 42,
    ultDmg: 495,
  },
};

function drawTrainingDummy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hitRecoil: number,
  flash: number
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  // Pivot tilt back when struck
  ctx.rotate(hitRecoil * 0.26);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iron base stand
  ctx.fillStyle = '#334155';
  ctx.fillRect(-16, -6, 32, 8);
  ctx.fillStyle = '#475569';
  ctx.fillRect(-5, -46, 10, 42);

  // Straw/armored torso
  ctx.fillStyle = flash > 0.35 ? '#fef08a' : '#78350f';
  ctx.fillRect(-15, -76, 30, 38);
  ctx.fillStyle = flash > 0.35 ? '#ffffff' : '#92400e';
  ctx.fillRect(-12, -73, 24, 32);

  // Steel shoulder bar & cross-arms
  ctx.fillStyle = '#475569';
  ctx.fillRect(-26, -68, 52, 8);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-24, -67, 48, 3);

  // Target bullseye emblem on chest
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-6, -62, 12, 12);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-3, -59, 6, 6);

  // Helmet / wooden head
  ctx.fillStyle = flash > 0.35 ? '#ffffff' : '#94a3b8';
  ctx.fillRect(-10, -96, 20, 18);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-7, -89, 14, 4);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-8, -98, 16, 4);

  ctx.restore();
}

export function HeroShowcaseCanvas({
  classId,
  heroName,
  role,
  ultimateName,
  compact = false,
  externalUltTrigger = 0,
}: HeroShowcaseCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const actionRef = useRef<{
    mode: 'none' | 'strike' | 'ultimate';
    startMs: number;
    durationMs: number;
    impactFired: boolean;
  }>({ mode: 'none', startMs: 0, durationMs: 720, impactFired: false });
  const switchStartRef = useRef<number>(performance.now());
  const floatingTextsRef = useRef<
    Array<{
      x: number;
      y: number;
      text: string;
      color: string;
      size: number;
      startMs: number;
      durationMs: number;
    }>
  >([]);
  const dummyHitStartRef = useRef<number>(0);

  useEffect(() => {
    const img = new Image();
    img.src = ARENA_BACKDROP_IMAGE;
    img.onload = () => {
      bgImgRef.current = img;
    };
  }, []);

  // Dramatic entrance burst whenever the player switches champions
  useEffect(() => {
    switchStartRef.current = performance.now();
    actionRef.current = { mode: 'none', startMs: 0, durationMs: 720, impactFired: false };
    floatingTextsRef.current = [];
  }, [classId]);

  useEffect(() => {
    if (externalUltTrigger > 0) {
      const now = performance.now();
      actionRef.current = { mode: 'ultimate', startMs: now, durationMs: 1120, impactFired: false };
      soundFx.ultimate();
    }
  }, [externalUltTrigger]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    const W = 720;
    const H = 262;
    const GROUND_Y = 214;
    const HERO_X = 278;
    const DUMMY_X = 524;
    const theme = CLASS_STAGE_THEME[classId];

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

    // Instant switch-in spark burst
    for (let i = 0; i < 24; i++) {
      const ang = (Math.PI * 2 * i) / 24 + Math.random() * 0.2;
      const spd = 45 + Math.random() * 115;
      embers.push({
        x: HERO_X,
        y: GROUND_Y - 58,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 3 + Math.random() * 3,
        color: theme.emberColors[i % theme.emberColors.length],
        life: 0,
        maxLife: 0.6 + Math.random() * 0.45,
      });
    }

    function spawnImpactBurst(x: number, y: number, count: number, intense: boolean) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (intense ? 90 : 55) + Math.random() * (intense ? 175 : 105);
        embers.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          size: intense ? 3 + Math.random() * 4 : 2 + Math.random() * 3,
          color: theme.emberColors[i % theme.emberColors.length],
          life: 0,
          maxLife: 0.55 + Math.random() * 0.45,
        });
      }
    }

    function frame(now: number) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const timeSec = now / 1000;

      const act = actionRef.current;
      const rawElapsed = act.mode !== 'none' ? (now - act.startMs) / act.durationMs : -1;
      const attackProgress = rawElapsed >= 0 && rawElapsed <= 1 ? rawElapsed : 0;
      const isUltimate = act.mode === 'ultimate' && attackProgress > 0;
      const switchElapsed = Math.min(1, (now - switchStartRef.current) / 560);
      const isFlourish = switchElapsed < 0.92 && attackProgress === 0;

      // Fire impact burst + floating damage text on training dummy at contact beat
      if (act.mode !== 'none' && !act.impactFired && rawElapsed >= 0.34) {
        act.impactFired = true;
        dummyHitStartRef.current = now;
        const isUlt = act.mode === 'ultimate';
        spawnImpactBurst(DUMMY_X, GROUND_Y - 58, isUlt ? 34 : 18, isUlt);
        if (isUlt) {
          soundFx.crit();
          floatingTextsRef.current.push({
            x: DUMMY_X,
            y: GROUND_Y - 122,
            text: `${ultimateName.toUpperCase()}!`,
            color: theme.rim,
            size: 13,
            startMs: now,
            durationMs: 1100,
          });
          floatingTextsRef.current.push({
            x: DUMMY_X,
            y: GROUND_Y - 94,
            text: `-${theme.ultDmg + Math.floor(Math.random() * 22)}`,
            color: '#fef08a',
            size: 24,
            startMs: now + 45,
            durationMs: 1050,
          });
        } else {
          const isCritHit = classId === 'shadowblade';
          floatingTextsRef.current.push({
            x: DUMMY_X,
            y: GROUND_Y - 96,
            text: isCritHit
              ? `CRIT -${theme.strikeDmg + Math.floor(Math.random() * 14)}!`
              : `-${theme.strikeDmg + Math.floor(Math.random() * 12)}`,
            color: isCritHit ? '#fda4af' : '#f8fafc',
            size: isCritHit ? 21 : 19,
            startMs: now,
            durationMs: 900,
          });
        }
      }

      if (rawElapsed > 1 && act.mode !== 'none') {
        act.mode = 'none';
      }

      // Ambient rising sparks
      const spawnChance = attackProgress > 0.2 ? 0.9 : 0.34;
      if (Math.random() < spawnChance) {
        embers.push({
          x: 70 + Math.random() * (W - 140),
          y: GROUND_Y + 8,
          vx: (Math.random() - 0.5) * 24,
          vy: -26 - Math.random() * 44,
          size: 2 + Math.random() * 2.5,
          color: theme.emberColors[Math.floor(Math.random() * theme.emberColors.length)],
          life: 0,
          maxLife: 1.8 + Math.random() * 1.1,
        });
      }

      const dummyHitT =
        dummyHitStartRef.current > 0 ? Math.max(0, 1 - (now - dummyHitStartRef.current) / 360) : 0;
      const shakeMag = isUltimate && dummyHitT > 0 ? dummyHitT * 6 : dummyHitT * 2.5;
      const shakeX = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
      const shakeY = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 1.4 : 0;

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
          ctx.translate(shakeX, shakeY);

          // Backdrop
          ctx.fillStyle = '#0a0d14';
          ctx.fillRect(-10, -10, W + 20, H + 20);
          if (bgImgRef.current) {
            ctx.save();
            ctx.filter = theme.filter;
            ctx.drawImage(bgImgRef.current, 0, 0, W, H);
            ctx.restore();
          }

          // Cathedral light shaft spotlight descending onto the Hero
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const beamGrad = ctx.createLinearGradient(HERO_X, 0, HERO_X, GROUND_Y + 12);
          beamGrad.addColorStop(0, theme.beam);
          beamGrad.addColorStop(0.7, 'rgba(255,255,255,0.03)');
          beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(HERO_X - 58, 0);
          ctx.lineTo(HERO_X + 58, 0);
          ctx.lineTo(HERO_X + 128, GROUND_Y + 12);
          ctx.lineTo(HERO_X - 128, GROUND_Y + 12);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Moody vignette gradient
          const vig = ctx.createLinearGradient(0, 0, 0, H);
          vig.addColorStop(0, 'rgba(10, 13, 20, 0.7)');
          vig.addColorStop(0.5, 'rgba(10, 13, 20, 0.18)');
          vig.addColorStop(1, 'rgba(10, 13, 20, 0.96)');
          ctx.fillStyle = vig;
          ctx.fillRect(0, 0, W, H);

          // Class atmospheric radial aura behind the champion
          const pulse = 0.92 + Math.sin(timeSec * 3.1) * 0.08;
          const auraRadius = (132 + (isUltimate ? 64 : attackProgress > 0 ? 28 : 0)) * pulse;
          const aura = ctx.createRadialGradient(
            HERO_X,
            GROUND_Y - 60,
            8,
            HERO_X,
            GROUND_Y - 60,
            auraRadius
          );
          aura.addColorStop(0, theme.glow);
          aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(HERO_X, GROUND_Y - 60, auraRadius, 0, Math.PI * 2);
          ctx.fill();

          // Carved obsidian stone arena platform
          ctx.fillStyle = '#07090e';
          ctx.fillRect(88, GROUND_Y - 2, W - 176, 38);
          ctx.fillStyle = '#1b2230';
          ctx.fillRect(92, GROUND_Y, W - 184, 30);
          ctx.fillStyle = theme.rim;
          ctx.globalAlpha = 0.72;
          ctx.fillRect(92, GROUND_Y, W - 184, 3);
          ctx.globalAlpha = 1;

          // Animated arcane magic circle beneath hero feet
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = theme.rim;
          ctx.globalAlpha = 0.34 + Math.sin(timeSec * 3) * 0.1;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(HERO_X, GROUND_Y + 4, 62, 14, 0, 0, Math.PI * 2);
          ctx.stroke();
          // Rotating rune ticks on ellipse
          for (let r = 0; r < 8; r++) {
            const a = timeSec * 1.1 + (Math.PI * 2 * r) / 8;
            const rx = HERO_X + Math.cos(a) * 62;
            const ry = GROUND_Y + 4 + Math.sin(a) * 14;
            ctx.fillStyle = theme.rim;
            ctx.fillRect(Math.round(rx - 2), Math.round(ry - 2), 4, 4);
          }
          ctx.restore();

          // Entrance ground shockwave ring on class switch
          if (switchElapsed < 0.85) {
            const ringT = switchElapsed / 0.85;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = theme.rim;
            ctx.globalAlpha = (1 - ringT) * 0.85;
            ctx.lineWidth = 4 * (1 - ringT) + 1;
            ctx.beginPath();
            ctx.ellipse(HERO_X, GROUND_Y + 3, 28 + ringT * 110, 7 + ringT * 26, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Flanking dark-fantasy pixel braziers
          drawArenaBrazier(
            ctx,
            118,
            GROUND_Y + 8,
            timeSec,
            classId === 'pyromancer' || classId === 'megumin' || isUltimate
          );
          drawArenaBrazier(
            ctx,
            W - 118,
            GROUND_Y + 8,
            timeSec,
            classId === 'pyromancer' || classId === 'megumin' || isUltimate
          );

          // Draw Armored Training Dummy on the right side
          drawTrainingDummy(ctx, DUMMY_X, GROUND_Y, dummyHitT, dummyHitT);

          // Class strike lunge offset (melee heroes dash toward the dummy!)
          const isMelee = classId === 'vanguard' || classId === 'shadowblade';
          const lungeDist = isMelee
            ? isUltimate
              ? DUMMY_X - HERO_X - 72
              : DUMMY_X - HERO_X - 88
            : isUltimate
              ? 36
              : 20;
          const lungeX =
            attackProgress > 0 ? Math.sin(Math.min(1, attackProgress * 1.15) * Math.PI) * lungeDist : 0;

          // Afterimage ghosts for Shadowblade (or any Ultimate dash)
          if (
            (classId === 'shadowblade' && attackProgress > 0.1 && attackProgress < 0.82) ||
            (isUltimate && isMelee && attackProgress > 0.12 && attackProgress < 0.78)
          ) {
            const clones = isUltimate ? [0.22, 0.5, 0.78] : [0.32, 0.65];
            for (const frac of clones) {
              drawHeroSprite(ctx, classId, {
                x: HERO_X + lungeX * frac - 12,
                y: GROUND_Y,
                facing: 1,
                scale: 1.38,
                timeSec,
                attackProgress,
                hurtProgress: 0,
                ghostAlpha: 0.34,
              });
            }
          }

          // Hero Pixel Sprite
          drawHeroSprite(ctx, classId, {
            x: HERO_X + lungeX,
            y: GROUND_Y,
            facing: 1,
            scale: 1.38,
            timeSec,
            attackProgress,
            hurtProgress: 0,
            victory: isFlourish,
            shield:
              classId === 'vanguard' && (isUltimate || attackProgress > 0.25)
                ? isUltimate
                  ? 90
                  : 45
                : 0,
          });

          // Class-signature Strike & Ultimate VFX landing directly on the Training Dummy
          if (attackProgress > 0.26 && attackProgress < 0.96) {
            const fxT = (attackProgress - 0.26) / 0.7;
            const fade = Math.max(0, 1 - fxT);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';

            if (classId === 'vanguard') {
              if (isUltimate) {
                // Descending Golden Cathedral Pillar on Dummy
                const colW = 54 * (1 - fxT * 0.35);
                const grad = ctx.createLinearGradient(DUMMY_X, 0, DUMMY_X, GROUND_Y);
                grad.addColorStop(0, `rgba(254, 240, 138, ${0.85 * fade})`);
                grad.addColorStop(0.6, `rgba(245, 158, 11, ${0.65 * fade})`);
                grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
                ctx.fillStyle = grad;
                ctx.fillRect(DUMMY_X - colW / 2, 0, colW, GROUND_Y);
              }
              ctx.strokeStyle = `rgba(253, 224, 71, ${0.95 * fade})`;
              ctx.lineWidth = (isUltimate ? 6 : 4) * fade + 1.5;
              ctx.beginPath();
              ctx.ellipse(
                DUMMY_X,
                GROUND_Y - 2,
                22 + fxT * (isUltimate ? 135 : 88),
                7 + fxT * (isUltimate ? 32 : 20),
                0,
                0,
                Math.PI * 2
              );
              ctx.stroke();
            } else if (classId === 'shadowblade') {
              const cx = DUMMY_X;
              const cy = GROUND_Y - 58;
              const len = (isUltimate ? 66 : 44) * Math.min(1, fxT * 2.8);
              ctx.globalAlpha = fade;
              ctx.strokeStyle = '#f8fafc';
              ctx.lineWidth = (isUltimate ? 8 : 5.5) * fade + 2;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx - len, cy - len * 0.75);
              ctx.lineTo(cx + len, cy + len * 0.75);
              ctx.moveTo(cx + len, cy - len * 0.75);
              ctx.lineTo(cx - len, cy + len * 0.75);
              if (isUltimate) {
                ctx.moveTo(cx - len * 1.1, cy);
                ctx.lineTo(cx + len * 1.1, cy);
              }
              ctx.stroke();
              ctx.strokeStyle = '#fb7185';
              ctx.lineWidth = 3;
              ctx.stroke();
            } else if (classId === 'pyromancer') {
              const px = DUMMY_X;
              const width = (isUltimate ? 58 : 34) + Math.sin(fxT * Math.PI) * 32;
              const height = (isUltimate ? 210 : 145) * Math.min(1, fxT * 2.5);
              const g = ctx.createLinearGradient(px, GROUND_Y, px, GROUND_Y - height);
              g.addColorStop(0, `rgba(254, 240, 138, ${0.95 * fade})`);
              g.addColorStop(0.45, `rgba(249, 115, 22, ${0.85 * fade})`);
              g.addColorStop(1, 'rgba(220, 38, 38, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.moveTo(px - width * 0.5, GROUND_Y);
              ctx.quadraticCurveTo(px - width * 0.7, GROUND_Y - height * 0.5, px, GROUND_Y - height);
              ctx.quadraticCurveTo(px + width * 0.7, GROUND_Y - height * 0.5, px + width * 0.5, GROUND_Y);
              ctx.closePath();
              ctx.fill();

              // Explosion shock ring
              ctx.strokeStyle = `rgba(251, 146, 60, ${0.9 * fade})`;
              ctx.lineWidth = 4 * fade + 1;
              ctx.beginPath();
              ctx.arc(px, GROUND_Y - 56, 18 + fxT * (isUltimate ? 76 : 48), 0, Math.PI * 2);
              ctx.stroke();
            } else if (classId === 'megumin') {
              const px = DUMMY_X;
              const py = GROUND_Y - 58;
              // Concentric crimson Explosion magic circles
              const ringCount = isUltimate ? 3 : 1;
              for (let r = 0; r < ringCount; r++) {
                const rad = (24 + r * 24) + fxT * (isUltimate ? 96 + r * 28 : 42);
                ctx.strokeStyle = r === 0 ? `rgba(254, 240, 138, ${0.95 * fade})` : `rgba(239, 68, 68, ${0.92 * fade})`;
                ctx.lineWidth = (isUltimate ? 6 - r * 1.2 : 3.5) * fade + 1.2;
                ctx.beginPath();
                ctx.arc(px, py, rad, 0, Math.PI * 2);
                ctx.stroke();
              }
              // Massive apocalyptic crimson sky-pillar on Ultimate
              const width = (isUltimate ? 96 : 30) + Math.sin(fxT * Math.PI) * (isUltimate ? 56 : 18);
              const height = (isUltimate ? 255 : 120) * Math.min(1, fxT * 2.8);
              const g = ctx.createLinearGradient(px, GROUND_Y, px, GROUND_Y - height);
              g.addColorStop(0, `rgba(254, 249, 195, ${0.98 * fade})`);
              g.addColorStop(0.35, `rgba(249, 115, 22, ${0.92 * fade})`);
              g.addColorStop(0.75, `rgba(220, 38, 38, ${0.82 * fade})`);
              g.addColorStop(1, 'rgba(153, 27, 27, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.moveTo(px - width * 0.55, GROUND_Y);
              ctx.quadraticCurveTo(px - width * 0.8, GROUND_Y - height * 0.48, px, GROUND_Y - height);
              ctx.quadraticCurveTo(px + width * 0.8, GROUND_Y - height * 0.48, px + width * 0.55, GROUND_Y);
              ctx.closePath();
              ctx.fill();
            } else if (classId === 'warden') {
              const arrowRows = isUltimate ? [-26, -13, 0, 13, 26] : [-14, 0, 14];
              const travel = Math.min(1, fxT * 2.2);
              const ax = HERO_X + 54 + travel * (DUMMY_X - HERO_X - 54);
              for (const yOff of arrowRows) {
                const ay = GROUND_Y - 62 + yOff;
                ctx.globalAlpha = fade;
                ctx.strokeStyle = '#6ee7b7';
                ctx.lineWidth = isUltimate ? 3.5 : 2.5;
                ctx.beginPath();
                ctx.moveTo(ax - 38, ay);
                ctx.lineTo(ax + 12, ay);
                ctx.stroke();
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.moveTo(ax + 18, ay);
                ctx.lineTo(ax + 7, ay - 4.5);
                ctx.lineTo(ax + 7, ay + 4.5);
                ctx.closePath();
                ctx.fill();
              }
              if (isUltimate) {
                ctx.strokeStyle = `rgba(52, 211, 153, ${0.85 * fade})`;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(DUMMY_X, GROUND_Y - 58, 16 + fxT * 62, 0, Math.PI * 2);
                ctx.stroke();
              }
            } else if (classId === 'necromancer') {
              const rx = DUMMY_X;
              const ry = GROUND_Y - 58;
              const rad = 22 + fxT * (isUltimate ? 82 : 52);
              const g = ctx.createRadialGradient(rx, ry, 4, rx, ry, rad);
              g.addColorStop(0, `rgba(250, 232, 255, ${0.95 * fade})`);
              g.addColorStop(0.45, `rgba(168, 85, 247, ${0.85 * fade})`);
              g.addColorStop(1, 'rgba(88, 28, 135, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(rx, ry, rad, 0, Math.PI * 2);
              ctx.fill();

              // Void Scythe crescent arc
              ctx.globalAlpha = fade;
              ctx.strokeStyle = '#e879f9';
              ctx.lineWidth = (isUltimate ? 10 : 6.5) * fade + 2;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.arc(rx - 14, ry, isUltimate ? 58 : 42, -1.25, 1.15);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.5;
              ctx.stroke();
            }
            ctx.restore();
          }

          // Rising pixel sparks & embers
          for (let i = embers.length - 1; i >= 0; i--) {
            const e = embers[i];
            e.life += dt;
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            if (e.life >= e.maxLife) {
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

          // Floating damage & ultimate callout texts
          const floats = floatingTextsRef.current;
          for (let i = floats.length - 1; i >= 0; i--) {
            const ft = floats[i];
            const t = (now - ft.startMs) / ft.durationMs;
            if (t < 0) continue;
            if (t >= 1) {
              floats.splice(i, 1);
              continue;
            }
            const yOff = t * 38;
            const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = `800 ${ft.size}px ui-monospace, SFMono-Regular, monospace`;
            ctx.textAlign = 'center';
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(7, 10, 15, 0.92)';
            ctx.strokeText(ft.text, ft.x, ft.y - yOff);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y - yOff);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [classId, ultimateName]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#0a0d14] shadow-xl shadow-black/40">
      <div
        className={`relative w-full select-none ${
          compact ? 'aspect-[720/242] max-h-[148px]' : 'aspect-[720/236] max-h-[196px]'
        }`}
      >
        <canvas ref={canvasRef} className="w-full h-full object-contain block mx-auto" />

        {/* Subtle Top-Left Champion Title Overlay */}
        <div className="pointer-events-none absolute top-2.5 left-3 right-6">
          <div className="font-display text-base sm:text-xl font-bold text-slate-50 drop-shadow leading-tight truncate">
            {heroName}
          </div>
          <div className="text-[10px] sm:text-xs font-medium text-amber-300 drop-shadow truncate">
            {role}
          </div>
        </div>
      </div>
    </div>
  );
}
