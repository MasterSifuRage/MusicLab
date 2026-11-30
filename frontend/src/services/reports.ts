import { apiFetch, isApiMode } from "../lib/api";
import { t, type I18nKey, type Locale } from "../lib/i18n";

/** Values stored on the server (and shown to admins); labels come from i18n `report.type.*`. */
export const REPORT_TYPES = [
  "Copyright Infringement",
  "Inappropriate Content",
  "Spam",
  "Harassment",
  "Impersonation",
  "Other",
] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

/** Localised label for a stored report type; unknown values are shown as-is. */
export function reportTypeLabel(locale: Locale, type?: string | null): string {
  if (!type) return "";
  return (REPORT_TYPES as readonly string[]).includes(type) ? t(locale, `report.type.${type}` as I18nKey) : type;
}

export type ReportTarget =
  | { category: "content"; projectId: string }
  | { category: "account"; projectId: string; reportedUserId: string };

export const reportService = {
  /** Reporting needs the server (moderators work from the Admin dashboard). */
  isAvailable(): boolean {
    return isApiMode();
  },

  async submit(target: ReportTarget, type: ReportType, reason: string): Promise<void> {
    await apiFetch("/api/reports", {
      method: "POST",
      body: JSON.stringify({ ...target, type, reason: reason.trim() || undefined }),
    });
  },
};
