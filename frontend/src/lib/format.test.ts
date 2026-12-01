import { describe, expect, it } from "vitest";
import { formatBytes, formatDuration, timeAgo } from "./format";

const NOW = Date.parse("2026-06-15T12:00:00Z");
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

describe("timeAgo", () => {
  it("handles each unit in English, with singular/plural", () => {
    expect(timeAgo(ago(0), "en", NOW)).toBe("just now");
    expect(timeAgo(ago(1), "en", NOW)).toBe("1 minute ago");
    expect(timeAgo(ago(5), "en", NOW)).toBe("5 minutes ago");
    expect(timeAgo(ago(60), "en", NOW)).toBe("1 hour ago");
    expect(timeAgo(ago(60 * 5), "en", NOW)).toBe("5 hours ago");
    expect(timeAgo(ago(60 * 24 * 3), "en", NOW)).toBe("3 days ago");
    expect(timeAgo(ago(60 * 24 * 14), "en", NOW)).toBe("2 weeks ago");
    expect(timeAgo(ago(60 * 24 * 90), "en", NOW)).toBe("3 months ago");
  });

  it("speaks Vietnamese", () => {
    expect(timeAgo(ago(0), "vi", NOW)).toBe("vừa xong");
    expect(timeAgo(ago(5), "vi", NOW)).toBe("5 phút trước");
    expect(timeAgo(ago(120), "vi", NOW)).toBe("2 giờ trước");
    expect(timeAgo(ago(60 * 24 * 3), "vi", NOW)).toBe("3 ngày trước");
    expect(timeAgo(ago(60 * 24 * 14), "vi", NOW)).toBe("2 tuần trước");
    expect(timeAgo(ago(60 * 24 * 90), "vi", NOW)).toBe("3 tháng trước");
  });

  it("treats a timestamp in the future as just now", () => {
    expect(timeAgo(ago(-10), "en", NOW)).toBe("just now");
  });
});

describe("formatBytes / formatDuration", () => {
  it("formats sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("formats durations as m:ss", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(600)).toBe("10:00");
  });
});
