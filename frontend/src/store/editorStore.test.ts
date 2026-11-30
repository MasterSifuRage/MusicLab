import { beforeEach, describe, expect, it, vi } from "vitest";

// The store pulls in audio + network modules; only pure state logic is under test here.
const rec = vi.hoisted(() => ({
  openError: null as Error | null,
  began: 0,
  cancelled: 0,
}));

vi.mock("../audio/AudioEngine", () => ({
  audioEngine: {
    stop: vi.fn(),
    pause: vi.fn(() => 0),
    play: vi.fn(async () => {}),
    applyMix: vi.fn(),
    setMetronome: vi.fn(),
    getPositionBeats: vi.fn(() => 0),
    loadAsset: vi.fn(async () => ({})),
    lengthInBeats: 16,
    ensureLoaded: vi.fn(async () => {}),
  },
}));
vi.mock("../audio/recorder", async () => {
  const actual = await vi.importActual<typeof import("../audio/recorder")>("../audio/recorder");
  return {
    ...actual, // keep the real RecordError
    MicRecorder: class {
      async open() {
        if (rec.openError) throw rec.openError;
      }
      begin() {
        rec.began++;
      }
      async stop() {
        return new Blob(["x"]);
      }
      cancel() {
        rec.cancelled++;
      }
    },
    encodeTake: vi.fn(async (_blob: Blob, name: string) => ({
      file: new File(["x"], name),
      data: new ArrayBuffer(8),
      duration: 4,
    })),
  };
});
vi.mock("../audio/synth", () => ({ SAMPLE_BY_ID: {} }));
vi.mock("../audio/midiIo", () => ({ importMidiFile: vi.fn() }));
vi.mock("../services/assets", () => ({ assetService: { getBlob: vi.fn(), upload: vi.fn() } }));
vi.mock("../services/projects", () => ({ projectService: {}, makeTrack: vi.fn() }));
vi.mock("../services/collab", () => ({
  collabClient: { connected: false, sendPatch: vi.fn(), sendCursor: vi.fn() },
}));
// The transport loop uses rAF; the tests drive state directly, so a no-op is enough.
vi.stubGlobal("requestAnimationFrame", () => 1);
vi.stubGlobal("cancelAnimationFrame", () => undefined);

import { useEditorStore } from "./editorStore";
import { useCollabStore } from "./collabStore";
import { RecordError } from "../audio/recorder";
import { assetService } from "../services/assets";
import type { Asset, Clip, MidiNote, Project, Track } from "../types";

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


function track(id: string, type: Track["type"], armed = false): Track {
  return {
    id, name: id, type, color: "#fff", volume: 80, pan: 0, muted: false, solo: false,
    armed, clips: [], eq: false, reverb: 0, delay: 0,
  };
}

function loadTracks(tracks: Track[], bpm = 120, positionBeats = 0) {
  useEditorStore.setState({
    project: {
      id: "p1", ownerId: "u1", name: "Test", coverColor: "#000", status: "Private",
      createdAt: "", updatedAt: "",
      state: { bpm, timeSig: [4, 4], masterVolume: 80, tracks },
    },
    dirty: false, undoStack: [], redoStack: [], selectedTrackId: tracks[0]?.id ?? null,
    selectedClipId: null, recording: false, recordEvent: null, positionBeats, isPlaying: false,
  });
}

const trackById = (id: string) => useEditorStore.getState().project!.state.tracks.find((t) => t.id === id)!;
const lastEvent = () => useEditorStore.getState().recordEvent;

describe("arming tracks (R button)", () => {
  it("arms audio tracks one at a time", () => {
    loadTracks([track("a1", "audio"), track("a2", "audio")]);
    useEditorStore.getState().toggleArm("a1");
    expect(trackById("a1").armed).toBe(true);

    useEditorStore.getState().toggleArm("a2");
    expect(trackById("a2").armed).toBe(true);
    expect(trackById("a1").armed).toBe(false); // single microphone input

    useEditorStore.getState().toggleArm("a2");
    expect(trackById("a2").armed).toBe(false);
  });

  it("refuses to arm MIDI/drum tracks", () => {
    loadTracks([track("m1", "synth"), track("d1", "drum")]);
    useEditorStore.getState().toggleArm("m1");
    useEditorStore.getState().toggleArm("d1");
    expect(trackById("m1").armed).toBe(false);
    expect(trackById("d1").armed).toBe(false);
  });
});

