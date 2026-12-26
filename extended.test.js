import { test } from "node:test";
import assert from "node:assert/strict";
import { connect } from "./store.js";
import { createApp } from "./app.js";
import { database } from "./database.js";
import { TOTP } from "otpauth";
import { once } from "node:events";
test("sharing, revocation, revisions, TOTP and simulation keys", async (t) => {
  const db = process.env.TEST_PG
    ? await connect(process.env.TEST_PG)
    : database(":memory:");
  const listener = createApp(db, false).listen(0, "127.0.0.1");
  await once(listener, "listening");
  t.after(async () => {
    listener.close();
    await db.close();
  });
  const url = "http://127.0.0.1:" + listener.address().port + "/api/";
  const client = () => {
    let cookie = "";
    return async (path, body, expected = 200, auth) => {
      const res = await fetch(url + path, {
        method: body ? "POST" : "GET",
        headers: auth
          ? {
              Authorization: "Bearer " + auth,
              "Content-Type": "application/json",
            }
          : { cookie, "X-Qubit": "1", "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const value = await res.json();
      assert.equal(res.status, expected, path + " " + JSON.stringify(value));
      if (res.headers.get("set-cookie"))
        cookie = res.headers.get("set-cookie").split(";")[0];
      return value;
    };
  };
  const alice = client(),
    bob = client(),
    guest = client();
  const current = "password-for-testing",
    username = "editor" + Date.now(),
    creds = { username: "owner" + Date.now(), password: current };
  await alice("register", creds);
  await bob("register", { username, password: current });
  const base = { n: 2, gates: [["H", 0, 0]], name: "test", folder: "physics" };
  const saved = await alice("circuits", base);
  const path = "circuits/" + saved.id;
  await bob(path, null, 404);
  await bob(path + "/share", { action: "link" }, 403);
  const { token } = await alice(path + "/share", { action: "link" });
  assert.equal((await guest("shared/" + token)).name, "test");
  await alice(path + "/share", { action: "revoke" });
  await guest("shared/" + token, null, 404);
  await alice(path + "/share", { action: "invite", username });
  const edited = await bob("circuits", { ...base, ...saved, name: "edit" });
  assert.equal(edited.version, 2);
  assert.equal((await alice(path + "/versions"))[0].name, "test");
  await alice(path + "/share", { action: "remove", username });
  await bob("circuits", { ...base, ...edited }, 409);
  const { key } = await alice("security", { action: "key" });
  await guest("circuits", null, 403, key);
  const result = await guest("run", { ...base, detail: true }, 200, key);
  assert.equal(result.states.length, 4);
  await alice("security", { action: "revoke" });
  await guest("run", base, 401, key);
  const { secret } = await alice("security", { action: "setup", current });
  const totp = new TOTP({ secret });
  const code = totp.generate();
  await alice("security", { action: "enable", current, code });
  await guest("login", creds, 401);
  await guest("login", { ...creds, code }, 401);
  await guest("login", {
    ...creds,
    code: totp.generate({ timestamp: Date.now() + 30000 }),
  });
});
