import {
  CompanionId,
  GearRarity,
  HeroClassId,
  MonsterArchetype,
  PlayerSkill,
} from '../shared/gameTypes';
import { getHeroArtStyle } from './heroArtStyle';
import { drawPixelAnimeHeroSprite } from './pixelAnimeHeroSprites';

export interface SpriteDrawOptions {
  x: number;
  y: number; // ground contact point (feet)
  facing: 1 | -1;
  scale?: number;
  timeSec: number;
  attackProgress: number; // 0 = idle, 0..1 = windup -> strike -> recovery
  hurtProgress: number; // 0..1 flash/recoil
  walkPhase?: number; // > 0 animates walking stride
  koProgress?: number; // 0..1 fall down
  victory?: boolean;
  shield?: number;
  skills?: PlayerSkill[];
  ghostAlpha?: number; // for afterimage clones
}

export interface CompanionDrawOptions {
  x: number;
  y: number;
  facing: 1 | -1;
  scale?: number;
  timeSec: number;
  actionProgress?: number; // 0..1 when companion acts
  rank?: number;
}

// ============================================================================
// DARK FANTASY PIXEL-ART SPRITE COMPILER & CACHE
// Automatically renders crisp pixel grids onto offscreen canvases with a 1-pixel
// dark obsidian outline (#08080e) for authentic 16-bit/32-bit dark fantasy art.
// ============================================================================

type PixelPalette = Record<string, string>;

interface CompiledSprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

const spriteCache = new Map<string, CompiledSprite>();

function compilePixelSprite(
  cacheKey: string,
  rows: string[],
  palette: PixelPalette,
  outlineColor = '#07070c'
): CompiledSprite {
  const cached = spriteCache.get(cacheKey);
  if (cached) return cached;

  const srcH = rows.length;
  const srcW = rows.reduce((m, r) => Math.max(m, r.length), 0);
  // Pad by 1 pixel on all 4 sides so the 1px dark outline never clips
  const w = srcW + 2;
  const h = srcH + 2;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas, w, h };

  const filled: boolean[][] = Array.from({ length: h }, () => Array(w).fill(false));
  for (let y = 0; y < srcH; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch !== '.' && ch !== ' ' && palette[ch]) {
        filled[y + 1][x + 1] = true;
      }
    }
  }

  // Pass 1: 1-pixel dark obsidian ink silhouette border (4-neighbor)
  if (outlineColor) {
    ctx.fillStyle = outlineColor;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (filled[y][x]) continue;
        const adj =
          (y > 0 && filled[y - 1][x]) ||
          (y < h - 1 && filled[y + 1][x]) ||
          (x > 0 && filled[y][x - 1]) ||
          (x < w - 1 && filled[y][x + 1]);
        if (adj) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  // Pass 2: Shaded dark-fantasy interior pixels
  for (let y = 0; y < srcH; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    }
  }

  const compiled = { canvas, w, h };
  spriteCache.set(cacheKey, compiled);
  return compiled;
}

function drawCompiledPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: CompiledSprite,
  pixelSize: number,
  offsetX = 0,
  offsetY = 0
): void {
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const drawW = Math.round(sprite.w * pixelSize);
  const drawH = Math.round(sprite.h * pixelSize);
  const dx = Math.round(-drawW / 2 + offsetX);
  const dy = Math.round(-drawH + offsetY);
  ctx.drawImage(sprite.canvas, dx, dy, drawW, drawH);
  ctx.imageSmoothingEnabled = prevSmooth;
}

function drawPixelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// ============================================================================
// DARK FANTASY HERO PIXEL ART MATRICES (32×32)
// ============================================================================

const VANGUARD_PALETTE: PixelPalette = {
  k: '#161b26', // obsidian iron shadow
  d: '#2c3547', // dark gothic plate
  s: '#5c6b82', // mid hammered steel
  l: '#9fb0c7', // bright steel highlight
  w: '#f1f5f9', // specular white steel
  g: '#b45309', // antique bronze-gold shadow
  G: '#f59e0b', // royal tarnished gold
  Y: '#fef08a', // blazing molten gold / visor eye
  r: '#5f111a', // deep crimson shadow cape
  R: '#9f1239', // royal crimson cape / plume
  c: '#e11d48', // bright crimson accent
  b: '#1e3a8a', // dark cobalt shield field
  B: '#2563eb', // cobalt shield highlight
  h: '#451a03', // dark wood hammer haft
  o: '#f97316', // molten hammer rune glow
};

// Suncrest Ironlord — Gothic Dread-Knight with winged greathelm, crimson cloak, tower shield & rune war-maul
const VANGUARD_IDLE_A = [
  '.........RR.....................',
  '.......RRcR.....G...............',
  '......RRrR....gGGg......GG......',
  '......Rr....gkdssdkg...GssG.....',
  '.....Rr....gdlslllsdg..GsosG....',
  '.....R.....gdskkkkksdg.GsYsG....',
  '...........gdskkYYksdg.GsosG....',
  '...........gdskkkkksdg..GssG....',
  '........GGGGkdssssdkGG..GGh.....',
  '.......GdlsGGkddddkGslG..h......',
  '......GdlsdGkdkGGkdkdsdG.h......',
  '.....rGdddGGkdRGGkdkdddGh.......',
  '....rrGddG.GkdRYYkdkGGGGG.......',
  '...rRr.GG..GkdRGGkdGbbBGG.......',
  '...rRr.....GkdRGRkdGbBYBG.......',
  '..rRrR.....GkdkGGkdGbYYBG.......',
  '..rRrr.....gGGkddkGGbBYBG.......',
  '..rRrr......ggkddkggbbBBG.......',
  '..rRrr......kdssddskGbbGG.......',
  '...rr.......kdsGddskGbBG........',
  '...rr.......kddkkddk.GG.........',
  '............kds..sdk............',
  '............kls..slk............',
  '............kGk..kGk............',
  '............kds..sdk............',
  '...........kkds..sdkk...........',
  '...........kddk..kddk...........',
  '..........kdlsd..dsldk..........',
  '..........kkkkk..kkkkk..........',
];

const VANGUARD_IDLE_B = [
  '........RR......................',
  '......RRcR......G...............',
  '.....RRrR.....gGGg.......GG.....',
  '.....Rr.....gkdssdkg....GssG....',
  '....Rr.....gdlslllsdg...GsosG...',
  '....R......gdskkkkksdg..GsYsG...',
  '...........gdskkYYksdg..GsosG...',
  '...........gdskkkkksdg...GssG...',
  '........GGGGkdssssdkGG...GGh....',
  '.......GdlsGGkddddkGslG...h.....',
  '......GdlsdGkdkGGkdkdsdG..h.....',
  '....rrGdddGGkdRGGkdkdddG.h......',
  '...rRrGddG.GkdRYYkdkGGGGG.......',
  '..rRrr.GG..GkdRGGkdGbbBGG.......',
  '..rRrR.....GkdRGRkdGbBYBG.......',
  '.rRrRr.....GkdkGGkdGbYYBG.......',
  '.rRrrr.....gGGkddkGGbBYBG.......',
  '..rRrr......ggkddkggbbBBG.......',
  '..rRrr......kdssddskGbbGG.......',
  '...rr.......kdsGddskGbBG........',
  '............kddkkddk.GG.........',
  '............kds..sdk............',
  '............kls..slk............',
  '............kGk..kGk............',
  '............kds..sdk............',
  '...........kkds..sdkk...........',
  '...........kddk..kddk...........',
  '..........kdlsd..dsldk..........',
  '..........kkkkk..kkkkk..........',
];

const VANGUARD_ATTACK = [
  '............RR..................',
  '..........RRcR....G.............',
  '........RRrR....gGGg............',
  '.......Rr.....gkdssdkg..........',
  '......Rr.....gdlslllsdg.........',
  '.............gdskkkkksdg........',
  '.............gdskkYYksdg........',
  '.............gdskkkkksdg........',
  '.........GGGGkdssssdkGG.....GG..',
  '........GdlsGGkddddkGslG...GssG.',
  '......rGdlsdGkdkGGkdkdsdG.GsosG.',
  '....rrRGdddGGkdRGGkdkdhhhGGsYsG.',
  '...rRrrGddG.GkdRYYkdkhhhhhGsosG.',
  '..rRrr..GG..GkdRGGkdGbbBG..GssG.',
  '..rRr.......GkdRGRkdGbBYBG..GG..',
  '.rRrr.......GkdkGGkdGbYYBG......',
  '.rrr........gGGkddkGGbBYBG......',
  '............ggkddkggbbBBG.......',
  '...........kdssddsk.GbbGG.......',
  '...........kdsGddsk..GbBG.......',
  '..........kddk..kddk..GG........',
  '..........kds....sdk............',
  '.........kls......slk...........',
  '.........kGk......kGk...........',
  '........kds........sdk..........',
  '........kddk......kddk..........',
  '.......kdlsd......dsldk.........',
  '.......kkkkk......kkkkk.........',
];

const VANGUARD_VICTORY = [
  '.....................GG.........',
  '....................GssG........',
  '...................GsosG........',
  '...................GsYsG........',
  '........RR.........GsosG........',
  '......RRcR....G.....GssG........',
  '.....RRrR...gGGg.....GG.........',
  '.....Rr...gkdssdkg...h..........',
  '....Rr...gdlslllsdg..h..........',
  '.........gdskkkkksdg.h..........',
  '.........gdskkYYksdg.h..........',
  '.........gdskkkkksdghG..........',
  '.......GGGGkdssssdkGGG..........',
  '......GdlsGGkddddkGslG..........',
  '.....GdlsdGkdkGGkdkdsdG.........',
  '....rGdddGGkdRGGkdkdddG.........',
  '...rrGddG.GkdRYYkdGGGGG.........',
  '..rRr.GG..GkdRGGkdGbbBGG........',
  '..rRr.....GkdRGRkdGbBYBG........',
  '..rRr.....GkdkGGkdGbYYBG........',
  '..rrr.....gGGkddkGGbBYBG........',
  '...........ggkddkggbbBBG........',
  '...........kdssddskGbbGG........',
  '...........kdsGddskGbBG.........',
  '...........kddkkddk.GG..........',
  '...........kds..sdk.............',
  '...........kls..slk.............',
  '...........kGk..kGk.............',
  '..........kkds..sdkk............',
  '.........kdlsd..dsldk...........',
  '.........kkkkk..kkkkk...........',
];

const SHADOWBLADE_PALETTE: PixelPalette = {
  k: '#0f1119', // void black leather
  d: '#1e2230', // obsidian cloth
  m: '#333b50', // dark steel slate
  s: '#64748b', // silver bandolier / blade shadow
  l: '#cbd5e1', // moon-steel edge
  w: '#f8fafc', // blinding steel glint
  c: '#0284c7', // deep spectral cyan
  C: '#38bdf8', // glowing cyan eyes / rune
  E: '#bae6fd', // bright cyan gleam
  p: '#312e81', // midnight indigo scarf
  P: '#4338ca', // indigo highlight
  r: '#881337', // dried crimson trim
};

