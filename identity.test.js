import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import mail from "nodemailer";
import { database } from "./database.js";
import { createApp } from "./app.js";
test("verification, recovery and provider callbacks with local transports", async (t) => {
  const original = global.fetch;
  const settings = {
    APP_ORIGIN: "https://example.invalid",
    SMTP_URL: "smtp://example.invalid",
    MAIL_FROM: "test@example.invalid",
    GOOGLE_ID: "test",
    GOOGLE_SECRET: "test",
    GITHUB_ID: "test",
    GITHUB_SECRET: "test",
  };
  for (const [k, v] of Object.entries(settings)) {
    const prior = process.env[k];
    process.env[k] = v;
    t.after(() => {
      if (prior === undefined) delete process.env[k];
      else process.env[k] = prior;
    });
  }
  let ticket;
  t.mock.method(mail, "createTransport", () => ({
    sendMail: async (message) => {
      ticket = message.text.split("/").at(-1);
    },
  }));
  t.mock.method(global, "fetch", async (url) => {
    const u = new URL(url);
    if (u.pathname.includes("token"))
      return Response.json({ access_token: "sample" });
    if (u.hostname === "api.github.com") return Response.json({ id: 123 });
    if (u.hostname === "openidconnect.googleapis.com")
      return Response.json({ sub: "123" });
    throw Error("Unexpected transport");
  });
  const db = database(":memory:"),
    server = createApp(db, false).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    db.close();
  });
  const base = "http://127.0.0.1:" + server.address().port + "/api/";
  let cookie = "";
  async function post(path, data, status = 200) {
    const r = await original(base + path, {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json", "X-Qubit": "1" },
      body: JSON.stringify(data),
    });
    const json = await r.json();
    assert.equal(r.status, status, JSON.stringify(json));
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
  }
  const password = "example-password",
    username = "local-test",
    email = "local@example.invalid";
  await post("register", { username, password });
  await post("mail", { kind: "verify", email, current: password });
  await post("ticket", { kind: "verify", token: ticket });
  await post("mail", { kind: "reset", email });
  await post("ticket", {
    kind: "reset",
    token: ticket,
    password: "new-password",
  });
  await post(
    "ticket",
    { kind: "reset", token: ticket, password: "new-password" },
    400,
  );
  await post("login", { username, password }, 401);
  await post("login", { username, password: "new-password" });
  for (const provider of ["google", "github"]) {
    const url = base + "oauth/" + provider;
    const begin = await original(url, { redirect: "manual" });
    const state = new URL(begin.headers.get("location")).searchParams.get(
      "state",
    );
    const r = await original(url + "?code=test&state=" + state, {
      headers: { cookie: begin.headers.get("set-cookie").split(";")[0] },
      redirect: "manual",
    });
    assert.equal(r.status, 302);
    assert.match(r.headers.get("set-cookie"), /qubit=[0-9a-f]{64}/);
  }
});
