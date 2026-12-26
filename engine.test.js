import test from "node:test";
import assert from "node:assert/strict";
import { run } from "./engine.js";
test("GHZ measurements", () => {
  const s = run({
    n: 3,
    gates: [
      ["H", 0, 0],
      ["CX", 1, 0, 1],
      ["CX", 2, 1, 2],
    ],
    shots: 1024,
  });
  assert.ok([0, 7].every((i) => Math.abs(s[i].p - 0.5) < 1e-12));
  assert.equal(s[0].count + s[7].count, 1024);
});
test("phase and interference", () => {
  const s = run({
    n: 2,
    gates: [
      ["H", 0, 0],
      ["Z", 1, 0],
      ["H", 2, 0],
      ["SWAP", 3, 1, 0],
      ["S", 4, 1],
    ],
  });
  assert.ok(Math.abs(s[1].b - 1) < 1e-12);
});
test("reject overlapping gates", () =>
  assert.throws(() =>
    run({
      n: 3,
      gates: [
        ["CX", 1, 0, 2],
        ["H", 1, 1],
      ],
    }),
  ));