// Eclipse Nightstalker — Pointed Gothic Cowl, Glowing Cyan Eyes, Twin Curved Moon-Steel Kris Daggers
const SHADOWBLADE_IDLE_A = [
  '.............kkkk...............',
  '...........kkddddkk.............',
  '..........kddmmmmddk............',
  '.........kddkddddkddk...........',
  '........kddkkCCkCkkdk...........',
  '........kddkskkkskkdk...........',
  '.....pppkkddksssskdk............',
  '...ppPPppkddkkkkkdk.............',
  '..ppPpp..kssdddddssk............',
  '.ppP....kllkddmddkllk...........',
  'pp......kmmkdsmmsdkmk....w......',
  'p........kdkdsllsdkdk...wlw.....',
  '.........kdkddmsddkdk..wlCw.....',
  '.....l...kdkdsmmsdkdk.wlCs......',
  '....wl...kdkrddddrkdk.lCs.......',
  '...wlC....kdkddddkdk.ksk........',
  '..wlCs....kkdkddkdkk.kk.........',
  '..lCs.....kdkkddkkdk............',
  '..........kdk....kdk............',
  '.........kdk......kdk...........',
  '.........ksk......ksk...........',
  '........kllk......kllk..........',
  '........kdk........kdk..........',
  '.......kddk........kddk.........',
  '......kdddk........kdddk........',
  '......kkkk..........kkkk........',
];

const SHADOWBLADE_IDLE_B = [
  '.............kkkk...............',
  '...........kkddddkk.............',
  '..........kddmmmmddk............',
  '.........kddkddddkddk...........',
  '........kddkkCEkEkkdk...........',
  '........kddkskkkskkdk...........',
  '....ppppkkddksssskdk............',
  '..ppPPpppkddkkkkkdk.............',
  '.ppPpp...kssdddddssk............',
  'ppP.....kllkddmddkllk.....w.....',
  'p.......kmmkdsmmsdkmk....wlw....',
  '.........kdkdsllsdkdk...wlCw....',
  '.........kdkddmsddkdk..wlCs.....',
  '....l....kdkdsmmsdkdk..lCs......',
  '...wl....kdkrddddrkdk.ksk.......',
  '..wlC.....kdkddddkdk..kk........',
  '.wlCs.....kkdkddkdkk............',
  '.lCs......kdkkddkkdk............',
  '..........kdk....kdk............',
  '.........kdk......kdk...........',
  '.........ksk......ksk...........',
  '........kllk......kllk..........',
  '........kdk........kdk..........',
  '.......kddk........kddk.........',
  '......kdddk........kdddk........',
  '......kkkk..........kkkk........',
];

const SHADOWBLADE_ATTACK = [
  '...............kkkk.............',
  '.............kkddddkk...........',
  '............kddmmmmddk..........',
  '...........kddkddddkddk.........',
  '..........kddkkCEkEkkdk.........',
  '....pppp..kddkskkkskkdk....E....',
  '..ppPPpppkkddksssskdk.....wCw...',
  '.ppPpp...kssdddddssk.....wlCww..',
  'pp......kllkddmddkllk...wlCs.w..',
  '.......kmmkdsmmsdkmkksklCs......',
  '.......kdkdsllsdkdkkkllC........',
  '......kdkddmsddkdk..kkssllw.....',
  '.....kdkdsmmsdkdk......lCww.....',
  '....kdkrddddrkdk........wEw.....',
  '....kdkddddkdk..................',
  '...kkdkddkdkk...................',
  '...kdk....kdk...................',
  '..kdk......kdk..................',
  '..ksk.......ksk.................',
  '.kllk........kllk...............',
  '.kdk..........kdk...............',
  'kddk..........kddk..............',
  'kdddk..........kdddk............',
  'kkkk............kkkk............',
];

const SHADOWBLADE_VICTORY = [
  '....w......................w....',
  '...wlw....................wlw...',
  '..wlCw....................wClw..',
  '..lCs......................sCl..',
  '...ksk.......kkkk.........ksk...',
  '....kk.....kkddddkk.......kk....',
  '.....kdk..kddmmmmddk....kdk.....',
  '......kdkkddkddddkddk..kdk......',
  '.......kdkdkkCEkEkkdk.kdk.......',
  '....pp..kddkskkkskkdkkdk........',
  '..ppPPpkkddksssskdkkkdk.........',
  '.ppPpp..kssdddddssk.............',
  'pp.....kllkddmddkllk............',
  '.......kmmkdsmmsdkmk............',
  '........kdkdsllsdkdk............',
  '........kdkddmsddkdk............',
  '........kdkdsmmsdkdk............',
  '........kdkrddddrkdk............',
  '.........kdkddddkdk.............',
  '.........kkdkddkdkk.............',
  '.........kdk....kdk.............',
  '........kdk......kdk............',
  '........ksk......ksk............',
  '.......kllk......kllk...........',
  '.......kdk........kdk...........',
  '......kddk........kddk..........',
  '.....kdddk........kdddk.........',
  '.....kkkk..........kkkk.........',
];

const PYROMANCER_PALETTE: PixelPalette = {
  k: '#160d0f', // charred obsidian
  d: '#3b0a12', // dark blood-crimson robe shadow
  r: '#7f1d1d', // occult crimson robe
  R: '#b91c1c', // bright crimson fold
  g: '#b45309', // antique gold trim
  G: '#f59e0b', // blazing gold rune / crown halo
  o: '#ea580c', // deep ember orange
  O: '#fb923c', // bright flame orange
  Y: '#fde047', // solar flame core / glowing eye
  W: '#fef9c3', // white-hot fire core
  h: '#292524', // blackened staff wood
  m: '#57534e', // iron staff binding
};

// Cinder Sovereign — Levitating Dark Flame Warlock with Solar Halo, Charred Crimson Robes & Flame Spire Staff
const PYROMANCER_IDLE_A = [
  '..........G..G..G.......O.......',
  '........G..ggggg..G....OYO......',
  '.......G..gdddddg..G..OYWYO.....',
  '.......G.gdrrrrrdg.G..OYWYO.....',
  '........gdrrkkrrdg...G.OYO.G....',
  '........gdrkYYkrdg....G.O.G.....',
  '........gdrrkkrrdg.....GmG......',
  '.......GGkddrrddkGG.....h.......',
  '......GgdkdrRRrdkdgG....h.......',
  '.....GgdrrkGrrGkrrdgG...h.......',
  '.....gdrrrkGYOYGkrrdg...h.......',
  '......gdrkGYYWYYGkrdg..mh.......',
  '......gdrkGGYOYGGkrdg.m.h.......',
  '......gdrrkGGrGGkrrdg...h.......',
  '.....gdrrrkkGdGkkrrrdg..h.......',
  '.....gdrrrkdrrrdGkrrdg..h.......',
  '....gdrrrrkdrrrdGkrrrdg.h.......',
  '....gdrrrkdrRRrdGkrrrdg.h.......',
  '...gdrrrrkdrrrrdkGrrrrdg........',
  '...gdrrrkdrrrrrdkGrrrrdg........',
  '..gdrrrrkdrrrrrrdkGrrrrdg.......',
  '..gddrrrkdrrddrrdkGrrddgg.......',
  '..gddrrkdrrk..krrdkrrddg........',
  '...ggddkdrk....krdkddgg.........',
  '....gg..gg......gg..gg..........',
  '................................',
  '................................',
];

const PYROMANCER_IDLE_B = [
  '.........G...G...G.....Y........',
  '.......G...ggggg...G..OYO.......',
  '......G...gdddddg...GOYWYO......',
  '......G..gdrrrrrdg..GOYWYO......',
  '.........gdrrkkrrdg..G.OYO.G....',
  '.........gdrkWWkrdg...G.O.G.....',
  '.........gdrrkkrrdg....GmG......',
  '.......GGkddrrddkGG.....h.......',
  '......GgdkdrRRrdkdgG....h.......',
  '.....GgdrrkGrrGkrrdgG...h.......',
  '.....gdrrrkGYOYGkrrdg...h.......',
  '......gdrkGYYWYYGkrdg..mh.......',
  '......gdrkGGYOYGGkrdg.m.h.......',
  '......gdrrkGGrGGkrrdg...h.......',
  '.....gdrrrkkGdGkkrrrdg..h.......',
  '.....gdrrrkdrrrdGkrrdg..h.......',
  '....gdrrrrkdrrrdGkrrrdg.h.......',
  '....gdrrrkdrRRrdGkrrrdg.h.......',
  '...gdrrrrkdrrrrdkGrrrrdg........',
  '...gdrrrkdrrrrrdkGrrrrdg........',
  '..gdrrrrkdrrrrrrdkGrrrrdg.......',
  '..gddrrrkdrrddrrdkGrrddgg.......',
  '..gddrrkdrrk..krrdkrrddg........',
  '...ggddkdrk....krdkddgg.........',
  '.....g...g......g...g...........',
  '................................',
];

const PYROMANCER_ATTACK = [
  '..........G..G..G...............',
  '........G..ggggg..G.........O...',
  '.......G..gdddddg..G.......OYO..',
  '.........gdrrrrrdg........OYWYO.',
  '.........gdrrkkrrdg......OYWWYO.',
  '.........gdrkWWkrdg.....G.OYWYO.',
  '.........gdrrkkrrdg......G.OYO..',
  '........GGkddrrddkGG......GmG...',
  '.......GgdkdrRRrdkdgG....h......',
  '......GgdrrkGrrGkrrdgG..h.......',
  '......gdrrrkGYOYGkrrdg.h........',
  '.......gdrkGYYWYYGkrdgh.........',
  '.......gdrkGGYOYGGkrdg..........',
  '......gdrrkGGrGGkrrdg...........',
  '.....gdrrrkkGdGkkrrrdg..........',
  '....gdrrrrkdrrrdGkrrdg..........',
  '....gdrrrkdrRRrdGkrrrdg.........',
  '...gdrrrrkdrrrrdkGrrrrdg........',
  '..gdrrrrkdrrrrrdkGrrrrdg........',
  '..gddrrrkdrrddrrdkGrrddgg.......',
  '..gddrrkdrrk..krrdkrrddg........',
  '...ggddkdrk....krdkddgg.........',
  '................................',
];

const PYROMANCER_VICTORY = [
  '....O...............O.....Y.....',
  '...OYO...G..G..G...OYO...OYO....',
  '..OYWYO.G.ggggg.G.OYWYO.OYWYO...',
  '...OYO..GgdddddgG..OYO..OYWYO...',
  '....O...gdrrrrrdg...O..G.OYO.G..',
  '........gdrrkkrrdg......G.O.G...',
  '........gdrkWWkrdg.......GmG....',
  '........gdrrkkrrdg........h.....',
  '.......GGkddrrddkGG.......h.....',
  '......GgdkdrRRrdkdgG.....mh.....',
  '.....GgdrrkGrrGkrrdgG...m.h.....',
  '.....gdrrrkGYOYGkrrdg..m..h.....',
  '......gdrkGYYWYYGkrdg.....h.....',
  '......gdrkGGYOYGGkrdg.....h.....',
  '......gdrrkGGrGGkrrdg.....h.....',
  '.....gdrrrkkGdGkkrrrdg..........',
  '.....gdrrrkdrrrdGkrrdg..........',
  '....gdrrrrkdrrrdGkrrrdg.........',
  '....gdrrrkdrRRrdGkrrrdg.........',
  '...gdrrrrkdrrrrdkGrrrrdg........',
  '...gdrrrkdrrrrrdkGrrrrdg........',
  '..gdrrrrkdrrrrrrdkGrrrrdg.......',
  '..gddrrrkdrrddrrdkGrrddgg.......',
  '...ggddkdrk....krdkddgg.........',
  '................................',
];

const WARDEN_PALETTE: PixelPalette = {
  k: '#101916', // shadow forest obsidian
  d: '#064e3b', // deep pine cloak shadow
  f: '#047857', // forest emerald cloth
  F: '#10b981', // bright moss highlight
  e: '#6ee7b7', // spectral emerald arrow glow
  W: '#fef08a', // golden eye / arrowhead tip
  b: '#451a03', // dark leather / bow wood
  B: '#78350f', // warm carved wood
  g: '#d97706', // gold bow inlay
  G: '#fbbf24', // bright gold belt buckle
  '=': '#34d399', // glowing emerald arrow shaft
  p: '#57534e', // wolf pelt shadow
  P: '#a8a29e', // pale wolf fur / bone pauldron
  s: '#d6d3d1', // bone highlight
  a: '#94a3b8', // taut bowstring
};

