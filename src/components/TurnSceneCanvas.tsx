import { MouseEvent, useEffect, useRef } from 'react';
import {
  BIOME_FILTERS,
  RARITY_HEX,
  SCENE_BLACKSMITH_FORGE,
  SCENE_QUEST_VAULT,
  SCENE_WILDERNESS_HUNT,
  SHOP_SCENE_THEMES,
} from '../client/assets';
import { useLayoutMode } from '../client/layoutMode';
import { soundFx } from '../client/sound';
import {
  drawArenaBrazier,
  drawCompanionSprite,
  drawFloatingSkillTome,
  drawForgeAnvil,
  drawHeroSprite,
  drawMonsterSprite,
  drawPixelVictoryPillar,
  drawTreasureChest,
} from '../client/spriteRenderer';
import {
  HeroClassId,
  MonsterArchetype,
  PlayerCompanion,
  PlayerSkill,
  ShopDestinationId,
  StageCard,
  TurnActionOutcome,
} from '../shared/gameTypes';

export type IdleStageMode =
  | 'camp'
  | 'skill_draft'
  | 'relic_vault'
  | 'fight_select'
  | 'shop_select'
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

export interface HeroCheerFx {
  id: number;
  accent: string;
  label?: string;
}

interface TurnSceneCanvasProps {
  outcome: TurnActionOutcome | null;
  idleMode?: IdleStageMode;
  activeShopId?: ShopDestinationId | null;
  compact?: boolean;
  heroClassId: HeroClassId;
  heroSkills: PlayerSkill[];
  companion?: PlayerCompanion | null;
  biomeHue: string;
  stageName?: string;
  choiceCards?: StageCard[];
  hoveredChoiceIndex?: number | null;
  upgradeBurst?: UpgradeBurstFx | null;
  claimedChoiceFx?: ClaimedChoiceFx | null;
  cheerFx?: HeroCheerFx | null;
  onHoverChoiceIndex?: (idx: number | null) => void;
  onPickChoiceIndex?: (idx: number) => void;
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

interface CrossroadsNode {
  x: number;
  y: number;
  ctrlX: number;
  ctrlY: number;
  scale: number;
  hitR: number;
}

const LOGICAL_W = 860;
const LOGICAL_H = 310;
const GROUND_Y = 262;

// 3 diverging left-to-right trails with depth perspective (matches the 3 choice cards below)
const HERO_CROSSROADS_X = 134;
const HERO_CROSSROADS_Y = 258;
const CROSSROADS_NODES: CrossroadsNode[] = [
  { x: 468, y: 186, ctrlX: 295, ctrlY: 196, scale: 0.84, hitR: 62 },
  { x: 618, y: 224, ctrlX: 380, ctrlY: 234, scale: 0.94, hitR: 66 },
  { x: 760, y: 266, ctrlX: 445, ctrlY: 274, scale: 1.04, hitR: 70 },
];

function evalQuadBezier(
  t: number,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * x0 + 2 * u * t * cx + t * t * x1,
    y: u * u * y0 + 2 * u * t * cy + t * t * y1,
  };
}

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
    case 'merchant_shop':
      return card.shopDestinationId === 'arcane_academy' ? '#38bdf8' : '#fbbf24';
    case 'blacksmith_forge':
      return '#fb923c';
    case 'scrap_station':
      return card.shopDestinationId === 'alchemist_crucible'
        ? '#c084fc'
        : card.shopDestinationId === 'pawn_broker'
          ? '#34d399'
          : '#fb923c';
    case 'gamble_shrine':
      return card.shopDestinationId === 'cursed_dice_pit' ? '#fb7185' : '#e879f9';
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

interface ShopfrontStyle {
  awningA: string;
  awningB: string;
  glow: string;
  signText: string;
  prop: 'market' | 'forge' | 'academy' | 'crucible' | 'pawn' | 'gamble' | 'dice';
}

function getShopfrontStyle(card?: StageCard): ShopfrontStyle {
  if (!card) {
    return {
      awningA: '#b45309',
      awningB: '#fef3c7',
      glow: '#fbbf24',
      signText: 'CAMP',
      prop: 'market',
    };
  }
  if (card.kind === 'shop_trip') {
    if (card.shopTripCategory === 'scrapping') {
      return {
        awningA: '#c2410c',
        awningB: '#431407',
        glow: '#fb923c',
        signText: 'SCRAPPING',
        prop: 'forge',
      };
    }
    if (card.shopTripCategory === 'gambling') {
      return {
        awningA: '#a21caf',
        awningB: '#3b0764',
        glow: '#e879f9',
        signText: 'GAMBLING',
        prop: 'gamble',
      };
    }
    return {
      awningA: '#b45309',
      awningB: '#fde68a',
      glow: '#fbbf24',
      signText: 'SHOPPING',
      prop: 'market',
    };
  }
  if (card.kind === 'blacksmith_forge') {
    return {
      awningA: '#9a3412',
      awningB: '#292524',
      glow: '#fb923c',
      signText: 'FORGE',
      prop: 'forge',
    };
  }
  if (card.kind === 'merchant_shop') {
    if (card.shopDestinationId === 'arcane_academy') {
      return {
        awningA: '#0369a1',
        awningB: '#0c4a6e',
        glow: '#38bdf8',
        signText: 'ACADEMY',
        prop: 'academy',
      };
    }
    return {
      awningA: '#b45309',
      awningB: '#fef08a',
      glow: '#fbbf24',
      signText: 'CARAVAN',
      prop: 'market',
    };
  }
  if (card.kind === 'scrap_station') {
    if (card.shopDestinationId === 'alchemist_crucible') {
      return {
        awningA: '#6d28d9',
        awningB: '#2e1065',
        glow: '#c084fc',
        signText: 'CRUCIBLE',
        prop: 'crucible',
      };
    }
    if (card.shopDestinationId === 'pawn_broker') {
      return {
        awningA: '#047857',
        awningB: '#064e3b',
        glow: '#34d399',
        signText: 'PAWN',
        prop: 'pawn',
      };
    }
    return {
      awningA: '#c2410c',
      awningB: '#292524',
      glow: '#fb923c',
      signText: 'SALVAGE',
      prop: 'forge',
    };
  }
  if (card.kind === 'gamble_shrine') {
    if (card.shopDestinationId === 'cursed_dice_pit') {
      return {
        awningA: '#be123c',
        awningB: '#3f0d1b',
        glow: '#fb7185',
        signText: 'DICE PIT',
        prop: 'dice',
      };
    }
    if (card.shopDestinationId === 'relic_roulette') {
      return {
        awningA: '#86198f',
        awningB: '#4a044e',
        glow: '#f0abfc',
        signText: 'ROULETTE',
        prop: 'gamble',
      };
    }
    return {
      awningA: '#7e22ce',
      awningB: '#f59e0b',
      glow: '#e879f9',
      signText: 'ALTAR',
      prop: 'gamble',
    };
  }
  return {
    awningA: '#b45309',
    awningB: '#fde68a',
    glow: '#fbbf24',
    signText: card.title.slice(0, 9).toUpperCase(),
    prop: 'market',
  };
}

