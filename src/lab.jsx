import { negativity } from "../public/entanglement";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Form, range, Choice } from "./ui";
import { generate, parseQasm } from "../public/code";
import { extra, arity, multi } from "../public/gates";
import { Globe } from "./results";
export function download(name, data) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([data], { type: "text/plain" }));
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function Code({ circuit, apply }) {
  const [py, python] = useState(false),
    [text, set] = useState(() => generate(circuit)),
    [error, fail] = useState(""),
    [fallback, plain] = useState(false),
    [version, refresh] = useState(0);
  const host = useRef(),
    source = py ? generate(circuit, true) : text;
  useEffect(() => {
    let dispose,
      live = true;
    import("/monaco.js")
      .then((m) => {
        if (live)
          dispose = m.mount(host.current, source, py ? "python" : "qasm", set);
      })
      .catch(() => plain(true));
    return () => {
      live = false;
      dispose?.();
    };
  }, [py, version]);
  return (
    <div className="wide">
      <link rel="stylesheet" href="/monaco.css" />
      <div className="labrow">
        <button disabled={!py} onClick={() => python(false)}>
          OpenQASM
        </button>
        <button disabled={py} onClick={() => python(true)}>
          Qiskit
        </button>
        {!py && (
          <label className="file">
            Import
            <input
              hidden
              type="file"
              accept=".qasm,.txt"
              onChange={async (e) => {
                const f = e.target.files[0];
                if (f && f.size <= 65536) {
                  set(await f.text());
                  refresh((v) => v + 1);
                } else fail("Choose a file under 64 KiB.");
              }}
            />
          </label>
        )}
        <button
          onClick={() => download(py ? "circuit.py" : "circuit.qasm", source)}
        >
          Download
        </button>
      </div>
      {fallback ? (
        <textarea
          value={source}
          readOnly={py}
          onChange={(e) => set(e.target.value)}
        />
      ) : (
        <div className="monaco-host" ref={host} />
      )}
      {error && <p role="alert">{error}</p>}
      {py ? (
        <p>
          Read-only Qiskit export. Qiskit displays qubits in reverse order
          relative to Qubit.
        </p>
      ) : (
        <>
          <p>
            One q register. Use radians or pi/2. Final sampling is automatic.
            Column comments preserve spacing.
          </p>
          <button
            className="primary"
            onClick={() => {
              try {
                apply(parseQasm(text));
              } catch (e) {
                fail(e.message);
              }
            }}
          >
            Apply to circuit
          </button>
        </>
      )}
    </div>
  );
}
export function GateMenu({ pick }) {
  const [gate, set] = useState("RX");
  return (
    <Form
      submit={"Place " + gate}
      action={(data) =>
        pick(
          gate,
          range(arity(gate)).map((i) => Number(data[i])),
        )
      }
    >
      <Choice
        label="Operation"
        value={gate}
        onChange={set}
        options={Object.entries(extra).map(([k, v]) => [k, k + " · " + v])}
      />
      {range(arity(gate)).map((i) => (
        <label key={i}>
          {["θ", "φ", "λ"][i]} in radians
          <input
            name={i}
            type="number"
            required
            step="any"
            min="-1000000"
            max="1000000"
            defaultValue={i ? 0 : Math.PI / 2}
          />
        </label>
      ))}
      <p>
        {multi(gate)
          ? gate.startsWith("IF")
            ? "Pick a control bit by wire index, then the target wire."
            : "Choose the first wire and then the second."
          : "Choose a position on a wire."}
      </p>
    </Form>
  );
}
export function Share({ project, api }) {
  const [status, set] = useState(),
    [link, url] = useState("");
  async function sync(action, username) {
    const row = await api("circuits/" + project.id + "/share", {
      action,
      username,
    });
    if (row.token) {
      url(location.origin + "/#shared/" + row.token);
      return sync("list");
    }
    if (action === "revoke") url("");
    set(row);
  }
  useEffect(() => {
    sync("list").catch((e) => toast.error(e.message));
  }, []);
  return (
    <>
      <p>
        Anyone with the link can open a read-only copy of the latest saved
        version. This workspace preview also requires access to the host.
      </p>
      <div className="labrow">
        <button
          onClick={() => sync("link").catch((e) => toast.error(e.message))}
        >
          {status?.linked ? "Replace link" : "Create link"}
        </button>
        {status?.linked && (
          <button
            onClick={() => sync("revoke").catch((e) => toast.error(e.message))}
          >
            Revoke link
          </button>
        )}
      </div>
      {link && (
        <input
          aria-label="Share link"
          readOnly
          onFocus={(e) => e.target.select()}
          value={link}
        />
      )}
      <h3>Live editors</h3>
      <p>
        Invited accounts can edit and see revisions. Saved changes sync every
        two seconds. Conflicting changes require a choice.
      </p>
      {status?.members.map((m) => (
        <button
          key={m.username}
          onClick={() =>
            sync("remove", m.username).catch((e) => toast.error(e.message))
          }
        >
          Remove {m.username}
        </button>
      ))}
      <Form
        submit="Invite editor"
        action={async ({ username }, form) => {
          await sync("invite", username);
          form.reset();
        }}
      >
        <label>
          Username
          <input name="username" required />
        </label>
      </Form>
    </>
  );
}
export function Versions({ api, project, restore }) {
  const [list, set] = useState();
  useEffect(() => {
    api("circuits/" + project.id + "/versions")
      .then(set)
      .catch((e) => toast.error(e.message));
  }, []);
  return (
    <>
      <p>
        Current version {project.version}. Restoring creates a new revision when
        saved.
      </p>
      {list?.length === 0 && <p>No previous revisions yet.</p>}
      {list?.map((r) => (
        <button className="revision" key={r.version} onClick={() => restore(r)}>
          v{r.version} · {r.gates.length} gates ·{" "}
          {new Date(r.updated).toLocaleString()}
        </button>
      ))}
    </>
  );
}
const fmt = (x) => +x.toFixed(3);
function Heat({ cells }) {
  return (
    <div
      className="heat"
      style={{ gridTemplateColumns: "repeat(" + cells.length + ",1fr)" }}
    >
      {cells.flatMap((row, i) =>
        row.map(([x, y], j) => {
          const mag = Math.hypot(x, y);
          return (
            <span
              key={i + "-" + j}
              title={i + ", " + j + " = " + fmt(x) + " + " + fmt(y) + "i"}
              style={{
                background:
                  "hsla(" +
                  (190 + (Math.atan2(y, x) * 180) / Math.PI) +
                  ",80%,60%," +
                  Math.sqrt(mag) +
                  ")",
              }}
            >
              {cells.length <= 8 && fmt(mag)}
            </span>
          );
        }),
      )}
    </div>
  );
}
export function Analysis({ states, vectors, circuit, api, classical }) {
  const [view, set] = useState("Qubits"),
    [matrix, unitary] = useState(),
    [timeline, series] = useState([]),
    [error, fail] = useState("");
  const n = circuit.n,
    mixed = !!classical;
  const complex = states.map((s) => [s.a, s.b]);
  const views = [
    "Qubits",
    "Entanglement",
    "Correlations",
    "Amplitudes",
    "Density",
    "Unitary",
    "Timeline",
  ];
  useEffect(() => {
    let live = true;
    fail("");
    if (view === "Unitary" && n <= 5 && !matrix)
      api("unitary", circuit)
        .then((cols) =>
          unitary(
            cols.map((_, i) => cols.map((col) => col.slice(i * 2, i * 2 + 2))),
          ),
        )
        .catch((e) => fail(e.message));
    if (view === "Timeline") {
      series([]);
      const steps = [
        -1,
        ...new Set(circuit.gates.map((g) => g[1]).sort((a, b) => a - b)),
      ];
      if (steps.length > 33 || n > 10) {
        fail("Use at most 32 occupied columns and 10 qubits for the timeline.");
        return;
      }
      (async () => {
        for (const col of steps) {
          if (!live) return;
          const data = await api("run", {
            n,
            gates: circuit.gates.filter((g) => g[1] <= col),
            detail: true,
          });
          if (live) series((old) => [...old, { col, v: data.vectors }]);
        }
      })().catch((e) => fail(e.message));
    }
    return () => {
      live = false;
    };
  }, [view]);
  const entropy = (v) => {
    const p = (1 + Math.min(1, Math.hypot(...v))) / 2;
    return p === 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p);
  };
  const pairs = [];
  if (
    n <= 9 &&
    (view === "Correlations" || (view === "Entanglement" && !mixed))
  )
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const zz = states.reduce(
          (sum, s) => sum + s.p * (s.bits[i] === s.bits[j] ? 1 : -1),
          0,
        );
        pairs.push([
          i,
          j,
          view === "Entanglement"
            ? negativity(states, i, j)
            : zz - vectors[i][2] * vectors[j][2],
        ]);
      }
  const point = (i) => [
    200 + 142 * Math.sin((2 * Math.PI * i) / n),
    170 - 142 * Math.cos((2 * Math.PI * i) / n),
  ];
  return (
    <div className="wide">
      <div className="labrow">
        {views.map((v) => (
          <button key={v} disabled={v === view} onClick={() => set(v)}>
            {v}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {view === "Qubits" && (
        <>
          <p>
            Single-qubit entropy in bits measures entanglement with the rest for
            pure global states. Drag any sphere to rotate it.
          </p>
          <div className="globes">
            {vectors.map((v, i) => (
              <div key={i}>
                <Globe vector={v} />q{i} · S = {fmt(entropy(v))}
              </div>
            ))}
          </div>
          {mixed && (
            <p>
              Classical register probabilities{" "}
              {Object.entries(classical)
                .map(([k, p]) => k + " " + fmt(100 * p) + "%")
                .join(" · ")}
            </p>
          )}
        </>
      )}
      {(view === "Correlations" || view === "Entanglement") &&
        (view === "Entanglement" && mixed ? (
          <p>Pair negativity requires a pure global state.</p>
        ) : n > 9 ? (
          <p>Pair graph supports up to nine wires.</p>
        ) : (
          <>
            {view === "Entanglement" ? (
              <p>
                Pairwise negativity · 0 to 0.5. Thicker lines indicate more
                entanglement between two qubits after tracing out the others. A
                GHZ state has no pairwise negativity despite global
                entanglement.
              </p>
            ) : (
              <p>
                Connected Z correlations. Line width represents magnitude. Green
                is positive, blue is negative. Correlation alone does not
                establish entanglement.
              </p>
            )}
            <svg className="graph" viewBox="0 0 400 340">
              {pairs.map(([i, j, c]) => (
                <path
                  key={i + "-" + j}
                  d={"M" + point(i) + " L" + point(j)}
                  stroke={c > 0 ? "var(--accent)" : "var(--sky)"}
                  strokeWidth={Math.abs(c) * 7}
                >
                  <title>{"q" + i + " / q" + j + " · " + fmt(c)}</title>
                </path>
              ))}
              {vectors.map((_, i) => (
                <g key={i} transform={"translate(" + point(i) + ")"}>
                  <circle r="20" fill="var(--panel)" stroke="var(--wire)" />
                  <text textAnchor="middle" y="5" fill="var(--fg)">
                    q{i}
                  </text>
                </g>
              ))}
            </svg>
          </>
        ))}
      {view === "Amplitudes" &&
        (mixed ? (
          <p>Measurements produce an ensemble without a single state vector.</p>
        ) : (
          <>
            <p>
              Complex plane · horizontal real, vertical imaginary. Hover a point
              to inspect its basis state.
            </p>
            <svg className="graph" viewBox="0 0 340 340">
              <circle
                cx="170"
                cy="170"
                r="155"
                stroke="var(--wire)"
                fill="none"
              />
              <path d="M0 170h340M170 0v340" stroke="var(--wire)" />
              {states
                .filter((s) => s.p > 1e-15)
                .slice(0, 512)
                .map((s) => (
                  <circle
                    key={s.bits}
                    cx={170 + 155 * s.a}
                    cy={170 - 155 * s.b}
                    r="5"
                    fill="var(--accent)"
                  >
                    <title>
                      {s.bits + " · " + fmt(s.a) + " + " + fmt(s.b) + "i"}
                    </title>
                  </circle>
                ))}
            </svg>
            <p>
              Coincident amplitudes overlap. Up to 512 populated states shown.
            </p>
          </>
        ))}
      {["Density", "Unitary"].includes(view) &&
        (n > 5 || mixed ? (
          <p>Use a measurement-free circuit with up to five qubits.</p>
        ) : (
          <>
            <p>
              Brightness shows magnitude, hue shows phase. Hover a cell for the
              complex value.
            </p>
            {view === "Density" ? (
              <Heat
                cells={complex.map(([a, b]) =>
                  complex.map(([c, d]) => [a * c + b * d, b * c - a * d]),
                )}
              />
            ) : (
              matrix && <Heat cells={matrix} />
            )}
          </>
        ))}
      {view === "Timeline" && (
        <>
          <p>
            Probability of 1 for each wire, from the initial state through every
            occupied column.
          </p>
          {timeline.map(({ col, v }) => (
            <div key={col} className="evolution">
              Step {col + 1}
              {v.map(([, , z], i) => (
                <span
                  key={i}
                  style={{ background: "rgba(90,170,255," + (1 - z) / 2 + ")" }}
                >
                  q{i} · {fmt((1 - z) / 2)}
                </span>
              ))}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