// Thornwood Grave-Hunter — Hooded Moss Ranger with Wolf-Pelt Mantle, Quiver & Living-Wood Greatbow
const WARDEN_IDLE_A = [
  '.....e..e....kkkk...............',
  '.....B..B..kkddddkk.............',
  '......bb..kddffffddk.....g......',
  '......bb.kddfkkkkfddk....BB.....',
  '.....bbb.kdfkddWWkfdk.....BB....',
  '.....bb..kdfkddddkfdk......B....',
  '.....bb.PPPsdddddsPPP......aB...',
  '....dffPPssPddddddPssP.....aB...',
  '...dffPPppPkdfffdkPppP....a.B...',
  '...dfF.PPPkdfBBBfdGPP.....a.B...',
  '..dffF....kdffGffdk......a..B...',
  '..dffF....kdfBBBfdke====a===eW..',
  '..dffd....kdfffffdk......a..B...',
  '..dffd....kdbBBBBdk.......a.B...',
  '..dfdd....kdffBffdk.......a.B...',
  '...ddd....kdf...fdk........aB...',
  '...dd.....kdb...bdk........B....',
  '..........kdb...bdk.......BB....',
  '.........kdbb...bbdk.....BB.....',
  '.........kdb.....bdk.....g......',
  '.........kbb.....bbk............',
  '........kbbb.....bbbk...........',
  '........kbbk.....kbbk...........',
  '.......kbbbk.....kbbbk..........',
  '.......kkkk.......kkkk..........',
];

const WARDEN_IDLE_B = [
  '.....e..e....kkkk...............',
  '.....B..B..kkddddkk.............',
  '......bb..kddffffddk.....g......',
  '......bb.kddfkkkkfddk....BB.....',
  '.....bbb.kdfkddWWkfdk.....BB....',
  '.....bb..kdfkddddkfdk......B....',
  '....dff.PPPsdddddsPPP......aB...',
  '...dffFPPssPddddddPssP.....aB...',
  '..dffF.PPppPkdfffdkPppP...a.B...',
  '..dfF..PPPkdfBBBfdGPP.....a.B...',
  '.dffF.....kdffGffdk......a..B...',
  '.dffF.....kdfBBBfdke====a===eW..',
  '.dffd.....kdfffffdk......a..B...',
  '..dffd....kdbBBBBdk.......a.B...',
  '..dfdd....kdffBffdk.......a.B...',
  '...ddd....kdf...fdk........aB...',
  '..........kdb...bdk........B....',
  '..........kdb...bdk.......BB....',
  '.........kdbb...bbdk.....BB.....',
  '.........kdb.....bdk.....g......',
  '.........kbb.....bbk............',
  '........kbbb.....bbbk...........',
  '........kbbk.....kbbk...........',
  '.......kbbbk.....kbbbk..........',
  '.......kkkk.......kkkk..........',
];

const WARDEN_ATTACK = [
  '.....e..e....kkkk...............',
  '.....B..B..kkddddkk.......g.....',
  '......bb..kddffffddk......BB....',
  '......bb.kddfkkkkfddk......BB...',
  '.....bbb.kdfkddWWkfdk.......B...',
  '....dff..kdfkddddkfdk......aB...',
  '...dffF.PPPsdddddsPPP.....a.B...',
  '..dffF.PPssPddddddPssP...a..B...',
  '.dffF..PPppPkdfffdkPppP.a...B...',
  '.dfF....PPkdfBBBfdGPP..a....B...',
  '.dff....kdffGffdk.....a.....B...',
  '........kdfBBBfdke====a=====eeW.',
  '........kdfffffdk.....a.....B...',
  '........kdbBBBBdk......a....B...',
  '........kdffBffdk.......a...B...',
  '.......kdf...fdk.........a..B...',
  '.......kdb...bdk..........a.B...',
  '......kdbb...bbdk..........BB...',
  '......kdb.....bdk.........BB....',
  '.....kbb.......bbk........g.....',
  '.....kbbb.....bbbk..............',
  '....kbbk.......kbbk.............',
  '....kbbbk.....kbbbk.............',
  '....kkkk.......kkkk.............',
];

const WARDEN_VICTORY = [
  '......................g.........',
  '.....................BB.........',
  '....................BB..........',
  '.....e..e....kkkk..aB...........',
  '.....B..B..kkddddkkaB...........',
  '......bb..kddffffddkB...........',
  '......bb.kddfkkkkfddkB..........',
  '.....bbb.kdfkddWWkfdkB..........',
  '.....bb..kdfkddddkfdkaB.........',
  '....dff.PPPsdddddsPPPaB.........',
  '...dffFPPssPddddddPssPBB........',
  '..dffF.PPppPkdfffdkPppPBB.......',
  '..dfF...PPkdfBBBfdGPP...g.......',
  '..dff.....kdffGffdk.............',
  '..dffd....kdfBBBfdk.............',
  '..dffd....kdfffffdk.............',
  '...ddd....kdbBBBBdk.............',
  '...dd.....kdffBffdk.............',
  '..........kdf...fdk.............',
  '..........kdb...bdk.............',
  '.........kdbb...bbdk............',
  '.........kdb.....bdk............',
  '........kbbb.....bbbk...........',
  '.......kbbbk.....kbbbk..........',
  '.......kkkk.......kkkk..........',
];

const NECROMANCER_PALETTE: PixelPalette = {
  k: '#0d0914', // abyssal outline
  d: '#1e162d', // obsidian grave cloak
  m: '#3b285c', // deep royal violet robe
  v: '#7e22ce', // runic purple trim
  p: '#c084fc', // glowing amethyst soul energy
  P: '#f3e8ff', // blinding spectral edge / eyes
  b: '#e2e8f0', // bleached bone pauldrons / skull clasp
  s: '#64748b', // weathered bone shadow
  h: '#334155', // iron scythe shaft
  w: '#ffffff', // pure glint
};

// Soul Harvester Necromancer — Hooded Obsidian Cloak, Bone Pauldrons & Glowing Amethyst Scythe
const NECROMANCER_IDLE_A = [
  '......................pPPw......',
  '..........kkkk......ppPppPw.....',
  '........kkddddkk...pvvp..pP.....',
  '.......kddmmmmddk..vh.....p.....',
  '......kddkddddkddk..h...........',
  '......kdkkPkkPkkdk..h...........',
  '......kdkkddddkkdk..h...........',
  '....bbkddkvvvvkddkbbh...........',
  '...bsbkkdmmbbmmdkkbsbh..........',
  '...bb.kddmvsbvmddk.b.h..........',
  '.....kddmmvvvvmmddk..h..........',
  '....kddmmvdpvpdmmddk.h..........',
  '....kddmvddpvddvmddk.h..........',
  '...kddmmvddpvddvmmddkh..........',
  '...kddm.kddpvddk.mddkh..........',
  '...kdd..kddvvddk..dd.h..........',
  '...kd...kdmvvmdk.....h..........',
  '........kdmvvmdk.....h..........',
  '.......kddmvvmddk....h..........',
  '.......kddmvvmddk...............',
  '......kddmmvvmmddk..............',
  '......kddm.vv.mddk..............',
  '.....kddm..kk..mddk.............',
  '.....kdk........kdk.............',
  '......k..........k..............',
];

const NECROMANCER_IDLE_B = [
  '.......................pPPw.....',
  '..........kkkk.......ppPppPw....',
  '........kkddddkk....pvvp..pP....',
  '.......kddmmmmddk...vh.....p....',
  '......kddkddddkddk...h..........',
  '......kdkkwkkwkkdk...h..........',
  '......kdkkddddkkdk...h..........',
  '....bbkddkvvvvkddkbb.h..........',
  '...bsbkkdmmbbmmdkkbsbh..........',
  '...bb.kddmvsbvmddk.b.h..........',
  '....kddmmmvvvvmmmddk.h..........',
  '...kddmmmvdpvpdmmmddkh..........',
  '...kddmvvddpvddvvmddkh..........',
  '...kddmmvddpvddvmmddkh..........',
  '...kddm.kddpvddk.mddkh..........',
  '...kdd..kddvvddk..dd.h..........',
  '........kdmvvmdk.....h..........',
  '.......kddmvvmddk....h..........',
  '.......kddmvvmddk....h..........',
  '......kddmmvvmmddk..............',
  '......kddmmvvmmddk..............',
  '.....kddm..vv..mddk.............',
  '.....kdm...kk...mdk.............',
  '......k..........k..............',
  '................................',
];

const NECROMANCER_ATTACK = [
  '............kkkk................',
  '..........kkddddkk..............',
  '.........kddmmmmddk......pPPw...',
  '........kddkddddkddk...ppPppPw..',
  '........kdkkwkkwkkdk..pvvp..pPw.',
  '........kdkkddddkkdk..vh.....pP.',
  '......bbkddkvvvvkddkbbh.......p.',
  '.....bsbkkdmmbbmmdkkbsbhhhhhhp..',
  '.....bb.kddmvsbvmddk..bhhhhhhP..',
  '.......kddmmvvvvmmddk.......p...',
  '......kddmmvdpvpdmmddk..........',
  '.....kddmmvddpvddvmmddk.........',
  '.....kddm.kddpvddk.mddk.........',
  '.....kdd..kddvvddk..dd..........',
  '.........kdmvvmdk...............',
  '........kddmvvmddk..............',
  '........kddmvvmddk..............',
  '.......kddmmvvmmddk.............',
  '.......kddm.vv.mddk.............',
  '......kddm..kk..mddk............',
  '......kdk........kdk............',
  '.......k..........k.............',
  '................................',
  '................................',
];

const NECROMANCER_VICTORY = [
  '.....................pPPw.......',
  '...................ppPppPw......',
  '..................pvvp..pP......',
  '..........kkkk....vh.....p......',
  '........kkddddkk...h............',
  '.......kddmmmmddk..h............',
  '......kddkddddkddk.h............',
  '......kdkkwkkwkkdk.h............',
  '......kdkkddddkkdk.h............',
  '....bbkddkvvvvkddkbb............',
  '...bsbkkdmmbbmmdkkbsb...........',
  '...bb.kddmvsbvmddk.b............',
  '.....kddmmvvvvmmddk.............',
  '....kddmmvdpvpdmmddk............',
  '....kddmvddpvddvmddk............',
  '...kddmmvddpvddvmmddk...........',
  '...kddm.kddpvddk.mddk...........',
  '...kdd..kddvvddk..dd............',
  '........kdmvvmdk................',
  '.......kddmvvmddk...............',
  '.......kddmvvmddk...............',
  '......kddmmvvmmddk..............',
  '......kddm.vv.mddk..............',
  '.....kddm..kk..mddk.............',
  '......k..........k..............',
];

// ============================================================================
// DARK FANTASY ENEMY MONSTER PIXEL ART MATRICES (34×28..32)
// ============================================================================

const BEAST_PALETTE: PixelPalette = {
  k: '#0e1018', // deep shadow fur
  d: '#1e2433', // dark wolf coat
  m: '#384359', // slate fur
  l: '#64748b', // ash mane highlight
  b: '#cbd5e1', // exposed spine bone
  w: '#f8fafc', // ivory fang
  o: '#ea580c', // hellfire ember
  O: '#fb923c', // blazing eye glow
  Y: '#fde047', // molten eye center
  r: '#991b1b', // bloody maw
};

