import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Search, Ban, CheckCircle, Loader2, AlertTriangle, X } from "lucide-react";
import { toast } from "sonner";
import { SidebarLayout } from "../components/SidebarLayout";
import { SettingsPanel } from "../components/SettingsPanel";
import { useLocaleStore } from "../../store/localeStore";
import { t, tf } from "../../lib/i18n";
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
    { label: "Total Users", value: stats.totalUsers.toLocaleString(), color: "#3b82f6" },
    { label: "Active Projects", value: stats.activeProjects.toLocaleString(), color: "#10b981" },
    { label: "Banned Accounts", value: stats.bannedAccounts.toLocaleString(), color: "#ef4444" },
  ];

  return (
    <div className="p-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
        {cards.map((stat, idx) => (
          <div key={idx} className="bg-[#252526] rounded-xl p-5 border border-[#3e3e42] shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[#888888] text-[11px] uppercase tracking-wide">{stat.label}</span>
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stat.color }} />
            </div>
            <div className="text-[20px] text-[#eeeeee] font-medium font-mono">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#252526] rounded-xl border border-[#3e3e42] overflow-hidden shadow-sm">
          <div className="px-5 py-3 border-b border-[#3e3e42] bg-[#1e1e1e]">
            <h2 className="text-[12px] text-[#eeeeee] uppercase tracking-wide">Recent System Activity</h2>
          </div>
          <div className="p-5 space-y-3">
            {logs.length === 0 && <p className="text-[#666666] text-[12px]">No recent activity.</p>}
            {logs.slice(0, 4).map((log) => (
              <div key={log.id} className="flex justify-between items-center pb-3 border-b border-[#3e3e42] last:border-0 last:pb-0">
                <div>
                  <p className="text-[#cccccc] text-[12px]">{log.action}</p>
                  <p className="text-[#666666] text-[10px] mt-1">{log.admin}</p>
                </div>
                <span className="text-[#888888] text-[10px]">{logTime(log, Boolean(settings.enhancedAuditTrail))}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#252526] rounded-xl border border-[#3e3e42] overflow-hidden flex flex-col justify-center items-center p-8 text-center shadow-sm">
          <div className="w-12 h-12 bg-[#059669]/10 rounded-full flex items-center justify-center mb-4 border border-[#059669]/20 shadow-inner">
            <CheckCircle className="w-6 h-6 text-[#059669]" />
          </div>
          <h3 className="text-[15px] text-[#eeeeee] mb-2 font-medium">System Status: Optimal</h3>
          <p className="text-[#888888] text-[12px] max-w-xs">All services are running normally with no reported downtime in the last 30 days.</p>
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
    toast.success(`${user.username} ${next === "Banned" ? "disabled" : "enabled"}.`);
    refresh();
  };

  const liftSuspension = async (user: User) => {
    try {
      await adminService.liftSuspension(user.id);
      toast.success(t(locale, "admin.users.lifted"));
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not lift the suspension.");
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
        <h2 className="text-[14px] text-[#eeeeee] font-medium tracking-wide uppercase">User Management</h2>
        <button
          onClick={exportUsers}
          disabled={loading || filtered.length === 0}
          className="bg-[#333333] border border-[#3e3e42] text-[#eeeeee] px-4 py-2 rounded-lg hover:bg-[#444444] transition-colors text-[12px] font-medium shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {t(locale, "admin.users.export")}
        </button>
      </div>

      <div className="bg-[#252526] rounded-xl border border-[#3e3e42] overflow-hidden shadow-sm">
        <div className="overflow-x-auto no-scrollbar">
          <table className={`w-full text-[13px] ${settings.compactTables ? "[&_td]:py-1.5" : ""}`}>
            <thead>
              <tr className="border-b border-[#3e3e42] bg-[#1e1e1e]">
                <th className="text-left px-6 py-3 text-[#666666] font-medium uppercase tracking-wider text-[11px]">Username</th>
                <th className="text-left px-6 py-3 text-[#666666] font-medium uppercase tracking-wider text-[11px]">Email</th>
                <th className="text-left px-6 py-3 text-[#666666] font-medium uppercase tracking-wider text-[11px]">Role</th>
                <th className="text-left px-6 py-3 text-[#666666] font-medium uppercase tracking-wider text-[11px]">Status</th>
                <th className="text-left px-6 py-3 text-[#666666] font-medium uppercase tracking-wider text-[11px] w-44">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.id} className="border-b border-[#3e3e42]/50 hover:bg-[#2a2a2d] transition-colors">
                  <td className="px-6 py-4 text-[#eeeeee] font-medium">{user.username}</td>
                  <td className="px-6 py-4 text-[#888888]">{user.email}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-block px-2 py-1 text-[10px] rounded-full font-medium border uppercase tracking-wider ${
                      user.role === "admin" ? "bg-[#e11d48]/10 text-[#e11d48] border-[#e11d48]/30" : "bg-[#0ea5e9]/10 text-[#0ea5e9] border-[#0ea5e9]/30"
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {isSuspended(user) && user.status === "Active" ? (
                      <span className="inline-block px-2 py-1 text-[10px] rounded-full font-medium border tracking-wider bg-[#f59e0b]/10 text-[#f59e0b] border-[#f59e0b]/30">
                        {tf(locale, "admin.users.suspended", { date: new Date(user.suspendedUntil!).toLocaleDateString() })}
                      </span>
                    ) : (
                      <span className={`inline-block px-2 py-1 text-[10px] rounded-full font-medium border uppercase tracking-wider ${
                        user.status === "Active" ? "bg-[#059669]/10 text-[#059669] border-[#059669]/30" : "bg-[#e11d48]/10 text-[#e11d48] border-[#e11d48]/30"
                      }`}>
                        {user.status}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {user.role === "admin" ? (
                      <span className="text-[#666666] text-[11px]">—</span>
                    ) : user.status === "Active" ? (
                      <div className="flex items-center gap-1">
                        {isSuspended(user) && (
                          <button onClick={() => liftSuspension(user)} className="text-[#f59e0b] hover:text-[#d97706] transition-colors text-[11px] font-medium p-1.5 rounded-md hover:bg-[#f59e0b]/10">
                            {t(locale, "admin.users.lift")}
                          </button>
                        )}
                        <button onClick={() => toggleUserStatus(user)} className="flex items-center gap-1.5 text-[#e11d48] hover:text-[#be123c] transition-colors text-[11px] font-medium p-1.5 rounded-md hover:bg-[#e11d48]/10">
                          <Ban className="w-4 h-4" />
                          Disable
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => toggleUserStatus(user)} className="text-[#059669] hover:text-[#047857] transition-colors text-[11px] font-medium flex items-center gap-1.5 p-1.5 rounded-md hover:bg-[#059669]/10">
                        <CheckCircle className="w-4 h-4" />
                        Enable
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {loading && (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-[#888888]"><Loader2 className="w-5 h-5 animate-spin inline" /></td></tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-[#888888]">No users found.</td></tr>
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

  const refresh = async () => {
    setReports(await adminService.listReports());
    setTakedowns(await adminService.listTakedowns());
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
      toast.error(err instanceof Error ? err.message : "Action failed.");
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
      toast.error(err instanceof Error ? err.message : "Could not dismiss the report.");
    }
  };

  const restore = async (id: string) => {
    try {
      await adminService.restoreProject(id);
      toast.success(t(locale, "admin.takedowns.restored"));
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not restore the project.");
    }
  };

  const tabBtn = (id: typeof tab, label: string) => (
    <button
      className={`px-4 py-1.5 rounded-md text-[12px] font-medium transition-colors ${tab === id ? "bg-[#333333] text-[#eeeeee] shadow-sm" : "text-[#888888] hover:text-white hover:bg-[#2a2a2d]"}`}
      onClick={() => setTab(id)}
    >
      {label}
    </button>
  );

  const actionBtn = "w-full text-left px-4 py-2.5 rounded-lg transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed";
  const danger = `${actionBtn} bg-[#e11d48]/10 hover:bg-[#e11d48]/20 border border-[#e11d48]/30 text-[#e11d48]`;
  const neutral = `${actionBtn} bg-[#333333] hover:bg-[#444444] border border-[#3e3e42] text-[#eeeeee]`;

  return (
    <div className="p-6 relative">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-[14px] text-[#eeeeee] font-medium tracking-wide uppercase">Reported Content & Accounts</h2>
        <div className="flex bg-[#1e1e1e] rounded-lg p-1 border border-[#3e3e42] shadow-sm">
          {tabBtn("content", "Content Reports")}
          {tabBtn("account", "Account Reports")}
          {apiMode && tabBtn("takedowns", `${t(locale, "admin.reports.tab.takedowns")}${takedowns.length ? ` (${takedowns.length})` : ""}`)}
        </div>
      </div>

      <div className="grid gap-3">
        {visible.map((report) => (
          <div key={report.id} className="bg-[#252526] rounded-xl border border-[#3e3e42] p-5 flex items-start justify-between shadow-sm hover:border-[#0ea5e9]/30 transition-colors">
            <div className="flex gap-4">
              <div className="w-10 h-10 bg-[#e11d48]/10 rounded-full flex items-center justify-center flex-shrink-0 border border-[#e11d48]/20">
                <AlertTriangle className="w-5 h-5 text-[#e11d48]" />
              </div>
              <div>
                <h3 className="text-[14px] text-[#eeeeee] font-medium mb-1">{report.type}</h3>
                {report.track && (
                  <p className="text-[#888888] text-[12px] mb-1">Track: <span className="text-[#cccccc]">{report.track}</span></p>
                )}
                {report.reason && (
                  <p className="text-[#888888] text-[12px] mb-1">Reason: <span className="text-[#cccccc]">{report.reason}</span></p>
                )}
                <p className="text-[#666666] text-[11px]">
                  Reported against: <span className="text-[#0ea5e9]">@{report.user}</span>
                  {report.reporter && (
                    <> · {t(locale, "admin.reports.reportedBy")}: <span className="text-[#cccccc]">@{report.reporter}</span></>
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end justify-between h-full gap-3">
              <span className="text-[#888888] text-[11px]">{report.date}</span>
              <div className="flex gap-2">
                <button onClick={() => setSelectedReport(report)} className="px-3 py-1.5 bg-[#e11d48]/10 text-[#e11d48] rounded-md hover:bg-[#e11d48]/20 border border-[#e11d48]/30 transition-colors text-[11px] font-medium">
                  Take Action
                </button>
                <button onClick={() => dismissReport(report.id)} className="px-3 py-1.5 bg-[#1e1e1e] text-[#888888] border border-[#3e3e42] rounded-md hover:bg-[#333333] transition-colors text-[11px] font-medium">
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        ))}

        {tab === "takedowns" &&
          takedowns.map((item) => (
            <div key={item.id} className="bg-[#252526] rounded-xl border border-[#3e3e42] p-5 flex items-center justify-between shadow-sm">
              <div>
                <h3 className="text-[14px] text-[#eeeeee] font-medium mb-1">{item.name}</h3>
                <p className="text-[#666666] text-[11px]">
                  {t(locale, "admin.takedowns.owner")}: <span className="text-[#0ea5e9]">@{item.owner}</span>
                  {item.reason && <> · {item.reason}</>} · {item.date}
                </p>
              </div>
              <button onClick={() => restore(item.id)} className="px-3 py-1.5 bg-[#059669]/10 text-[#059669] rounded-md hover:bg-[#059669]/20 border border-[#059669]/30 transition-colors text-[11px] font-medium">
                {t(locale, "admin.takedowns.restore")}
              </button>
            </div>
          ))}

        {tab !== "takedowns" && visible.length === 0 && (
          <div className="text-center py-12 text-[#666666] bg-[#252526] rounded-xl border border-[#3e3e42] border-dashed">
            <CheckCircle className="w-10 h-10 mx-auto mb-3 text-[#059669]/50" />
            <p className="text-[13px]">No pending reports in this category.</p>
          </div>
        )}
        {tab === "takedowns" && takedowns.length === 0 && (
          <div className="text-center py-12 text-[#666666] bg-[#252526] rounded-xl border border-[#3e3e42] border-dashed">
            <CheckCircle className="w-10 h-10 mx-auto mb-3 text-[#059669]/50" />
            <p className="text-[13px]">{t(locale, "admin.takedowns.empty")}</p>
          </div>
        )}
      </div>

      {selectedReport && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[#252526] border border-[#3e3e42] rounded-xl p-6 w-full max-w-sm shadow-2xl text-[12px]">
            <h3 className="text-[15px] text-[#eeeeee] mb-4 border-b border-[#3e3e42] pb-3 font-medium">
              Take Action on {selectedReport.category === "content" ? "Content" : "Account"}
            </h3>
            <div className="mb-5 space-y-1.5 bg-[#1e1e1e] border border-[#3e3e42] p-4 rounded-lg">
              <p className="text-[#888888] text-[11px]">Target User: <span className="text-[#eeeeee]">@{selectedReport.user}</span></p>
              <p className="text-[#888888] text-[11px]">Report Type: <span className="text-[#e11d48]">{selectedReport.type}</span></p>
              {selectedReport.track && <p className="text-[#888888] text-[11px]">Track: <span className="text-[#eeeeee]">{selectedReport.track}</span></p>}
            </div>

            {!actionable && (
              <p className="mb-4 text-[11px] text-[#f59e0b]">{t(locale, "admin.reports.unlinked")}</p>
            )}

            <div className="space-y-2 mb-3">
              {selectedReport.category === "content" ? (
                <>
                  <button
                    disabled={busy || !actionable || (apiMode && !selectedReport.projectId)}
                    onClick={() => applyAction("remove_content", "Removed reported track")}
                    className={danger}
                  >
                    {apiMode ? t(locale, "admin.reports.action.remove") : "Remove Reported Track"}
                  </button>
                  <button
                    disabled={busy || !actionable}
                    onClick={() => applyAction("warn", "Issued warning")}
                    className={neutral}
                  >
                    {apiMode ? tf(locale, "admin.reports.action.warn", { user: selectedReport.user }) : `Issue Warning to @${selectedReport.user}`}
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
                    {apiMode ? t(locale, "admin.reports.action.suspend") : "Suspend Account for 7 Days"}
                  </button>
                </>
              )}
            </div>
            {apiMode && (
              <p className="mb-5 text-[11px] text-[#666666]">
                {t(locale, selectedReport.category === "content" ? "admin.reports.hint.remove" : "admin.reports.hint.suspend")}
              </p>
            )}

            <div className="flex justify-end">
              <button onClick={() => setSelectedReport(null)} className="px-4 py-2 text-[#888888] hover:text-[#eeeeee] hover:bg-[#333333] rounded-lg transition-colors">
                Cancel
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
        <h2 className="text-[14px] text-[#eeeeee] font-medium tracking-wide uppercase">System Logs</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setFilterOpen((o) => !o)}
            className={`px-4 py-2 border rounded-lg transition-colors text-[12px] font-medium shadow-sm ${
              filterOpen || isFiltered
                ? "bg-[#0ea5e9]/10 text-[#0ea5e9] border-[#0ea5e9]/40"
                : "bg-[#333333] text-[#eeeeee] border-[#3e3e42] hover:bg-[#444444]"
            }`}
          >
            {t(locale, "admin.logs.filter")}
          </button>
          <button
            onClick={downloadLogs}
            disabled={filtered.length === 0}
            className="px-4 py-2 bg-[#0ea5e9] text-white rounded-lg hover:bg-[#0284c7] transition-colors text-[12px] font-medium shadow-sm shadow-[#0ea5e9]/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t(locale, "admin.logs.download")}
          </button>
        </div>
      </div>

      {filterOpen && (
        <div className="flex flex-wrap items-center gap-2 mb-4 bg-[#252526] border border-[#3e3e42] rounded-xl p-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#888888]" />
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t(locale, "admin.logs.search")}
              className="w-full bg-[#1e1e1e] text-[#cccccc] pl-8 pr-3 py-1.5 rounded-md border border-[#3e3e42] focus:border-[#0ea5e9] focus:outline-none text-[12px]"
            />
          </div>
          <select
            value={adminFilter}
            onChange={(e) => setAdminFilter(e.target.value)}
            className="bg-[#1e1e1e] text-[#cccccc] px-2.5 py-1.5 rounded-md border border-[#3e3e42] focus:border-[#0ea5e9] focus:outline-none text-[12px]"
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
              className="flex items-center gap-1 px-2.5 py-1.5 text-[#888888] hover:text-[#eeeeee] hover:bg-[#333333] rounded-md text-[12px]"
            >
              <X className="w-3.5 h-3.5" />
              {t(locale, "admin.logs.clear")}
            </button>
          )}
          <span className="text-[#666666] text-[11px] ml-auto">
            {filtered.length}/{logs.length} {t(locale, "admin.logs.shown")}
          </span>
        </div>
      )}

      <div className="bg-[#252526] rounded-xl border border-[#3e3e42] p-2 shadow-sm">
        {logs.length === 0 && <p className="text-center text-[#666666] py-8 text-[13px]">No logs recorded yet.</p>}
        {logs.length > 0 && filtered.length === 0 && (
          <p className="text-center text-[#666666] py-8 text-[13px]">{t(locale, "admin.logs.noMatch")}</p>
        )}
        {filtered.map((log) => (
          <div
            key={log.id}
            className={`flex items-center gap-4 border-b border-[#3e3e42]/50 last:border-0 hover:bg-[#2a2a2d] transition-colors rounded-lg ${
              compact ? "px-3 py-1.5" : "p-3"
            }`}
          >
            <div className="w-2 h-2 rounded-full bg-[#0ea5e9] flex-shrink-0" />
            <div className="flex-1">
              <p className="text-[#cccccc] text-[13px]">{log.action}</p>
              <p className="text-[#888888] text-[11px] mt-0.5">
                {t(locale, "admin.logs.initiatedBy")}: {log.admin}
              </p>
            </div>
            <span className="text-[#888888] text-[11px] font-mono bg-[#1e1e1e] border border-[#3e3e42] px-2.5 py-1 rounded-md">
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
      avatarColor="from-[#e11d48] to-[#0ea5e9]"
      headerCenter={<h1 className="text-[14px] text-[#eeeeee] font-medium tracking-wide uppercase">{getHeaderTitle()}</h1>}
      headerActions={
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#888888]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search users..."
            className="w-56 bg-[#1e1e1e] text-[#cccccc] pl-8 pr-3 py-1 rounded-[2px] border border-[#3e3e42] focus:border-[#0ea5e9] focus:outline-none transition-none text-[11px]"
          />
        </div>
      }
    >
      {renderContent()}
    </SidebarLayout>
  );
}
