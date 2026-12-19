import { rt, settings } from '../state';

interface ExtendedAudioContext extends AudioContext {
  _gb?: WaveShaperNode;
  _nb?: AudioBuffer;
}

let audioCtx: ExtendedAudioContext | null = null;

let master: GainNode | undefined;
let hostMuted = false;

function syncOutput(): void {
  if (master) master.gain.value = hostMuted || document.hidden ? 0 : 1;
}

// All tracks, sampled effects and synthesizers share the host's mute switch.
export function audioOutput(ctx: AudioContext): GainNode {
  if (!master || master.context !== ctx) {
    master = ctx.createGain();
    master.connect(ctx.destination);
    syncOutput();
  }
  return master;
}

export function setHostMuted(muted: boolean): void {
  hostMuted = muted;
  syncOutput();
}

function resumeAudio(): void {
  if (audioCtx && !document.hidden && audioCtx.state !== 'running' && audioCtx.state !== 'closed') {
    audioCtx.resume().catch(() => {});
  }
}

export function bindAudioLifecycle(): void {
  document.addEventListener('visibilitychange', syncOutput);
  for (const event of ['pointerdown', 'keydown', 'touchend'] as const) {
    document.addEventListener(event, resumeAudio, { capture: true, passive: true });
  }
}

export function getAudioContext(): AudioContext | null {
  return audioCtx;
}

export function initAudio(): void {
  if (!audioCtx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    try {
      if (AC) audioCtx = new AC() as ExtendedAudioContext;
    } catch {
      return;
    }
  }
  resumeAudio();
}

