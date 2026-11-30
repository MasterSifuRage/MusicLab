import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { client, startTestApp, type TestApp } from "./helpers.js";

let app: TestApp;
let api: ReturnType<typeof client>;

beforeAll(async () => {
  app = await startTestApp();
  api = client(app.base);
});
afterAll(() => app.close());

describe("project access control", () => {
  it("lets owners create, save (bumping the version) and delete", async () => {
    const owner = await api.signup("po_owner");
    const created = await api.post("/api/projects", owner.token, { name: "Demo", privacy: "private" });
    expect(created.status).toBe(201);
    expect(created.body.project).toMatchObject({ name: "Demo", status: "Private", takedown: null });
    const id = created.body.project.id as string;

    const state = { bpm: 140, timeSig: [4, 4], masterVolume: 80, tracks: [] };
    const saved = await api.put(`/api/projects/${id}`, owner.token, { state });
    expect(saved.status).toBe(200);
    expect(saved.body.project.state.bpm).toBe(140);
    expect(saved.body.project.version).toBeGreaterThan(created.body.project.version);

    expect((await api.get("/api/projects", owner.token)).body.projects.map((p: any) => p.id)).toContain(id);
    expect((await api.del(`/api/projects/${id}`, owner.token)).status).toBe(204);
    expect((await api.get(`/api/projects/${id}`, owner.token)).status).toBe(404);
  });

  it("hides projects from strangers and keeps viewers read-only", async () => {
    const owner = await api.signup("pa_owner");
    const viewer = await api.signup("pa_viewer");
    const editor = await api.signup("pa_editor");
    const stranger = await api.signup("pa_stranger");
    const id = (await api.post("/api/projects", owner.token, { name: "Shared" })).body.project.id as string;

    await api.post(`/api/collab/${id}/members`, owner.token, { email: viewer.email, memberRole: "viewer" });
    await api.post(`/api/collab/${id}/members`, owner.token, { email: editor.email, memberRole: "editor" });

    expect((await api.get(`/api/projects/${id}`, stranger.token)).status).toBe(404);
    expect((await api.get(`/api/projects/${id}`, viewer.token)).status).toBe(200);

    const state = { bpm: 99, timeSig: [4, 4], masterVolume: 80, tracks: [] };
    expect((await api.put(`/api/projects/${id}`, viewer.token, { state })).status).toBe(403);
    expect((await api.put(`/api/projects/${id}`, editor.token, { state })).status).toBe(200);

    // only the owner may change privacy, delete, or invite
    expect((await api.patch(`/api/projects/${id}/privacy`, editor.token)).status).toBe(403);
    expect((await api.del(`/api/projects/${id}`, editor.token)).status).toBe(403);
    expect(
      (await api.post(`/api/collab/${id}/members`, editor.token, { email: stranger.email, memberRole: "viewer" })).status
    ).toBe(403);
  });

  it("rejects inviting unknown emails, the owner, or the same person twice", async () => {
    const owner = await api.signup("pi_owner");
    const guest = await api.signup("pi_guest");
    const id = (await api.post("/api/projects", owner.token, { name: "Invites" })).body.project.id as string;

    expect((await api.post(`/api/collab/${id}/members`, owner.token, { email: "ghost@test.dev" })).status).toBe(404);
    expect((await api.post(`/api/collab/${id}/members`, owner.token, { email: owner.email })).status).toBe(400);
    expect((await api.post(`/api/collab/${id}/members`, owner.token, { email: guest.email })).status).toBe(201);
    expect((await api.post(`/api/collab/${id}/members`, owner.token, { email: guest.email })).status).toBe(409);
  });
});
