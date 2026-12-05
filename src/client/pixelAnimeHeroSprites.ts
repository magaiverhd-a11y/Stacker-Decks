import { HeroClassId } from '../shared/gameTypes';

/**
 * High-craft 32-bit JRPG Pixel-Art Anime Hero Sprite Renderer
 * Renders crisp integer-pixel anime characters (expressive anime eyes + catchlights,
 * spiky/flowing anime hair, animated scarves/capes, glowing class weapons, and a
 * 1px dark obsidian ink outline) to match the Pixel Anime Hero Portraits.
 */

const BUF_W = 42;
const BUF_H = 44;

class PixelBuffer {
  private grid: (string | null)[];
  constructor(
    public readonly w: number,
    public readonly h: number
  ) {
    this.grid = new Array(w * h).fill(null);
  }

  px(x: number, y: number, color: string) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 1 || iy < 1 || ix >= this.w - 1 || iy >= this.h - 1) return;
    this.grid[iy * this.w + ix] = color;
  }

  rect(x: number, y: number, w: number, h: number, color: string) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.px(x0 + dx, y0 + dy, color);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string) {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    for (let step = 0; step < 64; step++) {
      this.px(ix0, iy0, color);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  toCanvas(outlineColor = '#090812'): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.w;
    canvas.height = this.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    // Pass 1: crisp 1px dark anime ink outline (4-neighbor)
    ctx.fillStyle = outlineColor;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.grid[y * this.w + x]) continue;
        const adj =
          (y > 0 && this.grid[(y - 1) * this.w + x]) ||
          (y < this.h - 1 && this.grid[(y + 1) * this.w + x]) ||
          (x > 0 && this.grid[y * this.w + (x - 1)]) ||
          (x < this.w - 1 && this.grid[y * this.w + (x + 1)]);
        if (adj) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // Pass 2: interior pixels
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.grid[y * this.w + x];
        if (c) {
          ctx.fillStyle = c;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return canvas;
  }
}

const animeSpriteCache = new Map<string, HTMLCanvasElement>();

type AnimeFrame = 'id0' | 'id1' | 'blink' | 'atk' | 'vic';

function drawAnimeFace(
  p: PixelBuffer,
  hx: number,
  hy: number,
  opts: {
    skin: string;
    skinShade: string;
    eyeColor: string;
    eyeGlow?: string;
    blush?: string;
    blink?: boolean;
    masked?: boolean;
    maskColor?: string;
    maskTrim?: string;
  }
) {
  // Chibi-anime oval face (10w x 9h)
  p.rect(hx, hy + 1, 10, 7, opts.skin);
  p.rect(hx + 1, hy + 8, 8, 1, opts.skinShade);
  // Subtle forehead & jaw shading
  p.rect(hx, hy + 1, 10, 1, opts.skinShade);
  p.rect(hx, hy + 2, 1, 5, opts.skinShade);

  // Expressive anime eyes (facing right: left eye slightly narrower, right eye larger)
  if (opts.blink) {
    p.rect(hx + 2, hy + 5, 2, 1, '#1e1b2e');
    p.rect(hx + 6, hy + 5, 3, 1, '#1e1b2e');
  } else {
    // Back eye (left)
    p.rect(hx + 2, hy + 3, 2, 1, '#14111f'); // brow/lash
    p.rect(hx + 2, hy + 4, 2, 2, opts.eyeColor);
    p.px(hx + 2, hy + 4, '#ffffff'); // anime catchlight
    if (opts.eyeGlow) p.px(hx + 3, hy + 5, opts.eyeGlow);

    // Front eye (right)
    p.rect(hx + 6, hy + 3, 3, 1, '#14111f'); // brow/lash
    p.rect(hx + 6, hy + 4, 3, 2, opts.eyeColor);
    p.px(hx + 6, hy + 4, '#ffffff'); // anime catchlight
    if (opts.eyeGlow) p.px(hx + 7, hy + 5, opts.eyeGlow);
  }

  if (opts.masked) {
    // Sleek ninja face-mask covering lower face
    p.rect(hx, hy + 6, 10, 3, opts.maskColor ?? '#1b1d2b');
    p.rect(hx + 1, hy + 6, 8, 1, opts.maskTrim ?? '#2c3045');
  } else {
    if (opts.blush) {
      p.px(hx + 1, hy + 6, opts.blush);
      p.px(hx + 8, hy + 6, opts.blush);
    }
    // Tiny confident anime smile/chin hint
    p.px(hx + 5, hy + 7, opts.skinShade);
  }
}

