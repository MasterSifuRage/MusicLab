import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Search, Ban, CheckCircle, Loader2, AlertTriangle, X } from "lucide-react";
import { toast } from "sonner";
import { SidebarLayout } from "../components/SidebarLayout";
import { SettingsPanel } from "../components/SettingsPanel";
import { useLocaleStore } from "../../store/localeStore";
import { t, tf, type I18nKey } from "../../lib/i18n";
import { reportTypeLabel } from "../../services/reports";
import { isApiMode } from "../../lib/api";
import { adminSidebarLinks } from "../../lib/dashboardNav";
import { csvFilename, downloadCsv, toCsv } from "../../lib/csv";
import { useAppSettings } from "../../lib/useAppSettings";
import { adminService } from "../../services/admin";
import type { AdminLog, AdminReport, ReportAction, Takedown, User } from "../../types";

const AUTO_REFRESH_MS = 60_000;

/** With "Enhanced audit trail" on, show the full date + time instead of just the clock time. */
function logTime(log: AdminLog, enhanced: boolean): string {
  if (enhanced && log.createdAt) return new Date(log.createdAt).toLocaleString();
  return log.time;
}

function isSuspended(user: User): boolean {
  return Boolean(user.suspendedUntil && new Date(user.suspendedUntil).getTime() > Date.now());
}

