/* kiesje: the character. A bucket of popcorn with the faces from restje and buitje.
   Drawn as SVG (viewBox 200 × 190). */
const FIGURE_DEFS = (() => {
  const rad = (id, a, b, c) => `<radialGradient id="k-${id}" cx=".38" cy=".24" r=".88"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="k-gloss"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="k-blush"><stop offset="0" stop-color="#FF7A4D" stop-opacity=".8"/><stop offset="1" stop-color="#FF7A4D" stop-opacity="0"/></radialGradient>
    <radialGradient id="k-corn" gradientUnits="userSpaceOnUse" cx="-5" cy="-10" r="34"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".5" stop-color="#FDFCF8"/><stop offset="1" stop-color="#DFE4EE"/></radialGradient>
    <linearGradient id="k-shade"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0A1E55" stop-opacity=".26"/></linearGradient>
    <clipPath id="k-cup"><path d="M22 70H178L160 172Q158 184 146 184H54Q42 184 40 172Z"/></clipPath></defs></svg>`;
})();

const figure = (() => {
  const INK = '#0B1220';
  function face(mood) {
    const line = (d, w = 3.8) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const eye = (x) => `<g transform="translate(${x} 0)"><ellipse rx="6.4" ry="8.4" fill="${INK}"/><circle cx="2.2" cy="-3.2" r="2.5" fill="#fff"/><circle cx="-2" cy="3.4" r="1.2" fill="#fff" opacity=".7"/></g>`;
    // while it spins, the eyes follow the names
    const watch = (x) => `<g transform="translate(${x} -1)"><ellipse rx="9.5" ry="10.5" fill="#fff" stroke="${INK}" stroke-width="3"/><circle class="b-look" r="4.8" fill="${INK}"/></g>`;
    const eyes = { good: line('M-28 2Q-21 -8 -14 2M14 2Q21 -8 28 2', 4.2), empty: line('M-28 -2Q-21 6 -14 -2M14 -2Q21 6 28 -2', 4.2), spin: watch(-21) + watch(21) }[mood] || eye(-21) + eye(21);
    const mouth = {
      good: '<path d="M-11 10Q0 13 11 10Q9 25 0 25Q-9 25 -11 10Z" fill="#8F2D3B"/><path d="M-6.5 20.500Q0 15.5 6.5 20.500Q4 25 0 25Q-4 25 -6.5 20.500Z" fill="#FF8FA3"/>',
      calm: line('M-9 12Q0 21 9 12'), spin: '<ellipse cy="18" rx="5" ry="6" fill="#8F2D3B"/>', empty: line('M-5 13Q0 17 5 13'),
    }[mood];
    return `<g class="b-eyes">${eyes}</g>${mouth}<ellipse cx="-37" cy="13" rx="10" ry="7" fill="url(#k-blush)"/><ellipse cx="37" cy="13" rx="10" ry="7" fill="url(#k-blush)"/>`;
  }
  const gloss = (x, y, rx, ry, a = -24) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#k-gloss)" transform="rotate(${a} ${x} ${y})"/>`;
  /* One popped kernel: a few round lobes that catch the light. */
  const LOBES = '<circle cx="-13" cy="3" r="10.500"/><circle cx="13" cy="4" r="10"/><circle cx="-6" cy="-11" r="11"/><circle cx="9" cy="-9" r="10"/><circle cx="1" cy="9" r="11"/>';
  const corn = (x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><g stroke="#A3B0C8" stroke-width="3.200">${LOBES}</g><g fill="url(#k-corn)">${LOBES}</g><path d="M-9 -1Q-3 3 0 -3M2 0Q7 3 10 -1" fill="none" stroke="#A3B0C8" stroke-width="2.400" stroke-linecap="round"/></g>`;
  const CORN = [[66, 38, 1, -20], [134, 38, 1, 25], [100, 26, 1.12, 4], [38, 60, 1, -35], [162, 60, 1, 30], [82, 56, 1.05, 15], [120, 57, 1.05, -12]].map((c) => corn(...c)).join('');
  const stripe = (l, r, bl, br) => `<path d="M${l} 60H${r}L${br} 190H${bl}Z" fill="#1F56D8"/>`;
  const CUP = `<g clip-path="url(#k-cup)"><path d="M10 60H190V190H10Z" fill="#FFFFFF"/>${stripe(44, 67, 58, 75)}${stripe(89, 111, 92, 108)}${stripe(133, 156, 125, 142)}<path d="M10 60H190V190H10Z" fill="url(#k-shade)"/></g>`;
  return (mood = 'calm', big = false) => `<svg class="buddy${big ? ' big' : ''}" viewBox="0 0 200 190" aria-hidden="true"><g class="b-float">${CORN}${CUP}<rect x="15" y="64" width="170" height="15" rx="7.500" fill="#123A9E"/><ellipse cx="100" cy="128" rx="58" ry="39" fill="#FFFFFF"/>${gloss(48, 71, 26, 4, 0)}<g transform="translate(100 121) scale(1.12)">${face(mood)}</g></g></svg>`;
})();