function buildPixelAnimeHeroCanvas(classId: HeroClassId, frame: AnimeFrame): HTMLCanvasElement {
  const key = `pa_${classId}_${frame}`;
  const cached = animeSpriteCache.get(key);
  if (cached) return cached;

  const p = new PixelBuffer(BUF_W, BUF_H);
  const bob = frame === 'id1' ? 1 : 0;
  const isAtk = frame === 'atk';
  const isVic = frame === 'vic';
  const blink = frame === 'blink';

  // Center anchor: x=18, ground feet at y=40
  const cx = 18;
  const feetY = 40;
  const bodyY = 23 + bob;
  const headX = cx - 5 + (isAtk ? 2 : 0);
  const headY = 12 + bob;

  if (classId === 'vanguard') {
    // --- PALADIN VANGUARD: Spiky silver-blonde anime hair, cobalt cape, silver-gold armor, glowing lion shield & rune blade ---
    const capeShift = frame === 'id1' || isAtk ? 1 : 0;
    // Flowing cobalt cape behind
    p.rect(cx - 10 - capeShift, bodyY + 1, 7, 13, '#1d4ed8');
    p.rect(cx - 11 - capeShift, bodyY + 5, 4, 9, '#1e3a8a');
    p.rect(cx - 8 - capeShift, bodyY + 2, 3, 9, '#3b82f6');

    // Armored boots & legs
    p.rect(cx - 4, feetY - 6, 3, 6, '#475569');
    p.rect(cx + 1, feetY - 6, 3, 6, '#64748b');
    p.rect(cx - 4, feetY - 2, 4, 2, '#94a3b8');
    p.rect(cx + 1, feetY - 2, 4, 2, '#cbd5e1');
    p.px(cx - 3, feetY - 5, '#f59e0b');
    p.px(cx + 2, feetY - 5, '#f59e0b');

    // Cobalt tabard between legs
    p.rect(cx - 1, bodyY + 10, 3, 5, '#1d4ed8');
    p.px(cx, bodyY + 12, '#fbbf24');

    // Silver-gold plate torso with gold cross
    p.rect(cx - 5, bodyY, 10, 10, '#cbd5e1');
    p.rect(cx - 5, bodyY + 1, 2, 8, '#94a3b8');
    p.rect(cx + 3, bodyY + 1, 2, 8, '#f8fafc');
    // Gold trim & chest cross
    p.rect(cx - 5, bodyY + 8, 10, 2, '#b45309');
    p.rect(cx - 1, bodyY + 8, 2, 2, '#fbbf24');
    p.rect(cx, bodyY + 2, 1, 5, '#fbbf24');
    p.rect(cx - 2, bodyY + 3, 5, 1, '#fbbf24');
    // Cobalt mantle & gold pauldrons
    p.rect(cx - 6, bodyY - 1, 12, 2, '#1d4ed8');
    p.rect(cx - 7, bodyY, 3, 4, '#e2e8f0');
    p.px(cx - 6, bodyY, '#fbbf24');
    p.rect(cx + 4, bodyY, 3, 4, '#f8fafc');
    p.px(cx + 5, bodyY, '#fbbf24');

    // Rune Broadsword (back-hand or swinging forward!)
    if (isAtk) {
      // Sweeping rune sword extended forward
      p.line(cx + 6, bodyY + 2, cx + 19, bodyY - 4, '#e2e8f0');
      p.line(cx + 6, bodyY + 3, cx + 19, bodyY - 3, '#38bdf8');
      p.line(cx + 8, bodyY + 1, cx + 17, bodyY - 3, '#fde047');
      p.rect(cx + 4, bodyY + 1, 3, 3, '#f59e0b');
    } else if (isVic) {
      // Sword raised triumphantly overhead
      p.rect(cx + 6, headY - 8, 2, 16, '#f8fafc');
      p.rect(cx + 7, headY - 7, 1, 14, '#fde047');
      p.rect(cx + 4, headY + 7, 6, 2, '#f59e0b');
      p.rect(cx + 6, headY + 9, 2, 4, '#78350f');
    } else {
      // Sword angled ready at side
      p.line(cx - 8, bodyY + 8, cx - 14, bodyY - 2, '#e2e8f0');
      p.line(cx - 9, bodyY + 7, cx - 14, bodyY - 1, '#fbbf24');
      p.rect(cx - 9, bodyY + 7, 3, 2, '#f59e0b');
    }

    // Head & expressive blue anime eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#fed7aa',
      skinShade: '#ea9e6d',
      eyeColor: '#2563eb',
      eyeGlow: '#93c5fd',
      blush: '#fca5a5',
      blink,
    });

    // Spiky silver-blonde anime hair
    p.rect(headX - 1, headY - 2, 12, 4, '#e2e8f0');
    p.rect(headX, headY - 4, 9, 2, '#f8fafc');
    // Spikes sticking up & back
    p.rect(headX - 3, headY - 2, 3, 2, '#cbd5e1');
    p.rect(headX - 4, headY + 1, 3, 2, '#94a3b8');
    p.rect(headX + 2, headY - 6, 3, 2, '#f8fafc');
    p.rect(headX + 7, headY - 5, 3, 2, '#fef3c7');
    p.rect(headX + 10, headY - 1, 2, 3, '#cbd5e1');
    // Bangs over forehead
    p.rect(headX, headY + 1, 2, 3, '#cbd5e1');
    p.px(headX + 4, headY + 2, '#e2e8f0');
    p.px(headX + 5, headY + 3, '#cbd5e1');
    p.rect(headX + 9, headY + 1, 2, 4, '#e2e8f0');

    // Glowing Cyan-Gold Lion Tower Shield in front
    const shX = isAtk ? cx + 3 : cx + 5;
    const shY = bodyY + 1;
    p.rect(shX, shY, 7, 10, '#38bdf8');
    p.rect(shX + 1, shY + 1, 5, 8, '#e0f2fe');
    p.rect(shX + 1, shY, 5, 1, '#f59e0b');
    p.rect(shX + 1, shY + 9, 5, 1, '#f59e0b');
    p.rect(shX, shY + 1, 1, 8, '#f59e0b');
    p.rect(shX + 6, shY + 1, 1, 8, '#fbbf24');
    p.rect(shX + 2, shY + 3, 3, 4, '#1d4ed8');
    p.rect(shX + 3, shY + 4, 2, 2, '#fde047'); // golden lion crest
  } else if (classId === 'shadowblade') {
    // --- ROGUE SHADOWBLADE: Jet-black windswept anime hair, amber eyes, crimson scarf, dual glowing emerald daggers ---
    const wind = frame === 'id1' ? 1 : 0;
    // Long flowing crimson scarf trailing dramatically behind
    p.line(cx - 5, bodyY, cx - 16, bodyY - 3 - wind, '#dc2626');
    p.line(cx - 5, bodyY + 1, cx - 15, bodyY - 1 - wind, '#991b1b');
    p.line(cx - 6, bodyY + 2, cx - 14, bodyY + 3 + wind, '#ef4444');
    p.line(cx - 7, bodyY + 3, cx - 13, bodyY + 4 + wind, '#7f1d1d');

    // Agile legs & dark gold-trimmed boots
    p.rect(cx - 4, feetY - 6, 3, 6, '#1e293b');
    p.rect(cx + 2, feetY - 6, 3, 6, '#0f172a');
    p.px(cx - 3, feetY - 3, '#f59e0b');
    p.px(cx + 3, feetY - 3, '#f59e0b');

    // Sleek obsidian rogue tunic with gold trim & split coat tails
    p.rect(cx - 4, bodyY, 8, 10, '#1e2433');
    p.rect(cx - 6, bodyY + 7, 3, 5, '#0f172a');
    p.rect(cx + 3, bodyY + 7, 3, 5, '#1e293b');
    p.rect(cx - 4, bodyY + 6, 8, 2, '#78350f');
    p.px(cx, bodyY + 6, '#fbbf24'); // gold belt buckle
    // Crimson neck scarf wrap
    p.rect(cx - 5, bodyY - 1, 10, 2, '#dc2626');
    p.rect(cx - 3, bodyY - 1, 6, 1, '#f87171');
    // Gold shoulder filigree
    p.rect(cx - 5, bodyY + 1, 2, 3, '#334155');
    p.px(cx - 5, bodyY + 1, '#fbbf24');
    p.rect(cx + 3, bodyY + 1, 2, 3, '#334155');
    p.px(cx + 4, bodyY + 1, '#fbbf24');

    // Dual curved glowing emerald-gold poison daggers
    if (isAtk) {
      // Twin forward X-slash dagger strike
      p.line(cx + 4, bodyY + 1, cx + 17, bodyY - 4, '#34d399');
      p.line(cx + 5, bodyY + 2, cx + 17, bodyY - 3, '#a7f3d0');
      p.line(cx + 5, bodyY + 6, cx + 16, bodyY + 9, '#10b981');
      p.line(cx + 6, bodyY + 6, cx + 15, bodyY + 8, '#fde047');
    } else if (isVic) {
      // Twin daggers held high
      p.line(cx - 7, bodyY + 1, cx - 12, headY - 4, '#34d399');
      p.line(cx + 6, bodyY + 1, cx + 12, headY - 4, '#a7f3d0');
    } else {
      // Ready reverse-grip dual daggers
      p.line(cx - 6, bodyY + 5, cx - 13, bodyY + 8, '#10b981');
      p.line(cx - 7, bodyY + 5, cx - 12, bodyY + 7, '#a7f3d0');
      p.line(cx + 5, bodyY + 5, cx + 13, bodyY + 3, '#10b981');
      p.line(cx + 6, bodyY + 5, cx + 13, bodyY + 4, '#fde047');
    }

    // Masked anime face with fierce glowing amber eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#fde6c4',
      skinShade: '#e5b282',
      eyeColor: '#f59e0b',
      eyeGlow: '#fef08a',
      blink,
      masked: true,
      maskColor: '#171a26',
      maskTrim: '#334155',
    });

    // Windswept tousled jet-black anime hair
    p.rect(headX - 1, headY - 2, 12, 4, '#0f172a');
    p.rect(headX + 1, headY - 4, 8, 2, '#1e293b');
    // Flowing rear hair spikes
    p.rect(headX - 5 - wind, headY - 2, 5, 3, '#0f172a');
    p.rect(headX - 7 - wind, headY, 4, 2, '#1e293b');
    p.rect(headX - 4, headY + 2, 3, 4, '#0f172a');
    // Glossy indigo anime hair highlights
    p.rect(headX + 2, headY - 2, 3, 1, '#475569');
    p.rect(headX + 6, headY - 1, 2, 1, '#475569');
    // Sharp bangs
    p.rect(headX + 4, headY + 1, 2, 2, '#0f172a');
    p.rect(headX + 9, headY + 1, 2, 3, '#0f172a');
  } else if (classId === 'pyromancer') {
    // --- PYROMANCER MAGE: Wild spiky crimson-red anime hair, golden eyes, obsidian-gold coat, ruby staff & fireball ---
    // Boots
    p.rect(cx - 3, feetY - 5, 3, 5, '#1e1b2e');
    p.rect(cx + 1, feetY - 5, 3, 5, '#1e1b2e');
    p.px(cx - 2, feetY - 2, '#f59e0b');
    p.px(cx + 2, feetY - 2, '#f59e0b');

    // Ornate obsidian & gold-trimmed sorcerer coat
    p.rect(cx - 6, bodyY, 12, 13, '#181825');
    p.rect(cx - 7, bodyY + 6, 3, 7, '#11111b');
    p.rect(cx + 4, bodyY + 6, 3, 7, '#11111b');
    // Glowing gold & ember lapel runes
    p.rect(cx - 2, bodyY, 1, 12, '#f59e0b');
    p.rect(cx + 2, bodyY, 1, 12, '#f59e0b');
    p.px(cx - 2, bodyY + 3, '#fb923c');
    p.px(cx + 2, bodyY + 5, '#fde047');
    p.px(cx - 2, bodyY + 8, '#ef4444');
    // High dramatic sorcerer collar
    p.rect(cx - 6, bodyY - 2, 12, 2, '#7f1d1d');
    p.rect(cx - 6, bodyY - 2, 12, 1, '#fbbf24');
    // Flame shoulder emblem
    p.rect(cx - 6, bodyY + 1, 2, 3, '#27273a');
    p.px(cx - 6, bodyY + 2, '#fb923c');

    // Ruby Flame Staff
    const stX = isAtk ? cx + 9 : cx + 7;
    p.rect(stX, headY + 2, 2, 23, '#78350f');
    p.px(stX, headY + 4, '#f59e0b');
    // Glowing Ruby Staff Head
    p.rect(stX - 1, headY - 3, 4, 5, '#dc2626');
    p.rect(stX, headY - 2, 2, 3, '#fb923c');
    p.px(stX, headY - 2, '#fef08a');

    // Swirling Pixel Fireball conjured in hand
    const fbX = isAtk ? cx + 14 : isVic ? cx - 9 : cx - 10;
    const fbY = isAtk ? bodyY + 1 : headY + 3 - bob;
    p.rect(fbX - 2, fbY - 2, 5, 5, '#ea580c');
    p.rect(fbX - 1, fbY - 3, 3, 6, '#f97316');
    p.rect(fbX - 1, fbY - 1, 3, 3, '#fde047');
    p.px(fbX, fbY, '#ffffff');
    p.px(fbX - 2, fbY - 4, '#fb923c');

    // Face & bright golden-orange anime eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#fed7aa',
      skinShade: '#e59a66',
      eyeColor: '#ea580c',
      eyeGlow: '#fef08a',
      blush: '#fca5a5',
      blink,
    });

    // Wild flame-shaped crimson-red anime hair
    p.rect(headX - 1, headY - 3, 12, 5, '#b91c1c');
    p.rect(headX, headY - 5, 10, 3, '#dc2626');
    // Wild flame hair spikes
    p.rect(headX - 3, headY - 2, 3, 3, '#991b1b');
    p.rect(headX - 4, headY - 4, 3, 2, '#dc2626');
    p.rect(headX + 2, headY - 7, 3, 3, '#ef4444');
    p.rect(headX + 6, headY - 6, 3, 2, '#f97316');
    p.rect(headX + 10, headY - 3, 3, 3, '#dc2626');
    // Hair highlight & bangs
    p.rect(headX + 2, headY - 3, 5, 1, '#f87171');
    p.rect(headX + 4, headY + 1, 2, 3, '#b91c1c');
    p.rect(headX + 9, headY + 1, 2, 3, '#991b1b');
  } else if (classId === 'megumin') {
    // --- MEGUMIN (CRIMSON ARCH-WIZARD): Oversized crimson-and-gold pointed wizard hat, flowing scarlet cape, dark brown bob hair, glowing red eyes, tall wooden staff with blazing crimson orb ---
    const hemWave = frame === 'id1' ? 1 : 0;
    // Flowing dark crimson cape behind
    p.rect(cx - 9, bodyY + 1, 6, 13 + hemWave, '#7f1d1d');
    p.rect(cx - 10, bodyY + 5, 3, 9, '#450a0a');
    // Asymmetric crimson-black mage boots
    p.rect(cx - 4, feetY - 5, 3, 5, '#292524');
    p.rect(cx + 1, feetY - 5, 3, 5, '#450a0a');
    p.px(cx + 2, feetY - 4, '#f59e0b');
    // Crimson tunic dress with gold trim & waist sash
    p.rect(cx - 5, bodyY, 10, 12, '#b91c1c');
    p.rect(cx - 4, bodyY + 1, 8, 9, '#dc2626');
    p.rect(cx - 5, bodyY + 10, 10, 2, '#fbbf24');
    p.rect(cx - 4, bodyY + 6, 8, 2, '#7f1d1d');
    p.rect(cx - 5, bodyY - 1, 10, 2, '#991b1b');
    p.px(cx, bodyY, '#fde047'); // gold cape clasp

    // Tall wooden Arch-Wizard Staff with blazing Crimson Explosion Orb
    const stX = isAtk ? cx + 10 : cx + 8;
    p.rect(stX, headY, 2, 25, '#78350f');
    p.px(stX, headY + 5, '#fbbf24');
    p.rect(stX - 2, headY - 5, 6, 6, '#991b1b');
    p.rect(stX - 1, headY - 4, 4, 4, '#ef4444');
    p.rect(stX, headY - 3, 2, 2, '#fef08a');
    p.px(stX, headY - 3, '#ffffff');

    // Tiny crimson chanting spark orb in off-hand
    const spX = isAtk ? cx + 14 : cx - 10;
    const spY = isAtk ? bodyY : headY + 3 - bob;
    p.rect(spX - 1, spY - 1, 3, 3, '#ef4444');
    p.px(spX, spY, '#fef08a');

    // Face with glowing crimson anime eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#fed7aa',
      skinShade: '#e59a66',
      eyeColor: '#dc2626',
      eyeGlow: '#fef08a',
      blush: '#fca5a5',
      blink,
    });

    // Dark brown bob hair framing face
    p.rect(headX - 1, headY, 2, 7, '#451a03');
    p.rect(headX + 9, headY, 2, 7, '#451a03');
    p.rect(headX + 1, headY, 8, 2, '#5c2408');

    // Oversized Iconic Pointed Crimson & Gold Wizard Hat
    p.rect(headX - 6, headY - 2, 22, 3, '#7f1d1d');
    p.rect(headX - 5, headY - 3, 20, 2, '#b91c1c');
    p.rect(headX - 4, headY - 1, 18, 1, '#fbbf24'); // gold brim trim
    p.rect(headX - 2, headY - 7, 14, 4, '#991b1b');
    p.rect(headX, headY - 10, 10, 3, '#b91c1c');
    p.rect(headX - 3, headY - 12, 8, 3, '#7f1d1d'); // bent hat tip
    p.rect(headX - 1, headY - 4, 12, 1, '#f59e0b'); // gold hat band
  } else if (classId === 'warden') {
    // --- FOREST WARDEN: Forest green leaf hood, silver-auburn hair, bright emerald eyes, silver-leaf armor, glowing rune bow ---
    // Forest cloak & quiver behind
    p.rect(cx - 8, bodyY + 1, 5, 13, '#14532d');
    p.rect(cx - 9, bodyY + 4, 3, 9, '#052e16');
    // Arrow fletching peeking from quiver
    p.px(cx - 7, bodyY - 2, '#d6d3d1');
    p.px(cx - 5, bodyY - 3, '#fde047');

    // Ranger boots & trousers
    p.rect(cx - 4, feetY - 6, 3, 6, '#3f2e21');
    p.rect(cx + 1, feetY - 6, 3, 6, '#573d2a');
    p.rect(cx - 4, feetY - 3, 3, 3, '#1c1917');
    p.rect(cx + 1, feetY - 3, 3, 3, '#292524');

    // Silver-leaf leather armor torso
    p.rect(cx - 4, bodyY, 8, 10, '#44403c');
    p.rect(cx - 3, bodyY + 1, 6, 7, '#cbd5e1'); // silver filigree plate
    p.rect(cx - 2, bodyY + 2, 4, 5, '#94a3b8');
    p.px(cx, bodyY + 3, '#34d399'); // emerald brooch
    p.rect(cx - 4, bodyY + 8, 8, 2, '#166534');
    // Green mantle scarf
    p.rect(cx - 5, bodyY - 1, 10, 2, '#15803d');

    // Ornate Glowing Emerald Rune Longbow held forward
    const bowX = isAtk ? cx + 10 : cx + 8;
    p.line(bowX - 2, headY + 2, bowX + 2, bodyY + 1, '#10b981');
    p.line(bowX + 2, bodyY + 1, bowX + 2, bodyY + 7, '#059669');
    p.line(bowX + 2, bodyY + 7, bowX - 2, feetY - 5, '#10b981');
    p.px(bowX + 2, bodyY + 2, '#6ee7b7');
    p.px(bowX + 2, bodyY + 6, '#6ee7b7');
    // Glowing bowstring
    p.line(bowX - 2, headY + 3, bowX - 2, feetY - 6, '#a7f3d0');
    // Nocked glowing emerald arrow
    p.line(cx + 2, bodyY + 4, bowX + (isAtk ? 6 : 4), bodyY + 4, '#d6d3d1');
    p.rect(bowX + (isAtk ? 5 : 3), bodyY + 3, 3, 3, '#34d399');
    p.px(bowX + (isAtk ? 6 : 4), bodyY + 4, '#ffffff');

    // Face & bright emerald anime eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#fde0c4',
      skinShade: '#df9e72',
      eyeColor: '#10b981',
      eyeGlow: '#a7f3d0',
      blush: '#fca5a5',
      blink,
    });

    // Windswept silver-auburn anime hair under forest hood
    p.rect(headX + 1, headY, 8, 3, '#cbd5e1');
    p.rect(headX + 4, headY + 1, 3, 2, '#94a3b8');
    p.rect(headX + 9, headY + 1, 3, 3, '#e2e8f0');
    // Forest green pointed ranger hood framing head
    p.rect(headX - 2, headY - 3, 12, 4, '#15803d');
    p.rect(headX - 4, headY - 1, 4, 8, '#14532d');
    p.rect(headX - 1, headY - 4, 9, 2, '#166534');
    p.px(headX - 3, headY - 3, '#14532d'); // hood point
    // Leaf trim on hood
    p.px(headX + 1, headY - 2, '#4ade80');
    p.px(headX + 4, headY - 2, '#4ade80');
    p.px(headX + 7, headY - 1, '#4ade80');
  } else {
    // --- NECROMANCER SOUL-REAPER: Royal purple hood, silver-white hair, luminous violet eyes, amethyst scythe ---
    // Floating tattered royal purple robe hem
    const hemWave = frame === 'id1' ? 1 : 0;
    p.rect(cx - 6, bodyY, 12, 15, '#4c1d95');
    p.rect(cx - 7, bodyY + 6, 3, 9 + hemWave, '#2e1065');
    p.rect(cx + 4, bodyY + 6, 3, 9 - hemWave, '#3b0764');
    // Royal purple front panel & gold trim
    p.rect(cx - 2, bodyY + 1, 4, 14, '#6d28d9');
    p.rect(cx - 3, bodyY + 1, 1, 13, '#fbbf24');
    p.rect(cx + 2, bodyY + 1, 1, 13, '#fbbf24');
    // Skull clasp on collar & belt
    p.rect(cx - 1, bodyY + 1, 2, 2, '#e2e8f0');
    p.rect(cx - 1, bodyY + 8, 2, 2, '#cbd5e1');
    // Obsidian skull pauldrons
    p.rect(cx - 7, bodyY, 3, 4, '#1e1b2e');
    p.px(cx - 6, bodyY + 1, '#a855f7');
    p.rect(cx + 4, bodyY, 3, 4, '#1e1b2e');
    p.px(cx + 5, bodyY + 1, '#fbbf24');

    // Towering Glowing Amethyst Soul-Scythe
    const scX = isAtk ? cx + 10 : cx + 8;
    p.line(cx + 4, feetY - 3, scX, headY - 3, '#1e1b2e');
    p.line(cx + 5, feetY - 3, scX + 1, headY - 3, '#6b21a8');
    // Curved glowing amethyst scythe crescent blade
    if (isAtk) {
      p.line(scX, headY - 3, scX + 8, headY + 2, '#c084fc');
      p.line(scX + 1, headY - 2, scX + 9, headY + 4, '#e879f9');
      p.line(scX + 7, headY + 2, scX + 5, headY + 11, '#a855f7');
      p.line(scX + 8, headY + 3, scX + 6, headY + 11, '#ffffff');
    } else {
      p.line(scX, headY - 3, scX - 8, headY - 5, '#c084fc');
      p.line(scX - 2, headY - 2, scX - 10, headY - 2, '#a855f7');
      p.line(scX - 8, headY - 4, scX - 11, headY + 2, '#f0abfc');
      p.px(scX - 9, headY - 2, '#ffffff');
    }

    // Pale anime visage with glowing violet eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#e2e8f0',
      skinShade: '#94a3b8',
      eyeColor: '#c026d3',
      eyeGlow: '#f5d0fe',
      blink,
    });

    // Long flowing silver-white anime hair locks
    p.rect(headX - 1, headY + 1, 2, 10, '#f1f5f9');
    p.rect(headX + 9, headY + 1, 2, 10, '#e2e8f0');
    p.rect(headX + 1, headY, 8, 2, '#f8fafc');
    p.px(headX + 4, headY + 2, '#cbd5e1');

    // Royal Purple Gold-Trimmed Hood
    p.rect(headX - 2, headY - 3, 14, 4, '#581c87');
    p.rect(headX - 1, headY - 5, 11, 2, '#4c1d95');
    p.rect(headX - 3, headY, 2, 7, '#3b0764');
    p.rect(headX + 11, headY, 2, 7, '#3b0764');
    // Gold filigree border along hood opening
    p.rect(headX, headY - 2, 10, 1, '#fbbf24');
  }

  const canvas = p.toCanvas('#080710');
  animeSpriteCache.set(key, canvas);
  return canvas;
}

