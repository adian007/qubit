import { useRef } from "react";
import { Gauge } from "lucide-react";
import { names, color } from "../public/quantum";
import { range, Tip } from "./ui";

export const depth = ({ gates }) => Math.max(0, ...gates.map((g) => g[1] + 1));
export const snapshot = ({ n, gates }) => JSON.stringify([n, gates]);
export const covers = ([, column, a, b], c, r) =>
  c === column && r >= Math.min(a, b ?? a) && r <= Math.max(a, b ?? a);
// First free column after everything already on wire r.
export const measureColumn = (gates, r) =>
  Math.max(-1, ...gates.filter((g) => covers(g, g[1], r)).map((g) => g[1])) + 1;
const measured = (gates, r) => {
  const column = measureColumn(gates, r) - 1;
  return gates.some((g) => g[0] === "M" && g[1] === column && g[2] === r);
};
export function WireGrid({
  circuit,
  step,
  inspect,
  place,
  first,
  selected,
  move,
  zoom,
  measure,
}) {
  const pan = useRef(null);
  const cols = Math.min(512, Math.max(12, depth(circuit) + 2));

  const { gates, n } = circuit;
  return (
    <div
      className="scroll canvas"
      onPointerDown={(e) => {
        if (e.shiftKey || e.button === 1) {
          e.preventDefault();
          pan.current = [
            e.clientX,
            e.clientY,
            e.currentTarget.scrollLeft,
            e.currentTarget.scrollTop,
          ];
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }}
      onPointerUp={() => (pan.current = null)}
      onPointerCancel={() => (pan.current = null)}
      onPointerMove={(e) => {
        if (pan.current) {
          const [x, y, left, top] = pan.current;
          e.currentTarget.scrollTo(left + x - e.clientX, top + y - e.clientY);
        }
      }}
    >
      <div
        id="grid"
        style={{ "--cols": cols, minWidth: cols * 51 + 145, zoom }}
      >
        <div className="wire ruler">
          <span />
          <span />
          {range(cols).map((c) => (
            <button
              key={c}
              disabled={c >= depth(circuit)}
              className={c + 1 === step ? "now" : ""}
              aria-label={"Inspect step " + (c + 1)}
              onClick={() => inspect(c + 1)}
            >
              {c + 1}
            </button>
          ))}
        </div>
        {range(n).map((r) => (
          <div className="wire" key={r}>
            <span>
              q<sub>{r}</sub>
            </span>
            <span> |0⟩</span>
            {range(cols).map((c) => {
              const op = gates.find((g) => covers(g, c, r));
              const [g, , a, t, ...args] = op || [];
              const preview = first?.c === c && first.r === r;
              const label =
                (g
                  ? "Remove " + names[g]
                  : selected
                    ? "Place " + names[selected]
                    : "Empty") +
                " · q" +
                r +
                " column " +
                (c + 1);
              return (
                <button
                  key={c}
                  aria-label={label}
                  className={
                    "cell " +
                    (g && c >= step ? "faded " : "") +
                    (first?.c === c ? "aim " : "") +
                    (c + 1 === step ? "cursor " : "") +
                    (g ? "filled" : "")
                  }
                  onDragOver={(e) => {
                    e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const moving = e.dataTransfer.getData("application/move");
                    if (moving) return move(+moving, c, r);
                    const gate = e.dataTransfer.getData("application/qubit");
                    if (!g && Object.hasOwn(names, gate)) place(c, r, gate);
                  }}
                  draggable={!!g}
                  onDragStart={(e) => {
                    if (g)
                      e.dataTransfer.setData(
                        "application/move",
                        String(gates.indexOf(op)),
                      );
                  }}
                  title={
                    label +
                    (args.length
                      ? " (" + args.map((x) => +x.toFixed(4)).join(", ") + ")"
                      : "")
                  }
                  onClick={(e) => !e.shiftKey && place(c, r)}
                >
                  {preview ? (
                    <span className="control" />
                  ) : g ? (
                    t == null ? (
                      <span className={"gate " + color(g)}>{g}</span>
                    ) : (
                      <>
                        {r === Math.min(a, t) && (
                          <span
                            className={"connector " + color(g)}
                            style={{ height: Math.abs(a - t) * 100 + "%" }}
                          />
                        )}
                        {(r === a || r === t) &&
                          (g === "SWAP" ? (
                            <span className="swap">×</span>
                          ) : r === t && g !== "CX" && g !== "CZ" ? (
                            <span className="gate c">
                              {g.startsWith("IF") ? g : g.slice(1)}
                            </span>
                          ) : r === t && g === "CX" ? (
                            <span className="target" />
                          ) : (
                            <span className="control" />
                          ))}
                      </>
                    )
                  ) : null}
                </button>
              );
            })}
            <Tip text={"Measure q" + r + " at the end of the wire"}>
              <button
                className="meter"
                aria-label={"Measure q" + r}
                disabled={measured(gates, r)}
                onClick={() => measure(r)}
              >
                <Gauge />
              </button>
            </Tip>
          </div>
        ))}
      </div>
    </div>
  );
}
