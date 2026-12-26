import { Analysis, Code, Share, Versions, GateMenu } from "./lab";
import { extra, multi, validate } from "../public/gates";
import { Hardware } from "./hardware";
import {
  CodeXml,
  ScanLine,
  Cloud,
  ZoomIn,
  ZoomOut,
  Users,
  History,
  Settings2,
  Cpu,
} from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { toast } from "sonner";
import {
  Save,
  ChevronDown,
  Plus,
  Minus,
  Play,
  Pause,
  Undo2,
  Redo2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  MousePointer2,
  Box,
  Layers,
  ChartNoAxesColumn,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { presets, names, color } from "../public/quantum";
import { range, Tool, Tip, Dropdown, Menu, Choice, Form, number } from "./ui";
import { Results } from "./results";
import { client } from "./api";
import { WireGrid, depth, covers, snapshot, measureColumn } from "./wiregrid";
import { useProjectSync } from "./sync";
export function Composer({
  initial,
  api,
  user,
  account,
  show,
  fresh,
  open,
  page,
  mark,
  dirty,
  deleted,
  active = true,
  rename,
  draft,
  modalOpen,
}) {
  const [circuit, setCircuit] = useState({
    n: initial.n,
    gates: initial.gates,
  });
  const [project, setProject] = useState({
    name: initial.name,
    folder: initial.folder || "General",
    owner: initial.owner,
    id: initial.version ? initial.id : undefined,
    version: initial.version,
  });
  const [saved, setSaved] = useState(initial.saved ?? snapshot(initial));
  const [past, undoStack] = useState([]),
    [future, redoStack] = useState([]);
  const [selected, select] = useState(null),
    [first, start] = useState(null),
    [step, setStep] = useState(depth(initial)),
    [playing, play] = useState(false);
  const [shots, choose] = useState(initial.shots || 1024),
    [sample, setSample] = useState(initial.counts ? initial : null);
  const [states, setStates] = useState([]),
    [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [expanded, expand] = useState(false);
  const [sampled, mode] = useState(!!initial.counts);
  const token = useRef(0);
  const [zoom, scale] = useState(1),
    [noise, model] = useState(initial.noise || "ideal"),
    [rate, rateSet] = useState(initial.rate ?? 0.02),
    [details, info] = useState({}),
    [args, params] = useState([]),
    [conflict, stale] = useState(null),
    [saving, writing] = useState(false);
  const [auto, automatic] = useState(true);
  const dialog = (title, view) => {
    play(false);
    show({ title, view });
  };
  const changed = snapshot(circuit) !== saved;
  useEffect(() => {
    rename?.(project.name, project.id);
  }, [project.name, project.id]);
  function sync(row) {
    setProject({
      id: row.id,
      version: row.version,
      name: row.name,
      folder: row.folder,
      owner: row.owner,
    });
    undoStack([]);
    redoStack([]);
    setSaved(snapshot(row));
    update({ n: row.n, gates: row.gates });
    stale(null);
  }
  useProjectSync({
    api,
    circuit,
    project,
    changed,
    saving,
    auto,
    conflict,
    paused: modalOpen,
    watching: active && page === "composer",
    writing,
    stale,
    sync,
    saved: (row, sent) => {
      setProject(row);
      setSaved(snapshot(sent));
    },
    stop: () => automatic(false),
  });
  useEffect(() => {
    draft?.({ ...project, ...circuit, saved, shots, noise, rate });
  }, [project, circuit, saved, shots, noise, rate]);
  function move(i, c, r) {
    const op = gates[i];
    if (!op) return;
    const replacement = [...op];
    replacement[1] = c;
    replacement[2] = r;
    if (op[3] != null) replacement[3] = op[3] + r - op[2];
    change({ n, gates: gates.map((g, j) => (i === j ? replacement : g)) });
  }

  const { n, gates } = circuit,
    last = depth(circuit);
  useEffect(() => {
    mark(snapshot(circuit) !== saved);
  }, [saved, circuit]);
  useEffect(() => {
    if (deleted !== null && project.id === deleted) {
      setProject({ name: project.name });
      setSaved("");
    }
  }, [deleted]);
  useEffect(() => {
    if (page !== "composer" || !active) {
      play(false);
      expand(false);
    }
  }, [page, active]);
  useEffect(() => {
    if (!playing) return;
    if (step === last) {
      play(false);
      return;
    }
    const timer = setTimeout(() => setStep(step + 1), 850);
    return () => clearTimeout(timer);
  }, [playing, step, last]);
  async function simulate(index, amount = 0) {
    const current = ++token.current;
    setBusy(true);
    fail("");
    try {
      const result = await api("run", {
        detail: true,
        noise,
        rate,
        n,
        gates: gates.filter((g) => g[1] < index),
        name: project.name,
        shots: amount,
      });
      if (token.current !== current) return;
      info(result);
      const data = result.states;
      if (!amount && index === last && sample?.outcomes) {
        const lookup = new Map(data.map((s) => [s.bits, s]));
        setStates(
          sample.outcomes.map(
            (bits) => lookup.get(bits) || { bits, p: 0, a: 0, b: 0 },
          ),
        );
      } else setStates(data);
      if (amount) {
        setSample({
          shots: amount,
          outcomes: n > 9 ? data.map((s) => s.bits) : null,
          counts: data.map((s) => s.count),
        });
        mode(true);
      }
    } catch (e) {
      if (token.current === current) {
        fail(e.message);
        setStates([]);
      }
    } finally {
      if (token.current === current) setBusy(false);
    }
  }
  const running = useRef(false),
    pending = useRef();
  useEffect(() => {
    if (running.current) {
      running.current = false;
      return;
    }
    // Mark results stale at once, then send only the last change of a burst.
    token.current++;
    setBusy(true);
    pending.current = setTimeout(() => simulate(step), 120);
    return () => clearTimeout(pending.current);
  }, [circuit, step]);
  function run() {
    if (busy) return;
    clearTimeout(pending.current);
    if (step !== last) running.current = true;
    inspect(last);
    simulate(last, shots);
  }
  function measure(r) {
    change({ n, gates: [...gates, ["M", measureColumn(gates, r), r]] });
  }
  function pick(g = null, angles = []) {
    params(angles);
    select(g);
    start(null);
    play(false);
  }
  function inspect(index) {
    pick();
    setStep(index);
  }
  function update(next) {
    pick();
    setSample(null);
    mode(false);
    setStep(depth(next));
    setCircuit(next);
  }
  function change(next) {
    try {
      validate(next);
    } catch (e) {
      toast.error(e.message);
      return;
    }
    undoStack([...past.slice(-99), circuit]);
    redoStack([]);
    update(next);
  }
  function undo() {
    if (!past.length) return;
    undoStack(past.slice(0, -1));
    redoStack([...future, circuit]);
    update(past.at(-1));
  }
  function redo() {
    if (!future.length) return;
    redoStack(future.slice(0, -1));
    undoStack([...past, circuit]);
    update(future.at(-1));
  }
  function place(c, r, g = selected) {
    const existing = gates.find((gate) => covers(gate, c, r));
    if (first) {
      const { c: col, r: a } = first;
      if (
        (a === r && !selected.startsWith("IF")) ||
        range(Math.abs(a - r) + 1).some((i) =>
          gates.some((gate) => covers(gate, col, Math.min(a, r) + i)),
        )
      )
        return toast("Choose a different wire with a clear path.");
      change({ n, gates: [...gates, [selected, col, a, r, ...args]] });
    } else if (existing)
      change({ n, gates: gates.filter((gate) => gate !== existing) });
    else if (!g) toast("Choose a gate first or drag one onto a wire.");
    else if (multi(g)) {
      select(g);
      start({ c, r });
    } else
      change({
        n,
        gates: [...gates, [g, c, r, ...(args.length ? [null, ...args] : [])]],
      });
  }
  function save(current = user) {
    if (!current) return account(false, save);
    show({
      title: "Save circuit",
      view: (
        <Form
          submit="Save circuit"
          id="saveForm"
          action={async ({ name, copy, folder }) => {
            const row = await client(current)("circuits", {
              ...circuit,
              ...project,
              name,
              folder,
              id: copy ? undefined : project.id,
            });
            stale(null);
            automatic(true);
            setProject(row);
            setSaved(snapshot(circuit));
            show(null);
            toast.success("Saved to My circuits");
          }}
        >
          <label>
            Circuit name
            <input
              required
              name="name"
              autoComplete="off"
              maxLength={60}
              defaultValue={project.name}
            />
          </label>
          <label>
            Folder
            <input
              name="folder"
              required
              maxLength={40}
              defaultValue={project.folder || "General"}
            />
          </label>
          {project.id && (
            <label className="check">
              <input name="copy" defaultChecked={!!conflict} type="checkbox" />{" "}
              Save a new copy
            </label>
          )}
        </Form>
      ),
    });
  }
  useEffect(() => {
    if (page !== "composer" || !active) return;
    function keys(e) {
      if (
        document.querySelector("[role=dialog],[role=menu],[role=listbox]") ||
        (e.target.matches("input,textarea,[role=tab]") &&
          e.key.startsWith("Arrow"))
      )
        return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (!["s", "z", "enter"].includes(key)) return;
        e.preventDefault();
        if (key === "s" && !saving) save();
        else if (key === "enter") run();
        else e.shiftKey ? redo() : undo();
      } else if (key === "escape") {
        pick();
        expand(false);
      } else if (key === "arrowleft" || key === "arrowright") {
        e.preventDefault();
        inspect(
          Math.max(0, Math.min(last, step + (key === "arrowright" ? 1 : -1))),
        );
      } else if (Object.hasOwn(names, key.toUpperCase()))
        pick(key.toUpperCase());
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  if (!active) return null;
  const hint = first
    ? "Choose the second wire for column " + (first.c + 1)
    : selected
      ? names[selected] +
        " · Choose " +
        (multi(selected) ? "the first wire" : "a position")
      : "Drag a gate onto a wire or select and click";
  return (
    <>
      <div className="titlebar row">
        <div className="heading">
          <h1>
            <Dropdown
              trigger={
                <button className="plain title">
                  <span>
                    {project.name}
                    {dirty && " *"}
                  </span>
                  <ChevronDown />
                </button>
              }
            >
              <Menu.Item onSelect={fresh}>
                <Plus />
                New circuit
              </Menu.Item>
              <Menu.Separator />
              <Menu.Label>Templates</Menu.Label>
              {presets.map((p) => (
                <Menu.Item key={p.name} onSelect={() => open(p)}>
                  {p.name}
                </Menu.Item>
              ))}
            </Dropdown>
          </h1>
          <div className="stats">
            <Box />
            {n} {n === 1 ? "qubit" : "qubits"}
            <b />
            <Layers />
            {gates.length} {gates.length === 1 ? "gate" : "gates"}
            <b />
            <ChartNoAxesColumn />
            Depth {last}
          </div>
        </div>
        <button
          id="save"
          disabled={saving}
          className="right"
          onClick={() => save()}
        >
          <Save />
          Save
        </button>
        <span className="sep" />
        <Choice
          id="shots"
          label="Shots"
          options={[128, 1024, 4096, 8192].map((v) => [
            v,
            number(v) + " shots",
          ])}
          value={shots}
          onChange={(v) => choose(+v)}
        />
        <button className="primary" id="run" onClick={run} disabled={busy}>
          <Play fill="currentColor" />
          Run circuit
        </button>
      </div>
      {conflict && (
        <p role="alert">
          A newer revision is available. Save a copy or{" "}
          <button onClick={() => sync(conflict)}>
            Load revision {conflict.version}
          </button>
        </p>
      )}
      <div className="worktools">
        <button
          onClick={() =>
            dialog(
              "Circuit code",
              <Code
                circuit={circuit}
                apply={(next) => {
                  change(next);
                  show(null);
                }}
              />,
            )
          }
        >
          <CodeXml />
          Code
        </button>
        <button
          disabled={!states.length || busy}
          onClick={() =>
            dialog(
              "State analysis",
              <Analysis
                states={states}
                vectors={details.vectors}
                classical={details.classical}
                circuit={{ n, gates: gates.filter((g) => g[1] < step) }}
                api={api}
              />,
            )
          }
        >
          <ScanLine />
          Analyze
        </button>
        <button
          onClick={() =>
            dialog(
              "Shot noise",
              <Form
                submit="Apply"
                action={({ modelName, probability }) => {
                  model(modelName);
                  rateSet(+probability / 100);
                  setSample(null);
                  mode(false);
                  show(null);
                }}
              >
                <label>
                  Model
                  <select name="modelName" defaultValue={noise}>
                    <option value="ideal">Ideal</option>
                    <option value="readout">Independent bit flips</option>
                    <option value="depolarizing">Global depolarization</option>
                  </select>
                </label>
                <label>
                  Probability (%)
                  <input
                    required
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    name="probability"
                    defaultValue={rate * 100}
                  />
                </label>
                <p>
                  Applied to shots only. The exact view shows the ideal state.
                </p>
              </Form>,
            )
          }
        >
          <Settings2 />
          {noise === "ideal"
            ? "Noise"
            : noise + " " + +(rate * 100).toFixed(2) + "%"}
        </button>
        <button
          onClick={() =>
            dialog("IBM Quantum", <Hardware circuit={circuit} shots={shots} />)
          }
        >
          <Cpu />
          Hardware
        </button>
        {project.id && (
          <>
            <button onClick={() => automatic(!auto)}>
              <Cloud />
              {saving ? "Saving…" : auto ? "Autosave on" : "Autosave off"}
            </button>
            <button
              onClick={() =>
                dialog(
                  "Revisions",
                  <Versions
                    project={project}
                    api={api}
                    restore={(r) => {
                      change({ n: r.n, gates: r.gates });
                      show(null);
                    }}
                  />,
                )
              }
            >
              <History />v{project.version}
            </button>
            {project.owner === user?.id && (
              <button
                onClick={() =>
                  dialog("Share circuit", <Share project={project} api={api} />)
                }
              >
                <Users />
                Share
              </button>
            )}
          </>
        )}
        <span className="right" />
        <Tool
          label="Zoom out"
          icon={ZoomOut}
          disabled={zoom <= 0.61}
          onClick={() => scale(zoom - 0.2)}
        />
        <button onClick={() => scale(1)}>{Math.round(zoom * 100)}%</button>
        <Tool
          label="Zoom in"
          icon={ZoomIn}
          disabled={zoom >= 1.79}
          onClick={() => scale(zoom + 0.2)}
        />
      </div>
      <section className={"composer " + (expanded ? "expanded" : "")}>
        <div className="rack row">
          <strong>Gates</strong>
          <div id="palette">
            {Object.keys(names)
              .slice(0, 9)
              .map((g) => (
                <Tip key={g} text={names[g]}>
                  <button
                    draggable
                    aria-label={g + " · " + names[g]}
                    className={"gate " + color(g)}
                    aria-pressed={selected === g}
                    onDragStart={(e) => {
                      pick(g);
                      e.dataTransfer.setData("application/qubit", g);
                    }}
                    onClick={() => pick(selected === g ? null : g)}
                  >
                    {g}
                  </button>
                </Tip>
              ))}
          </div>
          <button
            className="moregate"
            title="More gates, rotations and measurements"
            onClick={() =>
              dialog(
                "More gates",
                <GateMenu
                  pick={(g, args) => {
                    pick(g, args);
                    show(null);
                  }}
                />,
              )
            }
          >
            {selected && extra[selected] ? selected : "+ More"}
          </button>
          <div className="right" />
          <Tool
            icon={Undo2}
            label="Undo"
            disabled={!past.length}
            onClick={undo}
          />
          <Tool
            icon={Redo2}
            label="Redo"
            disabled={!future.length}
            onClick={redo}
          />
          <span className="sep" />
          <Tool
            icon={Trash2}
            label="Clear circuit"
            disabled={!gates.length}
            onClick={() => change({ n, gates: [] })}
          />
          <Tool
            label={expanded ? "Exit focus mode" : "Focus mode"}
            icon={expanded ? Minimize2 : Maximize2}
            onClick={() => expand(!expanded)}
          />
        </div>
        <WireGrid
          {...{ circuit, step, inspect, place, first, selected, move, zoom }}
          measure={measure}
        />
        <div className="transport row">
          <button
            className="plain"
            id="add"
            disabled={n === 20}
            onClick={() => change({ n: n + 1, gates })}
          >
            <Plus />
            Add qubit
          </button>
          <Tool
            label="Remove last qubit"
            icon={Minus}
            disabled={n === 1}
            onClick={() =>
              change({
                n: n - 1,
                gates: gates.filter(
                  ([, c, r, t = r]) => Math.max(r, t ?? r) < n - 1,
                ),
              })
            }
          />
          <span className="sep" />
          <div className={"hint " + (selected ? "active" : "")}>
            <MousePointer2 />
            {hint}
          </div>
          <div className="right" />
          <span className="counter">
            Step <b>{step}</b> / {last}
          </span>
          <Tool
            label="Initial state"
            icon={SkipBack}
            disabled={!step}
            onClick={() => inspect(0)}
          />
          <Tool
            label="Previous step"
            id="prev"
            icon={ChevronLeft}
            disabled={!step}
            onClick={() => inspect(step - 1)}
          />
          <Tool
            label={playing ? "Pause" : "Play steps"}
            icon={playing ? Pause : Play}
            disabled={!last}
            onClick={() => {
              pick();
              if (step === last) setStep(0);
              play(!playing);
            }}
          />
          <Tool
            label="Next step"
            id="next"
            icon={ChevronRight}
            disabled={step === last}
            onClick={() => inspect(step + 1)}
          />
          <Tool
            label="Final state"
            icon={SkipForward}
            disabled={step === last}
            onClick={() => inspect(last)}
          />
        </div>
      </section>
      {error ? (
        <p role="alert" className="notice">
          {error}
          <button onClick={() => simulate(step)}>Retry</button>
        </p>
      ) : (
        states.length > 0 &&
        states[0].bits.length === n && (
          <>
            {" "}
            {n > 9 && (
              <p>
                Large register · first 512 populated states plus observed
                outcomes in CSV. Display capped at 512 rows.
              </p>
            )}
            {details.classical && (
              <p>
                Measurement ensemble · Classical register probabilities in
                Analyze. A single state vector is undefined.
              </p>
            )}
            <Results
              vectors={details.vectors}
              {...{ states, run, sampled, mode, shots }}
              sample={step === last ? sample : null}
            />
          </>
        )
      )}
    </>
  );
}