describe("recording", () => {
  const asset: Asset = {
    id: "a_rec", ownerId: "u1", name: "Recording a1 12-00-00.wav", duration: 4, bpm: null,
    format: "WAV", size: 8, uploaded: "", source: "upload",
  };

  beforeEach(() => {
    rec.openError = null;
    rec.began = 0;
    rec.cancelled = 0;
    useCollabStore.getState().reset();
    vi.mocked(assetService.upload).mockReset().mockResolvedValue(asset);
  });

  it("asks for an armed audio track first", async () => {
    loadTracks([track("a1", "audio")]);
    await useEditorStore.getState().startRecording("u1");
    expect(lastEvent()).toMatchObject({ kind: "error", code: "no-track" });
    expect(useEditorStore.getState().recording).toBe(false);
    expect(rec.began).toBe(0);
  });

  it("reports microphone errors without starting", async () => {
    loadTracks([track("a1", "audio", true)]);
    rec.openError = new RecordError("denied");
    await useEditorStore.getState().startRecording("u1");
    expect(lastEvent()).toMatchObject({ kind: "error", code: "denied" });
    expect(useEditorStore.getState().recording).toBe(false);
  });

  it("is blocked for viewers", async () => {
    loadTracks([track("a1", "audio", true)]);
    useCollabStore.getState().setMyRole("viewer");
    await useEditorStore.getState().startRecording("u1");
    expect(lastEvent()).toMatchObject({ kind: "error", code: "read-only" });
  });

  it("records from the playhead and drops the take on the armed track", async () => {
    loadTracks([track("a1", "audio", true)], 120, 2);
    await useEditorStore.getState().startRecording("u1");
    expect(useEditorStore.getState()).toMatchObject({ recording: true, recordTrackId: "a1", recordStartBeat: 2 });
    expect(rec.began).toBe(1);

    await useEditorStore.getState().stopRecording();
    const state = useEditorStore.getState();
    expect(state.recording).toBe(false);
    expect(assetService.upload).toHaveBeenCalledWith("u1", expect.any(File));

    const [clip] = trackById("a1").clips;
    // 4 s at 120 bpm = 8 beats, placed exactly where recording began (no rounding)
    expect(clip).toMatchObject({ type: "audio", assetId: "a_rec", start: 2, duration: 8, offset: 0 });
    expect(clip.name).toBe("Recording a1 12-00-00");
    expect(state.selectedClipId).toBe(clip.id);
    expect(state.positionBeats).toBe(10);
    expect(lastEvent()).toEqual({ kind: "saved", name: "Recording a1 12-00-00" });

    state.undo();
    expect(trackById("a1").clips).toHaveLength(0);
  });

  it("finishes the take when the transport is paused or stopped", async () => {
    loadTracks([track("a1", "audio", true)]);
    await useEditorStore.getState().startRecording("u1");
    useEditorStore.getState().pause();
    await vi.waitFor(() => expect(trackById("a1").clips).toHaveLength(1));
    expect(useEditorStore.getState().recording).toBe(false);
  });

  it("ignores seeking while recording", async () => {
    loadTracks([track("a1", "audio", true)], 120, 1);
    await useEditorStore.getState().startRecording("u1");
    useEditorStore.getState().seek(30);
    expect(useEditorStore.getState().positionBeats).toBe(1);
    await useEditorStore.getState().stopRecording();
  });

  it("keeps the project unchanged and reports an error when saving fails", async () => {
    loadTracks([track("a1", "audio", true)]);
    vi.mocked(assetService.upload).mockRejectedValue(new Error("Storage quota exceeded (500 MB limit)."));
    await useEditorStore.getState().startRecording("u1");
    await useEditorStore.getState().stopRecording();
    expect(trackById("a1").clips).toHaveLength(0);
    expect(lastEvent()).toMatchObject({ kind: "error", code: "save-failed", message: expect.stringContaining("quota") });
  });

  it("drops the take without saving when the editor is left", async () => {
    loadTracks([track("a1", "audio", true)]);
    await useEditorStore.getState().startRecording("u1");
    useEditorStore.getState().cancelRecording();
    expect(rec.cancelled).toBe(1);
    expect(useEditorStore.getState().recording).toBe(false);
    expect(assetService.upload).not.toHaveBeenCalled();
    expect(trackById("a1").clips).toHaveLength(0);
  });
});