// Abyssal Hellwolf
const BEAST_IDLE_A = [
  '......................kk..kk....',
  '...........b.........kdk.kdk....',
  '.......b..bmb....b..kdmkkdmk....',
  '......bmbkdmdk..bmbkdmmmmddk....',
  '.....kdmmddmmddkdmmddmmllmdk....',
  '...kkdmmllmmllmmllmmmmOYOmdk....',
  '..kddmmmmmmmmmmmmmmmmmmmmmmdk...',
  '.kddkddmmmmmmmmmmmmmmmmddrrrrk..',
  'kdk..kddmmmmmmmmmmmmmmddrwrrwk..',
  'k....kddmmmddmmmmmmmmddkrrrrrk..',
  '.....kddmmddkkddddmmddk.kwkwwk..',
  '.....kddmk.....kkddmddk..o..o...',
  '....kddmk.......kddmk...........',
  '....kdmk........kdmk............',
  '...kdmk.........kdmk............',
  '...kdk..........kdk.............',
  '..kbdk.........kbdk.............',
  '..kkkk.........kkkk.............',
];

const BEAST_IDLE_B = [
  '.......................kk..kk...',
  '............b.........kdk.kdk...',
  '........b..bmb....b..kdmkkdmk...',
  '.......bmbkdmdk..bmbkdmmmmddk...',
  '......kdmmddmmddkdmmddmmllmdk...',
  '..kk.kdmmllmmllmmllmmmmOYOmdk...',
  '.kddkddmmmmmmmmmmmmmmmmmmmmdk...',
  'kddk.kddmmmmmmmmmmmmmmmddrrrrk..',
  'kk...kddmmmmmmmmmmmmmmddrwrrwk..',
  '.....kddmmmddmmmmmmmmddkrrrrrk..',
  '.....kddmmddkkddddmmddk.kwkwwk..',
  '....kddmk.......kkddmddk..O.....',
  '....kdmk.........kddmk..........',
  '...kdmk..........kdmk...........',
  '...kdk...........kdk............',
  '..kbdk..........kbdk............',
  '..kkkk..........kkkk............',
];

const BEAST_ATTACK = [
  '........................kk..kk..',
  '..........b............kdk.kdk..',
  '......b..bmb....b.....kdmkkdmk..',
  '.....bmbkdmdk..bmb...kdmmmmddk..',
  '...kkdmmddmmddkdmmddkdmmllmdk...',
  '..kddmmllmmllmmllmmmmmmOYOmdk...',
  '.kddmmmmmmmmmmmmmmmmmmmmmmmdk...',
  'kdk.kddmmmmmmmmmmmmmmddrrrrrk...',
  '....kddmmmmmmmmmmmmmddrwrrwwkO..',
  '....kddmmddkkddddmmddkrrrrrkoYo.',
  '...kddmk.......kkddmddkwkwwk.O..',
  '..kdmk...........kddmkk.........',
  '.kdmk.............kdmmk.........',
  '.kdk...............kdmk.........',
  'kbdk................kbdk........',
  'kkkk................kkkk........',
];

const MARAUDER_PALETTE: PixelPalette = {
  k: '#130e12', // abyssal iron
  d: '#2c1f24', // blackened steel
  m: '#4b5563', // iron helm
  l: '#9ca3af', // steel edge
  w: '#f1f5f9', // gleaming axe edge / bone horn
  b: '#d6d3d1', // pale skull / horn base
  r: '#450a0a', // dark dried blood plate
  R: '#991b1b', // crimson warlord armor
  c: '#ef4444', // glowing red visor eyes / fresh blood
  h: '#451a03', // axe shaft
};

// Blood-Iron Executioner — Curved Bone Horns, Crimson Plate & Notched Executioner Greataxe
const MARAUDER_IDLE_A = [
  '.....w..........w...............',
  '.....wb........bw...............',
  '......wb.kkkk.bw..........llw...',
  '.......bkmllmkb..........lmmwl..',
  '.......kmmlmmmk.........lmmRrwl.',
  '.......kmkcckmk.........lmRrrwl.',
  '.......kmmkkmmk.........lmmmrwl.',
  '.....rrkkmmmmkkrr........llhll..',
  '....rRRRkRRRRkRRRr........h.....',
  '...rRRrrkRbbRkrrRRr......h......',
  '...rRrr.kRbbRk.rrRr.....h.......',
  '....rr..kRRRRk..rr.....h........',
  '........krRRrk........h.........',
  '.......kdkbbkdk......h..........',
  '.......kdkwwkdk.....h...........',
  '.......kddkkddk....h............',
  '.......kdr..rdk.................',
  '......kddk..kddk................',
  '......kdm....mdk................',
  '.....kddk....kddk...............',
  '.....kddk....kddk...............',
  '....kdmmk....kmmdk..............',
  '....kkkkk....kkkkk..............',
];

const MARAUDER_IDLE_B = [
  '....w............w..............',
  '....wb..........bw..............',
  '.....wb..kkkk..bw..........llw..',
  '......b.kmllmk.b..........lmmwl.',
  '.......kmmlmmmk..........lmmRrwl',
  '.......kmkcckmk..........lmRrrwl',
  '.......kmmkkmmk..........lmmmrwl',
  '.....rrkkmmmmkkrr.........llhll.',
  '....rRRRkRRRRkRRRr.........h....',
  '...rRRrrkRbbRkrrRRr.......h.....',
  '...rRrr.kRbbRk.rrRr......h......',
  '....rr..kRRRRk..rr......h.......',
  '........krRRrk.........h........',
  '.......kdkbbkdk.......h.........',
  '.......kdkwwkdk......h..........',
  '.......kddkkddk.....h...........',
  '.......kdr..rdk.................',
  '......kddk..kddk................',
  '......kdm....mdk................',
  '.....kddk....kddk...............',
  '.....kddk....kddk...............',
  '....kdmmk....kmmdk..............',
  '....kkkkk....kkkkk..............',
];

const MARAUDER_ATTACK = [
  '.......w..........w.............',
  '.......wb........bw.............',
  '........wb.kkkk.bw..............',
  '.........bkmllmkb...............',
  '.........kmmlmmmk...............',
  '.........kmkcckmk..........llw..',
  '.........kmmkkmmk.........lmmwl.',
  '.......rrkkmmmmkkrr......lmmRrwl',
  '......rRRRkRRRRkRRRhhhhhhlmRrrwl',
  '.....rRRrrkRbbRkrrRhhhhhhlmmmrwl',
  '.....rRrr.kRbbRk.rr.......llwll.',
  '......rr..kRRRRk...........w....',
  '.........krRRrk.................',
  '........kdkbbkdk................',
  '........kdkwwkdk................',
  '.......kddk..kddk...............',
  '......kdr......rdk..............',
  '......kddk....kddk..............',
  '.....kdm........mdk.............',
  '....kddk........kddk............',
  '...kdmmk........kmmdk...........',
  '...kkkkk........kkkkk...........',
];

const GOLEM_PALETTE: PixelPalette = {
  k: '#141214', // deep basalt shadow
  d: '#292524', // volcanic obsidian rock
  m: '#44403c', // cracked slate stone
  l: '#78716c', // weathered granite rim
  o: '#c2410c', // cooling magma vein
  O: '#f97316', // molten lava glow
  Y: '#fde047', // white-hot furnace core
  W: '#fef9c3', // blazing rune eye
};

// Runebound Obsidian Colossus
const GOLEM_IDLE_A = [
  '........O.......O...............',
  '.......kdk..l..kdk..............',
  '......kddmllllmddk..............',
  '.....kddmmddmmddmmk.............',
  '.....kdmddWWWWddmdk.............',
  '....kddmmddOOddmmddk............',
  '..kkddmmOdmddmdOmmddkk..........',
  '.kddmmllOOdmmddOOllmmddk........',
  'kddmmlmmddOYOdddmmlmmddk........',
  'kddmmkddmdOYYOdmddkmmddk........',
  'kddmmkddmddOOddmddkmmddk........',
  'kddmmkddmdOmmOdmdkkmmddk........',
  'kddmkkddmmOmmOmmddkkmddk........',
  'kddmk.kddmmddmmddk.kmddk........',
  'kOOdk..kddmmmmddk..kdOOk........',
  'kddmk..kddmkkmdkk..kmddk........',
  '.kkk...kddm..mddk...kkk.........',
  '.......kddm..mddk...............',
  '......kddlm..mlddk..............',
  '......kddmk..kmddk..............',
  '.....kddmmk..kmmddk.............',
  '.....kddddk..kddddk.............',
  '.....kkkkkk..kkkkkk.............',
];

const GOLEM_IDLE_B = [
  '.......O.........O..............',
  '.......kdk..l..kdk..............',
  '......kddmllllmddk..............',
  '.....kddmmddmmddmmk.............',
  '.....kdmddYYYYddmdk.............',
  '....kddmmddOOddmmddk............',
  '..kkddmmOdmddmdOmmddkk..........',
  '.kddmmllOOdmmddOOllmmddk........',
  'kddmmlmmddOWOdddmmlmmddk........',
  'kddmmkddmdOYYOdmddkmmddk........',
  'kddmmkddmddOOddmddkmmddk........',
  'kddmmkddmdOmmOdmdkkmmddk........',
  'kddmkkddmmOmmOmmddkkmddk........',
  'kddmk.kddmmddmmddk.kmddk........',
  'kYYdk..kddmmmmddk..kdYYk........',
  'kddmk..kddmkkmdkk..kmddk........',
  '.kkk...kddm..mddk...kkk.........',
  '.......kddm..mddk...............',
  '......kddlm..mlddk..............',
  '......kddmk..kmddk..............',
  '.....kddmmk..kmmddk.............',
  '.....kddddk..kddddk.............',
  '.....kkkkkk..kkkkkk.............',
];

const GOLEM_ATTACK = [
  '.........O.......O..............',
  '........kdk..l..kdk.............',
  '.......kddmllllmddk.............',
  '......kddmmddmmddmmk............',
  '......kdmddWWWWddmdk............',
  '.....kddmmddOOddmmddk...........',
  '...kkddmmOdmddmdOmmddkk...kkdd..',
  '..kddmmllOOdmmddOOllmmddkkddmmk.',
  '.kddmmlmmddOWOdddmmlmmdddmmdOOk.',
  '.kddmmkddmdOYYOdmddkmmddddmOYOk.',
  '.kddmmkddmddOOddmddkmmddk.kdOOk.',
  '..kddmkddmdOmmOdmdk.kkkk...kkk..',
  '..kOOdkddmmOmmOmmddk............',
  '...kkk.kddmmddmmddk.............',
  '.......kddm....mddk.............',
  '......kddlm....mlddk............',
  '......kddmk....kmddk............',
  '.....kddmmk....kmmddk...........',
  '.....kddddk....kddddk...........',
  '.....kkkkkk....kkkkkk...........',
];

const WRAITH_PALETTE: PixelPalette = {
  k: '#090e14', // abyssal void
  d: '#13242b', // tattered grave shroud
  m: '#0f4c5c', // spectral dark teal
  t: '#14b8a6', // ghostly teal glow
  T: '#5eead4', // bright ectoplasm edge
  W: '#f0fdfa', // blinding spectral eye / scythe gleam
  b: '#cbd5e1', // bleached bone skull
  s: '#64748b', // weathered bone shadow
  h: '#334155', // scythe pole
};

