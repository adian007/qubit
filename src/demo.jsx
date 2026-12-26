import { useEffect, useState } from "react";

// A Bell pair worked through in three steps. The values are exact, so the
// landing page needs no simulation request.
const steps = [
  {
    label: "Start",
    note: "Both qubits begin in |0⟩.",
    p: [1, 0, 0, 0],
  },
  {
    label: "H",
    note: "H puts q0 into an equal superposition.",
    p: [0.5, 0, 0.5, 0],
  },
  {
    label: "CNOT",
    note: "CNOT entangles the pair: the bits now always match.",
    p: [0.5, 0, 0, 0.5],
  },
];

export function Demo() {
  const [step, setStep] = useState(2),
    [playing, play] = useState(
      () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setStep((step + 1) % steps.length), 2200);
    return () => clearTimeout(timer);
  }, [step, playing]);
  const { note, p } = steps[step];
  return (
    <div className="demo">
      <div className="demosteps" role="group" aria-label="Bell pair steps">
        {steps.map(({ label }, i) => (
          <button
            key={label}
            aria-pressed={i === step}
            onClick={() => {
              play(false);
              setStep(i);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 360 124" className="democircuit" aria-hidden="true">
        <path className="wireline" d="M52 34H340M52 92H340" />
        <text x="8" y="39">
          q0 |0⟩
        </text>
        <text x="8" y="97">
          q1 |0⟩
        </text>
        <g className={"op h " + (step >= 1 ? "on" : "")}>
          <rect x="114" y="14" width="40" height="40" rx="8" />
          <text x="134" y="40">
            H
          </text>
        </g>
        <g className={"op c " + (step >= 2 ? "on" : "")}>
          <path d="M240 34V107" />
          <circle className="dot" cx="240" cy="34" r="7" />
          <circle cx="240" cy="92" r="15" />
          <path d="M225 92h30" />
        </g>
      </svg>
      <div className="demobars">
        {["00", "01", "10", "11"].map((bits, i) => (
          <div key={bits}>
            <span>|{bits}⟩</span>
            <i>
              <b style={{ width: p[i] * 100 + "%" }} />
            </i>
            <span>{p[i] * 100}%</span>
          </div>
        ))}
      </div>
      <p aria-live={playing ? "off" : "polite"}>{note}</p>
    </div>
  );
}
