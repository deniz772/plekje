/* rondje: the characters with the faces from buitje, and the baby as it looks in each stage of the
   pregnancy (see fetus()). Drawn as SVG (viewBox 200 × 190). */
const FIGURE_DEFS = (() => {
  const rad = (id, a, b, c) => `<radialGradient id="r-${id}" cx=".38" cy=".24" r=".88"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="r-gloss"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="r-blush"><stop offset="0" stop-color="#FF5F7F" stop-opacity=".75"/><stop offset="1" stop-color="#FF5F7F" stop-opacity="0"/></radialGradient>
    ${rad('drop', '#FFB3C4', '#F0567D', '#C01F50')}${rad('ball', '#FFFFFF', '#FFE3EA', '#F2B3C4')}${rad('petal', '#FFE9C4', '#FFC163', '#EE9130')}${rad('cream', '#FFF8F0', '#FFE4D2', '#F0BFA4')}
    ${rad('blanket', '#FFE1E9', '#F99BB4', '#DB5D82')}${rad('hat', '#FFFFFF', '#FFE9EF', '#F3B6C6')}
${rad('skin', '#FFEDE0', '#FDC9B0', '#EE9C86')}${rad('sac', '#FFF7F4', '#FFDCE1', '#F8B4C2')}</defs></svg>`;
})();