function drawCrossroadsSignpost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec = 0,
  isBazaar = false
) {
  ctx.save();
  ctx.translate(x, y);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 18, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stone base plinth
  ctx.fillStyle = '#334155';
  ctx.fillRect(-8, -7, 16, 8);
  ctx.fillStyle = '#475569';
  ctx.fillRect(-6, -8, 12, 3);

  // Timber post
  ctx.fillStyle = '#3b1806';
  ctx.fillRect(-3.5, -56, 7, 50);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-1.5, -56, 2.5, 48);

  // Top iron finial cap
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-5, -58, 10, 3);

  // 3 pointing wooden arrows
  const boards = [
    { dy: -46, rot: -0.22, len: 24 },
    { dy: -34, rot: -0.02, len: 26 },
    { dy: -22, rot: 0.16, len: 23 },
  ];
  for (const b of boards) {
    ctx.save();
    ctx.translate(0, b.dy);
    ctx.rotate(b.rot);
    ctx.fillStyle = '#6b3410';
    ctx.strokeStyle = isBazaar ? '#fde04788' : '#fbbf2466';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-4, -4.5);
    ctx.lineTo(b.len - 5, -4.5);
    ctx.lineTo(b.len, 0);
    ctx.lineTo(b.len - 5, 4.5);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Warm swinging tavern lantern on bazaar signpost
  if (isBazaar) {
    const swing = Math.sin(timeSec * 2.6) * 0.1;
    ctx.save();
    ctx.translate(-3, -52);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -2);
    ctx.stroke();

    ctx.translate(-14, -2);
    ctx.rotate(swing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 7);
    ctx.stroke();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createRadialGradient(0, 11, 2, 0, 11, 22);
    lg.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    lg.addColorStop(0.5, 'rgba(251, 191, 36, 0.28)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(0, 11, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-3.5, 7, 7, 9);
    ctx.strokeRect(-3.5, 7, 7, 9);
    ctx.restore();
  }

  ctx.restore();
}

