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
    <div className="fixed inset-0 bg-black/60 z-[110] flex items-center justify-center" onClick={onClose}>
      <div
        className="bg-[#252526] border border-[#3e3e42] rounded-[4px] shadow-2xl w-full max-w-sm overflow-hidden text-[12px] text-[#cccccc]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#3e3e42] bg-[#1e1e1e]">
          <h3 className="text-white font-medium">{title}</h3>
          <button onClick={onClose} className="text-[#888888] hover:text-white" aria-label={t(locale, "report.cancel")}>
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-3">
          <div>
            <label className="text-[11px] text-[#888888] block mb-1">{t(locale, "report.reason")}</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ReportType)}
              className="w-full bg-[#1e1e1e] border border-[#3e3e42] rounded-[2px] px-2 py-1.5 text-[#eeeeee] focus:outline-none focus:border-[#0ea5e9]"
            >
              {REPORT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {t(locale, `report.type.${value}` as I18nKey)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-[#888888] block mb-1">{t(locale, "report.details")}</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder={t(locale, "report.detailsPlaceholder")}
              className="w-full bg-[#1e1e1e] border border-[#3e3e42] rounded-[2px] px-2 py-1.5 text-[#eeeeee] focus:outline-none focus:border-[#0ea5e9] resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={onClose} className="px-3 py-1.5 text-[#888888] hover:text-white hover:bg-[#333333] rounded-[2px]">
              {t(locale, "report.cancel")}
            </button>
            <button
              onClick={submit}
              disabled={sending}
              className="px-3 py-1.5 bg-[#e11d48] hover:bg-[#be123c] text-white font-medium rounded-[2px] disabled:opacity-60"
            >
              {t(locale, "report.send")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