export function playSplat(big: boolean): void {
  try {
    if (!audioCtx) return;
    const n = (audioCtx.sampleRate * 0.25) | 0;
    const b = audioCtx.createBuffer(1, n, audioCtx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = audioCtx.createBufferSource();
    const f = audioCtx.createBiquadFilter();
    const q = audioCtx.createGain();
    f.type = 'lowpass';
    f.frequency.value = big ? 600 : 1300;
    q.gain.value = big ? 0.9 : 0.45;
    s.buffer = b;
    s.connect(f);
    f.connect(q);
    q.connect(audioOutput(audioCtx));
    s.start();
  } catch {
    // Ignore audio context startup failures
  }
}

// Hand-synthesized stereo weapon, reload, and slot cues baked on demand
const REPORTS = ['revolver', 'shotgun', 'smg', 'rifle', 'rocket'];
const RELOADS = ['reload1', 'reload2', 'reload3'];
const REWARDS = ['slotSpin', 'slotTick', 'slotStop', 'slotPayout'];
const SAMPLE_RATE = 24000;
const TAU = Math.PI * 2;
const variants = new Map<string, number>();
const activeSources = new Set<AudioBufferSourceNode>();
let mixerCtx: AudioContext | null = null;
let mixerOut: GainNode | null = null;
let mixerLimiter: DynamicsCompressorNode | null = null;
const bufferCache = new Map<string, AudioBuffer>();

function ensureMixer(ac: AudioContext): void {
  if (mixerCtx === ac) return;
  if (mixerOut && mixerLimiter) {
    mixerOut.disconnect();
    mixerLimiter.disconnect();
  }
  mixerCtx = ac;
  bufferCache.clear();
  activeSources.clear();
  mixerOut = ac.createGain();
  mixerOut.gain.value = 0.88;
  mixerLimiter = ac.createDynamicsCompressor();
  mixerLimiter.threshold.value = -10;
  mixerLimiter.knee.value = 6;
  mixerLimiter.ratio.value = 4;
  mixerLimiter.attack.value = 0.003;
  mixerLimiter.release.value = 0.085;
  mixerOut.connect(mixerLimiter);
  mixerLimiter.connect(audioOutput(ac));
}

function buildStereoCue(ac: AudioContext, cue: string, weapon: number, variation: number): AudioBuffer {
  const shot = REPORTS.indexOf(cue);
  const duration =
    shot >= 0
      ? [0.48, 0.7, 0.2, 0.43, 0.76][shot]
      : cue === 'slotSpin'
        ? 1.24
        : cue === 'slotPayout'
          ? 0.83
          : 0.46;
  const length = Math.ceil(duration * SAMPLE_RATE);
  const dry = new Float32Array(length);
  let seed = 10831 + (weapon + 1) * 317 + (variation + 1) * 14819;
  for (const letter of cue) seed = (Math.imul(seed, 31) + letter.charCodeAt(0)) | 0;

  function noise(): number {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 2147483648 - 1;
  }

  const pitch = 0.987 + variation * 0.009;

  function layer(start: number, span: number, makeSample: (t: number) => number): void {
    const first = Math.max(0, Math.round(start * SAMPLE_RATE));
    const count = Math.min(dry.length - first, Math.ceil(span * SAMPLE_RATE));
    for (let i = 0; i < count; i++) {
      const t = i / SAMPLE_RATE;
      const edge = Math.min(1, i / 5, (count - 1 - i) / 12);
      dry[first + i] += makeSample(t) * edge;
    }
  }

  function knock(start: number, decay: number, hi: number, lo: number, volume: number, harmonic = 0.13): void {
    const bend = Math.max(0.002, decay * 0.13);
    layer(start, decay * 5, (t) => {
      const phase = TAU * pitch * (lo * t + (hi - lo) * bend * (1 - Math.exp(-t / bend)));
      return volume * Math.exp(-t / decay) * (Math.sin(phase) + harmonic * Math.sin(2 * phase));
    });
  }

  function burst(
    start: number,
    decay: number,
    low: number,
    high: number,
    endHigh: number,
    volume: number,
    attack = 0.00055,
  ): void {
    let dark = 0;
    let bright = 0;
    const base = 1 - Math.exp((-TAU * low) / SAMPLE_RATE);
    layer(start, decay * 6, (t) => {
      const hiss = noise();
      const cutoff = endHigh + (high - endHigh) * Math.exp(-t / (decay * 0.8));
      const top = 1 - Math.exp((-TAU * Math.min(10000, cutoff)) / SAMPLE_RATE);
      dark += base * (hiss - dark);
      bright += top * (hiss - bright);
      return (bright - dark) * volume * Math.exp(-t / decay) * Math.min(1, t / attack);
    });
  }

  function metal(start: number, note: number, volume: number, decay = 0.018): void {
    knock(start, decay, note * 1.03, note, volume, 0.07);
    knock(start + 0.0013, decay * 0.57, note * 2.71, note * 2.47, volume * 0.33);
    burst(start, 0.006, 850, 6150, 1700, volume * 1.2);
  }

  function latch(start: number, weight: number, high = 1250): void {
    burst(start, 0.014, 280, 4100, 720, weight * 1.2);
    knock(start + 0.001, 0.019, 290, 135, weight * 0.6);
    metal(start + 0.004, high, weight * 0.35, 0.013);
  }

  function chime(start: number, hz: number, volume: number, decay: number): void {
    knock(start, decay, hz, hz, volume, 0.065);
    knock(start + 0.002, decay * 0.45, hz * 2.5, hz * 2.5, volume * 0.2);
  }

  if (shot === 0) {
    burst(0, 0.011, 570, 8900, 2800, 1.45);
    knock(0.001, 0.049, 214, 63, 0.93);
    burst(0.004, 0.064, 90, 3000, 460, 1.2);
    burst(0.054, 0.023, 530, 3800, 750, 0.37);
    metal(0.115, 1180, 0.065);
  } else if (shot === 1) {
    burst(0, 0.02, 260, 7300, 2450, 1.66);
    knock(0.002, 0.086, 147, 46, 1.04);
    burst(0.008, 0.099, 65, 2150, 345, 1.6);
    burst(0.025, 0.049, 155, 3490, 610, 0.58);
    latch(0.167, 0.15, 735);
    burst(0.192, 0.032, 460, 2380, 750, 0.27, 0.009);
    latch(0.258, 0.22, 1070);
  } else if (shot === 2) {
    burst(0, 0.008, 890, 7160, 2400, 1.13);
    knock(0.001, 0.022, 246, 94, 0.64);
    burst(0.003, 0.026, 230, 2760, 650, 0.89);
    metal(0.028, 1230, 0.135, 0.009);
    latch(0.043, 0.115, 740);
  } else if (shot === 3) {
    burst(0, 0.01, 920, 8200, 2900, 1.44);
    knock(0.001, 0.037, 184, 71, 0.74);
    burst(0.007, 0.057, 220, 3180, 530, 1.1);
    knock(0.012, 0.015, 980, 536, 0.13);
    burst(0.066, 0.022, 850, 3620, 1200, 0.29);
    metal(0.081, 1590, 0.065);
  } else if (shot === 4) {
    latch(0, 0.43, 560);
    knock(0.004, 0.079, 141, 48, 0.97);
    burst(0.009, 0.067, 95, 2350, 520, 0.93);
    let body = 0;
    let thin = 0;
    layer(0.027, 0.66, (t) => {
      const n = noise();
      body += 0.16 * (n - body);
      thin += 0.032 * (n - thin);
      const ignition = Math.min(1, t / 0.055) * Math.exp(-t / 0.17);
      const ripple = 0.8 + 0.2 * Math.sin(TAU * (48 * t + 17 * t * t));
      return ignition * ripple * (1.55 * (body - thin) + 0.13 * Math.sin(TAU * (145 * t - 71 * t * t)));
    });
  } else if (RELOADS.includes(cue)) {
    const stage = RELOADS.indexOf(cue);
    if (stage === 0) {
      latch(0, 0.28, [1470, 850, 1280, 1130, 530][weapon]);
      burst(0.026, 0.035, 310, 2600, 650, 0.3, 0.008);
      if (weapon === 0) metal(0.052, 1750, 0.11);
      else knock(0.08, 0.022, 216, 92, 0.16 + 0.025 * weapon);
    } else if (stage === 1) {
      if (weapon === 0) {
        [0, 0.026, 0.058, 0.092, 0.127, 0.168].forEach((time, i) =>
          metal(time, 1430 + (i % 3) * 145, 0.14 - i * 0.006, 0.012),
        );
      } else if (weapon === 1) {
        for (const time of [0, 0.128]) {
          burst(time, 0.021, 215, 1870, 720, 0.3);
          metal(time + 0.028, 875, 0.14);
        }
      } else if (weapon === 4) {
        burst(0, 0.055, 80, 1180, 310, 0.53, 0.016);
        latch(0.105, 0.29, 590);
      } else {
        burst(0, 0.035, 120, 1660, 500, 0.47, 0.006);
        latch(0.05, 0.32, weapon === 2 ? 1360 : 930);
      }
    } else {
      const times = [0.052, 0.11, 0.064, 0.088, 0.121];
      burst(0, 0.025, 510, 3580, 1060, 0.31, 0.004);
      latch(times[weapon], weapon === 4 ? 0.43 : 0.33, [1700, 770, 1510, 1130, 635][weapon]);
      metal(times[weapon] + 0.019, 845 + weapon * 69, 0.08);
    }
  } else if (cue === 'slotSpin') {
    let phase = 0;
    layer(0, 1.14, (t) => {
      const speed = 16 + 24 * Math.min(1, t * 5);
      phase += speed / SAMPLE_RATE;
      const level = Math.min(1, t / 0.13, (1.14 - t) / 0.32);
      return 0.06 * level * Math.sin(TAU * phase) * (0.65 + 0.35 * Math.sin(TAU * phase * 3));
    });
    for (let t = 0.015; t < 1.14; ) {
      const spin = Math.min(1, t / 0.22);
      metal(t, 630 + 430 * spin + 45 * variation, 0.12 - t * 0.045, 0.007);
      t += 0.07 - 0.035 * spin;
    }
  } else if (cue === 'slotTick') {
    metal(0, 710 + 120 * variation, 0.11, 0.008);
  } else if (cue === 'slotStop') {
    latch(0, 0.28, 730 + 110 * variation);
    chime(0.023, [523.25, 659.25, 783.99, 880][variation], 0.21, 0.064);
  } else {
    [392, 493.88, 587.33, 783.99].forEach((hz, i) => {
      chime(i * 0.072, hz, 0.18, i === 3 ? 0.127 : 0.071);
    });
    chime(0.241, 987.77, 0.09, 0.12);
    metal(0.045, 1600, 0.055, 0.016);
  }

  const buffer = ac.createBuffer(2, length, SAMPLE_RATE);
  const short = shot < 0 || shot === 2;
  const wet = shot >= 0 ? 0.19 : 0.065;
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    const a = Math.round((short ? 0.018 : 0.045) * SAMPLE_RATE) + channel * 91;
    const b = Math.round((short ? 0.039 : 0.093) * SAMPLE_RATE) - channel * 107;
    let air = 0;
    for (let i = 0; i < length; i++) {
      const reflected = (i >= a ? dry[i - a] : 0) + 0.47 * (i >= b ? dry[i - b] : 0);
      air += 0.34 * (reflected - air);
      const amp = dry[i] + wet * air;
      const fade = Math.min(1, (length - 1 - i) / 110);
      data[i] = Math.tanh(amp * 1.15) * (shot === 2 ? 0.54 : 0.69) * fade;
    }
  }
  return buffer;
}