const figure = (() => {
  const INK = '#3A1420';
  function face(mood) {
    const line = (d, w = 4.2) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const eye = (x) => `<g transform="translate(${x} 0)"><ellipse rx="6.4" ry="8.4" fill="${INK}"/><circle cx="2.2" cy="-3.2" r="2.5" fill="#fff"/><circle cx="-2" cy="3.4" r="1.2" fill="#fff" opacity=".7"/></g>`;
    const eyes = { good: line('M-28 2Q-21 -8 -14 2M14 2Q21 -8 28 2'), rest: line('M-28 -2Q-21 6 -14 -2M14 -2Q21 6 28 -2') }[mood] || eye(-21) + eye(21);
    const mouth = {
      good: '<path d="M-11 10Q0 13 11 10Q9 25 0 25Q-9 25 -11 10Z" fill="#8F2D3B"/><path d="M-6.5 20.5Q0 15.5 6.5 20.5Q4 25 0 25Q-4 25 -6.5 20.5Z" fill="#FF8FA3"/>',
      calm: line('M-9 12Q0 21 9 12', 3.8), rest: line('M-5 13Q0 17 5 13', 3.8), wait: '<ellipse cy="16" rx="4.6" ry="5.4" fill="#8F2D3B"/>',
    }[mood];
    return `<g class="b-eyes">${eyes}</g>${mouth}<ellipse cx="-36" cy="12" rx="10" ry="7" fill="url(#r-blush)"/><ellipse cx="36" cy="12" rx="10" ry="7" fill="url(#r-blush)"/>`;
  }
  const at = (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">${face(m)}</g>`;
  const p = (fill, d, more = '') => `<path d="${d}" fill="${fill[0] === '#' ? fill : `url(#r-${fill})`}" ${more}/>`;
  const gloss = (x, y, rx, ry, a = -24) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#r-gloss)" transform="rotate(${a} ${x} ${y})"/>`;
  const flower = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-19" rx="14" ry="18" fill="url(#r-petal)" transform="rotate(${a})"/>`).join('')}<circle r="11" fill="#FFF6D8"/></g>`;
  const DROP = 'M100 6C112 42 166 76 166 122C166 160 137 185 100 185C63 185 34 160 34 122C34 76 88 42 100 6Z';
  const DRAW = {
    drop: (m, big) => `<g class="b-float">${p('drop', DROP)}${gloss(72, 86, 14, 25, 28)}${at(100, 124, big ? 1.15 : 1.3, m)}</g>`,
    bloom: (m, big) => `<g class="b-float">${p('drop', DROP)}${gloss(72, 86, 14, 25, 28)}${at(100, 124, big ? 1.15 : 1.3, m)}${flower(142, 62, .95)}</g>`,
    flower: (m) => `${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="100" cy="48" rx="33" ry="40" fill="url(#r-petal)" transform="rotate(${a} 100 100)"/>`).join('')}<circle cx="100" cy="100" r="50" fill="#FFF3D6"/>${at(100, 98, 1.05, m)}`,
    ball: (m) => `<circle cx="100" cy="100" r="74" fill="url(#r-ball)"/>${gloss(72, 62, 26, 15)}${at(100, 102, 1.3, m)}`,
    baby: (m, big) => `<g class="b-float"><circle cx="100" cy="17" r="14" fill="url(#r-hat)"/><circle cx="100" cy="92" r="64" fill="url(#r-cream)"/>
      ${p('hat', 'M37 80C36 42 64 20 100 20C136 20 164 42 163 80Q132 60 100 60Q68 60 37 80Z')}<path d="M35 82Q66 61 100 61Q134 61 165 82" stroke="#fff" stroke-width="13" stroke-linecap="round" fill="none"/>
      ${p('blanket', 'M27 118C40 128 66 140 100 140C134 140 160 128 173 118C182 154 150 186 100 186C50 186 18 154 27 118Z')}<path d="M52 134Q88 146 126 180" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round" fill="none"/>${gloss(56, 148, 16, 9)}${at(100, 98, big ? 1.05 : 1.15, m)}</g>`,
  };
  return (kind, mood = 'good', big = false) => `<svg class="buddy${big ? ' big' : ''}" viewBox="0 0 200 190" aria-hidden="true">${(DRAW[kind] || DRAW.ball)(mood, big)}</svg>`;
})();

/** The baby in week `w`, seen from the side in the womb. Simplified, with the right proportions per stage. */
const fetus = (() => {
  const SKIN = '#FDC9B0', LINE = '#E08E7C', INK = '#7A3540';
  const limb = (d, w) => `<path d="${d}" stroke="${LINE}" stroke-width="${w + 4}"/><path d="${d}" stroke="${SKIN}" stroke-width="${w}"/>`;
  const sac = '<circle cx="100" cy="95" r="92" fill="url(#r-sac)"/>';
  /** Week 4 and 5: a speck in the wall of the womb. */
  const speck = (w) => `<circle cx="100" cy="95" r="${w < 5 ? 20 : 30}" fill="#fff" opacity=".7"/><ellipse cx="100" cy="95" rx="${w < 5 ? 7 : 13}" ry="${w < 5 ? 7 : 8}" fill="url(#r-skin)" stroke="${LINE}" stroke-width="2"/>`;
  /** Week 6 to 9: a curved embryo, with a tail that disappears and limbs that grow. */
  function embryo(w) {
    const t = w - 6, head = 25 + t * 5, dots = [...Array(76)].map((_, i) => { const a = (-62 + i * (9.4 - t * 0.9) / 3) * Math.PI / 180; return [104 + 36 * Math.cos(a), 104 + 40 * Math.sin(a), (22 + t * 2.4) * (1 - i / 75 * (0.86 - t * 0.12))]; });
    const body = (grow, fill) => `<g fill="${fill}">${dots.map(([x, y, r]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + grow).toFixed(1)}"/>`).join('')}<circle cx="86" cy="66" r="${head + grow}"/></g>`;
    const arm = 5 + t * 7, leg = 3 + t * 6;
    return `<g transform="translate(100 95) scale(${0.76 + t * 0.05}) translate(-104 -100)"><path d="M92 122Q50 130 44 168" stroke="#F4A3B4" stroke-width="7" fill="none" stroke-linecap="round"/>${body(2.5, LINE)}${body(0, SKIN)}
      <circle cx="${78 - t}" cy="66" r="${4 + t * 0.6}" fill="${INK}"/><g fill="none" stroke-linecap="round" stroke-linejoin="round">${limb(`M112 98l${-arm} ${arm * 0.7}`, 11 + t)}${limb(`M112 134l${-leg} ${-leg * 0.2}`, 11 + t)}</g>${w > 7 ? `<path d="M${112 - arm - 3} ${98 + arm * 0.7 - 5}l-5 -4M${112 - arm - 5} ${98 + arm * 0.7}l-6 -1" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>` : ''}</g>`;
  }
  /** From week 10: the head is half of the body at first, later the body catches up and fills out. */
  function baby(w) {
    const t = Math.min(1, (w - 10) / 28), mix = (a, b) => a + (b - a) * t;
    const head = mix(43, 36), back = mix(35, 62), arm = mix(10, 21), leg = mix(11, 26), size = mix(0.7, 1), hx = mix(82, 78), hy = mix(66, 58);
    return `<g transform="rotate(${w > 34 ? 178 : 0} 100 95) translate(100 95) scale(${size.toFixed(3)}) translate(-103 -100)">
      <path d="M96 130C60 132 40 120 34 142S52 176 40 184" stroke="#F4A3B4" stroke-width="8" fill="none" stroke-linecap="round"/>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">${limb(`M108 96Q${mix(144, 138)} 108 122 ${mix(136, 142)}`, back)}</g>
      <circle cx="${hx}" cy="${hy}" r="${head + 2}" fill="${LINE}"/><circle cx="${hx}" cy="${hy}" r="${head}" fill="url(#r-skin)"/>
      <circle cx="${hx - head + 1}" cy="${hy + 9}" r="${mix(4, 5.5)}" fill="${SKIN}" stroke="${LINE}" stroke-width="2"/><circle cx="${hx - head + 5}" cy="${hy + 8}" r="${mix(4.5, 6)}" fill="#FDD3BE"/>
      <g fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M${hx - head + 11} ${hy + 1}q6 5 12 0"/><path d="M${hx - head + 7} ${hy + 21}q4 3 8 0"/></g>
      <path d="M${hx + 13} ${hy + 2}q9 -7 11 3t-8 11" fill="none" stroke="${LINE}" stroke-width="4" stroke-linecap="round"/><ellipse cx="${hx - 11}" cy="${hy + 14}" rx="8" ry="6" fill="url(#r-blush)"/>
      ${w >= 20 ? `<path d="M${hx - 8} ${hy - head + 1}q6 -5 10 2M${hx + 5} ${hy - head + 2}q7 -3 9 5M${hx + 18} ${hy - head + 7}q7 0 7 8" fill="none" stroke="#A8664E" stroke-width="3" stroke-linecap="round"/>` : ''}
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">${limb(`M126 146L76 ${mix(130, 134)}L98 164L82 170`, leg)}${limb(`M112 104L90 ${mix(120, 122)}L64 ${mix(112, 108)}`, arm)}</g>
      <g stroke="${LINE}" stroke-width="2.5" stroke-linecap="round"><path d="M${62 - arm / 2} 108h7M${62 - arm / 2} 113h7"/></g></g>`;
  }
  return (w, big = false) => `<svg class="buddy${big ? ' big womb' : ''}" viewBox="0 0 200 190" aria-hidden="true">${big === 'ring' ? '' : sac}<g class="b-float">${w < 6 ? speck(w) : w < 10 ? embryo(w) : baby(w)}</g></svg>`;
})();