// Soulreaper Spectral Lich — Hovering Burial Shroud, Skull Visage & Colossal Spectral Scythe
const WRAITH_IDLE_A = [
  '......................TTWW......',
  '..........kkkk......TTtttWW.....',
  '........kkddddkk...TttTTttW.....',
  '.......kddmmmmddk..Tt...ttW.....',
  '......kddkbbbbkddk.h.....T......',
  '......kdkbWkkWbkdk.h............',
  '......kdkbsbbbskdk.h............',
  '.....kddkkbksbkkddkh............',
  '....kddmmkddddkmmddh............',
  '...kddmttksbbskttmdh............',
  '...kddmtkdsbbskdtmdh............',
  '..kddmmtkdsbbskdtmmh............',
  '..kddmttkdsssskdtmmh............',
  '..kddmtkddmmmmddktmh............',
  '..kddmkkddmttmddkkmh............',
  '..kddm.kddmttmddk.h.............',
  '..kdd..kddmttmddk...............',
  '...kd..kdmtttmmdk...............',
  '.......kdmtdtmmdk...............',
  '......kdmtd.dtmmdk..............',
  '......kdmt...dtmmd..............',
  '.....kdmt.....dtm...............',
  '.....kdm.......dt...............',
  '......k.........d...............',
];

const WRAITH_IDLE_B = [
  '.......................TTWW.....',
  '..........kkkk.......TTtttWW....',
  '........kkddddkk....TttTTttW....',
  '.......kddmmmmddk...Tt...ttW....',
  '......kddkbbbbkddk..h.....T.....',
  '......kdkbTkkTbkdk..h...........',
  '......kdkbsbbbskdk..h...........',
  '.....kddkkbksbkkddk.h...........',
  '....kddmmkddddkmmddh............',
  '...kddmttksbbskttmdh............',
  '...kddmtkdsbbskdtmdh............',
  '..kddmmtkdsbbskdtmmh............',
  '..kddmttkdsssskdtmmh............',
  '..kddmtkddmmmmddktmh............',
  '..kddmkkddmttmddkkmh............',
  '..kddm.kddmttmddk.h.............',
  '...kd..kddmttmddk...............',
  '.......kdmtttmmdk...............',
  '......kdmtd.dtmmdk..............',
  '......kdmt...dtmmd..............',
  '.....kdmt.....dtmd..............',
  '.....kdm.......dt...............',
  '......k.........d...............',
];

const WRAITH_ATTACK = [
  '............kkkk................',
  '..........kkddddkk..............',
  '.........kddmmmmddk.............',
  '........kddkbbbbkddk.......TTWW.',
  '........kdkbWkkWbkdk.....TTtttWW',
  '........kdkbsbbbskdk....TttTTttW',
  '.......kddkkbksbkkddk...Tt...ttW',
  '......kddmmkddddkmmddhhhT.....t.',
  '.....kddmttksbbskttmdhhh........',
  '....kddmtkdsbbskdtmdk...........',
  '...kddmmtkdsbbskdtmmk...........',
  '...kddmttkdsssskdtmmk...........',
  '...kddmtkddmmmmddktmk...........',
  '...kddmkkddmttmddkkmk...........',
  '....kdd.kddmttmddk..............',
  '........kdmtttmmdk..............',
  '.......kdmtd.dtmmdk.............',
  '......kdmt....dtmmd.............',
  '.....kdmt......dtmd.............',
  '.....kdm........dt..............',
];

const YETI_PALETTE: PixelPalette = {
  k: '#0e1726', // deep glacial shadow
  d: '#334155', // frostbitten slate fur
  m: '#64748b', // mid storm fur
  l: '#cbd5e1', // snow-white fur
  w: '#f8fafc', // blinding frost highlight
  i: '#0284c7', // deep glacier crystal
  I: '#38bdf8', // glowing ice antlers / eyes
  E: '#bae6fd', // crystalline ice edge
};

// Frostbite Wendigo / Glacial Horror
const YETI_IDLE_A = [
  '...I............I...............',
  '...IE..........EI...............',
  '....IE..llll..EI................',
  '.....IElwwwwlEI.................',
  '......lwwddwwl..................',
  '.....lwldIIdlwl.................',
  '...iElwlddddlwlEi...............',
  '..iEElmmllllmmlEEi..............',
  '.kddllmmwwwwmmllmmk.............',
  'kddllmmllwwllmmllmmk............',
  'kddllmmlmmmmmlmmlmmk............',
  'kddlmkdlmmmmlmdkmlmk............',
  'kddlmkdlmddmlmdkmlmk............',
  'kddmk.kdlmmmlmdk.kmk............',
  'kEEdk..kdlmmlmdk.kEEk...........',
  'kIIk...kddkkddk...kIIk..........',
  '.kk....kdd..ddk....kk...........',
  '.......kdl..ldk.................',
  '......kddl..lddk................',
  '......kdm....mdk................',
  '.....kddm....mddk...............',
  '.....kEEk....kEEk...............',
  '.....kkkk....kkkk...............',
];

const YETI_IDLE_B = [
  '..I..............I..............',
  '..IE............EI..............',
  '...IE...llll...EI...............',
  '....IElwwwwlEI..................',
  '......lwwddwwl..................',
  '.....lwldEEdlwl.................',
  '...iElwlddddlwlEi...............',
  '..iEElmmllllmmlEEi..............',
  '.kddllmmwwwwmmllmmk.............',
  'kddllmmllwwllmmllmmk............',
  'kddllmmlmmmmmlmmlmmk............',
  'kddlmkdlmmmmlmdkmlmk............',
  'kddlmkdlmddmlmdkmlmk............',
  'kddmk.kdlmmmlmdk.kmk............',
  'kEEdk..kdlmmlmdk.kEEk...........',
  'kIIk...kddkkddk...kIIk..........',
  '.kk....kdd..ddk....kk...........',
  '.......kdl..ldk.................',
  '......kddl..lddk................',
  '......kdm....mdk................',
  '.....kddm....mddk...............',
  '.....kEEk....kEEk...............',
  '.....kkkk....kkkk...............',
];

const YETI_ATTACK = [
  '.....I..........I...............',
  '.....IE........EI...............',
  '......IE.llll.EI................',
  '.......IElwwlEI.................',
  '.......lwwddwwl.................',
  '......lwldEEdlwl.......iE.......',
  '....iElwlddddlwlEi....iEEk......',
  '...iEElmmllllmmlEEi..kllEEk.....',
  '..kddllmmwwwwmmllmmkkllmIIk.....',
  '.kddllmmllwwllmmllmmmllmIIk.....',
  '.kddllmmlmmmmmlmmlmmk..kkk......',
  '..kddmkdlmmmmlmdk...............',
  '..kEEdkdlmddmlmdk...............',
  '...kkk.kdlmmmlmdk...............',
  '.......kdd....ddk...............',
  '......kddl....lddk..............',
  '.....kddm......mddk.............',
  '....kddm........mddk............',
  '....kEEk........kEEk............',
  '....kkkk........kkkk............',
];

// ============================================================================
// DARK FANTASY FAMILIAR / COMPANION PIXEL MATRICES
// ============================================================================

const EMBER_FOX_A = [
  '..........o..o..',
  '..Y......oo..oo.',
  '.OYO....oOooooOo',
  'OYWYO...oOOYOOOo',
  '.OYOooooOOOOOOo.',
  '..oOOOOOOOOOOo..',
  '...oOOOOOOOOo...',
  '....oo....oo....',
  '....dd....dd....',
];

const EMBER_FOX_B = [
  '.Y........o..o..',
  'OYO......oo..oo.',
  'OYWYO...oOooooOo',
  '.OYO....oOOYOOOo',
  '..oOooooOOOOOOo.',
  '...oOOOOOOOOOo..',
  '...oOOOOOOOOo...',
  '....oo....oo....',
  '....dd....dd....',
];

const EMBER_FOX_PAL: PixelPalette = {
  d: '#7c2d12',
  o: '#ea580c',
  O: '#fb923c',
  Y: '#fde047',
  W: '#fef9c3',
};

const FROST_OWL_A = [
  '...I.....I...',
  '..IIwlllwII..',
  '.iEEwCwCwEEi.',
  'iEEElwYwleEEi',
  'iEE.lwwwl.EEi',
  '....lwlwl....',
  '.....lwl.....',
  '.....g.g.....',
];

const FROST_OWL_B = [
  '...I.....I...',
  'iEIIwlllwIIEi',
  'iEEEwCwCwEEEi',
  '.iEElwYwleEi.',
  '....lwwwl....',
  '....lwlwl....',
  '.....lwl.....',
  '.....g.g.....',
];

const FROST_OWL_PAL: PixelPalette = {
  i: '#0284c7',
  I: '#38bdf8',
  e: '#e0f2fe',
  E: '#bae6fd',
  l: '#cbd5e1',
  w: '#f8fafc',
  C: '#0ea5e9',
  Y: '#fbbf24',
  g: '#b45309',
};

const IRON_HOUND_A = [
  '..........ss..s.',
  '..........sssss.',
  '.dssssssGssrsss.',
  'dsmllllsGssssss.',
  'dslllllsGss.....',
  'dsssssssds......',
  '.dd....dd.......',
  '.dk....dk.......',
];

const IRON_HOUND_B = [
  '..........ss..s.',
  '..........sssss.',
  'd.ssssssGssrsss.',
  'dsmllllsGssssss.',
  'dslllllsGss.....',
  'dsssssssds......',
  '..dd..dd........',
  '..dk..dk........',
];

const IRON_HOUND_PAL: PixelPalette = {
  k: '#0f172a',
  d: '#334155',
  s: '#64748b',
  m: '#94a3b8',
  l: '#e2e8f0',
  G: '#f59e0b',
  r: '#ef4444',
};

const SUN_SPRITE_A = [
  '....GGGG....',
  '............',
  '..Y..YY..Y..',
  '.YY.YWWY.YY.',
  '..Y.WWWW.Y..',
  '....YWWY....',
  '..Y..YY..Y..',
];

const SUN_SPRITE_B = [
  '...GGGGGG...',
  '.....Y......',
  '.Y..YWWY..Y.',
  '....WWWW....',
  '.Y..WWWW..Y.',
  '....YWWY....',
  '.....YY.....',
];

const SUN_SPRITE_PAL: PixelPalette = {
  G: '#f59e0b',
  Y: '#fde047',
  W: '#ffffff',
};

// Golden Pixel Crown for 1v1 & Champion Victory
const PIXEL_CROWN = [
  '.Y....Y....Y.',
  'GYG..GYG..GYG',
  'GGGgGGGGgGGGG',
  'GGRGGBBGGRGGG',
  'GGGGGGGGGGGGG',
  'gGGGGGGGGGGGg',
];

const CROWN_PAL: PixelPalette = {
  g: '#b45309',
  G: '#f59e0b',
  Y: '#fef08a',
  R: '#ef4444',
  B: '#38bdf8',
};

// ============================================================================
// PUBLIC PIXEL-ART SPRITE DRAWERS
// ============================================================================

/**
 * Evaluates a deliberate 3-phase weapon swing curve:
 * 0.00..0.28 -> windup pullback (-0.75)
 * 0.28..0.58 -> explosive forward slash (+1.25)
 * 0.58..1.00 -> weighted follow-through & settle back to 0
 */
function swingCurve(p: number): number {
  if (p <= 0) return 0;
  if (p < 0.28) {
    const t = p / 0.28;
    return -0.75 * Math.sin(t * Math.PI * 0.5);
  }
  if (p < 0.58) {
    const t = (p - 0.28) / 0.3;
    const easeOut = 1 - Math.pow(1 - t, 3);
    return -0.75 + 2.0 * easeOut;
  }
  const t = (p - 0.58) / 0.42;
  return 1.25 * (1 - t * t);
}

