// Microphone capture for the editor's Record button.
//
// MediaRecorder gives us a compressed blob (webm/opus on Chrome, mp4 on Safari). We decode it and
// re-encode as 16-bit WAV so the take is stored and rendered like any other uploaded asset
// (the server and the offline library both accept WAV).

import { audioBufferToWav } from "./wav";

export type RecordErrorCode =
  | "unsupported" // no mic API (old browser or page not served over https/localhost)
  | "denied" // user blocked microphone access
  | "no-device" // no microphone found
  | "no-track" // no armed audio track
  | "read-only" // viewer in a shared project
  | "empty" // nothing was captured
  | "failed" // recorder / decoding error
  | "save-failed"; // upload or storage quota error

export class RecordError extends Error {
  constructor(public code: RecordErrorCode, message?: string) {
    super(message ?? code);
    this.name = "RecordError";
  }
}

export function micSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof MediaRecorder !== "undefined"
  );
}

export class MicRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];

  /** Ask for the microphone. Separate from `begin()` so the permission prompt doesn't eat into the take. */
  async open(): Promise<void> {
    if (!micSupported()) throw new RecordError("unsupported");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const name = (err as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") throw new RecordError("denied");
      if (name === "NotFoundError" || name === "OverconstrainedError") throw new RecordError("no-device");
      throw new RecordError("failed", (err as Error)?.message);
    }
  }

  begin(): void {
    if (!this.stream) throw new RecordError("failed", "Microphone is not open");
    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.recorder.start();
  }

  /** Stop capturing and return what was recorded. Always releases the microphone. */
  stop(): Promise<Blob> {
    const rec = this.recorder;
    return new Promise((resolve, reject) => {
      if (!rec || rec.state === "inactive") {
        this.release();
        resolve(new Blob(this.chunks, { type: rec?.mimeType || "audio/webm" }));
        return;
      }
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: rec.mimeType || "audio/webm" });
        this.release();
        resolve(blob);
      };
      rec.onerror = () => {
        this.release();
        reject(new RecordError("failed"));
      };
      rec.stop();
    });
  }

  /** Drop the take and free the microphone (used when leaving the editor). */
  cancel(): void {
    try {
      if (this.recorder && this.recorder.state !== "inactive") {
        this.recorder.onstop = null;
        this.recorder.stop();
      }
    } catch {
      /* already stopped */
    }
    this.chunks = [];
    this.release();
  }

  private release() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recorder = null;
  }
}

export interface EncodedTake {
  file: File;
  /** The WAV bytes, ready to hand to the audio engine without re-downloading. */
  data: ArrayBuffer;
  /** Length in seconds. */
  duration: number;
}

/** Decode a recorded blob and wrap it as a WAV file. */
export async function encodeTake(blob: Blob, fileName: string): Promise<EncodedTake> {
  if (blob.size === 0) throw new RecordError("empty");
  const Ctor = window.AudioContext || (window as any).webkitAudioContext;
  const ctx: AudioContext = new Ctor();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (decoded.duration < 0.1) throw new RecordError("empty");
    const wav = audioBufferToWav(decoded);
    return {
      file: new File([wav], fileName, { type: "audio/wav" }),
      data: await wav.arrayBuffer(),
      duration: decoded.duration,
    };
  } catch (err) {
    if (err instanceof RecordError) throw err;
    throw new RecordError("failed", (err as Error)?.message);
  } finally {
    void ctx.close();
  }
}
