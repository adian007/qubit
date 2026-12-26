export const extra = {
  I: "Identity",
  SDG: "Inverse S",
  TDG: "Inverse T",
  SX: "Square root of X",
  SXDG: "Inverse square root of X",
  RX: "Rotate X",
  RY: "Rotate Y",
  RZ: "Rotate Z",
  P: "Phase shift",
  U: "Euler rotation",
  CY: "Controlled Y",
  CH: "Controlled H",
  CS: "Controlled S",
  CSDG: "Controlled inverse S",
  CSX: "Controlled square root of X",
  CP: "Controlled phase",
  CRX: "Controlled RX",
  CRY: "Controlled RY",
  CRZ: "Controlled RZ",
  CU: "Controlled Euler rotation",
  ISWAP: "Imaginary swap",
  RXX: "XX interaction",
  RYY: "YY interaction",
  RZZ: "ZZ interaction",
  M: "Measure to matching classical bit",
  RESET: "Reset to zero",
  IFX: "X if the selected classical bit is one",
  IFZ: "Z if the selected classical bit is one",
};
export const multi = (g) =>
  g.startsWith("C") ||
  ["SWAP", "ISWAP", "RXX", "RYY", "RZZ", "IFX", "IFZ"].includes(g);
export const arity = (g) =>
  g === "U" || g === "CU"
    ? 3
    : [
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
      ? 1
      : 0;
export const gateset = new Set([
  "H",
  "X",
  "Y",
  "Z",
  "S",
  "T",
  "CX",
  "CZ",
  "SWAP",
  ...Object.keys(extra),
]);
export function validate({ n, gates, shots = 0, noise = "ideal", rate = 0 }) {
  const int = (v, m) => Number.isInteger(v) && v >= 0 && v < m;
  if (
    !int(n, 21) ||
    n === 0 ||
    !int(shots, 100001) ||
    !Array.isArray(gates) ||
    gates.length > 512 ||
    !["ideal", "readout", "depolarizing"].includes(noise) ||
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate > 1
  )
    throw Error("Invalid circuit size, shots or noise settings.");
  const slots = new Set();
  let measurements = 0;
  for (const op of gates) {
    if (!Array.isArray(op)) throw Error("Invalid gate");
    const [g, c, a, b, ...args] = op;
    if (
      !gateset.has(g) ||
      !int(c, 512) ||
      !int(a, n) ||
      op.length !== (arity(g) ? 4 + arity(g) : multi(g) ? 4 : 3) ||
      args.some((x) => !Number.isFinite(x) || Math.abs(x) > 1e6) ||
      (multi(g) ? !int(b, n) || (a === b && !g.startsWith("IF")) : b != null)
    )
      throw Error("Check gate type, wire indices and angles.");
    if (["M", "RESET"].includes(g)) measurements++;
    for (let j = Math.min(a, b ?? a); j <= Math.max(a, b ?? a); j++) {
      if (slots.has(c * 20 + j))
        throw Error("Gates overlap in column " + (c + 1));
      slots.add(c * 20 + j);
    }
  }
  if (
    measurements > 9 ||
    n + measurements > 21 ||
    2 ** (n + measurements) * gates.length > 160000000
  )
    throw Error(
      "Simulation budget exceeded. Reduce qubits, operations or measurements.",
    );
}
