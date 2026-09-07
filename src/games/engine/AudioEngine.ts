/* ============================================================
   AudioEngine — synth-first WebAudio with an optional sample layer.
   Every sound is synthesized (oscillators + noise + envelopes):
   safe, tiny, instant — and it ALWAYS works, even offline/first-tap.
   On top of that lives a zero-promise CC0 sample layer (Kenney public-
   domain recordings, restyled into Lenny): when its buffers have
   decoded, play() routes through them; until then (or on any failure)
   the synthesizer keeps voicing the exact same cues. Same buses, same
   mute law, same cues. Ambience = the MusicEngine soundtrack (three
   synthesized layers, five moods). Buses: master limiter, music bus,
   sfx bus. Mute persists at `lenny-muted` (additive).
   ============================================================ */

type SfxName =
  | 'pop'
  | 'chime'
  | 'whoosh'
  | 'softError'
  | 'combo'
  | 'fanfare'
  | 'tick'
  | 'splash'
  | 'shuffle'
  | 'unlock'
  | 'star'
  | 'croak'; /* stage 16-b: the sound-hunt frog */

import { music } from '../../audio/MusicEngine';

/* ---------------- CC0 sample manifest (Kenney, restyled) ----------------
   The recordings travel INSIDE the bundle: Vite's ?inline turns each
   one into a base64 data-URI at build time. Zero network requests —
   the privacy charter stays intact and the samples work fully offline.
   Variant arrays keep the play(name, variant) contract: the variant
   picks the recording. */
import drop001 from '../../assets/vendor/kenney/sfx/drop_001.ogg?inline';
import drop002 from '../../assets/vendor/kenney/sfx/drop_002.ogg?inline';
import drop003 from '../../assets/vendor/kenney/sfx/drop_003.ogg?inline';
import drop004 from '../../assets/vendor/kenney/sfx/drop_004.ogg?inline';
import conf001 from '../../assets/vendor/kenney/sfx/confirmation_001.ogg?inline';
import conf002 from '../../assets/vendor/kenney/sfx/confirmation_002.ogg?inline';
import conf003 from '../../assets/vendor/kenney/sfx/confirmation_003.ogg?inline';
import conf004 from '../../assets/vendor/kenney/sfx/confirmation_004.ogg?inline';
import click004 from '../../assets/vendor/kenney/sfx/click_004.ogg?inline';
import click005 from '../../assets/vendor/kenney/sfx/click_005.ogg?inline';
import pluck001 from '../../assets/vendor/kenney/sfx/pluck_001.ogg?inline';
import glass001 from '../../assets/vendor/kenney/sfx/glass_001.ogg?inline';
import glass002 from '../../assets/vendor/kenney/sfx/glass_002.ogg?inline';
import glass003 from '../../assets/vendor/kenney/sfx/glass_003.ogg?inline';
import bong001 from '../../assets/vendor/kenney/sfx/bong_001.ogg?inline';
import select001 from '../../assets/vendor/kenney/sfx/select_001.ogg?inline';
import select002 from '../../assets/vendor/kenney/sfx/select_002.ogg?inline';
import select003 from '../../assets/vendor/kenney/sfx/select_003.ogg?inline';
import error004 from '../../assets/vendor/kenney/sfx/error_004.ogg?inline';
import error006 from '../../assets/vendor/kenney/sfx/error_006.ogg?inline';
import winA from '../../assets/vendor/kenney/jingles/win-a.ogg?inline';
import winB from '../../assets/vendor/kenney/jingles/win-b.ogg?inline';

const SAMPLE_URIS: Partial<Record<SfxName, string[]>> = {
  pop: [drop001, drop002, drop003, drop004],
  chime: [conf001, conf002, conf003, conf004],
  softError: [error004, error006],
  combo: [bong001, select001, select002, select003],
  tick: [click004, click005],
  unlock: [glass001, glass002, glass003],
  star: [pluck001],
  fanfare: [winA, winB],
};

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

