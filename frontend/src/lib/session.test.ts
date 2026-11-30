import { beforeEach, describe, expect, it, vi } from "vitest";

// session.ts only needs localStorage + window.dispatchEvent; stub them for the node environment.
const store = new Map<string, string>();
const events: string[] = [];
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});
vi.stubGlobal("window", { dispatchEvent: (e: Event) => void events.push(e.type) });
vi.stubGlobal("Event", class { constructor(public type: string) {} });

import {
  DEFAULT_SETTINGS,
  getSettings,
  saveSettings,
  setSessionUserId,
  writeSettingsFor,
} from "./session";

beforeEach(() => {
  store.clear();
  events.length = 0;
});

describe("per-account settings", () => {
  it("returns defaults when nobody is signed in, and does not save", () => {
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
    saveSettings({ ...DEFAULT_SETTINGS, snapToGrid: false });
    expect(store.size).toBe(0);
  });

  it("keeps each account's settings separate", () => {
    setSessionUserId("alice");
    saveSettings({ ...DEFAULT_SETTINGS, snapToGrid: false });
    setSessionUserId("bob");
    expect(getSettings().snapToGrid).toBe(true);
    saveSettings({ ...DEFAULT_SETTINGS, hqPreview: false });
    setSessionUserId("alice");
    expect(getSettings()).toMatchObject({ snapToGrid: false, hqPreview: true });
  });

  it("fills missing keys from defaults and notifies listeners on write", () => {
    writeSettingsFor("alice", { autoScroll: false });
    setSessionUserId("alice");
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS, autoScroll: false });
    expect(events).toContain("musiclab-settings");
  });

  it("hands the legacy global settings to the first account that reads them", () => {
    store.set("musiclab.settings", JSON.stringify({ hqPreview: false }));
    setSessionUserId("alice");
    expect(getSettings().hqPreview).toBe(false);
    expect(store.has("musiclab.settings")).toBe(false);

    setSessionUserId("bob");
    expect(getSettings().hqPreview).toBe(true);
  });

  it("survives corrupted stored JSON", () => {
    store.set("musiclab.settings.alice", "{not json");
    setSessionUserId("alice");
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
