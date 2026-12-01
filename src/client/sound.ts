import { HeroClassId } from '../shared/gameTypes';

export type MusicTrack = 'none' | 'prep' | 'battle';

// MIDI note number to Hz helper
function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * 8-bar Preparation Theme ("Lanterns of Crownfall") — D Dorian, 92 BPM (64 eighth-note steps)
 */
const PREP_BAR_CHORDS = [
  // Bars 1-2: Dm9
  { bass: 38, pad: [50, 53, 57, 64], arp: [50, 57, 62, 65, 64, 62, 57, 53] },
  { bass: 38, pad: [50, 53, 57, 64], arp: [50, 57, 62, 65, 69, 65, 62, 57] },
  // Bars 3-4: Cmaj7
  { bass: 36, pad: [48, 52, 55, 59], arp: [48, 55, 60, 64, 62, 60, 55, 52] },
  { bass: 36, pad: [48, 52, 55, 59], arp: [48, 55, 60, 64, 67, 64, 60, 55] },
  // Bars 5-6: Bbmaj7
  { bass: 34, pad: [46, 50, 53, 57], arp: [46, 53, 58, 62, 65, 62, 58, 53] },
  { bass: 34, pad: [46, 50, 53, 57], arp: [46, 53, 58, 62, 69, 65, 62, 58] },
  // Bars 7-8: Asus4 -> A7 (leading warmly back to Dm)
  { bass: 33, pad: [45, 50, 52, 57], arp: [45, 52, 57, 62, 64, 62, 57, 52] },
  { bass: 33, pad: [45, 49, 52, 55], arp: [45, 52, 57, 61, 64, 61, 57, 52] },
];

// Gentle medieval flute/bell melody over the 64 eighth-note steps (null = rest)
const PREP_MELODY: Array<{ note: number; len: number } | null> = [
  // Bar 1 (Dm9)
  { note: 69, len: 3 }, null, null, { note: 72, len: 2 }, null, { note: 74, len: 3 }, null, null,
  // Bar 2 (Dm9)
  { note: 72, len: 2 }, null, { note: 69, len: 2 }, null, { note: 65, len: 4 }, null, null, null,
  // Bar 3 (Cmaj7)
  { note: 67, len: 3 }, null, null, { note: 69, len: 2 }, null, { note: 72, len: 3 }, null, null,
  // Bar 4 (Cmaj7)
  { note: 71, len: 3 }, null, null, { note: 67, len: 2 }, null, { note: 64, len: 3 }, null, null,
  // Bar 5 (Bbmaj7)
  { note: 65, len: 3 }, null, null, { note: 69, len: 2 }, null, { note: 74, len: 3 }, null, null,
  // Bar 6 (Bbmaj7)
  { note: 77, len: 3 }, null, null, { note: 76, len: 2 }, null, { note: 74, len: 3 }, null, null,
  // Bar 7 (Asus4)
  { note: 74, len: 2 }, null, { note: 72, len: 2 }, null, { note: 69, len: 4 }, null, null, null,
  // Bar 8 (A7)
  { note: 69, len: 2 }, null, { note: 67, len: 2 }, null, { note: 64, len: 2 }, null, { note: 67, len: 2 }, null,
];

/**
 * 8-bar 1v1 Arena Battle Theme ("Clash of Crowns") — D Minor, 134 BPM (64 eighth-note steps)
 */
const BATTLE_BAR_CHORDS = [
  // Bars 1-2: Dm
  { bass: 38, pad: [50, 57, 62], ostinato: [50, 50, 57, 50, 53, 50, 55, 50] },
  { bass: 38, pad: [50, 57, 62], ostinato: [50, 50, 57, 50, 58, 57, 55, 53] },
  // Bars 3-4: Bb
  { bass: 34, pad: [46, 53, 58], ostinato: [46, 46, 53, 46, 50, 46, 53, 50] },
  { bass: 34, pad: [46, 53, 58], ostinato: [46, 46, 53, 50, 58, 57, 55, 53] },
  // Bar 5: Gm
  { bass: 43, pad: [55, 58, 62], ostinato: [43, 43, 50, 43, 46, 43, 50, 46] },
  // Bar 6: C
  { bass: 36, pad: [48, 55, 60], ostinato: [48, 48, 55, 48, 52, 48, 55, 52] },
  // Bar 7: Bb -> A7 tension
  { bass: 34, pad: [46, 53, 58], ostinato: [46, 46, 53, 46, 58, 53, 50, 46] },
  // Bar 8: A7 heroic turnaround
  { bass: 33, pad: [45, 52, 55, 61], ostinato: [45, 45, 52, 45, 55, 52, 57, 61] },
];

