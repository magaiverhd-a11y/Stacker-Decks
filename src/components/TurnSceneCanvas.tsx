import { useEffect, useRef } from 'react';
import {
  BIOME_FILTERS,
  RARITY_HEX,
  SCENE_BLACKSMITH_FORGE,
  SCENE_QUEST_VAULT,
  SCENE_WILDERNESS_HUNT,
} from '../client/assets';
import { useLayoutMode } from '../client/layoutMode';
import { soundFx } from '../client/sound';
import {
  drawArenaBrazier,
  drawCompanionSprite,
  drawFloatingSkillTome,
  drawForgeAnvil,
  drawHeroSprite,
  drawPixelVictoryPillar,
  drawTreasureChest,
} from '../client/spriteRenderer';
import {
  HeroClassId,
  PlayerCompanion,
  PlayerSkill,
  TurnActionOutcome,
} from '../shared/gameTypes';

export type IdleStageMode = 'camp' | 'blacksmith' | 'shop' | 'gamble';

interface TurnSceneCanvasProps {
  outcome: TurnActionOutcome | null;
  idleMode?: IdleStageMode;
  heroClassId: HeroClassId;
  heroSkills: PlayerSkill[];
  companion?: PlayerCompanion | null;
  biomeHue: string;
  stageName?: string;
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

const LOGICAL_W = 860;
const LOGICAL_H = 310;
const GROUND_Y = 262;

export function TurnSceneCanvas({
  outcome,
  idleMode = 'camp',
  heroClassId,
  heroSkills,
  companion = null,
  biomeHue,
  stageName = 'Frontier Camp',
}: TurnSceneCanvasProps) {
  const { isPhone } = useLayoutMode();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);

  const kind = outcome ? outcome.sceneKind : null;
  const backdropUrl =
    kind === 'forge' || (!kind && idleMode === 'blacksmith')
      ? SCENE_BLACKSMITH_FORGE
      : kind === 'training' || kind === 'recruit' || (!kind && idleMode === 'camp')
        ? SCENE_WILDERNESS_HUNT
        : SCENE_QUEST_VAULT;

  const biomeFilter =
    kind === 'forge' || (!kind && idleMode === 'blacksmith')
      ? 'brightness(0.9) contrast(1.06)'
      : BIOME_FILTERS[biomeHue]?.filter ?? 'brightness(0.88) contrast(1.06)';

  useEffect(() => {
    const img = new Image();
    img.src = backdropUrl;
    img.onload = () => {
      bgImgRef.current = img;
    };
  }, [backdropUrl]);

