import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { useLocaleStore } from "../../store/localeStore";
import { t, type I18nKey } from "../../lib/i18n";
import { REPORT_TYPES, reportService, type ReportTarget, type ReportType } from "../../services/reports";

interface ReportDialogProps {
  /** Dialog title, already translated (differs for "project" vs "user"). */
  title: string;
  target: ReportTarget;
  onClose: () => void;
}

/** Shared by the Editor's Help menu (report the project) and the Collaborators panel (report a user). */
export function ReportDialog({ title, target, onClose }: ReportDialogProps) {
  const locale = useLocaleStore((s) => s.locale);
  const [type, setType] = useState<ReportType>(
    target.category === "content" ? "Inappropriate Content" : "Harassment"
  );
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    setSending(true);
    try {
      await reportService.submit(target, type, reason);
      toast.success(t(locale, "report.sent"));
      onClose();
    } catch (err) {
      // The server's message explains duplicates / not-allowed cases.
      toast.error(err instanceof Error ? err.message : t(locale, "report.failed"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-ml-scrim z-[110] flex items-center justify-center" onClick={onClose}>
      <div
        className="bg-ml-surface border border-ml-line rounded-[4px] shadow-2xl w-full max-w-sm overflow-hidden text-[12px] text-ml-fg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-3 py-2 border-b border-ml-line bg-ml-canvas">
          <h3 className="text-ml-fg-strong font-medium">{title}</h3>
          <button onClick={onClose} className="text-ml-fg-muted hover:text-ml-fg-strong" aria-label={t(locale, "report.cancel")}>
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-3">
          <div>
            <label className="text-[11px] text-ml-fg-muted block mb-1">{t(locale, "report.reason")}</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ReportType)}
              className="w-full bg-ml-canvas border border-ml-line rounded-lg px-3 py-2 text-ml-fg-strong focus:outline-none focus:border-ml-accent"
            >
              {REPORT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {t(locale, `report.type.${value}` as I18nKey)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-ml-fg-muted block mb-1">{t(locale, "report.details")}</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder={t(locale, "report.detailsPlaceholder")}
              className="w-full bg-ml-canvas border border-ml-line rounded-lg px-3 py-2 text-ml-fg-strong focus:outline-none focus:border-ml-accent resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={onClose} className="px-3 py-1.5 text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover rounded-full">
              {t(locale, "report.cancel")}
            </button>
            <button
              onClick={submit}
              disabled={sending}
              className="px-3 py-1.5 bg-ml-danger hover:bg-ml-danger-hover text-white font-medium rounded-full disabled:opacity-60"
            >
              {t(locale, "report.send")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
