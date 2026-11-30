import { afterEach, describe, expect, it, vi } from "vitest";
import { applyTheme, DEFAULT_THEME, readStoredTheme, storeTheme, THEME_KEY } from "./theme";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("theme", () => {
  it("defaults to dark when nothing (or junk) is stored", () => {
    expect(DEFAULT_THEME).toBe("dark");
    vi.stubGlobal("localStorage", fakeStorage());
    expect(readStoredTheme()).toBe("dark");
    vi.stubGlobal("localStorage", fakeStorage({ [THEME_KEY]: "neon" }));
    expect(readStoredTheme()).toBe("dark");
  });

  it("round-trips the saved choice", () => {
    const store = fakeStorage();
    vi.stubGlobal("localStorage", store);
    storeTheme("light");
    expect(store.data[THEME_KEY]).toBe("light");
    expect(readStoredTheme()).toBe("light");
  });

  it("falls back to dark when storage is unavailable", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect(readStoredTheme()).toBe("dark");
  });

  it("writes the theme onto <html data-theme>", () => {
    const root = { dataset: {} as Record<string, string> };
    vi.stubGlobal("document", { documentElement: root });
    applyTheme("light");
    expect(root.dataset.theme).toBe("light");
  });
});
