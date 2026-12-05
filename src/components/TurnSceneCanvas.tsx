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
  StageCard,
  TurnActionOutcome,
} from '../shared/gameTypes';

export type IdleStageMode =
  | 'camp'
  | 'skill_draft'
  | 'relic_vault'
  | 'fight_select'
  | 'blacksmith'
  | 'shop'
  | 'gamble';

export interface UpgradeBurstFx {
  id: number;
  title: string;
  badge: string;
  accent: string;
}

export interface ClaimedChoiceFx {
  id: number;
  index: number;
  color: string;
}

interface TurnSceneCanvasProps {
  outcome: TurnActionOutcome | null;
  idleMode?: IdleStageMode;
  heroClassId: HeroClassId;
  heroSkills: PlayerSkill[];
  companion?: PlayerCompanion | null;
  biomeHue: string;
  stageName?: string;
  choiceCards?: StageCard[];
  hoveredChoiceIndex?: number | null;
  upgradeBurst?: UpgradeBurstFx | null;
  claimedChoiceFx?: ClaimedChoiceFx | null;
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

function getChoiceOrbColor(card?: StageCard): string {
  if (!card) return '#fbbf24';
  switch (card.kind) {
    case 'turn_card':
    case 'choose_starter':
      return '#fb7185';
    case 'passive_skill':
    case 'skill_book':
      return '#c084fc';
    case 'choose_prep':
      return '#38bdf8';
    case 'choose_ultimate':
      return '#fbbf24';
    case 'slot_unlock':
      return card.slotUnlockKind === 'passive'
        ? '#c084fc'
        : card.slotUnlockKind === 'relic'
          ? '#fb923c'
          : '#34d399';
    case 'recruit':
      return '#34d399';
    case 'relic_vault':
      return card.offeredRelic
        ? card.offeredRelic.isScrap
          ? '#a8a29e'
          : RARITY_HEX[card.offeredRelic.rarity] ?? '#fb923c'
        : '#fb923c';
    case 'battle':
      return card.fightTier === 'easy'
        ? '#34d399'
        : card.fightTier === 'challenge'
          ? '#fb7185'
          : '#fbbf24';
    case 'shop_trip':
      return card.shopTripCategory === 'scrapping'
        ? '#fb923c'
        : card.shopTripCategory === 'gambling'
          ? '#e879f9'
          : '#fbbf24';
    case 'path_unlock':
      return card.pathId === 'Warrior'
        ? '#38bdf8'
        : card.pathId === 'Thief'
          ? '#facc15'
          : card.pathId === 'Ranger'
            ? '#34d399'
            : card.pathId === 'Necromancer'
              ? '#e879f9'
              : '#fbbf24';
    default:
      return '#fbbf24';
  }
}

export function TurnSceneCanvas({
  outcome,
  idleMode = 'camp',
  heroClassId,
  heroSkills,
  companion = null,
  biomeHue,
  stageName = 'Frontier Camp',
  choiceCards = [],
  hoveredChoiceIndex = null,
  upgradeBurst = null,
  claimedChoiceFx = null,
}: TurnSceneCanvasProps) {
  const { isPhone } = useLayoutMode();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const hoveredIdxRef = useRef<number | null>(hoveredChoiceIndex);
  hoveredIdxRef.current = hoveredChoiceIndex;
  const choiceCardsRef = useRef<StageCard[]>(choiceCards);
  choiceCardsRef.current = choiceCards;
  const upgradeBurstRef = useRef<{ fx: UpgradeBurstFx; startMs: number } | null>(null);
  const claimedChoiceRef = useRef<{ fx: ClaimedChoiceFx; startMs: number } | null>(null);

  useEffect(() => {
    if (upgradeBurst) {
      upgradeBurstRef.current = { fx: upgradeBurst, startMs: performance.now() };
    }
  }, [upgradeBurst?.id]);

  useEffect(() => {
    if (claimedChoiceFx) {
      claimedChoiceRef.current = { fx: claimedChoiceFx, startMs: performance.now() };
    }
  }, [claimedChoiceFx?.id]);

  const kind = outcome ? outcome.sceneKind : null;
  const backdropUrl =
    kind === 'forge' || (!kind && idleMode === 'blacksmith')
      ? SCENE_BLACKSMITH_FORGE
      : kind === 'training' ||
          kind === 'recruit' ||
          (!kind && (idleMode === 'camp' || idleMode === 'fight_select'))
        ? SCENE_WILDERNESS_HUNT
        : SCENE_QUEST_VAULT;

  const biomeFilter =
    kind === 'forge' || (!kind && idleMode === 'blacksmith')
      ? 'brightness(0.9) contrast(1.06)'
      : idleMode === 'skill_draft' || idleMode === 'relic_vault'
        ? 'brightness(0.84) contrast(1.12) saturate(1.18)'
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
    let lastUpgradeSparkId = -1;
    let lastClaimSparkId = -1;

    const relicColor = outcome?.relicFound ? RARITY_HEX[outcome.relicFound.rarity] : '#fbbf24';

    function spawnSparks(cx: number, cy: number, color: string, count: number, spread = 220) {
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * (0.08 + Math.random() * 0.84);
        const spd = 70 + Math.random() * spread;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.58,
          color,
          size: 2.2 + Math.random() * 3.2,
        });
      }
    }

    function frame(now: number) {
      const dtSec = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const elapsedSec = (now - startMs) / 1000;
      const timeSec = now / 1000;

      const isChoiceShowcase =
        idleMode === 'skill_draft' || idleMode === 'relic_vault' || idleMode === 'fight_select';
      const activeUpgrade = upgradeBurstRef.current;
      const upgradeElapsed = activeUpgrade ? (now - activeUpgrade.startMs) / 1000 : 99;
      const isUpgrading = Boolean(activeUpgrade && upgradeElapsed < 1.45);
      if (activeUpgrade && activeUpgrade.fx.id !== lastUpgradeSparkId) {
        lastUpgradeSparkId = activeUpgrade.fx.id;
        const hx = isChoiceShowcase ? 285 : idleMode === 'camp' ? 375 : 320;
        spawnSparks(hx, GROUND_Y - 64, activeUpgrade.fx.accent, 34, 260);
        spawnSparks(hx, GROUND_Y - 64, '#fef08a', 24, 210);
        spawnSparks(hx, GROUND_Y - 64, '#ffffff', 14, 150);
      }

      const activeClaim = claimedChoiceRef.current;
      const claimElapsed = activeClaim ? (now - activeClaim.startMs) / 1000 : 99;
      const isClaimFlying = Boolean(activeClaim && claimElapsed < 0.72);
      if (activeClaim && claimElapsed >= 0.24 && activeClaim.fx.id !== lastClaimSparkId) {
        lastClaimSparkId = activeClaim.fx.id;
        const hx = isChoiceShowcase ? 285 : idleMode === 'camp' ? 375 : 320;
        spawnSparks(hx, GROUND_Y - 68, activeClaim.fx.color, 26, 230);
        spawnSparks(hx, GROUND_Y - 68, '#fef08a', 16, 170);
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
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
          if (bgImgRef.current) {
            ctx.save();
            ctx.filter = biomeFilter;
            ctx.drawImage(bgImgRef.current, 0, 0, LOGICAL_W, LOGICAL_H);
            ctx.restore();
          }

          const scrim = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          scrim.addColorStop(0, 'rgba(9, 13, 22, 0.5)');
          scrim.addColorStop(0.58, 'rgba(11, 16, 26, 0.16)');
          scrim.addColorStop(1, 'rgba(9, 13, 20, 0.88)');
          ctx.fillStyle = scrim;
          ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

          if (!outcome || isChoiceShowcase) {
            if (isChoiceShowcase) {
              // --- INTERACTIVE 3-ORB SANCTUARY / RELIC VAULT / CHALLENGER SHOWCASE ---
              const cards = choiceCardsRef.current;
              const focusIdx =
                isClaimFlying && activeClaim
                  ? activeClaim.fx.index
                  : hoveredIdxRef.current !== null
                    ? hoveredIdxRef.current
                    : cards.length > 0
                      ? Math.floor(timeSec * 0.55) % Math.min(3, cards.length)
                      : 0;
              const focusColor = getChoiceOrbColor(cards[focusIdx]);
              const heroX = 285;

              // Volumetric cathedral light shafts from above
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              for (const beamX of [285, 575]) {
                const beamGrad = ctx.createLinearGradient(beamX, 0, beamX, GROUND_Y + 10);
                beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.14)');
                beamGrad.addColorStop(0.6, 'rgba(251, 191, 36, 0.05)');
                beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = beamGrad;
                ctx.beginPath();
                ctx.moveTo(beamX - 42, 0);
                ctx.lineTo(beamX + 42, 0);
                ctx.lineTo(beamX + 105, GROUND_Y + 10);
                ctx.lineTo(beamX - 105, GROUND_Y + 10);
                ctx.closePath();
                ctx.fill();
              }
              ctx.restore();

              // Flanking Cathedral Braziers
              drawArenaBrazier(ctx, 88, GROUND_Y + 4, timeSec, false);
              drawArenaBrazier(ctx, LOGICAL_W - 88, GROUND_Y + 4, timeSec, false);

              // Rotating Arcane Floor Sigil beneath Hero
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const pulse = 0.55 + Math.sin(timeSec * 3.1) * 0.2;
              const floorGrad = ctx.createRadialGradient(heroX, GROUND_Y, 6, heroX, GROUND_Y, 94);
              floorGrad.addColorStop(0, focusColor + '66');
              floorGrad.addColorStop(0.6, focusColor + '22');
              floorGrad.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = floorGrad;
              ctx.beginPath();
              ctx.ellipse(heroX, GROUND_Y + 2, 94, 22, 0, 0, Math.PI * 2);
              ctx.fill();

              ctx.strokeStyle = focusColor;
              ctx.globalAlpha = pulse;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.ellipse(heroX, GROUND_Y + 2, 74, 17, 0, 0, Math.PI * 2);
              ctx.stroke();

              // Orbiting rune ticks on the floor sigil
              for (let r = 0; r < 8; r++) {
                const ang = timeSec * 0.9 + (r * Math.PI) / 4;
                const rx = heroX + Math.cos(ang) * 74;
                const ry = GROUND_Y + 2 + Math.sin(ang) * 17;
                ctx.fillStyle = r % 2 === 0 ? '#fef08a' : focusColor;
                ctx.fillRect(Math.round(rx - 2), Math.round(ry - 2), 4, 4);
              }
              ctx.restore();

              // 3 Floating Arcane Skill Orbs / Tome Runes on the Right Sanctuary Pedestal
              const orbSlots = [
                { x: 505, y: 158 },
                { x: 595, y: 122 },
                { x: 685, y: 158 },
              ];

              // Open Radiant Vault Chest beneath the 3 Relic Orbs when choosing Victory Spoils
              if (idleMode === 'relic_vault') {
                const topRarity = cards[focusIdx]?.offeredRelic?.rarity ?? 'epic';
                drawTreasureChest(ctx, 595, GROUND_Y + 2, 1, topRarity, timeSec, false);
              } else {
                // Stone altar dais under the 3 skill/challenge orbs
                ctx.save();
                ctx.fillStyle = 'rgba(15, 22, 36, 0.85)';
                ctx.strokeStyle =
                  idleMode === 'fight_select'
                    ? 'rgba(251, 113, 133, 0.42)'
                    : 'rgba(251, 191, 36, 0.35)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.ellipse(595, GROUND_Y + 2, 138, 22, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
              }

              // Energy tether ribbon from focused orb into the hero
              const targetOrb = orbSlots[focusIdx] ?? orbSlots[1];
              const targetOrbY = targetOrb.y + Math.sin(timeSec * 3 + focusIdx * 1.4) * 7;
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const ribbonGrad = ctx.createLinearGradient(
                targetOrb.x,
                targetOrbY,
                heroX + 26,
                GROUND_Y - 68
              );
              ribbonGrad.addColorStop(0, focusColor + 'dd');
              ribbonGrad.addColorStop(0.5, '#fef08a88');
              ribbonGrad.addColorStop(1, focusColor + '22');
              ctx.strokeStyle = ribbonGrad;
              ctx.lineWidth = hoveredIdxRef.current !== null || isClaimFlying ? 3.8 : 2.2;
              ctx.beginPath();
              ctx.moveTo(targetOrb.x, targetOrbY);
              ctx.quadraticCurveTo(
                (targetOrb.x + heroX) * 0.5,
                Math.min(targetOrbY, GROUND_Y - 95) - 24 + Math.sin(timeSec * 4.5) * 10,
                heroX + 26,
                GROUND_Y - 68
              );
              ctx.stroke();
              ctx.restore();

              // Draw the 3 floating choice crystals / relic gems / battle crests
              orbSlots.forEach((slot, idx) => {
                const card = cards[idx];
                const col = getChoiceOrbColor(card);
                const isFocused = idx === focusIdx;
                const isClaimedThis = Boolean(isClaimFlying && activeClaim && activeClaim.fx.index === idx);
                let drawX = slot.x;
                let drawY = slot.y + Math.sin(timeSec * 2.8 + idx * 1.55) * 7;
                let rad = isFocused ? 23 : 16;
                let orbAlpha = isClaimFlying && !isClaimedThis ? 0.25 : 1;

                if (isClaimedThis && activeClaim) {
                  // Launch the claimed orb along a luminous arc directly into the hero!
                  const flyT = Math.min(1, claimElapsed / 0.26);
                  const ease = 1 - Math.pow(1 - flyT, 3);
                  const startX = slot.x;
                  const startY = drawY;
                  const endX = heroX + 10;
                  const endY = GROUND_Y - 68;
                  const ctrlX = (startX + endX) * 0.5;
                  const ctrlY = Math.min(startY, endY) - 65;
                  drawX =
                    (1 - ease) * (1 - ease) * startX +
                    2 * (1 - ease) * ease * ctrlX +
                    ease * ease * endX;
                  drawY =
                    (1 - ease) * (1 - ease) * startY +
                    2 * (1 - ease) * ease * ctrlY +
                    ease * ease * endY;
                  rad = 26 * (1 - flyT * 0.45);
                  orbAlpha = flyT >= 1 ? 0 : 1;
                }

                if (orbAlpha <= 0.02) return;

                ctx.save();
                ctx.globalAlpha = orbAlpha;
                ctx.globalCompositeOperation = 'lighter';
                const halo = ctx.createRadialGradient(drawX, drawY, 2, drawX, drawY, rad * 2.3);
                halo.addColorStop(0, '#ffffffdd');
                halo.addColorStop(0.35, col + (isFocused || isClaimedThis ? 'cc' : '66'));
                halo.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = halo;
                ctx.beginPath();
                ctx.arc(drawX, drawY, rad * 2.3, 0, Math.PI * 2);
                ctx.fill();

                ctx.translate(drawX, drawY);
                ctx.rotate(
                  isClaimedThis
                    ? timeSec * 10
                    : Math.sin(timeSec * 1.6 + idx) * 0.14
                );
                ctx.fillStyle = '#0c1220';
                ctx.strokeStyle = isFocused || isClaimedThis ? '#fef08a' : col;
                ctx.lineWidth = isFocused || isClaimedThis ? 2.6 : 1.6;

                if (idleMode === 'relic_vault') {
                  // Hexagonal Relic Gem Facet
                  ctx.beginPath();
                  for (let k = 0; k < 6; k++) {
                    const a = (k * Math.PI) / 3 - Math.PI / 6;
                    const px = Math.cos(a) * rad * 0.92;
                    const py = Math.sin(a) * rad * 0.92;
                    if (k === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                  }
                  ctx.closePath();
                  ctx.fill();
                  ctx.stroke();

                  ctx.fillStyle = col;
                  ctx.beginPath();
                  for (let k = 0; k < 6; k++) {
                    const a = (k * Math.PI) / 3 - Math.PI / 6;
                    const px = Math.cos(a) * rad * 0.54;
                    const py = Math.sin(a) * rad * 0.54;
                    if (k === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                  }
                  ctx.closePath();
                  ctx.fill();
                } else {
                  // Diamond Arcane Skill / Challenge Crystal
                  ctx.beginPath();
                  ctx.moveTo(0, -rad);
                  ctx.lineTo(rad * 0.72, 0);
                  ctx.lineTo(0, rad);
                  ctx.lineTo(-rad * 0.72, 0);
                  ctx.closePath();
                  ctx.fill();
                  ctx.stroke();

                  ctx.fillStyle = col;
                  ctx.beginPath();
                  ctx.moveTo(0, -rad * 0.54);
                  ctx.lineTo(rad * 0.36, 0);
                  ctx.lineTo(0, rad * 0.54);
                  ctx.lineTo(-rad * 0.36, 0);
                  ctx.closePath();
                  ctx.fill();
                }

                if (isFocused) {
                  ctx.strokeStyle = 'rgba(254, 240, 138, 0.8)';
                  ctx.lineWidth = 1.6;
                  ctx.beginPath();
                  ctx.ellipse(0, 0, rad + 10, (rad + 10) * 0.36, timeSec * 1.5, 0, Math.PI * 2);
                  ctx.stroke();
                }
                ctx.restore();
              });

              // Hero absorption shockwave when the claimed orb lands!
              if (isClaimFlying && activeClaim && claimElapsed >= 0.24) {
                const impT = Math.min(1, (claimElapsed - 0.24) / 0.44);
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = (1 - impT) * 0.9;
                ctx.strokeStyle = activeClaim.fx.color;
                ctx.lineWidth = 4 * (1 - impT) + 1;
                ctx.beginPath();
                ctx.ellipse(heroX, GROUND_Y - 56, 22 + impT * 92, 22 + impT * 92, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
              }

              // Ambient floating arcane embers
              if (Math.random() < 0.32) {
                sparks.push({
                  x: 160 + Math.random() * 560,
                  y: GROUND_Y - Math.random() * 90,
                  vx: (Math.random() - 0.5) * 20,
                  vy: -32 - Math.random() * 34,
                  life: 0,
                  maxLife: 1.35,
                  color: Math.random() < 0.5 ? focusColor : '#fef08a',
                  size: 2.1,
                });
              }

              // Companion perched beside the hero
              if (companion) {
                drawCompanionSprite(ctx, companion.id, {
                  x: heroX - 96,
                  y: GROUND_Y + 2,
                  facing: 1,
                  scale: 1.15,
                  timeSec,
                  actionProgress: hoveredIdxRef.current !== null || isClaimFlying ? (timeSec * 1.1) % 1 : 0,
                  rank: companion.rank,
                });
              }

              // Hero channeling arcane readiness / celebrating claim
              drawHeroSprite(ctx, heroClassId, {
                x: heroX,
                y: GROUND_Y,
                facing: 1,
                scale: 1.24,
                timeSec,
                attackProgress: 0,
                hurtProgress: 0,
                walkPhase: 0,
                victory: isUpgrading || (isClaimFlying && claimElapsed >= 0.24),
                skills: heroSkills,
              });
            } else {
              // --- LIVE IDLE STAGE SCENE (CAMP / SHOP / BLACKSMITH / GAMBLE) ---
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
              } else {
                drawArenaBrazier(ctx, 115, GROUND_Y + 4, timeSec, false);
                drawArenaBrazier(ctx, LOGICAL_W - 115, GROUND_Y + 4, timeSec, false);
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
                victory: isUpgrading,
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
              victory: beatIndex >= 2 || isUpgrading,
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
              victory: approach >= 1 || isUpgrading,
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
              victory: beatIndex >= 3 || isUpgrading,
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
              victory: approach >= 1 || isUpgrading,
              skills: heroSkills,
            });

            drawCompanionSprite(ctx, outcome.companionRecruited.id, {
              x: compX,
              y: GROUND_Y,
              facing: -1,
              scale: 1.32,
              timeSec,
              actionProgress: approach >= 1 ? (elapsedSec * 1.2) % 1 : 0,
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
              victory: (openProgress >= 1 && !isEmptyTrap) || isUpgrading,
              skills: heroSkills,
            });
          }

          // Distinctive Card Stack / Upgrade Ascension Pillar Effect on Canvas
          if (isUpgrading && activeUpgrade) {
            const t = Math.min(1, upgradeElapsed / 1.45);
            const fade = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.55) / 0.45);
            const hx = isChoiceShowcase ? 285 : idleMode === 'camp' ? 375 : 320;

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            // Golden-Prism Ascension Beam
            const beamW = 76 * (1 - t * 0.25);
            const beam = ctx.createLinearGradient(hx, GROUND_Y, hx, 0);
            beam.addColorStop(0, `rgba(255, 255, 255, ${0.75 * fade})`);
            beam.addColorStop(0.35, `${activeUpgrade.fx.accent}bb`);
            beam.addColorStop(0.75, `rgba(251, 191, 36, ${0.42 * fade})`);
            beam.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = fade;
            ctx.fillStyle = beam;
            ctx.fillRect(hx - beamW / 2, 0, beamW, GROUND_Y + 6);

            // Double expanding shockwave rings at hero's feet
            for (let ring = 0; ring < 2; ring++) {
              const rt = Math.max(0, Math.min(1, (upgradeElapsed - ring * 0.14) / 0.7));
              if (rt > 0 && rt < 1) {
                ctx.globalAlpha = (1 - rt) * 0.95;
                ctx.strokeStyle = ring === 0 ? '#fef08a' : activeUpgrade.fx.accent;
                ctx.lineWidth = 4 * (1 - rt) + 1;
                ctx.beginPath();
                ctx.ellipse(hx, GROUND_Y + 2, 34 + rt * 140, 10 + rt * 32, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
            }
            ctx.restore();
          }

          // Update & Draw Crisp Pixel Sparks
          for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.life += dtSec;
            s.x += s.vx * dtSec;
            s.y += s.vy * dtSec;
            s.vy += 240 * dtSec;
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
            ? 'aspect-[860/300] max-h-[188px]'
            : 'aspect-[860/300] sm:aspect-[860/295] max-h-[210px] sm:max-h-[250px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain block mx-auto"
          aria-label={
            outcome
              ? `Animated ${outcome.sceneKind} turn scene for ${outcome.title}`
              : `Animated ${stageName} scene`
          }
        />
      </div>
    </div>
  );
}
