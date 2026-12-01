import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Resizable } from "re-resizable";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import {
  Play, Pause, SkipBack, SkipForward, Circle, Square, Save, ChevronLeft, Settings,
  Mic, Music, MonitorSpeaker, Drum, Search, Plus, Repeat, Download, AudioWaveform, Guitar,
  ChevronRight, Maximize2, ListMusic, Scissors, Clock, X, Menu, Trash2, Upload, Grid3x3,
} from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useEditorStore } from "../../store/editorStore";
import { useCollabStore } from "../../store/collabStore";
import { audioEngine } from "../../audio/AudioEngine";
import { assetService } from "../../services/assets";
import { projectService } from "../../services/projects";
import { renderService } from "../../services/render";
import { collabClient } from "../../services/collab";
import { SAMPLE_LIBRARY } from "../../audio/synth";
import { getSettings } from "../../lib/session";
import { waveformBucketCount, midiClipBarCount } from "../../lib/waveform";
import { exportClipToMidi, exportProjectMidi, downloadMidiBytes } from "../../audio/midiIo";
import { QUANTIZE_OPTIONS, type QuantizeGrid } from "../../audio/quantize";
import { ADD_TRACK_CHOICES, panelForNewTrack } from "../../lib/addTrackMenu";
import { PianoRoll } from "../components/PianoRoll";
import { CollabPanel } from "../components/CollabPanel";
import { ReportDialog } from "../components/ReportDialog";
import { MusicLabLogo } from "../components/MusicLabLogo";
import { useLocaleStore } from "../../store/localeStore";
import { t, tf, type I18nKey } from "../../lib/i18n";
import { reportService } from "../../services/reports";
import type { Asset, Clip, Track, TrackType } from "../../types";

const TRACK_H = 76; // px per track lane (headers and lanes share it so they stay aligned)
const RULER_H = 26;
const BARS = 32;

const GRID_OPTIONS: Record<string, number> = { "1/4": 1, "1/8": 0.5, "1/16": 0.25, Off: 0 };

function snap(value: number, div: number) {
  return div > 0 ? Math.round(value / div) * div : value;
}

const ADD_TRACK_ICONS = {
  audio: Mic,
  synth: Grid3x3,
  drum: Drum,
  sampler: AudioWaveform,
  guitar: Guitar,
  bass: Music,
} as const;

const ADD_TRACK_TINT = {
  audio: "bg-ml-danger/15 text-ml-danger-text",
  synth: "bg-ml-ok/15 text-ml-ok-text",
  drum: "bg-ml-warn/15 text-ml-warn-text",
  sampler: "bg-ml-purple/15 text-ml-purple-text",
  guitar: "bg-ml-accent/15 text-ml-accent-text",
  bass: "bg-ml-selected text-ml-accent-text",
} as const;

function trackIcon(type: TrackType) {
  switch (type) {
    case "drum": return <Drum className="w-3.5 h-3.5" />;
    case "synth": return <Music className="w-3.5 h-3.5" />;
    case "audio": return <Mic className="w-3.5 h-3.5" />;
    default: return <MonitorSpeaker className="w-3.5 h-3.5" />;
  }
}

// --- LCD + playhead (subscribe to live position) -------------------------

function LcdDisplay() {
  const positionBeats = useEditorStore((s) => s.positionBeats);
  const bpm = useEditorStore((s) => s.project?.state.bpm ?? 120);
  const sig = useEditorStore((s) => s.project?.state.timeSig ?? [4, 4]);
  const setBpm = useEditorStore((s) => s.setBpm);
  const locale = useLocaleStore((s) => s.locale);

  const spb = 60 / bpm;
  const seconds = positionBeats * spb;
  const mm = Math.floor(seconds / 60);
  const ss = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  const bpb = sig[0];
  const bar = Math.floor(positionBeats / bpb) + 1;
  const beat = Math.floor(positionBeats % bpb) + 1;
  const tick = Math.floor((positionBeats % 1) * 4) + 1;

  return (
    <div className="flex items-center gap-4 font-mono text-ml-fg-strong">
      <span className="text-[17px] tabular-nums tracking-tight" title={t(locale, "ed.lcd.time")}>
        {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}.{String(cs).padStart(2, "0")}
      </span>
      <span className="text-[13px] tabular-nums text-ml-fg-muted" title={t(locale, "ed.lcd.bars")}>
        {bar}.{beat}.{tick}
      </span>
      <label className="flex items-baseline gap-1" title={t(locale, "ed.lcd.tempo")}>
        <input
          type="number"
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
          className="bg-transparent text-ml-fg-strong text-[15px] w-11 text-center focus:outline-none"
        />
        <span className="text-[10px] text-ml-fg-subtle font-sans">BPM</span>
      </label>
      <span className="text-[13px] text-ml-fg-muted" title={t(locale, "ed.lcd.sig")}>{sig[0]}/{sig[1]}</span>
    </div>
  );
}

function Playhead({ pxPerBeat }: { pxPerBeat: number }) {
  const positionBeats = useEditorStore((s) => s.positionBeats);
  return (
    <div
      className="absolute top-0 bottom-0 w-px bg-white/90 z-20 pointer-events-none shadow-[0_0_6px_rgba(255,255,255,0.45)]"
      style={{ left: `${positionBeats * pxPerBeat}px` }}
    >
      <div className="absolute top-0 -translate-x-1/2 w-3 h-3 bg-white rounded-b-full" />
    </div>
  );
}

// --- meters (self-animating, no React state) -----------------------------

function Meter({ trackId, master = false, className }: { trackId?: string; master?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const level = master ? audioEngine.getMasterLevel() : trackId ? audioEngine.getTrackLevel(trackId) : 0;
      if (ref.current) ref.current.style.height = `${Math.min(100, level * 100)}%`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [trackId, master]);
  return (
    <div className={`bg-ml-sunken border border-ml-line rounded-full flex flex-col justify-end overflow-hidden ${className}`}>
      <div ref={ref} className="w-full bg-gradient-to-t from-green-500 via-yellow-400 to-red-500" style={{ height: "0%" }} />
    </div>
  );
}

// --- waveform / midi clip content ----------------------------------------

function ClipContent({
  clip,
  color,
  width,
  hqPreview,
}: {
  clip: Clip;
  color: string;
  width: number;
  hqPreview: boolean;
}) {
  if (clip.type === "audio") {
    const buckets = waveformBucketCount(width, hqPreview);
    const peaks = audioEngine.getClipPeaks(clip, buckets);
    if (peaks.length === 0) return null;
    const mid = 25;
    const path =
      "M 0 25 " +
      peaks.map((p, i) => `L ${(i / peaks.length) * 100} ${mid - p * 22}`).join(" ") +
      " " +
      peaks.map((p, i) => `L ${((peaks.length - i) / peaks.length) * 100} ${mid + peaks[peaks.length - 1 - i] * 22}`).join(" ");
    return (
      <svg className="w-full h-full opacity-90" preserveAspectRatio="none" viewBox="0 0 100 50">
        <path d={path} fill={color} stroke="none" opacity={hqPreview ? 0.92 : 0.85} />
      </svg>
    );
  }
  const bars = midiClipBarCount(width, hqPreview);
  const peaks = audioEngine.getClipPeaks(clip, bars);
  return (
    <div className="w-full h-full relative opacity-90">
      {peaks.map((p, i) => (
        <div
          key={i}
          className="absolute rounded-[1px]"
          style={{
            left: `${(i / peaks.length) * 100}%`,
            bottom: "10%",
            width: `${90 / peaks.length}%`,
            height: `${10 + p * 70}%`,
            backgroundColor: color,
          }}
        />
      ))}
    </div>
  );
}

