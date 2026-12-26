import { useEffect, useState } from "react";
import {
  Workflow,
  ArrowRight,
  Plus,
  Command,
  History,
  Folder,
  BookOpen,
} from "lucide-react";
import { presets } from "../public/quantum";
import { Preview } from "./pages";
import { Demo } from "./demo";
export function Home({ open, account, user }) {
  return (
    <div className="landing">
      <div className="hero">
        <div>
          <h1>See how a quantum circuit evolves.</h1>
          <p>
            Build a circuit, step through each operation and explore the
            resulting state. Start with a Bell pair or bring your own OpenQASM.
          </p>
          <div className="labrow">
            <button className="primary" onClick={() => open(presets[1])}>
              Try a Bell pair <ArrowRight />
            </button>
            <a href="#docs">
              Read the docs <BookOpen />
            </a>
          </div>
        </div>
        <Demo />
      </div>
      <div className="startlinks">
        {[
          [
            "composer",
            Workflow,
            "Circuit composer",
            "Simulate up to 20 qubits",
          ],
          ["dashboard", Folder, "Workspace", "Open circuits and compare runs"],
          ["learn", BookOpen, "Interactive lessons", "Try a guided experiment"],
        ].map(([id, Icon, title, sub]) => (
          <a key={id} href={"#" + id}>
            <Icon />
            <strong>{title}</strong>
            <span>{sub}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
export function Dashboard({ user, api, open, account, fresh }) {
  const [items, set] = useState(),
    [runs, history] = useState([]),
    [error, fail] = useState("");
  useEffect(() => {
    if (user)
      Promise.all([api("circuits"), api("runs")])
        .then(([c, r]) => {
          set(c);
          history(r);
        })
        .catch((e) => fail(e.message));
  }, [api, user]);
  return (
    <div className="page">
      <div className="row">
        <h1>{user ? user.display + "’s workspace" : "Workspace"}</h1>
        <button className="right" onClick={fresh}>
          <Plus /> New circuit
        </button>
      </div>
      {!user ? (
        <section className="empty">
          <h2>Keep your experiments together</h2>
          <p>
            Sign in to see recent projects, shared circuits and run comparisons.
          </p>
          <button onClick={() => account()}>Sign in</button>
        </section>
      ) : !items ? (
        <p>{error || "Loading…"}</p>
      ) : (
        <>
          <p>
            {items.length} circuits ·{" "}
            {new Set(items.map((r) => r.folder || "General")).size} folders ·{" "}
            {runs.length} recent runs
          </p>
          <div className="startlinks">
            {[
              ["circuits", Folder, "My circuits", "Browse and organize"],
              ["history", History, "Run history", "Reopen saved counts"],
              ["settings", Command, "Account", "Security and API keys"],
            ].map(([id, Icon, title, sub]) => (
              <a key={id} href={"#" + id}>
                <Icon />
                <strong>{title}</strong>
                <span>{sub}</span>
              </a>
            ))}
          </div>
          <h2>Recent circuits</h2>
          {!items.length && (
            <p>
              No saved designs yet. <a href="#templates">Browse templates →</a>
            </p>
          )}
          <section className="list">
            {items.slice(0, 5).map((item) => (
              <div className="entry" key={item.id}>
                <button className="plain" onClick={() => open(item)}>
                  <strong>{item.name}</strong>
                  <span>
                    {item.folder || "General"} · v{item.version}
                  </span>
                  <time>{new Date(item.updated).toLocaleString()}</time>
                  <ArrowRight />
                </button>
              </div>
            ))}
          </section>
          {runs.length > 1 ? (
            <Compare runs={runs} />
          ) : (
            <p>Run two experiments to compare their measurements here.</p>
          )}
        </>
      )}
    </div>
  );
}
function Compare({ runs }) {
  const [a, left] = useState(0),
    [b, right] = useState(1);
  const rows = [runs[a], runs[b]];
  const data = rows.map(
    (r) =>
      new Map(
        r.counts.map((count, i) => [
          r.outcomes?.[i] ?? i.toString(2).padStart(r.n, "0"),
          count / r.shots,
        ]),
      ),
  );
  const keys = [...new Set(data.flatMap((m) => [...m.keys()]))]
    .filter((k) => data.some((m) => m.get(k)))
    .sort();
  return (
    <>
      <h2>Compare measurements</h2>
      <div className="comparison">
        {rows.map((item, j) => (
          <select
            key={j}
            aria-label={"Experiment " + (j + 1)}
            value={j ? b : a}
            onChange={(e) => (j ? right : left)(+e.target.value)}
          >
            {runs.map((r, i) => (
              <option key={i} value={i}>
                {r.name} · {r.noise || "ideal"} ·{" "}
                {new Date(r.updated).toLocaleString()}
              </option>
            ))}
          </select>
        ))}
      </div>
      {rows[0].n !== rows[1].n ? (
        <p>Choose runs with the same qubit count.</p>
      ) : (
        <>
          <p>
            Total variation distance{" "}
            {(
              keys.reduce(
                (d, k) =>
                  d + Math.abs((data[0].get(k) || 0) - (data[1].get(k) || 0)),
                0,
              ) / 2
            ).toFixed(4)}{" "}
            · showing {Math.min(100, keys.length)} of {keys.length} observed
            outcomes
          </p>
          {keys.slice(0, 100).map((k) => (
            <div key={k} className="comparison">
              {data.map((m, i) => (
                <div
                  key={i}
                  style={{
                    background:
                      "linear-gradient(to right,#699ede44 " +
                      (m.get(k) || 0) * 100 +
                      "%,var(--panel) 0)",
                  }}
                >
                  {k} · {((m.get(k) || 0) * 100).toFixed(2)}%
                </div>
              ))}
            </div>
          ))}
        </>
      )}
    </>
  );
}
export function Shared({ topic, api, open }) {
  const [item, set] = useState(),
    [error, fail] = useState("");
  useEffect(() => {
    api("shared/" + encodeURIComponent(topic.split("/")[1]))
      .then(set)
      .catch((e) => fail(e.message));
  }, [topic, api]);
  return (
    <div className="page">
      <h1>Shared circuit</h1>
      {item ? (
        <>
          <h2>{item.name}</h2>
          <p>
            {item.n} qubits · {item.gates.length} gates
          </p>
          <button className="primary" onClick={() => open(item)}>
            Open a copy
          </button>
        </>
      ) : (
        <p>{error || "Opening…"}</p>
      )}
    </div>
  );
}
export function Commands({ items, close }) {
  const [term, search] = useState("");
  const options = Object.entries(items).filter(([name]) =>
    name.toLowerCase().includes(term.toLowerCase()),
  );
  function run(f) {
    close();
    f();
  }
  return (
    <div className="commands">
      <input
        placeholder="Search commands"
        aria-label="Search commands"
        onChange={(e) => search(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && options.length) run(options[0][1]);
        }}
      />
      {options.map(([name, action]) => (
        <button key={name} onClick={() => run(action)}>
          {name}
          <ArrowRight />
        </button>
      ))}
    </div>
  );
}