/**
 * Dark Fantasy Pixel-Art Anime Sprite Variant (Castlevania SotN × Berserk palette):
 * Obsidian & tarnished gold armor, tattered cloaks, glowing ember/crimson/spectral anime eyes,
 * cursed weapons, and grim silhouettes matching the Dark Fantasy Pixel portraits.
 */
function buildDarkFantasyPixelHeroCanvas(
  classId: HeroClassId,
  frame: AnimeFrame
): HTMLCanvasElement {
  const key = `dpa_${classId}_${frame}`;
  const cached = animeSpriteCache.get(key);
  if (cached) return cached;

  const p = new PixelBuffer(BUF_W, BUF_H);
  const bob = frame === 'id1' ? 1 : 0;
  const isAtk = frame === 'atk';
  const isVic = frame === 'vic';
  const blink = frame === 'blink';

  const cx = 18;
  const feetY = 40;
  const bodyY = 23 + bob;
  const headX = cx - 5 + (isAtk ? 2 : 0);
  const headY = 12 + bob;

  if (classId === 'vanguard') {
    // --- OATHBOUND OBSIDIAN KNIGHT: Cracked gothic helm, glowing ember eyes, tattered blood cape, runic dark tower shield & greatsword ---
    const capeShift = frame === 'id1' || isAtk ? 1 : 0;
    // Tattered blood-crimson cloak
    p.rect(cx - 11 - capeShift, bodyY + 1, 8, 13, '#7f1d1d');
    p.rect(cx - 13 - capeShift, bodyY + 6, 5, 9, '#450a0a');
    p.px(cx - 13 - capeShift, bodyY + 14, '#7f1d1d');
    p.px(cx - 9 - capeShift, bodyY + 15, '#450a0a');
    p.rect(cx - 8 - capeShift, bodyY + 2, 3, 8, '#991b1b');

    // Scarred gunmetal greaves & tarnished gold knee guards
    p.rect(cx - 4, feetY - 6, 3, 6, '#1f2937');
    p.rect(cx + 1, feetY - 6, 3, 6, '#374151');
    p.rect(cx - 4, feetY - 2, 4, 2, '#111827');
    p.rect(cx + 1, feetY - 2, 4, 2, '#1f2937');
    p.px(cx - 3, feetY - 5, '#b45309');
    p.px(cx + 2, feetY - 5, '#d97706');

    // Chainmail & blood-stained tattered surcoat
    p.rect(cx - 1, bodyY + 10, 3, 5, '#7f1d1d');
    p.px(cx, bodyY + 12, '#64748b');

    // Dark gunmetal plate torso with tarnished gold filigree
    p.rect(cx - 5, bodyY, 10, 10, '#334155');
    p.rect(cx - 5, bodyY + 1, 2, 8, '#1e293b');
    p.rect(cx + 3, bodyY + 1, 2, 8, '#475569');
    p.rect(cx - 5, bodyY + 8, 10, 2, '#451a03');
    p.rect(cx - 1, bodyY + 8, 2, 2, '#b45309');
    p.rect(cx - 2, bodyY + 1, 5, 1, '#d97706');
    p.rect(cx, bodyY + 2, 1, 5, '#b45309');
    // Heavy gothic pauldrons
    p.rect(cx - 7, bodyY - 1, 4, 5, '#1e293b');
    p.rect(cx - 7, bodyY - 1, 4, 1, '#d97706');
    p.rect(cx + 4, bodyY - 1, 4, 5, '#334155');
    p.rect(cx + 4, bodyY - 1, 4, 1, '#f59e0b');

    // Massive battle-scarred Dark Greatsword
    if (isAtk) {
      p.line(cx + 6, bodyY + 2, cx + 20, bodyY - 5, '#94a3b8');
      p.line(cx + 6, bodyY + 3, cx + 20, bodyY - 4, '#ef4444');
      p.line(cx + 8, bodyY + 1, cx + 18, bodyY - 4, '#cbd5e1');
      p.rect(cx + 4, bodyY + 1, 3, 3, '#78350f');
    } else if (isVic) {
      p.rect(cx + 6, headY - 9, 2, 17, '#94a3b8');
      p.rect(cx + 7, headY - 8, 1, 15, '#ef4444');
      p.rect(cx + 4, headY + 7, 6, 2, '#b45309');
    } else {
      p.line(cx - 8, bodyY + 9, cx - 15, bodyY - 3, '#64748b');
      p.line(cx - 9, bodyY + 8, cx - 15, bodyY - 2, '#cbd5e1');
      p.rect(cx - 9, bodyY + 7, 3, 2, '#b45309');
    }

    // Shadowed Gothic Visor Helm with Fierce Glowing Ember Eyes
    p.rect(headX - 1, headY - 2, 12, 11, '#1e293b');
    p.rect(headX, headY - 4, 10, 3, '#334155');
    p.rect(headX + 3, headY - 5, 4, 2, '#475569'); // central helm ridge
    p.rect(headX, headY + 1, 10, 7, '#090a10'); // deep shadow inside visor
    // Visor nose guard & cheek plates
    p.rect(headX + 4, headY + 1, 2, 6, '#334155');
    p.rect(headX, headY + 5, 3, 4, '#334155');
    p.rect(headX + 7, headY + 5, 3, 4, '#475569');
    // Glowing fierce amber-crimson eyes in the dark visor
    if (!blink) {
      p.rect(headX + 1, headY + 3, 2, 1, '#ef4444');
      p.px(headX + 2, headY + 3, '#fde047');
      p.rect(headX + 7, headY + 3, 2, 1, '#ef4444');
      p.px(headX + 7, headY + 3, '#fde047');
    }

    // Runic Dark Tower Shield with glowing blood-red runes
    const shX = isAtk ? cx + 3 : cx + 5;
    const shY = bodyY + 1;
    p.rect(shX, shY, 7, 11, '#1e293b');
    p.rect(shX + 1, shY + 1, 5, 9, '#0f172a');
    p.rect(shX, shY, 7, 1, '#64748b');
    p.rect(shX, shY + 1, 1, 9, '#475569');
    p.rect(shX + 6, shY + 1, 1, 9, '#94a3b8');
    // Glowing crimson runes
    p.px(shX + 2, shY + 2, '#ef4444');
    p.px(shX + 4, shY + 3, '#f97316');
    p.rect(shX + 3, shY + 4, 1, 4, '#dc2626');
    p.rect(shX + 2, shY + 5, 3, 1, '#ef4444');
  } else if (classId === 'shadowblade') {
    // --- PHANTOM SHADOWBLADE: Tattered black hood & mantle, silver-white windswept hair, iron half-mask, glowing crimson eyes, blood-violet daggers ---
    const wind = frame === 'id1' ? 1 : 0;
    // Tattered midnight mantle billowing behind
    p.line(cx - 5, bodyY, cx - 16, bodyY - 2 - wind, '#1e293b');
    p.line(cx - 5, bodyY + 1, cx - 15, bodyY + 1 - wind, '#0f172a');
    p.line(cx - 6, bodyY + 3, cx - 14, bodyY + 5 + wind, '#334155');
    p.line(cx - 7, bodyY + 5, cx - 12, bodyY + 8 + wind, '#090a10');

    // Dark strapped assassin boots
    p.rect(cx - 4, feetY - 6, 3, 6, '#111827');
    p.rect(cx + 2, feetY - 6, 3, 6, '#1f2937');
    p.px(cx - 3, feetY - 3, '#64748b');
    p.px(cx + 3, feetY - 3, '#64748b');

    // Charcoal leather tunic & tattered hem
    p.rect(cx - 4, bodyY, 8, 10, '#18181b');
    p.rect(cx - 6, bodyY + 7, 3, 5, '#09090b');
    p.rect(cx + 3, bodyY + 7, 3, 5, '#18181b');
    p.line(cx - 3, bodyY + 1, cx + 3, bodyY + 7, '#3f3f46'); // leather cross-strap
    p.rect(cx - 5, bodyY - 1, 10, 3, '#27272a'); // tattered cowl wrap

    // Dual curved obsidian daggers with blood-violet aura
    if (isAtk) {
      p.line(cx + 4, bodyY + 1, cx + 18, bodyY - 4, '#a21caf');
      p.line(cx + 5, bodyY + 2, cx + 17, bodyY - 3, '#f43f5e');
      p.line(cx + 5, bodyY + 6, cx + 16, bodyY + 9, '#86198f');
      p.line(cx + 6, bodyY + 6, cx + 15, bodyY + 8, '#e879f9');
    } else if (isVic) {
      p.line(cx - 7, bodyY + 1, cx - 13, headY - 4, '#c026d3');
      p.line(cx + 6, bodyY + 1, cx + 13, headY - 4, '#f43f5e');
    } else {
      p.line(cx - 6, bodyY + 5, cx - 14, bodyY + 8, '#334155');
      p.line(cx - 7, bodyY + 4, cx - 13, bodyY + 7, '#db2777');
      p.line(cx + 5, bodyY + 5, cx + 14, bodyY + 3, '#334155');
      p.line(cx + 6, bodyY + 4, cx + 13, bodyY + 2, '#e879f9');
    }

    // Iron half-masked face with piercing glowing crimson eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#e2e8f0',
      skinShade: '#94a3b8',
      eyeColor: '#dc2626',
      eyeGlow: '#fda4af',
      blink,
      masked: true,
      maskColor: '#1f2937',
      maskTrim: '#64748b',
    });

    // Windswept silver-white anime hair spilling from dark hood
    p.rect(headX - 6 - wind, headY - 1, 7, 3, '#cbd5e1');
    p.rect(headX - 8 - wind, headY + 1, 5, 2, '#e2e8f0');
    p.rect(headX + 1, headY, 8, 2, '#f1f5f9');
    p.px(headX + 4, headY + 2, '#cbd5e1');
    // Shadowed gothic hood
    p.rect(headX - 2, headY - 3, 13, 3, '#18181b');
    p.rect(headX - 1, headY - 5, 10, 2, '#27272a');
    p.rect(headX + 9, headY, 2, 7, '#18181b');
  } else if (classId === 'pyromancer') {
    // --- ASHEN PYROMANCER: Charred obsidian & dried-blood burgundy robes, dark windswept hair, glowing molten-gold eyes, black-iron pyre trident ---
    p.rect(cx - 3, feetY - 5, 3, 5, '#18181b');
    p.rect(cx + 1, feetY - 5, 3, 5, '#18181b');

    // Tattered obsidian & blood-burgundy robes
    p.rect(cx - 6, bodyY, 12, 14, '#271419');
    p.rect(cx - 7, bodyY + 6, 3, 8, '#180c0f');
    p.rect(cx + 4, bodyY + 6, 3, 8, '#180c0f');
    p.rect(cx - 3, bodyY + 1, 6, 12, '#450a0a');
    p.rect(cx - 1, bodyY + 1, 2, 12, '#1c1917');
    // Iron filigree collar & pauldrons
    p.rect(cx - 6, bodyY - 2, 12, 2, '#52525b');
    p.rect(cx - 6, bodyY - 1, 12, 1, '#7f1d1d');
    p.rect(cx - 7, bodyY, 3, 4, '#3f3f46');
    p.rect(cx + 4, bodyY, 3, 4, '#52525b');

    // Black-iron Pyre Trident Staff
    const stX = isAtk ? cx + 9 : cx + 7;
    p.rect(stX, headY + 1, 2, 24, '#27272a');
    // Trident prongs wreathed in hellfire
    p.rect(stX - 2, headY - 4, 1, 5, '#52525b');
    p.rect(stX, headY - 5, 2, 6, '#71717a');
    p.rect(stX + 3, headY - 4, 1, 5, '#52525b');
    p.rect(stX - 2, headY, 6, 1, '#3f3f46');
    p.px(stX - 2, headY - 5, '#f97316');
    p.px(stX, headY - 6, '#fde047');
    p.px(stX + 3, headY - 5, '#ea580c');

    // Cursed ember swirl in charred gauntlet hand
    const fbX = isAtk ? cx + 14 : isVic ? cx - 9 : cx - 10;
    const fbY = isAtk ? bodyY + 1 : headY + 3 - bob;
    p.rect(fbX - 2, fbY - 2, 5, 5, '#b91c1c');
    p.rect(fbX - 1, fbY - 3, 3, 6, '#ea580c');
    p.rect(fbX - 1, fbY - 1, 3, 3, '#fbbf24');
    p.px(fbX, fbY, '#fef08a');

    // Intense face with blazing molten-orange anime eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#e7c4a8',
      skinShade: '#b48263',
      eyeColor: '#f97316',
      eyeGlow: '#fef08a',
      blink,
    });

    // Dark raven-black windswept anime hair
    p.rect(headX - 1, headY - 3, 12, 5, '#18181b');
    p.rect(headX, headY - 5, 10, 3, '#27272a');
    p.rect(headX - 4, headY - 2, 4, 3, '#09090b');
    p.rect(headX + 9, headY - 3, 4, 3, '#18181b');
    p.rect(headX + 2, headY - 3, 5, 1, '#52525b');
    p.rect(headX + 4, headY + 1, 2, 3, '#18181b');
  } else if (classId === 'megumin') {
    // --- DARK-FANTASY MEGUMIN (CRIMSON DEMON ARCH-WIZARD): Oversized shadow-crimson pointed hat, gold-embroidered scarlet mantle, glowing ruby eyes, charred explosion staff ---
    const hemWave = frame === 'id1' ? 1 : 0;
    // Tattered obsidian-scarlet cape
    p.rect(cx - 10, bodyY + 1, 7, 14 + hemWave, '#450a0a');
    p.rect(cx - 11, bodyY + 5, 3, 10, '#1c0606');
    // Dark boots
    p.rect(cx - 4, feetY - 5, 3, 5, '#18181b');
    p.rect(cx + 1, feetY - 5, 3, 5, '#27272a');
    // Deep crimson tunic with ornate gold filigree trim
    p.rect(cx - 5, bodyY, 10, 12, '#7f1d1d');
    p.rect(cx - 4, bodyY + 1, 8, 9, '#991b1b');
    p.rect(cx - 5, bodyY + 10, 10, 2, '#f59e0b');
    p.rect(cx - 4, bodyY + 6, 8, 2, '#450a0a');
    p.rect(cx - 5, bodyY - 1, 10, 2, '#18181b');
    p.px(cx, bodyY, '#fbbf24');

    // Tall Obsidian-Wood Staff topped with incandescent Crimson Explosion Sphere
    const stX = isAtk ? cx + 10 : cx + 8;
    p.rect(stX, headY, 2, 25, '#451a03');
    p.px(stX, headY + 5, '#f59e0b');
    p.rect(stX - 2, headY - 5, 6, 6, '#7f1d1d');
    p.rect(stX - 1, headY - 4, 4, 4, '#dc2626');
    p.rect(stX, headY - 3, 2, 2, '#fde047');
    p.px(stX, headY - 3, '#ffffff');

    // Hovering Chomusuke silhouette spark beside shoulder
    const catY = headY + 2 - bob;
    p.rect(cx - 12, catY, 4, 4, '#18181b');
    p.px(cx - 12, catY - 1, '#27272a');
    p.px(cx - 9, catY - 1, '#27272a');
    p.px(cx - 11, catY + 1, '#ef4444');
    p.px(cx - 10, catY + 1, '#ef4444');

    // Intense face with glowing crimson anime eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#e7c4a8',
      skinShade: '#b48263',
      eyeColor: '#ef4444',
      eyeGlow: '#fef08a',
      blink,
    });

    // Dark chestnut bob hair
    p.rect(headX - 1, headY, 2, 7, '#291005');
    p.rect(headX + 9, headY, 2, 7, '#291005');
    p.rect(headX + 1, headY, 8, 2, '#3b1708');

    // Oversized Dramatic Pointed Crimson-and-Gold Wizard Hat
    p.rect(headX - 6, headY - 2, 22, 3, '#450a0a');
    p.rect(headX - 5, headY - 3, 20, 2, '#7f1d1d');
    p.rect(headX - 4, headY - 1, 18, 1, '#f59e0b');
    p.rect(headX - 2, headY - 7, 14, 4, '#7f1d1d');
    p.rect(headX, headY - 10, 10, 3, '#991b1b');
    p.rect(headX - 3, headY - 12, 8, 3, '#450a0a');
    p.rect(headX - 1, headY - 4, 12, 1, '#fbbf24');
  } else if (classId === 'warden') {
    // --- HAUNTED-WOODS WARDEN: Raven-black & deep moss tattered cloak, bone-carved pauldron, dark hair, glowing emerald-gold eyes, blackened bow + spectral owl ---
    // Tattered dark hunter cloak & quiver
    p.rect(cx - 9, bodyY + 1, 6, 14, '#14291d');
    p.rect(cx - 10, bodyY + 5, 3, 10, '#09150f');
    p.px(cx - 7, bodyY - 2, '#94a3b8');
    p.px(cx - 5, bodyY - 3, '#64748b');

    // Mud-dark leather boots
    p.rect(cx - 4, feetY - 6, 3, 6, '#1c1917');
    p.rect(cx + 1, feetY - 6, 3, 6, '#292524');

    // Deep moss & battered leather cuirass + carved Bone Pauldron
    p.rect(cx - 4, bodyY, 8, 10, '#1e3a28');
    p.rect(cx - 3, bodyY + 1, 6, 8, '#3f2e21');
    p.rect(cx - 5, bodyY - 1, 10, 2, '#18181b'); // dark tattered cowl
    // Distinct bone-carved shoulder guard
    p.rect(cx + 3, bodyY - 1, 4, 5, '#d6d3d1');
    p.rect(cx + 4, bodyY, 2, 3, '#a8a29e');
    p.px(cx + 4, bodyY + 1, '#292524');

    // Blackened Yew Longbow + Ghostly Spectral Arrow
    const bowX = isAtk ? cx + 10 : cx + 8;
    p.line(bowX - 2, headY + 2, bowX + 2, bodyY + 1, '#334155');
    p.line(bowX + 2, bodyY + 1, bowX + 2, bodyY + 7, '#1e293b');
    p.line(bowX + 2, bodyY + 7, bowX - 2, feetY - 5, '#334155');
    p.line(bowX - 2, headY + 3, bowX - 2, feetY - 6, '#94a3b8');
    p.line(cx + 2, bodyY + 4, bowX + (isAtk ? 6 : 4), bodyY + 4, '#64748b');
    p.rect(bowX + (isAtk ? 5 : 3), bodyY + 3, 3, 3, '#67e8f9');
    p.px(bowX + (isAtk ? 6 : 4), bodyY + 4, '#ffffff');

    // Ghostly Spectral Owl hovering beside shoulder!
    const owlY = headY - 2 - bob;
    p.rect(cx - 12, owlY, 4, 5, '#67e8f9');
    p.rect(cx - 11, owlY + 1, 2, 3, '#cffafe');
    p.px(cx - 12, owlY - 1, '#a5f3fc'); // ear tufts
    p.px(cx - 9, owlY - 1, '#a5f3fc');
    p.px(cx - 11, owlY + 1, '#ffffff'); // glowing owl eyes
    p.px(cx - 10, owlY + 1, '#ffffff');

    // Grim face with glowing emerald-gold anime eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#e0b899',
      skinShade: '#a67b5b',
      eyeColor: '#84cc16',
      eyeGlow: '#fef08a',
      blink,
    });

    // Dark tousled raven-black anime hair
    p.rect(headX - 1, headY - 3, 12, 4, '#111827');
    p.rect(headX, headY - 5, 9, 2, '#1f2937');
    p.rect(headX - 3, headY - 1, 3, 3, '#09090b');
    p.rect(headX + 9, headY, 3, 3, '#111827');
    p.rect(headX + 3, headY + 1, 2, 2, '#111827');
  } else {
    // --- GOTHIC NECROMANCER SOVEREIGN: Pale visage, jagged bone crown, tattered deep-plum cloak, glowing amethyst eyes, spectral teal soul-flame scythe ---
    const hemWave = frame === 'id1' ? 1 : 0;
    // Tattered obsidian & deep-plum gothic robe
    p.rect(cx - 6, bodyY, 12, 15, '#18181b');
    p.rect(cx - 8, bodyY + 5, 4, 10 + hemWave, '#3b0726');
    p.rect(cx + 4, bodyY + 5, 4, 10 - hemWave, '#2a081d');
    p.rect(cx - 2, bodyY + 1, 4, 14, '#581c3e');
    // Pale teal runic trims & skull clasp
    p.px(cx - 2, bodyY + 3, '#5eead4');
    p.px(cx + 2, bodyY + 6, '#5eead4');
    p.px(cx - 2, bodyY + 9, '#2dd4bf');
    p.rect(cx - 1, bodyY + 1, 2, 2, '#d6d3d1');
    // Skull pauldrons
    p.rect(cx - 7, bodyY, 3, 4, '#52525b');
    p.px(cx - 6, bodyY + 1, '#d6d3d1');
    p.rect(cx + 4, bodyY, 3, 4, '#52525b');
    p.px(cx + 5, bodyY + 1, '#d6d3d1');

    // Towering Dark Iron Scythe wreathed in Pale Teal Soul Flames
    const scX = isAtk ? cx + 10 : cx + 8;
    p.line(cx + 4, feetY - 3, scX, headY - 3, '#27272a');
    p.line(cx + 5, feetY - 3, scX + 1, headY - 3, '#52525b');
    if (isAtk) {
      p.line(scX, headY - 3, scX + 8, headY + 2, '#94a3b8');
      p.line(scX + 1, headY - 2, scX + 9, headY + 4, '#2dd4bf');
      p.line(scX + 7, headY + 2, scX + 5, headY + 11, '#5eead4');
      p.line(scX + 8, headY + 3, scX + 6, headY + 11, '#ccfbf1');
    } else {
      p.line(scX, headY - 3, scX - 8, headY - 5, '#94a3b8');
      p.line(scX - 2, headY - 2, scX - 10, headY - 2, '#2dd4bf');
      p.line(scX - 8, headY - 4, scX - 11, headY + 2, '#5eead4');
      p.px(scX - 9, headY - 2, '#ffffff');
    }

    // Pale moonlit gothic face with glowing amethyst anime eyes
    drawAnimeFace(p, headX, headY, {
      skin: '#cbd5e1',
      skinShade: '#64748b',
      eyeColor: '#a855f7',
      eyeGlow: '#f5d0fe',
      blink,
    });

    // Long flowing silver-black hair
    p.rect(headX - 3, headY + 1, 3, 11, '#94a3b8');
    p.rect(headX + 9, headY + 1, 2, 10, '#cbd5e1');
    p.rect(headX, headY - 1, 10, 2, '#64748b');

    // Jagged Bone & Tarnished Iron Diadem Crown
    p.rect(headX, headY - 3, 10, 2, '#78716c');
    p.px(headX + 1, headY - 5, '#a8a29e');
    p.rect(headX + 4, headY - 6, 2, 3, '#d6d3d1');
    p.px(headX + 8, headY - 5, '#a8a29e');
  }

  const canvas = p.toCanvas('#050508');
  animeSpriteCache.set(key, canvas);
  return canvas;
}

