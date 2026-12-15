import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createApp } from "../server.js";

async function start(t, file) {
  const app = createApp(file);
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  const close = () => new Promise((resolve) => app.close(resolve));
  t.after(async () => { if (app.listening) await close(); });
  const base = "http://127.0.0.1:" + app.address().port + "/api/saved";
  const list = async () => {
    const response = await fetch(base);
    assert.equal(response.status, 200);
    return response.json();
  };
  const post = (body) => fetch(base, {
    method: "POST", headers: { "content-type": "application/json" }, body
  });
  return {
    list, post, close,
    save: (jobId) => post(JSON.stringify({ jobId })),
    remove: (id) => fetch(base + "/" + id, { method: "DELETE" })
  };
}

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), "job-board-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "saved.json");
  return { api: await start(t, file), file };
}

test("saves one copy, lists full jobs, and removes only the selected job", async (t) => {
  const { api } = await fixture(t);
  assert.deepEqual(await api.list(), []);
  const first = await api.save("j2");
  assert.equal(first.status, 201);
  assert.equal((await api.save("j2")).status, 200);
  const job = await first.json();
  assert.equal(job.title, "Frontend Developer Intern");
  assert.deepEqual(await api.list(), [job]);
  assert.equal((await api.save("j1")).status, 201);
  assert.equal((await api.remove("j2")).status, 204);
  assert.equal((await api.remove("j2")).status, 204);
  assert.deepEqual((await api.list()).map((item) => item.id), ["j1"]);
});

test("rejects unknown IDs and invalid bodies without changing saved jobs", async (t) => {
  const { api } = await fixture(t);
  await api.save("j1");
  for (const response of [await api.save("unknown"), await api.remove("unknown")]) {
    assert.equal(response.status, 404);
    assert.match((await response.json()).error, /unknown job/i);
  }
  for (const body of ["{", "null", "{}", '{"jobId":1}', '{"jobId":" "}']) {
    const response = await api.post(body);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /jobId/);
  }
  assert.deepEqual((await api.list()).map((job) => job.id), ["j1"]);
});

test("saves and removals survive a server restart", async (t) => {
  const { api, file } = await fixture(t);
  await api.save("j1");
  await api.save("j2");
  await api.remove("j1");
  await api.close();
  const restarted = await start(t, file);
  assert.deepEqual((await restarted.list()).map((job) => job.id), ["j2"]);
});

test("overlapping saves keep distinct jobs and deduplicate repeated IDs", async (t) => {
  const { api } = await fixture(t);
  const responses = await Promise.all(["j1", "j2", "j1", "j3"].map(api.save));
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 201, 201, 201]);
  assert.deepEqual((await api.list()).map((job) => job.id).sort(), ["j1", "j2", "j3"]);
});
