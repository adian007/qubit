import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Form } from "./ui";
export function CodeField() {
  return (
    <label>
      Authenticator code (if enabled)
      <input
        name="code"
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="[0-9]{6}"
      />
    </label>
  );
}
function Current() {
  return (
    <label>
      Current password
      <input
        name="current"
        type="password"
        autoComplete="current-password"
        required
      />
    </label>
  );
}
function Mail({ api, verify }) {
  return (
    <Form
      submit={verify ? "Send verification link" : "Request reset link"}
      action={async (data) => {
        await api("mail", { ...data, kind: verify ? "verify" : "reset" });
        toast("Check the mailbox associated with your account.");
      }}
    >
      <label>
        Email
        <input type="email" required name="email" />
      </label>
      {verify && (
        <>
          <Current />
          <CodeField />
        </>
      )}
    </Form>
  );
}
export function Providers({ api }) {
  const [data, set] = useState();
  useEffect(() => {
    api("providers")
      .then(set)
      .catch(() => {});
  }, [api]);
  return (
    <>
      {data?.available.map((p) => (
        <a className="link" href={"/api/oauth/" + p} key={p}>
          Continue with {p === "google" ? "Google" : "GitHub"}
        </a>
      ))}
      {data?.mail && (
        <a href="#reset" className="link">
          Forgot password?
        </a>
      )}
    </>
  );
}
export function Recovery({ api, topic, page }) {
  const token = topic.split("/")[1],
    verify = page === "verify";
  return (
    <div className="page settings">
      <h1>{verify ? "Verify email" : "Reset password"}</h1>
      <section>
        {token ? (
          <Form
            submit={verify ? "Confirm email" : "Reset password"}
            action={async (data) => {
              await api("ticket", { kind: page, token, ...data });
              location.replace("/#" + (verify ? "settings" : "login"));
              location.reload();
            }}
          >
            {!verify && (
              <>
                <label>
                  New password
                  <input
                    type="password"
                    name="password"
                    minLength="10"
                    required
                  />
                </label>
                <CodeField />
              </>
            )}
          </Form>
        ) : (
          <Mail api={api} />
        )}
      </section>
    </div>
  );
}
export function Security({ api }) {
  const [status, set] = useState({}),
    [secret, setup] = useState(),
    [key, reveal] = useState(""),
    [config, providers] = useState({});
  function load() {
    api("security")
      .then(set)
      .catch((e) => toast.error(e.message));
  }
  useEffect(() => {
    load();
    api("providers")
      .then(providers)
      .catch(() => {});
  }, [api]);
  const action = status.enabled ? "disable" : secret ? "enable" : "setup";
  async function rotate(action) {
    try {
      const data = await api("security", { action });
      reveal(data.key || "");
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }
  return (
    <div className="page settings">
      {!status.social && (
        <>
          <section>
            <h2>Authenticator app</h2>
            {secret && (
              <>
                <img
                  src={secret.qr}
                  alt="Scan this code with an authenticator app"
                />
                <p>
                  Manual key <code>{secret.secret}</code>
                </p>
              </>
            )}
            <p>
              {status.enabled
                ? "Two-factor authentication is enabled."
                : "Back up the key securely. Losing your authenticator and key will lock you out."}
            </p>
            <Form
              key={action}
              submit={
                {
                  setup: "Set up two-factor authentication",
                  disable: "Disable two-factor authentication",
                  enable: "Enable two-factor authentication",
                }[action]
              }
              action={async (data) => {
                const result = await api("security", { ...data, action });
                setup(result.qr ? result : null);
                load();
              }}
            >
              <Current />
              {action !== "setup" && <CodeField />}
            </Form>
          </section>
          <section>
            <h2>Recovery email</h2>
            {status.email && <p>Verified · {status.email}</p>}
            {config.mail ? (
              <Mail api={api} verify />
            ) : (
              <p>Email delivery is disabled on this installation.</p>
            )}
          </section>
        </>
      )}
      <section>
        <h2>Simulation API key</h2>
        <p>
          Keys allow simulation and recording sampled runs. Replacing a key
          revokes the old one. <a href="#learn">API docs</a>
        </p>
        {key && (
          <label>
            Copy now. This key is shown once.
            <input readOnly onFocus={(e) => e.target.select()} value={key} />
          </label>
        )}
        <div className="labrow">
          <button onClick={() => rotate("key")}>
            {status.key ? "Replace key" : "Generate key"}
          </button>
          {status.key && (
            <button onClick={() => rotate("revoke")}>Revoke</button>
          )}
        </div>
      </section>
    </div>
  );
}
