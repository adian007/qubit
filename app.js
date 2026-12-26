import express from "express";
import { join } from "node:path";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Registry, Counter, collectDefaultMetrics } from "prom-client";
import { sqliteStore } from "./store.js";
import { compute } from "./compute.js";
import { validate } from "./public/gates.js";
import { security } from "./security.js";
const derive = promisify(scrypt);
const passwordHash = (password, salt) =>
  derive(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
const random = () => randomBytes(32).toString("hex");
const digest = (x) => createHash("sha256").update(x).digest("hex");
function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function clean(x, max = 60) {
  check(
    typeof x === "string" && x.trim() && x.length <= max,
    "Enter a valid name.",
  );
  return x.trim();
}
function validatePassword(value) {
  check(
    typeof value === "string" && value.length >= 10 && value.length <= 128,
    "Use 10 to 128 characters for the password.",
  );
}
export function createApp(connection, secure = true) {
  const db = connection.prepare ? sqliteStore(connection) : connection;
  const app = express(),
    api = express.Router();
  const key = secure ? "__Host-qubit" : "qubit",
    cookie = { path: "/", secure, httpOnly: true, sameSite: "lax" };
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });
  const requests = new Counter({
    name: "qubit_requests_total",
    help: "HTTP requests",
    labelNames: ["status", "method"],
    registers: [registry],
  });
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "upgrade-insecure-requests": secure ? [] : null,
          "script-src": ["'self'"],
          "worker-src": ["'self'"],
        },
      },
      strictTransportSecurity: secure,
    }),
    cookieParser(),
  );
  app.use((req, res, next) => {
    res.on("finish", () =>
      requests.inc({ method: req.method, status: String(res.statusCode) }),
    );
    next();
  });
  app.get("/metrics", async (req, res) => {
    check(
      process.env.METRICS_TOKEN &&
        req.get("Authorization") === "Bearer " + process.env.METRICS_TOKEN,
      "Unavailable",
      404,
    );
    res.type(registry.contentType).send(await registry.metrics());
  });
  app.get("/healthz", async (req, res) => {
    await db.get("SELECT id FROM users LIMIT 1");
    res.json({ ok: true });
  });
  const root = import.meta.dirname;
  app.use(express.static(join(root, "public")));
  app.get("/inter.woff2", (req, res) =>
    res.sendFile(
      "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
      { root },
    ),
  );
  app.use("/api", api);
  const limit = (count) =>
    rateLimit({
      windowMs: 60000,
      limit: count,
      message: { error: "Too many requests. Try again in a minute." },
    });
  api.use(express.json({ limit: "96kb" }), async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const bearer = req
      .get("Authorization")
      ?.match(/^Bearer (qb_[a-f0-9]{64})$/)?.[1];
    if (req.method !== "GET") {
      check(
        req.is("application/json") &&
          (bearer || req.get("X-Qubit") === "1") &&
          ["same-origin", "none", undefined].includes(
            req.get("Sec-Fetch-Site"),
          ),
        "Invalid request.",
        403,
      );
      check(req.body && typeof req.body === "object", "Missing request body.");
    }
    const value = req.cookies[key];
    req.token = digest(typeof value === "string" ? value : "");
    if (req.get("Authorization")) {
      check(
        bearer && ["/run", "/unitary"].includes(req.path),
        "This key is for simulation only.",
        403,
      );
      req.user = await db.get(
        "SELECT id,username,display FROM users JOIN keys_api ON users.id=keys_api.owner WHERE token=?",
        digest(bearer),
      );
      check(req.user, "Invalid API key.", 401);
    } else
      req.user = await db.get(
        "SELECT id,username,display FROM users JOIN sessions ON users.id=sessions.owner WHERE token=? AND expires>?",
        req.token,
        Date.now(),
      );
    if (req.get("X-Account"))
      check(
        req.get("X-Account") === String(req.user?.id || 0),
        "Session changed. Reload to continue.",
        401,
      );
    next();
  });
  function auth(req, res, next) {
    check(req.user, "Please sign in again.", 401);
    next();
  }
  async function issue(req, res, id, redirect = false) {
    const token = random(),
      maxAge = 7 * 86400000;
    await db.run(
      "DELETE FROM sessions WHERE token=? OR expires<=?",
      req.token,
      Date.now(),
    );
    await db.run(
      "INSERT INTO sessions VALUES(?,?,?)",
      digest(token),
      id,
      Date.now() + maxAge,
    );
    res.cookie(key, token, { ...cookie, maxAge });
    if (redirect) return res.redirect("/#dashboard");
    res.json(
      await db.get("SELECT id,username,display FROM users WHERE id=?", id),
    );
  }
  async function verify(id, password) {
    validatePassword(password);
    const row = await db.get("SELECT * FROM users WHERE id=?", id);
    const hash = await passwordHash(password, row?.salt || random());
    check(
      row &&
        timingSafeEqual(row.hash, hash) &&
        (await db.get(
          "SELECT id FROM users WHERE id=? AND salt=?",
          id,
          row.salt,
        )),
      "Incorrect username or password.",
      401,
    );
    return row;
  }
  async function password(id, value) {
    validatePassword(value);
    const salt = random(),
      hash = await passwordHash(value, salt);
    await db.run("UPDATE users SET hash=?,salt=? WHERE id=?", hash, salt, id);
    await db.run("DELETE FROM sessions WHERE owner=?", id);
    await db.run("DELETE FROM tickets WHERE owner=?", id);
  }
  api.get("/me", (req, res) => res.json(req.user || null));
  api.post("/logout", async (req, res) => {
    await db.run("DELETE FROM sessions WHERE token=?", req.token);
    res.clearCookie(key, cookie).json(true);
  });
  api.use(
    [
      "/login",
      "/register",
      "/password",
      "/security",
      "/oauth",
      "/mail",
      "/ticket",
    ],
    limit(20),
  );
  const otp = security({
    db,
    api,
    issue,
    verify,
    auth,
    check,
    random,
    digest,
    password,
    cookie,
  });
  api.post("/register", async (req, res) => {
    const username = clean(req.body.username, 32).toLowerCase();
    check(
      /^[a-z0-9_-]{3,32}$/.test(username),
      "Use 3–32 letters, numbers, underscores or hyphens.",
    );
    validatePassword(req.body.password);
    const salt = random(),
      hash = await passwordHash(req.body.password, salt);
    const row = await db.get(
      "INSERT INTO users(username,display,salt,hash) VALUES(?,?,?,?) ON CONFLICT DO NOTHING RETURNING id",
      username,
      username,
      salt,
      hash,
    );
    check(row, "Username taken.", 409);
    await issue(req, res, row.id);
  });
  api.post("/login", async (req, res) => {
    const row = await db.get(
      "SELECT id FROM users WHERE username=?",
      clean(req.body.username, 32).toLowerCase(),
    );
    const user = await verify(row?.id ?? -1, req.body.password);
    await otp(user.id, req.body.code);
    await issue(req, res, user.id);
  });
  api.post("/password", auth, async (req, res) => {
    const id = req.user.id;
    await verify(id, req.body.current);
    await otp(id, req.body.code);
    await password(id, req.body.password);
    await issue(req, res, id);
  });
  api.patch("/me", auth, async (req, res) => {
    const display = clean(req.body.display, 40);
    await db.run("UPDATE users SET display=? WHERE id=?", display, req.user.id);
    res.json({ ...req.user, display });
  });
  api.use(["/run", "/unitary"], limit(180));
  api.post("/unitary", async (req, res) =>
    res.json(await compute(req.body, "unitary")),
  );
  api.post("/run", async (req, res) => {
    const { n, gates, shots = 0, noise = "ideal", rate = 0 } = req.body;
    const result = await compute({ n, gates, shots, noise, rate });
    if (shots && req.user) {
      const owner = req.user.id;
      const data = JSON.stringify({
        n,
        gates,
        shots,
        noise,
        rate,
        counts: result.states.map((s) => s.count),
        ...(n > 9 ? { outcomes: result.states.map((s) => s.bits) } : {}),
      });
      await db.run(
        "INSERT INTO runs(owner,name,data,updated) VALUES(?,?,?,?)",
        owner,
        clean(req.body.name ?? "Untitled"),
        data,
        Date.now(),
      );
      await db.run(
        "DELETE FROM runs WHERE owner=? AND id NOT IN (SELECT id FROM runs WHERE owner=? ORDER BY id DESC LIMIT 100)",
        owner,
        owner,
      );
    }
    res.json(req.body.detail ? result : result.states);
  });
  const decode = ({ data, ...row }) => ({ ...row, ...JSON.parse(data) });
  api.get("/shared/:token", async (req, res) => {
    const row = await db.get(
      "SELECT name,data FROM projects JOIN links ON projects.id=links.project WHERE token=?",
      digest(req.params.token),
    );
    check(row, "This link is invalid or revoked.", 404);
    res.json(decode(row));
  });
  api.use(auth);
  const access =
    "(owner=? OR id IN (SELECT project FROM editors WHERE member=?))";
  const params = (req) => [req.user.id, req.user.id];
  api.get("/circuits", async (req, res) =>
    res.json(
      (
        await db.all(
          "SELECT * FROM projects WHERE " +
            access +
            " ORDER BY updated DESC,id DESC",
          ...params(req),
        )
      ).map(decode),
    ),
  );
  api.get("/runs", async (req, res) =>
    res.json(
      (
        await db.all(
          "SELECT * FROM runs WHERE owner=? ORDER BY id DESC LIMIT 100",
          req.user.id,
        )
      ).map(decode),
    ),
  );
  api.get("/circuits/:id", async (req, res) => {
    const row = await db.get(
      "SELECT * FROM projects WHERE id=? AND " + access,
      req.params.id,
      ...params(req),
    );
    check(row, "Access revoked or circuit deleted.", 404);
    res.json(decode(row));
  });
  api.get("/circuits/:id/versions", async (req, res) => {
    const rows = await db.all(
      "SELECT * FROM revisions WHERE project IN (SELECT id FROM projects WHERE id=? AND " +
        access +
        ") ORDER BY version DESC",
      req.params.id,
      ...params(req),
    );
    res.json(rows.map(decode));
  });
  api.post("/circuits/:id/share", async (req, res) => {
    const id = req.params.id;
    check(
      await db.get(
        "SELECT id FROM projects WHERE owner=? AND id=?",
        req.user.id,
        id,
      ),
      "Owner access required.",
      403,
    );
    const { action, username } = req.body;
    if (action === "link") {
      const token = random();
      await db.run(
        "INSERT INTO links(project,token) VALUES(?,?) ON CONFLICT(project) DO UPDATE SET token=excluded.token",
        id,
        digest(token),
      );
      return res.json({ token });
    }
    if (action === "revoke")
      await db.run("DELETE FROM links WHERE project=?", id);
    if (action === "invite" || action === "remove") {
      const other = await db.get(
        "SELECT id FROM users WHERE username=?",
        clean(username, 32).toLowerCase(),
      );
      check(
        other && other.id !== req.user.id,
        "Choose another registered username.",
      );
      await db.run(
        action === "invite"
          ? "INSERT INTO editors(project,member) VALUES(?,?) ON CONFLICT DO NOTHING"
          : "DELETE FROM editors WHERE project=? AND member=?",
        id,
        other.id,
      );
    }
    res.json({
      members: await db.all(
        "SELECT username FROM editors JOIN users ON users.id=editors.member WHERE project=?",
        id,
      ),
      linked: !!(await db.get("SELECT project FROM links WHERE project=?", id)),
    });
  });
  for (const [path, table] of [
    ["circuits", "projects"],
    ["runs", "runs"],
  ])
    api.delete("/" + path + "/:id", async (req, res) => {
      check(
        await db.run(
          "DELETE FROM " + table + " WHERE owner=? AND id=?",
          req.user.id,
          req.params.id,
        ),
        "Item not found.",
        404,
      );
      res.json(true);
    });
  api.post("/circuits", async (req, res) => {
    const { n, gates, id, version } = req.body;
    const name = clean(req.body.name),
      updated = Date.now(),
      owner = req.user.id,
      folder = clean(req.body.folder || "General", 40);
    try {
      validate({ n, gates });
    } catch (e) {
      check(false, e.message);
    }
    const data = JSON.stringify({ n, gates, folder });
    if (id !== undefined) {
      check(
        Number.isSafeInteger(id) && Number.isSafeInteger(version),
        "Invalid version.",
      );
      const row = await db.get(
        "UPDATE projects SET name=?,data=?,updated=?,version=version+1 WHERE id=? AND version=? AND " +
          access +
          " RETURNING id,name,version,owner",
        name,
        data,
        updated,
        id,
        version,
        ...params(req),
      );
      check(row, "Circuit changed or unavailable. Reload or save a copy.", 409);
      return res.json({ ...row, folder });
    }
    const total = await db.get(
      "SELECT count(*) AS total FROM projects WHERE owner=?",
      owner,
    );
    check(total.total < 500, "Circuit limit reached.", 409);
    const row = await db.get(
      "INSERT INTO projects(owner,name,data,updated) VALUES(?,?,?,?) RETURNING id,name,version,owner",
      owner,
      name,
      data,
      updated,
    );
    res.json({ ...row, folder });
  });
  app.use((error, req, res, next) => {
    if (!error.status) console.error(error.message);
    res.status(error.status || 500).json({
      error: error.type
        ? "Invalid JSON request."
        : error.status
          ? error.message
          : "Server error. Please retry.",
    });
  });
  return app;
}