export type PixelHeroSkinVariant =
  | 'bright'
  | 'dark_fantasy'
  | 'blood_moon'
  | 'celestial_gold'
  | 'frost_wraith';

/**
 * Palette-transformed & accented bespoke skins for Blood Moon Vampire, Celestial Seraph,
 * and Abyssal Frost (preserving full idle/blink/attack/victory silhouettes + adding unique
 * skin emblems: vampire bat wings, celestial golden halos/wings, and glacial frost crowns!).
 */
function buildThemedPixelHeroCanvas(
  classId: HeroClassId,
  frame: AnimeFrame,
  variant: 'blood_moon' | 'celestial_gold' | 'frost_wraith'
): HTMLCanvasElement {
  const key = `tpa_${variant}_${classId}_${frame}`;
  const cached = animeSpriteCache.get(key);
  if (cached) return cached;

  const baseCanvas =
    variant === 'celestial_gold'
      ? buildPixelAnimeHeroCanvas(classId, frame)
      : buildDarkFantasyPixelHeroCanvas(classId, frame);

  const canvas = document.createElement('canvas');
  canvas.width = BUF_W;
  canvas.height = BUF_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return baseCanvas;

  // Apply crisp pixel-level palette remapping onto the base sprite canvas
  ctx.imageSmoothingEnabled = false;
  if (variant === 'blood_moon') {
    ctx.filter = 'contrast(1.12) saturate(1.35)';
  } else if (variant === 'celestial_gold') {
    ctx.filter = 'sepia(0.55) saturate(1.9) hue-rotate(-10deg) brightness(1.16) contrast(1.06)';
  } else {
    ctx.filter = 'hue-rotate(174deg) saturate(1.55) brightness(1.08) contrast(1.12)';
  }
  ctx.drawImage(baseCanvas, 0, 0);
  ctx.filter = 'none';

  // Hand-painted pixel-art skin-exclusive accessories & aura motifs!
  const bob = frame === 'id1' ? 1 : 0;
  const isAtk = frame === 'atk';
  const cx = 18;
  const headX = cx - 5 + (isAtk ? 2 : 0);
  const headY = 12 + bob;

  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  if (variant === 'blood_moon') {
    // Gothic Vampire Crimson Wings / Floating Scarlet Bats + Glowing Ruby Eyes!
    const wingLift = frame === 'id1' ? -1 : 0;
    // Left crimson bat-wing silhouette
    px(cx - 14, headY + 4 + wingLift, 5, 2, '#991b1b');
    px(cx - 16, headY + 6 + wingLift, 6, 3, '#7f1d1d');
    px(cx - 15, headY + 9 + wingLift, 3, 2, '#450a0a');
    px(cx - 14, headY + 4 + wingLift, 4, 1, '#ef4444');
    // Right upper wing tip peeking behind shoulder
    px(cx + 9, headY + 3 + wingLift, 5, 2, '#991b1b');
    px(cx + 11, headY + 5 + wingLift, 4, 3, '#7f1d1d');
    px(cx + 10, headY + 3 + wingLift, 4, 1, '#ef4444');
    // Glowing scarlet blood-moon eyes
    if (frame !== 'blink') {
      px(headX + 2, headY + 4, 2, 1, '#ef4444');
      px(headX + 2, headY + 4, 1, 1, '#fecdd3');
      px(headX + 6, headY + 4, 2, 1, '#ef4444');
      px(headX + 6, headY + 4, 1, 1, '#fecdd3');
    }
    // Tiny floating scarlet vampire bat above shoulder
    const batY = headY - 5 - bob;
    px(cx - 12, batY, 1, 1, '#f43f5e');
    px(cx - 11, batY + 1, 2, 1, '#be123c');
    px(cx - 9, batY, 1, 1, '#f43f5e');
  } else if (variant === 'celestial_gold') {
    // Radiant Seraph Golden Halo + Luminous Ivory-Gold Angelic Wing Plumes!
    const wingFloat = frame === 'id1' ? -1 : 0;
    // Hovering golden halo above head
    px(headX + 1, headY - 7, 8, 1, '#fde047');
    px(headX + 2, headY - 8, 6, 1, '#fef9c3');
    px(headX + 2, headY - 6, 6, 1, '#f59e0b');
    // Angelic feathered golden-white wings behind shoulders
    px(cx - 14, headY + 5 + wingFloat, 6, 2, '#fef9c3');
    px(cx - 16, headY + 7 + wingFloat, 7, 3, '#fde047');
    px(cx - 14, headY + 10 + wingFloat, 5, 2, '#f59e0b');
    px(cx + 9, headY + 5 + wingFloat, 5, 2, '#fef9c3');
    px(cx + 10, headY + 7 + wingFloat, 5, 3, '#fde047');
    // Luminous sapphire-gold eyes
    if (frame !== 'blink') {
      px(headX + 2, headY + 4, 2, 1, '#fef08a');
      px(headX + 6, headY + 4, 2, 1, '#fef08a');
    }
  } else {
    // Abyssal Frost: Glacial Crystal Crown + Drifting Ice Shards + Spectral Cyan Eyes!
    const shardFloat = frame === 'id1' ? -1 : 0;
    // Jagged ice-crystal crown above brow
    px(headX + 1, headY - 5, 1, 3, '#67e8f9');
    px(headX + 4, headY - 7, 2, 4, '#cffafe');
    px(headX + 8, headY - 5, 1, 3, '#67e8f9');
    px(headX + 1, headY - 3, 8, 1, '#22d3ee');
    // Orbiting glacial ice crystals
    px(cx - 13, headY + 3 + shardFloat, 2, 4, '#67e8f9');
    px(cx - 13, headY + 4 + shardFloat, 1, 2, '#ffffff');
    px(cx + 11, headY + 6 - shardFloat, 2, 4, '#22d3ee');
    px(cx + 11, headY + 7 - shardFloat, 1, 2, '#cffafe');
    // Piercing ice-cyan spectral eyes
    if (frame !== 'blink') {
      px(headX + 2, headY + 4, 2, 1, '#22d3ee');
      px(headX + 2, headY + 4, 1, 1, '#ffffff');
      px(headX + 6, headY + 4, 2, 1, '#22d3ee');
      px(headX + 6, headY + 4, 1, 1, '#ffffff');
    }
  }

  animeSpriteCache.set(key, canvas);
  return canvas;
}