/** base64 data-URI -> ArrayBuffer, synchronously, with zero network. */
function dataUriToArrayBuffer(uri: string): ArrayBuffer {
  const b64 = uri.slice(uri.indexOf(',') + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicLayer: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private muted = false;
  private samples = new Map<SfxName, AudioBuffer[]>();
  private samplesLoading = false;

  constructor() {
    try {
      /* ETHICS §9: אין אודיו כברירת מחדל — the app is SILENT unless sound
         was explicitly turned on (lenny-muted='0' is an explicit choice,
         remembered on-device). Absence of the key = silence. */
      this.muted = localStorage.getItem('lenny-muted') !== '0';
    } catch {
      /* private mode: default silent */
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Lazily create the context (must follow a user gesture). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      /* master limiter — no clipping, ever (Stage 6 acceptance) */
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.16;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.master.connect(limiter).connect(this.ctx.destination);
      /* separate buses: sfx straight to master, music through its own bus */
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.9;
      this.musicGain.connect(this.master);
      /* the layer the MusicEngine voices connect to */
      this.musicLayer = this.ctx.createGain();
      this.musicLayer.gain.value = 0.16;
      this.musicLayer.connect(this.musicGain);
      music.bindContext(this.ctx, this.musicLayer);
      this.loadSamples(); /* fire-and-forget: synth answers every call meanwhile */
    } catch {
      this.ctx = null;
    }
  }

  /** Decode the in-bundle CC0 recordings in the background — never blocks a cue. */
  private loadSamples(): void {
    if (this.samplesLoading || !this.ctx) return;
    this.samplesLoading = true;
    const ctx = this.ctx;
    void (async () => {
      for (const [name, uris] of Object.entries(SAMPLE_URIS) as [SfxName, string[]][]) {
        const buffers: AudioBuffer[] = [];
        for (const uri of uris) {
          try {
            buffers.push(await ctx.decodeAudioData(dataUriToArrayBuffer(uri)));
          } catch {
            /* one recording failing keeps the rest — synth covers all */
          }
        }
        if (buffers.length > 0) this.samples.set(name, buffers);
      }
    })();
  }

  /** Sample layer: returns true when a recording voiced the cue. */
  private playSample(name: SfxName, variant: number): boolean {
    if (!this.ctx || !this.sfxGain || this.muted) return false;
    const buffers = this.samples.get(name);
    if (!buffers || buffers.length === 0) return false;
    const buffer = buffers[variant % buffers.length] ?? buffers[0];
    if (!buffer) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = name === 'fanfare' ? 0.45 : 0.72;
    src.connect(gain).connect(this.sfxGain);
    src.start();
    return true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem('lenny-muted', muted ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** AudioContext state for the e2e bridge ('none' = not created yet). */
  contextState(): string {
    return this.ctx ? this.ctx.state : 'none';
  }

  /* ---------------- low-level voices ---------------- */

  private tone(freq: number, durMs: number, opts: { type?: OscillatorType; vol?: number; slideTo?: number; delayMs?: number } = {}): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t0 = this.ctx.currentTime + (opts.delayMs ?? 0) / 1000;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.slideTo), t0 + durMs / 1000);
    const vol = (opts.vol ?? 0.25) * 0.6;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + durMs / 1000 + 0.05);
  }

  private noise(durMs: number, opts: { vol?: number; freq?: number; delayMs?: number; q?: number } = {}): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t0 = this.ctx.currentTime + (opts.delayMs ?? 0) / 1000;
    const len = Math.max(1, Math.floor((this.ctx.sampleRate * durMs) / 1000));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = opts.freq ?? 900;
    filter.Q.value = opts.q ?? 1.2;
    const gain = this.ctx.createGain();
    gain.gain.value = (opts.vol ?? 0.18) * 0.5;
    src.connect(filter).connect(gain).connect(this.sfxGain);
    src.start(t0);
  }

  /* ---------------- public SFX ---------------- */

  play(name: SfxName, variant = 0): void {
    if (!this.ctx) return;
    if (this.playSample(name, variant)) return; /* recorded voice */
    switch (name) { /* synthesized voice — the always-there fallback */
      case 'pop':
        this.tone(420 + variant * 70, 90, { type: 'triangle', vol: 0.3, slideTo: 720 + variant * 90 });
        this.noise(50, { vol: 0.1, freq: 1600 });
        break;
      case 'chime':
        this.tone(PENTATONIC[variant % PENTATONIC.length], 420, { vol: 0.22 });
        this.tone(PENTATONIC[(variant + 2) % PENTATONIC.length] * 2, 300, { vol: 0.1, delayMs: 60 });
        break;
      case 'whoosh':
        this.noise(240, { vol: 0.22, freq: 500, q: 0.6 });
        break;
      case 'softError':
        this.tone(220, 160, { type: 'sine', vol: 0.14, slideTo: 170 });
        break;
      case 'combo':
        this.tone(PENTATONIC[Math.min(7, 3 + variant)] ?? 523, 140, { type: 'triangle', vol: 0.26 });
        this.tone((PENTATONIC[Math.min(7, 3 + variant)] ?? 523) * 1.5, 120, { vol: 0.14, delayMs: 40 });
        break;
      case 'fanfare': {
        const notes = [0, 2, 4, 7];
        notes.forEach((semi, i) => {
          const f = 329.63 * Math.pow(2, semi / 12);
          this.tone(f, 260, { type: 'triangle', vol: 0.24, delayMs: i * 110 });
          this.tone(f * 2, 200, { vol: 0.08, delayMs: i * 110 + 30 });
        });
        break;
      }
      case 'tick':
        this.tone(880, 40, { type: 'square', vol: 0.06 });
        break;
      case 'splash':
        this.noise(300, { vol: 0.25, freq: 700, q: 0.5 });
        this.tone(300, 220, { type: 'sine', vol: 0.1, slideTo: 120 });
        break;
      case 'shuffle':
        for (let i = 0; i < 5; i++) this.noise(60, { vol: 0.1, freq: 1200 + i * 250, delayMs: i * 55 });
        break;
      case 'unlock':
        this.tone(392, 200, { type: 'triangle', vol: 0.24 });
        this.tone(587.33, 240, { vol: 0.2, delayMs: 130 });
        this.tone(783.99, 320, { vol: 0.18, delayMs: 260 });
        break;
      case 'star': {
        const base = 523.25 + variant * 120;
        this.tone(base, 200, { type: 'triangle', vol: 0.26 });
        this.tone(base * 1.26, 180, { vol: 0.16, delayMs: 70 });
        break;
      }
      case 'croak': {
        /* a friendly pond croak: two ribbity down-slides + a wet tick */
        const base = 170 + variant * 14;
        this.tone(base, 110, { type: 'square', vol: 0.1, slideTo: base * 0.72 });
        this.tone(base * 1.12, 130, { type: 'square', vol: 0.09, slideTo: base * 0.7, delayMs: 130 });
        this.noise(60, { vol: 0.06, freq: 500, q: 0.8, delayMs: 20 });
        break;
      }
    }
  }

  /* ---------------- generative ambience ----------------
     Stage 6: delegated to the MusicEngine — the old quiet pad is now
     the full three-layer soundtrack. startMusic = "want sound" (harmless
     before the first gesture: nothing plays until unlock), stopMusic
     = "stop the music" (kept for compatibility). */

  startMusic(): void {
    music.resume();
  }

  stopMusic(): void {
    music.pause();
  }

  destroy(): void {
    this.stopMusic();
    try {
      void this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = null;
  }
}

/** Shared engine instance — audio state (mute) is app-wide by design. */
export const audio = new AudioEngine();
