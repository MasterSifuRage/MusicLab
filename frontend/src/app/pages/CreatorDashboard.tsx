import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Plus, Trash2, Edit2, X, Loader2, Search } from "lucide-react";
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

const COVERS = [
  "/marketing/cover-neon.jpg",
  "/marketing/cover-mixer.jpg",
  "/marketing/cover-phones.jpg",
  "/marketing/cover-synth.jpg",
];

function coverSrc(id: string) {
  let n = 0;
  for (let i = 0; i < id.length; i++) n = (n + id.charCodeAt(i)) % COVERS.length;
  return COVERS[n];
}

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

function HomeView({
  projects,
  username,
  creating,
  onCreate,
}: {
  projects: Project[];
  username: string;
  creating: boolean;
  onCreate: () => void;
}) {
  const locale = useLocaleStore((s) => s.locale);
  return (
    <div className="p-6 xl:p-8">
      <div className="grid items-start gap-8 lg:grid-cols-2">
      <div>
      <h1 className="text-[28px] leading-tight text-ml-fg-strong mb-1 font-bold tracking-tight">
        {tf(locale, "home.hello", { name: username })}
      </h1>
      <p className="mb-6 text-[14px] text-ml-fg-muted">{t(locale, "home.subtitle")}</p>

      <div className="grid grid-cols-1 gap-4">
        <button
          type="button"
          onClick={onCreate}
          disabled={creating}
          className="flex items-center gap-4 bg-ml-surface border border-ml-line rounded-2xl p-3 text-left hover:bg-ml-hover transition-colors disabled:opacity-60"
        >
          <img src={COVERS[0]} alt="" className="h-20 w-20 rounded-xl object-cover shrink-0" />
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-ml-fg-strong">{t(locale, "home.newMusic")}</span>
            <span className="block text-[12px] text-ml-fg-muted">{creating ? t(locale, "common.loading") : t(locale, "home.createFirst")}</span>
          </span>
        </button>
        <Link
          to="/library"
          className="flex items-center gap-4 bg-ml-surface border border-ml-line rounded-2xl p-3 hover:bg-ml-hover transition-colors"
        >
          <img src={COVERS[2]} alt="" className="h-20 w-20 rounded-xl object-cover shrink-0" />
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-ml-fg-strong">{t(locale, "home.libraryCard")}</span>
            <span className="block text-[12px] text-ml-fg-muted">{t(locale, "home.libraryHint")}</span>
          </span>
        </Link>
      </div>
      </div>

      <section>
        <div className="flex justify-between items-baseline mb-4">
          <h2 className="text-[17px] text-ml-fg-strong font-bold tracking-tight">{t(locale, "home.recent")}</h2>
          <Link to="/dashboard?tab=projects" className="text-ml-accent-text hover:underline text-[13px] font-semibold">
            {t(locale, "home.viewAll")}
          </Link>
        </div>
        {projects.length === 0 ? (
          <div className="bg-ml-surface border border-dashed border-ml-line-strong rounded-2xl p-12 text-center text-ml-fg-muted">
            <p className="text-[14px] mb-4">{t(locale, "home.noProjects")}</p>
            <button
              type="button"
              onClick={onCreate}
              disabled={creating}
              className="inline-flex items-center gap-2 bg-ml-accent text-white px-5 h-10 rounded-full text-[13px] font-semibold hover:bg-ml-accent-hover transition-colors disabled:opacity-60"
            >
              <Plus className="w-4 h-4" /> {t(locale, "home.createFirst")}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-4">
            {projects.slice(0, 8).map((project) => (
              <Link key={project.id} to={`/editor/${project.id}`} className="group min-w-0">
                <img src={coverSrc(project.id)} alt="" className="aspect-square w-full rounded-xl object-cover" />
                <h3 className="mt-2 text-[14px] font-semibold text-ml-fg-strong truncate group-hover:text-ml-accent-text">{project.name}</h3>
                <p className="text-[12px] text-ml-fg-muted truncate">{timeAgo(project.updatedAt, locale)}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
      </div>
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

  return (
    <div className="p-6 xl:p-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <h1 className="text-[28px] leading-tight text-ml-fg-strong font-bold tracking-tight">{t(locale, "projects.title")}</h1>
        <Link to="/editor" className="bg-ml-accent text-white hover:bg-ml-accent-hover px-5 h-10 rounded-full transition-colors flex items-center gap-2 text-[13px] font-semibold shadow-sm shadow-ml-accent/25">
          <Plus className="w-4 h-4" />
          {t(locale, "projects.new")}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <label className="relative min-w-[220px] flex-1">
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

      {loading && (
        <p className="py-16 text-center text-ml-fg-muted">
          <Loader2 className="inline h-5 w-5 animate-spin" />
        </p>
      )}
      {!loading && projects.length === 0 && (
        <p className="rounded-2xl border border-dashed border-ml-line-strong bg-ml-surface/60 px-6 py-16 text-center text-ml-fg-muted">
          {t(locale, "projects.empty")}
        </p>
      )}
      {!loading && projects.length > 0 && visible.length === 0 && (
        <p className="rounded-2xl border border-dashed border-ml-line-strong bg-ml-surface/60 px-6 py-16 text-center text-ml-fg-muted">
          {t(locale, "projects.noMatch")}
        </p>
      )}
      {visible.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visible.map((project) => (
            <article key={project.id} className="flex gap-4 rounded-2xl border border-ml-line bg-ml-surface/80 p-4">
              <img
                src={coverSrc(project.id)}
                alt=""
                className="h-24 w-24 shrink-0 rounded-xl object-cover ring-1 ring-ml-line"
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="truncate text-[16px] font-semibold text-ml-fg-strong">{project.name}</h2>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      project.status === "Public" ? "bg-ml-ok/10 text-ml-ok-text" : "bg-ml-raised text-ml-fg-muted"
                    }`}
                  >
                    {t(locale, `projects.status.${project.status}` as I18nKey)}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-ml-fg-muted">{timeAgo(project.updatedAt, locale)}</p>
                {project.takedown && (
                  <p className="mt-1 text-[12px] text-ml-danger-text" title={project.takedown.reason ?? undefined}>
                    {t(locale, "project.takenDown")}
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                  <div className="flex gap-1">
                    <button
                      onClick={() => onProjectAction("edit", project)}
                      aria-label={t(locale, "projects.togglePrivacy")}
                      title={t(locale, "projects.togglePrivacy")}
                      className="rounded-full p-2 text-ml-fg-muted hover:bg-ml-accent/10 hover:text-ml-accent-text"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => onProjectAction("delete", project)}
                      aria-label={t(locale, "projects.delete")}
                      title={t(locale, "projects.delete")}
                      className="rounded-full p-2 text-ml-fg-muted hover:bg-ml-danger/10 hover:text-ml-danger-text"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <Link
                    to={`/editor/${project.id}`}
                    className="inline-flex h-9 items-center rounded-full border border-ml-line px-4 text-[13px] font-semibold text-ml-fg-strong hover:bg-ml-hover"
                  >
                    {t(locale, "projects.open")}
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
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
        return <HomeView projects={projects} username={user.username} creating={creating} onCreate={handleCreate} />;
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
