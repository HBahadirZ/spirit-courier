/**
 * Web Audio sound engine: one-shot effects plus a crossfading ambience bed.
 * Sounds were generated with ElevenLabs and live in public/sfx. Everything is
 * fetched up front and decoded once; playback starts after the first user
 * gesture (browsers keep the AudioContext suspended until then).
 */

export type SfxName =
  | 'hit' | 'heavy' | 'parry' | 'dodge' | 'hurt' | 'telegraph' | 'stagger' | 'phase' | 'defeat'
  | 'bolt' | 'passage' | 'purify' | 'spirit_out' | 'spirit_in' | 'anchor' | 'gate' | 'push'
  | 'land' | 'rest' | 'memory';
export type AmbienceName = 'amb_river' | 'amb_grove' | 'amb_heights';
/**
 * Music cues. Drop a loopable file at public/music/<name>.mp3 and it plays;
 * a missing file is simply silent, so the game ships fine without music.
 */
export type MusicName = 'explore_ribbonbank' | 'explore_grove' | 'explore_crossing' | 'combat' | 'boss' | 'ending';
const MUSIC: MusicName[] = ['explore_ribbonbank', 'explore_grove', 'explore_crossing', 'combat', 'boss', 'ending'];
const MUSIC_XFADE = 0.8; // spec §11: exploration ↔ combat crossfade

/** Base gain per sound, balanced by ear against each other after peak normalisation. */
const GAIN: Record<SfxName, number> = {
  hit: 0.55, heavy: 0.8, parry: 0.7, dodge: 0.45, hurt: 0.7, telegraph: 0.35, stagger: 0.75,
  phase: 0.8, defeat: 0.7, bolt: 0.35, passage: 0.8, purify: 0.55, spirit_out: 0.45,
  spirit_in: 0.4, anchor: 0.55, gate: 0.5, push: 0.35, land: 0.35, rest: 0.6, memory: 0.5,
};
const AMB_GAIN: Record<AmbienceName, number> = { amb_river: 0.55, amb_grove: 0.6, amb_heights: 0.3 };
const NAMES = Object.keys(GAIN) as SfxName[];
const AMBS = Object.keys(AMB_GAIN) as AmbienceName[];

const AMB_XFADE = 2.5; // seconds of overlap when the bed loops or changes
const MIN_GAP_MS = 45;  // the same sound twice inside this window plays once

