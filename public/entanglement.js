// The real block representation of a 4x4 Hermitian matrix repeats each
// eigenvalue twice. Jacobi rotations diagonalize this small symmetric matrix.
function eigenvalues(a) {
  for (let iter = 0; iter < 400; iter++) {
    let p = 0,
      q = 1;
    for (let i = 0; i < 8; i++)
      for (let j = i + 1; j < 8; j++)
        if (Math.abs(a[i][j]) > Math.abs(a[p][q])) {
          p = i;
          q = j;
        }
    const off = a[p][q];
    if (Math.abs(off) < 1e-13) break;
    const angle = 0.5 * Math.atan2(2 * off, a[q][q] - a[p][p]);
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const x = a[p][p],
      y = a[q][q];
    a[p][p] = c * c * x + s * s * y - 2 * c * s * off;
    a[q][q] = s * s * x + c * c * y + 2 * c * s * off;
    a[p][q] = a[q][p] = 0;
    for (let k = 0; k < 8; k++) {
      if (k === p || k === q) continue;
      const u = a[k][p],
        v = a[k][q];
      a[k][p] = a[p][k] = c * u - s * v;
      a[k][q] = a[q][k] = s * u + c * v;
    }
  }
  return a.map((row, i) => row[i]);
}
// Sum negative eigenvalue magnitudes of the two-wire partial transpose.
export function negativity(states, i, j) {
  const n = states[0].bits.length;
  if (states.length !== 2 ** n || states[0].a === null || i === j)
    throw Error("A full pure state is required");
  const a = 1 << (n - 1 - i),
    b = 1 << (n - 1 - j);
  const m = Array.from({ length: 8 }, () => Array(8).fill(0));
  for (let k = 0; k < states.length; k++) {
    if (k & (a | b)) continue;
    const slice = [states[k], states[k | b], states[k | a], states[k | a | b]];
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        const x = slice[(r & 2) | (c & 1)],
          y = slice[(c & 2) | (r & 1)];
        const re = x.a * y.a + x.b * y.b,
          im = x.b * y.a - x.a * y.b;
        m[r][c] += re;
        m[r + 4][c + 4] += re;
        m[r + 4][c] += im;
        m[r][c + 4] -= im;
      }
  }
  const value = eigenvalues(m).reduce((sum, x) => sum - Math.min(0, x), 0) / 2;
  return value < 1e-10 ? 0 : value;
}
