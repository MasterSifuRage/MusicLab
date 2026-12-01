import { describe, expect, it } from "vitest";
import { ADD_TRACK_CHOICES, panelForNewTrack } from "./addTrackMenu";

describe("add track menu", () => {
  it("enables only the track types the editor can create", () => {
    const enabled = ADD_TRACK_CHOICES.filter((c) => c.trackType).map((c) => c.id);
    expect(enabled).toEqual(["audio", "synth", "drum"]);
  });

  it("opens effects for audio and the piano roll for midi tracks", () => {
    expect(panelForNewTrack("audio")).toBe("effects");
    expect(panelForNewTrack("synth")).toBe("midi");
    expect(panelForNewTrack("drum")).toBe("midi");
  });
});
