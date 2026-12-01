// Server-side effects that mirror the browser AudioEngine (frontend/src/audio/AudioEngine.ts)
// so a server render sounds like the local export:
//  - EQ:     peaking biquad, 1.2 kHz, +4 dB, Q = 1 (WebAudio BiquadFilter defaults)
//  - Reverb: shared convolver, 2.2 s noise impulse with exponent-2.5 decay
//  - Delay:  0.375 s tape-style feedback delay (feedback 0.42, wet 0.55)

import type { PcmBuffer } from "./pcm.js";

export const EQ_FREQUENCY = 1200;
export const EQ_GAIN_DB = 4;
export const EQ_Q = 1;

export const REVERB_SECONDS = 2.2;
export const REVERB_DECAY = 2.5;

export const DELAY_SECONDS = 0.375;
export const DELAY_FEEDBACK = 0.42;
export const DELAY_WET = 0.55;

/** Extra render time (seconds) needed for the delay tail to ring out. */
export const DELAY_TAIL_SECONDS = 1.8;

// --- EQ --------------------------------------------------------------------

/** In-place peaking biquad (RBJ cookbook, same form WebAudio uses). */
export function applyPeakingEq(
  channels: Float32Array[],
  sampleRate: number,
  frequency = EQ_FREQUENCY,
  gainDb = EQ_GAIN_DB,
  q = EQ_Q
) {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * frequency) / sampleRate;
  const alpha = Math.sin(w0) / (2 * q);
  const cosW0 = Math.cos(w0);

  const a0 = 1 + alpha / A;
  const b0 = (1 + alpha * A) / a0;
  const b1 = (-2 * cosW0) / a0;
  const b2 = (1 - alpha * A) / a0;
  const a1 = (-2 * cosW0) / a0;
  const a2 = (1 - alpha / A) / a0;

  for (const ch of channels) {
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < ch.length; i++) {
      const x0 = ch[i];
      const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      ch[i] = y0;
      x2 = x1;
      x1 = x0;
      y2 = y1;
      y1 = y0;
    }
  }
}

// --- Reverb ----------------------------------------------------------------

/**
 * Stereo noise impulse, scaled like a WebAudio ConvolverNode with normalize = true
 * (RMS-power normalisation with the -58 dB calibration), so levels match the browser.
 */
export function makeReverbImpulse(sampleRate: number): Float32Array[] {
  const length = Math.floor(sampleRate * REVERB_SECONDS);
  const channels = [new Float32Array(length), new Float32Array(length)];
  let energy = 0;
  for (const ch of channels) {
    for (let i = 0; i < length; i++) {
      const v = (Math.random() * 2 - 1) * Math.pow(1 - i / length, REVERB_DECAY);
      ch[i] = v;
      energy += v * v;
    }
  }
  let power = Math.sqrt(energy / (channels.length * length));
  if (!Number.isFinite(power) || power < 0.000125) power = 0.000125;
  const scale = (1 / power) * Math.pow(10, -58 * 0.05) * (44100 / sampleRate);
  for (const ch of channels) {
    for (let i = 0; i < length; i++) ch[i] *= scale;
  }
  return channels;
}

function nextPow2(n: number) {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/** In-place iterative radix-2 FFT. `inverse` also divides by n. */
function fft(re: Float64Array, im: Float64Array, inverse: boolean) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * curRe - im[i + j + half] * curIm;
        const vIm = re[i + j + half] * curIm + im[i + j + half] * curRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nRe;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

/** FFT overlap-add convolution; the result has the same length as `signal` (tail is cut). */
export function convolve(signal: Float32Array, impulse: Float32Array): Float32Array {
  const out = new Float32Array(signal.length);
  const m = impulse.length;
  const size = nextPow2(Math.max(2 * m, 1 << 14));
  const block = size - m + 1;

  const hRe = new Float64Array(size);
  const hIm = new Float64Array(size);
  for (let i = 0; i < m; i++) hRe[i] = impulse[i];
  fft(hRe, hIm, false);

  const xRe = new Float64Array(size);
  const xIm = new Float64Array(size);
  for (let start = 0; start < signal.length; start += block) {
    const end = Math.min(signal.length, start + block);
    xRe.fill(0);
    xIm.fill(0);
    let silent = true;
    for (let i = start; i < end; i++) {
      const v = signal[i];
      xRe[i - start] = v;
      if (v !== 0) silent = false;
    }
    if (silent) continue;
    fft(xRe, xIm, false);
    for (let i = 0; i < size; i++) {
      const re = xRe[i] * hRe[i] - xIm[i] * hIm[i];
      const im = xRe[i] * hIm[i] + xIm[i] * hRe[i];
      xRe[i] = re;
      xIm[i] = im;
    }
    fft(xRe, xIm, true);
    const last = Math.min(signal.length, start + size);
    for (let i = start; i < last; i++) out[i] += xRe[i - start];
  }
  return out;
}

/** Convolve a stereo bus with the shared reverb impulse (L with IR[0], R with IR[1]). */
export function applyReverb(bus: PcmBuffer): PcmBuffer {
  const impulse = makeReverbImpulse(bus.sampleRate);
  const channels = bus.channels.map((ch, idx) => convolve(ch, impulse[Math.min(idx, impulse.length - 1)]));
  return { channels, sampleRate: bus.sampleRate, length: bus.length };
}

// --- Delay -----------------------------------------------------------------

/**
 * Feedback delay: d[n] = x[n - D] + feedback * d[n - D], output = d * wet.
 * Returns the wet signal only (to be added to the master mix).
 */
export function applyDelay(bus: PcmBuffer): PcmBuffer {
  const d = Math.max(1, Math.round(DELAY_SECONDS * bus.sampleRate));
  const channels = bus.channels.map((input) => {
    const delayed = new Float32Array(input.length);
    const wet = new Float32Array(input.length);
    for (let n = d; n < input.length; n++) {
      const v = input[n - d] + DELAY_FEEDBACK * delayed[n - d];
      delayed[n] = v;
      wet[n] = v * DELAY_WET;
    }
    return wet;
  });
  return { channels, sampleRate: bus.sampleRate, length: bus.length };
}
