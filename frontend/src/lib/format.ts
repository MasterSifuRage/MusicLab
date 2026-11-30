export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDuration(seconds: number): string {
  if (!seconds || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

type TimeUnit = "minute" | "hour" | "day" | "week" | "month";

const VI_UNIT: Record<TimeUnit, string> = {
  minute: "phút",
  hour: "giờ",
  day: "ngày",
  week: "tuần",
  month: "tháng",
};

/** Relative time ("5 minutes ago" / "5 phút trước"). Pure: `now` is injectable for tests. */
export function timeAgo(iso: string, locale: "en" | "vi" = "en", now: number = Date.now()): string {
  const mins = Math.floor((now - new Date(iso).getTime()) / 60000);
  let unit: TimeUnit;
  let n: number;
  if (mins < 1) return locale === "vi" ? "vừa xong" : "just now";
  if (mins < 60) [unit, n] = ["minute", mins];
  else if (mins < 60 * 24) [unit, n] = ["hour", Math.floor(mins / 60)];
  else {
    const days = Math.floor(mins / (60 * 24));
    if (days < 7) [unit, n] = ["day", days];
    else if (days < 35) [unit, n] = ["week", Math.floor(days / 7)];
    else [unit, n] = ["month", Math.floor(days / 30)];
  }
  if (locale === "vi") return `${n} ${VI_UNIT[unit]} trước`;
  return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
}
