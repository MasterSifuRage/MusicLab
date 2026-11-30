import { query } from "../db/pool.js";
import type { AssetRow } from "../types.js";
import { decodeAudioFile } from "./wavIo.js";
import {
  applyMasterGain,
  createPcm,
  limiter,
  mixInto,
  normalizeToStereo,
  resampleMono,
  DEFAULT_SAMPLE_RATE,
  type PcmBuffer,
} from "./pcm.js";
import { getSampleBuffer, renderMidiNote } from "./synthServer.js";
import { applyDelay, applyPeakingEq, applyReverb, DELAY_TAIL_SECONDS } from "./fx.js";

interface MidiNote {
  id: string;
  pitch: number;
  start: number;
  duration: number;
  velocity: number;
}

interface Clip {
  id: string;
  assetId?: string;
  sampleId?: string;
  start: number;
  duration: number;
  offset?: number;
  type: "audio" | "midi";
  notes?: MidiNote[];
}

interface Track {
  id: string;
  volume: number;
  pan: number;
  muted: boolean;
  solo: boolean;
  eq?: boolean;
  /** Reverb send, 0..100 */
  reverb?: number;
  /** Delay send, 0..100 */
  delay?: number;
  clips: Clip[];
}

interface ProjectState {
  bpm: number;
  masterVolume: number;
  tracks: Track[];
}

function computeLengthBeats(state: ProjectState): number {
  let max = 0;
  for (const t of state.tracks) {
    for (const c of t.clips) max = Math.max(max, c.start + c.duration);
  }
  return Math.max(16, Math.ceil(max));
}

function trackGain(track: Track, anySolo: boolean): number {
  if (track.muted) return 0;
  if (anySolo && !track.solo) return 0;
  return track.volume / 100;
}

async function loadClipBuffer(
  clip: Clip,
  assetMap: Map<string, AssetRow>
): Promise<PcmBuffer | null> {
  if (clip.sampleId) return getSampleBuffer(clip.sampleId);
  if (!clip.assetId) return null;
  const asset = assetMap.get(clip.assetId);
  if (!asset) return null;
  try {
    const buf = await decodeAudioFile(asset.file_path, asset.format);
    return normalizeToStereo(buf);
  } catch {
    return null;
  }
}

function resampleToDefault(buf: PcmBuffer): PcmBuffer {
  if (buf.sampleRate === DEFAULT_SAMPLE_RATE) return buf;
  const channels = buf.channels.map((ch) => resampleMono(ch, buf.sampleRate, DEFAULT_SAMPLE_RATE));
  return { channels, sampleRate: DEFAULT_SAMPLE_RATE, length: channels[0].length };
}

