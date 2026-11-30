import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Plus, Play, Trash2, Edit2, X, Loader2, Search, Music2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { SidebarLayout } from "../components/SidebarLayout";
import { SettingsPanel } from "../components/SettingsPanel";
import { NotificationBell } from "../components/NotificationBell";
import { useAuthStore } from "../../store/authStore";
import { useLocaleStore } from "../../store/localeStore";
import { t, tf, type I18nKey, type Locale } from "../../lib/i18n";
import { creatorSidebarLinks } from "../../lib/dashboardNav";
import { projectService } from "../../services/projects";
import { getSettings } from "../../lib/session";
import { timeAgo } from "../../lib/format";
import type { Project } from "../../types";

const trendingTracks = [
  { id: 1, title: "Midnight Dreams", artist: "DJMaster", plays: "1.2M" },
  { id: 2, title: "Electric Soul", artist: "SynthWave", plays: "980K" },
  { id: 3, title: "Urban Jungle", artist: "BeatMaker", plays: "750K" },
];

/** Renders a translated sentence with `{name}` shown in bold quotes. */
function NameMessage({ locale, k, name }: { locale: Locale; k: I18nKey; name: string }) {
  const [before, after = ""] = t(locale, k).split("{name}");
  return (
    <>
      {before}
      <strong className="text-ml-fg-strong">"{name}"</strong>
      {after}
    </>
  );
}

/** Project cover: the project's own colour, deepened toward one corner so flat colours read as artwork. */
function coverStyle(color: string): React.CSSProperties {
  return { backgroundImage: `linear-gradient(135deg, ${color} 0%, color-mix(in srgb, ${color} 55%, #0e1626) 100%)` };
}

