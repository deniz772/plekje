/* tripje: your trips, with a packing list and a planning for each one.
   Everything stays on the phone (localStorage). The app sends nothing anywhere. */
(function () {
  'use strict';
  const VERSION = '1.0';
  const DEMO = !!window.TRIPJE_DEMO; // set only in the preview build

  // ---------------------------------------------------------------- storage and state
  const LS = {
    get(key, fallback) { try { const v = JSON.parse(localStorage.getItem('tripje.' + key)); return v == null ? fallback : v; } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem('tripje.' + key, JSON.stringify(value)); return true; } catch (e) { toast(L('Bewaren lukt niet op dit toestel.', 'Saving doesn’t work on this device.')); return false; } },
  };
  /* A trip: { id, name, start, end, kind, bag: [{ id, name, cat, done }], plan: [{ id, type, title, date, end, time, note, link }] } */
  const state = { lang: LS.get('lang', 'nl') === 'en' ? 'en' : 'nl', theme: LS.get('theme', 'auto'), trips: LS.get('trips', []), active: LS.get('active', null) };
  if (!Array.isArray(state.trips)) state.trips = [];
  const save = (...keys) => keys.forEach((k) => LS.set(k, state[k]));
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const L = (nl, en) => (state.lang === 'en' ? en : nl);
  const SHELL_EN = { 'Navigatie': 'Navigation', 'Sluit': 'Close', 'Zet terug': 'Undo' };
  const T = (nl) => (state.lang === 'en' && SHELL_EN[nl]) || nl;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // ---------------------------------------------------------------- days, written as 2026-12-31
  const day = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const plus = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const diff = (a, b) => Math.round((day(a) - day(b)) / 864e5); // a - b in days
  const isDate = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(day(s)) === s;
  const format = (d, o) => new Intl.DateTimeFormat(state.lang === 'en' ? 'en-GB' : 'nl-NL', o).format(d);
  const shortDate = (s) => format(day(s), { day: 'numeric', month: 'short', ...(day(s).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
  const range = (t) => (t.start === t.end ? shortDate(t.start) : `${format(day(t.start), { day: 'numeric', month: 'short' })} ${L('t/m', 'to')} ${shortDate(t.end)}`);

  // ---------------------------------------------------------------- trips
  const phase = (t) => (t.end < today() ? 'past' : t.start > today() ? 'before' : 'away');
  const coming = () => state.trips.filter((t) => phase(t) !== 'past').sort((a, b) => a.start.localeCompare(b.start));
  const past = () => state.trips.filter((t) => phase(t) === 'past').sort((a, b) => b.start.localeCompare(a.start));
  /** The trip on screen: the one you chose, otherwise the next one. */
  const trip = () => state.trips.find((t) => t.id === state.active) || coming()[0] || past()[0] || null;
  const packed = (t) => t.bag.filter((x) => x.done).length;
  const order = (p) => `${p.date} ${p.time || '99:99'}`; // without a time at the end of the day
  const planOf = (t) => [...t.plan].sort((a, b) => order(a).localeCompare(order(b)));
  function nextUp(t) {
    const d = today(), now = new Date(), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return planOf(t).find((p) => p.date > d || (p.date === d && (!p.time || p.time >= hm)));
  }
  const inDays = (d) => { const n = diff(d, today()); return n === 0 ? L('vandaag', 'today') : n === 1 ? L('morgen', 'tomorrow') : n > 1 && n < 7 ? format(day(d), { weekday: 'long' }) : shortDate(d); };
  const nights = (t) => diff(t.end, t.start);
  function suggested(kind, start, end) {
    const days = Math.min(8, diff(end, start) + 1), many = { day: days, few: Math.max(1, Math.ceil(days / 3)) };
    return PACK_CATS.flatMap(([cat]) => [...(PACK.all[cat] || []), ...((PACK[kind] || {})[cat] || [])].map(([nl, en, n]) => ({ id: newId(), name: `${n && many[n] > 1 ? `${many[n]}× ` : ''}${L(nl, en)}`, cat, done: false })));
  }

  // ---------------------------------------------------------------- pieces
  const icon = (d, w = 1.9) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const CASE = 'M6.500 7.500h11A2.500 2.500 0 0 1 20 10v7.500a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 17.500V10a2.500 2.500 0 0 1 2.500-2.500zM9 7.500V5.500A1.500 1.500 0 0 1 10.500 4h3A1.500 1.500 0 0 1 15 5.500v2M8.500 7.500V20M15.500 7.500V20';
  const LIST = 'M9.5 6.500H20M9.5 12H20M9.5 17.500H20M4 6.500l1.200 1.200L7.300 5.500M4 12l1.200 1.200L7.300 11M4 17.500l1.200 1.200 2.100-2.200';
  const CAL = 'M6.5 5.5h11A2.5 2.5 0 0 1 20 8v9.500a2.5 2.5 0 0 1-2.5 2.500h-11A2.5 2.5 0 0 1 4 17.500V8a2.5 2.5 0 0 1 2.5-2.5zM4 10h16M8.5 3.500v3.500M15.5 3.500v3.5';
  const ICON = {
    plus: icon('M12 5v14M5 12h14', 2.4), close: icon('M6 6l12 12M18 6 6 18', 2.4), check: icon('M5 12.5l4.5 4.5L19 7.5', 3), list: icon(LIST), calendar: icon(CAL),
    chevron: '<svg class="chevron" viewBox="0 0 8 13" aria-hidden="true"><path d="M1.5 1.5 6.5 6.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  const TYPES = [
    ['flight', 'Vlucht', 'Flight', 'M20.500 3.500c-1.200-1-3-.6-4 .4l-3 3-8.500-2.400-1.500 1.500 7 4-3.300 3.300-2.700-.4-1 1 3.700 2.600 2.600 3.700 1-1-.4-2.700 3.300-3.300 4 7 1.500-1.500-2.400-8.500 3-3c1-1 1.700-2.500.7-3.700z'],
    ['train', 'Trein of bus', 'Train or bus', 'M8 4h8a2.500 2.500 0 0 1 2.500 2.500V14a2.500 2.500 0 0 1-2.500 2.500H8A2.500 2.500 0 0 1 5.500 14V6.500A2.500 2.500 0 0 1 8 4zM5.500 11h13M12 4v7M8.800 13.800h.01M15.200 13.800h.01M8.500 16.500 6.500 20M15.500 16.500l2 3.500'],
    ['car', 'Auto', 'Car', 'M4.500 11.500 6.500 6.700A2 2 0 0 1 8.300 5.500h7.400a2 2 0 0 1 1.800 1.200l2 4.800M5.500 11.500h13A1.500 1.500 0 0 1 20 13v4H4v-4a1.500 1.500 0 0 1 1.500-1.500zM6 17v2M18 17v2M7.500 14.300h.01M16.500 14.300h.01'],
    ['stay', 'Verblijf', 'Stay', 'M3.500 6v13M3.500 16h17M20.500 19v-5a3 3 0 0 0-3-3H11v5M7.200 9.500a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z'],
    ['food', 'Eten', 'Food', 'M7 3.500v17M4.500 3.500V8a2.500 2.500 0 0 0 5 0V3.500M17 20.500v-7M17 13.500c-2 0-3-2-3-5s1.500-5 3-5z'],
    ['fun', 'Uitje', 'Activity', 'M4 8.500A1.500 1.500 0 0 1 5.500 7h13A1.500 1.500 0 0 1 20 8.500V10a2 2 0 0 0 0 4v1.500a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 15.500V14a2 2 0 0 0 0-4zM14 7.500v1.500M14 11.300v1.400M14 15v1.500'],
  ];
  const typeOf = (id) => TYPES.find((x) => x[0] === id) || TYPES[5];
  const KINDS = [['sun', 'Zon', 'Sun'], ['city', 'Stad', 'City'], ['nature', 'Natuur', 'Nature'], ['snow', 'Winter', 'Winter']];
  const WORDMARK = '<svg class="wordmark" viewBox="0 -880 2650 1100" role="img" aria-label="tripje"><g fill="currentColor"><path transform="translate(-1822)" d="M2231.4 -545.9H2137.7V-675.8H1941.4V-545.9H1872.1V-403.3H1941.4V-157.2C1941.4 -48.3 2003.9 8.3 2126.5 8.3C2161.6 8.3 2201.2 4.9 2246.1 -7.3L2222.7 -147.5C2215.3 -145 2186.5 -141.1 2174.8 -141.1C2148.9 -141.1 2137.7 -152.3 2137.7 -175.3V-403.3H2231.4Z"/><path transform="translate(430)" d="M49.8 0H246.1V-284.2C246.1 -346.7 288.6 -387.7 346.7 -387.7C366.7 -387.7 399.4 -384.8 418.9 -377.9V-544.9C403.3 -549.8 386.2 -552.7 369.1 -552.7C311 -552.7 265.6 -518.6 246.1 -441.4H240.2V-545.9H49.8Z"/><path transform="translate(224)" d="M656.2 0H852.5V-545.9H656.2Z"/><path transform="translate(224)" d="M753.9 -601.6C807.1 -601.6 850.6 -641.6 850.6 -691.4C850.6 -741.2 807.1 -781.2 753.9 -781.2C700.7 -781.2 657.2 -741.2 657.2 -691.4C657.2 -641.6 700.7 -601.6 753.9 -601.6Z"/><path transform="translate(3454 -546) rotate(180)" d="M1953.1 6.8C2029.8 6.8 2082 -34.2 2104.5 -89.8H2109.4V0H2303.7V-727.5H2107.4V-450.2H2104.5C2083.5 -505.9 2032.2 -552.7 1951.2 -552.7C1843.3 -552.7 1738.3 -470.2 1738.3 -272.5C1738.3 -84 1836.4 6.8 1953.1 6.8ZM2025.4 -143.6C1971.2 -143.6 1940.4 -191.9 1940.4 -272.5C1940.4 -353.5 1971.2 -402.3 2025.4 -402.3C2079.1 -402.3 2112.3 -353.5 2112.3 -272.5C2112.3 -193.4 2079.1 -143.6 2025.4 -143.6Z"/><path transform="translate(-356)" d="M2146.5 -545.9V14.6C2146.5 45.9 2132.3 59.6 2085 59.6H2062.5V204.1H2102.5C2246.1 204.1 2342.8 162.1 2342.8 18.6V-545.9Z"/><path transform="translate(-356)" d="M2704.1 9.8C2843.3 9.8 2935.1 -51.8 2962.9 -149.9L2790 -175.3C2778.3 -145 2748 -127.9 2708 -127.9C2653.8 -127.9 2617.7 -160.2 2615.2 -227.5H2970.7V-272.5C2970.7 -446.3 2864.3 -552.7 2699.2 -552.7C2530.3 -552.7 2422.9 -440.4 2422.9 -271.5C2422.9 -94.7 2528.8 9.8 2704.1 9.8ZM2616.7 -335C2622.6 -386.7 2651.4 -415 2701.2 -415C2751 -415 2779.8 -386.7 2785.6 -335Z"/></g><path fill="var(--plane)" d="M1770 -742L2020 -860L1940 -612L1882 -704Z"/></svg>';
  const NAVS = {
    home: [['Overzicht', 'Overview'], CASE], pack: [['Inpakken', 'Packing'], LIST], plan: [['Planning', 'Planning'], CAL],
    trips: [['Reizen', 'Trips'], 'M12 21c4-4.500 6.500-7.700 6.500-11a6.500 6.500 0 0 0-13 0c0 3.300 2.500 6.500 6.500 11zM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z'],
    settings: [['Instellingen', 'Settings'], 'M4 7.5h8M17 7.5h3M4 16.5h3M12 16.5h8M14.5 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM9.5 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z'],
  };
  const tabs = () => Object.keys(NAVS);
  const segment = (action, options, current, cls = '') => `<div class="segment ${cls}" role="group">${options.map(([id, label]) => `<button data-action="${action}" data-v="${id}" aria-pressed="${id === current}" class="${id === current ? 'on' : ''}">${label}</button>`).join('')}</div>`;
  const chips = (action, list, current) => `<div class="chips" role="group">${list.map(([id, nl, en]) => `<button data-action="${action}" data-v="${id}" aria-pressed="${id === current}" class="${id === current ? 'on' : ''}">${L(nl, en)}</button>`).join('')}</div>`;
  const blank = (title, text, action, label) => `<div class="blank">${figure('rest')}<h2>${title}</h2><p>${text}</p><button class="primary-button wide" data-action="${action}">${label}</button></div>`;
  const noTrip = () => blank(L('Nog geen reis', 'No trip yet'), L('Voeg een reis toe, dan maakt tripje een paklijst en een planning.', 'Add a trip and tripje makes a packing list and a planning.'), 'trip-new', L('Nieuwe reis', 'New trip'));

  // ---------------------------------------------------------------- Overzicht
  /** The suitcase, with a ring that fills up while you pack. */
  function ring(part, mood) {
    const R = 104, C = 2 * Math.PI * R, len = part * C;
    return `<div class="ring"><svg viewBox="0 0 240 240" aria-hidden="true"><circle class="disc" cx="120" cy="120" r="88"/><circle cx="120" cy="120" r="${R}" stroke="var(--track)" stroke-width="16"/>${part > 0 ? `<circle cx="120" cy="120" r="${R}" stroke="var(--case)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}"/>` : ''}</svg>${figure(mood, true)}</div>`;
  }
  const fact = (action, i, label, note, value = '') => `<button class="fact" data-action="${action}"><span class="fact-icon">${i}</span><span class="fact-text"><b>${label}</b><small>${note}</small></span>${value ? `<b class="fact-value">${value}</b>` : ''}${ICON.chevron}</button>`;
  function homeHTML() {
    const t = trip();
    if (!t) return `<section class="now-card">${ring(0, 'rest')}<div class="plain"><div class="condition">${L('Waar ga je heen?', 'Where are you going?')}</div><div class="minmax">${L('Voeg een reis toe, dan maakt tripje een paklijst en een planning.', 'Add a trip and tripje makes a packing list and a planning.')}</div></div><button class="primary-button" data-action="trip-new">${L('Nieuwe reis', 'New trip')}</button></section>`;
    const f = phase(t), n = diff(t.start, today()), done = packed(t), up = nextUp(t);
    const number = f === 'before' ? n : f === 'away' ? diff(today(), t.start) + 1 : '';
    const words = f === 'before' ? `${n === 1 ? L('nachtje slapen', 'more sleep') : L('nachtjes slapen', 'more sleeps')}` : f === 'away' ? `${L('dag', 'day')} ${number} ${L('van', 'of')} ${nights(t) + 1}` : L('Weer thuis', 'Back home');
    return `<button class="now-card" data-action="trip-edit" data-id="${esc(t.id)}">${ring(t.bag.length ? done / t.bag.length : 0, f === 'before' ? 'ready' : f === 'away' ? 'away' : 'rest')}
        <span class="trip-name">${esc(t.name)}</span>
        <span class="now-line">${f === 'before' ? `<span class="big-number">${number}</span>` : ''}<span class="now-text"><span class="condition">${cap(words)}</span><span class="minmax">${range(t)}</span></span></span></button>
      <div class="facts home-facts">
        ${up ? fact('go-plan', icon(typeOf(up.type)[3]), esc(up.title), `${cap(inDays(up.date))}${up.time ? `, ${esc(up.time)}` : ''}`) : fact('go-plan', ICON.calendar, L('Planning', 'Planning'), f === 'past' ? L('Deze reis is geweest', 'This trip is over') : L('Vlucht, verblijf en uitjes', 'Flight, stay and activities'))}
        ${fact('go-pack', ICON.list, L('Inpakken', 'Packing'), !t.bag.length ? L('Nog niets op de lijst', 'Nothing on the list yet') : done === t.bag.length ? L('Alles zit erin', 'Everything is in') : `${L('Nog', 'Still')} ${t.bag.length - done} ${L('te gaan', 'to go')}`, t.bag.length ? `${done}/${t.bag.length}` : '')}
      </div>`;
  }

  // ---------------------------------------------------------------- Inpakken and Planning
  const headOf = (t) => `<button class="trip-line" data-action="go-trips"><b>${esc(t.name)}</b><span>${range(t)}</span>${ICON.chevron}</button>`;
  function packHTML() {
    const t = trip();
    if (!t) return noTrip();
    const done = packed(t);
    const groups = PACK_CATS.map(([cat, nl, en]) => [L(nl, en), t.bag.filter((x) => x.cat === cat)]).filter((g) => g[1].length);
    return `${headOf(t)}
      ${t.bag.length ? `<div class="progress"><div class="bar"><i style="width:${Math.round(done / t.bag.length * 100)}%"></i></div><span>${done} ${L('van', 'of')} ${t.bag.length}</span></div>` : ''}
      ${groups.map(([name, items]) => `<div class="section-title">${name}</div><div class="group list">${items.map((x) => `<div class="row list-row${x.done ? ' done' : ''}"><button class="tick${x.done ? ' on' : ''}" data-action="pack" data-id="${esc(x.id)}" role="checkbox" aria-checked="${!!x.done}" aria-label="${esc(x.name)}"><i>${ICON.check}</i></button><button class="list-text" data-action="item" data-id="${esc(x.id)}" aria-label="${L('Wijzig', 'Edit')}: ${esc(x.name)}"><span>${esc(x.name)}</span></button></div>`).join('')}</div>`).join('')}
      <button class="primary-button wide quiet" data-action="item-new">${L('Iets toevoegen', 'Add something')}</button>
      ${done ? `<button class="primary-button wide quiet" data-action="unpack">${L('Vinkjes weghalen', 'Clear the ticks')}</button>` : ''}`;
  }
  function planHTML() {
    const t = trip();
    if (!t) return noTrip();
    if (!t.plan.length) return `${headOf(t)}${blank(L('Nog niets gepland', 'Nothing planned yet'), L('Zet hier je vlucht, je verblijf en wat je wilt doen.', 'Put your flight, your stay and what you want to do here.'), 'plan-new', L('Voeg iets toe', 'Add something'))}`;
    const days = [...new Set(planOf(t).map((p) => p.date))];
    return `${headOf(t)}${days.map((d) => {
      const n = diff(d, t.start) + 1, of = d >= t.start && d <= t.end ? ` · ${L('dag', 'day')} ${n}` : '';
      return `<div class="section-title">${d === today() ? L('Vandaag', 'Today') : cap(format(day(d), { weekday: 'long', day: 'numeric', month: 'long' }))}${of}</div><div class="group list">${planOf(t).filter((p) => p.date === d).map((p) => {
        const sub = [p.time || L(typeOf(p.type)[1], typeOf(p.type)[2]), p.end ? `${L('t/m', 'until')} ${shortDate(p.end)}` : '', p.note.split('\n')[0]].filter(Boolean).map(esc).join(' · ');
        return `<button class="row plan-row" data-action="plan-item" data-id="${esc(p.id)}"><span class="fact-icon">${icon(typeOf(p.type)[3])}</span><span class="food-text"><b>${esc(p.title)}</b><small>${sub}</small></span>${ICON.chevron}</button>`;
      }).join('')}</div>`;
    }).join('')}<button class="primary-button wide quiet" data-action="plan-new">${L('Voeg iets toe', 'Add something')}</button>`;
  }

  // ---------------------------------------------------------------- Reizen and Instellingen
  function tripsHTML() {
    if (!state.trips.length) return noTrip();
    const now = trip().id;
    const row = (t) => `<div class="row trip-row"><button class="list-text" data-action="trip-pick" data-id="${esc(t.id)}" aria-pressed="${t.id === now}"><span class="food-text"><b>${esc(t.name)}</b><small>${range(t)}</small></span></button>${t.id === now ? `<span class="days">${L('Gekozen', 'Selected')}</span>` : ''}<button class="more" data-action="trip-edit" data-id="${esc(t.id)}" aria-label="${L('Wijzig', 'Edit')}: ${esc(t.name)}">${icon('M5 16.500V19h2.500L18 8.500 15.500 6z')}</button></div>`;
    const list = (title, l) => (l.length ? `<div class="section-title">${title}</div><div class="group list">${l.map(row).join('')}</div>` : '');
    return `${list(L('Komende reizen', 'Coming trips'), coming())}${list(L('Geweest', 'Past'), past())}<button class="primary-button wide" data-action="trip-new">${L('Nieuwe reis', 'New trip')}</button>`;
  }
  const settingsHTML = () => `<div class="page-head"><h1>${L('Instellingen', 'Settings')}</h1></div>
      <div class="section-title first">${L('Weergave', 'Appearance')}</div>${segment('theme', [['auto', L('Automatisch', 'Automatic')], ['light', L('Licht', 'Light')], ['dark', L('Donker', 'Dark')]], state.theme)}
      <div class="section-title">${L('Taal', 'Language')}</div>${segment('lang', [['nl', 'Nederlands'], ['en', 'English']], state.lang, 'two')}
      <p class="section-footer">${L('Je reizen staan alleen op dit toestel. Een reservekopie maak je bij de instellingen op het beginscherm van plekje.', 'Your trips are only on this device. You make a backup in the settings on the start screen of plekje.')}</p>
      <p class="section-footer">tripje ${VERSION}${DEMO ? `. ${L('Dit is een voorbeeld met verzonnen gegevens.', 'This is a preview with made-up data.')}` : ''}</p>`;

  // ---------------------------------------------------------------- the sheets
  const error = () => (sheet.error ? `<p class="warning-line" role="alert"><span>${sheet.error}</span></p>` : '');
  const input = (label, id, value, more = '') => `<label class="section-title" for="f-${id}">${label}</label><div class="group"><input class="field" id="f-${id}" value="${esc(value || '')}" ${more}></div>`;
  const SHEETS = {
    trip() {
      const d = sheet.draft;
      return [sheet.id ? L('Reis wijzigen', 'Edit trip') : L('Nieuwe reis', 'New trip'), `${input(L('Waarheen', 'Where to'), 'name', d.name, `autocomplete="off" maxlength="60" placeholder="${L('Bijvoorbeeld Lissabon', 'For example Lisbon')}"`)}
        <div class="two-up"><div>${input(L('Heen', 'From'), 'start', d.start, 'type="date"')}</div><div>${input(L('Terug', 'Until'), 'end', d.end, 'type="date"')}</div></div>
        ${sheet.id ? '' : `<div class="section-title">${L('Wat voor reis', 'What kind of trip')}</div>${chips('kind', KINDS, d.kind)}<p class="section-footer">${L('Hiermee maakt tripje een paklijst die je daarna kunt aanpassen.', 'tripje uses this to make a packing list, which you can change afterwards.')}</p>`}${error()}
        <button class="primary-button wide" data-action="trip-save">${L('Bewaar', 'Save')}</button>${sheet.id ? `<button class="primary-button wide quiet danger" data-action="trip-delete">${L('Verwijder deze reis', 'Delete this trip')}</button>` : ''}`];
    },
    item() {
      const d = sheet.draft;
      return [sheet.id ? L('Wijzigen', 'Edit') : L('Iets toevoegen', 'Add something'), `${input(L('Wat neem je mee?', 'What are you taking?'), 'name', d.name, 'autocomplete="off" maxlength="80"')}
        <div class="section-title">${L('Waar hoort het bij', 'Where does it belong')}</div>${chips('cat', PACK_CATS, d.cat)}${error()}
        <button class="primary-button wide" data-action="item-save">${L('Bewaar', 'Save')}</button>${sheet.id ? `<button class="primary-button wide quiet danger" data-action="item-delete">${L('Verwijder', 'Delete')}</button>` : ''}`];
    },
    plan() {
      const d = sheet.draft, link = sheet.id && safeLink(d.link);
      return [sheet.id ? L('Wijzigen', 'Edit') : L('Toevoegen aan planning', 'Add to planning'), `<div class="chips-top">${chips('type', TYPES, d.type)}</div>
        ${input(L('Wat', 'What'), 'title', d.title, `autocomplete="off" maxlength="80" placeholder="${{ flight: 'KL1234', stay: L('Naam van je verblijf', 'Name of your stay') }[d.type] || ''}"`)}
        <div class="two-up"><div>${input(d.type === 'stay' ? L('Inchecken', 'Check-in') : L('Dag', 'Day'), 'date', d.date, 'type="date"')}</div><div>${d.type === 'stay' ? input(L('Uitchecken', 'Check-out'), 'end', d.end, 'type="date"') : input(L('Tijd (mag leeg)', 'Time (optional)'), 'time', d.time, 'type="time"')}</div></div>
        <label class="section-title" for="f-note">${L('Notitie, adres of boekingsnummer', 'Note, address or booking number')}</label><div class="group"><textarea class="field" id="f-note" style="min-height:84px" maxlength="2000">${esc(d.note)}</textarea></div>
        ${input(L('Link (mag leeg)', 'Link (optional)'), 'link', d.link, 'type="url" inputmode="url" autocapitalize="off" autocomplete="off" maxlength="500" placeholder="https://"')}${error()}
        <button class="primary-button wide" data-action="plan-save">${L('Bewaar', 'Save')}</button>
        ${link ? `<a class="primary-button wide quiet" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${L('Open de link', 'Open the link')}</a>` : ''}
        ${sheet.id && !DEMO ? `<button class="primary-button wide quiet" data-action="ics">${L('Zet in de agenda van je telefoon', 'Add to your phone’s calendar')}</button>` : ''}
        ${sheet.id ? `<button class="primary-button wide quiet danger" data-action="plan-delete">${L('Verwijder', 'Delete')}</button>` : ''}`];
    },
  };
  /** Only ordinary web addresses; without https:// in front it is added. */
  function safeLink(text) {
    const s = String(text || '').trim();
    if (!s) return '';
    try { const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) ? s : `https://${s}`); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : ''; } catch (e) { return ''; }
  }

  // ---------------------------------------------------------------- the page
  let tab = 'home', sheet = null, sheetFrom = null, scroller = null, toastTimer = 0, undo = null;
  const tabScroll = {}, drawn = {};
  const $ = (id) => document.getElementById(id);
  /** Only touches the page where something changed, so the character keeps moving smoothly. */
  function setHTML(id, html) { if (drawn[id] !== html) { drawn[id] = html; $(id).innerHTML = html; } }

  function build() {
    for (const k of Object.keys(drawn)) delete drawn[k];
    document.documentElement.lang = state.lang;
    $('app').innerHTML = `${FIGURE_DEFS}<div class="backdrop" aria-hidden="true"><i></i><i></i><i></i></div>
      <main id="scroller" class="scroller"><div class="page"><header class="top with-home">${homeButton(state.lang)}${WORDMARK}<span id="date"></span><button class="round-button" id="add" data-action="add">${ICON.plus}</button></header>
        ${tabs().map((id) => `<div data-tab="${id}" id="tab-${id}" hidden></div>`).join('')}</div></main>
      <nav class="nav" style="--tabs:${tabs().length}" aria-label="${T('Navigatie')}">${tabs().map((id) => `<button data-action="tab" data-nav="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${NAVS[id][1]}"/></svg><span>${L(...NAVS[id][0])}</span></button>`).join('')}</nav>
      <div class="dim" id="dim" data-action="close" hidden></div>
      <section class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1" hidden><div class="sheet-grab" aria-hidden="true"></div>
        <header class="sheet-head"><h2 id="sheet-title"></h2><button class="round-button" data-action="close" aria-label="${T('Sluit')}">${ICON.close}</button></header><div class="sheet-body" id="sheet-body"></div></section>
      <div class="toast" id="toast" role="status"></div>`;
    scroller = $('scroller');
    addSheetSwipe($('sheet'));
    fitScreen();
  }
  const TAB = { home: homeHTML, pack: packHTML, plan: planHTML, trips: tripsHTML, settings: settingsHTML };
  function render() {
    document.querySelector('.page').classList.toggle('fit', tab === 'home');
    for (const s of document.querySelectorAll('[data-tab]')) s.hidden = s.dataset.tab !== tab;
    setHTML('date', format(new Date(), { weekday: 'short', day: 'numeric', month: 'long' }));
    setHTML('tab-' + tab, TAB[tab]());
    $('add').hidden = tab === 'settings';
    $('add').setAttribute('aria-label', !trip() || tab === 'trips' ? L('Nieuwe reis', 'New trip') : tab === 'pack' ? L('Iets toevoegen', 'Add something') : L('Toevoegen aan planning', 'Add to planning'));
    for (const b of document.querySelectorAll('.nav button')) {
      b.classList.toggle('on', b.dataset.nav === tab);
      if (b.dataset.nav === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    fitRing();
    if (sheet && !sheet.draft) drawSheet();
  }
  /** Overzicht fits on one screen: the ring takes the height that is left. */
  function fitRing() {
    if (tab !== 'home') return;
    const page = document.querySelector('.page'), el = page.querySelector('.ring');
    page.classList.remove('fit'); // measure without stretching
    el.style.width = '100px';
    const room = 100 + scroller.clientHeight - page.offsetHeight;
    page.classList.add('fit');
    el.style.width = `${Math.max(104, Math.min(232, Math.floor(room)))}px`;
  }
  function showTab(next) {
    if (next === tab) { scroller.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    tabScroll[tab] = scroller.scrollTop;
    tab = next;
    render();
    scroller.scrollTop = tabScroll[tab] || 0;
  }

  /** Draws the sheet again and keeps the scroll position and the focused button. */
  function drawSheet() {
    const body = $('sheet-body'), top = body.scrollTop, a = document.activeElement, was = body.contains(a) ? a.dataset : null;
    const [title, html] = SHEETS[sheet.name]();
    $('sheet-title').textContent = title;
    body.innerHTML = html;
    body.scrollTop = top;
    if (was && was.action) [...body.querySelectorAll('[data-action]')].find((x) => x.dataset.action === was.action && x.dataset.v === was.v && x.dataset.k === was.k && x.dataset.id === was.id)?.focus({ preventScroll: true });
  }
  function openSheet(next) {
    const el = $('sheet'), dim = $('dim'), fresh = !sheet;
    $('toast').classList.remove('open');
    if (fresh) sheetFrom = document.activeElement;
    sheet = next;
    drawSheet();
    el.hidden = dim.hidden = false;
    $('sheet-body').scrollTop = 0;
    if (!fresh) { el.focus({ preventScroll: true }); return; }
    el.style.transform = dim.style.opacity = '';
    el.getBoundingClientRect(); // so that it slides from below
    el.classList.add('open'); dim.classList.add('open');
    markSheet();
    el.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!sheet) return;
    const el = $('sheet'), dim = $('dim');
    if (el.contains(document.activeElement)) document.activeElement.blur();
    sheet = null;
    el.classList.remove('open', 'dragging'); dim.classList.remove('open');
    el.style.transform = dim.style.opacity = '';
    markSheet();
    if (sheetFrom && sheetFrom.isConnected) sheetFrom.focus({ preventScroll: true });
    setTimeout(() => { if (!sheet) el.hidden = dim.hidden = true; }, 340);
  }
  /** The tab behind an open sheet can't be used, and the bar at the top gets just as dark. */
  function markSheet() { document.querySelectorAll('#scroller, .nav').forEach((x) => { x.inert = !!sheet; }); applyTheme(); }

  /** Swiping down closes the sheet: from the top part always, further down when its content is at the top. */
  function addSheetSwipe(el) {
    const body = el.querySelector('.sheet-body'), dim = $('dim');
    let start = null, dy = 0, on = false;
    el.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      start = sheet && e.touches.length === 1 && !e.target.closest('input, textarea') && (!body.contains(e.target) || body.scrollTop <= 0) ? { x: t.clientX, y: t.clientY, time: e.timeStamp } : null;
      dy = 0; on = false;
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (!start) return;
      const t = e.touches[0], x = t.clientX - start.x;
      dy = t.clientY - start.y;
      if (!on) {
        if (Math.abs(x) < 6 && Math.abs(dy) < 6) return;
        if (dy <= 0 || Math.abs(x) > dy) { start = null; return; }
        on = true;
        el.classList.add('dragging');
      }
      e.preventDefault();
      el.style.transform = `translateY(${Math.max(0, dy)}px)`;
      dim.style.opacity = Math.max(0, 1 - Math.max(0, dy) / el.offsetHeight);
    }, { passive: false });
    const end = (e) => {
      if (!on) { start = null; return; }
      const fast = dy > 40 && dy / Math.max(1, e.timeStamp - start.time) > 0.5;
      on = false; start = null;
      el.classList.remove('dragging');
      if (e.type === 'touchend' && (dy > 120 || fast)) closeSheet(); else el.style.transform = dim.style.opacity = '';
    };
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
  }

  function toast(text, back, label) {
    const el = $('toast');
    if (!el) return;
    undo = back || null;
    el.innerHTML = `<span>${esc(text)}</span>${back ? `<button data-action="undo">${label || T('Zet terug')}</button>` : ''}`;
    el.classList.add('open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('open'), back ? 6000 : 3000);
  }

  /** Same as in buitje: iOS can make the page taller than the visible screen in a Home Screen app. */
  function fitScreen() {
    const root = document.documentElement, full = root.clientHeight;
    let visible = Math.min(full, window.innerHeight || full);
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;width:0;height:env(safe-area-inset-top);visibility:hidden';
    document.body.appendChild(probe);
    const topInset = probe.offsetHeight;
    probe.remove();
    const s = window.screen, long = Math.max(s.width, s.height), portrait = window.innerWidth <= Math.min(s.width, s.height) + 1;
    if (navigator.standalone && /iPhone/.test(navigator.userAgent) && portrait && topInset < 1 && visible > long - 20) {
      visible = long - ({ 667: 20, 736: 20, 812: 50, 844: 47, 926: 47, 896: 48, 852: 59, 932: 59, 912: 68 }[long] || 62);
    }
    const cut = Math.max(0, Math.round(full - visible));
    root.style.setProperty('--cut', `${cut}px`);
    if (cut > 0 && long > 740) root.style.setProperty('--safe-bottom', '34px'); else root.style.removeProperty('--safe-bottom');
    document.querySelector('.page').classList.toggle('small', visible < 740);
    document.querySelector('.page').classList.toggle('mid', visible < 800);
  }

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  /** Automatisch follows the iPhone; Licht and Donker always win. */
  function applyTheme() {
    const viewer = DEMO && document.documentElement.dataset.theme; // the preview's own light/dark button
    const dark = state.theme === 'dark' || (state.theme !== 'light' && (viewer ? viewer === 'dark' : systemDark.matches));
    document.documentElement.classList.toggle('dark', dark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = sheet ? (dark ? '#140903' : '#A98B78') : dark ? '#35190A' : '#FFE6D2';
  }

  // ---------------------------------------------------------------- saving
  const done = (text, back) => { closeSheet(); render(); toast(text, back); };
  function fail(text) { sheet.error = text; drawSheet(); $('sheet-body').querySelector('[role="alert"]').scrollIntoView({ block: 'nearest' }); }
  /** Changes the trips, with a way back. */
  function change(make, text) {
    const old = JSON.stringify([state.trips, state.active]);
    make(); save('trips', 'active');
    done(text, () => { [state.trips, state.active] = JSON.parse(old); save('trips', 'active'); });
  }
  const put = (list, x) => (list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x]);
  async function shareItem(p) {
    const text = (s) => s.replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, '\\n'), date = (s) => s.replace(/-/g, '');
    const when = p.time ? `DTSTART:${date(p.date)}T${p.time.replace(':', '')}00\r\nDURATION:PT1H` : `DTSTART;VALUE=DATE:${date(p.date)}\r\nDTEND;VALUE=DATE:${date(p.end || plus(p.date, 1))}`;
    const body = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//tripje//NL\r\nBEGIN:VEVENT\r\nUID:${p.id}@tripje\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}\r\n${when}\r\nSUMMARY:${text(p.title)}\r\n${p.note ? `DESCRIPTION:${text(p.note)}\r\n` : ''}END:VEVENT\r\nEND:VCALENDAR\r\n`;
    const file = new File([body], 'tripje.ics', { type: 'text/calendar' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { /* closed */ } return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // ---------------------------------------------------------------- what the buttons do
  const newPlan = () => { const t = trip(), d = today(); openSheet({ name: 'plan', draft: { type: t.plan.length ? 'fun' : 'flight', title: '', date: d > t.start && d <= t.end ? d : t.start, end: '', time: '', note: '', link: '' } }); };
  const newItem = () => openSheet({ name: 'item', draft: { name: '', cat: 'extra' } });
  const newTrip = () => openSheet({ name: 'trip', draft: { name: '', start: '', end: '', kind: 'city' } });
  const pickDraft = (key) => (el) => { sheet.draft[key] = el.dataset.v; drawSheet(); };
  const ACTIONS = {
    tab: (el) => showTab(el.dataset.nav), close: () => closeSheet(),
    undo() { const back = undo; undo = null; $('toast').classList.remove('open'); if (back) { back(); render(); } },
    add() { if (!trip() || tab === 'trips') newTrip(); else if (tab === 'pack') newItem(); else newPlan(); },
    'go-pack': () => showTab('pack'), 'go-plan': () => showTab('plan'), 'go-trips': () => showTab('trips'),
    kind: pickDraft('kind'), cat: pickDraft('cat'), type: pickDraft('type'),
    // trips
    'trip-new': newTrip,
    'trip-pick'(el) { state.active = el.dataset.id; save('active'); showTab('home'); },
    'trip-edit'(el) { const t = state.trips.find((x) => x.id === el.dataset.id); openSheet({ name: 'trip', id: t.id, draft: { name: t.name, start: t.start, end: t.end } }); },
    'trip-save'() {
      const { name, start, end, kind } = sheet.draft, id = sheet.id;
      if (!name.trim()) { fail(L('Vul in waar je heen gaat.', 'Fill in where you’re going.')); return; }
      if (!isDate(start) || !isDate(end) || end < start) { fail(L('Kies de dag dat je gaat en de dag dat je terugkomt.', 'Choose the day you leave and the day you come back.')); return; }
      if (diff(end, start) > 365) { fail(L('Een reis kan hooguit een jaar duren.', 'A trip can last a year at most.')); return; }
      if (!id) tab = 'home';
      change(() => {
        if (id) { state.trips = state.trips.map((t) => (t.id === id ? { ...t, name: name.trim(), start, end } : t)); return; }
        const t = { id: newId(), name: name.trim(), start, end, kind, bag: suggested(kind, start, end), plan: [] };
        state.trips = [...state.trips, t]; state.active = t.id;
      }, L('Reis bewaard', 'Trip saved'));
    },
    'trip-delete'() { const id = sheet.id; change(() => { state.trips = state.trips.filter((t) => t.id !== id); if (state.active === id) state.active = null; }, L('Reis verwijderd', 'Trip deleted')); },
    // the packing list
    pack(el) { const x = trip().bag.find((i) => i.id === el.dataset.id); x.done = !x.done; save('trips'); render(); const b = document.querySelector(`[data-action="pack"][data-id="${CSS.escape(x.id)}"]`); if (b) b.focus({ preventScroll: true }); },
    unpack() { change(() => { const t = trip(); t.bag = t.bag.map((x) => ({ ...x, done: false })); }, L('Alle vinkjes zijn weg', 'All ticks are cleared')); },
    'item-new': newItem,
    item(el) { const x = trip().bag.find((i) => i.id === el.dataset.id); openSheet({ name: 'item', id: x.id, draft: { name: x.name, cat: x.cat } }); },
    'item-save'() {
      const { name, cat } = sheet.draft, id = sheet.id, t = trip();
      if (!name.trim()) { fail(L('Vul in wat je meeneemt.', 'Fill in what you’re taking.')); return; }
      change(() => { const old = t.bag.find((x) => x.id === id); t.bag = put(t.bag, { id: id || newId(), name: name.trim(), cat, done: !!(old && old.done) }); }, L('Staat op de lijst', 'It’s on the list'));
    },
    'item-delete'() { const id = sheet.id, t = trip(); change(() => { t.bag = t.bag.filter((x) => x.id !== id); }, L('Van de lijst gehaald', 'Removed from the list')); },
    // the planning
    'plan-new': newPlan,
    'plan-item'(el) { const p = trip().plan.find((x) => x.id === el.dataset.id); openSheet({ name: 'plan', id: p.id, draft: { ...p } }); },
    'plan-save'() {
      const d = sheet.draft, id = sheet.id, t = trip(), stay = d.type === 'stay', link = safeLink(d.link);
      if (!d.title.trim() || !isDate(d.date)) { fail(L('Vul in wat het is en kies een dag.', 'Fill in what it is and choose a day.')); return; }
      if (stay && d.end && (!isDate(d.end) || d.end <= d.date)) { fail(L('Uitchecken moet na het inchecken zijn.', 'Check-out has to be after check-in.')); return; }
      if (d.link.trim() && !link) { fail(L('Deze link klopt niet. Hij begint met https://', 'This link isn’t right. It starts with https://')); return; }
      change(() => { t.plan = put(t.plan, { id: id || newId(), type: d.type, title: d.title.trim(), date: d.date, end: stay ? d.end : '', time: stay ? '' : d.time, note: d.note.trim(), link }); }, L('Staat in je planning', 'It’s in your planning'));
    },
    'plan-delete'() { const id = sheet.id, t = trip(); change(() => { t.plan = t.plan.filter((x) => x.id !== id); }, L('Uit je planning gehaald', 'Removed from your planning')); },
    ics: () => shareItem(trip().plan.find((x) => x.id === sheet.id)),
    // settings
    theme(el) { state.theme = el.dataset.v; save('theme'); applyTheme(); render(); },
    lang(el) { state.lang = el.dataset.v; save('lang'); build(); render(); },
  };
  document.addEventListener('click', (e) => { const el = e.target.closest('[data-action]'); if (el && ACTIONS[el.dataset.action]) ACTIONS[el.dataset.action](el); });
  const typed = (e) => {
    const { id, value } = e.target;
    if (!sheet || !sheet.draft || !id.startsWith('f-')) return;
    const key = id.slice(2);
    sheet.draft[key] = value;
    // The day you come back can't be before the day you go.
    if (e.type === 'change' && key === 'start' && sheet.name === 'trip' && isDate(value) && (!sheet.draft.end || sheet.draft.end < value)) $('f-end').value = sheet.draft.end = value;
  };
  document.addEventListener('input', typed);
  document.addEventListener('change', typed);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') ACTIONS.close();
    else if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); // puts the keyboard away
  });
  // iOS can leave the page shifted up after the keyboard closes.
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input, textarea')) window.scrollTo(0, 0); }, 50));
  const wake = () => { if (!document.hidden && !sheet) render(); }; // a new day
  document.addEventListener('visibilitychange', wake);
  setInterval(wake, 10 * 60 * 1000);
  const refit = () => { if (!$('tab-home')) return; fitScreen(); fitRing(); };
  if (document.fonts) document.fonts.ready.then(refit);
  window.addEventListener('resize', refit);
  window.addEventListener('pageshow', refit);
  for (const ms of [300, 1200]) setTimeout(refit, ms); // iOS settles the size shortly after launch
  systemDark.addEventListener('change', applyTheme);
  if (DEMO) new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ---------------------------------------------------------------- start
  if (DEMO && !state.trips.length && !LS.get('seen', false)) {
    const s = plus(today(), 23), e = plus(s, 4), p = (type, title, date, time, note = '', end = '') => ({ id: newId(), type, title, date, end, time, note, link: '' });
    const bag = suggested('city', s, e); [0, 1, 4, 9, 15].forEach((i) => { bag[i].done = true; });
    state.trips = [{ id: newId(), name: L('Lissabon', 'Lisbon'), start: s, end: e, kind: 'city', bag, plan: [
      p('flight', L('Vlucht naar Lissabon', 'Flight to Lisbon'), s, '09:40', L('2 uur van tevoren op Schiphol', 'Be at Schiphol 2 hours early')), p('stay', L('Appartement in Alfama', 'Apartment in Alfama'), s, '', '', e), p('food', L('Pastéis de nata proeven', 'Try pastéis de nata'), plus(s, 1), '11:00'),
      p('fun', L('Dagje Sintra', 'Day trip to Sintra'), plus(s, 2), '10:15', L('Trein vanaf Rossio', 'Train from Rossio')), p('flight', L('Vlucht naar huis', 'Flight home'), e, '18:20')] }];
    state.active = state.trips[0].id; save('trips', 'active'); LS.set('seen', true);
  }
  applyTheme(); build(); render();
  if (!DEMO && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
