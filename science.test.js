import test from "node:test";
import assert from "node:assert/strict";
import { generate, parseQasm } from "./public/code.js";
import { arity, gateset, multi } from "./public/gates.js";
import { simulate, unitary } from "./engine.js";
test("all operations round-trip with normalized probabilities", () => {
  for (const g of gateset) {
    const gate = [
      g,
      2,
      0,
      ...(multi(g) ? [1] : arity(g) ? [null] : []),
      ...Array(arity(g)).fill(0.74),
    ];
    const c = { n: 2, gates: [["H", 0, 0], ["S", 1, 0], gate] };
    assert.deepEqual(parseQasm(generate(c)), c, g);
    const data = simulate(c);
    assert.ok(Math.abs(data.coverage - 1) < 1e-10, g);
  }
});
test("angles, shot noise and matrix ordering", () => {
  const c = parseQasm("OPENQASM 3;qubit[1] q;rx(pi/2) q[0];rx(pi/2) q[0];");
  const r = simulate({ ...c, shots: 128, noise: "readout", rate: 1 });
  assert.ok(Math.abs(r.states[1].p - 1) < 1e-10);
  assert.equal(r.states[0].count, 128);
  assert.ok(Math.abs(unitary(c)[0][3] + 1) < 1e-10);
  assert.throws(() => parseQasm("qreg q[1];rx(foo) q[0];"));
});
test("teleportation via two classical bits preserves the input Bloch vector", () => {
  const c = {
    n: 3,
    gates: [
      ["RY", 0, 0, null, 0.82],
      ["H", 0, 1],
      ["CX", 1, 1, 2],
      ["CX", 2, 0, 1],
      ["H", 3, 0],
      ["M", 4, 0],
      ["M", 4, 1],
      ["IFX", 5, 1, 2],
      ["IFZ", 6, 0, 2],
    ],
  };
  const r = simulate(c);
  assert.ok(Math.abs(r.vectors[2][0] - Math.sin(0.82)) < 1e-10);
  assert.ok(Math.abs(r.vectors[2][2] - Math.cos(0.82)) < 1e-10);
  assert.equal(Object.keys(r.classical).length, 4);
});
test("20 qubit GHZ in bounded memory", () => {
  const gates = [
    ["H", 0, 0],
    ...Array.from({ length: 19 }, (_, r) => ["CX", r + 1, r, r + 1]),
  ];
  const r = simulate({ n: 20, gates, shots: 8192 });
  assert.equal(r.states.length, 2);
  assert.equal(r.states[1].bits, "1".repeat(20));
  assert.equal(r.states[0].count + r.states[1].count, 8192);
});
import { negativity } from "./public/entanglement.js";
test("pair negativity distinguishes entanglement from classical correlation", () => {
  const bell = [
    ["H", 0, 0],
    ["CX", 1, 0, 1],
    ["S", 2, 1],
  ];
  const states = (gates) => simulate({ n: 3, gates }).states;
  assert.ok(Math.abs(negativity(states(bell), 0, 1) - 0.5) < 1e-10);
  assert.equal(negativity(states(bell), 1, 2), 0);
  assert.equal(negativity(states([...bell, ["CX", 3, 1, 2]]), 0, 1), 0);
});
