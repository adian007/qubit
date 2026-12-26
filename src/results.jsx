import { useId, useState, useRef } from "react";
import { Tabs } from "radix-ui";
import { Download, ChartColumn } from "lucide-react";
import { Tip, Tool, Choice, range, number } from "./ui";
import { bloch } from "../public/quantum";

const fmt = (x) => +x.toFixed(4);
export function Globe({ vector }) {
  const id = useId();
  const [angle, rotate] = useState(0.54),
    origin = useRef(null);
  const cos = Math.cos(angle),
    sin = Math.sin(angle),
    tilt = 0.33;
  const project = ([x, y, z]) => [
    122 + 88 * (y * cos - x * sin),
    120 + 88 * (tilt * (x * cos + y * sin) - Math.sqrt(1 - tilt ** 2) * z),
  ];
  const [u, v] = project(vector);
  const path = (points) =>
    points
      .map((p) =>
        project(p)
          .map((x) => x.toFixed(2))
          .join(","),
      )
      .join(" ");
  const circle = range(81).map((i) => (Math.PI * i) / 40);
  const axis = ["x", "y", "z"];
  return (
    <svg
      viewBox="0 0 244 240"
      className="globe"
      role="img"
      aria-label="Bloch sphere, drag to rotate"
      onDoubleClick={() => rotate(0.54)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        origin.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        rotate(angle + (e.clientX - origin.current) * 0.012);
        origin.current = e.clientX;
      }}
    >
      <defs>
        <radialGradient id={id} cx=".34" cy=".25" r=".8">
          <stop stopColor="var(--sky)" stopOpacity=".14" />
          <stop offset=".64" stopColor="var(--sky)" stopOpacity=".035" />
          <stop offset="1" stopColor="var(--sky)" stopOpacity=".2" />
        </radialGradient>
      </defs>
      <circle
        cx="122"
        cy="120"
        r="88"
        stroke="var(--sky)"
        strokeOpacity=".7"
        fill={"url(#" + id + ")"}
      />
      <g fill="none" stroke="var(--sky)" strokeWidth=".65">
        {range(11).map((i) => {
          const h = (Math.PI * (i + 1)) / 12;
          return (
            <ellipse
              key={i}
              cx="122"
              cy={120 - Math.sqrt(1 - tilt ** 2) * 88 * Math.cos(h)}
              rx={88 * Math.sin(h)}
              ry={88 * tilt * Math.sin(h)}
              opacity={i === 5 ? 0.85 : 0.37}
            />
          );
        })}
        {range(12).map((i) => {
          const a = (i * Math.PI) / 12;
          return (
            <polyline
              opacity=".38"
              key={i}
              points={path(
                circle.map((t) => [
                  Math.sin(t) * Math.cos(a),
                  Math.sin(t) * Math.sin(a),
                  Math.cos(t),
                ]),
              )}
            />
          );
        })}
      </g>
      {axis.map((name, i) => {
        const coord = (k) => axis.map((_, j) => (j === i ? k : 0));
        const [x, y] = project(coord(1.28));
        return (
          <g key={i}>
            <polyline
              points={path([coord(-1.13), coord(0)])}
              stroke="var(--sky)"
              strokeDasharray="3 3"
            />
            <polyline
              points={path([coord(0), coord(1.14)])}
              stroke="var(--sky)"
            />
            <text x={x} y={y + 4}>
              {i === 2 ? "|0⟩" : name}
            </text>
          </g>
        );
      })}
      <text x="122" y="233">
        |1⟩
      </text>
      <line
        x1="122"
        y1="120"
        x2={u}
        y2={v}
        stroke="var(--accent)"
        strokeWidth="2.6"
      />
      <circle cx={u} cy={v} r="11" fill="var(--accent)" opacity=".19" />
      <circle
        cx={u}
        cy={v}
        r="5.5"
        fill="var(--accent)"
        stroke="var(--bg)"
        strokeWidth="1.5"
      />
    </svg>
  );
}
// A measurement ensemble has probabilities but no amplitudes.
function amplitude(a, b) {
  if (a == null) return "—";
  return fmt(a) + (fmt(b) ? (b > 0 ? "+" : "") + fmt(b) + "i" : "");
}
function Inspector({ states, vectors }) {
  const [view, setView] = useState("sphere"),
    [index, choose] = useState(0);
  const n = states[0].bits.length,
    q = Math.min(index, n - 1);
  const vector = vectors?.[q] ?? bloch(states, q),
    purity = (1 + vector.reduce((sum, x) => sum + x * x, 0)) / 2;
  return (
    <Tabs.Root className="inspector panel" value={view} onValueChange={setView}>
      <div className="panelhead row">
        <Tabs.List aria-label="State views">
          <Tabs.Trigger value="sphere">Bloch sphere</Tabs.Trigger>
          <Tabs.Trigger value="vector">State vector</Tabs.Trigger>
        </Tabs.List>
        {view === "sphere" && (
          <Choice
            className="right small"
            id="qubit"
            label="Qubit"
            options={range(n).map((q) => [q, "q" + q])}
            value={q}
            onChange={(i) => choose(+i)}
          />
        )}
      </div>
      <Tabs.Content value="sphere">
        <div id="sphere">
          <Tip text="Drag to rotate · Double-click to reset">
            <div className="spherical">
              <Globe vector={vector} />
            </div>
          </Tip>
          <div className="coords">
            <strong>
              <i />
              {purity > 0.99999 ? "Pure" : "Mixed"} state
            </strong>
            {vector.map((x, i) => (
              <div key={i}>
                <span>{"XYZ"[i]}</span>
                <code>{x.toFixed(3)}</code>
              </div>
            ))}
            <div>
              Purity<code>{purity.toFixed(3)}</code>
            </div>
          </div>
        </div>
      </Tabs.Content>
      <Tabs.Content value="vector" className="scroll vector">
        <table>
          <thead>
            <tr>
              <th>Basis</th>
              <th>Amplitude</th>
              <th>Probability</th>
            </tr>
          </thead>
          <tbody>
            {states.slice(0, 512).map(({ bits, a, b, p }) => (
              <tr key={bits}>
                <td>|{bits}⟩</td>
                <td>{amplitude(a, b)}</td>
                <td>{fmt(p * 100)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tabs.Content>
    </Tabs.Root>
  );
}
function Chart({ states, measure }) {
  const values = states.map((s, i) =>
    measure ? measure.counts[i] / measure.shots : s.p,
  );
  const peak = Math.max(...values);
  const unit = peak > 0.6 ? 0.2 : peak > 0.3 ? 0.1 : peak > 0.15 ? 0.05 : 0.025;
  const max = peak > 0.6 ? 1 : unit * (Math.ceil(peak / unit - 1e-8) + 1);
  const rows = Math.round(max / unit);
  return (
    <div className="scroll plot">
      <div
        id="chart"
        style={{ minWidth: states.length * (states.length > 8 ? 66 : 33) }}
      >
        {range(rows + 1).map((i) => (
          <div
            className="tick"
            key={i}
            style={{ bottom: (i / rows) * 100 + "%" }}
          >
            <span>{fmt(i * unit * 100)}%</span>
          </div>
        ))}
        {states.map(({ bits }, i) => (
          <Tip
            key={bits}
            text={
              "|" +
              bits +
              "⟩ · " +
              (measure ? measure.counts[i] + " counts · " : "") +
              fmt(values[i] * 100) +
              "%"
            }
          >
            <div className="column" tabIndex={0}>
              <div
                className={"bar " + (!values[i] ? "zero" : "")}
                style={{ height: (values[i] / max) * 100 + "%" }}
              >
                {values[i] > 0 && <b>{+(values[i] * 100).toFixed(1)}%</b>}
              </div>
              <span>|{bits}⟩</span>
            </div>
          </Tip>
        ))}
      </div>
    </div>
  );
}
export function Results({
  vectors,
  states,
  sample,
  sampled,
  mode,
  run,
  shots,
}) {
  const measure = sampled && sample;
  function download() {
    const a = document.createElement("a");
    a.href =
      "data:text/csv;charset=utf-8," +
      encodeURIComponent(
        "basis,real,imaginary,probability,count\n" +
          states
            .map(({ bits, a, b, p }, i) =>
              [bits, a, b, p, sample?.counts[i] ?? ""].join(","),
            )
            .join("\n"),
      );
    a.download = "state.csv";
    a.click();
  }
  return (
    <div className="results">
      <section className="panel">
        <div className="panelhead row">
          <ChartColumn />
          <strong>Probabilities</strong>
          <Choice
            id="mode"
            className="right small"
            label="Probability display"
            value={measure ? "shots" : "exact"}
            options={[
              ["exact", "Exact"],
              [
                "shots",
                sample
                  ? number(sample.shots) + " shots"
                  : "Run " + number(shots) + " shots",
              ],
            ]}
            onChange={(v) =>
              v === "shots" && !sample ? run() : mode(v === "shots")
            }
          />
          <Tool label="Download CSV" icon={Download} onClick={download} />
        </div>
        <Chart states={states.slice(0, 512)} measure={measure} />
      </section>
      <Inspector vectors={vectors} states={states} />
    </div>
  );
}