function OverviewView() {
  const locale = useLocaleStore((s) => s.locale);
  const settings = useAppSettings();
  const [stats, setStats] = useState({ totalUsers: 0, activeProjects: 0, bannedAccounts: 0 });
  const [logs, setLogs] = useState<AdminLog[]>([]);

  useEffect(() => {
    const load = () => {
      adminService.stats().then(setStats);
      adminService.listLogs().then(setLogs);
    };
    load();
    if (settings.autoRefreshDashboard === false) return;
    const timer = window.setInterval(load, AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [settings.autoRefreshDashboard]);

  const cards = [
    { label: t(locale, "admin.overview.totalUsers"), value: stats.totalUsers.toLocaleString(), color: "var(--ml-accent)" },
    { label: t(locale, "admin.overview.activeProjects"), value: stats.activeProjects.toLocaleString(), color: "var(--ml-ok)" },
    { label: t(locale, "admin.overview.bannedAccounts"), value: stats.bannedAccounts.toLocaleString(), color: "var(--ml-danger)" },
  ];

  return (
    <div className="p-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
        {cards.map((stat, idx) => (
          <div key={idx} className="bg-ml-surface rounded-2xl p-5 border border-ml-line shadow-ml-card">
            <div className="flex items-center justify-between mb-2">
              <span className="text-ml-fg-muted text-[11px]">{stat.label}</span>
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stat.color }} />
            </div>
            <div className="text-[20px] text-ml-fg-strong font-medium font-mono">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-ml-surface rounded-2xl border border-ml-line overflow-hidden shadow-ml-card">
          <div className="px-5 py-3 border-b border-ml-line bg-ml-canvas">
            <h2 className="text-[12px] text-ml-fg-strong">{t(locale, "admin.overview.recent")}</h2>
          </div>
          <div className="p-5 space-y-3">
            {logs.length === 0 && <p className="text-ml-fg-subtle text-[12px]">{t(locale, "admin.overview.noActivity")}</p>}
            {logs.slice(0, 4).map((log) => (
              <div key={log.id} className="flex justify-between items-center pb-3 border-b border-ml-line last:border-0 last:pb-0">
                <div>
                  <p className="text-ml-fg text-[12px]">{log.action}</p>
                  <p className="text-ml-fg-subtle text-[10px] mt-1">{log.admin}</p>
                </div>
                <span className="text-ml-fg-muted text-[10px]">{logTime(log, Boolean(settings.enhancedAuditTrail))}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-ml-surface rounded-2xl border border-ml-line overflow-hidden flex flex-col justify-center items-center p-8 text-center shadow-ml-card">
          <div className="w-12 h-12 bg-ml-ok/10 rounded-full flex items-center justify-center mb-4 border border-ml-ok/20 shadow-inner">
            <CheckCircle className="w-6 h-6 text-ml-ok-text" />
          </div>
          <h3 className="text-[15px] text-ml-fg-strong mb-2 font-medium">{t(locale, "admin.overview.statusTitle")}</h3>
          <p className="text-ml-fg-muted text-[12px] max-w-xs">{t(locale, "admin.overview.statusDesc")}</p>
        </div>
      </div>
    </div>
  );
}

function UserManagementView({ query }: { query: string }) {
  const locale = useLocaleStore((s) => s.locale);
  const settings = useAppSettings();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    setUsers(await adminService.listUsers());
    setLoading(false);
  };
  useEffect(() => {
    refresh();
  }, []);

  const toggleUserStatus = async (user: User) => {
    const next = user.status === "Active" ? "Banned" : "Active";
    await adminService.setUserStatus(user.id, next);
    toast.success(tf(locale, next === "Banned" ? "admin.users.disabledMsg" : "admin.users.enabledMsg", { user: user.username }));
    refresh();
  };

  const liftSuspension = async (user: User) => {
    try {
      await adminService.liftSuspension(user.id);
      toast.success(t(locale, "admin.users.lifted"));
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t(locale, "admin.users.liftFailed"));
    }
  };

  const filtered = users.filter(
    (u) => u.username.toLowerCase().includes(query.toLowerCase()) || u.email.toLowerCase().includes(query.toLowerCase())
  );

  /** Exports the users currently shown (respects the header search). */
  const exportUsers = () => {
    const csv = toCsv(
      ["Username", "Email", "Role", "Status"],
      filtered.map((u) => [u.username, u.email, u.role, u.status])
    );
    downloadCsv(csvFilename("users"), csv);
    toast.success(t(locale, "admin.users.exported"));
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-[16px] text-ml-fg-strong font-bold tracking-tight">{t(locale, "admin.users.title")}</h2>
        <button
          onClick={exportUsers}
          disabled={loading || filtered.length === 0}
          className="bg-ml-raised border border-ml-line text-ml-fg-strong px-4 py-2 rounded-lg hover:bg-ml-raised-hover transition-colors text-[12px] font-medium shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {t(locale, "admin.users.export")}
        </button>
      </div>

      <div className="bg-ml-surface rounded-2xl border border-ml-line overflow-hidden shadow-ml-card">
        <div className="overflow-x-auto no-scrollbar">
          <table className={`w-full text-[13px] ${settings.compactTables ? "[&_td]:py-1.5" : ""}`}>
            <thead>
              <tr className="border-b border-ml-line bg-ml-canvas">
                <th className="text-left px-6 py-3 text-ml-fg-subtle font-medium text-[11px]">{t(locale, "admin.users.col.username")}</th>
                <th className="text-left px-6 py-3 text-ml-fg-subtle font-medium text-[11px]">{t(locale, "admin.users.col.email")}</th>
                <th className="text-left px-6 py-3 text-ml-fg-subtle font-medium text-[11px]">{t(locale, "admin.users.col.role")}</th>
                <th className="text-left px-6 py-3 text-ml-fg-subtle font-medium text-[11px]">{t(locale, "admin.users.col.status")}</th>
                <th className="text-left px-6 py-3 text-ml-fg-subtle font-medium text-[11px] w-44">{t(locale, "admin.users.col.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.id} className="border-b border-ml-line/50 hover:bg-ml-hover transition-colors">
                  <td className="px-6 py-4 text-ml-fg-strong font-medium">{user.username}</td>
                  <td className="px-6 py-4 text-ml-fg-muted">{user.email}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-block px-2 py-1 text-[10px] rounded-full font-medium border ${
                      user.role === "admin" ? "bg-ml-danger/10 text-ml-danger-text border-ml-danger/30" : "bg-ml-accent/10 text-ml-accent-text border-ml-accent/30"
                    }`}>
                      {t(locale, `admin.users.role.${user.role}` as I18nKey)}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {isSuspended(user) && user.status === "Active" ? (
                      <span className="inline-block px-2 py-1 text-[10px] rounded-full font-medium border bg-ml-warn/10 text-ml-warn-text border-ml-warn/30">
                        {tf(locale, "admin.users.suspended", { date: new Date(user.suspendedUntil!).toLocaleDateString() })}
                      </span>
                    ) : (
                      <span className={`inline-block px-2 py-1 text-[10px] rounded-full font-medium border ${
                        user.status === "Active" ? "bg-ml-ok/10 text-ml-ok-text border-ml-ok/30" : "bg-ml-danger/10 text-ml-danger-text border-ml-danger/30"
                      }`}>
                        {t(locale, `admin.users.status.${user.status}` as I18nKey)}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {user.role === "admin" ? (
                      <span className="text-ml-fg-subtle text-[11px]">—</span>
                    ) : user.status === "Active" ? (
                      <div className="flex items-center gap-1">
                        {isSuspended(user) && (
                          <button onClick={() => liftSuspension(user)} className="text-ml-warn-text hover:text-ml-warn-text transition-colors text-[11px] font-medium p-1.5 rounded-md hover:bg-ml-warn/10">
                            {t(locale, "admin.users.lift")}
                          </button>
                        )}
                        <button onClick={() => toggleUserStatus(user)} className="flex items-center gap-1.5 text-ml-danger-text hover:text-ml-danger-text transition-colors text-[11px] font-medium p-1.5 rounded-md hover:bg-ml-danger/10">
                          <Ban className="w-4 h-4" />
                          {t(locale, "admin.users.disable")}
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => toggleUserStatus(user)} className="text-ml-ok-text hover:text-ml-ok-text transition-colors text-[11px] font-medium flex items-center gap-1.5 p-1.5 rounded-md hover:bg-ml-ok/10">
                        <CheckCircle className="w-4 h-4" />
                        {t(locale, "admin.users.enable")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {loading && (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-ml-fg-muted"><Loader2 className="w-5 h-5 animate-spin inline" /></td></tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-ml-fg-muted">{t(locale, "admin.users.none")}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ReportedContentView() {
  const locale = useLocaleStore((s) => s.locale);
  const [tab, setTab] = useState<"content" | "account" | "takedowns">("content");
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [takedowns, setTakedowns] = useState<Takedown[]>([]);
  const [selectedReport, setSelectedReport] = useState<AdminReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const refresh = async () => {
    setReports(await adminService.listReports());
    setTakedowns(await adminService.listTakedowns());
    setLoaded(true);
  };
  useEffect(() => {
    refresh();
  }, []);

  const apiMode = isApiMode();
  const visible = tab === "takedowns" ? [] : reports.filter((r) => r.category === tab);
  // API mode: a report that points at no user/project can only be dismissed.
  const actionable = !apiMode || Boolean(selectedReport?.userId);

  const applyAction = async (action: ReportAction, offlineLabel: string) => {
    if (!selectedReport || busy) return;
    setBusy(true);
    try {
      await adminService.applyReportAction(selectedReport, action, offlineLabel);
      toast.success(t(locale, "admin.reports.applied"));
      setSelectedReport(null);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t(locale, "admin.reports.actionFailed"));
    } finally {
      setBusy(false);
    }
  };

  const dismissReport = async (id: string) => {
    try {
      await adminService.dismissReport(id);
      toast.success(t(locale, "admin.reports.dismissed"));
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t(locale, "admin.reports.dismissFailed"));
    }
  };

  const restore = async (id: string) => {
    try {
      await adminService.restoreProject(id);
      toast.success(t(locale, "admin.takedowns.restored"));
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t(locale, "admin.reports.restoreFailed"));
    }
  };

  const tabBtn = (id: typeof tab, label: string) => (
    <button
      className={`px-4 py-1.5 rounded-md text-[12px] font-medium transition-colors ${tab === id ? "bg-ml-raised text-ml-fg-strong shadow-sm" : "text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover"}`}
      onClick={() => setTab(id)}
    >
      {label}
    </button>
  );

  const actionBtn = "w-full text-left px-4 py-2.5 rounded-lg transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed";
  const danger = `${actionBtn} bg-ml-danger/10 hover:bg-ml-danger/20 border border-ml-danger/30 text-ml-danger-text`;
  const neutral = `${actionBtn} bg-ml-raised hover:bg-ml-raised-hover border border-ml-line text-ml-fg-strong`;

  return (
    <div className="p-6 relative">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-[16px] text-ml-fg-strong font-bold tracking-tight">{t(locale, "admin.reports.title")}</h2>
        <div className="flex bg-ml-canvas rounded-lg p-1 border border-ml-line shadow-sm">
          {tabBtn("content", t(locale, "admin.reports.tab.content"))}
          {tabBtn("account", t(locale, "admin.reports.tab.account"))}
          {apiMode && tabBtn("takedowns", `${t(locale, "admin.reports.tab.takedowns")}${takedowns.length ? ` (${takedowns.length})` : ""}`)}
        </div>
      </div>

      <div className="grid gap-3">
        {visible.map((report) => (
          <div key={report.id} className="bg-ml-surface rounded-2xl border border-ml-line p-5 flex items-start justify-between shadow-ml-card hover:border-ml-accent/30 transition-colors">
            <div className="flex gap-4">
              <div className="w-10 h-10 bg-ml-danger/10 rounded-full flex items-center justify-center flex-shrink-0 border border-ml-danger/20">
                <AlertTriangle className="w-5 h-5 text-ml-danger-text" />
              </div>
              <div>
                <h3 className="text-[14px] text-ml-fg-strong font-medium mb-1">{reportTypeLabel(locale, report.type)}</h3>
                {report.track && (
                  <p className="text-ml-fg-muted text-[12px] mb-1">{t(locale, "admin.reports.track")}: <span className="text-ml-fg">{report.track}</span></p>
                )}
                {report.reason && (
                  <p className="text-ml-fg-muted text-[12px] mb-1">{t(locale, "admin.reports.reason")}: <span className="text-ml-fg">{report.reason}</span></p>
                )}
                <p className="text-ml-fg-subtle text-[11px]">
                  {t(locale, "admin.reports.against")}: <span className="text-ml-accent-text">@{report.user}</span>
                  {report.reporter && (
                    <> · {t(locale, "admin.reports.reportedBy")}: <span className="text-ml-fg">@{report.reporter}</span></>
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end justify-between h-full gap-3">
              <span className="text-ml-fg-muted text-[11px]">{report.date}</span>
              <div className="flex gap-2">
                <button onClick={() => setSelectedReport(report)} className="px-3 py-1.5 bg-ml-danger/10 text-ml-danger-text rounded-md hover:bg-ml-danger/20 border border-ml-danger/30 transition-colors text-[11px] font-medium">
                  {t(locale, "admin.reports.takeAction")}
                </button>
                <button onClick={() => dismissReport(report.id)} className="px-3 py-1.5 bg-ml-canvas text-ml-fg-muted border border-ml-line rounded-md hover:bg-ml-raised transition-colors text-[11px] font-medium">
                  {t(locale, "admin.reports.dismiss")}
                </button>
              </div>
            </div>
          </div>
        ))}

        {tab === "takedowns" &&
          takedowns.map((item) => (
            <div key={item.id} className="bg-ml-surface rounded-2xl border border-ml-line p-5 flex items-center justify-between shadow-ml-card">
              <div>
                <h3 className="text-[14px] text-ml-fg-strong font-medium mb-1">{item.name}</h3>
                <p className="text-ml-fg-subtle text-[11px]">
                  {t(locale, "admin.takedowns.owner")}: <span className="text-ml-accent-text">@{item.owner}</span>
                  {item.reason && <> · {item.reason}</>} · {item.date}
                </p>
              </div>
              <button onClick={() => restore(item.id)} className="px-3 py-1.5 bg-ml-ok/10 text-ml-ok-text rounded-md hover:bg-ml-ok/20 border border-ml-ok/30 transition-colors text-[11px] font-medium">
                {t(locale, "admin.takedowns.restore")}
              </button>
            </div>
          ))}

        {tab !== "takedowns" && loaded && visible.length === 0 && (
          <div className="text-center py-12 text-ml-fg-subtle bg-ml-surface rounded-2xl border border-ml-line border-dashed">
            <CheckCircle className="w-10 h-10 mx-auto mb-3 text-ml-ok-text/50" />
            <p className="text-[13px]">{t(locale, "admin.reports.empty")}</p>
          </div>
        )}
        {!loaded && (
          <div className="text-center py-12 text-ml-fg-muted">
            <Loader2 className="w-5 h-5 animate-spin inline" />
          </div>
        )}
        {tab === "takedowns" && loaded && takedowns.length === 0 && (
          <div className="text-center py-12 text-ml-fg-subtle bg-ml-surface rounded-2xl border border-ml-line border-dashed">
            <CheckCircle className="w-10 h-10 mx-auto mb-3 text-ml-ok-text/50" />
            <p className="text-[13px]">{t(locale, "admin.takedowns.empty")}</p>
          </div>
        )}
      </div>

      {selectedReport && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ml-scrim backdrop-blur-sm">
          <div className="bg-ml-surface border border-ml-line rounded-2xl p-6 w-full max-w-sm shadow-ml-pop text-[12px]">
            <h3 className="text-[15px] text-ml-fg-strong mb-4 border-b border-ml-line pb-3 font-medium">
              {t(locale, selectedReport.category === "content" ? "admin.reports.dialog.content" : "admin.reports.dialog.account")}
            </h3>
            <div className="mb-5 space-y-1.5 bg-ml-canvas border border-ml-line p-4 rounded-lg">
              <p className="text-ml-fg-muted text-[11px]">{t(locale, "admin.reports.targetUser")}: <span className="text-ml-fg-strong">@{selectedReport.user}</span></p>
              <p className="text-ml-fg-muted text-[11px]">{t(locale, "admin.reports.reportType")}: <span className="text-ml-danger-text">{reportTypeLabel(locale, selectedReport.type)}</span></p>
              {selectedReport.track && <p className="text-ml-fg-muted text-[11px]">{t(locale, "admin.reports.track")}: <span className="text-ml-fg-strong">{selectedReport.track}</span></p>}
            </div>

            {!actionable && (
              <p className="mb-4 text-[11px] text-ml-warn-text">{t(locale, "admin.reports.unlinked")}</p>
            )}

            <div className="space-y-2 mb-3">
              {selectedReport.category === "content" ? (
                <>
                  <button
                    disabled={busy || !actionable || (apiMode && !selectedReport.projectId)}
                    onClick={() => applyAction("remove_content", "Removed reported track")}
                    className={danger}
                  >
                    {t(locale, apiMode ? "admin.reports.action.remove" : "admin.reports.offline.remove")}
                  </button>
                  <button
                    disabled={busy || !actionable}
                    onClick={() => applyAction("warn", "Issued warning")}
                    className={neutral}
                  >
                    {tf(locale, apiMode ? "admin.reports.action.warn" : "admin.reports.offline.warn", { user: selectedReport.user })}
                  </button>
                </>
              ) : (
                <>
                  <button
                    disabled={busy || !actionable}
                    onClick={() => applyAction("ban", "Banned account")}
                    className={danger}
                  >
                    {tf(locale, "admin.reports.action.ban", { user: selectedReport.user })}
                  </button>
                  <button
                    disabled={busy || !actionable}
                    onClick={() => applyAction("suspend", "Suspended account 7 days")}
                    className={neutral}
                  >
                    {t(locale, apiMode ? "admin.reports.action.suspend" : "admin.reports.offline.suspend")}
                  </button>
                </>
              )}
            </div>
            {apiMode && (
              <p className="mb-5 text-[11px] text-ml-fg-subtle">
                {t(locale, selectedReport.category === "content" ? "admin.reports.hint.remove" : "admin.reports.hint.suspend")}
              </p>
            )}

            <div className="flex justify-end">
              <button onClick={() => setSelectedReport(null)} className="px-4 py-2 text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-raised rounded-lg transition-colors">
                {t(locale, "common.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SystemLogsView() {
  const locale = useLocaleStore((s) => s.locale);
  const settings = useAppSettings();
  const enhanced = Boolean(settings.enhancedAuditTrail);
  const compact = Boolean(settings.compactTables);

  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [text, setText] = useState("");
  const [adminFilter, setAdminFilter] = useState("");

  useEffect(() => {
    adminService.listLogs().then(setLogs);
  }, []);

  const admins = useMemo(() => [...new Set(logs.map((l) => l.admin))].sort(), [logs]);
  const filtered = useMemo(() => {
    const needle = text.trim().toLowerCase();
    return logs.filter(
      (l) =>
        (!adminFilter || l.admin === adminFilter) &&
        (!needle || l.action.toLowerCase().includes(needle) || l.admin.toLowerCase().includes(needle))
    );
  }, [logs, text, adminFilter]);
  const isFiltered = Boolean(text.trim() || adminFilter);

  const clearFilter = () => {
    setText("");
    setAdminFilter("");
  };

  /** Downloads exactly what is currently shown (filter applied). */
  const downloadLogs = () => {
    const csv = toCsv(
      ["Time", "Admin", "Action"],
      filtered.map((l) => [l.createdAt ?? l.time, l.admin, l.action])
    );
    downloadCsv(csvFilename("logs"), csv);
    toast.success(`${t(locale, "admin.logs.exported")} (${filtered.length})`);
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-[16px] text-ml-fg-strong font-bold tracking-tight">{t(locale, "admin.logs.title")}</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setFilterOpen((o) => !o)}
            className={`px-4 py-2 border rounded-lg transition-colors text-[12px] font-medium shadow-sm ${
              filterOpen || isFiltered
                ? "bg-ml-accent/10 text-ml-accent-text border-ml-accent/40"
                : "bg-ml-raised text-ml-fg-strong border-ml-line hover:bg-ml-raised-hover"
            }`}
          >
            {t(locale, "admin.logs.filter")}
          </button>
          <button
            onClick={downloadLogs}
            disabled={filtered.length === 0}
            className="px-4 py-2 bg-ml-accent text-white rounded-full hover:bg-ml-accent-hover transition-colors text-[12px] font-medium shadow-sm shadow-ml-accent/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t(locale, "admin.logs.download")}
          </button>
        </div>
      </div>

      {filterOpen && (
        <div className="flex flex-wrap items-center gap-2 mb-4 bg-ml-surface border border-ml-line rounded-2xl p-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ml-fg-muted" />
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t(locale, "admin.logs.search")}
              className="w-full bg-ml-canvas text-ml-fg pl-8 pr-3 py-1.5 rounded-md border border-ml-line focus:border-ml-accent focus:outline-none text-[12px]"
            />
          </div>
          <select
            value={adminFilter}
            onChange={(e) => setAdminFilter(e.target.value)}
            className="bg-ml-canvas text-ml-fg px-2.5 py-1.5 rounded-md border border-ml-line focus:border-ml-accent focus:outline-none text-[12px]"
          >
            <option value="">{t(locale, "admin.logs.allAdmins")}</option>
            {admins.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          {isFiltered && (
            <button
              onClick={clearFilter}
              className="flex items-center gap-1 px-2.5 py-1.5 text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-raised rounded-md text-[12px]"
            >
              <X className="w-3.5 h-3.5" />
              {t(locale, "admin.logs.clear")}
            </button>
          )}
          <span className="text-ml-fg-subtle text-[11px] ml-auto">
            {filtered.length}/{logs.length} {t(locale, "admin.logs.shown")}
          </span>
        </div>
      )}

      <div className="bg-ml-surface rounded-2xl border border-ml-line p-2 shadow-ml-card">
        {logs.length === 0 && <p className="text-center text-ml-fg-subtle py-8 text-[13px]">{t(locale, "admin.logs.empty")}</p>}
        {logs.length > 0 && filtered.length === 0 && (
          <p className="text-center text-ml-fg-subtle py-8 text-[13px]">{t(locale, "admin.logs.noMatch")}</p>
        )}
        {filtered.map((log) => (
          <div
            key={log.id}
            className={`flex items-center gap-4 border-b border-ml-line/50 last:border-0 hover:bg-ml-hover transition-colors rounded-lg ${
              compact ? "px-3 py-1.5" : "p-3"
            }`}
          >
            <div className="w-2 h-2 rounded-full bg-ml-accent flex-shrink-0" />
            <div className="flex-1">
              <p className="text-ml-fg text-[13px]">{log.action}</p>
              <p className="text-ml-fg-muted text-[11px] mt-0.5">
                {t(locale, "admin.logs.initiatedBy")}: {log.admin}
              </p>
            </div>
            <span className="text-ml-fg-muted text-[11px] font-mono bg-ml-canvas border border-ml-line px-2.5 py-1 rounded-md">
              {logTime(log, enhanced)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "overview";
  const [query, setQuery] = useState("");
  const locale = useLocaleStore((s) => s.locale);

  const sidebarLinks = adminSidebarLinks(locale);

  const renderContent = () => {
    switch (activeTab) {
      case "users":
        return <UserManagementView query={query} />;
      case "reports":
        return <ReportedContentView />;
      case "logs":
        return <SystemLogsView />;
      case "settings":
        return <SettingsPanel variant="admin" />;
      default:
        return <OverviewView />;
    }
  };

  const getHeaderTitle = () => {
    if (activeTab === "settings") return t(locale, "settings.title.admin");
    return sidebarLinks.find((l) => l.id === activeTab)?.label || t(locale, "nav.overview");
  };

  return (
    <SidebarLayout
      title="MusicLab"
      sidebarLinks={sidebarLinks}
      activeId={activeTab}
      avatarColor="from-ml-danger to-ml-accent"
      headerCenter={<h1 className="text-[16px] text-ml-fg-strong font-bold tracking-tight">{getHeaderTitle()}</h1>}
      headerActions={
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ml-fg-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(locale, "admin.search")}
            className="w-56 bg-ml-canvas text-ml-fg pl-8 pr-3 h-9 rounded-full border border-ml-line focus:border-ml-accent focus:outline-none transition-colors text-[12px]"
          />
        </div>
      }
    >
      {renderContent()}
    </SidebarLayout>
  );
}
