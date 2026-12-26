import { validate } from "./public/gates.js";
const h = Math.SQRT1_2;
// Row-major complex 2 x 2 gate, interleaved real and imaginary components.
function matrix(g, [theta, phi, lambda]) {
  const c = Math.cos(theta / 2),
    s = Math.sin(theta / 2);
  switch (g) {
    case "H":
      return [h, 0, h, 0, h, 0, -h, 0];
    case "X":
      return [0, 0, 1, 0, 1, 0, 0, 0];
    case "Y":
      return [0, 0, 0, -1, 0, 1, 0, 0];
    case "Z":
      return [1, 0, 0, 0, 0, 0, -1, 0];
    case "S":
    case "SDG":
      return [1, 0, 0, 0, 0, 0, 0, g === "S" ? 1 : -1];
    case "T":
    case "TDG":
      return [1, 0, 0, 0, 0, 0, h, g === "T" ? h : -h];
    case "SX":
    case "SXDG": {
      const d = g === "SX" ? 0.5 : -0.5;
      return [0.5, d, 0.5, -d, 0.5, -d, 0.5, d];
    }
    case "RX":
      return [c, 0, 0, -s, 0, -s, c, 0];
    case "RY":
      return [c, 0, -s, 0, s, 0, c, 0];
    case "RZ":
      return [c, -s, 0, 0, 0, 0, c, s];
    case "P":
      return [1, 0, 0, 0, 0, 0, Math.cos(theta), Math.sin(theta)];
    case "U":
      return [
        c,
        0,
        -s * Math.cos(lambda),
        -s * Math.sin(lambda),
        s * Math.cos(phi),
        s * Math.sin(phi),
        c * Math.cos(phi + lambda),
        c * Math.sin(phi + lambda),
      ];
    default:
      throw Error("Unsupported gate " + g);
  }
}
function pair(v, i, j, [a, b, c, d, e, f, g, h]) {
  const r = v[i],
    s = v[i + 1],
    x = v[j],
    y = v[j + 1];
  v[i] = a * r - b * s + c * x - d * y;
  v[i + 1] = a * s + b * r + c * y + d * x;
  v[j] = e * r - f * s + g * x - h * y;
  v[j + 1] = e * s + f * r + g * y + h * x;
}
function apply(v, g, ctrl, bit, args) {
  if (g === "I") return;
  const swap = g.endsWith("SWAP"),
    interaction = ["RXX", "RYY", "RZZ"].includes(g);
  if (swap || interaction) {
    const p = swap
      ? g === "SWAP"
        ? matrix("X", [])
        : [0, 0, 0, 1, 0, 1, 0, 0]
      : matrix("RX", args);
    const even = g === "RYY" ? matrix("RX", [-args[0]]) : p;
    if (g === "RZZ") {
      const c = Math.cos(args[0] / 2),
        s = Math.sin(args[0] / 2);
      for (let i = 0; i < v.length; i += 2) {
        const b = !!(i & ctrl) === !!(i & bit) ? -s : s,
          r = v[i];
        v[i] = r * c - v[i + 1] * b;
        v[i + 1] = v[i + 1] * c + r * b;
      }
      return;
    }
    for (let i = 0; i < v.length; i += 2)
      if (!(i & (ctrl | bit))) {
        pair(v, i | ctrl, i | bit, p);
        if (!swap) pair(v, i, i | ctrl | bit, even);
      }
    return;
  }
  const controlled = g.startsWith("C"),
    m = matrix(controlled ? g.slice(1) : g, args);
  for (let start = 0; start < v.length; start += bit * 2)
    for (let i = start; i < start + bit; i += 2)
      if (!controlled || i & ctrl) pair(v, i, i + bit, m);
}
function evolve({ n, gates }, basis = 0) {
  const v = new Float64Array(2 << n);
  v[2 * basis] = 1;
  let branches = [{ v, bits: 0 }];
  for (const [g, , r, t, ...params] of [...gates].sort((a, b) => a[1] - b[1])) {
    const ctrl = 1 << (n - r),
      bit = 1 << (n - (t ?? r));
    if (g === "M" || g === "RESET") {
      // Keep unnormalized branches so probabilities add after a measurement.
      branches = branches.flatMap(({ v, bits }) => {
        const one = new Float64Array(v.length);
        for (let i = 0; i < v.length; i += 2)
          if (i & bit) {
            const k = g === "RESET" ? i ^ bit : i;
            one[k] = v[i];
            one[k + 1] = v[i + 1];
            v[i] = v[i + 1] = 0;
          }
        return [
          { v, bits: g === "M" ? bits & ~(bit >> 1) : bits },
          { v: one, bits: g === "M" ? bits | (bit >> 1) : bits },
        ];
      });
    } else
      for (const b of branches) {
        if (g.startsWith("IF")) {
          if (b.bits & (ctrl >> 1)) apply(b.v, g.slice(2), 0, bit, params);
        } else apply(b.v, g, ctrl, bit, params);
      }
  }
  return branches;
}
function vector(branches, bit) {
  let x = 0,
    y = 0,
    z = 0;
  for (const { v } of branches)
    for (let i = 0; i < v.length; i += 2)
      if (!(i & bit)) {
        const a = v[i],
          b = v[i + 1],
          c = v[i + bit],
          d = v[i + bit + 1];
        x += 2 * (a * c + b * d);
        y += 2 * (a * d - b * c);
        z += a * a + b * b - c * c - d * d;
      }
  return [x, y, z].map((x) => (Math.abs(x) < 1e-12 ? 0 : x));
}
export function simulate(input) {
  validate(input);
  const { n, shots = 0, noise = "ideal", rate = 0 } = input;
  const branches = evolve(input),
    N = 1 << n,
    probs = new Float64Array(N),
    counts = new Uint32Array(N),
    classical = {};
  for (const { v, bits } of branches) {
    let weight = 0;
    for (let j = 0; j < N; j++) {
      const p = v[2 * j] ** 2 + v[2 * j + 1] ** 2;
      weight += p;
      probs[j] += p;
    }
    if (weight)
      classical[bits.toString(2).padStart(n, "0")] =
        (classical[bits.toString(2).padStart(n, "0")] || 0) + weight;
  }
  // Noise acts at final measurement. Preserve exact probabilities for comparison.
  if (shots) {
    const cdf = new Float64Array(N);
    for (let j = 0; j < N; j++) cdf[j] = (cdf[j - 1] || 0) + probs[j];
    for (let i = 0; i < shots; i++) {
      const x = Math.random() * cdf[N - 1];
      let lo = 0,
        hi = N - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cdf[mid] > x) hi = mid;
        else lo = mid + 1;
      }
      if (noise === "depolarizing" && Math.random() < rate)
        lo = Math.floor(Math.random() * N);
      if (noise === "readout")
        for (let k = 0; k < n; k++) if (Math.random() < rate) lo ^= 1 << k;
      counts[lo]++;
    }
  }
  const states = [],
    pure = branches.length === 1,
    v = branches[0].v;
  for (let i = 0; i < N; i++) {
    if (n > 9 && !counts[i] && (!probs[i] || states.length >= 512)) continue;
    states.push({
      bits: i.toString(2).padStart(n, "0"),
      a: pure ? v[2 * i] : null,
      b: pure ? v[2 * i + 1] : null,
      p: probs[i],
      count: counts[i],
    });
  }
  return {
    states,
    vectors: Array.from({ length: n }, (_, q) =>
      vector(branches, 1 << (n - q)),
    ),
    classical: pure ? null : classical,
    coverage: states.reduce((v, s) => v + s.p, 0),
  };
}
export const run = (input) => simulate(input).states;
export function unitary(input) {
  validate(input);
  if (
    input.n > 5 ||
    input.gates.some(([g]) => ["M", "RESET", "IFX", "IFZ"].includes(g))
  )
    throw Error(
      "Unitary requires at most five qubits without classical operations.",
    );
  return Array.from({ length: 1 << input.n }, (_, i) =>
    Array.from(evolve(input, i)[0].v),
  );
}
