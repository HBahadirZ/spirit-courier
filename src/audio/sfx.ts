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
    }));
  }

  get volume(): number { return this._volume; }
  get muted(): boolean { return this._muted; }
  setVolume(v: number): void { this._volume = Math.max(0, Math.min(1, v)); this.applyVolume(); }
  setMuted(m: boolean): void { this._muted = m; this.applyVolume(); }

  private applyVolume(): void {
    if (!this.master || !this.ctx) return;
    const v = this._muted ? 0 : this._volume * this._volume; // perceptual curve
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
  }

  /** Pause: hush everything quickly; resume restores. */
  setPaused(on: boolean): void {
    if (!this.ctx || !this.ambBus || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    this.ambBus.gain.setTargetAtTime(on ? 0.25 : 1, t, 0.15);
    this.sfxBus.gain.setTargetAtTime(on ? 0 : 1, t, 0.05);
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
