import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { client, startTestApp, type TestApp } from "./helpers.js";

let app: TestApp;
let api: ReturnType<typeof client>;
let adminToken: string;

/** owner + a project, with `member` invited as viewer. */
async function scenario(prefix: string) {
  const owner = await api.signup(`${prefix}_owner`);
  const member = await api.signup(`${prefix}_member`);
  const created = await api.post("/api/projects", owner.token, { name: `${prefix} project` });
  const projectId = created.body.project.id as string;
  const invite = await api.post(`/api/collab/${projectId}/members`, owner.token, {
    email: member.email,
    memberRole: "viewer",
  });
  expect(invite.status).toBe(201);
  return { owner, member, projectId };
}

async function openReports() {
  return (await api.get("/api/admin/reports", adminToken)).body.reports as any[];
}

async function notificationsOf(token: string) {
  return (await api.get("/api/notifications", token)).body as { notifications: any[]; unread: number };
}

beforeAll(async () => {
  app = await startTestApp();
  api = client(app.base);
  adminToken = (await api.login("admin@musiclab.com")).body.token;
});
afterAll(() => app.close());

describe("filing reports", () => {
  it("applies the reporting rules", async () => {
    const { owner, member, projectId } = await scenario("rules");

    // owners can't report their own project; collaborators can
    const own = await api.post("/api/reports", owner.token, { category: "content", projectId, type: "Spam" });
    expect(own.status).toBe(400);
    const ok = await api.post("/api/reports", member.token, {
      category: "content",
      projectId,
      type: "Inappropriate Content",
      reason: "test",
    });
    expect(ok.status).toBe(201);

    // an identical open report is a duplicate
    const dup = await api.post("/api/reports", member.token, { category: "content", projectId, type: "Spam" });
    expect(dup.status).toBe(409);

    // can't report yourself, nor someone who isn't on the project
    const self = await api.post("/api/reports", member.token, {
      category: "account",
      projectId,
      reportedUserId: member.id,
      type: "Spam",
    });
    expect(self.status).toBe(400);
    const stranger = await api.signup("rules_stranger");
    const notOnProject = await api.post("/api/reports", member.token, {
      category: "account",
      projectId,
      reportedUserId: stranger.id,
      type: "Spam",
    });
    expect(notOnProject.status).toBe(400);

    // invalid report type -> validation error, not a 500
    const invalid = await api.post("/api/reports", member.token, { category: "content", projectId, type: "Nope" });
    expect(invalid.status).toBe(400);

    const listed = (await openReports()).find((r) => r.projectId === projectId);
    expect(listed).toMatchObject({ category: "content", user: "rules_owner", reporter: "rules_member" });
  });

  it("notifies a user who is invited to a project", async () => {
    const { member } = await scenario("invite");
    const { notifications, unread } = await notificationsOf(member.token);
    expect(unread).toBe(1);
    expect(notifications[0]).toMatchObject({ type: "invite", read: false });
    expect(notifications[0].data).toMatchObject({ project: "invite project", role: "viewer" });

    await api.post("/api/notifications/read", member.token, {});
    expect((await notificationsOf(member.token)).unread).toBe(0);
  });
});