function drawBazaarFestoonGarland(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  sag: number,
  lanternCount: number,
  timeSec: number,
  accentColor: string
) {
  const mx = (x1 + x2) * 0.5;
  const my = (y1 + y2) * 0.5 + sag;

  ctx.save();
  // Dark braided rope line
  ctx.strokeStyle = 'rgba(30, 24, 18, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();

  // Warm hanging paper/brass bazaar lanterns along the catenary curve
  for (let i = 1; i <= lanternCount; i++) {
    const t = i / (lanternCount + 1);
    const pt = evalQuadBezier(t, x1, y1, mx, my, x2, y2);
    const sway = Math.sin(timeSec * 2.2 + i * 1.1) * 1.6;
    const lx = pt.x + sway;
    const ly = pt.y + 6;
    const color = i % 2 === 0 ? accentColor : '#fde047';

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 16);
    glow.addColorStop(0, color + 'aa');
    glow.addColorStop(0.5, color + '33');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 3.2, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(lx, ly - 0.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShopfrontStall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  style: ShopfrontStyle,
  focused: boolean,
  timeSec: number
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);

  // Subtle overhead spotlight beam when hovered / focused
  if (focused) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createLinearGradient(0, -175, 0, 12);
    beam.addColorStop(0, style.glow + '00');
    beam.addColorStop(0.35, style.glow + '2e');
    beam.addColorStop(1, style.glow + '08');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-26, -175);
    ctx.lineTo(26, -175);
    ctx.lineTo(74, 12);
    ctx.lineTo(-74, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Ground shadow + stone stoop foundation
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 64, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Woven welcome rug spilling out onto the bazaar cobblestone path
  ctx.fillStyle = style.awningA;
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(20, 0);
  ctx.lineTo(28, 12);
  ctx.lineTo(-28, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = focused ? '#fef08a' : style.glow + '99';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Warm invitation aura behind pavilion
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.58 + Math.sin(timeSec * 3.2) * 0.16;
  const g = ctx.createRadialGradient(0, -40, 10, 0, -40, focused ? 94 : 66);
  g.addColorStop(0, style.glow + (focused ? 'aa' : '58'));
  g.addColorStop(0.55, style.glow + (focused ? '38' : '1c'));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = focused ? 1 : pulse;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -40, focused ? 94 : 66, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Optional Forge Stone Chimney rising behind the gable roof
  if (style.prop === 'forge') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(24, -124, 14, 34);
    ctx.fillStyle = '#475569';
    ctx.fillRect(22, -127, 18, 5);
    // Rising chimney smoke & glowing embers
    for (let s = 0; s < 3; s++) {
      const cy = -132 - ((timeSec * 22 + s * 14) % 36);
      const cx = 31 + Math.sin(timeSec * 2.5 + s * 1.7) * 5;
      const alpha = Math.max(0, 1 - (-cy - 132) / 36);
      ctx.fillStyle = s === 0 ? `rgba(251, 146, 60, ${alpha * 0.85})` : `rgba(148, 163, 184, ${alpha * 0.35})`;
      ctx.beginPath();
      ctx.arc(cx, cy, s === 0 ? 2.4 : 4.5 + (1 - alpha) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Timber & stone main pavilion walls
  ctx.fillStyle = '#151926';
  ctx.strokeStyle = focused ? '#fef08a' : style.glow + '99';
  ctx.lineWidth = focused ? 2.2 : 1.4;
  ctx.fillRect(-48, -80, 96, 80);
  ctx.strokeRect(-48, -80, 96, 80);

  // Subtle horizontal clapboard timber siding lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let wy = -70; wy < -30; wy += 9) {
    ctx.beginPath();
    ctx.moveTo(-46, wy);
    ctx.lineTo(46, wy);
    ctx.stroke();
  }

  // Warm interior hearthlight spilling from inside the stall
  const innerGrad = ctx.createRadialGradient(0, -50, 6, 0, -42, 52);
  innerGrad.addColorStop(0, style.glow + '66');
  innerGrad.addColorStop(0.65, style.glow + '22');
  innerGrad.addColorStop(1, 'rgba(11, 15, 24, 0.15)');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(-45, -77, 90, 74);

  // Side decorative leaded windows (left & right corners behind pillars)
  for (const wx of [-39, 27]) {
    ctx.fillStyle = style.glow + '38';
    ctx.fillRect(wx, -66, 12, 18);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(wx, -66, 12, 18);
    ctx.beginPath();
    ctx.moveTo(wx + 6, -66);
    ctx.lineTo(wx + 6, -48);
    ctx.moveTo(wx, -57);
    ctx.lineTo(wx + 12, -57);
    ctx.stroke();
  }

  // Sturdy carved timber pillars
  ctx.fillStyle = '#4a250d';
  ctx.fillRect(-50, -82, 8, 82);
  ctx.fillRect(42, -82, 8, 82);
  ctx.fillStyle = '#854d1e';
  ctx.fillRect(-48, -82, 2.5, 82);
  ctx.fillRect(44, -82, 2.5, 82);

  // Ornate wooden shop counter with gold inlay trim
  ctx.fillStyle = '#3b1806';
  ctx.fillRect(-44, -29, 88, 29);
  ctx.fillStyle = '#5c280b';
  ctx.fillRect(-38, -23, 76, 18);
  ctx.strokeStyle = style.glow + '45';
  ctx.lineWidth = 1;
  ctx.strokeRect(-38, -23, 76, 18);
  // Countertop ledge
  ctx.fillStyle = '#854d1e';
  ctx.fillRect(-48, -33, 96, 6);
  ctx.strokeStyle = focused ? '#fef08a' : 'rgba(254, 240, 138, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(-48, -33, 96, 6);

  // Rich Bespoke Animated Shop Interior Props
  if (style.prop === 'market') {
    // Merchant wooden wagon wheel leaning on left
    ctx.save();
    ctx.translate(-52, -14);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    for (let sp = 0; sp < 4; sp++) {
      const a = (sp * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -11, Math.sin(a) * -11);
      ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
      ctx.stroke();
    }
    ctx.restore();

    // Open gilded treasure chest overflowing with gold
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-24, -49, 26, 16);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(-11, -49, 10, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-24, -49, 26, 16);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-13, -43, 4, 6);

    // Tall stacked gold coin piles + crimson potion bottle
    for (let c = 0; c < 5; c++) {
      ctx.fillStyle = c % 2 === 0 ? '#f59e0b' : '#fef08a';
      ctx.fillRect(8, -36 - c * 3.2, 13, 2.6);
    }
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(27, -38, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(25, -47, 4, 5);
  } else if (style.prop === 'forge') {
    // Roaring stone furnace arch in background
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(16, -34, 16, Math.PI, 0);
    ctx.fill();
    const emberR = 9 + Math.sin(timeSec * 9) * 1.4;
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(16, -34, emberR + 2.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(16, -34, emberR * 0.65, Math.PI, 0);
    ctx.fill();

    // Heavy iron Blacksmith Anvil + forged glowing blade on left
    ctx.fillStyle = '#475569';
    ctx.fillRect(-24, -41, 26, 8);
    ctx.beginPath();
    ctx.moveTo(-29, -45);
    ctx.lineTo(4, -45);
    ctx.lineTo(0, -39);
    ctx.lineTo(-22, -39);
    ctx.closePath();
    ctx.fill();
    // Glowing red-hot sword blade resting on anvil
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-23, -47);
    ctx.lineTo(2, -47);
    ctx.stroke();
  } else if (style.prop === 'academy') {
    // Floating illuminated Grimoire + orbiting cyan crystal
    const bob = Math.sin(timeSec * 3.4) * 3.5;
    // Open spellbook wings
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(-24, -48 + bob);
    ctx.quadraticCurveTo(-12, -56 + bob, 0, -49 + bob);
    ctx.quadraticCurveTo(12, -56 + bob, 24, -48 + bob);
    ctx.lineTo(20, -37 + bob);
    ctx.lineTo(0, -40 + bob);
    ctx.lineTo(-20, -37 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(-20, -47 + bob);
    ctx.quadraticCurveTo(-10, -53 + bob, 0, -48 + bob);
    ctx.quadraticCurveTo(10, -53 + bob, 20, -47 + bob);
    ctx.lineTo(17, -39 + bob);
    ctx.lineTo(0, -41 + bob);
    ctx.lineTo(-17, -39 + bob);
    ctx.closePath();
    ctx.fill();
    // Levitating diamond crystal above book
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -68 - bob * 0.7);
    ctx.lineTo(6, -59 - bob * 0.7);
    ctx.lineTo(0, -50 - bob * 0.7);
    ctx.lineTo(-6, -59 - bob * 0.7);
    ctx.closePath();
    ctx.fill();
  } else if (style.prop === 'crucible') {
    // Glowing alchemical cauldron over violet fire + potion flasks
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(0, -41, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6d28d9';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.ellipse(0, -52, 13, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Rising glowing alchemical bubbles
    for (let b = 0; b < 3; b++) {
      const bY = -54 - ((timeSec * 20 + b * 7) % 18);
      const bX = Math.sin(timeSec * 3.8 + b * 2.1) * 7;
      ctx.fillStyle = b % 2 === 0 ? '#e9d5ff' : '#34d399';
      ctx.beginPath();
      ctx.arc(bX, bY, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Flanking potion bottles
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(-25, -38, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(25, -38, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (style.prop === 'pawn') {
    // Tipping ornate golden Merchant Scales + ruby velvet cushion
    const tilt = Math.sin(timeSec * 2.1) * 0.14;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -33);
    ctx.lineTo(0, -61);
    ctx.stroke();

    ctx.save();
    ctx.translate(0, -56);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(20, 0);
    ctx.stroke();
    // Hanging pans
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-24, 12);
    ctx.moveTo(-20, 0);
    ctx.lineTo(-16, 12);
    ctx.moveTo(20, 0);
    ctx.lineTo(16, 12);
    ctx.moveTo(20, 0);
    ctx.lineTo(24, 12);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(-20, 12, 6.5, 0, Math.PI);
    ctx.arc(20, 12, 6.5, 0, Math.PI);
    ctx.fill();
    ctx.restore();
  } else if (style.prop === 'gamble') {
    // Spinning Jeweled Fortune Wheel + Velvet Altar Table
    ctx.fillStyle = '#581c87';
    ctx.fillRect(-34, -36, 68, 5);
    ctx.save();
    ctx.translate(0, -53);
    ctx.rotate(timeSec * (focused ? 2.8 : 0.9));
    const segColors = ['#e879f9', '#fbbf24', '#7e22ce', '#f59e0b', '#c026d3', '#38bdf8'];
    for (let s = 0; s < 6; s++) {
      ctx.fillStyle = segColors[s];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 16, (s * Math.PI) / 3, ((s + 1) * Math.PI) / 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Pointer triangle at top of wheel
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.lineTo(-4, -74);
    ctx.lineTo(4, -74);
    ctx.closePath();
    ctx.fill();
  } else {
    // Cursed Dice Pit: Crimson Velvet Table + 2 Floating Oversized Tumbling Dice
    ctx.fillStyle = '#881337';
    ctx.fillRect(-34, -36, 68, 5);
    const bobA = Math.sin(timeSec * 3.8) * 3;
    const bobB = Math.cos(timeSec * 3.4) * 3;
    // Left Die
    ctx.save();
    ctx.translate(-14, -50 + bobA);
    ctx.rotate(Math.sin(timeSec * 2.2) * 0.16);
    ctx.fillStyle = '#fff1f2';
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-9, -9, 18, 18, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#be123c';
    for (const [px, py] of [[-4, -4], [0, 0], [4, 4]]) {
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Right Die
    ctx.save();
    ctx.translate(14, -48 + bobB);
    ctx.rotate(-Math.sin(timeSec * 2.5) * 0.18);
    ctx.fillStyle = '#fff1f2';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-9, -9, 18, 18, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#be123c';
    for (const [px, py] of [[-4, -4], [4, -4], [-4, 4], [4, 4], [0, 0]]) {
      ctx.beginPath();
      ctx.arc(px, py, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Pitched Dark-Fantasy Slate Gable Peak above the Awning
  ctx.fillStyle = '#1e2433';
  ctx.beginPath();
  ctx.moveTo(-54, -96);
  ctx.lineTo(0, -114);
  ctx.lineTo(54, -96);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = focused ? '#fef08a' : style.glow + '88';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Pitched Striped Scalloped Bazaar Awning
  const stripes = 7;
  const roofW = 110;
  const stripeW = roofW / stripes;
  for (let i = 0; i < stripes; i++) {
    const sx = -roofW / 2 + i * stripeW;
    ctx.fillStyle = i % 2 === 0 ? style.awningA : style.awningB;
    ctx.beginPath();
    ctx.moveTo(sx + 2, -97);
    ctx.lineTo(sx + stripeW - 1, -97);
    ctx.lineTo(sx + stripeW, -75);
    ctx.lineTo(sx, -75);
    ctx.closePath();
    ctx.fill();
    // Scalloped hem with gold trim edge
    ctx.beginPath();
    ctx.arc(sx + stripeW / 2, -75, stripeW / 2, 0, Math.PI);
    ctx.fill();
  }
  ctx.strokeStyle = focused ? '#fef08a' : 'rgba(254, 240, 138, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-roofW / 2 + 2, -97);
  ctx.lineTo(roofW / 2 - 2, -97);
  ctx.stroke();

  // Dual swinging warm lanterns flanking the stall entrance
  for (const side of [-1, 1]) {
    const swing = Math.sin(timeSec * 3.1 + side) * 0.12;
    ctx.save();
    ctx.translate(side * 48, -73);
    ctx.rotate(swing);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 3, 9);
    ctx.stroke();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createRadialGradient(side * 3, 12, 1, side * 3, 12, 14);
    lg.addColorStop(0, '#fef08acc');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(side * 3, 12, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(side * 3, 12, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Gilded Hanging Crest Signboard Plaque
  ctx.fillStyle = focused ? '#1c182c' : '#0b0f19';
  ctx.strokeStyle = focused ? '#fef08a' : style.glow;
  ctx.lineWidth = focused ? 2.2 : 1.5;
  ctx.beginPath();
  ctx.roundRect(-44, -130, 88, 21, 6);
  ctx.fill();
  ctx.stroke();

  // Corner brass rivets on signboard
  ctx.fillStyle = focused ? '#fef08a' : style.glow;
  for (const rx of [-39, 39]) {
    ctx.beginPath();
    ctx.arc(rx, -119.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.font = '800 10.5px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = focused ? '#fef08a' : '#f8fafc';
  ctx.fillText(style.signText, 0, -119.5);

  ctx.restore();
}

export function TurnSceneCanvas({
  outcome,
  idleMode = 'camp',
  activeShopId = null,
  compact = false,
  heroClassId,
  heroSkills,
  companion = null,
  biomeHue,
  stageName = 'Frontier Camp',
  choiceCards = [],
  hoveredChoiceIndex = null,
  upgradeBurst = null,
  claimedChoiceFx = null,
  cheerFx = null,
  onHoverChoiceIndex,
  onPickChoiceIndex,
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
  const cheerFxRef = useRef<{ fx: HeroCheerFx; startMs: number } | null>(null);

  const isCrossroadsMode = idleMode === 'fight_select' || idleMode === 'shop_select';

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

  useEffect(() => {
    if (cheerFx) {
      cheerFxRef.current = { fx: cheerFx, startMs: performance.now() };
    }
  }, [cheerFx?.id]);

  const kind = outcome ? outcome.sceneKind : null;
  const shopTheme = activeShopId ? SHOP_SCENE_THEMES[activeShopId] : null;
  const backdropUrl = shopTheme
    ? shopTheme.backdropUrl
    : kind === 'forge' || (!kind && idleMode === 'blacksmith')
      ? SCENE_BLACKSMITH_FORGE
      : kind === 'training' ||
          kind === 'recruit' ||
          (!kind && (idleMode === 'camp' || idleMode === 'fight_select'))
        ? SCENE_WILDERNESS_HUNT
        : SCENE_QUEST_VAULT;

  const biomeFilter = shopTheme
    ? shopTheme.canvasFilter
    : kind === 'forge' || (!kind && idleMode === 'blacksmith')
      ? 'brightness(0.9) contrast(1.06)'
      : idleMode === 'skill_draft' || idleMode === 'relic_vault'
        ? 'brightness(0.84) contrast(1.12) saturate(1.18)'
        : idleMode === 'shop_select'
          ? 'brightness(0.82) contrast(1.08) saturate(1.12)'
          : BIOME_FILTERS[biomeHue]?.filter ?? 'brightness(0.88) contrast(1.06)';

  useEffect(() => {
    const img = new Image();
    img.src = backdropUrl;
    img.onload = () => {
      bgImgRef.current = img;
    };
  }, [backdropUrl]);

  // Hit-test pointer against the 3 visual crossroads destinations (enemies or shopfronts)
  function hitTestCrossroads(e: MouseEvent<HTMLCanvasElement>): number | null {
    if (!isCrossroadsMode || choiceCards.length === 0) return null;
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const lx = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
    const ly = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;

    let bestIdx: number | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < Math.min(3, choiceCards.length); i++) {
      const node = CROSSROADS_NODES[i];
      const cx = node.x;
      const cy = node.y - 44 * node.scale;
      const dist = Math.hypot(lx - cx, ly - cy);
      if (dist <= node.hitR + 14 && dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  useEffect(() => {
    let rafId = 0;
    const startMs = performance.now();
    let lastTs = startMs;
    const sparks: Spark[] = [];
    let lastBeat = -1;
    let burstFired = false;
    let lastUpgradeSparkId = -1;
    let lastClaimSparkId = -1;
    let lastCheerSparkId = -1;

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

      const isOrbShowcase = idleMode === 'skill_draft' || idleMode === 'relic_vault';
      const isRoadSelect = idleMode === 'fight_select' || idleMode === 'shop_select';

      const activeUpgrade = upgradeBurstRef.current;
      const upgradeElapsed = activeUpgrade ? (now - activeUpgrade.startMs) / 1000 : 99;
      const isUpgrading = Boolean(activeUpgrade && upgradeElapsed < 1.45);
      if (activeUpgrade && activeUpgrade.fx.id !== lastUpgradeSparkId) {
        lastUpgradeSparkId = activeUpgrade.fx.id;
        const hx = isOrbShowcase ? 285 : isRoadSelect ? HERO_CROSSROADS_X : idleMode === 'camp' ? 375 : 320;
        spawnSparks(hx, GROUND_Y - 64, activeUpgrade.fx.accent, 34, 260);
        spawnSparks(hx, GROUND_Y - 64, '#fef08a', 24, 210);
        spawnSparks(hx, GROUND_Y - 64, '#ffffff', 14, 150);
      }

      const activeCheer = cheerFxRef.current;
      const cheerElapsed = activeCheer ? (now - activeCheer.startMs) / 1000 : 99;
      const isCheering = Boolean(
        isUpgrading || (activeCheer && cheerElapsed < 1.35)
      );
      if (activeCheer && activeCheer.fx.id !== lastCheerSparkId) {
        lastCheerSparkId = activeCheer.fx.id;
        const hx = isOrbShowcase ? 285 : isRoadSelect ? HERO_CROSSROADS_X : idleMode === 'camp' ? 375 : 320;
        spawnSparks(hx, GROUND_Y - 72, activeCheer.fx.accent, 28, 250);
        spawnSparks(hx, GROUND_Y - 82, '#fef08a', 22, 220);
        spawnSparks(hx, GROUND_Y - 78, '#ffffff', 12, 160);
      }

      const activeClaim = claimedChoiceRef.current;
      const claimElapsed = activeClaim ? (now - activeClaim.startMs) / 1000 : 99;
      const isClaimFlying = Boolean(activeClaim && claimElapsed < 0.72);
      if (activeClaim && claimElapsed >= 0.24 && activeClaim.fx.id !== lastClaimSparkId) {
        lastClaimSparkId = activeClaim.fx.id;
        if (isRoadSelect) {
          const targetNode = CROSSROADS_NODES[activeClaim.fx.index] ?? CROSSROADS_NODES[1];
          spawnSparks(targetNode.x - 24, targetNode.y - 36, activeClaim.fx.color, 26, 220);
          spawnSparks(targetNode.x - 24, targetNode.y - 36, '#fef08a', 14, 160);
        } else {
          const hx = isOrbShowcase ? 285 : idleMode === 'camp' ? 375 : 320;
          spawnSparks(hx, GROUND_Y - 68, activeClaim.fx.color, 26, 230);
          spawnSparks(hx, GROUND_Y - 68, '#fef08a', 16, 170);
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
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
          if (bgImgRef.current) {
            ctx.save();
            ctx.filter = biomeFilter;
            ctx.drawImage(bgImgRef.current, 0, 0, LOGICAL_W, LOGICAL_H);
            ctx.restore();
          }

          const scrim = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          scrim.addColorStop(0, 'rgba(9, 13, 22, 0.52)');
          scrim.addColorStop(0.55, 'rgba(11, 16, 26, 0.2)');
          scrim.addColorStop(1, 'rgba(9, 13, 20, 0.9)');
          ctx.fillStyle = scrim;
          ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

          if (isRoadSelect) {
            // ==================== VISUAL 3-PATH CROSSROADS (HERO WALKS TO ENEMY OR SHOP) ====================
            const cards = choiceCardsRef.current;
            const isMarching = Boolean(isClaimFlying && activeClaim);
            const focusIdx = isMarching && activeClaim
              ? activeClaim.fx.index
              : hoveredIdxRef.current;

            // 0. Overhead Bazaar Night-Market Lantern Garlands (when choosing a shop destination)
            if (idleMode === 'shop_select') {
              // Warm hearthlight pool over the bazaar plaza floor
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const plazaGlow = ctx.createRadialGradient(480, GROUND_Y - 12, 20, 480, GROUND_Y - 12, 340);
              plazaGlow.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
              plazaGlow.addColorStop(0.6, 'rgba(249, 115, 22, 0.05)');
              plazaGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
              ctx.fillStyle = plazaGlow;
              ctx.fillRect(0, 80, LOGICAL_W, LOGICAL_H - 80);
              ctx.restore();

              // Draped warm festoon garlands strung across the bazaar canopy
              drawBazaarFestoonGarland(ctx, 28, 34, 410, 46, 26, 5, timeSec, '#fb923c');
              drawBazaarFestoonGarland(ctx, 410, 46, 765, 36, 24, 5, timeSec + 0.8, '#fbbf24');
              drawBazaarFestoonGarland(ctx, 765, 36, LOGICAL_W - 18, 62, 18, 3, timeSec + 1.4, '#e879f9');
            }

            // 1. Draw the 3 diverging cobblestone / earthen roads from the Hero crossroads to each destination
            for (let idx = 0; idx < Math.min(3, Math.max(3, cards.length)); idx++) {
              const card = cards[idx];
              const node = CROSSROADS_NODES[idx];
              const col = getChoiceOrbColor(card);
              const isHighlighted = focusIdx === idx;
              const isDimmed = isMarching && focusIdx !== idx;

              ctx.save();
              ctx.globalAlpha = isDimmed ? 0.35 : 1;

              // Outer earthen / cobblestone road trench
              ctx.lineCap = 'round';
              ctx.strokeStyle = 'rgba(10, 12, 18, 0.88)';
              ctx.lineWidth = idx === 2 ? 36 : idx === 1 ? 30 : 24;
              ctx.beginPath();
              ctx.moveTo(HERO_CROSSROADS_X + 18, HERO_CROSSROADS_Y);
              ctx.quadraticCurveTo(node.ctrlX, node.ctrlY, node.x, node.y + 4);
              ctx.stroke();

              // Inner warm road surface
              ctx.strokeStyle =
                idleMode === 'shop_select'
                  ? isHighlighted
                    ? 'rgba(164, 124, 76, 0.72)'
                    : 'rgba(88, 70, 56, 0.58)'
                  : isHighlighted
                    ? 'rgba(104, 82, 64, 0.62)'
                    : 'rgba(58, 49, 44, 0.52)';
              ctx.lineWidth = idx === 2 ? 25 : idx === 1 ? 20 : 16;
              ctx.beginPath();
              ctx.moveTo(HERO_CROSSROADS_X + 18, HERO_CROSSROADS_Y);
              ctx.quadraticCurveTo(node.ctrlX, node.ctrlY, node.x, node.y + 4);
              ctx.stroke();

              // Individual illuminated cobblestone tiles along the bazaar roads
              if (idleMode === 'shop_select') {
                const stones = 9;
                for (let s = 1; s < stones; s++) {
                  const st = s / stones;
                  const pt = evalQuadBezier(
                    st,
                    HERO_CROSSROADS_X + 24,
                    HERO_CROSSROADS_Y,
                    node.ctrlX,
                    node.ctrlY,
                    node.x - 16,
                    node.y + 4
                  );
                  const w = (7 + st * 4) * node.scale;
                  const h = (3.4 + st * 1.4) * node.scale;
                  ctx.fillStyle = isHighlighted
                    ? col + '55'
                    : 'rgba(203, 213, 225, 0.16)';
                  ctx.strokeStyle = isHighlighted
                    ? '#fef08a66'
                    : 'rgba(15, 23, 42, 0.55)';
                  ctx.lineWidth = 1;
                  ctx.beginPath();
                  ctx.ellipse(pt.x, pt.y, w, h, 0, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                }
              }

              // Stepping stone dashes + luminous path guide when hovered or marching
              ctx.strokeStyle = isHighlighted ? col : col + '55';
              ctx.lineWidth = isHighlighted ? 3.2 : 1.6;
              ctx.setLineDash([8, 10]);
              ctx.lineDashOffset = isHighlighted ? -timeSec * 36 : -timeSec * 10;
              ctx.beginPath();
              ctx.moveTo(HERO_CROSSROADS_X + 26, HERO_CROSSROADS_Y);
              ctx.quadraticCurveTo(node.ctrlX, node.ctrlY, node.x - 16, node.y + 4);
              ctx.stroke();
              ctx.setLineDash([]);

              // Destination clearing aura ring
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const auraR = (isHighlighted ? 62 : 44) * node.scale;
              const ringGrad = ctx.createRadialGradient(node.x, node.y + 4, 4, node.x, node.y + 4, auraR);
              ringGrad.addColorStop(0, col + (isHighlighted ? '77' : '30'));
              ringGrad.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = ringGrad;
              ctx.beginPath();
              ctx.ellipse(node.x, node.y + 4, auraR, auraR * 0.28, 0, 0, Math.PI * 2);
              ctx.fill();
              if (isHighlighted) {
                ctx.strokeStyle = '#fef08a';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(node.x, node.y + 4, auraR * 0.88, auraR * 0.24, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
              ctx.restore();

              ctx.restore();
            }

            // Crossroads wooden signpost & flanking torch brazier on left
            drawArenaBrazier(ctx, 42, HERO_CROSSROADS_Y + 6, timeSec, idleMode === 'shop_select');
            drawCrossroadsSignpost(ctx, 232, HERO_CROSSROADS_Y - 10, timeSec, idleMode === 'shop_select');

            // 2. Compute Hero & Companion position (idle at crossroads, OR physically marching down the chosen path!)
            let heroX = HERO_CROSSROADS_X;
            let heroY = HERO_CROSSROADS_Y;
            let heroScale = 1.06;
            let heroWalkPhase = 0;
            let heroAttack = 0;
            let compX = HERO_CROSSROADS_X - 66;
            let compY = HERO_CROSSROADS_Y + 2;

            if (isMarching && activeClaim) {
              const targetNode = CROSSROADS_NODES[activeClaim.fx.index] ?? CROSSROADS_NODES[1];
              const marchDur = 0.42;
              const rawT = Math.min(1, claimElapsed / marchDur);
              const easeT = 1 - Math.pow(1 - rawT, 2.2);
              const stopFrac = idleMode === 'fight_select' ? 0.82 : 0.86;
              const pt = evalQuadBezier(
                easeT * stopFrac,
                HERO_CROSSROADS_X,
                HERO_CROSSROADS_Y,
                targetNode.ctrlX,
                targetNode.ctrlY,
                targetNode.x,
                targetNode.y
              );
              heroX = pt.x;
              heroY = pt.y;
              heroScale = 1.06 + (targetNode.scale * 1.02 - 1.06) * easeT;
              heroWalkPhase = rawT < 0.96 ? timeSec * 1.9 : 0;
              if (idleMode === 'fight_select' && rawT >= 0.72) {
                heroAttack = Math.min(1, (rawT - 0.72) / 0.28);
              }
              // Companion trots slightly behind along the exact same road
              const compPt = evalQuadBezier(
                Math.max(0, easeT * stopFrac - 0.16),
                HERO_CROSSROADS_X - 54,
                HERO_CROSSROADS_Y + 2,
                targetNode.ctrlX - 30,
                targetNode.ctrlY + 2,
                targetNode.x - 42,
                targetNode.y + 2
              );
              compX = compPt.x;
              compY = compPt.y;

              // Boot dust / golden road trail sparks while running
              if (rawT < 0.92 && Math.random() < 0.75) {
                sparks.push({
                  x: heroX - 8 + (Math.random() - 0.5) * 10,
                  y: heroY - 2,
                  vx: -45 - Math.random() * 45,
                  vy: -18 - Math.random() * 28,
                  life: 0,
                  maxLife: 0.34,
                  color: activeClaim.fx.color,
                  size: 2.2,
                });
              }
            }

            // 3. Depth-sorted entities: render Path 0 (far), Path 1 (mid), Hero/Companion, Path 2 (near) cleanly by Y
            type DrawItem = { y: number; render: () => void };
            const drawQueue: DrawItem[] = [];

            for (let idx = 0; idx < Math.min(3, cards.length); idx++) {
              const card = cards[idx];
              const node = CROSSROADS_NODES[idx];
              const isFocused = focusIdx === idx;
              const isDimmed = isMarching && focusIdx !== idx;

              drawQueue.push({
                y: node.y,
                render: () => {
                  ctx.save();
                  ctx.globalAlpha = isDimmed ? 0.38 : 1;

                  if (idleMode === 'fight_select') {
                    const archetype: MonsterArchetype =
                      card.monsterStats?.archetype ??
                      (idx === 0 ? 'beast' : idx === 1 ? 'golem' : 'wraith');
                    const col = getChoiceOrbColor(card);
                    const monsterTaunt = isFocused
                      ? Math.max(0, Math.sin(timeSec * 4.5) * 0.32)
                      : 0;

                    drawMonsterSprite(ctx, archetype, {
                      x: node.x,
                      y: node.y,
                      facing: -1,
                      scale: node.scale * (isFocused ? 1.07 : 0.98),
                      timeSec: timeSec + idx * 0.7,
                      attackProgress: monsterTaunt,
                      hurtProgress: 0,
                    });

                    // Clean floating overhead path tag (LV X + Tier / Reward Rarity)
                    const labelY = node.y - 108 * node.scale + Math.sin(timeSec * 3 + idx) * 2.5;
                    const lvText = `LV.${card.monsterStats?.level ?? 1} ${(card.fightTier ?? 'normal').toUpperCase()}`;
                    ctx.font = '800 10px ui-monospace, SFMono-Regular, monospace';
                    const tw = Math.max(76, ctx.measureText(lvText).width + 18);
                    ctx.fillStyle = isFocused ? 'rgba(18, 22, 34, 0.96)' : 'rgba(11, 15, 24, 0.86)';
                    ctx.strokeStyle = isFocused ? '#fef08a' : col;
                    ctx.lineWidth = isFocused ? 2 : 1.3;
                    ctx.beginPath();
                    ctx.roundRect(node.x - tw / 2, labelY - 10, tw, 20, 6);
                    ctx.fill();
                    ctx.stroke();

                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillStyle = isFocused ? '#fef08a' : col;
                    ctx.fillText(lvText, node.x, labelY);
                  } else {
                    const shopStyle = getShopfrontStyle(card);
                    drawShopfrontStall(
                      ctx,
                      node.x,
                      node.y,
                      node.scale * (isFocused ? 1.06 : 0.98),
                      shopStyle,
                      isFocused,
                      timeSec + idx * 0.6
                    );
                  }

                  ctx.restore();
                },
              });
            }

            // Queue Companion & Hero sorted by Y so Hero naturally passes in front of Path 0 and behind Path 2 when appropriate
            if (companion) {
              drawQueue.push({
                y: compY,
                render: () => {
                  drawCompanionSprite(ctx, companion.id, {
                    x: compX,
                    y: compY,
                    facing: 1,
                    scale: heroScale * 0.96,
                    timeSec,
                    actionProgress: isMarching ? (timeSec * 1.4) % 1 : 0,
                    rank: companion.rank,
                  });
                },
              });
            }

            drawQueue.push({
              y: heroY + 1,
              render: () => {
                drawHeroSprite(ctx, heroClassId, {
                  x: heroX,
                  y: heroY,
                  facing: 1,
                  scale: heroScale,
                  timeSec,
                  attackProgress: heroAttack,
                  hurtProgress: 0,
                  walkPhase: heroWalkPhase,
                  victory: isUpgrading,
                  skills: heroSkills,
                });
              },
            });

            drawQueue.sort((a, b) => a.y - b.y);
            for (const item of drawQueue) item.render();

            // Subtle top-left world prompt
            ctx.save();
            ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
            ctx.textAlign = 'left';
            ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
            ctx.fillText(
              idleMode === 'fight_select' ? 'CHOOSE YOUR PATH TO BATTLE' : 'CHOOSE YOUR DESTINATION',
              18,
              24
            );
            ctx.restore();

            // Ambient fireflies / floating lantern embers
            if (Math.random() < 0.24) {
              sparks.push({
                x: 120 + Math.random() * 680,
                y: GROUND_Y - 10 - Math.random() * 110,
                vx: (Math.random() - 0.5) * 16,
                vy: -22 - Math.random() * 24,
                life: 0,
                maxLife: 1.4,
                color: idleMode === 'shop_select' ? '#fde047' : '#fb923c',
                size: 1.9,
              });
            }
          } else if (!outcome || isOrbShowcase) {
            if (isOrbShowcase) {
              // --- INTERACTIVE 3-ORB SANCTUARY / RELIC VAULT SHOWCASE ---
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

              // 3 Floating Arcane Skill Orbs / Relic Gems on the Right Sanctuary Pedestal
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
                // Stone altar dais under the 3 skill orbs
                ctx.save();
                ctx.fillStyle = 'rgba(15, 22, 36, 0.85)';
                ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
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

              // Draw the 3 floating choice crystals / relic gems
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
                ctx.rotate(isClaimedThis ? timeSec * 10 : Math.sin(timeSec * 1.6 + idx) * 0.14);
                ctx.fillStyle = '#0c1220';
                ctx.strokeStyle = isFocused || isClaimedThis ? '#fef08a' : col;
                ctx.lineWidth = isFocused || isClaimedThis ? 2.6 : 1.6;

                if (idleMode === 'relic_vault') {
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

              drawHeroSprite(ctx, heroClassId, {
                x: heroX,
                y: GROUND_Y,
                facing: 1,
                scale: 1.24,
                timeSec,
                attackProgress: 0,
                hurtProgress: 0,
                walkPhase: 0,
                victory: isCheering || (isClaimFlying && claimElapsed >= 0.24),
                skills: heroSkills,
              });
            } else {
              // --- LIVE IDLE STAGE SCENE (9 UNIQUE SHOP INTERIORS + CAMP) ---
              const activeSparkColor =
                shopTheme?.sparkColor ??
                (idleMode === 'blacksmith'
                  ? '#fb923c'
                  : idleMode === 'gamble'
                    ? '#e879f9'
                    : '#fde047');

              if (Math.random() < 0.24) {
                sparks.push({
                  x: 120 + Math.random() * 620,
                  y: GROUND_Y - 10 - Math.random() * 120,
                  vx: (Math.random() - 0.5) * 18,
                  vy: -24 - Math.random() * 24,
                  life: 0,
                  maxLife: 1.4,
                  color: activeSparkColor,
                  size: 1.9,
                });
              }

              // Bespoke live animated foreground prop tailored to each of the 9 shops
              if (activeShopId === 'master_forge' || (!activeShopId && idleMode === 'blacksmith')) {
                drawArenaBrazier(ctx, 96, GROUND_Y + 4, timeSec, false);
                drawArenaBrazier(ctx, LOGICAL_W - 96, GROUND_Y + 4, timeSec, false);
                const cycle = (elapsedSec * 0.9) % 1;
                drawForgeAnvil(ctx, 590, GROUND_Y, cycle, timeSec);
              } else if (activeShopId === 'salvage_yard') {
                // Scrapyard smelting furnace + salvaged relic crates on right
                drawArenaBrazier(ctx, 102, GROUND_Y + 4, timeSec, false);
                drawForgeAnvil(ctx, 610, GROUND_Y, 0, timeSec);
                drawTreasureChest(ctx, 515, GROUND_Y + 2, 0.3, 'common', timeSec, false);
              } else if (activeShopId === 'arcane_academy') {
                drawFloatingSkillTome(ctx, 585, GROUND_Y, timeSec);
              } else if (activeShopId === 'marketplace_caravan') {
                drawTreasureChest(ctx, 595, GROUND_Y + 2, 0.82, 'epic', timeSec, false);
              } else if (activeShopId === 'alchemist_crucible') {
                // Rising glowing alchemy vapor plumes over central cauldron
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                const pulse = 0.55 + Math.sin(timeSec * 3.2) * 0.2;
                const g = ctx.createRadialGradient(435, GROUND_Y - 68, 6, 435, GROUND_Y - 68, 72);
                g.addColorStop(0, `rgba(192, 132, 252, ${0.42 * pulse})`);
                g.addColorStop(0.55, `rgba(52, 211, 153, ${0.24 * pulse})`);
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(435, GROUND_Y - 68, 72, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              } else if (activeShopId === 'pawn_broker') {
                // Antique golden shimmer over counter scales & relic showcase
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                const g = ctx.createRadialGradient(590, GROUND_Y - 72, 6, 590, GROUND_Y - 72, 68);
                g.addColorStop(0, 'rgba(52, 211, 153, 0.32)');
                g.addColorStop(0.6, 'rgba(251, 191, 36, 0.14)');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(590, GROUND_Y - 72, 68, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              } else if (activeShopId === 'relic_roulette') {
                // Live spinning jeweled Relic Roulette wheel on the right pedestal
                const wx = 595;
                const wy = GROUND_Y - 78;
                const wr = 52;
                ctx.save();
                ctx.translate(wx, wy);
                // Pedestal stand
                ctx.fillStyle = '#3b0764';
                ctx.strokeStyle = '#f0abfc';
                ctx.lineWidth = 2;
                ctx.fillRect(-10, wr - 4, 20, 34);
                ctx.fillRect(-34, wr + 26, 68, 8);
                ctx.strokeRect(-34, wr + 26, 68, 8);
                // Spinning wheel sectors
                ctx.save();
                ctx.rotate(timeSec * 1.15);
                const colors = ['#f59e0b', '#a855f7', '#38bdf8', '#f43f5e', '#a855f7', '#f59e0b', '#38bdf8', '#f43f5e'];
                for (let s = 0; s < 8; s++) {
                  const a0 = (s * Math.PI) / 4;
                  const a1 = ((s + 1) * Math.PI) / 4;
                  ctx.fillStyle = colors[s];
                  ctx.beginPath();
                  ctx.moveTo(0, 0);
                  ctx.arc(0, 0, wr, a0, a1);
                  ctx.closePath();
                  ctx.fill();
                  ctx.strokeStyle = '#0f172a';
                  ctx.lineWidth = 1.6;
                  ctx.stroke();
                }
                ctx.restore();
                // Gilded rim & pointer
                ctx.strokeStyle = '#fef08a';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.arc(0, 0, wr, 0, Math.PI * 2);
                ctx.stroke();
                ctx.fillStyle = '#1e1b4b';
                ctx.beginPath();
                ctx.arc(0, 0, 11, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.moveTo(0, -wr + 8);
                ctx.lineTo(-8, -wr - 10);
                ctx.lineTo(8, -wr - 10);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              } else if (activeShopId === 'fortune_altar') {
                drawTreasureChest(
                  ctx,
                  595,
                  GROUND_Y + 2,
                  0.3 + Math.sin(timeSec * 2.4) * 0.14,
                  'legendary',
                  timeSec,
                  false
                );
              } else if (activeShopId === 'cursed_dice_pit') {
                drawArenaBrazier(ctx, 108, GROUND_Y + 4, timeSec, true);
                drawArenaBrazier(ctx, LOGICAL_W - 108, GROUND_Y + 4, timeSec, true);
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

              const heroIdleX = idleMode === 'camp' ? 375 : 310;
              drawHeroSprite(ctx, heroClassId, {
                x: heroIdleX,
                y: GROUND_Y,
                facing: 1,
                scale: 1.18,
                timeSec,
                attackProgress: 0,
                hurtProgress: 0,
                walkPhase: 0,
                victory: isCheering,
                skills: heroSkills,
              });

              if (companion) {
                drawCompanionSprite(ctx, companion.id, {
                  x: idleMode === 'camp' ? 275 : 215,
                  y: GROUND_Y,
                  facing: 1,
                  scale: 1.15,
                  timeSec,
                  actionProgress: isCheering ? (timeSec * 2.4) % 1 : 0,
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
              victory: beatIndex >= 2 || isCheering,
              skills: heroSkills,
            });
          } else if (kind === 'book') {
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
              victory: approach >= 1 || isCheering,
              skills: heroSkills,
            });
          } else if (kind === 'training') {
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
              victory: beatIndex >= 3 || isCheering,
              skills: heroSkills,
            });
          } else if ((kind === 'recruit' || kind === 'gamble') && outcome.companionRecruited) {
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
              victory: approach >= 1 || isCheering,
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

          // Joyful Hero Cheer Halo Ring & Floating Cheer Sparks (on every item buy or reward pick)
          if (activeCheer && cheerElapsed < 1.35) {
            const ct = Math.min(1, cheerElapsed / 1.35);
            const hx = isOrbShowcase
              ? 285
              : isRoadSelect
                ? HERO_CROSSROADS_X
                : idleMode === 'camp'
                  ? 375
                  : 310;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const ringT = Math.min(1, cheerElapsed / 0.65);
            if (ringT < 1) {
              ctx.globalAlpha = (1 - ringT) * 0.85;
              ctx.strokeStyle = activeCheer.fx.accent;
              ctx.lineWidth = 3.5 * (1 - ringT) + 1;
              ctx.beginPath();
              ctx.ellipse(hx, GROUND_Y + 2, 26 + ringT * 96, 8 + ringT * 22, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (activeCheer.fx.label) {
              const floatY = GROUND_Y - 128 - ct * 28;
              ctx.globalAlpha = ct < 0.15 ? ct / 0.15 : Math.max(0, 1 - (ct - 0.6) / 0.4);
              ctx.font = '800 12px ui-monospace, SFMono-Regular, monospace';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#fef08a';
              ctx.fillText(activeCheer.fx.label, hx, floatY);
            }
            ctx.restore();
          }

          // Distinctive Card Stack / Upgrade Ascension Pillar Effect on Canvas
          if (isUpgrading && activeUpgrade) {
            const t = Math.min(1, upgradeElapsed / 1.45);
            const fade = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.55) / 0.45);
            const hx = isOrbShowcase
              ? 285
              : isRoadSelect
                ? HERO_CROSSROADS_X
                : idleMode === 'camp'
                  ? 375
                  : 310;

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const beamW = 76 * (1 - t * 0.25);
            const beam = ctx.createLinearGradient(hx, GROUND_Y, hx, 0);
            beam.addColorStop(0, `rgba(255, 255, 255, ${0.75 * fade})`);
            beam.addColorStop(0.35, `${activeUpgrade.fx.accent}bb`);
            beam.addColorStop(0.75, `rgba(251, 191, 36, ${0.42 * fade})`);
            beam.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = fade;
            ctx.fillStyle = beam;
            ctx.fillRect(hx - beamW / 2, 0, beamW, GROUND_Y + 6);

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
    activeShopId,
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
          compact
            ? isPhone
              ? 'aspect-[860/280] max-h-[126px]'
              : 'aspect-[860/280] max-h-[146px] sm:max-h-[164px]'
            : isPhone
              ? 'aspect-[860/300] max-h-[192px]'
              : 'aspect-[860/300] sm:aspect-[860/295] max-h-[218px] sm:max-h-[262px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          onMouseMove={
            isCrossroadsMode && onHoverChoiceIndex
              ? (e) => {
                  const hit = hitTestCrossroads(e);
                  onHoverChoiceIndex(hit);
                }
              : undefined
          }
          onMouseLeave={
            isCrossroadsMode && onHoverChoiceIndex ? () => onHoverChoiceIndex(null) : undefined
          }
          onClick={
            isCrossroadsMode && onPickChoiceIndex
              ? (e) => {
                  const hit = hitTestCrossroads(e);
                  if (hit !== null) {
                    onPickChoiceIndex(hit);
                  }
                }
              : undefined
          }
          className={`w-full h-full object-contain block mx-auto ${
            isCrossroadsMode && onPickChoiceIndex ? 'cursor-pointer' : ''
          }`}
          aria-label={
            outcome
              ? `Animated ${outcome.sceneKind} turn scene for ${outcome.title}`
              : isCrossroadsMode
                ? 'Interactive 3-path crossroads scene — click a destination to march there'
                : `Animated ${stageName} scene`
          }
        />
      </div>
    </div>
  );
}