function playSynthSfx(type: string): void {
  if (settings.sfxVol <= 0.01) return;
  initAudio();
  if (!audioCtx) return;
  const ac = audioCtx;
  const now = ac.currentTime;
  const v = settings.sfxVol;

  const gritBus =
    ac._gb ||
    (ac._gb = (() => {
      const sh = ac.createWaveShaper();
      const c = new Float32Array(256);
      for (let i = 0; i < 256; i++) {
        const x = i / 128 - 1;
        c[i] = Math.round(Math.tanh(x * 2.4) * 14) / 14;
      }
      sh.curve = c;
      sh.oversample = 'none';
      sh.connect(audioOutput(ac));
      return sh;
    })());

  const tone = (
    w: OscillatorType,
    f1: number,
    f2: number,
    d: number,
    g: number,
    del = 0,
    raw = false,
  ): void => {
    const o = ac.createOscillator();
    const gn = ac.createGain();
    o.type = w;
    o.frequency.setValueAtTime(f1, now + del);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + del + d);
    gn.gain.setValueAtTime(g * v, now + del);
    gn.gain.exponentialRampToValueAtTime(0.001, now + del + d);
    o.connect(gn);
    gn.connect(raw ? audioOutput(ac) : gritBus);
    o.start(now + del);
    o.stop(now + del + d + 0.01);
  };

  const nbuf =
    ac._nb ||
    (ac._nb = (() => {
      const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = b.getChannelData(0);
      let hold = 0;
      for (let i = 0; i < d.length; i++) {
        if ((i & 3) === 0) hold = Math.random() * 2 - 1;
        d[i] = hold;
      }
      return b;
    })());

  const nz = (
    ft: BiquadFilterType,
    fq: number,
    d: number,
    g: number,
    del = 0,
    q = 1,
    fe: number | null = null,
  ): void => {
    const sr = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    const gn = ac.createGain();
    sr.buffer = nbuf;
    f.type = ft;
    f.frequency.setValueAtTime(fq, now + del);
    if (fe) f.frequency.exponentialRampToValueAtTime(fe, now + del + d);
    f.Q.value = q;
    gn.gain.setValueAtTime(g * v, now + del);
    gn.gain.exponentialRampToValueAtTime(0.001, now + del + d);
    sr.connect(f);
    f.connect(gn);
    gn.connect(gritBus);
    sr.start(now + del);
    sr.stop(now + del + d + 0.02);
  };

  const clk = (f: number, d: number, g: number, del = 0): void => {
    tone('square', f, f * 0.5, d, g * 0.45, del);
    nz('bandpass', f * 2.6, d, g, del, 2.2);
  };

  if (type === 'parry' || type === 'bells') {
    const root=type==='parry'?740:440;
    [1,1.5,2.01,2.99].forEach((ratio,i)=>tone('sine',root*ratio,root*ratio*0.994,0.42-i*0.06,0.16/(1+i*0.4),i*0.024,true));
    clk(1450,0.035,0.34);
  } else if (type==='slide' || type==='sweep' || type==='wings') {
    const sweep=type==='sweep';
    nz('bandpass',sweep?2100:840,sweep?0.25:0.43,0.48,0,0.86,sweep?260:110);
    tone('triangle',sweep?405:118,46,0.19,0.22);
    if(type==='wings') tone('sine',413,1652,0.36,0.15,0.04,true);
  } else if(type==='warning') {
    tone('triangle',390,680,0.16,0.22);
    tone('triangle',480,790,0.19,0.23,0.14);
  } else if(type==='thunder'||type==='finish') {
    const thunder=type==='thunder';
    nz('lowpass',thunder?3900:1650,thunder?0.65:0.33,0.78,0,1.4,110);
    tone('sine',155,26,0.35,0.6);
    tone('triangle',210,41,0.19,0.25,0.06);
  } else if (type === 'ui') {
    clk(920, 0.032, 0.22);
  } else if (type === 'coin') {
    clk(2400, 0.032, 0.22);
    tone('triangle', 1760, 2349, 0.08, 0.14, 0.015, true);
  } else if (type === 'orb') {
    clk(1500, 0.05, 0.25);
    tone('triangle', 660, 1320, 0.16, 0.22, 0, true);
    tone('triangle', 990, 1980, 0.2, 0.16, 0.07, true);
  } else if (type === 'buy') {
    clk(1180, 0.045, 0.34);
    clk(1580, 0.06, 0.34, 0.065);
  } else if (type === 'explode') {
    nz('lowpass', 1250, 0.56, 0.92, 0, 0.9, 95);
    tone('sine', 110, 22, 0.48, 0.85);
  } else if (type === 'hit') {
    nz('bandpass', 1150, 0.045, 0.34, 0, 1.8, 360);
    tone('sine', 240, 82, 0.05, 0.32);
  } else if (type === 'crit') {
    nz('highpass', 1800, 0.06, 0.44);
    clk(1650, 0.04, 0.32);
    tone('sine', 290, 95, 0.07, 0.4);
  } else if (type === 'kill') {
    nz('lowpass', 960, 0.22, 0.48, 0, 1.0, 140);
    tone('sawtooth', 185, 42, 0.19, 0.34);
  } else if (type === 'hurt') {
    nz('lowpass', 620, 0.18, 0.52, 0, 1.2, 110);
    tone('sawtooth', 120, 38, 0.21, 0.42);
  } else if (type === 'jump') {
    tone('sine', 165, 360, 0.12, 0.13);
  } else if (type === 'abil') {
    tone('sawtooth', 240, 680, 0.24, 0.24);
  } else if (type === 'wall') {
    tone('sawtooth', 75, 38, 0.55, 0.28);
  } else if (type === 'boss') {
    tone('sawtooth', 115, 32, 0.8, 0.38);
    tone('square', 62, 26, 0.8, 0.26);
  } else if (type === 'death') {
    tone('sine', 118, 22, 0.65, 0.85, 0);
    nz('lowpass', 1500, 0.45, 0.65, 0, 0.9, 130);
    tone('sawtooth', 146, 54, 1.35, 0.28, 0.08);
    tone('triangle', 155, 58, 1.45, 0.24, 0.1);
    tone('sine', 64, 34, 2.1, 0.55, 0.35);
    nz('bandpass', 320, 0.9, 0.28, 0.16, 1.8, 90);
  } else if (type === 'victory') {
    tone('triangle', 293.7, 293.7, 0.28, 0.22, 0);
    tone('triangle', 370.0, 370.0, 0.28, 0.22, 0.14);
    tone('triangle', 440.0, 440.0, 0.55, 0.26, 0.28);
    tone('sine', 587.3, 587.3, 0.85, 0.24, 0.44);
  } else if (type === 'ewind_melee') {
    nz('bandpass', 1700, 0.14, 0.18, 0, 3.2, 620);
    tone('sawtooth', 390, 210, 0.15, 0.08);
  } else if (type === 'ewind_cast') {
    tone('triangle', 310, 465, 0.22, 0.09);
    tone('sine', 466, 622, 0.22, 0.06, 0.04);
  } else if (type === 'spark') {
    nz('highpass', 3200, 0.045, 0.16, 0, 1.4, 1400);
  }
}