function HomeView({ projects, username }: { projects: Project[]; username: string }) {
  const locale = useLocaleStore((s) => s.locale);
  const latest = projects[0];
  return (
    <div className="p-8 max-w-6xl">
      <h1 className="text-[28px] leading-tight text-ml-fg-strong mb-1 font-bold tracking-tight">
        {tf(locale, "home.hello", { name: username })}
      </h1>
      <p className="text-[14px] text-ml-fg-muted mb-8">{t(locale, "home.subtitle")}</p>

      {latest && (
        <Link
          to={`/editor/${latest.id}`}
          className="group flex items-center gap-5 bg-ml-surface border border-ml-line rounded-2xl p-4 mb-10 shadow-ml-card hover:shadow-ml-pop hover:border-ml-line-strong transition-shadow"
        >
          <div className="w-20 h-20 rounded-xl shrink-0 flex items-center justify-center" style={coverStyle(latest.coverColor)}>
            <Music2 className="w-8 h-8 text-white/80" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[12px] text-ml-accent-text font-semibold mb-0.5">{t(locale, "home.continue")}</p>
            <h2 className="text-[18px] text-ml-fg-strong font-bold truncate">{latest.name}</h2>
            <p className="text-[12px] text-ml-fg-muted">{tf(locale, "home.lastEdited", { time: timeAgo(latest.updatedAt, locale) })}</p>
          </div>
          <span className="hidden sm:flex items-center gap-2 bg-ml-fg-strong text-ml-canvas px-5 h-10 rounded-full font-semibold text-[13px] group-hover:opacity-90 transition-opacity">
            {t(locale, "home.openStudio")}
            <ArrowRight className="w-4 h-4" />
          </span>
        </Link>
      )}

      <section className="mb-10">
        <div className="flex justify-between items-baseline mb-4">
          <h2 className="text-[17px] text-ml-fg-strong font-bold tracking-tight">{t(locale, "home.recent")}</h2>
          <Link to="/dashboard?tab=projects" className="text-ml-accent-text hover:underline text-[13px] font-semibold">
            {t(locale, "home.viewAll")}
          </Link>
        </div>
        {projects.length === 0 ? (
          <div className="bg-ml-surface border border-dashed border-ml-line-strong rounded-2xl p-12 text-center text-ml-fg-muted">
            <p className="text-[14px] mb-4">{t(locale, "home.noProjects")}</p>
            <Link to="/editor" className="inline-flex items-center gap-2 bg-ml-accent text-white px-5 h-10 rounded-full text-[13px] font-semibold hover:bg-ml-accent-hover transition-colors">
              <Plus className="w-4 h-4" /> {t(locale, "home.createFirst")}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.slice(0, 3).map((project) => (
              <Link
                key={project.id}
                to={`/editor/${project.id}`}
                className="group bg-ml-surface rounded-2xl overflow-hidden border border-ml-line shadow-ml-card hover:shadow-ml-pop hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className="h-32 relative" style={coverStyle(project.coverColor)}>
                  <Music2 className="absolute left-4 bottom-3 w-6 h-6 text-white/60" />
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="w-12 h-12 bg-white/25 rounded-full flex items-center justify-center backdrop-blur-sm">
                      <Play className="w-5 h-5 text-white ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="text-ml-fg-strong text-[15px] mb-0.5 truncate font-semibold">{project.name}</h3>
                  <p className="text-[12px] text-ml-fg-muted">{tf(locale, "home.lastEdited", { time: timeAgo(project.updatedAt, locale) })}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-[17px] text-ml-fg-strong mb-4 font-bold tracking-tight flex items-center gap-2.5">
          {t(locale, "home.trending")}
          <span className="text-[10px] font-semibold text-ml-warn-text bg-ml-warn/10 rounded-full px-2 py-0.5">
            {t(locale, "common.sampleData")}
          </span>
        </h2>
        <div className="bg-ml-surface border border-ml-line rounded-2xl divide-y divide-ml-line shadow-ml-card overflow-hidden">
          {trendingTracks.map((track, i) => (
            <div key={track.id} className="flex items-center gap-4 px-4 py-3 hover:bg-ml-hover transition-colors">
              <span className="w-5 text-center text-ml-fg-subtle text-[13px] font-mono">{i + 1}</span>
              <button className="w-10 h-10 bg-ml-danger rounded-full flex items-center justify-center hover:bg-ml-danger-hover transition-colors shadow-sm shadow-ml-danger/25">
                <Play className="w-4 h-4 text-white ml-0.5" />
              </button>
              <div className="flex-1 min-w-0">
                <h3 className="text-ml-fg-strong text-[14px] font-semibold truncate">{track.title}</h3>
                <p className="text-[12px] text-ml-fg-muted">{track.artist}</p>
              </div>
              <div className="text-ml-fg-muted text-[12px] font-medium">{tf(locale, "home.plays", { n: track.plays })}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

type ProjectSort = "recent" | "name";

function ProjectsView({
  projects,
  loading,
  onProjectAction,
}: {
  projects: Project[];
  loading: boolean;
  onProjectAction: (action: "edit" | "delete", project: Project) => void;
}) {
  const locale = useLocaleStore((s) => s.locale);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ProjectSort>("recent");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? projects.filter((p) => p.name.toLowerCase().includes(q)) : projects;
    return [...filtered].sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [projects, query, sort]);

  const headCell = "text-left px-5 py-3 text-ml-fg-subtle font-semibold text-[12px]";

  return (
    <div className="p-8 max-w-6xl">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <h1 className="text-[28px] leading-tight text-ml-fg-strong font-bold tracking-tight">{t(locale, "projects.title")}</h1>
        <Link to="/editor" className="bg-ml-accent text-white hover:bg-ml-accent-hover px-5 h-10 rounded-full transition-colors flex items-center gap-2 text-[13px] font-semibold shadow-sm shadow-ml-accent/25">
          <Plus className="w-4 h-4" />
          {t(locale, "projects.new")}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <label className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-ml-fg-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(locale, "projects.search")}
            aria-label={t(locale, "projects.search")}
            className="w-full h-10 pl-10 pr-3 bg-ml-surface border border-ml-line rounded-full text-[13px] text-ml-fg-strong placeholder:text-ml-fg-subtle focus:outline-none focus:border-ml-accent"
          />
        </label>
        <div className="flex items-center gap-1 bg-ml-sunken rounded-full p-1" role="group" aria-label={t(locale, "projects.sort")}>
          {(["recent", "name"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setSort(key)}
              aria-pressed={sort === key}
              className={`px-4 h-8 rounded-full text-[12px] font-semibold transition-colors ${
                sort === key ? "bg-ml-surface text-ml-fg-strong shadow-ml-card" : "text-ml-fg-muted hover:text-ml-fg-strong"
              }`}
            >
              {t(locale, key === "recent" ? "projects.sort.recent" : "projects.sort.name")}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-ml-surface rounded-2xl border border-ml-line overflow-hidden shadow-ml-card">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-ml-line bg-ml-canvas/60">
              <th className={`${headCell} w-2/5`}>{t(locale, "projects.col.name")}</th>
              <th className={headCell}>{t(locale, "projects.col.status")}</th>
              <th className={headCell}>{t(locale, "projects.col.edited")}</th>
              <th className={`${headCell} w-24`}>{t(locale, "projects.col.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((project) => (
              <tr key={project.id} className="border-b border-ml-line last:border-0 hover:bg-ml-hover transition-colors group">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-lg shrink-0 flex items-center justify-center" style={coverStyle(project.coverColor)}>
                      <Music2 className="w-4 h-4 text-white/75" />
                    </div>
                    <Link to={`/editor/${project.id}`} className="text-ml-fg-strong font-semibold group-hover:text-ml-accent-text transition-colors">
                      {project.name}
                    </Link>
                  </div>
                </td>
                <td className="px-5 py-3">
                  <span className={`inline-block px-2.5 py-1 text-[11px] rounded-full font-semibold ${
                    project.status === "Public" ? "bg-ml-ok/10 text-ml-ok-text" : "bg-ml-raised text-ml-fg-muted"
                  }`}>
                    {t(locale, `projects.status.${project.status}` as I18nKey)}
                  </span>
                  {project.takedown && (
                    <span
                      title={project.takedown.reason ?? undefined}
                      className="ml-2 inline-block px-2.5 py-1 text-[11px] rounded-full font-semibold bg-ml-danger/10 text-ml-danger-text"
                    >
                      {t(locale, "project.takenDown")}
                    </span>
                  )}
                </td>
                <td className="px-5 py-3 text-ml-fg-muted">{timeAgo(project.updatedAt, locale)}</td>
                <td className="px-5 py-3">
                  <div className="flex gap-1">
                    <button onClick={() => onProjectAction("edit", project)} aria-label={t(locale, "projects.togglePrivacy")} title={t(locale, "projects.togglePrivacy")} className="text-ml-fg-muted hover:text-ml-accent-text transition-colors p-2 rounded-full hover:bg-ml-accent/10">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => onProjectAction("delete", project)} aria-label={t(locale, "projects.delete")} title={t(locale, "projects.delete")} className="text-ml-fg-muted hover:text-ml-danger-text transition-colors p-2 rounded-full hover:bg-ml-danger/10">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && projects.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-10 text-center text-ml-fg-muted">{t(locale, "projects.empty")}</td>
              </tr>
            )}
            {!loading && projects.length > 0 && visible.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-10 text-center text-ml-fg-muted">{t(locale, "projects.noMatch")}</td>
              </tr>
            )}
            {loading && (
              <tr>
                <td colSpan={4} className="px-6 py-10 text-center text-ml-fg-muted">
                  <Loader2 className="w-5 h-5 animate-spin inline" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SettingsView() {
  return <SettingsPanel variant="creator" />;
}

export function CreatorDashboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "home";
  const user = useAuthStore((s) => s.user)!;
  const locale = useLocaleStore((s) => s.locale);

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionPopup, setActionPopup] = useState<{ action: "edit" | "delete"; project: Project } | null>(null);
  const [creating, setCreating] = useState(false);

  const refresh = useMemo(
    () => async () => {
      setLoading(true);
      const list = await projectService.list(user.id);
      setProjects(list);
      setLoading(false);
    },
    [user.id]
  );

  useEffect(() => {
    refresh();
  }, [refresh, tab]);

  const sidebarLinks = creatorSidebarLinks(locale);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const settings = getSettings();
      const project = await projectService.create(user.id, "Untitled Project", settings.defaultPrivacy);
      navigate(`/editor/${project.id}`);
    } finally {
      setCreating(false);
    }
  };

  const executeAction = async () => {
    if (!actionPopup) return;
    if (actionPopup.action === "delete") {
      await projectService.remove(actionPopup.project.id);
      toast.success(tf(locale, "projects.deleted", { name: actionPopup.project.name }));
    } else {
      try {
        await projectService.togglePrivacy(actionPopup.project.id);
        toast.success(t(locale, "projects.privacyUpdated"));
      } catch (err) {
        // e.g. 403 when a moderator has taken the project down
        toast.error(err instanceof Error ? err.message : t(locale, "projects.privacyFailed"));
      }
    }
    setActionPopup(null);
    refresh();
  };

  const renderContent = () => {
    switch (tab) {
      case "projects":
        return <ProjectsView projects={projects} loading={loading} onProjectAction={(action, project) => setActionPopup({ action, project })} />;
      case "settings":
        return <SettingsView />;
      default:
        return <HomeView projects={projects} username={user.username} />;
    }
  };

  return (
    <SidebarLayout
      title="MusicLab"
      sidebarLinks={sidebarLinks}
      activeId={tab}
      avatarColor="from-ml-accent to-ml-ok"
      headerCenter={<div className="flex-1" />}
      headerActions={
        <>
          <button
            onClick={handleCreate}
            disabled={creating}
            className="flex items-center gap-1.5 bg-ml-accent text-white px-4 h-9 rounded-full hover:bg-ml-accent-hover transition-colors font-semibold text-[13px] disabled:opacity-60"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {t(locale, "nav.createProject")}
          </button>
          <NotificationBell />
        </>
      }
    >
      {renderContent()}

      {actionPopup && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ml-scrim backdrop-blur-sm">
          <div className="bg-ml-surface border border-ml-line rounded-2xl p-6 w-full max-w-sm shadow-ml-pop text-[12px]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-[17px] text-ml-fg-strong font-bold tracking-tight">
                {t(locale, actionPopup.action === "delete" ? "projects.dialog.deleteTitle" : "projects.dialog.editTitle")}
              </h3>
              <button onClick={() => setActionPopup(null)} aria-label={t(locale, "common.cancel")} className="text-ml-fg-muted hover:text-ml-fg-strong transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-ml-fg mb-6 text-[13px] leading-relaxed">
              <NameMessage
                locale={locale}
                k={actionPopup.action === "delete" ? "projects.dialog.deleteBody" : "projects.dialog.toggleBody"}
                name={actionPopup.project.name}
              />
            </p>

            <div className="flex justify-end gap-2">
              <button onClick={() => setActionPopup(null)} className="px-4 h-10 text-ml-fg-muted font-semibold hover:text-ml-fg-strong hover:bg-ml-hover rounded-full transition-colors">
                {t(locale, "common.cancel")}
              </button>
              <button
                onClick={executeAction}
                className={`px-5 h-10 rounded-full font-semibold transition-colors text-white ${actionPopup.action === "delete" ? "bg-ml-danger hover:bg-ml-danger-hover" : "bg-ml-accent hover:bg-ml-accent-hover"}`}
              >
                {t(locale, actionPopup.action === "delete" ? "projects.delete" : "projects.togglePrivacy")}
              </button>
            </div>
          </div>
        </div>
      )}
    </SidebarLayout>
  );
}
