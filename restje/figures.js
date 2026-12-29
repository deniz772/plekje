/* restje: the characters. A storage box with a mood and small food figures, with the faces from buitje.
   Drawn as SVG (viewBox 200 × 190); only the large one moves. */
const FIGURE_DEFS = (() => {
  const rad = (id, a, b, c) => `<radialGradient id="r-${id}" cx=".38" cy=".24" r=".88"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="r-gloss"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="r-blush"><stop offset="0" stop-color="#FF7F8F" stop-opacity=".75"/><stop offset="1" stop-color="#FF7F8F" stop-opacity="0"/></radialGradient>
    ${rad('box', '#FFFFFF', '#EEF9F2', '#B5DBC4')}${rad('lid', '#7FE0A2', '#36B268', '#168044')}${rad('green', '#B5EE9B', '#62C35C', '#2A8A3E')}
    ${rad('red', '#FFB09C', '#F2583F', '#C22F22')}${rad('orange', '#FFD79A', '#FF9A3C', '#E56D12')}${rad('yellow', '#FFF6B8', '#FFD94F', '#F0AC1C')}
    ${rad('white', '#FFFFFF', '#F1F6FB', '#B9CBE0')}${rad('bread', '#FFE9C2', '#F0BC77', '#C98440')}${rad('pink', '#FFD9CF', '#F5937F', '#D0604F')}
    ${rad('brown', '#EED2AE', '#CFA06B', '#A06F3E')}${rad('blue', '#CDEBFF', '#74B9EE', '#3B7FC4')}${rad('purple', '#EFD2F4', '#C486CF', '#8E4E9E')}
    <clipPath id="r-clip"><path d="M30 72H170L160 156Q158 172 142 172H58Q42 172 40 156Z"/></clipPath></defs></svg>`;
})();

