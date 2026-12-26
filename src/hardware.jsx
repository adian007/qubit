import { generate } from "../public/code";
import { download } from "./lab";
export function runtimeScript(circuit, shots) {
  return (
    generate(circuit, true) +
    `
# Qubit IBM Runtime client. Runs locally unless --submit is given.
import os, argparse
from qiskit import ClassicalRegister
from qiskit.transpiler import generate_preset_pass_manager
from qiskit_ibm_runtime import QiskitRuntimeService, SamplerV2
from qiskit_aer import AerSimulator

parser = argparse.ArgumentParser()
parser.add_argument('--backend', help='IBM backend name')
parser.add_argument('--submit', action='store_true', help='Submit one hardware job. May consume credits.')
parser.add_argument('--job', help='Retrieve an existing job without submitting')
args = parser.parse_args()
result_bits = ClassicalRegister(qc.num_qubits, 'output')
qc.add_register(result_bits)
qc.measure(qc.qubits, list(result_bits)[::-1])
if args.submit or args.job:
    service = QiskitRuntimeService(channel="ibm_quantum_platform", token=os.environ['IBM_QUANTUM_TOKEN'], instance=os.environ['IBM_QUANTUM_INSTANCE'])
if args.job:
    job = service.job(args.job)
else:
    if args.submit and not args.backend:
        parser.error('Specify --backend for hardware submission')
    backend = service.backend(args.backend) if args.submit else AerSimulator()
    compiled = generate_preset_pass_manager(optimization_level=1, backend=backend).run(qc)
    print('Backend:', backend.name, 'compiled depth:', compiled.depth())
    job = SamplerV2(mode=backend).run([compiled], shots=${Number(shots)})
    print('Job ID:', job.job_id(), flush=True)
print(job.result()[0].data.output.get_counts())
`
  );
}
export function Hardware({ circuit, shots }) {
  return (
    <>
      <p>
        Download a Python runner for this circuit and {shots.toLocaleString()}{" "}
        shots. Credentials stay on your computer. The simulator’s noise settings
        are not exported.
      </p>
      <button
        className="primary"
        onClick={() => download("qubit_job.py", runtimeScript(circuit, shots))}
      >
        Download Runtime job
      </button>
      <h3>Verify with Aer</h3>
      <pre>
        pip install qiskit-ibm-runtime qiskit-aer{"\n"}python qubit_job.py
      </pre>
      <h3>Submit to IBM</h3>
      <p>
        Set IBM_QUANTUM_TOKEN and IBM_QUANTUM_INSTANCE locally. Replace NAME
        with an available backend. Submission may consume credits. Dynamic
        circuits require a compatible backend.
      </p>
      <pre>python qubit_job.py --submit --backend NAME</pre>
      <p>
        Retrieve a job later with <code>--job ID</code>.
      </p>
    </>
  );
}
