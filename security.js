import * as OTP from "otpauth";
import QRCode from "qrcode";
import mail from "nodemailer";
const providers = {
  github: [
    "https://github.com/login/oauth/authorize",
    "https://github.com/login/oauth/access_token",
    "https://api.github.com/user",
    "read:user",
  ],
  google: [
    "https://accounts.google.com/o/oauth2/v2/auth",
    "https://oauth2.googleapis.com/token",
    "https://openidconnect.googleapis.com/v1/userinfo",
    "openid profile",
  ],
};
export function security({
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
}) {
  const origin = process.env.APP_ORIGIN;
  const smtp =
    origin && process.env.SMTP_URL && process.env.MAIL_FROM
      ? mail.createTransport(process.env.SMTP_URL)
      : null;
  const available = Object.keys(providers).filter(
    (p) =>
      origin &&
      process.env[p.toUpperCase() + "_ID"] &&
      process.env[p.toUpperCase() + "_SECRET"],
  );
  api.get("/providers", (req, res) => res.json({ mail: !!smtp, available }));
  const details = (id) => db.get("SELECT * FROM security WHERE owner=?", id);
  function totp(secret, label) {
    return new OTP.TOTP({
      issuer: "Qubit",
      label,
      secret,
      period: 30,
      digits: 6,
    });
  }
  async function otp(id, code, setup = false) {
    const row = await details(id);
    const secret = setup ? row?.pending : row?.secret;
    if (!secret && !setup) return;
    const time = Date.now(),
      delta =
        secret && typeof code === "string"
          ? totp(secret, "").validate({
              token: code,
              window: 1,
              timestamp: time,
            })
          : null;
    check(delta !== null, "Enter a valid authenticator code.", 401);
    const counter = Math.floor(time / 30000) + delta;
    const ok = setup
      ? await db.run(
          "UPDATE security SET secret=pending,pending=NULL,used=? WHERE owner=? AND pending=?",
          counter,
          id,
          secret,
        )
      : await db.run(
          "UPDATE security SET used=? WHERE owner=? AND secret=? AND (used IS NULL OR used<?)",
          counter,
          id,
          secret,
          counter,
        );
    check(ok, "Wait for a new authenticator code.", 401);
  }
  api.get("/security", auth, async (req, res) => {
    const id = req.user.id,
      row = await details(id);
    res.json({
      enabled: !!row?.secret,
      email: row?.email,
      key: !!(await db.get("SELECT owner FROM keys_api WHERE owner=?", id)),
      social: !!(await db.get(
        "SELECT owner FROM identities WHERE owner=?",
        id,
      )),
    });
  });
  api.post("/security", auth, async (req, res) => {
    const id = req.user.id,
      { action, current, code } = req.body;
    if (action === "key") {
      const key = "qb_" + random();
      await db.run(
        "INSERT INTO keys_api VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET token=excluded.token",
        id,
        digest(key),
      );
      return res.json({ key });
    }
    if (action === "revoke") {
      await db.run("DELETE FROM keys_api WHERE owner=?", id);
      return res.json(true);
    }
    await verify(id, current);
    if (action === "setup") {
      check(!(await details(id))?.secret, "Already enabled.");
      const secret = new OTP.Secret({ size: 20 }).base32;
      await db.run(
        "INSERT INTO security(owner,pending) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET pending=excluded.pending",
        id,
        secret,
      );
      return res.json({
        secret,
        qr: await QRCode.toDataURL(totp(secret, req.user.username).toString()),
      });
    }
    check(["enable", "disable"].includes(action), "Invalid action.");
    await otp(id, code, action === "enable");
    if (action === "disable")
      await db.run(
        "UPDATE security SET secret=NULL,pending=NULL,used=NULL WHERE owner=?",
        id,
      );
    await db.run(
      "DELETE FROM sessions WHERE owner=? AND token<>?",
      id,
      req.token,
    );
    res.json(true);
  });
  api.post("/mail", async (req, res) => {
    check(smtp, "Email delivery is not configured.", 503);
    const { kind, current } = req.body;
    const email = String(req.body.email).trim().toLowerCase();
    check(
      /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) &&
        email.length <= 254,
      "Invalid email.",
    );
    let id;
    if (kind === "verify") {
      check(req.user, "Sign in first.", 401);
      id = req.user.id;
      await verify(id, current);
      await otp(id, req.body.code);
    } else {
      check(kind === "reset", "Invalid request.");
      id = (await db.get("SELECT owner FROM security WHERE email=?", email))
        ?.owner;
      if (!id) return res.json(true);
    }
    const token = random();
    await db.run(
      "DELETE FROM tickets WHERE expires<? OR (owner=? AND kind=?)",
      Date.now(),
      id,
      kind,
    );
    await db.run(
      "INSERT INTO tickets VALUES(?,?,?,?,?)",
      digest(token),
      id,
      kind,
      email,
      Date.now() + 900000,
    );
    await smtp.sendMail({
      from: process.env.MAIL_FROM,
      to: email,
      subject:
        kind === "verify"
          ? "Verify your Qubit email"
          : "Reset your Qubit password",
      text:
        "Open this one-time link within 15 minutes. Ignore this message if you did not request it.\n" +
        origin +
        "/#" +
        kind +
        "/" +
        token,
    });
    res.json(true);
  });
  api.post("/ticket", async (req, res) => {
    const { token, kind } = req.body;
    check(
      typeof token === "string" && ["verify", "reset"].includes(kind),
      "Invalid link.",
    );
    const ticket = await db.get(
      "SELECT * FROM tickets WHERE token=? AND expires>? AND kind=?",
      digest(token),
      Date.now(),
      kind,
    );
    check(ticket, "Expired or invalid link.");
    if (kind === "reset") {
      check(
        (await details(ticket.owner))?.email === ticket.value,
        "Email changed.",
      );
      check(
        typeof req.body.password === "string" &&
          req.body.password.length >= 10 &&
          req.body.password.length <= 128,
        "Use 10 to 128 characters.",
      );
      await otp(ticket.owner, req.body.code);
    }
    check(
      await db.run("DELETE FROM tickets WHERE token=?", ticket.token),
      "Link already used.",
    );
    if (kind === "reset") await password(ticket.owner, req.body.password);
    else
      await db.run(
        "INSERT INTO security(owner,email) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET email=excluded.email",
        ticket.owner,
        ticket.value,
      );
    res.json(true);
  });
  api.get("/oauth/:provider", async (req, res) => {
    const p = req.params.provider;
    if (req.query.error) return res.redirect("/#login");
    check(available.includes(p), "Provider unavailable.", 404);
    const [authorize, exchange, info, scope] = providers[p];
    const client_id = process.env[p.toUpperCase() + "_ID"],
      redirect_uri = origin + "/api/oauth/" + p;
    if (!req.query.code) {
      const state = random();
      res.cookie("qubit_oauth", p + state, { ...cookie, maxAge: 300000 });
      return res.redirect(
        authorize +
          "?" +
          new URLSearchParams({
            state,
            scope,
            client_id,
            redirect_uri,
            response_type: "code",
          }),
      );
    }
    check(
      typeof req.query.state === "string" &&
        p + req.query.state === req.cookies.qubit_oauth,
      "Invalid OAuth state.",
    );
    res.clearCookie("qubit_oauth", cookie);
    const response = await fetch(exchange, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new URLSearchParams({
        code: req.query.code,
        client_id,
        client_secret: process.env[p.toUpperCase() + "_SECRET"],
        grant_type: "authorization_code",
        redirect_uri,
      }),
      signal: AbortSignal.timeout(10000),
    });
    const { access_token } = await response.json();
    check(access_token, "Provider rejected sign-in.", 401);
    const profile = await (
      await fetch(info, {
        headers: { Authorization: "Bearer " + access_token },
        signal: AbortSignal.timeout(10000),
      })
    ).json();
    const subject = p === "google" ? profile.sub : profile.id;
    check(subject, "Missing provider identity.", 401);
    let id = (
      await db.get(
        "SELECT owner FROM identities WHERE provider=? AND subject=?",
        p,
        String(subject),
      )
    )?.owner;
    if (!id) {
      const username = p + "_" + random().slice(0, 12);
      id = (
        await db.get(
          "INSERT INTO users(username,display,salt,hash) VALUES(?,?,?,?) RETURNING id",
          username,
          String(profile.name || username).slice(0, 40),
          random(),
          Buffer.from(random()),
        )
      ).id;
      await db.run(
        "INSERT INTO identities VALUES(?,?,?)",
        p,
        String(subject),
        id,
      );
    }
    await issue(req, res, id, true);
  });
  return otp;
}
