import { validate, multi, arity } from "./gates.js";
const native = { I: "id", U: "U" };
const defs = {
  ISWAP: "gate iswap a,b { s a; s b; h a; cx a,b; cx b,a; h b; }",
  SXDG: "gate sxdg a { x a; sx a; }",
  CS: "gate cs a,b { ctrl @ s a,b; }",
  CSDG: "gate csdg a,b { ctrl @ inv @ s a,b; }",
  CSX: "gate csx a,b { ctrl @ sx a,b; }",
  RXX: "gate rxx(t) a,b { h a; h b; cx a,b; rz(t) b; cx a,b; h a; h b; }",
  RYY: "gate ryy(t) a,b { rx(pi/2) a; rx(pi/2) b; cx a,b; rz(t) b; cx a,b; rx(-pi/2) a; rx(-pi/2) b; }",
  RZZ: "gate rzz(t) a,b { cx a,b; rz(t) b; cx a,b; }",
};
export function generate({ n, gates }, python = false) {
  const lines = python
    ? [
        "from qiskit import QuantumCircuit",
        "qc = QuantumCircuit(" + n + ", " + n + ")",
      ]
    : [
        "OPENQASM 3.0;",
        'include "stdgates.inc";',
        ...Object.entries(defs)
          .filter(([g]) => gates.some((a) => a[0] === g))
          .map(([, d]) => d),
        "qubit[" + n + "] q;",
        "bit[" + n + "] c;",
      ];
  for (const [g, col, r, t, ...args] of [...gates].sort(
    (a, b) => a[1] - b[1],
  )) {
    const op = native[g] || g.toLowerCase(),
      params = g === "CU" ? [...args, 0] : args,
      indices = multi(g) ? [r, t] : [r];
    const qubits = indices.map((k) => "q[" + k + "]").join(", ");
    if (python) {
      if (g.startsWith("IF"))
        lines.push(
          "with qc.if_test((qc.clbits[" + r + "], True)):",
          "    qc." + g.slice(2).toLowerCase() + "(" + t + ")",
        );
      else
        lines.push(
          "qc." +
            (g === "M" ? "measure" : op.toLowerCase()) +
            "(" +
            [...params, ...(g === "M" ? [r, r] : indices)].join(", ") +
            ")",
        );
    } else {
      lines.push("// column " + (col + 1));
      if (g === "M") lines.push("c[" + r + "] = measure q[" + r + "];");
      else if (g.startsWith("IF"))
        lines.push(
          "if (c[" + r + "]) " + g.slice(2).toLowerCase() + " q[" + t + "];",
        );
      else
        lines.push(
          op +
            (params.length ? "(" + params.join(", ") + ")" : "") +
            " " +
            qubits +
            ";",
        );
    }
  }
  return lines.join("\n") + "\n";
}
function angle(s) {
  const match = s
    .trim()
    .match(
      /^([+-]?)(?:(\d*\.?\d+(?:e[+-]?\d+)?)\s*\*?\s*)?(pi)?(?:\s*\/\s*(\d*\.?\d+))?$/i,
    );
  if (!match || (!match[2] && !match[3]))
    throw Error("Use radians or a multiple of pi, such as pi/2.");
  return (
    ((match[1] === "-" ? -1 : 1) *
      Number(match[2] || 1) *
      (match[3] ? Math.PI : 1)) /
    Number(match[4] || 1)
  );
}
export function parseQasm(source) {
  if (source.length > 65536) throw Error("Source exceeds 64 KiB.");
  let n,
    col = null,
    last = -1,
    bits = null;
  const gates = [];
  function add(g, a, b, ...args) {
    const c = col ?? last + 1;
    gates.push([
      g,
      c,
      +a,
      ...(b != null ? [+b] : args.length ? [null] : []),
      ...args,
    ]);
    last = Math.max(last, c);
    col = null;
  }
  for (const d of Object.values(defs)) source = source.replace(d, "");
  source = source
    .replace(/^[ \t]*\/\/ column (\d+)\s*$/gm, "@step $1;")
    .replace(/\/\/[^\n]*/g, "");
  for (const stmt of source
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)) {
    let m;
    if (/^(OPENQASM (2|3)(\.0)?|include "(qelib1|stdgates)\.inc")$/.test(stmt))
      continue;
    if ((m = stmt.match(/^@step (\d+)$/))) {
      col = +m[1] - 1;
      continue;
    }
    if ((m = stmt.match(/^(?:qubit\s*\[(\d+)\]\s*q|qreg q\[(\d+)\])$/))) {
      if (n) throw Error("One register q is supported.");
      n = +(m[1] || m[2]);
      continue;
    }
    if ((m = stmt.match(/^(?:bit\s*\[(\d+)\]\s*c|creg c\[(\d+)\])$/))) {
      bits = +(m[1] || m[2]);
      continue;
    }
    if (!n) throw Error("Declare register q first.");
    if (
      (m =
        stmt.match(/^c\[(\d+)\]\s*=\s*measure q\[\1\]$/) ||
        stmt.match(/^measure q\[(\d+)\]\s*->\s*c\[\1\]$/))
    ) {
      add("M", m[1]);
      continue;
    }
    if (stmt === "measure q -> c" || stmt === "c = measure q") {
      if (n > 20) throw Error("Too many wires");
      for (let i = 0; i < n; i++) add("M", i);
      continue;
    }
    if ((m = stmt.match(/^if\s*\(c\[(\d+)\]\)\s*([xz]) q\[(\d+)\]$/))) {
      add("IF" + m[2].toUpperCase(), m[1], m[3]);
      continue;
    }
    m = stmt.match(
      /^(\w+)(?:\(([^)]+)\))?\s+q\[(\d+)\](?:\s*,\s*q\[(\d+)\])?$/,
    );
    if (!m) throw Error("Unsupported instruction: " + stmt.slice(0, 80));
    const g = { id: "I", u3: "U", measure: "M" }[m[1]] || m[1].toUpperCase(),
      args = m[2] ? m[2].split(",").map(angle) : [];
    if (g === "CU" && args.length === 4 && args[3] === 0) args.pop();
    if (arity(g) !== args.length) throw Error("Incorrect angle count for " + g);
    add(g, m[3], m[4], ...args);
  }
  if (bits !== null && bits !== n)
    throw Error("Use one classical bit per qubit.");
  validate({ n, gates });
  return { n, gates };
}