export interface PlayOpts { vol?: number; rate?: number; /** random ± pitch spread, in semitones */ vary?: number; delay?: number }

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private music: { name: MusicName; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private wantMusic: MusicName | null = null;
  private _musicVolume = 0.7;
  private _sfxVolume = 1;
  private buffers = new Map<string, AudioBuffer>();
  private raw = new Map<string, Promise<ArrayBuffer | null>>();
  private lastAt = new Map<string, number>();
  private amb: { name: AmbienceName; src: AudioBufferSourceNode; gain: GainNode; timer: number } | null = null;
  private wantAmb: AmbienceName | null = null;
  private _volume = 0.8;
  private _muted = false;
  private duckUntil = 0;

  /** Start downloading every file; decoding waits for the context. */
  preload(base: string): void {
    for (const n of [...NAMES, ...AMBS]) {
      if (this.raw.has(n)) continue;
      this.raw.set(n, fetch(`${base}sfx/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
    }
    for (const n of MUSIC) {
      if (this.raw.has(n)) continue;
      this.raw.set(n, fetch(`${base}music/${n}.mp3`)
        .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('audio') ? r.arrayBuffer() : null))
        .catch(() => null));
    }
  }

  /** Call from a user gesture. Safe to call repeatedly. */
  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(this.master);
      this.ambBus = this.ctx.createGain();
      this.ambBus.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.connect(this.master);
      this.applyVolume();
      void this.decodeAll();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private async decodeAll(): Promise<void> {
    const ctx = this.ctx!;
    await Promise.all([...this.raw].map(async ([name, p]) => {
      const data = await p;
      if (!data) return;
      try {
        this.buffers.set(name, await ctx.decodeAudioData(data.slice(0)));
      } catch { /* a bad file just stays silent */ }
      if (name === this.wantAmb && !this.amb) this.ambience(name);
      if (name === this.wantMusic && !this.music) this.startMusic(name as MusicName);
    }));
  }

  get volume(): number { return this._volume; }
  get muted(): boolean { return this._muted; }
  setVolume(v: number): void { this._volume = Math.max(0, Math.min(1, v)); this.applyVolume(); }
  setMuted(m: boolean): void { this._muted = m; this.applyVolume(); }
  get musicVolume(): number { return this._musicVolume; }
  get sfxVolume(): number { return this._sfxVolume; }
  setMusicVolume(v: number): void { this._musicVolume = Math.max(0, Math.min(1, v)); this.applyVolume(); }
  setSfxVolume(v: number): void { this._sfxVolume = Math.max(0, Math.min(1, v)); this.applyVolume(); }
  /** True once any music file has loaded (the settings menu only shows Music then). */
  get hasMusic(): boolean { return MUSIC.some((n) => this.buffers.has(n)); }

  private paused = false;

  private applyVolume(): void {
    if (!this.master || !this.ctx) return;
    const t = this.ctx.currentTime;
    const v = this._muted ? 0 : this._volume * this._volume; // perceptual curve
    this.master.gain.setTargetAtTime(v, t, 0.03);
    this.musicBus?.gain.setTargetAtTime(this._musicVolume * this._musicVolume * (this.paused ? 0.4 : 1), t, 0.1);
    if (!this.paused) this.sfxBus?.gain.setTargetAtTime(this._sfxVolume * this._sfxVolume, t, 0.03);
  }

  /** Pause: hush everything quickly; resume restores. */
  setPaused(on: boolean): void {
    if (!this.ctx || !this.ambBus || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    this.paused = on;
    this.ambBus.gain.setTargetAtTime(on ? 0.25 : 1, t, 0.15);
    this.sfxBus.gain.setTargetAtTime(on ? 0 : this._sfxVolume * this._sfxVolume, t, 0.05);
    this.applyVolume();
  }

  /** Switch the music cue (null = none). Crossfades over 0.8 s; a no-op if already playing. */
  setMusic(name: MusicName | null): void {
    this.wantMusic = name;
    if (this.music?.name === name) return;
    const m = this.music;
    if (m && this.ctx) {
      const t = this.ctx.currentTime;
      m.gain.gain.cancelScheduledValues(t);
      m.gain.gain.setValueAtTime(m.gain.gain.value, t);
      m.gain.gain.linearRampToValueAtTime(0, t + MUSIC_XFADE);
      m.src.stop(t + MUSIC_XFADE + 0.05);
    }
    this.music = null;
    if (name) this.startMusic(name);
  }

  private startMusic(name: MusicName): void {
    const ctx = this.ctx;
    const buf = this.buffers.get(name);
    if (!ctx || !buf || !this.musicBus) return; // decodeAll starts it once ready
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + MUSIC_XFADE);
    src.connect(gain).connect(this.musicBus);
    src.start(t);
    this.music = { name, src, gain };
  }

  play(name: SfxName, opts: PlayOpts = {}): void {
    const ctx = this.ctx;
    const buf = this.buffers.get(name);
    if (!ctx || !buf || !this.sfxBus || ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - (this.lastAt.get(name) ?? -1e9) < MIN_GAP_MS) return;
    this.lastAt.set(name, nowMs);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const semis = (opts.vary ?? 0) * (Math.random() * 2 - 1);
    src.playbackRate.value = (opts.rate ?? 1) * Math.pow(2, semis / 12);
    const g = ctx.createGain();
    g.gain.value = GAIN[name] * (opts.vol ?? 1);
    src.connect(g).connect(this.sfxBus);
    src.start(ctx.currentTime + (opts.delay ?? 0));
  }

  /** Big moments push the bed down for a beat so they read. */
  duck(seconds: number, depth = 0.35): void {
    if (!this.ctx || !this.ambBus) return;
    const t = this.ctx.currentTime;
    this.duckUntil = Math.max(this.duckUntil, t + seconds);
    this.ambBus.gain.cancelScheduledValues(t);
    this.ambBus.gain.setTargetAtTime(depth, t, 0.05);
    this.ambBus.gain.setTargetAtTime(1, this.duckUntil, 0.6);
  }

  /** Switch the looping bed (null = silence). Crossfades; a no-op if already playing. */
  ambience(name: AmbienceName | null): void {
    this.wantAmb = name;
    if (this.amb?.name === name) return;
    this.fadeOutAmb();
    if (name) this.startAmb(name, AMB_XFADE);
  }

  private fadeOutAmb(): void {
    const a = this.amb;
    if (!a || !this.ctx) { this.amb = null; return; }
    window.clearTimeout(a.timer);
    const t = this.ctx.currentTime;
    a.gain.gain.cancelScheduledValues(t);
    a.gain.gain.setValueAtTime(a.gain.gain.value, t);
    a.gain.gain.linearRampToValueAtTime(0, t + AMB_XFADE);
    a.src.stop(t + AMB_XFADE + 0.1);
    this.amb = null;
  }

  /**
   * Each pass of the bed is its own source; the next pass starts AMB_XFADE
   * before this one ends and they crossfade, so the seam never clicks.
   */
  private startAmb(name: AmbienceName, fadeIn: number): void {
    const ctx = this.ctx;
    const buf = this.buffers.get(name);
    if (!ctx || !buf || !this.ambBus) return; // decodeAll starts it once ready
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    const level = AMB_GAIN[name];
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + fadeIn);
    const end = t + buf.duration;
    gain.gain.setValueAtTime(level, end - AMB_XFADE);
    gain.gain.linearRampToValueAtTime(0, end);
    src.connect(gain).connect(this.ambBus);
    src.start(t);
    const timer = window.setTimeout(() => {
      if (this.amb?.src === src) this.startAmb(name, AMB_XFADE);
    }, (buf.duration - AMB_XFADE) * 1000);
    this.amb = { name, src, gain, timer };
  }

  private noise: AudioBuffer | null = null;
  /** Surface the courier walks on: sets the footstep's pitch band. */
  surface: 'earth' | 'moss' | 'stone' = 'earth';

  /** Soft synthesized footstep: a short band-passed noise tap, varied every step. */
  footstep(strength = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || ctx.state !== 'running') return;
    if (!this.noise) {
      const len = Math.floor(ctx.sampleRate * 0.12);
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.85 + Math.random() * 0.3;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const centre = this.surface === 'stone' ? 1900 : this.surface === 'moss' ? 650 : 1000;
    bp.frequency.value = centre * (0.85 + Math.random() * 0.3);
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09 * (0.5 + strength * 0.5), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(bp).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + 0.12);
  }

  /** Tiny synthesized UI tick: no file needed, never late. */
  click(high = false): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(high ? 1320 : 880, t);
    o.frequency.exponentialRampToValueAtTime(high ? 990 : 660, t + 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.1);
  }
}

export const sfx = new SoundEngine();