const figure = (() => {
  const INK = '#17301F';
  function face(mood) {
    const line = (d, w = 3.8) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const eye = (x) => `<g transform="translate(${x} 0)"><ellipse rx="6.4" ry="8.4" fill="${INK}"/><circle cx="2.2" cy="-3.2" r="2.5" fill="#fff"/><circle cx="-2" cy="3.4" r="1.2" fill="#fff" opacity=".7"/></g>`;
    const eyes = { good: line('M-28 2Q-21 -8 -14 2M14 2Q21 -8 28 2', 4.2), empty: line('M-28 -2Q-21 6 -14 -2M14 -2Q21 6 28 -2', 4.2), off: line('M-28 -6L-16 0L-28 6M28 -6L16 0L28 6', 4.2) }[mood] || eye(-21) + eye(21);
    const mouth = {
      good: '<path d="M-11 10Q0 13 11 10Q9 25 0 25Q-9 25 -11 10Z" fill="#8F2D3B"/><path d="M-6.5 20.500Q0 15.5 6.5 20.500Q4 25 0 25Q-4 25 -6.5 20.500Z" fill="#FF8FA3"/>',
      calm: line('M-9 12Q0 21 9 12'), soon: '<ellipse cy="16" rx="5" ry="6" fill="#8F2D3B"/>', now: line('M-9 19Q0 9 9 19'), off: line('M-11 16L-5.5 12L0 16L5.5 12L11 16'), empty: line('M-5 13Q0 17 5 13'),
    }[mood];
    return `<g class="b-eyes">${eyes}</g>${mouth}<ellipse cx="-36" cy="12" rx="10" ry="7" fill="url(#r-blush)"/><ellipse cx="36" cy="12" rx="10" ry="7" fill="url(#r-blush)"/>`;
  }
  const at = (x, y, s, mood) => `<g transform="translate(${x} ${y}) scale(${s})">${face(mood)}</g>`;
  const p = (fill, d, more = '') => `<path d="${d}" fill="${fill.startsWith('#') ? fill : `url(#r-${fill})`}" ${more}/>`;
  const gloss = (x, y, rx, ry, a = -24) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#r-gloss)" transform="rotate(${a} ${x} ${y})"/>`;
  const sprig = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${p('green', 'M0 6C-34 6 -44 -14 -42 -32C-18 -32 0 -20 0 6Z')}${p('green', 'M0 6C-4 -22 14 -40 38 -42C44 -16 28 6 0 6Z')}</g>`;
  const round = (fill, top, x = 100, y = 108, r = 70) => (m) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#r-${fill})"/>${gloss(x - 26, y - 38, 25, 14)}${top}${at(x, y + 2, 1.3, m)}`;

  const box = (m, big) => {
    const food = m === 'empty' ? '' : `<g clip-path="url(#r-clip)">${p('orange', 'M20 142Q50 126 78 140T132 138T185 140V180H20Z', 'opacity=".9"')}${p('green', 'M20 154Q48 144 74 154T128 152T185 156V180H20Z')}</g>`;
    const peek = m === 'empty' ? '' : `${p('green', 'M122 48C100 34 102 10 126 4C130 16 136 22 142 14C154 16 158 34 146 48Z')}<circle cx="72" cy="42" r="22" fill="url(#r-red)"/>${gloss(65, 33, 9, 5)}`;
    return `<g class="b-float">${peek}${p('box', 'M30 72H170L160 156Q158 172 142 172H58Q42 172 40 156Z')}${food}${gloss(56, 92, 16, 10)}
      <rect x="18" y="46" width="164" height="30" rx="15" fill="url(#r-lid)"/>${gloss(66, 54, 34, 5, 0)}${at(100, 107, big ? 1.05 : 1.3, m)}</g>`;
  };
  const DRAW = {
    box,
    tomato: round('red', sprig(100, 44, .72), 100, 110),
    apple: (m) => `${p('red', 'M100 56C132 32 176 54 172 104C168 148 138 180 116 176Q100 171 84 176C62 180 32 148 28 104C24 54 68 32 100 56Z')}${gloss(66, 76, 24, 13)}<path d="M100 58Q98 38 106 24" stroke="#7A4A25" stroke-width="7" stroke-linecap="round" fill="none"/>${p('green', 'M108 40C116 14 140 10 156 16C150 40 130 48 108 40Z')}${at(100, 110, 1.3, m)}`,
    orange: round('orange', p('green', 'M100 42C108 16 136 12 152 20C142 44 122 50 100 42Z'), 100, 110),
    lemon: (m) => `${p('yellow', 'M22 104C36 62 74 44 108 46C140 46 160 66 178 92C186 104 186 112 178 122C160 150 138 168 106 168C70 168 36 148 22 104Z')}${gloss(74, 70, 28, 13)}${at(102, 106, 1.3, m)}`,
    berry: (m) => `${p('red', 'M100 52C140 40 172 60 166 100C160 140 124 176 100 180C76 176 40 140 34 100C28 60 60 40 100 52Z')}<g fill="#FFE8A8"><ellipse cx="60" cy="72" rx="3" ry="5"/><ellipse cx="140" cy="72" rx="3" ry="5"/><ellipse cx="82" cy="154" rx="3" ry="5"/><ellipse cx="118" cy="154" rx="3" ry="5"/></g>${sprig(100, 52, .8)}${at(100, 104, 1.25, m)}`,
    onion: (m) => `${p('purple', 'M100 14C104 44 122 54 146 72C188 106 162 176 100 176C38 176 12 106 54 72C78 54 96 44 100 14Z')}<path d="M52 92Q36 128 62 160M148 92Q164 128 138 160" stroke="#fff" stroke-opacity=".45" stroke-width="5" fill="none" stroke-linecap="round"/>${at(100, 116, 1.25, m)}`,
    potato: (m) => `${p('brown', 'M30 118C22 70 60 34 108 40C158 44 186 84 176 124C166 166 126 176 92 172C58 170 36 152 30 118Z')}${gloss(76, 68, 26, 14)}<g fill="#8A5C30" opacity=".5"><circle cx="146" cy="80" r="5"/><circle cx="58" cy="148" r="4"/><circle cx="138" cy="152" r="5"/></g>${at(102, 108, 1.3, m)}`,
    carrot: (m) => `${sprig(100, 44, 1)}${p('orange', 'M100 42C142 40 164 62 156 92C146 130 122 168 100 184C78 168 54 130 44 92C36 62 58 40 100 42Z')}<path d="M52 118H70M138 132H124" stroke="#C95B0C" stroke-width="5" stroke-linecap="round" opacity=".6"/>${gloss(70, 62, 18, 10)}${at(100, 90, 1.15, m)}`,
    pepper: (m) => `${p('red', 'M100 58C112 40 144 42 160 62C178 86 166 138 146 164C134 180 116 180 100 170C84 180 66 180 54 164C34 138 22 86 40 62C56 42 88 40 100 58Z')}${gloss(60, 78, 15, 24, 12)}<path d="M100 60Q96 36 112 22" stroke="#2A8A3E" stroke-width="13" stroke-linecap="round" fill="none"/>${at(100, 108, 1.25, m)}`,
    leaf: (m) => `${p('green', 'M100 182C94 176 96 168 92 162C52 168 18 138 26 104C16 74 40 50 64 52C70 22 130 14 140 50C170 50 188 82 174 108C182 140 148 168 108 162C106 170 106 178 100 182Z')}<path d="M100 178V150M100 60V40M62 84L48 72M138 84L152 72" stroke="#E4FBD6" stroke-opacity=".7" stroke-width="5" fill="none" stroke-linecap="round"/>${gloss(76, 58, 24, 13)}${at(100, 98, 1.25, m)}`,
    mushroom: (m) => `${p('white', 'M58 92H142C138 120 146 146 148 162C148 176 128 180 100 180C72 180 52 176 52 162C54 146 62 120 58 92Z')}${p('brown', 'M14 98C14 48 54 18 100 18C146 18 186 48 186 98C186 110 166 108 100 108C34 108 14 110 14 98Z')}${gloss(66, 48, 28, 14)}${at(100, 130, 1.1, m)}`,
    banana: (m) => `${p('yellow', 'M44 26C54 20 64 24 64 34C70 88 108 122 172 124C186 126 188 142 176 150C120 188 24 160 36 44Z')}${p('#7A4A25', 'M42 22L62 18L66 38L42 44Z')}${gloss(62, 92, 10, 24, -22)}${at(94, 122, 1, m)}`,
    fish: (m) => `${p('blue', 'M138 104C162 76 184 66 192 70C186 92 186 118 192 140C182 144 160 132 138 104Z')}${p('blue', 'M12 106C32 62 78 46 114 60C140 70 154 88 160 106C152 126 138 142 114 152C76 166 32 150 12 106Z')}${p('blue', 'M78 58C88 34 112 28 130 34C124 46 122 58 120 68Z')}${gloss(66, 76, 26, 12)}${at(78, 106, 1.15, m)}`,
    meat: (m) => `<path d="M132 134L168 166" stroke="#EBD3B0" stroke-width="20" stroke-linecap="round"/><circle cx="178" cy="160" r="13" fill="#EBD3B0"/><circle cx="164" cy="176" r="13" fill="#EBD3B0"/>${p('pink', 'M22 88C22 44 58 20 98 24C142 28 166 62 160 102C154 142 124 160 90 156C50 152 22 128 22 88Z')}${gloss(62, 54, 26, 14)}${at(90, 92, 1.25, m)}`,
    cheese: (m) => `${p('yellow', 'M16 84L142 34C168 40 184 62 184 84Z')}<rect x="16" y="82" width="168" height="86" rx="12" fill="url(#r-yellow)"/><g fill="#D98F10" opacity=".45"><circle cx="38" cy="150" r="9"/><circle cx="164" cy="104" r="8"/><circle cx="150" cy="156" r="6"/><ellipse cx="132" cy="62" rx="13" ry="7"/></g>${at(98, 118, 1.2, m)}`,
    milk: (m) => `${p('blue', 'M52 58L74 20H126L148 58Z')}<rect x="76" y="8" width="48" height="16" rx="6" fill="url(#r-blue)"/><rect x="48" y="54" width="104" height="126" rx="14" fill="url(#r-white)"/><path d="M48 146Q74 134 100 146T152 146V166A14 14 0 0 1 138 180H62A14 14 0 0 1 48 166Z" fill="url(#r-blue)"/>${at(100, 98, 1.15, m)}`,
    egg: (m) => `${p('bread', 'M100 14C142 14 168 78 168 116C168 156 138 180 100 180C62 180 32 156 32 116C32 78 58 14 100 14Z')}${gloss(74, 58, 20, 24, 22)}${at(100, 114, 1.3, m)}`,
    bread: (m) => `${p('brown', 'M22 74C18 40 52 24 100 24C148 24 182 40 178 74C176 88 168 92 166 94V158Q166 176 148 176H52Q34 176 34 158V94C32 92 24 88 22 74Z')}${p('bread', 'M34 74C32 50 60 36 100 36C140 36 168 50 166 74C164 84 154 86 154 92V154Q154 164 144 164H56Q46 164 46 154V92C46 86 36 84 34 74Z')}${at(100, 102, 1.25, m)}`,
    jar: (m) => `<rect x="46" y="12" width="108" height="32" rx="11" fill="url(#r-lid)"/><rect x="34" y="42" width="132" height="138" rx="28" fill="url(#r-box)"/>${p('bread', 'M42 82H158V154Q158 172 140 172H60Q42 172 42 154Z')}${gloss(60, 62, 16, 8)}${at(100, 118, 1.25, m)}`,
  };
  return (kind, mood = 'good', big = false) => `<svg class="buddy${big ? ' big' : ''}" viewBox="0 0 200 190" aria-hidden="true">${(DRAW[kind] || DRAW.jar)(mood, big)}</svg>`;
})();
