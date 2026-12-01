import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { client, startTestApp, type TestApp } from "./helpers.js";

let app: TestApp;
let api: ReturnType<typeof client>;

beforeAll(async () => {
  app = await startTestApp();
  api = client(app.base);
});
afterAll(() => app.close());

describe("auth", () => {
  it("signs up a Creator, then logs in by email or username", async () => {
    const { token } = await api.signup("alice");
    const me = await api.get("/api/auth/me", token);
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ username: "alice", role: "creator", status: "Active" });

    expect((await api.login("alice@test.dev", "secret1234")).status).toBe(200);
    expect((await api.login("ALICE", "secret1234")).status).toBe(200);
  });

  it("rejects duplicate emails, bad passwords and unknown accounts", async () => {
    await api.signup("dup");
    const again = await api.post("/api/auth/signup", undefined, {
      email: "dup@test.dev",
      username: "dup2",
      password: "secret1234",
    });
    expect(again.status).toBe(409);

    expect((await api.login("dup@test.dev", "wrong-password")).status).toBe(401);
    expect((await api.login("nobody@test.dev", "x")).status).toBe(401);

    const sameName = await api.post("/api/auth/signup", undefined, {
      email: "dup-other@test.dev",
      username: "DUP",
      password: "secret1234",
    });
    expect(sameName.status).toBe(409);
    expect(JSON.stringify(sameName.body)).not.toMatch(/duplicate key/i);
  });

  it("requires a valid token", async () => {
    expect((await api.get("/api/auth/me")).status).toBe(401);
    expect((await api.get("/api/auth/me", "not-a-jwt")).status).toBe(401);
  });

  it("resets a password for an existing email", async () => {
    await api.signup("resetme");
    const missing = await api.post("/api/auth/reset-password", undefined, {
      email: "nobody-reset@test.dev",
    });
    expect(missing.status).toBe(404);

    const check = await api.post("/api/auth/reset-password", undefined, { email: "resetme@test.dev" });
    expect(check.status).toBe(200);

    const tooShort = await api.post("/api/auth/reset-password", undefined, {
      email: "resetme@test.dev",
      password: "no",
    });
    expect(tooShort.status).toBe(400);

    const changed = await api.post("/api/auth/reset-password", undefined, {
      email: "resetme@test.dev",
      password: "brandnew1",
    });
    expect(changed.status).toBe(200);
    expect((await api.login("resetme@test.dev", "secret1234")).status).toBe(401);
    expect((await api.login("resetme@test.dev", "brandnew1")).status).toBe(200);
  });

  it("seeds working demo accounts", async () => {
    const admin = await api.login("admin@musiclab.com");
    expect(admin.status).toBe(200);
    expect(admin.body.user.role).toBe("admin");
    expect((await api.login("creator@musiclab.com")).status).toBe(200);
  });
});

describe("account settings (PATCH /api/auth/me)", () => {
  it("returns locale and settings, merging partial patches instead of replacing", async () => {
    const { token } = await api.signup("settingsuser");

    const first = await api.patch("/api/auth/me", token, { profileMeta: { locale: "vi" } });
    expect(first.body.user.profileMeta.locale).toBe("vi");

    const second = await api.patch("/api/auth/me", token, {
      profileMeta: { settings: { snapToGrid: false, defaultPrivacy: "private" } },
    });
    expect(second.body.user.profileMeta.locale).toBe("vi");
    expect(second.body.user.profileMeta.settings).toMatchObject({ snapToGrid: false, defaultPrivacy: "private" });

    const third = await api.patch("/api/auth/me", token, { profileMeta: { settings: { hqPreview: false } } });
    expect(third.body.user.profileMeta.settings).toMatchObject({
      snapToGrid: false,
      defaultPrivacy: "private",
      hqPreview: false,
    });

    const fresh = await api.get("/api/auth/me", token);
    expect(fresh.body.user.profileMeta.settings.defaultPrivacy).toBe("private");
  });

  it("validates values and keeps accounts isolated", async () => {
    const a = await api.signup("iso_a");
    const b = await api.signup("iso_b");

    const bad = await api.patch("/api/auth/me", a.token, { profileMeta: { settings: { defaultPrivacy: "friends" } } });
    expect(bad.status).toBe(400);

    await api.patch("/api/auth/me", a.token, { profileMeta: { settings: { snapToGrid: false } } });
    const other = await api.get("/api/auth/me", b.token);
    expect(other.body.user.profileMeta?.settings?.snapToGrid).toBeUndefined();
  });
});
