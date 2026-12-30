/* tripje: the suitcase with the faces from the other apps. Drawn as SVG (viewBox 200 × 190). */
const FIGURE_DEFS = (() => {
  const rad = (id, a, b, c) => `<radialGradient id="t-${id}" cx=".38" cy=".24" r=".88"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="t-gloss"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="t-blush"><stop offset="0" stop-color="#FF4F4F" stop-opacity=".6"/><stop offset="1" stop-color="#FF4F4F" stop-opacity="0"/></radialGradient>
    ${rad('case', '#FFC79A', '#FF8A3D', '#D95A10')}${rad('dark', '#7A6A62', '#4B3B34', '#2B1F1A')}</defs></svg>`;
})();
const figure = (() => {
  const INK = '#3B1A0A';
  const line = (d, w = 4.2) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const eye = (x) => `<g transform="translate(${x} 0)"><ellipse rx="6.4" ry="8.4" fill="${INK}"/><circle cx="2.2" cy="-3.2" r="2.5" fill="#fff"/><circle cx="-2" cy="3.4" r="1.2" fill="#fff" opacity=".7"/></g>`;
  const EYES = {
    ready: eye(-21) + eye(21), rest: line('M-28 -2Q-21 6 -14 -2M14 -2Q21 6 28 -2'),
    away: `<path d="M-38 -9H38V-4Q36 9 21 9Q8 9 4 -3H-4Q-8 9 -21 9Q-36 9 -38 -4Z" fill="${INK}"/><path d="M-30 -4L-20 4M12 -4L22 4" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/>`,
  };
  const MOUTH = {
    ready: line('M-9 13Q0 22 9 13', 3.8), rest: line('M-5 14Q0 18 5 14', 3.8),
    away: '<path d="M-11 15Q0 18 11 15Q9 29 0 29Q-9 29 -11 15Z" fill="#8F2D3B"/><path d="M-6.500 25Q0 20 6.500 25Q4 29 0 29Q-4 29 -6.500 25Z" fill="#FF8FA3"/>',
  };
  /** mood: 'ready' before the trip, 'away' during it (with sunglasses), 'rest' without one or when you're back. */
  return (mood, big = false) => `<svg class="buddy${big ? ' big' : ''}" viewBox="0 0 200 190" aria-hidden="true"><g class="b-float">
    <path d="M76 44V24Q76 12 88 12H112Q124 12 124 24V44" fill="none" stroke="url(#t-dark)" stroke-width="10" stroke-linecap="round"/>
    <rect x="52" y="168" width="22" height="16" rx="7" fill="url(#t-dark)"/><rect x="126" y="168" width="22" height="16" rx="7" fill="url(#t-dark)"/>
    <rect x="32" y="40" width="136" height="134" rx="30" fill="url(#t-case)"/>
    <path d="M56 41V173M144 41V173" stroke="#B94A0B" stroke-width="7" opacity=".38"/><ellipse cx="72" cy="58" rx="27" ry="10" fill="url(#t-gloss)" transform="rotate(-10 72 58)"/>
    <g transform="translate(100 106) scale(1.12)"><g class="b-eyes">${EYES[mood]}</g>${MOUTH[mood]}<ellipse cx="-37" cy="15" rx="10" ry="7" fill="url(#t-blush)"/><ellipse cx="37" cy="15" rx="10" ry="7" fill="url(#t-blush)"/></g></g></svg>`;
})();
