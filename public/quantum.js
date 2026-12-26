export const presets = [
  {
    name: "GHZ state",
    n: 3,
    gates: [
      ["H", 0, 0],
      ["CX", 1, 0, 1],
      ["CX", 2, 1, 2],
    ],
    description: "Entangle three qubits. Only 000 and 111 can appear.",
  },
  {
    name: "Bell pair",
    n: 2,
    gates: [
      ["H", 0, 0],
      ["CX", 1, 0, 1],
    ],
    description: "Create a pair of qubits with perfectly correlated outcomes.",
  },
  {
    name: "Uniform superposition",
    n: 3,
    gates: [0, 1, 2].map((r) => ["H", 0, r]),
    description: "Give all eight basis states the same probability.",
  },
  {
    name: "Phase kickback",
    n: 2,
    gates: [
      ["X", 0, 1],
      ["H", 1, 0],
      ["H", 1, 1],
      ["CX", 2, 0, 1],
      ["H", 3, 0],
    ],
    description:
      "Watch the target’s phase flip the control after a final Hadamard.",
  },
  {
    name: "Quarter turn",
    n: 1,
    gates: [
      ["H", 0, 0],
      ["S", 1, 0],
    ],
    description: "Rotate the Bloch vector from the X axis onto the Y axis.",
  },
  {
    name: "Two Bell pairs",
    n: 4,
    gates: [
      ["H", 0, 0],
      ["H", 0, 2],
      ["CX", 1, 0, 1],
      ["CX", 1, 2, 3],
    ],
    description: "Measure two independent entangled pairs in parallel.",
  },
];
export const names = {
  H: "Hadamard",
  X: "Pauli X",
  Y: "Pauli Y",
  Z: "Pauli Z",
  S: "Phase π/2",
  T: "Phase π/4",
  CX: "Controlled X",
  CZ: "Controlled Z",
  SWAP: "Swap",
};
export const descriptions = [
  "Maps |0⟩ and |1⟩ to the plus and minus states. Apply twice to undo.",
  "Exchanges the amplitudes of |0⟩ and |1⟩.",
  "Maps |0⟩ to i|1⟩ and |1⟩ to −i|0⟩.",
  "Negates the amplitude of |1⟩.",
  "Multiplies the amplitude of |1⟩ by i.",
  "Adds π/4 radians to the phase of |1⟩.",
  "Flips the target bit when the control is 1.",
  "Negates the amplitude where both bits are 1.",
  "Exchanges the states of the two selected qubits.",
];
export const color = (g) =>
  g === "H"
    ? "h"
    : "XYZ".includes(g)
      ? "p"
      : "ST".includes(g)
        ? "s"
        : g === "SWAP"
          ? "w"
          : "c";
// Partial trace over the other wires, expressed in Pauli coordinates.
export function bloch(states, q) {
  const bit = 1 << (states[0].bits.length - q - 1);
  let x = 0,
    y = 0,
    z = 0;
  states.forEach(({ a, b, p }, i) => {
    if (i & bit) return;
    const other = states[i | bit];
    x += 2 * (a * other.a + b * other.b);
    y += 2 * (a * other.b - b * other.a);
    z += p - other.p;
  });
  return [x, y, z].map((v) => (Math.abs(v) < 1e-10 ? 0 : v));
}
import { extra } from "./gates.js";
Object.assign(names, extra);
descriptions.push(
  ...Object.entries(extra).map(
    ([g, title]) =>
      title +
      ([
        "RX",
        "RY",
        "RZ",
        "P",
        "CP",
        "CRX",
        "CRY",
        "CRZ",
        "RXX",
        "RYY",
        "RZZ",
      ].includes(g)
        ? " by the selected angle in radians."
        : g === "U" || g === "CU"
          ? " with θ, φ and λ in radians."
          : "."),
  ),
);
