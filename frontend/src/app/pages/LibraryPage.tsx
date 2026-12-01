import React, { useEffect, useRef, useState } from "react";
import { Home, Library, FolderOpen, Settings, Upload, Search, Play, Pause, Download, X, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SidebarLayout } from "../components/SidebarLayout";
import { useAuthStore } from "../../store/authStore";
import { useLocaleStore } from "../../store/localeStore";
import { t, tf } from "../../lib/i18n";
import { ApiError } from "../../lib/api";
import { assetService, STORAGE_QUOTA_BYTES } from "../../services/assets";
import { audioEngine } from "../../audio/AudioEngine";
import { SAMPLE_LIBRARY } from "../../audio/synth";
import { formatBytes, formatDuration } from "../../lib/format";
import type { Asset } from "../../types";

export function LibraryPage() {
  const user = useAuthStore((s) => s.user)!;
  const locale = useLocaleStore((s) => s.locale);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [assets, setAssets] = useState<Asset[]>([]);
  const [usage, setUsage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);

  const refresh = async () => {
    setLoading(true);
    const list = await assetService.list(user.id);
    setAssets(list);
    setUsage(list.reduce((sum, a) => sum + a.size, 0));
    setLoading(false);
  };

  useEffect(() => {
    refresh();
    return () => audioEngine.stopPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const filteredAssets = assets.filter((a) => a.name.toLowerCase().includes(searchQuery.toLowerCase()));
  const filteredSamples = SAMPLE_LIBRARY.filter((s) => s.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const previewAsset = async (asset: Asset) => {
    if (playingId === asset.id) {
      audioEngine.stopPreview();
      setPlayingId(null);
      return;
    }
    try {
      const data = await assetService.getBlob(asset.id);
      await audioEngine.previewAsset(asset.id, data);
      setPlayingId(asset.id);
      window.setTimeout(() => setPlayingId((p) => (p === asset.id ? null : p)), Math.max(500, asset.duration * 1000));
    } catch (err) {
      toast.error(
        err instanceof ApiError && err.status === 410
          ? t(locale, "library.fileMissing")
          : "Could not play this file."
      );
    }
  };

  const previewSample = async (id: string) => {
    if (playingId === id) {
      audioEngine.stopPreview();
      setPlayingId(null);
      return;
    }
    await audioEngine.previewSample(id);
    setPlayingId(id);
    window.setTimeout(() => setPlayingId((p) => (p === id ? null : p)), 1500);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    let ok = 0;
    for (const file of Array.from(files)) {
      try {
        await assetService.upload(user.id, file);
        ok++;
      } catch (err) {
        if (err instanceof ApiError && err.status === 413) {
          toast.error(t(locale, "library.quotaExceeded"));
        } else {
          toast.error(tf(locale, "library.uploadFailed", { name: file.name }));
        }
      }
    }
    setUploading(false);
    setShowUpload(false);
    if (ok > 0) toast.success(tf(locale, "library.uploaded", { n: ok }));
    refresh();
  };

  const handleDownload = async (asset: Asset) => {
    try {
      const data = await assetService.getBlob(asset.id);
      const url = URL.createObjectURL(new Blob([data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = asset.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(
        err instanceof ApiError && err.status === 410 ? t(locale, "library.fileMissing") : t(locale, "library.downloadFailed")
      );
    }
  };

  const handleDelete = async (asset: Asset) => {
    await assetService.remove(asset.id);
    toast.success(tf(locale, "library.removed", { name: asset.name }));
    refresh();
  };

  const sidebarLinks = [
    { icon: Home, label: "Home", path: "/dashboard" },
    { icon: Library, label: "Library", path: "/library" },
    { icon: FolderOpen, label: "My Projects", path: "/dashboard?tab=projects" },
    { icon: Settings, label: "Settings", path: "/dashboard?tab=settings" },
  ];

  const quotaPct = Math.min(100, (usage / STORAGE_QUOTA_BYTES) * 100);
  const categoryArt: Record<string, string> = {
    Drums: "/marketing/cover-mixer.jpg",
    Bass: "/marketing/cover-synth.jpg",
    Synths: "/marketing/cover-neon.jpg",
    Vocals: "/marketing/cover-phones.jpg",
    FX: "/marketing/cover-neon.jpg",
  };

  return (
    <SidebarLayout
      title="MusicLab"
      sidebarLinks={sidebarLinks}
      avatarColor="from-ml-accent to-ml-ok"
      headerCenter={<h1 className="text-[16px] text-ml-fg-strong font-bold tracking-tight">Library</h1>}
      headerActions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowUpload(true)}
            className="flex items-center gap-1.5 bg-ml-accent text-white px-4 h-9 rounded-full hover:bg-ml-accent-hover transition-colors text-[13px] font-semibold"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload
          </button>
        </div>
      }
    >
      <div className="p-6 xl:p-8">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
          <h1 className="text-[28px] leading-tight text-ml-fg-strong font-bold tracking-tight">My Audio Assets</h1>
          <div className="min-w-[200px]">
            <div className="flex justify-between text-[11px] text-ml-fg-muted mb-1">
              <span>Storage</span>
              <span className="font-mono">{formatBytes(usage)} / {formatBytes(STORAGE_QUOTA_BYTES)}</span>
            </div>
            <div className="w-56 h-1.5 bg-ml-canvas border border-ml-line rounded-full overflow-hidden">
              <div className="h-full bg-ml-accent" style={{ width: `${quotaPct}%` }} />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between mb-4">
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ml-fg-subtle" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search audio files & samples..."
              className="w-full bg-ml-surface text-ml-fg-strong placeholder:text-ml-fg-subtle pl-10 pr-4 h-10 rounded-full border border-ml-line focus:border-ml-accent focus:outline-none transition-colors text-[13px]"
            />
          </div>
        </div>

        <section className="mb-8">
          <h2 className="mb-3 text-[17px] font-bold tracking-tight text-ml-fg-strong">{t(locale, "library.myUploads")}</h2>
          {loading && <p className="text-ml-fg-muted"><Loader2 className="inline h-5 w-5 animate-spin" /></p>}
          {!loading && filteredAssets.length === 0 && (
            <p className="rounded-xl border border-ml-line bg-ml-surface px-4 py-3 text-[13px] text-ml-fg-muted">
              {searchQuery ? t(locale, "projects.noMatch") : t(locale, "library.emptyUploads")}
            </p>
          )}
          {filteredAssets.length > 0 && (
            <div className="grid grid-cols-1 gap-2">
              {filteredAssets.map((asset) => (
                <div key={asset.id} className="flex items-center gap-3 rounded-xl border border-ml-line bg-ml-surface px-3 py-2.5">
                  <button
                    onClick={() => previewAsset(asset)}
                    aria-label={t(locale, "library.preview")}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      playingId === asset.id ? "bg-ml-accent text-white" : "bg-ml-raised text-ml-fg-strong"
                    }`}
                  >
                    {playingId === asset.id ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-ml-fg-strong">{asset.name}</p>
                    <p className="truncate text-[12px] text-ml-fg-muted">
                      {formatDuration(asset.duration)} · {formatBytes(asset.size)}
                      {asset.missing ? ` · ${t(locale, "library.missingBadge")}` : ""}
                    </p>
                  </div>
                  <button onClick={() => handleDownload(asset)} aria-label="Download" className="rounded-full p-2 text-ml-fg-muted hover:text-ml-accent-text">
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(asset)}
                    aria-label={t(locale, "projects.delete")}
                    className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold text-ml-danger-text hover:bg-ml-danger/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t(locale, "projects.delete")}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-[17px] font-bold tracking-tight text-ml-fg-strong">{t(locale, "library.samples")}</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {filteredSamples.map((sample) => (
              <div key={sample.id} className="flex items-center gap-3 rounded-xl border border-ml-line bg-ml-surface px-3 py-2.5">
                <img src={categoryArt[sample.category] ?? "/marketing/cover-neon.jpg"} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-ml-line" />
                <button
                  onClick={() => previewSample(sample.id)}
                  aria-label={t(locale, "library.preview")}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    playingId === sample.id ? "bg-ml-accent text-white" : "bg-ml-raised text-ml-fg-strong"
                  }`}
                >
                  {playingId === sample.id ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-ml-fg-strong">{sample.name}</p>
                  <p className="truncate text-[12px] text-ml-fg-muted">
                    {sample.category}
                    {sample.bpm ? ` · ${sample.bpm} BPM` : ""} · {sample.key}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {showUpload && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ml-scrim backdrop-blur-sm">
          <div className="bg-ml-surface border border-ml-line rounded-2xl p-6 w-full max-w-sm shadow-ml-pop text-[12px]">
            <div className="flex justify-between items-center mb-4 border-b border-ml-line pb-3">
              <h3 className="text-[15px] text-ml-fg-strong font-medium">Upload Audio Asset</h3>
              <button onClick={() => setShowUpload(false)} className="text-ml-fg-muted hover:text-ml-fg-strong transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFiles(e.dataTransfer.files);
              }}
              className="border border-dashed border-ml-line rounded-2xl p-8 text-center mb-5 hover:border-ml-accent transition-colors bg-ml-canvas cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="w-8 h-8 text-ml-accent-text mx-auto mb-3 animate-spin" />
              ) : (
                <Upload className="w-8 h-8 text-ml-fg-muted mx-auto mb-3" />
              )}
              <p className="text-ml-fg-strong font-medium mb-1">{uploading ? "Uploading…" : "Click to browse or drag and drop"}</p>
              <p className="text-[10px] text-ml-fg-subtle">WAV, MP3, FLAC, OGG up to ~50MB</p>
            </div>

            <div className="flex justify-end gap-2">
              <button onClick={() => setShowUpload(false)} className="px-4 py-2 text-ml-fg-muted hover:text-ml-fg-strong transition-colors font-medium hover:bg-ml-raised rounded-lg">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </SidebarLayout>
  );
}
