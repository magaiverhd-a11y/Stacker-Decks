import { HeroClassId } from '../shared/gameTypes';

export type MusicTrack = 'none' | 'prep' | 'battle';

const PREP_PLAYLIST = [
  { src: '/audio/prep_downfall.mp3', title: 'Downfall (vitalezzz)' },
  { src: '/audio/prep_fantasy_choir_1.mp3', title: 'Fantasy Choir 1 (cesisco)' },
] as const;

const BATTLE_TRACK = {
  src: '/audio/battle_determined_pursuit.mp3',
  title: 'Determined Pursuit (Emma_MA)',
} as const;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sfxGain: GainNode | null = null;

  public muted = false;
  public musicEnabled = true;

  // HTML5 Audio soundtrack state
  private desiredTrack: MusicTrack = 'none';
  private activeTrack: MusicTrack = 'none';
  private prepAudios: HTMLAudioElement[] = [];
  private battleAudio: HTMLAudioElement | null = null;
  private prepTrackIndex = 0;
  private fadeTimer: ReturnType<typeof setInterval> | null = null;
  private unlockInstalled = false;
  private hasUserGesture = false;

  private ensureContext(allowWhenSfxMuted = false): AudioContext | null {
    if ((!allowWhenSfxMuted && this.muted) || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.muted ? 0 : 1;
        this.sfxGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getSfxDest(ctx: AudioContext): AudioNode {
    return this.sfxGain ?? ctx.destination;
  }

  private ensureAudioElements(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    if (this.prepAudios.length === 0) {
      this.prepAudios = PREP_PLAYLIST.map((item, idx) => {
        const el = new Audio(item.src);
        el.preload = 'auto';
        el.loop = false;
        el.volume = 0;
        el.addEventListener('ended', () => {
          if (this.activeTrack === 'prep' && this.musicEnabled && !this.muted) {
            this.prepTrackIndex = (idx + 1) % PREP_PLAYLIST.length;
            const nextEl = this.prepAudios[this.prepTrackIndex];
            if (nextEl) {
              nextEl.currentTime = 0;
              this.crossfadeToActiveElement();
            }
          }
        });
        return el;
      });
    }
    if (!this.battleAudio) {
      const el = new Audio(BATTLE_TRACK.src);
      el.preload = 'auto';
      el.loop = true;
      el.volume = 0;
      this.battleAudio = el;
    }
  }

  private getAllMusicElements(): HTMLAudioElement[] {
    const list: HTMLAudioElement[] = [...this.prepAudios];
    if (this.battleAudio) list.push(this.battleAudio);
    return list;
  }

  private getActiveElement(): HTMLAudioElement | null {
    this.ensureAudioElements();
    if (this.activeTrack === 'battle') return this.battleAudio;
    if (this.activeTrack === 'prep') return this.prepAudios[this.prepTrackIndex] ?? null;
    return null;
  }

  public getCurrentTrackTitle(): string {
    if (this.desiredTrack === 'battle') return BATTLE_TRACK.title;
    if (this.desiredTrack === 'prep') {
      return PREP_PLAYLIST[this.prepTrackIndex]?.title ?? PREP_PLAYLIST[0].title;
    }
    return 'Music Off';
  }

  public installAutoUnlock(): void {
    if (this.unlockInstalled || typeof window === 'undefined') return;
    this.unlockInstalled = true;

    const unlock = () => {
      this.hasUserGesture = true;
      const ctx = this.ensureContext(true);
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (this.desiredTrack !== 'none' && this.musicEnabled && !this.muted) {
        this.activeTrack = this.desiredTrack;
        this.crossfadeToActiveElement();
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.04);
    }

    if (muted || !this.musicEnabled || this.desiredTrack === 'none') {
      this.fadeOutAllMusic();
    } else {
      this.activeTrack = this.desiredTrack;
      this.crossfadeToActiveElement();
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.hasUserGesture = true;
    this.ensureContext(true);

    if (!enabled || this.muted || this.desiredTrack === 'none') {
      this.fadeOutAllMusic();
    } else {
      this.activeTrack = this.desiredTrack;
      this.crossfadeToActiveElement();
    }
  }

  public setMusicTrack(track: MusicTrack, rotatePrepOnReturn = false): void {
    this.installAutoUnlock();
    const prevDesired = this.desiredTrack;
    this.desiredTrack = track;

    if (track === 'prep' && prevDesired === 'battle' && rotatePrepOnReturn) {
      this.prepTrackIndex = (this.prepTrackIndex + 1) % PREP_PLAYLIST.length;
      const nextEl = this.prepAudios[this.prepTrackIndex];
      if (nextEl) {
        nextEl.currentTime = 0;
      }
    }

    if (track === 'battle' && prevDesired !== 'battle' && this.battleAudio) {
      // Restart boss battle track cleanly on each new fight
      this.battleAudio.currentTime = 0;
    }

    if (track === 'none' || !this.musicEnabled || this.muted) {
      this.activeTrack = 'none';
      this.fadeOutAllMusic();
      return;
    }

    this.activeTrack = track;
    if (!this.hasUserGesture) {
      this.ensureAudioElements();
      return;
    }
    this.crossfadeToActiveElement();
  }

  private targetMusicVolume(track: MusicTrack): number {
    return track === 'battle' ? 0.44 : 0.36;
  }

  private crossfadeToActiveElement(): void {
    this.ensureAudioElements();
    const targetEl = this.getActiveElement();
    if (!targetEl || this.muted || !this.musicEnabled) {
      this.fadeOutAllMusic();
      return;
    }

    const targetVol = this.targetMusicVolume(this.activeTrack);
    if (targetEl.paused) {
      targetEl.play().catch(() => {});
    }

    if (this.fadeTimer !== null) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    const stepMs = 30;
    const delta = 0.035;
    this.fadeTimer = setInterval(() => {
      let settled = true;
      for (const el of this.getAllMusicElements()) {
        if (el === targetEl) {
          if (Math.abs(el.volume - targetVol) > 0.01) {
            settled = false;
            el.volume =
              el.volume < targetVol
                ? Math.min(targetVol, el.volume + delta)
                : Math.max(targetVol, el.volume - delta);
          } else {
            el.volume = targetVol;
          }
        } else if (!el.paused || el.volume > 0.005) {
          if (el.volume > delta) {
            settled = false;
            el.volume = Math.max(0, el.volume - delta * 1.4);
          } else {
            el.volume = 0;
            el.pause();
          }
        }
      }

      if (settled && this.fadeTimer !== null) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, stepMs);
  }

  private fadeOutAllMusic(): void {
    if (this.fadeTimer !== null) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    const elements = this.getAllMusicElements();
    if (elements.length === 0) return;

    const delta = 0.05;
    this.fadeTimer = setInterval(() => {
      let allSilent = true;
      for (const el of elements) {
        if (el.volume > delta) {
          allSilent = false;
          el.volume = Math.max(0, el.volume - delta);
        } else {
          el.volume = 0;
          if (!el.paused) el.pause();
        }
      }
      if (allSilent && this.fadeTimer !== null) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, 30);
  }

  // ==================== SFX ENGINE ====================

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume = 0.08,
    delay = 0,
    attack = 0.012
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (Math.abs(endFreq - freq) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(attack, duration * 0.45));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.getSfxDest(ctx));
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  private playBrass(
    freq: number,
    duration: number,
    volume = 0.06,
    delay = 0,
    brightness = 1800
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(320, freq * 1.4), now);
    filter.frequency.exponentialRampToValueAtTime(brightness, now + Math.min(0.14, duration * 0.35));
    filter.frequency.exponentialRampToValueAtTime(Math.max(380, brightness * 0.55), now + duration);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.035);
    gain.gain.setValueAtTime(volume * 0.88, now + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    filter.connect(gain);
    gain.connect(this.getSfxDest(ctx));

    for (const detune of [-5, 5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(detune, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    }
  }

  private playBell(freq: number, duration: number, volume = 0.055, delay = 0): void {
    this.playTone(freq, freq, duration, 'triangle', volume, delay, 0.006);
    this.playTone(freq * 2, freq * 2, duration * 0.75, 'sine', volume * 0.42, delay, 0.004);
    this.playTone(freq * 3.01, freq * 3.01, duration * 0.42, 'sine', volume * 0.16, delay, 0.003);
  }

  private playDrum(
    startFreq: number,
    endFreq: number,
    duration: number,
    volume = 0.12,
    delay = 0
  ): void {
    this.playTone(startFreq, endFreq, duration, 'sine', volume, delay, 0.006);
    this.playNoise(duration * 0.32, volume * 0.28, delay, 320, 'lowpass');
  }

  private playNoise(
    duration: number,
    volume = 0.05,
    delay = 0,
    cutoff = 2400,
    filterType: BiquadFilterType = 'bandpass'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(cutoff, now);
    filter.Q.value = filterType === 'bandpass' ? 1.2 : 0.7;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.getSfxDest(ctx));
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  /**
   * Distinct dark-fantasy class signature cue when picking a hero on the selection screen!
   */
  public heroSelect(classId: HeroClassId): void {
    switch (classId) {
      case 'vanguard':
        // Iron shield clang + warm horn salute
        this.playDrum(118, 48, 0.22, 0.12);
        this.playBell(587.33, 0.32, 0.06, 0.01);
        this.playBrass(293.66, 0.35, 0.055, 0.03, 1800);
        break;
      case 'shadowblade':
        // Razor steel unsheathe swoosh + twin blade chime
        this.playNoise(0.14, 0.075, 0, 4200, 'highpass');
        this.playTone(920, 420, 0.12, 'sawtooth', 0.05);
        this.playBell(1318.51, 0.24, 0.045, 0.04);
        break;
      case 'pyromancer':
        // Ember whoosh + rising fire chord
        this.playNoise(0.26, 0.075, 0, 1200, 'bandpass');
        this.playTone(220, 440, 0.22, 'sawtooth', 0.048);
        this.playBell(659.25, 0.32, 0.05, 0.06);
        break;
      case 'warden':
        // Crisp bowstring twang + emerald forest chime
        this.playTone(260, 130, 0.14, 'triangle', 0.08);
        this.playBell(659.25, 0.28, 0.05, 0.02);
        this.playBell(987.77, 0.34, 0.045, 0.09);
        break;
      case 'necromancer':
        // Deep occult bell toll + void shimmer
        this.playDrum(96, 38, 0.3, 0.12);
        this.playTone(311.13, 293.66, 0.38, 'sawtooth', 0.042);
        this.playBell(466.16, 0.42, 0.05, 0.03);
        break;
      case 'megumin':
        // Dramatic chanting bell + thunderous crimson explosion boom
        this.playBell(587.33, 0.22, 0.05, 0);
        this.playBell(880.0, 0.28, 0.055, 0.055);
        this.playDrum(150, 34, 0.42, 0.17, 0.1);
        this.playNoise(0.32, 0.095, 0.1, 1400, 'bandpass');
        this.playBrass(220, 0.38, 0.058, 0.11, 2200);
        break;
    }
  }

  public hit(): void {
    this.playTone(175, 58, 0.11, 'triangle', 0.095);
    this.playNoise(0.075, 0.045, 0, 1400, 'bandpass');
  }

  public crit(): void {
    this.playDrum(150, 48, 0.16, 0.11);
    this.playTone(580, 220, 0.16, 'sawtooth', 0.075);
    this.playBell(987.77, 0.24, 0.055, 0.02);
    this.playNoise(0.11, 0.06, 0, 2600, 'bandpass');
  }

  public ultimate(): void {
    this.playDrum(130, 42, 0.28, 0.13);
    this.playBrass(220, 0.42, 0.06, 0.02, 2200);
    this.playBrass(329.63, 0.42, 0.055, 0.04, 2400);
    this.playBell(659.25, 0.36, 0.05, 0.08);
    this.playNoise(0.24, 0.05, 0.02, 3200, 'highpass');
  }

  public passive(): void {
    this.playTone(330, 660, 0.22, 'sine', 0.075);
    this.playBell(587.33, 0.28, 0.045, 0.04);
    this.playBell(880, 0.32, 0.04, 0.09);
  }

  public forge(): void {
    this.playNoise(0.06, 0.055, 0, 4200, 'highpass');
    this.playBell(1046.5, 0.32, 0.065, 0);
    this.playBell(1567.98, 0.28, 0.045, 0.045);
  }

  public loot(): void {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, idx) => {
      this.playBell(n, 0.28, 0.055, idx * 0.075);
    });
    this.playNoise(0.25, 0.028, 0.14, 5200, 'highpass');
  }

  public levelUp(): void {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    this.playBrass(220, 0.55, 0.045, 0, 1600);
    notes.forEach((n, idx) => {
      this.playBell(n, 0.35, 0.055, idx * 0.068);
    });
  }

  public koImpact(): void {
    this.playDrum(140, 34, 0.42, 0.18);
    this.playNoise(0.22, 0.095, 0, 1800, 'bandpass');
    this.playTone(320, 72, 0.28, 'sawtooth', 0.07);
  }

  public victory(): void {
    this.playDrum(110, 55, 0.28, 0.11, 0);
    this.playBrass(293.66, 0.28, 0.05, 0.02, 1600);
    this.playBrass(369.99, 0.28, 0.05, 0.14, 1800);
    this.playBrass(440.0, 0.34, 0.055, 0.26, 2000);
    this.playBrass(293.66, 0.85, 0.045, 0.4, 2200);
    this.playBrass(440.0, 0.85, 0.042, 0.4, 2200);
    this.playBrass(587.33, 0.9, 0.05, 0.4, 2500);

    this.playBell(587.33, 0.45, 0.05, 0.4);
    this.playBell(739.99, 0.55, 0.048, 0.5);
    this.playBell(880.0, 0.65, 0.05, 0.6);
    this.playBell(1174.66, 0.85, 0.055, 0.7);
    this.playNoise(0.45, 0.03, 0.4, 5800, 'highpass');
  }

  public pvpVictory(): void {
    this.playDrum(118, 52, 0.28, 0.15, 0.0);
    this.playDrum(118, 52, 0.24, 0.13, 0.16);
    this.playDrum(146.83, 62, 0.52, 0.18, 0.32);

    this.playBrass(293.66, 0.24, 0.062, 0.04, 1800);
    this.playBrass(440.0, 0.22, 0.062, 0.2, 2000);
    this.playBrass(493.88, 0.24, 0.062, 0.34, 2100);
    this.playBrass(554.37, 0.24, 0.065, 0.5, 2300);

    this.playDrum(146.83, 55, 0.65, 0.17, 0.68);
    this.playBrass(146.83, 1.45, 0.058, 0.68, 1200);
    this.playBrass(293.66, 1.45, 0.052, 0.68, 2200);
    this.playBrass(369.99, 1.45, 0.048, 0.68, 2400);
    this.playBrass(440.0, 1.45, 0.05, 0.68, 2500);
    this.playBrass(587.33, 1.5, 0.058, 0.68, 2900);

    const sparkle = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    sparkle.forEach((freq, idx) => {
      this.playBell(freq, 0.85, 0.052, 0.72 + idx * 0.11);
    });
    this.playNoise(0.9, 0.036, 0.68, 5400, 'highpass');
  }

  public championVictory(): void {
    this.playDrum(110, 48, 0.24, 0.14, 0.0);
    this.playDrum(110, 48, 0.22, 0.14, 0.14);
    this.playDrum(110, 48, 0.22, 0.15, 0.28);
    this.playDrum(146.83, 52, 0.6, 0.19, 0.44);

    this.playBrass(293.66, 0.18, 0.06, 0.05, 1800);
    this.playBrass(293.66, 0.18, 0.06, 0.22, 1900);
    this.playBrass(440.0, 0.36, 0.065, 0.42, 2300);
    this.playBrass(369.99, 0.26, 0.06, 0.76, 2200);
    this.playBrass(440.0, 0.28, 0.065, 1.0, 2400);

    this.playDrum(146.83, 46, 0.9, 0.2, 1.26);
    this.playBrass(146.83, 1.95, 0.065, 1.26, 1300);
    this.playBrass(293.66, 1.95, 0.055, 1.26, 2200);
    this.playBrass(369.99, 1.95, 0.052, 1.26, 2500);
    this.playBrass(440.0, 1.95, 0.055, 1.26, 2700);
    this.playBrass(587.33, 2.0, 0.065, 1.26, 3200);

    const bells = [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0];
    bells.forEach((freq, idx) => {
      this.playBell(freq, 1.1, 0.055, 1.28 + idx * 0.12);
    });
    this.playNoise(1.2, 0.042, 1.26, 5200, 'highpass');
  }

  public defeat(): void {
    this.playDrum(92, 38, 0.45, 0.13, 0);
    this.playBrass(261.63, 0.36, 0.05, 0.04, 900);
    this.playBrass(233.08, 0.4, 0.05, 0.32, 820);
    this.playBrass(196.0, 0.72, 0.055, 0.62, 700);
    this.playBell(146.83, 0.9, 0.045, 0.62);
  }

  /** Crisp 3-card staggered paper flip & arcane shimmer when a new hand deals in */
  public cardDeal(): void {
    [0, 0.085, 0.17].forEach((offset, idx) => {
      // Soft parchment swoosh
      this.playNoise(0.09, 0.036, offset, 2600 + idx * 450, 'bandpass');
      // Subtle crisp snap tick
      this.playDrum(240 + idx * 35, 110, 0.055, 0.045, offset + 0.02);
      // Warm ascending bell overtone
      this.playBell(523.25 * (1 + idx * 0.125), 0.22, 0.022, offset + 0.035);
    });
  }

  /** Subtle tactile card edge tick on hover */
  public cardHover(): void {
    this.playNoise(0.035, 0.015, 0, 3400, 'highpass');
    this.playBell(880, 0.08, 0.012, 0);
  }

  /** Crisp paper lift + subtle stacked-card riffle when picking up a card */
  public cardPickup(stackCount = 1): void {
    const layers = Math.max(1, Math.min(4, stackCount));
    this.playNoise(0.055, 0.028, 0, 2900, 'bandpass');
    this.playTone(320, 480, 0.065, 'triangle', 0.032, 0, 0.005);
    for (let i = 1; i < layers; i++) {
      this.playNoise(0.03, 0.018, i * 0.026, 3300 + i * 350, 'highpass');
      this.playBell(660 + i * 110, 0.08, 0.014, i * 0.026);
    }
  }

  /** Weighty tabletop card slap + cascading stacked-card riffle on placement or swap */
  public cardPlace(stackCount = 1): void {
    const layers = Math.max(1, Math.min(4, stackCount));
    // Tactile card-on-mat thump
    this.playDrum(195, 68, 0.11, 0.095, 0);
    this.playNoise(0.065, 0.048, 0, 1900, 'bandpass');
    if (layers === 1) {
      this.playBell(587.33, 0.2, 0.032, 0.018);
      return;
    }
    // Satisfying multi-card stack riffle collapse!
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < layers; i++) {
      const t = i * 0.032;
      this.playNoise(0.04, 0.03, t, 2500 + i * 480, 'bandpass');
      this.playDrum(230 + i * 28, 95, 0.055, 0.05, t + 0.008);
      this.playBell(notes[i] ?? 1046.5, 0.24, 0.036, t + 0.015);
    }
  }

  /** Rich golden stack-up chime + layered card slap when a stack upgrades (x2, x3, x4 / R2, R3) */
  public cardStackUpgrade(newStack = 2): void {
    const layers = Math.max(2, Math.min(4, newStack));
    this.playDrum(165, 56, 0.16, 0.12, 0);
    const chord = [587.33, 739.99, 880.0, 1174.66];
    for (let i = 0; i < layers; i++) {
      const t = i * 0.045;
      this.playNoise(0.055, 0.038, t, 2800 + i * 500, 'bandpass');
      this.playBell(chord[i] ?? 1174.66, 0.38, 0.048, t + 0.01);
    }
    this.playNoise(0.22, 0.025, 0.1, 5200, 'highpass');
  }

  /** Rich dark-fantasy card lock-in snap + shimmering chord on pick */
  public cardSelect(isHighlight = false): void {
    // Crisp card slap / snap
    this.playNoise(0.08, 0.05, 0, 2100, 'bandpass');
    this.playDrum(210, 72, 0.12, 0.09, 0);
    // Satisfying arcane lock chime
    this.playBell(587.33, 0.34, 0.048, 0.03);
    this.playBell(880.0, 0.42, 0.042, 0.08);
    if (isHighlight) {
      this.playBell(1174.66, 0.55, 0.045, 0.14);
      this.playNoise(0.24, 0.025, 0.08, 5200, 'highpass');
    }
  }

  /** Crisp tabletop ivory dice rattle & settle clacks */
  public diceRoll(): void {
    const clacks = [0, 0.07, 0.15, 0.24, 0.36, 0.5];
    clacks.forEach((delay, idx) => {
      const freq = 1350 + (idx % 3) * 320 + idx * 55;
      this.playNoise(0.032, 0.038 - idx * 0.003, delay, freq, 'bandpass');
      this.playTone(420 + idx * 45, 220, 0.04, 'triangle', 0.028, delay, 0.003);
    });
  }

  /** Sharp brass/bell glint when Initiative First Strike is awarded */
  public initiativeWin(): void {
    this.playDrum(180, 74, 0.14, 0.085, 0);
    this.playBell(659.25, 0.28, 0.045, 0.02);
    this.playBell(987.77, 0.42, 0.052, 0.09);
  }

  /** Cinematic war-horn & golden crest chime when entering a new round */
  public roundTransition(): void {
    this.playDrum(128, 46, 0.34, 0.12, 0);
    this.playNoise(0.22, 0.035, 0.05, 1600, 'bandpass');
    this.playBell(440.0, 0.52, 0.04, 0.08);
    this.playBell(554.37, 0.56, 0.04, 0.16);
    this.playBell(659.25, 0.72, 0.048, 0.24);
  }

  /** Crisp tailored gate-wipe audio cues for Prep, Fight, 1v1 Duel, Spoils, and Stations */
  public screenTransition(kind: 'round' | 'duel' | 'prep' | 'fight' | 'spoils' | 'station'): void {
    if (kind === 'round') {
      this.roundTransition();
      return;
    }
    if (kind === 'duel') {
      // Heavy arena drums + steel clash + brass fanfare
      this.playDrum(118, 42, 0.36, 0.15, 0);
      this.playNoise(0.18, 0.06, 0.04, 3400, 'highpass');
      this.playBrass(293.66, 0.42, 0.055, 0.06, 2100);
      this.playBrass(440.0, 0.52, 0.06, 0.14, 2400);
      this.playBell(880.0, 0.55, 0.045, 0.18);
      return;
    }
    if (kind === 'fight') {
      // Sharp blade unsheathe + war drum hit
      this.playDrum(140, 52, 0.24, 0.12, 0);
      this.playNoise(0.16, 0.055, 0.02, 3200, 'bandpass');
      this.playBrass(261.63, 0.28, 0.045, 0.05, 1900);
      return;
    }
    if (kind === 'prep') {
      // Crisp war-table scroll snap + tactical chime
      this.playNoise(0.12, 0.04, 0, 2200, 'bandpass');
      this.playDrum(185, 76, 0.12, 0.07, 0.02);
      this.playBell(523.25, 0.28, 0.036, 0.05);
      this.playBell(659.25, 0.32, 0.036, 0.11);
      return;
    }
    if (kind === 'spoils') {
      // Vault chest unlatch + golden shimmer
      this.playDrum(160, 68, 0.14, 0.08, 0);
      this.playBell(587.33, 0.3, 0.042, 0.04);
      this.playBell(880.0, 0.38, 0.045, 0.1);
      this.playNoise(0.2, 0.025, 0.08, 5200, 'highpass');
      return;
    }
    // station (shop / forge / scrap / gamble)
    this.playNoise(0.1, 0.032, 0, 2600, 'bandpass');
    this.playBell(587.33, 0.26, 0.038, 0.03);
    this.playBell(783.99, 0.3, 0.036, 0.09);
  }

  /** Crystalline vault-claim chord scaled by relic rarity (common → legendary) */
  public relicClaim(rarity: string = 'rare'): void {
    this.playDrum(170, 62, 0.15, 0.095, 0);
    const r = rarity.toLowerCase();
    const notes =
      r === 'legendary'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : r === 'epic'
          ? [523.25, 659.25, 880.0, 1174.66]
          : r === 'rare'
            ? [523.25, 659.25, 783.99]
            : [440.0, 587.33];
    notes.forEach((freq, idx) => {
      this.playBell(freq, 0.36 + idx * 0.06, 0.048, 0.02 + idx * 0.055);
    });
    if (r === 'legendary' || r === 'epic') {
      this.playBrass(261.63, 0.45, 0.042, 0.04, 2200);
      this.playNoise(0.32, 0.032, 0.1, 5600, 'highpass');
    }
  }
}

export const soundFx = new SoundEngine();