// Bold dark-fantasy brass anthem over the 64 eighth-note steps
const BATTLE_MELODY: Array<{ note: number; len: number; accent?: boolean } | null> = [
  // Bar 1 (Dm)
  { note: 62, len: 2, accent: true }, null, { note: 62, len: 1 }, { note: 65, len: 1 }, { note: 69, len: 3, accent: true }, null, null, { note: 67, len: 1 },
  // Bar 2 (Dm)
  { note: 65, len: 2 }, null, { note: 64, len: 2 }, null, { note: 62, len: 3, accent: true }, null, null, null,
  // Bar 3 (Bb)
  { note: 70, len: 2, accent: true }, null, { note: 70, len: 1 }, { note: 69, len: 1 }, { note: 65, len: 3, accent: true }, null, null, { note: 67, len: 1 },
  // Bar 4 (Bb)
  { note: 69, len: 2 }, null, { note: 67, len: 2 }, null, { note: 65, len: 2 }, null, { note: 69, len: 2, accent: true }, null,
  // Bar 5 (Gm) — Soaring climax!
  { note: 74, len: 3, accent: true }, null, null, { note: 72, len: 1 }, { note: 70, len: 2 }, null, { note: 69, len: 2 }, null,
  // Bar 6 (C)
  { note: 72, len: 3, accent: true }, null, null, { note: 70, len: 1 }, { note: 69, len: 2 }, null, { note: 67, len: 2 }, null,
  // Bar 7 (Bb)
  { note: 70, len: 2, accent: true }, null, { note: 69, len: 2 }, null, { note: 67, len: 2 }, null, { note: 65, len: 2 }, null,
  // Bar 8 (A7) — Driving brass build into bar 1
  { note: 69, len: 2, accent: true }, null, { note: 67, len: 1 }, { note: 69, len: 1 }, { note: 73, len: 3, accent: true }, null, null, { note: 76, len: 1 },
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  public muted = false;
  public musicEnabled = true;

  // Music sequencer state
  private desiredTrack: MusicTrack = 'none';
  private activeTrack: MusicTrack = 'none';
  private seqTimer: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private unlockInstalled = false;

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

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.0001;
        this.musicGain.connect(this.ctx.destination);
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

  private getMusicDest(ctx: AudioContext): AudioNode {
    return this.musicGain ?? ctx.destination;
  }

  public installAutoUnlock(): void {
    if (this.unlockInstalled || typeof window === 'undefined') return;
    this.unlockInstalled = true;

    const unlock = () => {
      const ctx = this.ensureContext(true);
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (this.desiredTrack !== 'none' && this.musicEnabled && !this.muted) {
        this.startOrCrossfadeMusic(this.desiredTrack);
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.sfxGain && this.musicGain) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.04);

      this.musicGain.gain.cancelScheduledValues(now);
      if (muted || !this.musicEnabled || this.desiredTrack === 'none') {
        this.musicGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } else {
        this.musicGain.gain.setTargetAtTime(this.targetMusicVolume(this.desiredTrack), now, 0.14);
        if (this.activeTrack !== this.desiredTrack) {
          this.startOrCrossfadeMusic(this.desiredTrack);
        }
      }
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.musicGain) return;
    const now = ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);

    if (!enabled || this.muted || this.desiredTrack === 'none') {
      this.musicGain.gain.setTargetAtTime(0.0001, now, 0.1);
      this.stopSequencer();
    } else {
      this.startOrCrossfadeMusic(this.desiredTrack);
    }
  }

  public setMusicTrack(track: MusicTrack): void {
    this.installAutoUnlock();
    this.desiredTrack = track;

    if (track === 'none' || !this.musicEnabled || this.muted) {
      if (this.ctx && this.musicGain) {
        const now = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(0.0001, now, 0.12);
      }
      this.stopSequencer();
      return;
    }

    // Only start immediately if AudioContext is already created & running; otherwise auto-unlock will kick it in on first gesture
    if (!this.ctx) {
      return;
    }
    this.startOrCrossfadeMusic(track);
  }

  private targetMusicVolume(track: MusicTrack): number {
    return track === 'battle' ? 0.42 : 0.36;
  }

  private startOrCrossfadeMusic(track: MusicTrack): void {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.musicGain) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    if (this.activeTrack === track && this.seqTimer !== null) {
      // Just ensure volume is raised smoothly
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this.targetMusicVolume(track), now, 0.18);
      return;
    }

    // Crossfade transition into the new track
    this.stopSequencer();
    this.activeTrack = track;
    this.currentStep = 0;
    this.nextNoteTime = now + 0.08;

    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(Math.max(0.0001, this.musicGain.gain.value), now);
    this.musicGain.gain.linearRampToValueAtTime(0.0001, now + 0.12);
    this.musicGain.gain.linearRampToValueAtTime(this.targetMusicVolume(track), now + 0.55);

    this.seqTimer = setInterval(() => this.schedulerTick(), 45);
  }

  private stopSequencer(): void {
    if (this.seqTimer !== null) {
      clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
    this.activeTrack = 'none';
  }

  private schedulerTick(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.muted || !this.musicEnabled || this.activeTrack === 'none') return;

    const bpm = this.activeTrack === 'battle' ? 134 : 92;
    const eighthSec = 60 / bpm / 2;
    const lookaheadSec = 0.16;

    // Catch up cleanly if the browser tab was backgrounded
    if (this.nextNoteTime < this.ctx.currentTime - 0.5) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }

    while (this.nextNoteTime < this.ctx.currentTime + lookaheadSec) {
      if (this.activeTrack === 'prep') {
        this.schedulePrepStep(this.ctx, this.currentStep, this.nextNoteTime, eighthSec);
      } else if (this.activeTrack === 'battle') {
        this.scheduleBattleStep(this.ctx, this.currentStep, this.nextNoteTime, eighthSec);
      }
      this.nextNoteTime += eighthSec;
      this.currentStep = (this.currentStep + 1) % 64;
    }
  }

  // ==================== MUSIC SYNTHESIS VOICES ====================

  private playMusicPad(
    ctx: AudioContext,
    midiNotes: number[],
    time: number,
    duration: number,
    volume: number,
    cutoff = 850
  ): void {
    const dest = this.getMusicDest(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + Math.min(0.45, duration * 0.28));
    gain.gain.setValueAtTime(volume * 0.9, time + duration * 0.74);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.12);

    filter.connect(gain);
    gain.connect(dest);

    for (const m of midiNotes) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToHz(m), time);
      osc.detune.setValueAtTime((m % 2 === 0 ? -4 : 4), time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.16);
    }
  }

  private playMusicHarp(
    ctx: AudioContext,
    midi: number,
    time: number,
    duration: number,
    volume: number
  ): void {
    const dest = this.getMusicDest(ctx);
    const freq = midiToHz(midi);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3200, freq * 5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), time + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const shimmer = ctx.createOscillator();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(freq * 2, time);
    const shGain = ctx.createGain();
    shGain.gain.value = 0.22;

    osc.connect(filter);
    shimmer.connect(shGain);
    shGain.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(time);
    shimmer.start(time);
    osc.stop(time + duration + 0.04);
    shimmer.stop(time + duration + 0.04);
  }

  private playMusicFlute(
    ctx: AudioContext,
    midi: number,
    time: number,
    duration: number,
    volume: number
  ): void {
    const dest = this.getMusicDest(ctx);
    const freq = midiToHz(midi);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    // Subtle medieval vibrato
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 5.2;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = freq * 0.006;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const harmonic = ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq, time);
    const hGain = ctx.createGain();
    hGain.gain.value = 0.25;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + Math.min(0.075, duration * 0.25));
    gain.gain.setValueAtTime(volume * 0.85, time + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.05);

    osc.connect(gain);
    harmonic.connect(hGain);
    hGain.connect(gain);
    gain.connect(dest);

    osc.start(time);
    harmonic.start(time);
    lfo.start(time);
    osc.stop(time + duration + 0.08);
    harmonic.stop(time + duration + 0.08);
    lfo.stop(time + duration + 0.08);
  }

  private playMusicBass(
    ctx: AudioContext,
    midi: number,
    time: number,
    duration: number,
    volume: number,
    punchy = false
  ): void {
    const dest = this.getMusicDest(ctx);
    const freq = midiToHz(midi);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(punchy ? 520 : 280, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + duration);

    const osc = ctx.createOscillator();
    osc.type = punchy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private playMusicBrassLead(
    ctx: AudioContext,
    midi: number,
    time: number,
    duration: number,
    volume: number
  ): void {
    const dest = this.getMusicDest(ctx);
    const freq = midiToHz(midi);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(420, freq * 1.5), time);
    filter.frequency.exponentialRampToValueAtTime(2100, time + Math.min(0.09, duration * 0.3));
    filter.frequency.exponentialRampToValueAtTime(980, time + duration);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.024);
    gain.gain.setValueAtTime(volume * 0.85, time + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.03);

    filter.connect(gain);
    gain.connect(dest);

    for (const detune of [-5, 5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(detune, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.05);
    }
  }

  private playMusicDrum(
    ctx: AudioContext,
    kind: 'kick' | 'snare' | 'hat' | 'tom' | 'bodhran',
    time: number,
    volume: number
  ): void {
    const dest = this.getMusicDest(ctx);

    if (kind === 'kick' || kind === 'tom' || kind === 'bodhran') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const startF = kind === 'kick' ? 128 : kind === 'tom' ? 165 : 108;
      const endF = kind === 'kick' ? 42 : kind === 'tom' ? 76 : 58;
      const dur = kind === 'bodhran' ? 0.22 : 0.19;
      osc.frequency.setValueAtTime(startF, time);
      osc.frequency.exponentialRampToValueAtTime(endF, time + dur);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(volume, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + dur + 0.03);
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = kind === 'hat' ? 'highpass' : 'bandpass';
    filter.frequency.setValueAtTime(kind === 'hat' ? 6200 : 1850, time);
    filter.Q.value = kind === 'hat' ? 0.8 : 1.1;

    const dur = kind === 'hat' ? 0.055 : 0.14;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  private schedulePrepStep(
    ctx: AudioContext,
    step: number,
    time: number,
    eighthSec: number
  ): void {
    const bar = Math.floor(step / 8);
    const beatInBar = step % 8;
    const chord = PREP_BAR_CHORDS[bar];

    // Lush strings pad swell on every bar downbeat
    if (beatInBar === 0) {
      this.playMusicPad(ctx, chord.pad, time, eighthSec * 8.1, 0.032, 760);
    }

    // Warm cello / bass pulse on beat 1 and beat 3
    if (beatInBar === 0 || beatInBar === 4) {
      this.playMusicBass(ctx, chord.bass, time, eighthSec * 3.7, beatInBar === 0 ? 0.11 : 0.075, false);
    }

    // Plucked medieval harp arpeggio
    const arpNote = chord.arp[beatInBar];
    const arpVol = beatInBar === 0 ? 0.075 : beatInBar % 2 === 0 ? 0.058 : 0.042;
    this.playMusicHarp(ctx, arpNote, time, eighthSec * 2.4, arpVol);

    // Haunting Celtic flute melody
    const mel = PREP_MELODY[step];
    if (mel) {
      this.playMusicFlute(ctx, mel.note, time, eighthSec * mel.len * 0.94, 0.068);
    }

    // Gentle tavern frame-drum pulse in the second half (bars 5-8)
    if (bar >= 4) {
      if (beatInBar === 0 || beatInBar === 5) {
        this.playMusicDrum(ctx, 'bodhran', time, beatInBar === 0 ? 0.08 : 0.05);
      }
      if (beatInBar === 2 || beatInBar === 6) {
        this.playMusicDrum(ctx, 'hat', time, 0.015);
      }
    }
  }

  private scheduleBattleStep(
    ctx: AudioContext,
    step: number,
    time: number,
    eighthSec: number
  ): void {
    const bar = Math.floor(step / 8);
    const beatInBar = step % 8;
    const chord = BATTLE_BAR_CHORDS[bar];

    // Dark choir / power chord foundation every bar
    if (beatInBar === 0) {
      this.playMusicPad(ctx, chord.pad, time, eighthSec * 8.0, 0.036, 980);
    }

    // Driving staccato strings ostinato on every eighth note
    const ostNote = chord.ostinato[beatInBar];
    const ostVol = beatInBar === 0 || beatInBar === 4 ? 0.082 : 0.055;
    this.playMusicBass(ctx, ostNote, time, eighthSec * 0.85, ostVol, true);

    // Sub-bass downbeat weight
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6) {
      this.playMusicBass(ctx, chord.bass, time, eighthSec * 1.4, 0.13, false);
    }

    // Driving Arena War Drums & Timpani
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 5) {
      this.playMusicDrum(ctx, 'kick', time, beatInBar === 0 ? 0.22 : 0.16);
    }
    if (beatInBar === 2 || beatInBar === 6) {
      this.playMusicDrum(ctx, 'snare', time, 0.078);
    }
    this.playMusicDrum(ctx, 'hat', time, beatInBar % 2 === 0 ? 0.032 : 0.018);

    // Dramatic tom-drum fills at the end of bar 4 & bar 8
    if ((bar === 3 || bar === 7) && beatInBar >= 5) {
      this.playMusicDrum(ctx, 'tom', time, 0.14 + (beatInBar - 5) * 0.02);
    }

    // Bold Heroic Brass Melody
    const mel = BATTLE_MELODY[step];
    if (mel) {
      this.playMusicBrassLead(
        ctx,
        mel.note,
        time,
        eighthSec * mel.len * 0.92,
        mel.accent ? 0.072 : 0.054
      );
      // Octave horn reinforcement on accented climax notes in bars 5-8
      if (bar >= 4 && mel.accent) {
        this.playMusicBrassLead(ctx, mel.note - 12, time, eighthSec * mel.len * 0.9, 0.036);
      }
    }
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
}

export const soundFx = new SoundEngine();