export function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  classId: HeroClassId,
  opts: SpriteDrawOptions
): void {
  const {
    x,
    y,
    facing,
    scale = 1,
    timeSec,
    attackProgress,
    hurtProgress,
    walkPhase = 0,
    koProgress = 0,
    victory = false,
    shield = 0,
    skills = [],
    ghostAlpha,
  } = opts;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  if (ghostAlpha !== undefined) {
    ctx.globalAlpha = ghostAlpha;
  }

  // Ground contact shadow (pixel-stepped dark ellipse)
  if (ghostAlpha === undefined) {
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${0.58 * (1 - koProgress * 0.45)})`;
    ctx.beginPath();
    ctx.ellipse(0, 2, 38 * scale, 9 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // KO fall & dark dissolve
  if (koProgress > 0) {
    ctx.globalAlpha = Math.max(0.28, 1 - koProgress * 0.58);
    ctx.rotate(-facing * koProgress * 1.48);
    ctx.translate(0, koProgress * 16 * scale);
  }

  // Hurt recoil knockback
  if (hurtProgress > 0) {
    ctx.translate(-facing * hurtProgress * 11 * scale, -hurtProgress * 3 * scale);
    ctx.rotate(-facing * hurtProgress * 0.14);
  }

  // Active Build Skill Auras (crisp dark-fantasy pixel runes)
  if (koProgress === 0 && ghostAlpha === undefined) {
    drawSkillAuras(ctx, skills, scale, timeSec);
  }

  ctx.scale(facing * scale, scale);

  const sw = swingCurve(attackProgress);
  const strikeWindow = attackProgress > 0.24 && attackProgress < 0.72;
  const idleToggle = Math.floor(timeSec * 2.4) % 2 === 0;
  const walkBob = walkPhase > 0 ? Math.abs(Math.sin(walkPhase * 9.5)) * 4 : 0;
  const casterHover =
    classId === 'pyromancer' || classId === 'necromancer' || classId === 'megumin'
      ? Math.sin(timeSec * 3.2) * 4.5 + 3
      : 0;
  const victoryBounce = victory ? Math.abs(Math.sin(timeSec * 8.2)) * 11.5 : 0;
  const lungeShift = strikeWindow ? Math.max(0, sw) * 6 : 0;

  ctx.translate(Math.round(lungeShift), Math.round(-walkBob - casterHover - victoryBounce));

  const artStyle = getHeroArtStyle();
  if (artStyle !== 'classic') {
    const variant =
      artStyle === 'blood_moon'
        ? 'blood_moon'
        : artStyle === 'celestial_gold'
          ? 'celestial_gold'
          : artStyle === 'frost_wraith'
            ? 'frost_wraith'
            : artStyle === 'dark_pixel_anime'
              ? 'dark_fantasy'
              : 'bright';
    drawPixelAnimeHeroSprite(ctx, classId, {
      timeSec,
      strikeWindow,
      victory,
      koProgress,
      variant,
    });
  } else {
    // Select compiled classic dark-fantasy pixel sprite frame
    let sprite: CompiledSprite;
    const frameTag = victory ? 'vic' : strikeWindow ? 'atk' : idleToggle ? 'idA' : 'idB';

    if (classId === 'vanguard') {
      const grid =
        frameTag === 'vic'
          ? VANGUARD_VICTORY
          : frameTag === 'atk'
            ? VANGUARD_ATTACK
            : frameTag === 'idA'
              ? VANGUARD_IDLE_A
              : VANGUARD_IDLE_B;
      sprite = compilePixelSprite(`hero_vanguard_${frameTag}`, grid, VANGUARD_PALETTE);
    } else if (classId === 'shadowblade') {
      const grid =
        frameTag === 'vic'
          ? SHADOWBLADE_VICTORY
          : frameTag === 'atk'
            ? SHADOWBLADE_ATTACK
            : frameTag === 'idA'
              ? SHADOWBLADE_IDLE_A
              : SHADOWBLADE_IDLE_B;
      sprite = compilePixelSprite(`hero_shadowblade_${frameTag}`, grid, SHADOWBLADE_PALETTE);
    } else if (classId === 'pyromancer' || classId === 'megumin') {
      const grid =
        frameTag === 'vic'
          ? PYROMANCER_VICTORY
          : frameTag === 'atk'
            ? PYROMANCER_ATTACK
            : frameTag === 'idA'
              ? PYROMANCER_IDLE_A
              : PYROMANCER_IDLE_B;
      sprite = compilePixelSprite(`hero_${classId}_${frameTag}`, grid, PYROMANCER_PALETTE);
    } else if (classId === 'necromancer') {
      const grid =
        frameTag === 'vic'
          ? NECROMANCER_VICTORY
          : frameTag === 'atk'
            ? NECROMANCER_ATTACK
            : frameTag === 'idA'
              ? NECROMANCER_IDLE_A
              : NECROMANCER_IDLE_B;
      sprite = compilePixelSprite(`hero_necromancer_${frameTag}`, grid, NECROMANCER_PALETTE);
    } else {
      const grid =
        frameTag === 'vic'
          ? WARDEN_VICTORY
          : frameTag === 'atk'
            ? WARDEN_ATTACK
            : frameTag === 'idA'
              ? WARDEN_IDLE_A
              : WARDEN_IDLE_B;
      sprite = compilePixelSprite(`hero_warden_${frameTag}`, grid, WARDEN_PALETTE);
    }

    const pixelSize = 3.4;
    drawCompiledPixelSprite(ctx, sprite, pixelSize, 0, 2);

    // Classic-mode oversized crimson pointed wizard hat for Megumin
    if (classId === 'megumin') {
      drawPixelRect(ctx, -26, -94, 52, 7, '#7f1d1d');
      drawPixelRect(ctx, -24, -93, 48, 4, '#b91c1c');
      drawPixelRect(ctx, -22, -90, 44, 2, '#f59e0b');
      drawPixelRect(ctx, -14, -106, 26, 12, '#991b1b');
      drawPixelRect(ctx, -10, -114, 18, 9, '#b91c1c');
      drawPixelRect(ctx, -16, -118, 14, 6, '#7f1d1d');
      drawPixelRect(ctx, -11, -96, 22, 3, '#fbbf24');
    }
  }

  // Expressive celebratory cheer rays + twinkling star crest when Hero cheers!
  if (victory && koProgress === 0 && ghostAlpha === undefined) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cheerPulse = 0.72 + Math.sin(timeSec * 12) * 0.28;
    const crownY = -114 - Math.sin(timeSec * 8.2) * 3;
    // Radiating cheer ticks above head
    for (let i = -2; i <= 2; i++) {
      const ang = -Math.PI / 2 + i * 0.42;
      const r0 = 16;
      const r1 = 26 + ((i + 2) % 2) * 5;
      ctx.strokeStyle = i % 2 === 0 ? `rgba(254, 240, 138, ${0.95 * cheerPulse})` : `rgba(251, 191, 36, ${0.85 * cheerPulse})`;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r0, crownY + 18 + Math.sin(ang) * r0);
      ctx.lineTo(Math.cos(ang) * r1, crownY + 18 + Math.sin(ang) * r1);
      ctx.stroke();
    }
    // Twinkling pixel star above hero
    drawPixelRect(ctx, -2, crownY - 6, 4, 12, '#fef08a');
    drawPixelRect(ctx, -6, crownY - 2, 12, 4, '#fef08a');
    drawPixelRect(ctx, -1, crownY - 1, 2, 2, '#ffffff');
    ctx.restore();
  }

  // Class-specific dynamic pixel accents (orbiting ember motes / amethyst soul wisps)
  if (classId === 'pyromancer' && koProgress === 0) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const a = timeSec * 2.8 + (i * Math.PI * 2) / 3;
      const mx = Math.round(Math.cos(a) * 34);
      const my = Math.round(-54 + Math.sin(a) * 14);
      drawPixelRect(ctx, mx - 2, my - 2, 5, 5, '#ea580c');
      drawPixelRect(ctx, mx - 1, my - 1, 3, 3, '#fde047');
    }
    ctx.restore();
  } else if (classId === 'megumin' && koProgress === 0) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const a = timeSec * 3.4 + (i * Math.PI * 2) / 4;
      const mx = Math.round(Math.cos(a) * 38);
      const my = Math.round(-56 + Math.sin(a) * 16);
      drawPixelRect(ctx, mx - 2, my - 2, 5, 5, '#dc2626');
      drawPixelRect(ctx, mx - 1, my - 1, 3, 3, '#fef08a');
    }
    ctx.restore();
  } else if (classId === 'necromancer' && koProgress === 0) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const a = -timeSec * 2.5 + (i * Math.PI * 2) / 3;
      const mx = Math.round(Math.cos(a) * 36);
      const my = Math.round(-52 + Math.sin(a) * 15);
      drawPixelRect(ctx, mx - 2, my - 2, 5, 5, '#9333ea');
      drawPixelRect(ctx, mx - 1, my - 1, 3, 3, '#f3e8ff');
    }
    ctx.restore();
  }

  // Crisp pixel weapon-slash crescent during attack strike window
  if (strikeWindow && ghostAlpha === undefined) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const slashColor =
      classId === 'vanguard'
        ? '#fbbf24'
        : classId === 'shadowblade'
          ? '#38bdf8'
          : classId === 'pyromancer'
            ? '#fb923c'
            : classId === 'megumin'
              ? '#ef4444'
              : classId === 'necromancer'
                ? '#c084fc'
                : '#6ee7b7';
    const coreColor = '#ffffff';
    for (let i = 0; i < 7; i++) {
      const ang = -1.1 + i * 0.32;
      const sx = Math.round(14 + Math.cos(ang) * 44);
      const sy = Math.round(-52 + Math.sin(ang) * 36);
      drawPixelRect(ctx, sx - 4, sy - 4, 8, 8, slashColor);
      if (i >= 1 && i <= 5) {
        drawPixelRect(ctx, sx - 2, sy - 2, 4, 4, coreColor);
      }
    }
    ctx.restore();
  }

  // Pixel hurt flash overlay
  if (hurtProgress > 0.12) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 180, 180, ${hurtProgress * 0.48})`;
    ctx.fillRect(-34, -104, 68, 102);
    ctx.restore();
  }

  // Crisp pixel-rune Shield Dome when Shield > 0
  if (shield > 0 && koProgress === 0 && ghostAlpha === undefined) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.72 + Math.sin(timeSec * 5) * 0.2;
    ctx.strokeStyle = `rgba(125, 211, 252, ${0.82 * pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -52, 44, 58, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Orbiting pixel shield shards
    for (let i = 0; i < 4; i++) {
      const a = timeSec * 2.2 + (i * Math.PI) / 2;
      const px = Math.round(Math.cos(a) * 44);
      const py = Math.round(-52 + Math.sin(a) * 46);
      drawPixelRect(ctx, px - 3, py - 3, 6, 6, '#bae6fd');
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawSkillAuras(
  ctx: CanvasRenderingContext2D,
  skills: PlayerSkill[],
  scale: number,
  timeSec: number
): void {
  const warriorCount = skills.filter(
    (s) => s.id === 'warrior_passive' || s.id === 'warrior_active'
  ).length;
  const thiefCount = skills.filter(
    (s) => s.id === 'thief_passive' || s.id === 'thief_active'
  ).length;
  const rangerCount = skills.filter(
    (s) => s.id === 'ranger_passive' || s.id === 'ranger_active'
  ).length;
  const wizardCount = skills.filter(
    (s) => s.id === 'wizard_passive' || s.id === 'wizard_active'
  ).length;
  const necroCount = skills.filter(
    (s) => s.id === 'necromancer_passive' || s.id === 'necromancer_active'
  ).length;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Warrior Path: Iron/Frost Thorned Aegis Ring
  if (warriorCount > 0) {
    ctx.strokeStyle = warriorCount >= 2 ? 'rgba(125, 211, 252, 0.85)' : 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 42 * scale, 10 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();

    const spikes = warriorCount >= 2 ? 6 : 3;
    for (let i = 0; i < spikes; i++) {
      const a = timeSec * 1.4 + (i * Math.PI * 2) / spikes;
      const rx = Math.round(Math.cos(a) * 38 * scale);
      const ry = Math.round(-44 * scale + Math.sin(a) * 14 * scale);
      drawPixelRect(ctx, rx - 3, ry - 5, 6, 10, '#7dd3fc');
      drawPixelRect(ctx, rx - 1, ry - 3, 2, 6, '#e0f2fe');
    }
  }

  // Thief's Path: Crimson Crit Ground Ring & Rapid Blade Sparks
  if (thiefCount > 0) {
    ctx.strokeStyle = thiefCount >= 2 ? 'rgba(244, 63, 94, 0.82)' : 'rgba(244, 63, 94, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -1, (35 + Math.sin(timeSec * 6) * 3) * scale, 8 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < (thiefCount >= 2 ? 5 : 3); i++) {
      const a = timeSec * 4.2 + (i * Math.PI * 2) / (thiefCount >= 2 ? 5 : 3);
      const sx = Math.round(Math.cos(a) * 36 * scale);
      const sy = Math.round(-54 * scale + Math.sin(a * 1.8) * 18 * scale);
      drawPixelRect(ctx, sx - 2, sy - 2, 4, 4, '#fb7185');
      drawPixelRect(ctx, sx - 4, sy - 1, 2, 2, '#fda4af');
    }
    if (thiefCount >= 2) {
      const g = ctx.createRadialGradient(0, -50 * scale, 4, 0, -50 * scale, 48 * scale);
      g.addColorStop(0, 'rgba(244, 63, 94, 0.22)');
      g.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -50 * scale, 48 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ranger Path: Emerald Primal Bond Motes
  if (rangerCount > 0) {
    for (let i = 0; i < (rangerCount >= 2 ? 5 : 3); i++) {
      const rise = ((timeSec * 30 + i * 18) % 68) * scale;
      const vx = Math.round(Math.sin(timeSec * 2.5 + i * 1.9) * 30 * scale);
      drawPixelRect(ctx, vx - 2, -10 * scale - rise, 5, 5, '#34d399');
      drawPixelRect(ctx, vx - 1, -10 * scale - rise + 1, 2, 2, '#d1fae5');
    }
  }

  // Wizard Path: Golden Orbiting Arcane Prisms & Halo
  if (wizardCount > 0) {
    const r = (wizardCount >= 2 ? 54 : 42) * scale;
    const g = ctx.createRadialGradient(0, -54 * scale, 4, 0, -54 * scale, r);
    g.addColorStop(0, wizardCount >= 2 ? 'rgba(254, 240, 138, 0.28)' : 'rgba(251, 191, 36, 0.18)');
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -54 * scale, r, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < (wizardCount >= 2 ? 3 : 2); i++) {
      const a = timeSec * 1.9 + (i * Math.PI * 2) / (wizardCount >= 2 ? 3 : 2);
      const px = Math.round(Math.cos(a) * 36 * scale);
      const py = Math.round(-62 * scale + Math.sin(a) * 12 * scale);
      drawPixelRect(ctx, px - 3, py - 4, 6, 8, '#f59e0b');
      drawPixelRect(ctx, px - 1, py - 2, 2, 4, '#fef3c7');
    }
  }

  // Necromancer Path: Void Purple Curse Sigil & Rising Wisps
  if (necroCount > 0) {
    ctx.strokeStyle = necroCount >= 2 ? 'rgba(192, 132, 252, 0.8)' : 'rgba(147, 51, 234, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 1, 38 * scale, 9 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < (necroCount >= 2 ? 4 : 2); i++) {
      const a = -timeSec * 2.4 + (i * Math.PI) / 2;
      const sx = Math.round(Math.cos(a) * 35 * scale);
      const sy = Math.round(-44 * scale + Math.sin(a) * 18 * scale);
      drawPixelRect(ctx, sx - 3, sy - 3, 6, 6, '#a855f7');
      drawPixelRect(ctx, sx - 1, sy - 1, 2, 2, '#f3e8ff');
    }
  }

  ctx.restore();
}

export function drawMonsterSprite(
  ctx: CanvasRenderingContext2D,
  archetype: MonsterArchetype,
  opts: SpriteDrawOptions
): void {
  const {
    x,
    y,
    facing,
    scale = 1,
    timeSec,
    attackProgress,
    hurtProgress,
    koProgress = 0,
  } = opts;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Ground shadow
  ctx.fillStyle = `rgba(0, 0, 0, ${0.6 * (1 - koProgress * 0.48)})`;
  ctx.beginPath();
  ctx.ellipse(0, 2, 44 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (koProgress > 0) {
    ctx.globalAlpha = Math.max(0.24, 1 - koProgress * 0.62);
    ctx.rotate(-facing * koProgress * 1.45);
    ctx.translate(0, koProgress * 14 * scale);
  }
  if (hurtProgress > 0) {
    ctx.translate(-facing * hurtProgress * 11 * scale, -hurtProgress * 2 * scale);
  }

  ctx.scale(facing * scale, scale);

  const sw = swingCurve(attackProgress);
  const strikeWindow = attackProgress > 0.24 && attackProgress < 0.72;
  const idleToggle = Math.floor(timeSec * 2.2) % 2 === 0;
  const hover = archetype === 'wraith' ? Math.sin(timeSec * 3.0) * 6 + 6 : 0;
  const lunge = strikeWindow ? Math.max(0, sw) * 8 : 0;

  ctx.translate(Math.round(lunge), Math.round(-hover));

  const frameTag = strikeWindow ? 'atk' : idleToggle ? 'idA' : 'idB';
  let sprite: CompiledSprite;
  let pixelSize = 3.8;

  if (archetype === 'beast') {
    const grid =
      frameTag === 'atk' ? BEAST_ATTACK : frameTag === 'idA' ? BEAST_IDLE_A : BEAST_IDLE_B;
    sprite = compilePixelSprite(`mon_beast_${frameTag}`, grid, BEAST_PALETTE);
    pixelSize = 3.8;
  } else if (archetype === 'golem') {
    const grid =
      frameTag === 'atk' ? GOLEM_ATTACK : frameTag === 'idA' ? GOLEM_IDLE_A : GOLEM_IDLE_B;
    sprite = compilePixelSprite(`mon_golem_${frameTag}`, grid, GOLEM_PALETTE);
    pixelSize = 4.2;
  } else if (archetype === 'wraith') {
    const grid =
      frameTag === 'atk' ? WRAITH_ATTACK : frameTag === 'idA' ? WRAITH_IDLE_A : WRAITH_IDLE_B;
    sprite = compilePixelSprite(`mon_wraith_${frameTag}`, grid, WRAITH_PALETTE);
    pixelSize = 3.9;
  } else if (archetype === 'yeti') {
    const grid =
      frameTag === 'atk' ? YETI_ATTACK : frameTag === 'idA' ? YETI_IDLE_A : YETI_IDLE_B;
    sprite = compilePixelSprite(`mon_yeti_${frameTag}`, grid, YETI_PALETTE);
    pixelSize = 4.1;
  } else {
    const grid =
      frameTag === 'atk'
        ? MARAUDER_ATTACK
        : frameTag === 'idA'
          ? MARAUDER_IDLE_A
          : MARAUDER_IDLE_B;
    sprite = compilePixelSprite(`mon_marauder_${frameTag}`, grid, MARAUDER_PALETTE);
    pixelSize = 4.0;
  }

  drawCompiledPixelSprite(ctx, sprite, pixelSize, 0, 2);

  // Menacing monster slash / claw pixel flare on attack
  if (strikeWindow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const clawColor =
      archetype === 'wraith'
        ? '#5eead4'
        : archetype === 'yeti'
          ? '#38bdf8'
          : archetype === 'golem'
            ? '#fb923c'
            : '#ef4444';
    for (let i = 0; i < 5; i++) {
      const cx = Math.round(28 + i * 5);
      const cy = Math.round(-64 + i * 9);
      drawPixelRect(ctx, cx, cy, 7, 7, clawColor);
      drawPixelRect(ctx, cx + 2, cy + 2, 3, 3, '#ffffff');
    }
    ctx.restore();
  }

  if (hurtProgress > 0.14) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 185, 185, ${hurtProgress * 0.42})`;
    ctx.fillRect(-42, -104, 84, 102);
    ctx.restore();
  }

  ctx.restore();
}

