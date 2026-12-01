import { describe, expect, it } from "vitest";
import { midiClipBarCount, waveformBucketCount } from "./waveform";

describe("waveformBucketCount", () => {
  it("uses one bucket per pixel in HQ mode, clamped to 16..512", () => {
    expect(waveformBucketCount(200, true)).toBe(200);
    expect(waveformBucketCount(3, true)).toBe(16);
    expect(waveformBucketCount(5000, true)).toBe(512);
  });

  it("uses half the resolution in low quality, clamped to 8..256", () => {
    expect(waveformBucketCount(200, false)).toBe(100);
    expect(waveformBucketCount(3, false)).toBe(8);
    expect(waveformBucketCount(5000, false)).toBe(256);
  });

  it("is always cheaper with HQ off", () => {
    for (const w of [1, 40, 300, 2000]) {
      expect(waveformBucketCount(w, false)).toBeLessThanOrEqual(waveformBucketCount(w, true));
    }
  });

  it("copes with zero or negative widths", () => {
    expect(waveformBucketCount(0, true)).toBe(16);
    expect(waveformBucketCount(-50, false)).toBe(8);
  });
});

describe("midiClipBarCount", () => {
  it("scales with width inside its bounds", () => {
    expect(midiClipBarCount(150, true)).toBe(50);
    expect(midiClipBarCount(1, true)).toBe(32);
    expect(midiClipBarCount(9999, true)).toBe(64);
    expect(midiClipBarCount(120, false)).toBe(20);
    expect(midiClipBarCount(1, false)).toBe(16);
  });
});