export async function renderProjectToWav(
  state: ProjectState,
  ownerId: string,
  onProgress?: (pct: number) => void
): Promise<PcmBuffer> {
  const bpm = state.bpm || 120;
  const spb = 60 / bpm;
  const lengthBeats = computeLengthBeats(state);
  // Same tail rule as the browser export: extra room when any track uses the delay.
  const usesDelay = state.tracks.some((t) => (t.delay ?? 0) > 0);
  const tail = 2.5 + (usesDelay ? DELAY_TAIL_SECONDS : 0);
  const totalSeconds = lengthBeats * spb + tail;
  const output = createPcm(totalSeconds, 2, DEFAULT_SAMPLE_RATE);
  const anySolo = state.tracks.some((t) => t.solo);
  // Shared send buses (mirror the single convolver / delay in the browser engine).
  let reverbBus: PcmBuffer | null = null;
  let delayBus: PcmBuffer | null = null;

  const assetIds = new Set<string>();
  for (const track of state.tracks) {
    for (const clip of track.clips) {
      if (clip.assetId) assetIds.add(clip.assetId);
    }
  }

  const assetMap = new Map<string, AssetRow>();
  if (assetIds.size > 0) {
    const { rows } = await query<AssetRow>(
      `SELECT * FROM assets WHERE owner_id = $1 AND id = ANY($2::text[])`,
      [ownerId, [...assetIds]]
    );
    for (const row of rows) assetMap.set(row.id, row);
  }

  const totalClips = state.tracks.reduce((n, t) => n + t.clips.length, 0) || 1;
  let done = 0;

  for (const track of state.tracks) {
    const gain = trackGain(track, anySolo);
    const pan = Math.max(-1, Math.min(1, track.pan / 50));

    // Muted / not-soloed tracks are silent (EQ and sends of silence are silence too).
    if (gain === 0) {
      done += track.clips.length;
      onProgress?.(Math.round((done / totalClips) * 90));
      continue;
    }

    const reverbSend = Math.max(0, Math.min(100, track.reverb ?? 0)) / 100;
    const delaySend = Math.max(0, Math.min(100, track.delay ?? 0)) / 100;
    const needsChain = Boolean(track.eq) || reverbSend > 0 || delaySend > 0;
    // FX tracks are rendered dry into their own buffer (before pan): volume -> EQ -> pan -> sends.
    const target = needsChain ? createPcm(totalSeconds, 2, DEFAULT_SAMPLE_RATE) : output;
    const clipPan = needsChain ? 0 : pan;

    for (const clip of track.clips) {
      const clipStartSample = Math.floor(clip.start * spb * DEFAULT_SAMPLE_RATE);

      if (clip.type === "midi" && clip.notes?.length) {
        for (const note of clip.notes) {
          const noteStart = clipStartSample + Math.floor(note.start * spb * DEFAULT_SAMPLE_RATE);
          const noteDur = note.duration * spb;
          const noteBuf = renderMidiNote(note.pitch, noteDur, note.velocity);
          mixInto(target, noteBuf, noteStart, gain, clipPan);
        }
      } else {
        let buf = await loadClipBuffer(clip, assetMap);
        if (!buf) {
          done++;
          onProgress?.(Math.round((done / totalClips) * 90));
          continue;
        }
        buf = resampleToDefault(buf);
        const offsetSamples = Math.floor((clip.offset ?? 0) * DEFAULT_SAMPLE_RATE);
        const playSamples = Math.min(
          Math.floor(clip.duration * spb * DEFAULT_SAMPLE_RATE),
          buf.length - offsetSamples
        );
        if (playSamples <= 0) {
          done++;
          continue;
        }
        const slice: PcmBuffer = {
          channels: buf.channels.map((ch) => ch.subarray(offsetSamples, offsetSamples + playSamples)),
          sampleRate: DEFAULT_SAMPLE_RATE,
          length: playSamples,
        };
        mixInto(target, slice, clipStartSample, gain, clipPan);
      }
      done++;
      onProgress?.(Math.round((done / totalClips) * 90));
    }

    if (needsChain) {
      if (track.eq) applyPeakingEq(target.channels, DEFAULT_SAMPLE_RATE);
      // Dry signal, then the post-pan sends feeding the shared reverb / delay buses.
      mixInto(output, target, 0, 1, pan);
      if (reverbSend > 0) {
        reverbBus ??= createPcm(totalSeconds, 2, DEFAULT_SAMPLE_RATE);
        mixInto(reverbBus, target, 0, reverbSend, pan);
      }
      if (delaySend > 0) {
        delayBus ??= createPcm(totalSeconds, 2, DEFAULT_SAMPLE_RATE);
        mixInto(delayBus, target, 0, delaySend, pan);
      }
    }
  }

  if (reverbBus) mixInto(output, applyReverb(reverbBus), 0, 1, 0);
  onProgress?.(95);
  if (delayBus) mixInto(output, applyDelay(delayBus), 0, 1, 0);

  applyMasterGain(output, (state.masterVolume ?? 90) / 100);
  limiter(output);
  onProgress?.(100);
  return output;
}
