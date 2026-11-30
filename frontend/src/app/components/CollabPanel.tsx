import React, { useState } from "react";
import { Users, UserPlus, X, Eye, Pencil } from "lucide-react";
import { collabService } from "../../services/collab";
import { useCollabStore } from "../../store/collabStore";
import { useAuthStore } from "../../store/authStore";
import { useLocaleStore } from "../../store/localeStore";
import { t, tf, type I18nKey } from "../../lib/i18n";
import { ReportDialog } from "./ReportDialog";
import type { ProjectMember } from "../../types";
import { toast } from "sonner";

interface CollabPanelProps {
  projectId: string;
  isOwner: boolean;
}

export function CollabPanel({ projectId, isOwner }: CollabPanelProps) {
  const connected = useCollabStore((s) => s.connected);
  const members = useCollabStore((s) => s.members);
  const myRole = useCollabStore((s) => s.myRole);
  const lastRemote = useCollabStore((s) => s.lastRemoteEditor);
  const me = useAuthStore((s) => s.user);
  const locale = useLocaleStore((s) => s.locale);
  const [reporting, setReporting] = useState<ProjectMember | null>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"editor" | "viewer">("editor");
  const [loading, setLoading] = useState(false);

  if (!collabService.isAvailable()) return null;

  const refreshMembers = async () => {
    const data = await collabService.listMembers(projectId);
    useCollabStore.getState().setMembers(data.members);
    useCollabStore.getState().setMyRole(data.myRole as "owner" | "editor" | "viewer");
  };

  const handleInvite = async () => {
    if (!email.trim()) return;
    setLoading(true);
    try {
      await collabService.invite(projectId, email.trim(), inviteRole);
      toast.success(tf(locale, "collab.invited", { email }));
      setEmail("");
      await refreshMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t(locale, "collab.inviteFailed"));
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (member: ProjectMember) => {
    if (member.role === "owner") return;
    try {
      await collabService.removeMember(projectId, member.id);
      await refreshMembers();
      toast.success(t(locale, "collab.removed"));
    } catch {
      toast.error(t(locale, "collab.removeFailed"));
    }
  };

  const roleIcon = (role: string) => {
    if (role === "viewer") return <Eye className="w-3 h-3" />;
    return <Pencil className="w-3 h-3" />;
  };

  return (
    <div className="relative">
      <button
        onClick={() => {
          setOpen((v) => !v);
          if (!open) refreshMembers().catch(() => {});
        }}
        className={`flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] text-[11px] ${
          connected ? "bg-ml-accent/20 text-ml-accent-text" : "bg-ml-raised text-ml-fg-muted"
        }`}
        title={t(locale, "collab.title")}
      >
        <Users className="w-3.5 h-3.5" />
        {members.length || "—"}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-64 bg-ml-surface border border-ml-line shadow-2xl rounded-[4px] z-50 text-[11px]">
          <div className="flex items-center justify-between px-3 py-2 border-b border-ml-line">
            <span className="text-ml-fg-strong font-medium">{t(locale, "collab.title")}</span>
            <button onClick={() => setOpen(false)} className="text-ml-fg-muted hover:text-ml-fg-strong">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-2 space-y-1 max-h-40 overflow-y-auto">
            {members.map((m) => (
              <div key={m.userId} className="flex items-center justify-between px-2 py-1 rounded hover:bg-ml-raised">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-ml-accent-text">{roleIcon(m.role)}</span>
                  <span className="truncate text-ml-fg">{m.username}</span>
                  <span className="text-ml-fg-subtle text-[9px]">{t(locale, `collab.role.${m.role}` as I18nKey)}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {m.userId !== me?.id && (
                    <button onClick={() => setReporting(m)} className="text-ml-fg-subtle hover:text-ml-warn-text text-[9px]">
                      {t(locale, "report.member")}
                    </button>
                  )}
                  {isOwner && m.role !== "owner" && (
                    <button onClick={() => handleRemove(m)} className="text-ml-fg-subtle hover:text-red-400 text-[9px]">
                      {t(locale, "collab.remove")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {isOwner && (
            <div className="p-2 border-t border-ml-line space-y-2">
              <div className="flex gap-1">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@musiclab.com"
                  className="flex-1 bg-ml-canvas border border-ml-line rounded px-2 py-1 text-ml-fg focus:outline-none focus:border-ml-accent"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as "editor" | "viewer")}
                  className="bg-ml-canvas border border-ml-line rounded px-1 text-ml-fg"
                >
                  <option value="editor">{t(locale, "collab.roleOption.editor")}</option>
                  <option value="viewer">{t(locale, "collab.roleOption.viewer")}</option>
                </select>
              </div>
              <button
                onClick={handleInvite}
                disabled={loading}
                className="w-full flex items-center justify-center gap-1 py-1 bg-ml-accent hover:bg-ml-accent-hover text-white rounded disabled:opacity-50"
              >
                <UserPlus className="w-3 h-3" />
                {t(locale, "collab.invite")}
              </button>
            </div>
          )}

          <div className="px-3 py-2 border-t border-ml-line text-[9px] text-ml-fg-subtle">
            {connected ? (
              <>
                {t(locale, myRole === "viewer" ? "collab.liveViewOnly" : "collab.live")}
                {lastRemote && ` · ${tf(locale, "collab.lastEdit", { name: lastRemote })}`}
              </>
            ) : (
              t(locale, "collab.connecting")
            )}
          </div>
        </div>
      )}

      {reporting && (
        <ReportDialog
          title={tf(locale, "report.title.user", { user: reporting.username })}
          target={{ category: "account", projectId, reportedUserId: reporting.userId }}
          onClose={() => setReporting(null)}
        />
      )}
    </div>
  );
}
