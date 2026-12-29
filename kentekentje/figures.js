/* kentekentje: the character. A little car with the faces from restje and buitje, in the colour of the real car.
   Drawn as SVG (viewBox 200 × 190); only the large one moves. */
const CAR_COLOURS = {
  GEEL: ['#FFF3B0', '#FFCB2E', '#E79A0C'], ROOD: ['#FFB3A3', '#EF5542', '#B92A20'], BLAUW: ['#BFE0FF', '#5C9FEA', '#2C62B8'],
  GROEN: ['#C4F0B4', '#62BC66', '#2A8042'], ORANJE: ['#FFDDAC', '#FF9C42', '#DF6A12'], PAARS: ['#EBD3F6', '#B884D6', '#7F4AA3'],
  ROSE: ['#FFE0E8', '#F79DB4', '#CF6484'], BRUIN: ['#EBCFAE', '#BE8F62', '#86592F'], BEIGE: ['#FFF7E6', '#E9D6B2', '#B99E70'], CREME: ['#FFFDF2', '#F7EBCB', '#CDB98A'],
  WIT: ['#FFFFFF', '#F1F5FA', '#B5C3D5'], GRIJS: ['#F2F5F8', '#B9C3CF', '#7C8898'], ZWART: ['#B4BDC9', '#76818F', '#3C4552'],
};
const FIGURE_DEFS = (() => {
  const rad = (id, [a, b, c]) => `<radialGradient id="k-${id}" cx=".38" cy=".2" r=".9"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="k-gloss"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="k-blush"><stop offset="0" stop-color="#FF7F8F" stop-opacity=".75"/><stop offset="1" stop-color="#FF7F8F" stop-opacity="0"/></radialGradient>
    <linearGradient id="k-glass" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#F2FBFF"/><stop offset="1" stop-color="#9CCBEE"/></linearGradient>
    ${rad('tyre', ['#6B7280', '#3A414D', '#1E232C'])}${rad('lamp', ['#FFFFFF', '#FFF6D0', '#F2CF73'])}${rad('plate', ['#FFE680', '#FFC61A', '#EFA900'])}
    ${Object.entries(CAR_COLOURS).map(([id, c]) => rad(id, c)).join('')}</defs></svg>`;
})();

const figure = (() => {
  const INK = '#22242B';
  function face(mood) {
    const line = (d, w = 3.8) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const eye = (x) => `<g transform="translate(${x} 0)"><ellipse rx="6.4" ry="8.4" fill="${INK}"/><circle cx="2.2" cy="-3.2" r="2.5" fill="#fff"/><circle cx="-2" cy="3.4" r="1.2" fill="#fff" opacity=".7"/></g>`;
    const eyes = { good: line('M-28 2Q-21 -8 -14 2M14 2Q21 -8 28 2', 4.2), empty: line('M-28 -2Q-21 6 -14 -2M14 -2Q21 6 28 -2', 4.2), off: line('M-28 -6L-16 0L-28 6M28 -6L16 0L28 6', 4.2) }[mood] || eye(-21) + eye(21);
    const mouth = {
      good: '<path d="M-11 10Q0 13 11 10Q9 25 0 25Q-9 25 -11 10Z" fill="#8F2D3B"/><path d="M-6.5 20.5Q0 15.5 6.5 20.5Q4 25 0 25Q-4 25 -6.5 20.5Z" fill="#FF8FA3"/>',
      calm: line('M-9 12Q0 21 9 12'), soon: '<ellipse cy="16" rx="5" ry="6" fill="#8F2D3B"/>', now: line('M-9 19Q0 9 9 19'), off: line('M-11 16L-5.5 12L0 16L5.5 12L11 16'), empty: line('M-5 13Q0 17 5 13'),
    }[mood];
    return `<g class="b-eyes">${eyes}</g>${mouth}<ellipse cx="-36" cy="12" rx="10" ry="7" fill="url(#k-blush)"/><ellipse cx="36" cy="12" rx="10" ry="7" fill="url(#k-blush)"/>`;
  }
  const gloss = (x, y, rx, ry, a = -24) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#k-gloss)" transform="rotate(${a} ${x} ${y})"/>`;
  const lamp = (x) => `<circle cx="${x}" cy="113" r="15" fill="#fff" opacity=".55"/><circle cx="${x}" cy="113" r="11.5" fill="url(#k-lamp)"/>`;
  function car(mood, colour) {
    const body = `url(#k-${colour})`;
    return `<rect x="26" y="138" width="36" height="46" rx="14" fill="url(#k-tyre)"/><rect x="138" y="138" width="36" height="46" rx="14" fill="url(#k-tyre)"/>
      <g class="b-float"><rect x="8" y="66" width="24" height="17" rx="8.5" fill="${body}"/><rect x="168" y="66" width="24" height="17" rx="8.5" fill="${body}"/>
      <path d="M34 92L47 34Q52 12 76 12H124Q148 12 153 34L166 92Z" fill="${body}"/>
      <path d="M47 82L57 39Q60 26 74 26H126Q140 26 143 39L153 82Z" fill="url(#k-glass)"/><path d="M72 30L60 78H76L90 30Z" fill="#fff" opacity=".6"/>
      <rect x="14" y="76" width="172" height="88" rx="34" fill="${body}"/>${gloss(52, 90, 26, 8, -8)}
      ${lamp(36)}${lamp(164)}<g transform="translate(100 107) scale(1.12)">${face(mood)}</g>
      <rect x="68" y="143" width="64" height="18" rx="5" fill="url(#k-plate)"/><path d="M73 143H78V161H73A5 5 0 0 1 68 156V148A5 5 0 0 1 73 143Z" fill="#1E4FB5"/><path d="M85 152H97M102 152H112M117 152H126" stroke="#2A2106" stroke-width="5" stroke-linecap="round"/></g>`;
  }
  return (mood = 'calm', colour = 'GEEL', big = false) => `<svg class="buddy${big ? ' big' : ''}" viewBox="0 0 200 190" aria-hidden="true">${car(mood, Object.hasOwn(CAR_COLOURS, colour) ? colour : 'GEEL')}</svg>`;
})();