// --- mixer fader ----------------------------------------------------------

function Fader({ value, onChange, color = "var(--ml-raised-hover)" }: { value: number; onChange: (v: number) => void; color?: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const setFromY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = 1 - (clientY - rect.top) / rect.height;
    onChange(Math.max(0, Math.min(100, Math.round(pct * 100))));
  };
  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    setFromY(e.clientY);
    const move = (ev: PointerEvent) => setFromY(ev.clientY);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return (
    <div ref={trackRef} onPointerDown={onPointerDown} className="flex-1 bg-ml-sunken rounded-full relative flex justify-center cursor-ns-resize">
      <div className="w-full h-3 border-y border-ml-fg-subtle absolute z-10 shadow-sm" style={{ bottom: `calc(${value}% - 6px)`, backgroundColor: color }} />
    </div>
  );
}

// --- main editor ----------------------------------------------------------

export function MusicEditor() {
  const navigate = useNavigate();
  const { projectId } = useParams();
  const user = useAuthStore((s) => s.user)!;

  // Subscribe granularly so the per-frame `positionBeats` (read by the Playhead
  // and LCD only) does not re-render the whole arranger during playback.
  const project = useEditorStore((s) => s.project);
  const loading = useEditorStore((s) => s.loading);
  const dirty = useEditorStore((s) => s.dirty);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const tool = useEditorStore((s) => s.tool);
  const metronomeOn = useEditorStore((s) => s.metronomeOn);
  const loopOn = useEditorStore((s) => s.loopOn);
  const recording = useEditorStore((s) => s.recording);
  const recordEvent = useEditorStore((s) => s.recordEvent);
  const selectedTrackId = useEditorStore((s) => s.selectedTrackId);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const pxPerBeat = useEditorStore((s) => s.pxPerBeat);
  const readOnly = useCollabStore((s) => s.readOnly);
  const remoteCursors = useCollabStore((s) => s.remoteCursors);

  const {
    loadProject, save, rename, play, pause, stop, seek, setMetronome, setLoop, setTool,
    addTrack, removeTrack, updateTrack, toggleMute, toggleSolo, toggleArm, selectTrack,
    setMasterVolume, addClipFromSample, addClipFromAsset, addMidiClip, updateClip, removeClip,
    splitClip, joinClip, selectClip, setClipNotes, setPxPerBeat, undo, redo, applyRemoteState,
    importMidiToClip, quantizeMidiClip, startRecording, stopRecording, cancelRecording, clearRecordEvent,
  } = useEditorStore.getState();

  const [showRightPanel, setShowRightPanel] = useState(true);
  const [bottomPanelTab, setBottomPanelTab] = useState<"mixer" | "effects" | "midi">("mixer");
  const locale = useLocaleStore((s) => s.locale);
  const [reportingProject, setReportingProject] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMode, setExportMode] = useState<"local" | "server">("local");
  const [renderProgress, setRenderProgress] = useState(0);
  const [grid, setGrid] = useState("1/4");
  const [search, setSearch] = useState("");
  const [assets, setAssets] = useState<Asset[]>([]);
  const menuRef = useRef<HTMLDivElement>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
  const midiImportRef = useRef<HTMLInputElement>(null);
  const [quantizeGrid, setQuantizeGrid] = useState<QuantizeGrid>(0.25);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [addMenuPos, setAddMenuPos] = useState<{ top: number; left: number } | null>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const addMenuPanelRef = useRef<HTMLDivElement>(null);
  const [hqPreview, setHqPreview] = useState(() => getSettings().hqPreview);

  useEffect(() => {
    const sync = () => setHqPreview(getSettings().hqPreview);
    window.addEventListener("musiclab-settings", sync);
    return () => window.removeEventListener("musiclab-settings", sync);
  }, []);

  useEffect(() => {
    loadProject(projectId, user.id);
    assetService.list(user.id).then(setAssets);
    return () => {
      cancelRecording();
      stop();
      collabClient.disconnect();
      useCollabStore.getState().reset();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, user.id]);

  // Recording outcomes (saved / errors) come from the store as events; show them as toasts.
  useEffect(() => {
    if (!recordEvent) return;
    const loc = useLocaleStore.getState().locale;
    if (recordEvent.kind === "saved") {
      toast.success(tf(loc, "ed.rec.saved", { name: recordEvent.name }));
      assetService.list(user.id).then(setAssets).catch(() => undefined);
    } else if (recordEvent.code === "save-failed" && recordEvent.message) {
      toast.error(`${t(loc, "ed.rec.err.save-failed")} ${recordEvent.message}`);
    } else {
      toast.error(t(loc, `ed.rec.err.${recordEvent.code}` as I18nKey));
    }
    clearRecordEvent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordEvent]);

  // Real-time collaboration (API mode)
  useEffect(() => {
    if (!project?.id || !renderService.isAvailable()) return;
    if (!project.id) return;

    collabClient.connect(project.id);
    const unsub = collabClient.onMessage((msg) => {
      if (msg.type === "welcome") {
        useCollabStore.getState().setConnected(true);
        useCollabStore.getState().setMyRole(msg.role as "owner" | "editor" | "viewer");
        useCollabStore.getState().setVersion(msg.version);
        applyRemoteState(msg.state, msg.version);
      } else if (msg.type === "presence") {
        useCollabStore.getState().setPresence(msg.users);
      } else if (msg.type === "state") {
        useCollabStore.getState().setRemoteState(msg.version, msg.state, msg.senderName);
        applyRemoteState(msg.state, msg.version);
        const loc = useLocaleStore.getState().locale;
        toast.info(tf(loc, "ed.toast.collabUpdated", { name: msg.senderName ?? t(loc, "ed.toast.collaborator") }));
      } else if (msg.type === "ack") {
        useCollabStore.getState().setVersion(msg.version);
      } else if (msg.type === "cursor") {
        useCollabStore.getState().setRemoteCursor(msg.userId, msg.username, msg.beat, msg.trackId);
      }
    });

    return () => {
      unsub();
      collabClient.disconnect();
    };
  }, [project?.id]);

  // Auto-scroll playhead during playback
  useEffect(() => {
    if (!isPlaying || !getSettings().autoScroll) return;
    const pos = useEditorStore.getState().positionBeats;
    const el = lanesRef.current;
    if (!el) return;
    const playheadX = pos * pxPerBeat;
    const margin = 120;
    if (playheadX > el.scrollLeft + el.clientWidth - margin) {
      el.scrollLeft = playheadX - el.clientWidth + margin;
    }
  });

  // close menus on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setActiveMenu(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (!addMenuOpen) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (addMenuRef.current?.contains(target) || addMenuPanelRef.current?.contains(target)) return;
      setAddMenuOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [addMenuOpen]);

  // keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT") return;
      if (readOnly) return;
      if (e.code === "Space") {
        e.preventDefault();
        isPlaying ? pause() : play();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedClipId && selectedTrackId) {
          e.preventDefault();
          removeClip(selectedTrackId, selectedClipId);
        }
      } else if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (useEditorStore.getState().recording) stopRecording();
        else startRecording(user.id);
      } else if (e.key.toLowerCase() === "v") setTool("select");
      else if (e.key.toLowerCase() === "c") setTool("cut");
      else if (e.key.toLowerCase() === "j" && selectedClipId && selectedTrackId) {
        e.preventDefault();
        joinClip(selectedTrackId, selectedClipId);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, readOnly, selectedClipId, selectedTrackId]);

  const openAddMenu = () => {
    if (addMenuOpen) {
      setAddMenuOpen(false);
      return;
    }
    const rect = addMenuRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuHeight = 380;
    let top = rect.bottom + 4;
    if (top + menuHeight > window.innerHeight - 8) top = Math.max(8, rect.top - menuHeight - 4);
    setAddMenuPos({ top, left: rect.left });
    setAddMenuOpen(true);
  };

  const createTrack = (type: TrackType) => {
    if (readOnly) return;
    addTrack(type);
    setBottomPanelTab(panelForNewTrack(type));
    setAddMenuOpen(false);
    setActiveMenu(null);
  };

  const handleSave = async () => {
    await save();
    toast.success(t(useLocaleStore.getState().locale, "ed.toast.saved"));
  };

  const handleExport = async () => {
    if (!project) return;
    setExporting(true);
    setRenderProgress(0);
    try {
      if (exportMode === "server" && renderService.isAvailable()) {
        await save();
        const job = await renderService.queue(project.id);
        const done = await renderService.pollUntilDone(job.id, (j) => setRenderProgress(j.progress));
        if (done.status === "failed") throw new Error(done.error ?? t(locale, "ed.toast.renderFailed"));
        await renderService.download(done.id, `${project.name || "mixdown"}.wav`);
        toast.success(t(locale, "ed.toast.serverDone"));
      } else {
        const blob = await audioEngine.renderToWav(project.state);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${project.name || "mixdown"}.wav`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(t(locale, "ed.toast.exported"));
      }
      setActiveModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t(locale, "ed.toast.exportFailed"));
    } finally {
      setExporting(false);
      setRenderProgress(0);
    }
  };

  const handlePublish = async () => {
    if (!project) return;
    try {
      if (project.status !== "Public") await projectService.togglePrivacy(project.id);
    } catch (err) {
      // e.g. 403 when a moderator has taken the project down
      toast.error(err instanceof Error ? err.message : t(locale, "ed.toast.publishFailed"));
      return;
    }
    await save();
    toast.success(t(locale, "ed.toast.published"));
    setActiveModal(null);
  };

  const beatFromClientX = (clientX: number) => {
    const el = lanesRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.max(0, (clientX - rect.left + el.scrollLeft) / pxPerBeat);
  };

  const onLaneDrop = (e: React.DragEvent, trackId: string) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData("application/x-musiclab");
    if (!raw) return;
    const data = JSON.parse(raw);
    const beat = snap(beatFromClientX(e.clientX), GRID_OPTIONS[grid] || 1);
    if (data.kind === "sample") addClipFromSample(trackId, data.id, beat);
    else if (data.kind === "asset") addClipFromAsset(trackId, data.id, data.name, data.durationBeats, beat);
  };

  const onClipPointerDown = (e: React.PointerEvent, track: Track, clip: Clip, mode: "move" | "left" | "right") => {
    if (readOnly) return;
    e.stopPropagation();
    selectClip(track.id, clip.id);
    if (tool === "cut" && mode === "move") {
      const beat = snap(beatFromClientX(e.clientX), GRID_OPTIONS[grid] || 0.25);
      splitClip(track.id, clip.id, beat);
      return;
    }
    const div = getSettings().snapToGrid ? GRID_OPTIONS[grid] || 0 : 0;
    const startX = e.clientX;
    const origStart = clip.start;
    const origDur = clip.duration;
    const origOffset = clip.offset ?? 0;
    const spb = 60 / (project?.state.bpm ?? 120);
    let rafPending = false;
    let lastEv: PointerEvent | null = null;

    const applyMove = () => {
      rafPending = false;
      if (!lastEv) return;
      const ev = lastEv;
      const deltaBeats = (ev.clientX - startX) / pxPerBeat;
      if (mode === "move") {
        updateClip(track.id, clip.id, { start: Math.max(0, snap(origStart + deltaBeats, div)) });
      } else if (mode === "right") {
        updateClip(track.id, clip.id, { duration: Math.max(0.25, snap(origDur + deltaBeats, div)) });
      } else {
        const newStart = Math.max(0, Math.min(origStart + origDur - 0.25, snap(origStart + deltaBeats, div)));
        const shift = newStart - origStart;
        updateClip(track.id, clip.id, { start: newStart, duration: origDur - shift, offset: origOffset + shift * spb });
      }
    };

    const move = (ev: PointerEvent) => {
      lastEv = ev;
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(applyMove);
      }
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      applyMove();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  if (loading || !project) {
    return (
      <div data-theme="dark" className="h-screen bg-ml-canvas flex items-center justify-center text-ml-fg-muted text-sm">
        {t(locale, "ed.loading")}
      </div>
    );
  }

  const tracks = project.state.tracks;
  const selectedTrack = tracks.find((t) => t.id === selectedTrackId) ?? null;
  const selectedClip =
    selectedTrack && selectedClipId
      ? selectedTrack.clips.find((c) => c.id === selectedClipId) ?? null
      : null;
  const isOwner = project.ownerId === user.id;
  const filteredSamples = SAMPLE_LIBRARY.filter((s) => s.name.toLowerCase().includes(search.toLowerCase()));
  const filteredAssets = assets.filter((a) => a.name.toLowerCase().includes(search.toLowerCase()));

  const menuItem = (label: string, shortcut: string, onClick?: () => void) => (
    <div onClick={() => { onClick?.(); setActiveMenu(null); }} className="px-4 py-1.5 hover:bg-ml-accent-soft hover:text-ml-accent-text cursor-pointer flex justify-between">
      <span>{label}</span>
      {shortcut && <span className="text-ml-fg-muted">{shortcut}</span>}
    </div>
  );

  return (
    // The studio is always dark (long sessions, waveform contrast); the rest of the app follows the theme choice.
    <div data-theme="dark" data-studio className="h-screen bg-ml-canvas flex flex-col text-ml-fg font-sans text-[12px] overflow-hidden select-none">
      {project.takedown && (
        <div className="min-h-5 py-0.5 px-2 bg-ml-danger/15 border-b border-ml-danger/40 text-ml-danger-text text-[10px] flex items-center justify-center text-center shrink-0">
          {t(locale, "editor.takedownBanner")}
          {project.takedown.reason ? ` (${project.takedown.reason})` : ""}
        </div>
      )}
      {readOnly && (
        <div className="h-5 bg-ml-warn-hover/20 border-b border-ml-warn-hover/40 text-ml-warn-text text-[10px] flex items-center justify-center shrink-0">
          {t(locale, "ed.viewOnly")}
        </div>
      )}
      {/* TOP MENU BAR */}
      <div ref={menuRef} className="h-11 bg-ml-sunken border-b border-ml-line flex items-center justify-between px-3 text-[12px] shrink-0 z-50">
        <div className="flex items-center gap-1 relative">
          <MusicLabLogo size={24} className="ml-0.5" />
          <span className="text-ml-fg-strong px-1.5 font-extrabold tracking-tight text-[14px]">MusicLab</span>
          <div className="w-px h-4 bg-ml-line mx-2" />
          {(["File", "Edit", "View", "Track", "Help"] as const).map((item) => (
            <div key={item} className="relative">
              <button
                className={`px-3 h-8 rounded-lg cursor-pointer transition-colors font-medium ${activeMenu === item.toLowerCase() ? "bg-ml-raised text-ml-fg-strong" : "text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover"} text-[12px]`}
                onClick={() => setActiveMenu(activeMenu === item.toLowerCase() ? null : item.toLowerCase())}
                onMouseEnter={() => activeMenu && setActiveMenu(item.toLowerCase())}
              >
                {t(locale, `ed.menu.${item.toLowerCase()}` as I18nKey)}
              </button>
              {activeMenu === item.toLowerCase() && (
                <div className="absolute top-full left-0 mt-1.5 w-60 bg-ml-surface border border-ml-line-strong rounded-xl shadow-ml-pop py-1.5 z-50 text-[12px] text-ml-fg overflow-hidden">
                  {item === "File" && (
                    <>
                      {menuItem(t(locale, "ed.m.newProject"), "Ctrl+N", () => navigate("/editor"))}
                      {menuItem(t(locale, "ed.m.backProjects"), "", () => navigate("/dashboard?tab=projects"))}
                      <div className="h-px bg-ml-line my-1" />
                      {menuItem(t(locale, "ed.m.save"), "Ctrl+S", handleSave)}
                      {menuItem(t(locale, "ed.m.export"), "", () => setActiveModal("export"))}
                    </>
                  )}
                  {item === "Edit" && (
                    <>
                      {menuItem(t(locale, "ed.m.deleteClip"), "Del", () => selectedClipId && selectedTrackId && removeClip(selectedTrackId, selectedClipId))}
                      <div className="h-px bg-ml-line my-1" />
                      {menuItem(t(locale, "ed.m.selectTool"), "V", () => setTool("select"))}
                      {menuItem(t(locale, "ed.m.cutTool"), "C", () => setTool("cut"))}
                      <div className="h-px bg-ml-line my-1" />
                      {menuItem(t(locale, "ed.m.joinClips"), "J", () => selectedClipId && selectedTrackId && joinClip(selectedTrackId, selectedClipId))}
                    </>
                  )}
                  {item === "View" && (
                    <>
                      {menuItem(t(locale, "ed.m.toggleBrowser"), "B", () => setShowRightPanel((v) => !v))}
                      {menuItem(t(locale, "ed.m.toggleMixer"), "M", () => setBottomPanelTab("mixer"))}
                    </>
                  )}
                  {item === "Track" && (
                    <>
                      {menuItem(t(locale, "ed.m.addAudio"), "", () => createTrack("audio"))}
                      {menuItem(t(locale, "ed.m.addMidi"), "", () => createTrack("synth"))}
                      {menuItem(t(locale, "ed.m.addDrum"), "", () => createTrack("drum"))}
                      <div className="h-px bg-ml-line my-1" />
                      {menuItem(t(locale, "ed.m.deleteTrack"), "", () => selectedTrackId && removeTrack(selectedTrackId))}
                    </>
                  )}
                  {item === "Help" && (
                    <>
                      {menuItem(t(locale, "ed.m.helpPlay"), "")}
                      {menuItem(t(locale, "ed.m.helpSave"), "")}
                      {menuItem(t(locale, "ed.m.helpUndo"), "")}
                      {menuItem(t(locale, "ed.m.helpDelete"), "")}
                      {menuItem(t(locale, "ed.m.helpJoin"), "")}
                      <div className="h-px bg-ml-line my-1" />
                      {!isOwner && reportService.isAvailable() &&
                        menuItem(t(locale, "report.menu.project"), "", () => setReportingProject(true))}
                      {menuItem(t(locale, "ed.m.about"), "")}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <CollabPanel projectId={project.id} isOwner={isOwner} />
          <button
            onClick={() => setMetronome(!metronomeOn)}
            className={`w-8 h-8 flex items-center justify-center rounded-full transition-colors ${metronomeOn ? "text-ml-accent-text bg-ml-accent/20" : "text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover"}`}
            title={t(locale, "ed.metronome")}
          >
            <Clock className="w-4 h-4" />
          </button>
          <button onClick={() => setActiveModal("settings")} className="w-8 h-8 flex items-center justify-center rounded-full transition-colors text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover" title={t(locale, "ed.projectSettings")}>
            <Settings className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-ml-line mx-1.5" />
          <button onClick={handleSave} className={`flex items-center gap-1.5 px-3.5 h-8 rounded-full transition-colors text-[12px] font-semibold ${dirty ? "bg-ml-accent text-white hover:bg-ml-accent-hover" : "bg-ml-raised text-ml-fg hover:bg-ml-raised-hover"}`}>
            <Save className="w-3.5 h-3.5" />
            {t(locale, dirty ? "ed.saveDirty" : "ed.saved")}
          </button>
          <button onClick={() => setActiveModal("export")} className="flex items-center gap-1.5 px-3.5 h-8 bg-ml-raised hover:bg-ml-raised-hover text-ml-fg rounded-full transition-colors text-[12px] font-semibold">
            <Download className="w-3.5 h-3.5" />
            {t(locale, "ed.export")}
          </button>
          <button onClick={() => setActiveModal("publish")} className="flex items-center gap-1.5 px-4 h-8 bg-ml-fg-strong hover:opacity-90 text-ml-canvas rounded-full transition-opacity text-[12px] font-bold">
            {t(locale, "ed.publish")}
          </button>
        </div>
      </div>

      {/* TRANSPORT */}
      <header className="h-16 bg-ml-surface border-b border-ml-line flex items-center px-3 shrink-0 z-10 gap-3 overflow-x-auto">
        <div className="flex items-center gap-1 shrink-0">
          <Link to="/dashboard?tab=projects" className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <input
            type="text"
            value={project.name}
            onChange={(e) => rename(e.target.value)}
            onBlur={save}
            className="bg-transparent text-ml-fg-strong font-bold text-[15px] tracking-tight focus:outline-none focus:bg-ml-sunken rounded-md px-1.5 py-1 w-40"
          />
        </div>

        <div className="flex items-center justify-center gap-3 shrink-0 mx-auto">
          <div className="flex bg-ml-sunken rounded-full p-0.5 shrink-0">
            <button onClick={() => setTool("select")} className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${tool === "select" ? "bg-ml-raised-hover text-ml-fg-strong" : "text-ml-fg-muted hover:text-ml-fg-strong"}`} title={t(locale, "ed.tool.select")}>
              <Menu className="w-4 h-4" />
            </button>
            <button onClick={() => setTool("cut")} className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${tool === "cut" ? "bg-ml-raised-hover text-ml-fg-strong" : "text-ml-fg-muted hover:text-ml-fg-strong"}`} title={t(locale, "ed.tool.cut")}>
              <Scissors className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => seek(0)} className="w-9 h-9 text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover rounded-full flex items-center justify-center transition-colors">
              <SkipBack className="w-[18px] h-[18px]" />
            </button>
            <button onClick={() => stop()} className="w-9 h-9 text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover rounded-full flex items-center justify-center transition-colors" title={t(locale, "ed.stop")}>
              <Square className="w-4 h-4 fill-current" />
            </button>
            <button
              onClick={() => (isPlaying ? pause() : play())}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${isPlaying ? "bg-ml-accent text-white hover:bg-ml-accent-hover" : "bg-ml-fg-strong text-ml-canvas hover:opacity-90"}`}
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 ml-0.5 fill-current" />}
            </button>
            <button
              onClick={() => (recording ? stopRecording() : startRecording(user.id))}
              disabled={readOnly}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed bg-ml-danger text-white hover:bg-ml-danger-hover ${recording ? "animate-pulse ring-4 ring-ml-danger/30" : ""}`}
              title={t(locale, recording ? "ed.rec.stop" : "ed.rec.start")}
              aria-pressed={recording}
            >
              <Circle className="w-3.5 h-3.5 fill-current" />
            </button>
            <button onClick={() => seek(audioEngine.lengthInBeats)} className="w-9 h-9 text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover rounded-full flex items-center justify-center transition-colors">
              <SkipForward className="w-[18px] h-[18px]" />
            </button>
            <button onClick={() => setLoop(!loopOn)} className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${loopOn ? "bg-ml-accent/20 text-ml-accent-text" : "text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover"}`} title={t(locale, "ed.loop")}>
              <Repeat className="w-4 h-4" />
            </button>
          </div>
          <LcdDisplay />
        </div>

        <div className="shrink-0 flex justify-end">
          <div className="text-[11px] text-ml-fg-muted bg-ml-sunken px-3 h-7 rounded-full flex items-center">
            {tf(locale, "ed.tracksCount", { n: tracks.length })}
          </div>
        </div>
      </header>

      {/* ARRANGER */}
      <div className="flex-1 flex overflow-hidden">
        {/* Track headers */}
        <Resizable
          defaultSize={{ width: 240, height: "100%" }}
          minWidth={180}
          maxWidth={350}
          enable={{ right: true }}
          className="bg-ml-surface border-r border-ml-line flex flex-col shrink-0 z-10 relative"
          handleClasses={{ right: "w-1 hover:bg-ml-accent transition-colors cursor-col-resize z-20 right-0 top-0 bottom-0 absolute" }}
        >
          <div ref={addMenuRef} className="relative z-30 h-8 border-b border-ml-line flex items-center px-2 bg-ml-canvas">
            <button
              type="button"
              disabled={readOnly}
              aria-haspopup="menu"
              aria-expanded={addMenuOpen}
              onClick={openAddMenu}
              className="flex items-center gap-1.5 text-[11px] text-ml-fg-muted hover:text-ml-fg-strong transition-colors w-full disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus className="w-3 h-3" />
              <span>{t(locale, "ed.addTrack")}</span>
            </button>
            {addMenuOpen && addMenuPos && createPortal(
              <div
                ref={addMenuPanelRef}
                role="menu"
                data-theme="dark"
                data-studio
                style={{ top: addMenuPos.top, left: addMenuPos.left }}
                className="fixed z-[80] w-72 max-h-[calc(100vh-16px)] overflow-y-auto rounded-xl border border-ml-line bg-ml-canvas py-1.5 shadow-ml-pop"
              >
                <p className="px-3 pt-1 pb-1.5 text-[13px] font-bold tracking-tight text-ml-fg-strong">{t(locale, "ed.addTrack.menuTitle")}</p>
                {ADD_TRACK_CHOICES.map((choice) => {
                  const Icon = ADD_TRACK_ICONS[choice.id];
                  const enabled = choice.trackType !== null && !readOnly;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      role="menuitem"
                      disabled={!enabled}
                      onClick={() => choice.trackType && createTrack(choice.trackType)}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 text-left hover:bg-ml-hover disabled:hover:bg-transparent disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${ADD_TRACK_TINT[choice.id]}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px] font-semibold text-ml-fg-strong truncate">{t(locale, `ed.addTrack.${choice.id}.title` as I18nKey)}</span>
                        <span className="block text-[11px] text-ml-fg-muted truncate">{t(locale, `ed.addTrack.${choice.id}.desc` as I18nKey)}</span>
                      </span>
                      {!choice.trackType && (
                        <span className="shrink-0 text-[10px] font-semibold text-ml-fg-subtle bg-ml-raised rounded-full px-2 py-0.5">{t(locale, "ed.addTrack.soon")}</span>
                      )}
                    </button>
                  );
                })}
              </div>,
              document.body
            )}
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar">
            {tracks.map((track) => (
              <div
                key={track.id}
                onClick={() => selectTrack(track.id)}
                className={`h-[64px] border-b border-ml-line flex flex-col justify-between p-1.5 pl-3 relative transition-colors cursor-pointer ${track.id === selectedTrackId ? "bg-ml-selected" : "bg-ml-surface hover:bg-ml-hover"}`}
              >
                <div className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full" style={{ backgroundColor: track.color }} />
                <div className="flex items-center justify-between ml-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="text-ml-fg-muted">{trackIcon(track.type)}</div>
                    <span className="text-[11px] font-medium text-ml-fg-strong truncate w-24">{track.name}</span>
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); removeTrack(track.id); }} className="text-ml-fg-subtle hover:text-ml-danger-text" title={t(locale, "ed.deleteTrack")}>
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex items-center justify-between ml-1.5 mt-1 gap-2">
                  <div className="flex gap-[1px]">
                    <button onClick={(e) => { e.stopPropagation(); toggleMute(track.id); }} className={`w-5 h-5 rounded-md flex items-center justify-center text-[9px] font-bold transition-colors ${track.muted ? "bg-ml-warn text-white" : "bg-ml-raised text-ml-fg-muted hover:bg-ml-raised-hover"}`}>M</button>
                    <button onClick={(e) => { e.stopPropagation(); toggleSolo(track.id); }} className={`w-5 h-5 rounded-md flex items-center justify-center text-[9px] font-bold transition-colors ${track.solo ? "bg-ml-ok text-white" : "bg-ml-raised text-ml-fg-muted hover:bg-ml-raised-hover"}`}>S</button>
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleArm(track.id); }}
                      disabled={track.type !== "audio" || recording}
                      title={t(locale, track.type !== "audio" ? "ed.arm.audioOnly" : "ed.arm")}
                      aria-pressed={track.armed}
                      className={`w-5 h-5 rounded-md flex items-center justify-center text-[9px] font-bold transition-colors disabled:cursor-not-allowed ${track.type !== "audio" ? "bg-ml-hover text-ml-fg-subtle" : track.armed ? `bg-ml-danger text-white ${recording ? "animate-pulse" : ""}` : "bg-ml-raised text-ml-fg-muted hover:bg-ml-raised-hover"}`}
                    >R</button>
                  </div>
                  <div className="flex-1 flex items-center gap-1.5 pr-1">
                    <input
                      type="range" min={0} max={100} value={track.volume}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => updateTrack(track.id, { volume: Number(e.target.value) })}
                      className="flex-1 h-1.5 accent-ml-accent cursor-pointer"
                    />
                    <div className="text-[9px] text-ml-fg-muted font-mono w-4 text-center">{track.pan === 0 ? "C" : track.pan > 0 ? "R" : "L"}</div>
                  </div>
                </div>
              </div>
            ))}
            {tracks.length === 0 && (
              <div className="p-4 text-center text-ml-fg-subtle text-[11px]">{t(locale, "ed.noTracks")}</div>
            )}
          </div>
        </Resizable>

        {/* Timeline & clips */}
        <div className="flex-1 flex flex-col relative overflow-hidden bg-ml-canvas">
          <div className="h-6 border-b border-ml-line bg-ml-surface flex items-center px-2 justify-between sticky top-0 z-10">
            <span className="text-[10px] text-ml-fg-subtle">{t(locale, tool === "cut" ? "ed.hint.cut" : "ed.hint.drag")}</span>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-ml-fg-muted">{t(locale, "ed.zoom")}</span>
              <input
                type="range"
                min={16}
                max={64}
                value={pxPerBeat}
                onChange={(e) => setPxPerBeat(Number(e.target.value))}
                className="w-16 accent-ml-accent"
              />
              <span className="text-[10px] text-ml-fg-muted">{t(locale, "ed.grid")}</span>
              <select value={grid} onChange={(e) => setGrid(e.target.value)} className="bg-ml-sunken border border-ml-line rounded-full text-[10px] text-ml-fg outline-none px-2 h-5">
                {Object.keys(GRID_OPTIONS).map((g) => <option key={g} value={g}>{g === "Off" ? t(locale, "ed.gridOff") : g}</option>)}
              </select>
            </div>
          </div>

          <div ref={lanesRef} className="flex-1 overflow-auto relative">
            {/* ruler */}
            <div
              className="h-5 border-b border-ml-line bg-ml-hover flex items-end sticky top-0 z-10 text-ml-fg-muted text-[9px] font-mono cursor-pointer"
              style={{ width: `${BARS * 4 * pxPerBeat}px` }}
              onClick={(e) => seek(snap(beatFromClientX(e.clientX), 1))}
            >
              {Array.from({ length: BARS }).map((_, i) => (
                <div key={i} className="flex-none border-l border-ml-raised-hover h-full flex flex-col justify-between" style={{ width: `${4 * pxPerBeat}px` }}>
                  <span className="pl-1 leading-none pt-[1px]">{i + 1}</span>
                </div>
              ))}
            </div>

            <div className="relative" style={{ width: `${BARS * 4 * pxPerBeat}px` }}>
              <Playhead pxPerBeat={pxPerBeat} />
              {Object.entries(remoteCursors).map(([userId, cursor]) => {
                if (userId === user.id) return null;
                const trackIndex = tracks.findIndex((t) => t.id === cursor.trackId);
                const laneTop = 20 + (trackIndex >= 0 ? trackIndex * 64 : 0);
                return (
                  <div
                    key={userId}
                    className="absolute z-30 pointer-events-none"
                    style={{ left: `${cursor.beat * pxPerBeat}px`, top: `${laneTop}px` }}
                  >
                    <div className="w-px h-14 bg-amber-400/90" />
                    <span className="block mt-0.5 text-[8px] font-medium bg-amber-400 text-black px-1 rounded whitespace-nowrap max-w-[72px] truncate">
                      {cursor.username}
                    </span>
                  </div>
                );
              })}
              <div
                className="studio-lane-grid absolute inset-0 pointer-events-none"
                style={{ backgroundSize: `${4 * pxPerBeat}px 100%, ${pxPerBeat}px 100%` }}
              />
              {tracks.map((track) => (
                <div
                  key={track.id}
                  className={`h-[64px] border-b border-ml-line relative ${track.id === selectedTrackId ? "bg-white/[0.03]" : ""}`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => onLaneDrop(e, track.id)}
                  onDoubleClick={(e) => {
                    if (readOnly) return;
                    if (track.type === "synth" || track.type === "drum") {
                      const beat = snap(beatFromClientX(e.clientX), GRID_OPTIONS[grid] || 1);
                      addMidiClip(track.id, beat, 4);
                      setBottomPanelTab("midi");
                    }
                  }}
                >
                  {track.clips.map((clip) => (
                    <div
                      key={clip.id}
                      onPointerDown={(e) => onClipPointerDown(e, track, clip, "move")}
                      className={`absolute top-1.5 bottom-1.5 rounded-[6px] overflow-hidden group hover:brightness-110 transition-[filter] ${tool === "cut" ? "cursor-text" : "cursor-grab"} ${clip.id === selectedClipId ? "ring-2 ring-white" : ""}`}
                      style={{
                        left: `${clip.start * pxPerBeat}px`,
                        width: `${clip.duration * pxPerBeat}px`,
                        backgroundColor: track.color,
                      }}
                    >
                      <div className="absolute inset-x-0 top-0 z-10 h-4 flex items-center px-2 text-[9px] font-semibold text-white truncate pointer-events-none">
                        {clip.name}
                      </div>
                      <div className="absolute inset-0 pt-3">
                        <ClipContent
                          clip={clip}
                          color="rgba(255,255,255,0.92)"
                          width={clip.duration * pxPerBeat}
                          hqPreview={hqPreview}
                        />
                      </div>
                      <div onPointerDown={(e) => onClipPointerDown(e, track, clip, "left")} className="absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-white/30 opacity-0 group-hover:opacity-100" />
                      <div onPointerDown={(e) => onClipPointerDown(e, track, clip, "right")} className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-white/30 opacity-0 group-hover:opacity-100" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Browser */}
        {showRightPanel && (
          <Resizable
            defaultSize={{ width: 240, height: "100%" }}
            minWidth={180}
            maxWidth={400}
            enable={{ left: true }}
            className="bg-ml-surface border-l border-ml-line flex flex-col shrink-0 z-10 relative"
            handleClasses={{ left: "w-1 hover:bg-ml-accent transition-colors cursor-col-resize z-20 left-0 top-0 bottom-0 absolute" }}
          >
            <div className="h-6 border-b border-ml-line flex items-center justify-between px-2 bg-ml-canvas">
              <span className="text-[11px] font-medium text-ml-fg flex items-center gap-1.5">
                <ListMusic className="w-3.5 h-3.5" />
                {t(locale, "ed.browser")}
              </span>
              <button onClick={() => setShowRightPanel(false)} className="text-ml-fg-muted hover:text-ml-fg-strong">
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-2 border-b border-ml-line">
              <div className="relative">
                <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-ml-fg-muted" />
                <input
                  type="text" value={search} onChange={(e) => setSearch(e.target.value)}
                  placeholder={t(locale, "ed.searchSamples")}
                  className="w-full bg-ml-sunken text-[11px] text-ml-fg rounded-full pl-7 pr-3 h-8 border border-ml-line focus:outline-none focus:border-ml-accent"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-1 space-y-[1px]">
              {filteredAssets.length > 0 && (
                <div className="px-2 py-1.5 text-[11px] font-semibold text-ml-fg-muted">{t(locale, "ed.myUploads")}</div>
              )}
              {filteredAssets.map((asset) => (
                <div
                  key={asset.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("application/x-musiclab", JSON.stringify({ kind: "asset", id: asset.id, name: asset.name, durationBeats: Math.max(1, Math.round(asset.duration * (project.state.bpm / 60))) }))}
                  className="flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-ml-hover group cursor-grab"
                >
                  <button onClick={() => audioEngine.previewAsset(asset.id).catch(async () => audioEngine.previewAsset(asset.id, await assetService.getBlob(asset.id)))} className="w-6 h-6 rounded-full bg-ml-raised flex items-center justify-center text-ml-fg-muted group-hover:text-ml-fg-strong shrink-0">
                    <Play className="w-2.5 h-2.5 ml-0.5" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] text-ml-fg-strong truncate leading-tight">{asset.name}</div>
                    <div className="text-[9px] text-ml-fg-muted">{asset.format}</div>
                  </div>
                </div>
              ))}

              <div className="px-2 py-1.5 text-[11px] font-semibold text-ml-fg-muted">{t(locale, "ed.samples")}</div>
              {filteredSamples.map((sample) => (
                <div
                  key={sample.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("application/x-musiclab", JSON.stringify({ kind: "sample", id: sample.id }))}
                  className="flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-ml-hover group cursor-grab"
                >
                  <button onClick={() => audioEngine.previewSample(sample.id)} className="w-6 h-6 rounded-full bg-ml-raised flex items-center justify-center text-ml-fg-muted group-hover:text-ml-fg-strong hover:bg-ml-accent/20 shrink-0">
                    <Play className="w-2.5 h-2.5 ml-0.5" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] text-ml-fg-strong truncate leading-tight">{sample.name}</div>
                    <div className="text-[9px] text-ml-fg-muted flex gap-1.5 mt-0.5">
                      {sample.bpm && <span>{sample.bpm} BPM</span>}
                      <span>{sample.key}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Resizable>
        )}
      </div>

      {/* BOTTOM PANEL */}
      <Resizable
        defaultSize={{ width: "100%", height: 220 }}
        minHeight={150}
        maxHeight={500}
        enable={{ top: true }}
        className="bg-ml-surface border-t border-ml-line flex flex-col shrink-0 z-20 relative"
        handleClasses={{ top: "h-1 hover:bg-ml-accent transition-colors cursor-row-resize z-30 top-0 left-0 right-0 absolute" }}
      >
        <div className="h-7 border-b border-ml-line flex items-center px-2 bg-ml-canvas gap-1">
          {(["mixer", "effects", "midi"] as const).map((tab) => (
            <button key={tab} onClick={() => setBottomPanelTab(tab)} className={`px-3 h-6 rounded-full text-[11px] font-semibold transition-colors ${bottomPanelTab === tab ? "text-ml-fg-strong bg-ml-raised" : "text-ml-fg-muted hover:text-ml-fg-strong"}`}>
              {t(locale, `ed.tab.${tab}` as I18nKey)}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            {!showRightPanel && (
              <button onClick={() => setShowRightPanel(true)} className="flex items-center gap-1.5 text-[10px] text-ml-fg-muted hover:text-ml-fg-strong">
                <ListMusic className="w-3 h-3" />
                {t(locale, "ed.browser")}
              </button>
            )}
            <button className="w-6 h-6 flex items-center justify-center text-ml-fg-muted hover:text-ml-fg-strong rounded-full hover:bg-ml-raised">
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-ml-canvas flex overflow-hidden">
          {bottomPanelTab === "mixer" && (
            <div className="flex h-full w-full overflow-x-auto p-2 gap-1 bg-ml-canvas">
              {tracks.map((track) => (
                <div key={track.id} className="w-[76px] bg-ml-surface border border-ml-line rounded-xl flex flex-col items-center py-2 shrink-0">
                  <input type="range" min={-50} max={50} value={track.pan} onChange={(e) => updateTrack(track.id, { pan: Number(e.target.value) })} className="w-12 accent-ml-accent mb-1.5 cursor-pointer" title={t(locale, "ed.pan")} />
                  <div className="flex gap-[1px] mb-2 w-full px-2 justify-center">
                    <button onClick={() => toggleMute(track.id)} className={`w-5 h-5 rounded-md text-[9px] font-bold ${track.muted ? "bg-ml-warn text-white" : "bg-ml-raised text-ml-fg-muted"}`}>M</button>
                    <button onClick={() => toggleSolo(track.id)} className={`w-5 h-5 rounded-md text-[9px] font-bold ${track.solo ? "bg-ml-ok text-white" : "bg-ml-raised text-ml-fg-muted"}`}>S</button>
                  </div>
                  <div className="w-full px-1.5 space-y-[1px] mb-2">
                    <button onClick={() => updateTrack(track.id, { eq: !track.eq })} className={`h-3.5 w-full border rounded-[1px] text-[8px] flex items-center px-1 truncate ${track.eq ? "bg-ml-accent/20 border-ml-accent text-ml-accent-text" : "bg-ml-canvas border-ml-raised text-ml-fg-muted"}`}>EQ</button>
                    <button onClick={() => updateTrack(track.id, { reverb: track.reverb > 0 ? 0 : 35 })} className={`h-3.5 w-full border rounded-[1px] text-[8px] flex items-center px-1 truncate ${track.reverb > 0 ? "bg-ml-accent/20 border-ml-accent text-ml-accent-text" : "bg-ml-canvas border-ml-raised text-ml-fg-muted"}`}>{t(locale, "ed.fx.reverb")}</button>
                    <button onClick={() => updateTrack(track.id, { delay: (track.delay ?? 0) > 0 ? 0 : 35 })} className={`h-3.5 w-full border rounded-[1px] text-[8px] flex items-center px-1 truncate ${(track.delay ?? 0) > 0 ? "bg-ml-purple/20 border-ml-purple text-ml-purple-text" : "bg-ml-canvas border-ml-raised text-ml-fg-muted"}`}>{t(locale, "ed.fx.delay")}</button>
                  </div>
                  <div className="flex-1 flex gap-1 w-full px-3 relative">
                    <Fader value={track.volume} onChange={(v) => updateTrack(track.id, { volume: v })} />
                    <Meter trackId={track.id} className="w-1.5" />
                  </div>
                  <div className="text-[9px] text-ml-accent-text font-mono mt-1 mb-0.5">{track.volume}</div>
                  <div className="text-[9px] truncate w-full text-center text-ml-fg px-1 bg-ml-canvas py-0.5">{track.name}</div>
                </div>
              ))}

              <div className="w-4 flex items-center justify-center"><div className="h-full w-px bg-ml-line" /></div>
              <div className="w-[84px] bg-ml-raised border border-ml-line rounded-xl flex flex-col items-center py-2 shrink-0">
                <div className="text-[10px] text-ml-fg-strong font-medium mb-2 mt-1">{t(locale, "ed.master")}</div>
                <div className="flex-1 flex gap-1 w-full px-4 relative">
                  <Fader value={project.state.masterVolume} onChange={setMasterVolume} color="var(--ml-accent)" />
                  <Meter master className="w-2" />
                </div>
                <div className="text-[9px] text-ml-accent-text font-mono mt-1 mb-0.5">{project.state.masterVolume}</div>
              </div>
            </div>
          )}

          {bottomPanelTab === "effects" && (
            <div className="p-4 text-[12px] text-ml-fg w-full">
              {selectedTrack ? (
                <div className="max-w-md space-y-4">
                  <h3 className="text-ml-fg-strong font-medium">{tf(locale, "ed.fx.chain", { name: selectedTrack.name })}</h3>
                  <div className="flex items-center justify-between bg-ml-surface border border-ml-line rounded-lg px-4 py-3">
                    <span>{t(locale, "ed.fx.eq")}</span>
                    <button onClick={() => updateTrack(selectedTrack.id, { eq: !selectedTrack.eq })} className={`w-10 h-6 rounded-full relative border ${selectedTrack.eq ? "bg-ml-accent/20 border-ml-accent" : "bg-ml-canvas border-ml-line"}`}>
                      <div className={`absolute top-[3px] left-[3px] bg-ml-fg-strong w-4 h-4 rounded-full transition-transform ${selectedTrack.eq ? "translate-x-4" : ""}`} />
                    </button>
                  </div>
                  <div className="bg-ml-surface border border-ml-line rounded-lg px-4 py-3">
                    <div className="flex justify-between mb-2"><span>{t(locale, "ed.fx.reverbWet")}</span><span className="font-mono text-ml-accent-text">{selectedTrack.reverb}%</span></div>
                    <input type="range" min={0} max={100} value={selectedTrack.reverb} onChange={(e) => updateTrack(selectedTrack.id, { reverb: Number(e.target.value) })} className="w-full accent-ml-accent" />
                  </div>
                  <div className="bg-ml-surface border border-ml-line rounded-lg px-4 py-3">
                    <div className="flex justify-between mb-2"><span>{t(locale, "ed.fx.delayWet")}</span><span className="font-mono text-ml-purple-text">{selectedTrack.delay ?? 0}%</span></div>
                    <input type="range" min={0} max={100} value={selectedTrack.delay ?? 0} onChange={(e) => updateTrack(selectedTrack.id, { delay: Number(e.target.value) })} className="w-full accent-ml-purple" />
                    <p className="text-[10px] text-ml-fg-subtle mt-2">{t(locale, "ed.fx.delayNote")}</p>
                  </div>
                </div>
              ) : (
                <p className="text-ml-fg-subtle">{t(locale, "ed.fx.select")}</p>
              )}
            </div>
          )}

          {bottomPanelTab === "midi" && (
            <div className="w-full h-full flex flex-col">
              {selectedClip && selectedClip.type === "midi" && selectedTrack ? (
                <>
                  <div className="px-3 py-1 border-b border-ml-line text-[10px] text-ml-fg-muted flex items-center justify-between gap-2">
                    <span>{tf(locale, "ed.midi.title", { name: selectedClip.name })}</span>
                    <div className="flex items-center gap-2">
                      <span>{tf(locale, "ed.midi.notes", { n: (selectedClip.notes ?? []).length })}</span>
                      {!readOnly && (
                        <>
                          <input
                            ref={midiImportRef}
                            type="file"
                            accept=".mid,.midi,audio/midi"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              try {
                                await importMidiToClip(selectedTrack.id, selectedClip.id, file);
                                toast.success(tf(locale, "ed.midi.imported", { name: file.name }));
                              } catch {
                                toast.error(t(locale, "ed.midi.importFailed"));
                              }
                              e.target.value = "";
                            }}
                          />
                          <button
                            onClick={() => midiImportRef.current?.click()}
                            className="flex items-center gap-1 px-2 py-0.5 bg-ml-raised hover:bg-ml-raised-hover rounded text-ml-fg"
                            title={t(locale, "ed.midi.importTitle")}
                          >
                            <Upload className="w-3 h-3" />
                            {t(locale, "ed.midi.import")}
                          </button>
                          <button
                            onClick={() => {
                              const bytes = exportClipToMidi(selectedClip, project.state.bpm, selectedClip.name);
                              downloadMidiBytes(bytes, `${selectedClip.name}.mid`);
                              toast.success(t(locale, "ed.midi.clipExported"));
                            }}
                            className="px-2 py-0.5 bg-ml-raised hover:bg-ml-raised-hover rounded text-ml-fg"
                          >
                            {t(locale, "ed.midi.exportClip")}
                          </button>
                          <button
                            onClick={() => {
                              const bytes = exportProjectMidi(project.state, project.name);
                              downloadMidiBytes(bytes, `${project.name}.mid`);
                              toast.success(t(locale, "ed.midi.projectExported"));
                            }}
                            className="px-2 py-0.5 bg-ml-raised hover:bg-ml-raised-hover rounded text-ml-fg"
                          >
                            {t(locale, "ed.midi.exportAll")}
                          </button>
                          <div className="flex items-center gap-1">
                            <Grid3x3 className="w-3 h-3 text-ml-fg-subtle" />
                            <select
                              value={quantizeGrid}
                              onChange={(e) => setQuantizeGrid(Number(e.target.value) as QuantizeGrid)}
                              className="bg-ml-canvas border border-ml-line rounded px-1 text-ml-fg"
                            >
                              {QUANTIZE_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                            </select>
                            <button
                              onClick={() => {
                                quantizeMidiClip(selectedTrack.id, selectedClip.id, quantizeGrid);
                                toast.success(tf(locale, "ed.midi.quantized", { grid: quantizeGrid }));
                              }}
                              className="px-2 py-0.5 bg-ml-accent/20 hover:bg-ml-accent/30 text-ml-accent-text rounded"
                            >
                              {t(locale, "ed.midi.quantize")}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex-1 min-h-0">
                    <PianoRoll
                      clip={selectedClip}
                      trackColor={selectedTrack.color}
                      bpm={project.state.bpm}
                      readOnly={readOnly}
                      gridDivision={quantizeGrid}
                      onChange={(notes) => setClipNotes(selectedTrack.id, selectedClip.id, notes)}
                    />
                  </div>
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-ml-fg-subtle flex-col gap-2">
                  <Music className="w-6 h-6" />
                  <p className="text-[11px] text-center px-4">
                    {t(locale, "ed.midi.empty")}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </Resizable>

      {reportingProject && (
        <ReportDialog
          title={t(locale, "report.title.project")}
          target={{ category: "content", projectId: project.id }}
          onClose={() => setReportingProject(false)}
        />
      )}

      {/* MODALS */}
      {activeModal && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center" onClick={() => setActiveModal(null)}>
          <div className="bg-ml-surface border border-ml-line rounded-[4px] shadow-2xl w-full max-w-sm overflow-hidden text-[12px] text-ml-fg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-3 py-2 border-b border-ml-line bg-ml-canvas">
              <h3 className="text-ml-fg-strong font-medium">
                {t(locale, activeModal === "settings" ? "ed.modal.settings" : activeModal === "export" ? "ed.modal.export" : "ed.modal.publish")}
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-ml-fg-muted hover:text-ml-fg-strong"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4">
              {activeModal === "export" && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] text-ml-fg-muted block mb-1">{t(locale, "ed.export.mode")}</label>
                    <select
                      value={exportMode}
                      onChange={(e) => setExportMode(e.target.value as "local" | "server")}
                      className="w-full bg-ml-canvas border border-ml-line rounded-lg px-3 py-2 text-ml-fg-strong focus:outline-none focus:border-ml-accent"
                    >
                      <option value="local">{t(locale, "ed.export.local")}</option>
                      {renderService.isAvailable() && (
                        <option value="server">{t(locale, "ed.export.server")}</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-ml-fg-muted block mb-1">{t(locale, "ed.export.format")}</label>
                    <select className="w-full bg-ml-canvas border border-ml-line rounded-lg px-3 py-2 text-ml-fg-strong focus:outline-none focus:border-ml-accent">
                      <option>{t(locale, "ed.export.wav")}</option>
                    </select>
                  </div>
                  <p className="text-[11px] text-ml-fg-muted">
                    {exportMode === "server"
                      ? t(locale, "ed.export.hintServer")
                      : t(locale, "ed.export.hintLocal")}
                  </p>
                  {exporting && exportMode === "server" && renderProgress > 0 && (
                    <div className="w-full bg-ml-canvas rounded h-1.5 overflow-hidden">
                      <div className="h-full bg-ml-accent transition-all" style={{ width: `${renderProgress}%` }} />
                    </div>
                  )}
                  <button onClick={handleExport} disabled={exporting} className="w-full py-1.5 bg-ml-accent hover:bg-ml-accent-hover text-white font-semibold rounded-full transition-colors mt-2 disabled:opacity-60">
                    {exporting ? (exportMode === "server" ? tf(locale, "ed.export.renderingPct", { pct: renderProgress }) : t(locale, "ed.export.rendering")) : t(locale, "ed.export.start")}
                  </button>
                </div>
              )}
              {activeModal === "publish" && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] text-ml-fg-muted block mb-1">{t(locale, "ed.publish.title")}</label>
                    <input type="text" value={project.name} onChange={(e) => rename(e.target.value)} className="w-full bg-ml-canvas border border-ml-line rounded-lg px-3 py-2 text-ml-fg-strong focus:outline-none focus:border-ml-accent" />
                  </div>
                  <p className="text-[11px] text-ml-fg-muted">{t(locale, "ed.publish.hint")}</p>
                  <button onClick={handlePublish} className="w-full py-1.5 bg-ml-ok hover:bg-ml-ok-hover text-white font-semibold rounded-full transition-colors mt-2">{t(locale, "ed.publish.button")}</button>
                </div>
              )}
              {activeModal === "settings" && (
                <div className="space-y-3 text-[11px]">
                  <div className="flex justify-between items-center text-ml-fg">
                    <span>{t(locale, "ed.settings.tempo")}</span>
                    <input type="number" value={project.state.bpm} onChange={(e) => useEditorStore.getState().setBpm(Number(e.target.value))} className="w-16 bg-ml-canvas border border-ml-line rounded px-2 py-1 text-ml-fg-strong focus:outline-none" />
                  </div>
                  <div className="flex justify-between items-center text-ml-fg">
                    <span>{t(locale, "ed.settings.master")}</span>
                    <input type="range" min={0} max={100} value={project.state.masterVolume} onChange={(e) => setMasterVolume(Number(e.target.value))} className="accent-ml-accent" />
                  </div>
                  <p className="text-ml-fg-subtle">{t(locale, "ed.settings.hint")}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
