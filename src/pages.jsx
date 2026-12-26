import { Providers, CodeField } from "./identity";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowUpRight,
  ArrowLeft,
  Plus,
  Search,
  Trash2,
  FolderLock,
  LogOut,
  Clock3,
} from "lucide-react";
import { presets, names, descriptions, color } from "../public/quantum";
import { Tool, Form, range, number } from "./ui";
import { Demo } from "./demo";
function Password({ label = "Password", current = false, login = false }) {
  return (
    <label>
      {label}
      <input
        type="password"
        name={current ? "current" : "password"}
        required
        minLength={10}
        maxLength={128}
        autoComplete={current || login ? "current-password" : "new-password"}
      />
    </label>
  );
}
export function Account({ register, api, account, authenticated, user, back }) {
  const title = register ? "Create account" : "Sign in";
  if (user)
    return (
      <div className="page">
        <h1>Signed in as {user.display}</h1>
        <a className="textlink" href="#circuits">
          Go to My circuits <ArrowUpRight />
        </a>
      </div>
    );
  return (
    <div className="access-page">
      <div className="access-form">
        <a className="back" href={back || "#composer"}>
          <ArrowLeft />{" "}
          {back && back !== "#composer" ? "Go back" : "Back to composer"}
        </a>
        <h1>{title}</h1>
        <p>
          {register
            ? "Keep your circuits and measurements in a private workspace."
            : "Access your saved circuits and run history."}
        </p>
        <Form
          key={title}
          id="access"
          submit={title}
          action={async (data) => {
            const next = await api(register ? "register" : "login", data);
            authenticated(next);
          }}
        >
          <label>
            Username
            <input
              name="username"
              autoComplete="username"
              required
              pattern="[a-zA-Z0-9_\-]{3,32}"
              maxLength={32}
              title="3–32 letters, numbers, underscores or hyphens"
            />
          </label>
          <Password login={!register} />
          {!register && <CodeField />}
          {register && (
            <p>
              Use at least 10 characters. Keep a secure copy of your password.
            </p>
          )}
        </Form>
        <Providers api={api} />{" "}
        <button className="link" id="switch" onClick={() => account(!register)}>
          {register ? "Already registered? Sign in" : "Create an account"}
        </button>
      </div>
      <div className="access-art">
        <Demo />
      </div>
    </div>
  );
}
export function SettingsPage({ api, user, setUser, logout }) {
  const [social, provider] = useState(false);
  useEffect(() => {
    api("security")
      .then((s) => provider(s.social))
      .catch((e) => toast.error(e.message));
  }, [api]);
  return (
    <div className="page settings">
      <h1>Settings</h1>
      <section>
        <h2>Profile</h2>
        <Form
          id="profile"
          submit="Save changes"
          action={async (data) => {
            setUser(await api("me", data, "PATCH"));
            toast.success("Profile updated");
          }}
        >
          <label>
            Username
            <input disabled value={user.username} />
          </label>
          <label>
            Display name
            <input
              required
              maxLength={40}
              defaultValue={user.display}
              name="display"
            />
          </label>
        </Form>
      </section>
      {social ? (
        <p>
          Manage your password and two-factor authentication with your sign-in
          provider.
        </p>
      ) : (
        <section>
          <h2>Change password</h2>
          <Form
            submit="Change password"
            action={async (data, form) => {
              setUser(await api("password", data));
              form.reset();
              toast.success("Password updated");
            }}
          >
            <Password current label="Current password" />
            <Password label="New password" />
            <CodeField />
            <p>At least 10 characters. Other sessions will be signed out.</p>
          </Form>
        </section>
      )}
      <button id="logout" onClick={logout}>
        <LogOut />
        Sign out
      </button>
    </div>
  );
}
export function Guide() {
  return (
    <>
      <h3>Build a circuit</h3>
      <p>
        Pick a gate and click a wire, or drag it into place. For CX and CZ
        choose the control first, then the target wire. Click a placed gate to
        remove it. Escape cancels placement.
      </p>
      <h3>Inspect each step</h3>
      <p>
        Click a column number or use the arrow keys to step through the circuit.
        The leftmost bit is q0. A centered point on the Bloch sphere means the
        selected qubit is maximally mixed. Drag the sphere to rotate it.
      </p>
      <h3>Run and save</h3>
      <p>
        Run circuit samples the full circuit. Use Ctrl or ⌘ + Enter to run, Ctrl
        or ⌘ + Z to undo and Ctrl or ⌘ + S to save. Sign in to keep saved
        circuits and your last 100 runs.
      </p>
    </>
  );
}
export function Reference() {
  return (
    <div>
      <h1>Gate reference</h1>
      <p>Choose a symbol in the composer to place its gate on a wire.</p>
      <section className="list">
        {Object.entries(names).map(([g, name], i) => (
          <div className="definition" key={g}>
            <span className={"gate " + color(g)}>{g}</span>
            <strong>{name}</strong>
            <p>{descriptions[i]}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
export function Preview({ n, gates }) {
  const height = n * 28;
  return (
    <svg className="preview" viewBox={"0 0 256 " + height} aria-hidden="true">
      {range(n).map((r) => (
        <path key={r} d={"M0 " + (r * 28 + 14) + "h256"} stroke="var(--wire)" />
      ))}
      {gates.map(([g, c, r, t], i) => (
        <g
          key={i}
          transform={
            "translate(" +
            (128 + (c - Math.max(...gates.map((x) => x[1])) / 2) * 44) +
            "," +
            (r * 28 + 14) +
            ")"
          }
          className={color(g)}
        >
          {t === undefined ? (
            <>
              <rect
                x="-10"
                y="-10"
                width="20"
                height="20"
                rx="4"
                fill="var(--gate)"
              />
              <text textAnchor="middle" y="4" fontSize="12" fill="#151721">
                {g}
              </text>
            </>
          ) : (
            <g stroke="var(--gate)" strokeWidth="1.7">
              <path d={"M0 0V" + (t - r) * 28} />
              <circle r="3" fill="var(--gate)" />
              <g transform={"translate(0," + (t - r) * 28 + ")"}>
                <circle r="8" fill="var(--panel)" />
                <path d="M-8 0H8M0 -8V8" />
              </g>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}
export function Library({
  page,
  api,
  user,
  account,
  open,
  fresh,
  confirm,
  detach,
}) {
  const history = page === "history",
    templates = page === "templates",
    path = history ? "runs" : "circuits";
  const [folder, filter] = useState("");
  const [items, setItems] = useState(templates ? presets : null),
    [search, setSearch] = useState(""),
    [error, fail] = useState("");
  const name = {
    history: "Run history",
    templates: "Templates",
    circuits: "My circuits",
    settings: "Settings",
  }[page];
  useEffect(() => {
    if (!user || templates) return;
    let alive = true;
    api(path)
      .then((data) => {
        if (alive) setItems(data);
      })
      .catch((e) => {
        if (alive) fail(e.message);
      });
    return () => (alive = false);
  }, [api, path, user, templates]);
  if (!user && !templates)
    return (
      <div className="page">
        <h1>{name}</h1>
        <section className="empty">
          {history ? <Clock3 /> : <FolderLock />}
          <h2>Sign in to access your workspace</h2>
          <p>Store private circuits and revisit your last 100 runs.</p>
          <div>
            <button className="primary" onClick={() => account()}>
              Sign in
            </button>
            <button onClick={() => account(true)}>Create account</button>
          </div>
        </section>
      </div>
    );
  function remove(item) {
    confirm(
      history ? "Delete run?" : "Delete circuit?",
      "Permanently remove “" + item.name + "” from " + name + "?",
      async () => {
        await api(path + "/" + item.id, {}, "DELETE");
        if (!history) detach(item.id);
        setItems((old) => old.filter((x) => x.id !== item.id));
      },
      "Delete",
    );
  }
  const matches = items?.filter(
    (x) =>
      (!folder || (x.folder || "General") === folder) &&
      x.name.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div className="page">
      <div className="row">
        <h1>{name}</h1>
        <button className="right" onClick={fresh}>
          <Plus />
          New circuit
        </button>
      </div>
      {history && (
        <p>
          Your latest 100 sampled runs, with the original measurement counts.
        </p>
      )}
      <div className="search">
        <Search />
        <input
          placeholder="Search by name"
          aria-label="Search by name"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {page === "circuits" && (
        <select
          aria-label="Folder"
          value={folder}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All folders</option>
          {[...new Set(items?.map((x) => x.folder || "General"))].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      )}
      {!matches ? (
        <p>{error || "Loading…"}</p>
      ) : !matches.length ? (
        <section className="empty">
          {items.length
            ? "No matches."
            : history
              ? "Run a circuit to record your first result."
              : "Save a circuit in the composer to see it here."}
        </section>
      ) : templates ? (
        <div className="templates">
          {matches.map((item) => (
            <button key={item.name} onClick={() => open(item)}>
              <Preview {...item} />
              <strong>
                {item.name}
                <ArrowUpRight />
              </strong>
              <p>{item.description}</p>
            </button>
          ))}
        </div>
      ) : (
        <section className="list">
          {matches.map((item) => (
            <div className="entry" key={item.id}>
              <button className="plain" onClick={() => open(item)}>
                <strong>{item.name}</strong>
                <span>
                  {!history && (item.folder || "General") + " · "}
                  {item.n} qubits · {item.gates.length} gates
                  {history ? " · " + number(item.shots) + " shots" : ""}
                </span>
                <time>{new Date(item.updated).toLocaleString()}</time>
                <ArrowUpRight />
              </button>
              {item.owner === user.id ? (
                <Tool
                  label="Delete"
                  icon={Trash2}
                  onClick={() => remove(item)}
                />
              ) : (
                <span>Shared</span>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