describe("admin actions on reports", () => {
  it("takes a project down non-destructively, blocks publishing, then restores it", async () => {
    const { owner, member, projectId } = await scenario("takedown");
    await api.post("/api/reports", member.token, { category: "content", projectId, type: "Copyright Infringement" });
    const report = (await openReports()).find((r) => r.projectId === projectId);

    const action = await api.post(`/api/admin/reports/${report.id}/action`, adminToken, { action: "remove_content" });
    expect(action.status).toBe(200);

    const project = (await api.get(`/api/projects/${projectId}`, owner.token)).body.project;
    expect(project.status).toBe("Private");
    expect(project.takedown).toMatchObject({ reason: "Copyright Infringement" });

    // the report is closed but kept as history
    expect((await openReports()).some((r) => r.id === report.id)).toBe(false);
    const { rows } = await app.db.query<{ status: string; action: string }>(
      `SELECT status, action FROM admin_reports WHERE id = $1`,
      [report.id]
    );
    expect(rows[0]).toEqual({ status: "actioned", action: "remove_content" });

    // owner can't make it public again, and gets notified
    const publish = await api.patch(`/api/projects/${projectId}/privacy`, owner.token);
    expect(publish.status).toBe(403);
    expect(publish.body.code).toBe("taken_down");
    expect((await notificationsOf(owner.token)).notifications.some((n) => n.type === "takedown")).toBe(true);

    // appears in the admin takedown list, and the action is audited
    const takedowns = (await api.get("/api/admin/takedowns", adminToken)).body.takedowns as any[];
    expect(takedowns.some((t) => t.id === projectId)).toBe(true);
    const logs = (await api.get("/api/admin/logs", adminToken)).body.logs as any[];
    expect(logs.some((l) => l.action.includes("Took down project 'takedown project'"))).toBe(true);

    // restoring ends the takedown but keeps the project Private
    expect((await api.post(`/api/admin/projects/${projectId}/restore`, adminToken)).status).toBe(200);
    const restored = (await api.get(`/api/projects/${projectId}`, owner.token)).body.project;
    expect(restored.takedown).toBeNull();
    expect(restored.status).toBe("Private");
    expect((await api.patch(`/api/projects/${projectId}/privacy`, owner.token)).status).toBe(200);
  });

  it("sends a warning notification without touching the project", async () => {
    const { owner, member, projectId } = await scenario("warn");
    await api.post("/api/reports", member.token, { category: "content", projectId, type: "Spam" });
    const report = (await openReports()).find((r) => r.projectId === projectId);

    expect(
      (await api.post(`/api/admin/reports/${report.id}/action`, adminToken, { action: "warn" })).status
    ).toBe(200);

    const warning = (await notificationsOf(owner.token)).notifications.find((n) => n.type === "warning");
    expect(warning.data).toMatchObject({ reason: "Spam" });
    expect((await api.get(`/api/projects/${projectId}`, owner.token)).body.project.takedown).toBeNull();
  });

  it("rejects actions that don't match the report category", async () => {
    const { owner, member, projectId } = await scenario("category");
    await api.post("/api/reports", member.token, { category: "content", projectId, type: "Spam" });
    const report = (await openReports()).find((r) => r.projectId === projectId);

    const wrong = await api.post(`/api/admin/reports/${report.id}/action`, adminToken, { action: "ban" });
    expect(wrong.status).toBe(400);
    // nothing happened to the owner
    expect((await api.get("/api/auth/me", owner.token)).status).toBe(200);
  });

  it("dismisses a report", async () => {
    const { member, projectId } = await scenario("dismiss");
    await api.post("/api/reports", member.token, { category: "content", projectId, type: "Other" });
    const report = (await openReports()).find((r) => r.projectId === projectId);

    expect((await api.post(`/api/admin/reports/${report.id}/dismiss`, adminToken)).status).toBe(200);
    expect((await openReports()).some((r) => r.id === report.id)).toBe(false);
    expect((await api.post(`/api/admin/reports/${report.id}/dismiss`, adminToken)).status).toBe(404);
  });

  it("is admin-only", async () => {
    const creator = await api.signup("notadmin");
    expect((await api.get("/api/admin/reports", creator.token)).status).toBe(403);
    expect((await api.get("/api/admin/reports")).status).toBe(401);
  });
});

describe("account enforcement", () => {
  async function accountReport(prefix: string) {
    const { owner, member, projectId } = await scenario(prefix);
    await api.post("/api/reports", owner.token, {
      category: "account",
      projectId,
      reportedUserId: member.id,
      type: "Harassment",
    });
    const report = (await openReports()).find((r) => r.category === "account" && r.userId === member.id);
    return { owner, member, report };
  }

  it("bans: the existing JWT stops working immediately and login is refused", async () => {
    const { member, report } = await accountReport("ban");
    expect((await api.get("/api/auth/me", member.token)).status).toBe(200);

    expect((await api.post(`/api/admin/reports/${report.id}/action`, adminToken, { action: "ban" })).status).toBe(200);

    const blocked = await api.get("/api/auth/me", member.token);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("banned");
    const login = await api.login(member.email, "secret1234");
    expect(login.status).toBe(403);
    expect(login.body.code).toBe("banned");

    // re-enabling restores access
    const reenable = await api.patch(`/api/admin/users/${member.id}/status`, adminToken, { status: "Active" });
    expect(reenable.status).toBe(200);
    expect((await api.get("/api/auth/me", member.token)).status).toBe(200);
  });

  it("suspends for 7 days, shows the date at login, and can be lifted", async () => {
    const { member, report } = await accountReport("suspend");
    expect((await api.post(`/api/admin/reports/${report.id}/action`, adminToken, { action: "suspend" })).status).toBe(200);

    const blocked = await api.get("/api/auth/me", member.token);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("suspended");

    const login = await api.login(member.email, "secret1234");
    expect(login.status).toBe(403);
    expect(login.body.error).toMatch(/suspended until \d{4}-\d{2}-\d{2}/);
    const days = (new Date(login.body.until).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThanOrEqual(7);

    expect((await api.post(`/api/admin/users/${member.id}/lift-suspension`, adminToken)).status).toBe(200);
    expect((await api.get("/api/auth/me", member.token)).status).toBe(200);
    // nothing left to lift
    expect((await api.post(`/api/admin/users/${member.id}/lift-suspension`, adminToken)).status).toBe(404);
  });

  it("never lets an admin account be banned", async () => {
    const admin = (await api.login("admin@musiclab.com")).body.user;
    const res = await api.patch(`/api/admin/users/${admin.id}/status`, adminToken, { status: "Banned" });
    expect(res.status).toBe(403);
  });
});
