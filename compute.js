import { Worker } from "node:worker_threads";
const queue = [];
let active = 0;
function drain() {
  if (!queue.length || active >= 2) return;
  const { job, resolve, reject } = queue.shift();
  const worker = new Worker(new URL("worker.js", import.meta.url));
  active++;
  const timer = setTimeout(
    () => finish({ error: "Simulation timed out." }),
    20000,
  );
  let done = false;
  function finish({ result, error }) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    worker.terminate();
    active--;
    drain();
    if (error) reject(Object.assign(Error(error), { status: 400 }));
    else resolve(result);
  }
  worker.once("message", finish);
  worker.once("error", (e) => finish({ error: e.message }));
  worker.postMessage(job);
}
export function compute(input, method) {
  if (queue.length >= 20)
    throw Object.assign(Error("Queue full. Try again shortly."), {
      status: 503,
    });
  return new Promise((resolve, reject) => {
    queue.push({ job: { input, method }, resolve, reject });
    drain();
  });
}
