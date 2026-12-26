"""Compare each fixed unitary operation with the two exported Qiskit forms."""
import json
import subprocess

import numpy as np
from qiskit import qasm3
from qiskit.quantum_info import Operator

cases = subprocess.check_output(["node", "--input-type=module", "-e", """
import {gateset,arity,multi} from './public/gates.js'
import {generate} from './public/code.js'
import {unitary} from './engine.js'
console.log(JSON.stringify([...gateset].filter(g=>!['IFX','IFZ','RESET','M'].includes(g)).map(g=>{
 const c={n:2,gates:[[g,0,0,...(multi(g)?[1]:arity(g)?[null]:[]),...[.72,.48,.91].slice(0,arity(g))]]}
 return [g,generate(c,true),unitary(c),generate(c)]
})))
"""])
for gate, program, matrix, source in json.loads(cases):
    scope = {}
    exec(program, scope)
    actual = np.array(matrix, dtype=float).view(complex).T
    for circuit in (scope["qc"], qasm3.loads(source)):
        np.testing.assert_allclose(actual, Operator(circuit.reverse_bits()).data,
                                   atol=1e-12, err_msg=gate)
print(f"Verified {len(json.loads(cases))} gates against Qiskit and QASM 3.")
