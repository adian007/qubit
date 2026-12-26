import { useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { presets } from "../public/quantum";
import { Form } from "./ui";
const lessons = [
  [
    presets[1],
    String.raw`(|00\rangle + |11\rangle)/\sqrt{2}`,
    "What is the probability of 11?",
    "0.5",
    "Square the magnitude of its amplitude.",
  ],
  [
    {
      name: "Interference",
      n: 1,
      gates: [
        ["H", 0, 0],
        ["Z", 1, 0],
        ["H", 2, 0],
      ],
    },
    String.raw`HZH|0\rangle=|1\rangle`,
    "What is the probability of 1?",
    "1",
    "Z flips the relative phase before the second Hadamard.",
  ],
  [
    {
      name: "Teleportation",
      n: 3,
      gates: [
        ["X", 0, 0],
        ["H", 0, 1],
        ["CX", 1, 1, 2],
        ["CX", 2, 0, 1],
        ["H", 3, 0],
        ["M", 4, 0],
        ["M", 4, 1],
        ["IFX", 5, 1, 2],
        ["IFZ", 6, 0, 2],
      ],
    },
    String.raw`|\psi\rangle_0\rightarrow|\psi\rangle_2`,
    "The input is |1⟩. What is the probability q2 measures 1?",
    "1",
    "The two measurement bits control X and Z corrections on q2.",
  ],
  [
    {
      name: "Quantum walk",
      n: 2,
      gates: [
        ["H", 0, 0],
        ["CX", 1, 0, 1],
        ["H", 2, 0],
        ["CX", 3, 0, 1],
      ],
    },
    String.raw`[CX(H\otimes I)]^2|00\rangle`,
    "For this two-site walk, what is the probability of 00?",
    "0.25",
    "H tosses the coin on q0. CX conditionally changes site q1. Four outcomes have equal probability.",
  ],
];
export function Learn({ api, open }) {
  const [idx, select] = useState(0),
    [answer, set] = useState(""),
    [data, result] = useState(null);
  const [circuit, expression, question, solution, hint] = lessons[idx];
  return (
    <div className="page lesson">
      <h1>Quantum lab</h1>
      <div className="labrow">
        {lessons.map(([c], i) => (
          <button
            key={i}
            disabled={idx === i}
            onClick={() => {
              select(i);
              set("");
              result(null);
            }}
          >
            {c.name}
          </button>
        ))}
      </div>
      <section key={idx}>
        <h2>{circuit.name}</h2>
        <div
          dangerouslySetInnerHTML={{
            __html: katex.renderToString(expression, { displayMode: true }),
          }}
        />
        <Form
          submit="Check and simulate"
          action={async ({ value }) => {
            const rows = await api("run", circuit);
            result(rows);
            set((+value === +solution ? "Correct. " : "Try again. ") + hint);
          }}
        >
          <label>
            {question}
            <input
              name="value"
              required
              type="number"
              step="any"
              min="0"
              max="1"
              placeholder="0 to 1"
            />
          </label>
        </Form>
        {data && (
          <>
            <p>{answer}</p>
            <pre>
              {data
                .filter((s) => s.p > 1e-10)
                .map((s) => s.bits + "   " + (s.p * 100).toFixed(2) + "%")
                .join("\n")}
            </pre>
          </>
        )}
        <button onClick={() => open(circuit)}>Open in composer</button>
      </section>
      <h2>Simulation API</h2>
      <p>
        Use a simulation key from Settings. POST a JSON circuit to /api/run.
        Each gate specifies a symbol, zero-based column and wire, optional
        target and angles in radians. For a single-wire angle use null as the
        target. Exact runs use zero shots. A positive shot count writes to
        account history. Limit 180 requests per minute per network peer.
      </p>
      <pre>{`curl ${location.origin}/api/run \\
  -H "Authorization: Bearer $QUBIT_KEY" \\
  -H 'Content-Type: application/json' \\
  -d '{"n":2,"gates":[["H",0,0],["CX",1,0,1]],"shots":128,"detail":true}'`}</pre>
      <p>
        Detailed responses return states, Bloch vectors, classical probabilities
        and coverage. POST /api/unitary accepts up to five qubits and returns
        columns with alternating real and imaginary values. Hosted previews
        additionally require owner authentication. Use the SDK against your own
        deployment.
      </p>
      <a className="textlink" download href="/qubit_sdk.py">
        Download Python SDK
      </a>
    </div>
  );
}
