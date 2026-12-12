/** Soft ambient sound made entirely with the Web Audio API: rain, wind, night crickets, far thunder. */
import { clamp } from "./color";

export interface SoundMix {
  /** 0..1 */
  rain: number;
  /** km/h */
  wind: number;
  /** 0..1 */
  crickets: number;
}

function noiseBuffer(ctx: AudioContext, brown: boolean) {
  const length = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else {
      data[i] = white;
    }
  }
  return buffer;
}

export class AmbientSound {
  private readonly ctx: AudioContext;
  private readonly master: GainNode;
  private readonly rain: GainNode;
  private readonly wind: GainNode;
  private readonly crickets: GainNode;
  private readonly brown: AudioBuffer;

  constructor() {
    this.ctx = new AudioContext();
    const ctx = this.ctx;
    void ctx.resume();
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 1.5);
    this.master.connect(ctx.destination);
    this.brown = noiseBuffer(ctx, true);

    this.rain = this.level();
    const hiss = this.loop(noiseBuffer(ctx, false));
    const high = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 800;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 6200;
    hiss.connect(high).connect(low).connect(this.rain);
    const patter = ctx.createBiquadFilter();
    patter.type = "bandpass";
    patter.frequency.value = 320;
    patter.Q.value = 0.6;
    const patterLevel = ctx.createGain();
    patterLevel.gain.value = 1.2;
    this.loop(this.brown).connect(patter).connect(patterLevel).connect(this.rain);

    this.wind = this.level();
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 420;
    band.Q.value = 0.9;
    const gust = ctx.createGain();
    gust.gain.value = 0.7;
    this.loop(this.brown).connect(band).connect(gust).connect(this.wind);
    this.lfo(0.07, 190).connect(band.frequency);
    this.lfo(0.11, 0.3).connect(gust.gain);

    this.crickets = this.level();
    const voices = [
      { pitch: 4300, pulse: 31, chirp: 2.1, pan: -0.5 },
      { pitch: 4720, pulse: 27, chirp: 1.7, pan: 0.45 },
      { pitch: 5150, pulse: 34, chirp: 2.6, pan: 0.05 },
    ];
    for (const v of voices) {
      const tone = ctx.createOscillator();
      tone.frequency.value = v.pitch;
      const pulse = ctx.createGain();
      pulse.gain.value = 0.5;
      this.lfo(v.pulse, 0.5).connect(pulse.gain);
      const chirp = ctx.createGain();
      chirp.gain.value = 0.5;
      this.lfo(v.chirp, 0.5, "square").connect(chirp.gain);
      const pan = ctx.createStereoPanner();
      pan.pan.value = v.pan;
      tone.connect(pulse).connect(chirp).connect(pan).connect(this.crickets);
      tone.start();
    }
  }

  private level() {
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.master);
    return gain;
  }

  private loop(buffer: AudioBuffer) {
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.start(0, Math.random() * 3);
    return source;
  }

  private lfo(rate: number, depth: number, type: OscillatorType = "sine") {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = rate;
    const amount = this.ctx.createGain();
    amount.gain.value = depth;
    osc.connect(amount);
    osc.start();
    return amount;
  }

  update(mix: SoundMix) {
    const t = this.ctx.currentTime;
    this.rain.gain.setTargetAtTime(clamp(mix.rain) * 0.16, t, 1.2);
    this.wind.gain.setTargetAtTime(0.06 + clamp(mix.wind / 60) * 0.5, t, 1.5);
    this.crickets.gain.setTargetAtTime(clamp(mix.crickets) * 0.03, t, 2);
  }

  /** A far, soft rumble a moment after a flash. */
  thunder() {
    const ctx = this.ctx;
    const start = ctx.currentTime + 0.4 + Math.random() * 1.4;
    const source = ctx.createBufferSource();
    source.buffer = this.brown;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 150;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(1.1, start + 0.25);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 3.4);
    source.connect(low).connect(env).connect(this.master);
    source.start(start, Math.random());
    source.stop(start + 3.6);
  }

  dispose() {
    const ctx = this.ctx;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    window.setTimeout(() => void ctx.close(), 900);
  }
}