export function playSfx(type: string): void {
  if (!REPORTS.includes(type) && !RELOADS.includes(type) && !REWARDS.includes(type)) {
    playSynthSfx(type);
    return;
  }
  if (settings.sfxVol <= 0.01) return;
  initAudio();
  if (!audioCtx || audioCtx.state === 'closed') return;
  ensureMixer(audioCtx);
  const current = typeof rt.curWep === 'number' ? rt.curWep : 0;
  const weapon = RELOADS.includes(type) ? Math.min(4, Math.max(0, current | 0)) : 0;
  const group = `${type}:${weapon}`;
  const variation = variants.get(group) || 0;
  variants.set(group, (variation + 1) % (RELOADS.includes(type) ? 2 : 4));
  const key = `${group}:${variation}`;
  if (!bufferCache.has(key)) {
    bufferCache.set(key, buildStereoCue(audioCtx, type, weapon, variation));
  }
  if (activeSources.size >= 16) {
    const first = activeSources.values().next().value;
    if (first) {
      first.stop();
      activeSources.delete(first);
    }
  }
  const source = audioCtx.createBufferSource();
  const gain = audioCtx.createGain();
  source.buffer = bufferCache.get(key) || null;
  gain.gain.value = Math.max(0, Math.min(1, settings.sfxVol));
  source.connect(gain);
  if (mixerOut) gain.connect(mixerOut);
  activeSources.add(source);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
    activeSources.delete(source);
  };
  source.start();
}
