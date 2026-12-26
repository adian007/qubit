import { parentPort } from "node:worker_threads";
import { simulate, unitary } from "./engine.js";
parentPort.on("message", ({ input, method }) => {
  try {
    parentPort.postMessage({
      result: (method === "unitary" ? unitary : simulate)(input),
    });
  } catch (e) {
    parentPort.postMessage({ error: e.message });
  }
});
