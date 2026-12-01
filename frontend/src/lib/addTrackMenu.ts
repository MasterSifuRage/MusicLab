import type { TrackType } from "../types";

/** One row in the + Add Track menu. `trackType: null` is shown but does not create a track yet. */
export interface AddTrackChoice {
  id: "audio" | "synth" | "drum" | "sampler" | "guitar" | "bass";
  trackType: TrackType | null;
}

export const ADD_TRACK_CHOICES: AddTrackChoice[] = [
  { id: "audio", trackType: "audio" },
  { id: "synth", trackType: "synth" },
  { id: "drum", trackType: "drum" },
  { id: "sampler", trackType: null },
  { id: "guitar", trackType: null },
  { id: "bass", trackType: null },
];

/** Which bottom-panel tab opens after a track of this type is created. */
export function panelForNewTrack(type: TrackType): "effects" | "midi" {
  return type === "audio" ? "effects" : "midi";
}
