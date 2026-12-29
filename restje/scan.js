/* restje: reads EAN-13 and EAN-8 barcodes (and UPC-A, which is an EAN-13 with a 0 in front) from a picture.
   Everything happens on the phone; Safari on iPhone has no barcode reader for web apps.

   A line through the picture is turned into the widths of its bars and gaps. Four of those make a digit,
   7 modules wide. A code counts only if its guards, its digits and its check digit are all right. */
const readEAN = (() => {
  const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map((s) => [...s].map(Number));
  const G = L.map((p) => [...p].reverse());
  const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

  function valid(code) {
    if (!/^(\d{8}|\d{13})$/.test(code)) return false;
    let sum = 0;
    for (let i = 0; i < code.length - 1; i++) sum += +code[i] * ((code.length - i) % 2 ? 1 : 3);
    return (10 - sum % 10) % 10 === +code.at(-1);
  }

  /** Where the line crosses from light to dark and back, more exact than a pixel. */
  function edges(v, n) {
    const half = Math.max(8, n >> 5), sum = new Float32Array(n + 1), out = [];
    for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + v[i];
    let dark = false, last = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - half), b = Math.min(n, i + half + 1), d = v[i] - (sum[b] - sum[a]) / (b - a);
      if (dark ? d > 3 : d < -3) { // a little slack, so noise on an even background doesn't count
        let j = i, prev = last;
        // back to where it really crossed the average
        while (j > 1) { const c = Math.max(0, j - 1 - half), e = Math.min(n, j + half), p = v[j - 1] - (sum[e] - sum[c]) / (e - c); if (dark ? p <= 0 : p >= 0) { prev = p; break; } j--; }
        const q = j === i ? d : v[j] - (sum[Math.min(n, j + half + 1)] - sum[Math.max(0, j - half)]) / (Math.min(n, j + half + 1) - Math.max(0, j - half));
        out.push(j - 1 + (q === prev ? 0.5 : Math.min(1, Math.max(0, prev / (prev - q)))));
        dark = !dark;
      }
      last = d;
    }
    return out; // out[0] goes to dark, out[1] to light, and so on
  }

  /** The digit in four widths, or -1. Bars that print too thick or thin are corrected with `bias`. */
  function digit(w, at, darkFirst, bias, sets, limit) {
    let total = 0;
    for (let k = 0; k < 4; k++) total += w[at + k];
    let best = [-1, limit], second = 9;
    sets.forEach((set, s) => set.forEach((p, d) => {
      let err = 0;
      for (let k = 0; k < 4; k++) err += Math.abs((w[at + k] + ((k % 2 === 0) === darkFirst ? -bias : bias)) * 7 / total - p[k]);
      if (err < best[1]) { second = best[1]; best = [s * 10 + d, err]; } else if (err < second) second = err;
    }));
    return second - best[1] < 0.15 ? -1 : best[0];
  }

  function fromWidths(w, start, half) { // half: 6 digits on each side for EAN-13, 4 for EAN-8
    const end = start + half * 8 + 11;
    if (end > w.length) return null;
    let size = 0;
    for (let i = start; i < end; i++) size += w[i];
    const mod = size / (half * 14 + 11), mid = start + 3 + half * 4;
    if (start > 0 && w[start - 1] < mod * 4 || end < w.length && w[end] < mod * 4) return null; // the white space around the code
    const guards = [start, start + 1, start + 2, mid, mid + 1, mid + 2, mid + 3, mid + 4, end - 3, end - 2, end - 1];
    if (guards.some((g) => w[g] < mod * 0.35 || w[g] > mod * 1.9)) return null;
    const bars = guards.filter((g) => (g - start) % 2 === 0), gaps = guards.filter((g) => (g - start) % 2);
    const mean = (list) => list.reduce((s, g) => s + w[g], 0) / list.length;
    const bias = (mean(bars) - mean(gaps)) / 2;
    let left = '', parity = '', right = '';
    for (let i = 0; i < half; i++) {
      const a = digit(w, start + 3 + i * 4, false, bias, half === 6 ? [L, G] : [L], 2.1), b = digit(w, mid + 5 + i * 4, true, bias, [L], 2.1);
      if (a < 0 || b < 0) return null;
      left += a % 10; parity += a > 9 ? 'G' : 'L'; right += b;
    }
    const first = half === 6 ? PARITY.indexOf(parity) : '';
    const code = `${first}${left}${right}`;
    return first !== -1 && valid(code) ? code : null;
  }

  /** Undoes some blur: a phone held close to a package is often a little out of focus. */
  const sharp = new Float32Array(4096);
  function fromBlurred(v, n) {
    for (const [r, k] of [[2, 1.5], [3, 1.5], [4, 2]]) {
      for (let i = 0; i < n; i++) sharp[i] = v[i] + k * (2 * v[i] - v[Math.max(0, i - r)] - v[Math.min(n - 1, i + r)]);
      const code = fromLine(sharp, n);
      if (code) return code;
    }
    return null;
  }

  function fromLine(v, n) {
    const e = edges(v, n);
    if (e.length < 44) return null;
    const w = [];
    for (let i = 1; i < e.length; i++) w.push(e[i] - e[i - 1]);
    const back = [...w].reverse(); // upside down
    for (const [list, odd] of [[w, 0], [back, w.length % 2 ? 0 : 1]]) {
      for (let s = odd; s + 43 <= list.length; s += 2) {
        const code = fromWidths(list, s, 6) || fromWidths(list, s, 4);
        if (code) return code;
      }
    }
    return null;
  }

  /** Counts how many lines read the same code; the caller decides how many are enough. */
  function read({ data, width, height }, votes = {}) {
    const line = new Float32Array(Math.max(width, height));
    const scan = (long, across, stepLong, stepAcross) => {
      for (const slope of [0, 0.12, -0.12, 0.27, -0.27]) {
        const lines = slope ? 13 : 31;
        for (let k = 1; k <= lines; k++) {
          const at = across * k / (lines + 1);
          for (let i = 0; i < long; i++) {
            const y = Math.round(at + (i - long / 2) * slope);
            if (y < 2 || y >= across - 2) { line[i] = i ? line[i - 1] : 255; continue; }
            let sum = 0;
            for (let d = -2; d <= 2; d++) { const p = (i * stepLong + (y + d) * stepAcross) * 4; sum += data[p] * 0.3 + data[p + 1] * 0.59 + data[p + 2] * 0.11; }
            line[i] = sum / 5;
          }
          const code = fromLine(line, long) || fromBlurred(line, long);
          if (code) votes[code] = (votes[code] || 0) + 1;
        }
      }
    };
    scan(width, height, 1, width);
    scan(height, width, width, 1);
    return votes;
  }
  /** The code that at least `need` lines agree on. */
  const winner = (votes, need = 3) => { const [a, b] = Object.entries(votes).sort((x, y) => y[1] - x[1]); return a && a[1] >= need && (!b || a[1] >= b[1] * 3) ? a[0] : null; };
  return { read, winner, valid };
})();
if (typeof module !== 'undefined') module.exports = readEAN;