export function drawCompanionSprite(
  ctx: CanvasRenderingContext2D,
  companionId: CompanionId,
  opts: CompanionDrawOptions
): void {
  const {
    x,
    y,
    facing,
    scale = 1,
    timeSec,
    actionProgress = 0,
    rank = 1,
  } = opts;

  const lunge = actionProgress > 0 ? Math.sin(actionProgress * Math.PI) * 24 : 0;

  ctx.save();
  ctx.translate(Math.round(x + facing * lunge * scale), Math.round(y));

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 20 * scale, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rank glow ring beneath higher-rank companions
  if (rank >= 2) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle =
      rank >= 3 ? 'rgba(251, 191, 36, 0.78)' : 'rgba(56, 189, 248, 0.58)';
    ctx.lineWidth = rank >= 3 ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 22 * scale, 6 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.scale(facing * scale, scale);
  const toggle = Math.floor(timeSec * 4.2) % 2 === 0;
  const tag = toggle ? 'a' : 'b';

  if (companionId === 'ember_fox') {
    const hop = Math.abs(Math.sin(timeSec * 4.5)) * 3;
    const sp = compilePixelSprite(
      `comp_fox_${tag}`,
      toggle ? EMBER_FOX_A : EMBER_FOX_B,
      EMBER_FOX_PAL
    );
    drawCompiledPixelSprite(ctx, sp, 3.2, 0, Math.round(-hop));
  } else if (companionId === 'frost_owl') {
    const hover = -32 + Math.sin(timeSec * 3.8) * 6;
    const sp = compilePixelSprite(
      `comp_owl_${tag}`,
      toggle ? FROST_OWL_A : FROST_OWL_B,
      FROST_OWL_PAL
    );
    drawCompiledPixelSprite(ctx, sp, 3.2, 0, Math.round(hover));
  } else if (companionId === 'iron_hound') {
    const step = Math.abs(Math.sin(timeSec * 5.2)) * 2;
    const sp = compilePixelSprite(
      `comp_hound_${tag}`,
      toggle ? IRON_HOUND_A : IRON_HOUND_B,
      IRON_HOUND_PAL
    );
    drawCompiledPixelSprite(ctx, sp, 3.3, 0, Math.round(-step));
  } else {
    const hover = -36 + Math.sin(timeSec * 3.5) * 7;
    const sp = compilePixelSprite(
      `comp_sprite_${tag}`,
      toggle ? SUN_SPRITE_A : SUN_SPRITE_B,
      SUN_SPRITE_PAL
    );
    drawCompiledPixelSprite(ctx, sp, 3.2, 0, Math.round(hover));
  }

  ctx.restore();
}

// ============================================================================
// PIXEL-ART ARENA ATMOSPHERE & VICTORY CELEBRATION FX
// ============================================================================

/**
 * Draws a dark-fantasy pixel-art stone brazier with flickering pixel flames.
 * When `celebrating` is true, flames surge high in radiant gold!
 */
