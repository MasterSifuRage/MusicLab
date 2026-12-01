import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Bell } from "lucide-react";
import { useLocaleStore } from "../../store/localeStore";
import { t, tf, type Locale } from "../../lib/i18n";
import { timeAgo } from "../../lib/format";
import { notificationService } from "../../services/notifications";
import { reportTypeLabel } from "../../services/reports";
import type { AppNotification } from "../../types";

const POLL_MS = 60_000;

const reasonLabel = reportTypeLabel;

/** Builds the sentence from `type` + `data` so it follows the user's language. */
export function notificationText(locale: Locale, n: AppNotification): string {
  const d = n.data;
  switch (n.type) {
    case "invite":
      return tf(locale, "notif.invite", { by: d.by ?? "", project: d.project ?? "", role: d.role ?? "" });
    case "warning":
      return d.project
        ? tf(locale, "notif.warningProject", { project: d.project, reason: reasonLabel(locale, d.reason) })
        : tf(locale, "notif.warning", { reason: reasonLabel(locale, d.reason) });
    case "takedown":
      return tf(locale, "notif.takedown", { project: d.project ?? "", reason: reasonLabel(locale, d.reason) });
    case "restore":
      return tf(locale, "notif.restore", { project: d.project ?? "" });
    case "suspended":
      return tf(locale, "notif.suspended", {
        until: d.until ? new Date(d.until).toLocaleDateString() : "",
        reason: reasonLabel(locale, d.reason),
      });
  }
}

/** Shown only offline, where no server can create real notifications. */
const SAMPLE_ITEMS = [
  { id: "s1", text: 'Your track "Summer Vibes" hit 1,000 plays!', when: "2 hours ago", unread: false },
  { id: "s2", text: "DJMaster liked your comment.", when: "Yesterday", unread: true },
];

export function NotificationBell() {
  const locale = useLocaleStore((s) => s.locale);
  const navigate = useNavigate();
  const live = notificationService.isAvailable();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!live) return;
    try {
      const data = await notificationService.list();
      setItems(data.notifications);
      setUnread(data.unread);
    } catch {
      /* the bell is non-critical: keep the last known state */
    }
  }, [live]);

  useEffect(() => {
    if (!live) return;
    load();
    const timer = window.setInterval(load, POLL_MS);
    return () => window.clearInterval(timer);
  }, [live, load]);

  // Close when clicking outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const toggle = () => {
    setOpen((v) => !v);
    if (!open) load();
  };

  const markAll = async () => {
    if (!live) return;
    await notificationService.markRead().catch(() => {});
    load();
  };

  const openItem = async (n: AppNotification) => {
    if (!n.read) await notificationService.markRead([n.id]).catch(() => {});
    setOpen(false);
    load();
    if (n.link) navigate(n.link);
  };

  const showDot = live ? unread > 0 : SAMPLE_ITEMS.some((s) => s.unread);

  return (
    <div className="relative" ref={rootRef}>
      <button
        onClick={toggle}
        aria-label={t(locale, "notif.title")}
        className="relative w-9 h-9 flex items-center justify-center text-ml-fg-muted hover:text-ml-fg-strong transition-colors hover:bg-ml-hover rounded-full"
      >
        <Bell className="w-4 h-4" />
        {showDot && <span className="absolute top-[2px] right-[2px] w-1.5 h-1.5 bg-ml-danger rounded-full border border-ml-surface" />}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-ml-surface border border-ml-line rounded-2xl shadow-ml-pop py-1 z-50 overflow-hidden text-[11px]">
          <div className="px-3 py-2 border-b border-ml-line flex justify-between items-center bg-ml-canvas">
            <span className="text-ml-fg-strong font-medium">
              {t(locale, "notif.title")}
              {!live && (
                <span className="ml-2 text-[9px] text-ml-warn-text border border-ml-warn/40 rounded px-1 py-0.5">
                  {t(locale, "common.sampleData")}
                </span>
              )}
            </span>
            {live && unread > 0 && (
              <button onClick={markAll} className="text-[10px] text-ml-accent-text hover:underline">
                {t(locale, "notif.markAll")}
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-y-auto no-scrollbar">
            {live && items.length === 0 && (
              <p className="px-3 py-6 text-center text-ml-fg-subtle">{t(locale, "notif.empty")}</p>
            )}
            {live &&
              items.map((n) => (
                <div
                  key={n.id}
                  onClick={() => openItem(n)}
                  className={`px-3 py-2 border-b border-ml-line hover:bg-ml-hover transition-colors cursor-pointer ${n.read ? "" : "bg-ml-raised/30"}`}
                >
                  <div className="flex items-start gap-1.5">
                    {!n.read && <div className="w-1.5 h-1.5 mt-1 rounded-full bg-ml-accent shrink-0" />}
                    <p className="text-ml-fg-strong">{notificationText(locale, n)}</p>
                  </div>
                  <p className={`text-[10px] text-ml-fg-muted mt-0.5 ${n.read ? "" : "ml-3"}`}>{timeAgo(n.createdAt, locale)}</p>
                </div>
              ))}
            {!live &&
              SAMPLE_ITEMS.map((s) => (
                <div key={s.id} className={`px-3 py-2 border-b border-ml-line ${s.unread ? "bg-ml-raised/30" : ""}`}>
                  <p className="text-ml-fg-strong">{s.text}</p>
                  <p className="text-[10px] text-ml-fg-muted mt-0.5">{s.when}</p>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