  useEffect(() => {
    let rafId = 0;
    const startMs = performance.now();
    let lastTs = startMs;
    const sparks: Spark[] = [];
    let lastBeat = -1;
    let burstFired = false;

    const relicColor = outcome?.relicFound ? RARITY_HEX[outcome.relicFound.rarity] : '#fbbf24';

    function spawnSparks(cx: number, cy: number, color: string, count: number, spread = 220) {
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * (0.1 + Math.random() * 0.8);
        const spd = 70 + Math.random() * spread;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.55,
          color,
          size: 2.2 + Math.random() * 3,
        });
      }
    }

    function frame(now: number) {
      const dtSec = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const elapsedSec = (now - startMs) / 1000;
      const timeSec = now / 1000;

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
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
          if (bgImgRef.current) {
            ctx.save();
            ctx.filter = biomeFilter;
            ctx.drawImage(bgImgRef.current, 0, 0, LOGICAL_W, LOGICAL_H);
            ctx.restore();
          }

          const scrim = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          scrim.addColorStop(0, 'rgba(13, 17, 23, 0.44)');
          scrim.addColorStop(0.6, 'rgba(13, 17, 23, 0.14)');
          scrim.addColorStop(1, 'rgba(13, 17, 23, 0.84)');
          ctx.fillStyle = scrim;
          ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

          if (!outcome) {
            // --- LIVE IDLE STAGE SCENE (BELOW CARD CHOICES) ---
            if (Math.random() < 0.18) {
              sparks.push({
                x: 120 + Math.random() * 620,
                y: GROUND_Y - 10 - Math.random() * 120,
                vx: (Math.random() - 0.5) * 18,
                vy: -24 - Math.random() * 24,
                life: 0,
                maxLife: 1.4,
                color:
                  idleMode === 'blacksmith'
                    ? '#fb923c'
                    : idleMode === 'gamble'
                      ? '#e879f9'
                      : '#fde047',
                size: 1.8,
              });
            }

            if (idleMode === 'blacksmith') {
              drawArenaBrazier(ctx, 110, GROUND_Y + 4, timeSec, false);
              drawArenaBrazier(ctx, LOGICAL_W - 110, GROUND_Y + 4, timeSec, false);
              const cycle = (elapsedSec * 0.9) % 1;
              drawForgeAnvil(ctx, 560, GROUND_Y, cycle, timeSec);
            } else if (idleMode === 'shop') {
              drawArenaBrazier(ctx, 120, GROUND_Y + 4, timeSec, false);
              drawTreasureChest(ctx, 560, GROUND_Y, 0.85, 'epic', timeSec, false);
            } else if (idleMode === 'gamble') {
              drawArenaBrazier(ctx, 110, GROUND_Y + 4, timeSec, true);
              drawArenaBrazier(ctx, LOGICAL_W - 110, GROUND_Y + 4, timeSec, true);
              drawTreasureChest(
                ctx,
                560,
                GROUND_Y,
                0.25 + Math.sin(timeSec * 2.4) * 0.12,
                'legendary',
                timeSec,
                false
              );
            }

            drawHeroSprite(ctx, heroClassId, {
              x: idleMode === 'camp' ? 375 : 320,
              y: GROUND_Y,
              facing: 1,
              scale: 1.18,
              timeSec,
              attackProgress: 0,
              hurtProgress: 0,
              walkPhase: 0,
              victory: false,
              skills: heroSkills,
            });

            if (companion) {
              drawCompanionSprite(ctx, companion.id, {
                x: idleMode === 'camp' ? 275 : 225,
                y: GROUND_Y,
                facing: 1,
                scale: 1.15,
                timeSec,
                actionProgress: 0,
                rank: companion.rank,
              });
            }
          } else if (kind === 'forge') {
            // --- RELIC ARMORY / FORGE SCENE ---
            const approach = Math.min(1, elapsedSec / 0.72);
            const heroX = 165 + approach * 135;
            const cycle = (elapsedSec * 1.5) % 1;
            const beatIndex = Math.floor(elapsedSec * 1.5);

            if (cycle > 0.46 && beatIndex !== lastBeat && beatIndex < 3) {
              lastBeat = beatIndex;
              spawnSparks(520, GROUND_Y - 52, relicColor, 24, 240);
              spawnSparks(520, GROUND_Y - 52, '#fde047', 12, 160);
              if (beatIndex > 0) soundFx.forge();
            }

            drawForgeAnvil(ctx, 520, GROUND_Y, beatIndex < 3 ? cycle : 0, timeSec);

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const glowY = GROUND_Y - 98 + Math.sin(timeSec * 3.8) * 6;
            const g = ctx.createRadialGradient(520, glowY, 3, 520, glowY, 32);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.4, relicColor);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(520, glowY, 32, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            drawHeroSprite(ctx, heroClassId, {
              x: heroX,
              y: GROUND_Y,
              facing: 1,
              scale: 1.16,
              timeSec,
              attackProgress: 0,
              hurtProgress: 0,
              walkPhase: approach < 1 ? elapsedSec : 0,
              victory: beatIndex >= 2,
              skills: heroSkills,
            });
          } else if (kind === 'book') {
            // --- ANCIENT SKILL BOOK SCENE ---
            const approach = Math.min(1, elapsedSec / 0.75);
            const heroX = 175 + approach * 145;
            if (approach >= 1 && !burstFired) {
              burstFired = true;
              spawnSparks(520, GROUND_Y - 70, '#c084fc', 28, 220);
              spawnSparks(520, GROUND_Y - 70, '#fde047', 18, 200);
              soundFx.passive();
            }
            if (Math.random() < 0.35) {
              sparks.push({
                x: 520 + (Math.random() - 0.5) * 70,
                y: GROUND_Y - 35,
                vx: (Math.random() - 0.5) * 24,
                vy: -60 - Math.random() * 40,
                life: 0,
                maxLife: 1.1,
                color: Math.random() < 0.5 ? '#fde047' : '#c084fc',
                size: 2.2,
              });
            }

            drawFloatingSkillTome(ctx, 520, GROUND_Y, timeSec);
            drawHeroSprite(ctx, heroClassId, {
              x: heroX,
              y: GROUND_Y,
              facing: 1,
              scale: 1.16,
              timeSec,
              attackProgress: 0,
              hurtProgress: 0,
              walkPhase: approach < 1 ? elapsedSec : 0,
              victory: approach >= 1,
              skills: heroSkills,
            });
          } else if (kind === 'training') {
            // --- GRANDMASTER TRAINING SCENE ---
            const cycle = (elapsedSec * 1.25) % 1;
            const beatIndex = Math.floor(elapsedSec * 1.25);
            if (cycle > 0.35 && beatIndex !== lastBeat && beatIndex < 3) {
              lastBeat = beatIndex;
              spawnSparks(520, GROUND_Y - 62, '#fbbf24', 22, 220);
              spawnSparks(520, GROUND_Y - 62, '#f8fafc', 12, 160);
              soundFx.hit();
            }

            const wobble =
              cycle > 0.32 && cycle < 0.72 && beatIndex < 3
                ? Math.sin((cycle - 0.32) * Math.PI * 3) * 0.16
                : 0;
            ctx.save();
            ctx.translate(525, GROUND_Y);
            ctx.rotate(wobble);
            ctx.fillStyle = '#451a03';
            ctx.fillRect(-7, -86, 14, 86);
            ctx.fillStyle = '#78350f';
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 2;
            ctx.fillRect(-32, -68, 64, 12);
            ctx.strokeRect(-32, -68, 64, 12);
            ctx.beginPath();
            ctx.arc(0, -90, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            drawHeroSprite(ctx, heroClassId, {
              x: 410,
              y: GROUND_Y,
              facing: 1,
              scale: 1.18,
              timeSec,
              attackProgress: beatIndex < 3 ? cycle : 0,
              hurtProgress: 0,
              victory: beatIndex >= 3,
              skills: heroSkills,
            });
          } else if ((kind === 'recruit' || kind === 'gamble') && outcome.companionRecruited) {
            // --- RECRUIT / FAMILIAR BONDING SCENE ---
            const approach = Math.min(1, elapsedSec / 0.8);
            const heroX = 180 + approach * 165;
            const compX = 640 - approach * 145;

            if (approach >= 1 && !burstFired) {
              burstFired = true;
              spawnSparks(425, GROUND_Y - 45, '#38bdf8', 26, 200);
              spawnSparks(425, GROUND_Y - 45, '#fde047', 22, 180);
              soundFx.levelUp();
            }

            if (approach > 0.65) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.ellipse(425, GROUND_Y, 105, 22, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            drawHeroSprite(ctx, heroClassId, {
              x: heroX,
              y: GROUND_Y,
              facing: 1,
              scale: 1.16,
              timeSec,
              attackProgress: 0,
              hurtProgress: 0,
              walkPhase: approach < 1 ? elapsedSec : 0,
              victory: approach >= 1,
              skills: heroSkills,
            });

            drawCompanionSprite(ctx, outcome.companionRecruited.id, {
              x: compX,
              y: GROUND_Y,
              facing: -1,
              scale: 1.32,
              timeSec,
              actionProgress: approach >= 1 ? ((elapsedSec * 1.2) % 1) : 0,
              rank: outcome.companionRecruited.rank,
            });
          } else {
            // --- QUEST, GAMBLE RELIC, OR TREASURE SCENE ---
            const walkT = Math.min(1, elapsedSec / 0.82);
            const heroX = 145 + walkT * 215;
            const openProgress = Math.max(0, Math.min(1, (elapsedSec - 0.82) / 0.55));
            const isEmptyTrap = Boolean(outcome.foundNothing);

            if (openProgress > 0.35 && !burstFired) {
              burstFired = true;
              if (isEmptyTrap) {
                spawnSparks(520, GROUND_Y - 40, '#94a3b8', 18, 130);
                soundFx.defeat();
              } else {
                spawnSparks(520, GROUND_Y - 40, relicColor, 30, 260);
                spawnSparks(520, GROUND_Y - 40, '#fde047', 16, 200);
              }
            }

            drawTreasureChest(
              ctx,
              520,
              GROUND_Y,
              openProgress,
              outcome.relicFound?.rarity ?? (outcome.expGained > 30 ? 'epic' : 'rare'),
              timeSec,
              isEmptyTrap
            );

            if (openProgress >= 0.85 && !isEmptyTrap) {
              drawPixelVictoryPillar(ctx, heroX, GROUND_Y, timeSec, 0.72);
            }

            drawHeroSprite(ctx, heroClassId, {
              x: heroX,
              y: GROUND_Y,
              facing: 1,
              scale: 1.16,
              timeSec,
              attackProgress:
                elapsedSec > 0.7 && elapsedSec < 1.02 ? (elapsedSec - 0.7) / 0.32 : 0,
              hurtProgress: isEmptyTrap && openProgress > 0.35 && openProgress < 0.85 ? 0.5 : 0,
              walkPhase: walkT < 1 ? elapsedSec : 0,
              victory: openProgress >= 1 && !isEmptyTrap,
              skills: heroSkills,
            });
          }

          // Update & Draw Crisp Pixel Sparks
          for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.life += dtSec;
            s.x += s.vx * dtSec;
            s.y += s.vy * dtSec;
            s.vy += 260 * dtSec;
            if (s.life >= s.maxLife) {
              sparks.splice(i, 1);
              continue;
            }
            ctx.globalAlpha = 1 - s.life / s.maxLife;
            ctx.fillStyle = s.color;
            const sz = Math.max(2, Math.round(s.size * 1.4));
            ctx.fillRect(Math.round(s.x - sz / 2), Math.round(s.y - sz / 2), sz, sz);
          }
          ctx.globalAlpha = 1;

          // Subtle Scene Title Stamp
          ctx.font = '700 13px "Cinzel", serif';
          ctx.fillStyle = outcome?.foundNothing
            ? 'rgba(248, 113, 113, 0.95)'
            : 'rgba(248, 250, 252, 0.92)';
          ctx.textAlign = 'left';
          const stamp = !outcome
            ? idleMode === 'blacksmith'
              ? `${stageName} · Master Blacksmith Anvil`
              : idleMode === 'shop'
                ? `${stageName} · Traveling Merchant Bazaar`
                : idleMode === 'gamble'
                  ? `${stageName} · Fortune Gamble Altar`
                  : `${stageName} · Ready for Action`
            : kind === 'forge'
              ? `Relic Armory · ${outcome.title}`
              : kind === 'book'
                ? `Ancient Skill Tome · ${outcome.title}`
                : kind === 'training'
                  ? `Grandmaster Training · ${outcome.title}`
                  : kind === 'recruit'
                    ? `Battle Familiar · ${outcome.title}`
                    : kind === 'gamble'
                      ? outcome.foundNothing
                        ? 'Fortune Altar · Cursed Roll — Nothing Won!'
                        : `Fortune Altar · ${outcome.title}`
                      : kind === 'treasure'
                        ? outcome.foundNothing
                          ? 'Treasure Hunter · Empty Trap — Nothing Found!'
                          : `Treasure Hunter · ${outcome.title}`
                        : `Gold Quest · ${outcome.title}`;
          ctx.fillText(stamp, 18, 26);

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [
    outcome?.id,
    outcome?.foundNothing,
    idleMode,
    heroClassId,
    companion?.id,
    companion?.rank,
    kind,
    biomeFilter,
    stageName,
  ]);

  return (
    <div className="rounded-xl overflow-hidden border border-white/12 bg-[#0D1117]">
      <div
        className={`relative w-full ${
          isPhone
            ? 'aspect-[860/320] max-h-[205px]'
            : 'aspect-[860/320] sm:aspect-[860/310] max-h-[215px] sm:max-h-[260px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain block mx-auto"
          aria-label={
            outcome
              ? `Animated ${outcome.sceneKind} turn scene for ${outcome.title}`
              : `Animated ${stageName} camp scene`
          }
        />
      </div>
    </div>
  );
}
