import { beforeEach, describe, expect, it, vi } from "vitest";

// The store pulls in audio + network modules; only pure state logic is under test here.
vi.mock("../audio/AudioEngine", () => ({
  audioEngine: {
    stop: vi.fn(),
    applyMix: vi.fn(),
    ensureLoaded: vi.fn(async () => {}),
  },
}));
vi.mock("../audio/synth", () => ({ SAMPLE_BY_ID: {} }));
vi.mock("../audio/midiIo", () => ({ importMidiFile: vi.fn() }));
vi.mock("../services/assets", () => ({ assetService: { getBlob: vi.fn() } }));
vi.mock("../services/projects", () => ({ projectService: {}, makeTrack: vi.fn() }));
vi.mock("../services/collab", () => ({
  collabClient: { connected: false, sendPatch: vi.fn() },
}));

import { useEditorStore } from "./editorStore";
import type { Clip, MidiNote, Project, Track } from "../types";

function note(id: string, start: number, duration = 1): MidiNote {
  return { id, pitch: 60, start, duration, velocity: 100 };
}

function midiClip(id: string, start: number, duration: number, notes: MidiNote[] = []): Clip {
  return { id, name: id, type: "midi", start, duration, notes };
}

function audioClip(id: string, start: number, duration: number, assetId: string): Clip {
  return { id, name: id, type: "audio", start, duration, assetId, offset: 0 };
}

function load(clips: Clip[], bpm = 120) {
  const track: Track = {
    id: "t1", name: "Track", type: "midi", color: "#fff", volume: 80, pan: 0,
    muted: false, solo: false, armed: false, clips, eq: false, reverb: 0, delay: 0,
  };
  const project: Project = {
    id: "p1", ownerId: "u1", name: "Test", coverColor: "#000", status: "Private",
    createdAt: "", updatedAt: "",
    state: { bpm, timeSig: [4, 4], masterVolume: 80, tracks: [track] },
  };
  useEditorStore.setState({
    project, dirty: false, undoStack: [], redoStack: [], selectedTrackId: "t1", selectedClipId: null,
  });
}

const clips = () => useEditorStore.getState().project!.state.tracks[0].clips;

beforeEach(() => load([]));

describe("splitClip", () => {
  it("cuts a MIDI clip in two and re-bases the notes of the right half", () => {
    load([midiClip("c1", 0, 8, [note("a", 0), note("b", 3), note("c", 6)])]);
    useEditorStore.getState().splitClip("t1", "c1", 4);

    const [left, right] = clips();
    expect(left).toMatchObject({ id: "c1", start: 0, duration: 4 });
    expect(right).toMatchObject({ start: 4, duration: 4 });
    expect(right.id).not.toBe("c1");
    expect(left.notes!.map((n) => n.start)).toEqual([0, 3]);
    expect(right.notes!.map((n) => n.start)).toEqual([2]); // beat 6 -> 2 beats into the right clip
    expect(new Set([...left.notes!, ...right.notes!].map((n) => n.id)).size).toBe(3);
  });

  it("advances the source offset of an audio clip by the cut length in seconds", () => {
    load([audioClip("c1", 0, 8, "asset1")], 120); // 120 bpm -> 0.5 s per beat
    useEditorStore.getState().splitClip("t1", "c1", 4);
    expect(clips()[1].offset).toBeCloseTo(2);
  });

  it("ignores cut points outside the clip", () => {
    load([midiClip("c1", 2, 4)]);
    useEditorStore.getState().splitClip("t1", "c1", 2);
    useEditorStore.getState().splitClip("t1", "c1", 6);
    useEditorStore.getState().splitClip("t1", "c1", 10);
    expect(clips()).toHaveLength(1);
  });

  it("can be undone", () => {
    load([midiClip("c1", 0, 8)]);
    useEditorStore.getState().splitClip("t1", "c1", 4);
    expect(clips()).toHaveLength(2);
    useEditorStore.getState().undo();
    expect(clips()).toHaveLength(1);
    expect(clips()[0].duration).toBe(8);
  });
});

describe("joinClip", () => {
  it("merges adjacent MIDI clips back together, keeping every note in place", () => {
    load([midiClip("c1", 0, 8, [note("a", 0), note("b", 6)])]);
    useEditorStore.getState().splitClip("t1", "c1", 4);
    const rightId = clips()[1].id;
    useEditorStore.getState().joinClip("t1", rightId);

    expect(clips()).toHaveLength(1);
    const merged = clips()[0];
    expect(merged).toMatchObject({ start: 0, duration: 8 });
    expect(merged.notes!.map((n) => n.start).sort((x, y) => x - y)).toEqual([0, 6]);
    expect(useEditorStore.getState().selectedClipId).toBe(merged.id);
  });

  it("does not merge clips with a gap between them", () => {
    load([midiClip("c1", 0, 4), midiClip("c2", 5, 4)]);
    useEditorStore.getState().joinClip("t1", "c1");
    expect(clips()).toHaveLength(2);
  });

  it("merges audio clips only when they share the same source", () => {
    load([audioClip("c1", 0, 4, "assetA"), audioClip("c2", 4, 4, "assetB")]);
    useEditorStore.getState().joinClip("t1", "c1");
    expect(clips()).toHaveLength(2);

    load([audioClip("c1", 0, 4, "assetA"), audioClip("c2", 4, 4, "assetA")]);
    useEditorStore.getState().joinClip("t1", "c1");
    expect(clips()).toHaveLength(1);
    expect(clips()[0].duration).toBe(8);
  });
});