export function drawArenaBrazier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number,
  celebrating = false
): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  const px = 4;
  // Soft firelight pool
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.8 + Math.sin(timeSec * 7 + x) * 0.2;
  const glowR = celebrating ? 78 : 54;
  const grad = ctx.createRadialGradient(0, -48, 4, 0, -48, glowR);
  grad.addColorStop(
    0,
    celebrating ? `rgba(254, 240, 138, ${0.42 * pulse})` : `rgba(251, 146, 60, ${0.28 * pulse})`
  );
  grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, -48, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Stone pedestal & iron bowl (pixel blocks with dark outline)
  drawPixelRect(ctx, -18, -8, 36, 10, '#090b10');
  drawPixelRect(ctx, -14, -6, 28, 6, '#334155');
  drawPixelRect(ctx, -10, -34, 20, 28, '#090b10');
  drawPixelRect(ctx, -7, -32, 14, 24, '#1e293b');
  drawPixelRect(ctx, -4, -30, 4, 20, '#475569');
  // Iron bowl
  drawPixelRect(ctx, -20, -46, 40, 14, '#090b10');
  drawPixelRect(ctx, -17, -44, 34, 10, '#292524');
  drawPixelRect(ctx, -15, -44, 30, 3, celebrating ? '#fbbf24' : '#78716c');

  // Flickering Pixel Flames
  const flick = Math.floor(timeSec * 8 + x * 0.1) % 3;
  const hBoost = celebrating ? 14 : 0;
  const outerColor = celebrating ? '#f59e0b' : '#ea580c';
  const midColor = celebrating ? '#fde047' : '#fb923c';
  const coreColor = '#fef9c3';

  drawPixelRect(ctx, -12, -56 - hBoost * 0.4, 24, 12 + hBoost * 0.4, outerColor);
  drawPixelRect(
    ctx,
    -8 + (flick === 1 ? px : 0),
    -66 - hBoost * 0.7,
    14,
    18 + hBoost * 0.7,
    midColor
  );
  drawPixelRect(
    ctx,
    -4 - (flick === 2 ? px : 0),
    -74 - hBoost,
    8,
    14 + hBoost * 0.6,
    midColor
  );
  drawPixelRect(ctx, -4, -56 - hBoost * 0.4, 8, 10 + hBoost * 0.4, coreColor);

  // Rising single pixel spark
  const sparkY = -72 - hBoost - ((timeSec * 36 + x) % 34);
  const sparkX = Math.round(Math.sin(timeSec * 5 + x) * 8);
  drawPixelRect(ctx, sparkX, sparkY, 4, 4, '#fef08a');

  ctx.restore();
}

/**
 * Draws a descending golden pixel-art Crown hovering triumphantly above the winner.
 */
export function drawPixelCrown(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number,
  progress: number, // 0..1 entrance drop
  scale = 1
): void {
  const drop = (1 - Math.min(1, progress)) * 54;
  const bob = Math.sin(timeSec * 4.2) * 4;
  const cx = Math.round(x);
  const cy = Math.round(y - drop + bob);

  ctx.save();
  ctx.translate(cx, cy);

  // Radiant golden halo behind crown
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(0, -10 * scale, 2, 0, -10 * scale, 36 * scale);
  glow.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
  glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.28)');
  glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -10 * scale, 36 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const crownSprite = compilePixelSprite('victory_pixel_crown', PIXEL_CROWN, CROWN_PAL);
  drawCompiledPixelSprite(ctx, crownSprite, 3.1 * scale, 0, 0);

  // Twinkling pixel stars around crown
  const tw = Math.floor(timeSec * 5) % 2;
  drawPixelRect(ctx, -26 * scale, (-18 + tw * 3) * scale, 4 * scale, 4 * scale, '#fef08a');
  drawPixelRect(ctx, 22 * scale, (-22 - tw * 3) * scale, 4 * scale, 4 * scale, '#ffffff');
  ctx.restore();
}

/**
 * Draws a cathedral golden Victory Light Pillar beaming onto the winning champion.
 */
export function drawPixelVictoryPillar(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  timeSec: number,
  intensity = 1
): void {
  const pulse = (0.85 + Math.sin(timeSec * 3.5) * 0.15) * intensity;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Wide outer cathedral ray
  const grad = ctx.createLinearGradient(x, 0, x, groundY + 10);
  grad.addColorStop(0, `rgba(254, 240, 138, ${0.34 * pulse})`);
  grad.addColorStop(0.55, `rgba(245, 158, 11, ${0.18 * pulse})`);
  grad.addColorStop(1, `rgba(245, 158, 11, ${0.04 * pulse})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 42, 0);
  ctx.lineTo(x + 42, 0);
  ctx.lineTo(x + 76, groundY + 12);
  ctx.lineTo(x - 76, groundY + 12);
  ctx.closePath();
  ctx.fill();

  // Tight inner golden beam
  const inner = ctx.createLinearGradient(x, 0, x, groundY);
  inner.addColorStop(0, `rgba(255, 255, 255, ${0.3 * pulse})`);
  inner.addColorStop(0.7, `rgba(254, 240, 138, ${0.14 * pulse})`);
  inner.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = inner;
  ctx.fillRect(x - 18, 0, 36, groundY);

  // Glowing golden ground seal ring
  ctx.strokeStyle = `rgba(253, 224, 71, ${0.72 * pulse})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 3, 56, 13, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Rising pixel sparkles inside light pillar
  for (let i = 0; i < 6; i++) {
    const phase = (timeSec * 0.55 + i * 0.19) % 1;
    const py = groundY - phase * 230;
    const px = Math.round(x + Math.sin(timeSec * 2.2 + i * 2.1) * 34);
    ctx.globalAlpha = Math.sin(phase * Math.PI) * intensity;
    drawPixelRect(ctx, px, py, 4, 4, i % 2 === 0 ? '#fef08a' : '#ffffff');
  }

  ctx.restore();
}

// ============================================================================
// PIXEL-ART WORLD PROPS (CHEST, ANVIL, SKILL TOME)
// ============================================================================

export function drawTreasureChest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  openProgress: number,
  rarity: GearRarity,
  timeSec: number,
  emptyTrap = false
): void {
  const glowColor =
    rarity === 'legendary'
      ? '#fb7185'
      : rarity === 'epic'
        ? '#f59e0b'
        : rarity === 'rare'
          ? '#38bdf8'
          : '#fde68a';

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 42, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  if (openProgress > 0.15 && !emptyTrap) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(0, -18, 0, -190);
    grad.addColorStop(0, glowColor);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = Math.min(0.72, openProgress * 0.78);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-26, -18);
    ctx.lineTo(-64, -190);
    ctx.lineTo(64, -190);
    ctx.lineTo(26, -18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Pixel-art gothic ironbound chest base
  drawPixelRect(ctx, -34, -34, 68, 36, '#090b10');
  drawPixelRect(ctx, -30, -30, 60, 28, emptyTrap ? '#334155' : '#5c3317');
  drawPixelRect(ctx, -30, -30, 60, 4, emptyTrap ? '#64748b' : '#b45309');
  // Iron/Gold vertical bands
  const bandCol = emptyTrap ? '#64748b' : '#f59e0b';
  drawPixelRect(ctx, -20, -30, 8, 28, bandCol);
  drawPixelRect(ctx, 12, -30, 8, 28, bandCol);
  // Lock clasp
  drawPixelRect(ctx, -6, -26, 12, 12, '#090b10');
  drawPixelRect(ctx, -4, -24, 8, 8, emptyTrap ? '#94a3b8' : '#fef08a');

  // Hinged pixel chest lid
  ctx.save();
  ctx.translate(-32, -32);
  ctx.rotate(-openProgress * 1.12);
  drawPixelRect(ctx, -2, -20, 68, 22, '#090b10');
  drawPixelRect(ctx, 2, -16, 60, 14, emptyTrap ? '#1e293b' : '#78350f');
  drawPixelRect(ctx, 12, -16, 8, 14, bandCol);
  drawPixelRect(ctx, 44, -16, 8, 14, bandCol);
  drawPixelRect(ctx, 2, -16, 60, 4, emptyTrap ? '#475569' : '#fde047');
  ctx.restore();

  if (openProgress > 0.48 && !emptyTrap) {
    // Floating pixel relic gem
    const floatY = Math.round(-72 - Math.sin(timeSec * 4) * 6);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, floatY, 3, 0, floatY, 28);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, glowColor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, floatY, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawPixelRect(ctx, -8, floatY - 10, 16, 20, '#090b10');
    drawPixelRect(ctx, -5, floatY - 7, 10, 14, glowColor);
    drawPixelRect(ctx, -2, floatY - 4, 4, 6, '#ffffff');
  } else if (openProgress > 0.45 && emptyTrap) {
    for (let i = 0; i < 4; i++) {
      const rise = (timeSec * 24 + i * 18) % 64;
      const sx = Math.round(Math.sin(timeSec * 2 + i * 2) * 14);
      const alpha = Math.max(0, 0.55 - rise / 76);
      ctx.fillStyle = `rgba(148, 163, 184, ${alpha})`;
      ctx.fillRect(sx - 6, Math.round(-38 - rise), 12, 12);
    }
  }

  ctx.restore();
}

export function drawForgeAnvil(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hammerStrikePhase: number,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 46, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pixel wooden stump
  drawPixelRect(ctx, -28, -28, 56, 30, '#090b10');
  drawPixelRect(ctx, -24, -24, 48, 24, '#451a03');
  drawPixelRect(ctx, -18, -24, 6, 24, '#78350f');

  // Pixel dark-iron anvil
  drawPixelRect(ctx, -44, -52, 84, 16, '#090b10');
  drawPixelRect(ctx, -40, -48, 76, 10, '#334155');
  drawPixelRect(ctx, -38, -48, 68, 4, '#94a3b8');
  drawPixelRect(ctx, 32, -46, 16, 8, '#475569');
  drawPixelRect(ctx, -22, -36, 44, 12, '#1e293b');

  // Glowing molten ingot on top
  const heatGlow = 0.72 + Math.sin(timeSec * 7) * 0.22;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(251, 146, 60, ${heatGlow})`;
  ctx.fillRect(-20, -54, 40, 6);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-12, -53, 24, 3);
  ctx.restore();

  // Animated pixel smithing hammer
  ctx.save();
  ctx.translate(38, -74);
  const strikeAngle = -0.9 + Math.sin(hammerStrikePhase * Math.PI) * 1.35;
  ctx.rotate(strikeAngle);
  drawPixelRect(ctx, -34, 14, 38, 6, '#78350f');
  drawPixelRect(ctx, -46, 6, 22, 18, '#090b10');
  drawPixelRect(ctx, -43, 9, 16, 12, '#94a3b8');
  drawPixelRect(ctx, -43, 9, 16, 4, '#f8fafc');
  ctx.restore();

  ctx.restore();
}

export function drawFloatingSkillTome(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number
): void {
  const floatY = Math.round(y - 64 + Math.sin(timeSec * 3.4) * 7);
  ctx.save();
  ctx.translate(Math.round(x), floatY);

  // Arcane golden-violet aura
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 62);
  g.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
  g.addColorStop(0.5, 'rgba(168, 85, 247, 0.34)');
  g.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Pixel-art open ancient grimoire
  drawPixelRect(ctx, -34, -14, 68, 32, '#090b10');
  drawPixelRect(ctx, -30, -10, 60, 24, '#581c87');
  drawPixelRect(ctx, -26, -12, 24, 22, '#fef3c7');
  drawPixelRect(ctx, 2, -12, 24, 22, '#fde68a');
  drawPixelRect(ctx, -2, -10, 4, 22, '#f59e0b');
  // Glowing rune lines on parchment
  drawPixelRect(ctx, -22, -6, 14, 3, '#9333ea');
  drawPixelRect(ctx, -22, 0, 12, 3, '#c084fc');
  drawPixelRect(ctx, 6, -6, 14, 3, '#9333ea');
  drawPixelRect(ctx, 6, 0, 12, 3, '#c084fc');

  // Orbiting rune pixels
  for (let i = 0; i < 4; i++) {
    const a = timeSec * 2.2 + (i * Math.PI) / 2;
    const rx = Math.round(Math.cos(a) * 44);
    const ry = Math.round(Math.sin(a) * 14);
    drawPixelRect(ctx, rx - 2, ry - 2, 5, 5, i % 2 === 0 ? '#fde047' : '#e879f9');
  }

  ctx.restore();
}