export function drawPixelAnimeHeroSprite(
  ctx: CanvasRenderingContext2D,
  classId: HeroClassId,
  opts: {
    timeSec: number;
    strikeWindow: boolean;
    victory: boolean;
    koProgress: number;
    variant?: PixelHeroSkinVariant;
  }
): void {
  const { timeSec, strikeWindow, victory, koProgress, variant = 'bright' } = opts;
  const blinkCycle = timeSec % 4.2;
  const isBlink = !strikeWindow && !victory && koProgress === 0 && blinkCycle > 4.02;
  const idleToggle = Math.floor(timeSec * 2.6) % 2 === 0;

  const frame: AnimeFrame = victory
    ? 'vic'
    : strikeWindow
      ? 'atk'
      : isBlink
        ? 'blink'
        : idleToggle
          ? 'id0'
          : 'id1';

  const spriteCanvas =
    variant === 'blood_moon' || variant === 'celestial_gold' || variant === 'frost_wraith'
      ? buildThemedPixelHeroCanvas(classId, frame, variant)
      : variant === 'dark_fantasy'
        ? buildDarkFantasyPixelHeroCanvas(classId, frame)
        : buildPixelAnimeHeroCanvas(classId, frame);
  const pixelSize = 2.65;
  const drawW = Math.round(spriteCanvas.width * pixelSize);
  const drawH = Math.round(spriteCanvas.height * pixelSize);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Anchor feet (y=40 in 44px buffer) right on ground y=0
  const feetRatio = 40.5 / BUF_H;
  ctx.drawImage(
    spriteCanvas,
    Math.round(-drawW * (18.5 / BUF_W)),
    Math.round(-drawH * feetRatio),
    drawW,
    drawH
  );
  ctx.restore();
}
