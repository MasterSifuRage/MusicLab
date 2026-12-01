import { describe, expect, it } from "vitest";
import { quantizeNotes, snapToGrid } from "./quantize";
import type { MidiNote } from "../types";

const note = (start: number, duration: number): MidiNote => ({
  id: "n", pitch: 60, start, duration, velocity: 100,
});

describe("snapToGrid", () => {
  it("rounds to the nearest division", () => {
    expect(snapToGrid(0.9, 1)).toBe(1);
    expect(snapToGrid(0.4, 0.5)).toBe(0.5);
    expect(snapToGrid(0.37, 0.25)).toBe(0.25);
    expect(snapToGrid(1.2, 0.125)).toBe(1.25);
  });
});

describe("quantizeNotes", () => {
  it("snaps starts and durations to the grid", () => {
    const [n] = quantizeNotes([note(0.9, 0.6)], 0.5, 16);
    expect(n.start).toBe(1);
    expect(n.duration).toBe(0.5);
  });

  it("never produces a note shorter than one grid step", () => {
    const [n] = quantizeNotes([note(2, 0.01)], 0.25, 16);
    expect(n.duration).toBe(0.25);
  });

  it("keeps notes inside the clip", () => {
    const [n] = quantizeNotes([note(7.9, 2)], 1, 8);
    expect(n.start + n.duration).toBeLessThanOrEqual(8);
  });

  it("preserves note identity and does not mutate the input", () => {
    const input = [note(0.9, 1)];
    const [n] = quantizeNotes(input, 1, 8);
    expect(n.id).toBe("n");
    expect(input[0].start).toBe(0.9);
  });
});
