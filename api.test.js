import { connect } from "./store.js";
import test from "node:test";
import assert from "node:assert/strict";
import { database } from "./database.js";
import { createApp } from "./app.js";
import { bloch, presets } from "./public/quantum.js";
import { run } from "./engine.js";
test("Bloch coordinates for entangled, zero and phase states", () => {
  assert.deepEqual(bloch(run(presets[0]), 0), [0, 0, 0]);
  assert.deepEqual(bloch(run({ n: 1, gates: [] }), 0), [0, 0, 1]);
  assert.ok(Math.abs(bloch(run(presets[4]), 0)[1] - 1) < 1e-10);
});
test("account isolation, version conflicts, history and session lifecycle", async (t) => {
  const db = process.env.TEST_PG
    ? await connect(process.env.TEST_PG)
    : database(":memory:");
  const listener = createApp(db).listen(0, "127.0.0.1");
  t.after(() => {
    listener.close();
    db.close();
  });
  await new Promise((resolve) => listener.once("listening", resolve));
  const base = "http://127.0.0.1:" + listener.address().port + "/api/";
  const client = () => {
    let cookie = "";
    return async (
      route,
      body,
      status = 200,
      method = body ? "POST" : "GET",
    ) => {
      const res = await fetch(base + route, {
        method,
        headers: { cookie, "content-type": "application/json", "X-Qubit": "1" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json();
      assert.equal(res.status, status, JSON.stringify(json));
      const next = res.headers.get("set-cookie");
      if (next) {
        assert.match(next, /HttpOnly; Secure; SameSite=Lax/);
        cookie = next.split(";")[0];
      }
      return json;
    };
  };
  const a = client(),
    b = client(),
    c = client();
  const creds = { username: "alice" + Date.now(), password: "example12345" };
  const circuit = presets[0];
  await a("circuits", null, 401);
  const invalid = await fetch(base + "register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(creds),
  });
  assert.equal(invalid.status, 403);
  await a("register", creds);
  await b("register", creds, 409);
  await b("register", { ...creds, username: "bob" + Date.now() });
  await c("login", { ...creds, password: "wrongpassword" }, 401);
  await c("login", creds);
  const row = await a("circuits", circuit);
  assert.equal((await c("circuits"))[0].name, circuit.name);
  assert.deepEqual(await b("circuits"), []);
  await b("circuits", { ...circuit, ...row }, 409);
  await b("circuits/" + row.id, {}, 404, "DELETE");
  await a("circuits", { ...circuit, ...row, name: "updated" });
  await c("circuits", { ...circuit, ...row }, 409);
  await a("run", { ...circuit, shots: 128 });
  await a("run", circuit);
  await a("run", { ...circuit, n: 0 }, 400);
  const runs = await a("runs");
  assert.equal(runs.length, 1);
  assert.equal(
    runs[0].counts.reduce((x, y) => x + y),
    128,
  );
  assert.deepEqual(await b("runs"), []);
  await b("runs/" + runs[0].id, {}, 404, "DELETE");
  await a("runs/" + runs[0].id, {}, 200, "DELETE");
  await a("me", { display: "Alice" }, 200, "PATCH");
  await a("password", { current: creds.password, password: "changedpassword" });
  await c("circuits", null, 401);
  assert.equal((await a("me")).display, "Alice");
  await a("logout", {});
  assert.equal(await a("me"), null);
  await a("login", creds, 401);
  await a("login", { ...creds, password: "changedpassword" });
  await a("circuits/" + row.id, {}, 200, "DELETE");
  assert.deepEqual(await a("circuits"), []);
});
