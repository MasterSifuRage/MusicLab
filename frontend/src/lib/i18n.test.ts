import { describe, expect, it } from "vitest";
import { i18nDict, t, tf } from "./i18n";

const enKeys = Object.keys(i18nDict.en);
const viKeys = Object.keys(i18nDict.vi);

describe("i18n dictionaries", () => {
  it("have exactly the same keys in English and Vietnamese", () => {
    expect(enKeys.filter((k) => !(k in i18nDict.vi))).toEqual([]);
    expect(viKeys.filter((k) => !(k in i18nDict.en))).toEqual([]);
  });

  it("have no empty strings", () => {
    for (const locale of ["en", "vi"] as const) {
      const empty = Object.entries(i18nDict[locale]).filter(([, v]) => !String(v).trim());
      expect(empty.map(([k]) => k)).toEqual([]);
    }
  });

  it("use the same {placeholders} in both languages", () => {
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    const mismatched = enKeys.filter(
      (k) => JSON.stringify(vars((i18nDict.en as Record<string, string>)[k])) !==
        JSON.stringify(vars((i18nDict.vi as Record<string, string>)[k]))
    );
    expect(mismatched).toEqual([]);
  });
});

describe("t / tf", () => {
  it("returns the localized string and interpolates placeholders", () => {
    const key = enKeys.find((k) => /\{\w+\}/.test((i18nDict.en as Record<string, string>)[k]))!;
    const name = (i18nDict.en as Record<string, string>)[key].match(/\{(\w+)\}/)![1];
    expect(tf("en", key as never, { [name]: "XYZ" })).toContain("XYZ");
    expect(tf("vi", key as never, { [name]: "XYZ" })).toContain("XYZ");
    expect(t("vi", "settings.saveError" as never)).not.toBe(t("en", "settings.saveError" as never));
  });
});
