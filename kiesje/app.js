/* kiesje: spins a wheel to pick what to watch, from the streaming services and genres you like.
   Everything you choose stays on the phone (localStorage). */
(function () {
  'use strict';
  const VERSION = '1.8';
  const DEMO = !!window.KIESJE_DEMO; // set only in the preview build
  const API = 'https://api.themoviedb.org/3/', POSTER = 'https://image.tmdb.org/t/p/w342';

  // ---------------------------------------------------------------- storage and state
  let kept = true; // false when this device refuses to save; the app then works until you close it
  const LS = {
    get(key, fallback) { try { const v = JSON.parse(localStorage.getItem('kiesje.' + key)); return v == null ? fallback : v; } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem('kiesje.' + key, JSON.stringify(value)); kept = true; } catch (e) { if (key !== 'live') kept = false; } },
  };
  /** The text in the language of Instellingen: Dutch first, then English. */
  const tr = (nl, en) => (state.lang === 'en' ? en : nl);
  const known = (list, v) => (Array.isArray(v) ? list.map((x) => x[0]).filter((id) => v.includes(id)) : []);
  const state = { lang: 'nl', theme: 'auto', services: [], genres: [], type: 'all', source: 'new', shelf: 'film', list: {}, seen: {}, key: '' };
  /* The kijklijst and Gezien keep the whole title, because the offer of tomorrow may no longer have it.
     Up to version 1.3 only the name was kept. */
  function shelfOf(saved) {
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    const text = (v) => (typeof v === 'string' ? v : '');
    return Object.fromEntries(Object.entries(saved).flatMap(([id, v]) => {
      const x = typeof v === 'string' ? { ...starters.find((t) => t.id === id), name: v } : v;
      if (!x || !text(x.name)) return [];
      return [[id, { id, type: id.startsWith('serie:') ? 'serie' : 'film', name: x.name, year: text(x.year), genres: known(GENRES, x.genres), services: known(SERVICES, x.services), about: text(x.about), poster: /^\/[\w.-]+$/.test(text(x.poster)) ? x.poster : '', lang: x.lang === 'en' ? 'en' : 'nl', at: Number(x.at) || 0 }]];
    }));
  }
  function load(from) {
    const type = from('type'), key = from('key');
    Object.assign(state, {
      lang: from('lang') === 'en' ? 'en' : 'nl', theme: ['light', 'dark'].includes(from('theme')) ? from('theme') : 'auto',
      services: known(SERVICES, from('services')), genres: known(GENRES, from('genres')),
      type: ['film', 'serie'].includes(type) ? type : 'all', source: from('source') === 'list' ? 'list' : 'new', shelf: from('shelf') === 'serie' ? 'serie' : 'film',
      list: shelfOf(from('list')), seen: shelfOf(from('seen')),
      key: typeof key === 'string' ? key : '',
    });
  }
  const save = (...keys) => keys.forEach((k) => LS.set(k, state[k]));

  // ---------------------------------------------------------------- the titles
  /* A title: { id, type, name, year, genres, services, about, poster } */
  const nameOf = (list, id) => list.find((x) => x[0] === id)[1];
  const genreOf = (id) => { const g = GENRES.find((x) => x[0] === id); return tr(g[1], g[4]); };
  /* The fixed selection is written in Dutch, with its English texts in english.js. TMDB answers in your language itself. */
  const nameIn = (t) => (state.lang === 'en' && ENGLISH_NAMES[t.name]) || t.name;
  const aboutIn = (t) => (state.lang === 'en' && t.id === `${t.type}:${t.name}`.toLowerCase() && ENGLISH[t.name]) || t.about;
  const starters = Object.entries(STARTERS).flatMap(([service, rows]) => rows.map(([type, name, year, genres, about]) => ({
    id: `${type}:${name}`.toLowerCase(), type, name, year: year ? String(year) : '', genres: genres.split(' '), services: [service], about, poster: '',
  })));
  load((k) => LS.get(k, null));
  const live = { titles: null, sig: '', busy: false, failed: '', run: 0 };
  const titles = () => live.titles || starters;
  /* The fixed selection and TMDB number their titles differently, so the name and year count too. */
  const nameKey = (t) => `${t.type}:${t.name.toLowerCase()}`;
  const same = (a, b) => a.id === b.id || (nameKey(a) === nameKey(b) && (!a.year || !b.year || a.year === b.year));
  /** A test for whether a title is on one of your lists ('list' or 'seen'). */
  function on(kind) {
    const names = new Map();
    for (const x of Object.values(state[kind])) names.set(nameKey(x), [...(names.get(nameKey(x)) || []), x]);
    return (t) => !!state[kind][t.id] || (names.get(nameKey(t)) || []).some((x) => same(x, t));
  }
  const find = (id) => [...wheel.on, ...titles(), ...Object.values(state.list), ...Object.values(state.seen)].find((t) => t.id === id);
  /** What you can get: on your services, in your genres and not seen yet. No genres chosen means all of them. */
  const pool = (type) => {
    const seen = on('seen');
    return titles().filter((t) => (type === 'all' || t.type === type) && t.services.some((s) => state.services.includes(s))
      && (!state.genres.length || t.genres.some((g) => state.genres.includes(g))) && !seen(t));
  };

  /* The offer of today, from TMDB (which gets it from JustWatch). Only with your own key. */
  const today = () => new Date().toDateString();
  const signature = () => JSON.stringify([state.services, state.genres, state.key, today(), state.lang]);
  async function ask(path, params, signal) {
    const token = state.key.length > 60, q = new URLSearchParams({ ...params, ...(!token && { api_key: state.key }) });
    const res = await fetch(`${API}${path}?${q}`, { signal, headers: token ? { Authorization: `Bearer ${state.key}` } : {} });
    if (!res.ok) throw Object.assign(new Error('TMDB'), { status: res.status });
    return res.json();
  }
  const failText = () => (live.failed === 'key' ? tr('De sleutel klopt niet. Kijk hem na bij TMDB.', 'That key isn’t right. Check it at TMDB.')
    : tr('Het live aanbod ophalen lukt nu niet. Je ziet de vaste selectie.', 'Can’t get the live titles right now. You see the fixed selection.'));
  /** Titles from TMDB on your lists were saved in the language of that moment; this gets them in the one you use now. */
  async function translateLists() {
    const lang = state.lang, old = ['list', 'seen'].flatMap((k) => Object.values(state[k])).filter((t) => t.lang !== lang && /^(film|serie):\d+$/.test(t.id));
    if (DEMO || !state.key || !old.length) return;
    for (let i = 0; i < old.length; i += 10) {
      const got = await Promise.all(old.slice(i, i + 10).map((t) => ask(`${t.type === 'film' ? 'movie' : 'tv'}/${t.id.split(':')[1]}`, { language: tr('nl-NL', 'en-US') }).then((j) => [t.id, j]).catch(() => null)));
      if (lang !== state.lang) return;
      for (const [id, j] of got.filter(Boolean)) {
        for (const k of ['list', 'seen']) {
          const t = state[k][id];
          if (t) state[k] = { ...state[k], [id]: { ...t, name: String(j.title || j.name || t.name), about: String(j.overview || '').slice(0, 320), poster: /^\/[\w.-]+$/.test(j.poster_path || '') ? j.poster_path : t.poster, lang } };
        }
      }
      save('list', 'seen');
      if (state.source === 'list' && !wheel.spinning && !wheel.winner) resetWheel();
      if (!wheel.spinning) render();
    }
  }
  async function loadLive() {
    if (DEMO) return;
    if (!state.key || !state.services.length) {
      live.run++;
      if (live.titles || live.busy || live.failed) { Object.assign(live, { titles: null, sig: '', busy: false, failed: '' }); newOffer(); render(); }
      return;
    }
    const sig = signature(), lang = state.lang;
    if (sig === live.sig) return;
    const saved = LS.get('live', null), run = ++live.run;
    if (saved && saved.sig === sig && Array.isArray(saved.titles)) { Object.assign(live, { titles: saved.titles, sig, busy: false, failed: '' }); newOffer(); render(); return; }
    Object.assign(live, { sig, busy: true, failed: '' });
    newOffer(); render();
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20000);
    try {
      const jobs = [];
      for (const [type, path, col, date, name] of [['film', 'movie', 2, 'release_date', 'title'], ['serie', 'tv', 3, 'first_air_date', 'name']]) {
        const wanted = GENRES.filter((g) => state.genres.includes(g[0])).flatMap((g) => g[col]);
        if (state.genres.length && !wanted.length) continue; // TMDB has no such genre for series
        const found = (await ask(`watch/providers/${path}`, { watch_region: 'NL' }, stop.signal)).results || [];
        for (const [service, label, number] of SERVICES) {
          if (!state.services.includes(service)) continue;
          const at = found.find((p) => p.provider_id === number) || found.find((p) => p.provider_name.toLowerCase() === label.toLowerCase());
          if (!at) continue;
          for (const page of [1, 2, 3]) {
            jobs.push(ask(`discover/${path}`, { language: tr('nl-NL', 'en-US'), watch_region: 'NL', with_watch_providers: at.provider_id, with_watch_monetization_types: 'flatrate|free|ads', sort_by: 'popularity.desc', 'vote_count.gte': service === 'npo' || service === 'videoland' ? 3 : 80, include_adult: false, page, ...(wanted.length && { with_genres: wanted.join('|') }) }, stop.signal)
              .then((j) => (j.results || []).map((r) => ({
                id: `${type}:${r.id}`, type, name: String(r[name] || ''), year: String(r[date] || '').slice(0, 4), services: [service], lang,
                genres: GENRES.filter((g) => g[col].some((n) => (r.genre_ids || []).includes(n))).map((g) => g[0]), about: String(r.overview || '').slice(0, 320), poster: /^\/[\w.-]+$/.test(r.poster_path || '') ? r.poster_path : '',
              }))));
          }
        }
      }
      const all = new Map();
      for (const t of (await Promise.all(jobs)).flat()) {
        if (!t.name || !t.genres.length) continue;
        const twin = all.get(t.id);
        if (!twin) all.set(t.id, t); else if (!twin.services.includes(t.services[0])) twin.services.push(t.services[0]);
      }
      if (run !== live.run) return;
      if (!all.size) throw new Error('empty');
      Object.assign(live, { titles: [...all.values()], busy: false });
      LS.set('live', { sig, titles: live.titles });
    } catch (e) {
      if (run !== live.run) return;
      stop.abort();
      Object.assign(live, { titles: null, busy: false, failed: e.status === 401 ? 'key' : 'network' });
      if (e.status !== 401) setTimeout(() => { if (run === live.run) live.sig = ''; }, 30000); // may try again after a while
    } finally { clearTimeout(timer); }
    newOffer(); render();
  }

  // ---------------------------------------------------------------- the wheel
  /** A whole number from 0 up to n, every one with exactly the same chance. */
  function randomBelow(n) {
    if (!window.crypto || !crypto.getRandomValues) return Math.floor(Math.random() * n);
    const limit = Math.floor(2 ** 32 / n) * n, box = new Uint32Array(1);
    do crypto.getRandomValues(box); while (box[0] >= limit);
    return box[0] % n;
  }
  /** `count` different ones, in random order. */
  function draw(items, count) {
    const from = [...items], out = [];
    while (out.length < count && from.length) out.push(from.splice(randomBelow(from.length), 1)[0]);
    return out;
  }
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SLICES = 8;
  const wheel = { on: [], at: 0, spinning: null, winner: null };
  const COLORS = [['#1B4FCB', '#fff'], ['#FFFFFF', '#0B1220'], ['#141C2E', '#fff'], ['#A9CBFF', '#0B1220']];
  /** At most two lines; what doesn't fit ends in dots. */
  function wrap(name, max) {
    const lines = [''];
    for (const w of name.split(' ')) {
      const l = lines.at(-1), next = l ? `${l} ${w}` : w;
      if (next.length <= max || !l) lines[lines.length - 1] = next; else lines.push(w);
    }
    const cut = (s, more) => (s.length > max || more ? `${s.slice(0, max - 1).replace(/[\s,:.&-]+$/, '')}…` : s);
    return lines.length < 3 ? lines.map((l) => cut(l)) : [cut(lines[0]), cut(lines[1], true)];
  }
  /* The arrow is on the right, so the chosen title ends up the right way up. Slice i has its middle at i × size. */
  function wheelSVG() {
    const n = wheel.on.length, size = 360 / n, p = (deg, r) => `${(Math.cos(deg * Math.PI / 180) * r).toFixed(2)} ${(Math.sin(deg * Math.PI / 180) * r).toFixed(2)}`;
    return `<svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="99" fill="var(--rim)"/><circle r="95" fill="#070B14"/>${wheel.on.map((t, i) => {
      const [bg, ink] = COLORS[n % 4 === 1 && i === n - 1 && n > 1 ? 1 : i % 4], lines = wrap(nameIn(t), 13), a = i * size, long = Math.max(...lines.map((l) => l.length)), fs = long > 11 ? 7.3 : long > 9 ? 8.4 : 9.8;
      const shape = n === 1 ? `<circle r="95" fill="${bg}"/>` : `<path d="M0 0L${p(a - size / 2, 95)}A95 95 0 0 1 ${p(a + size / 2, 95)}Z" fill="${bg}"/>`;
      return `<g class="slice" data-i="${i}">${shape}<text transform="rotate(${a})" text-anchor="end" fill="${ink}" font-size="${fs}">${lines.map((l, k) => `<tspan x="84" y="${((k - (lines.length - 1) / 2) * fs * 1.08 + fs * 0.35).toFixed(2)}">${esc(l)}</tspan>`).join('')}</text></g>`;
    }).join('')}${[...Array(24)].map((_, i) => `<circle cx="${p(i * 15, 97).split(' ')[0]}" cy="${p(i * 15, 97).split(' ')[1]}" r="1.4" fill="#fff"/>`).join('')}</svg>`;
  }
  /** What the wheel picks from: titles that are on neither of your lists, or everything on your kijklijst. */
  function wheelPool() {
    if (state.source === 'list') return Object.values(state.list).filter((t) => state.type === 'all' || t.type === state.type);
    const listed = on('list');
    return pool(state.type).filter((t) => !listed(t));
  }
  const waiting = () => live.busy && state.source !== 'list'; // the kijklijst doesn't need the live offer
  function newOffer() { if (state.source !== 'list') resetWheel(); }
  function resetWheel() {
    if (wheel.spinning) wheel.spinning.cancel();
    Object.assign(wheel, { on: draw(wheelPool(), SLICES), at: 0, spinning: null, winner: null });
    $('disc').style.transform = '';
    document.querySelectorAll('.confetti').forEach((x) => x.remove());
  }
  /* The tick you feel. Android has vibrate(). An iPhone only ticks when a real switch flips: since iOS 26.5 that takes
     your own tap, so the buttons carry a label for a hidden switch. Up to iOS 26.4 a script may flip it as well. */
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const TAP = IOS ? '<label class="tap" for="haptic" aria-hidden="true"></label>' : '';
  /* While your finger is on the wheel it rests on a second, see-through switch (the grip). Every tick moves that switch
     so that your finger is on its other half; the next bit of movement then flips it, as if you slid it yourself. */
  let ticked = 0, touch = null;
  function flipGrip() {
    const grip = $('grip'), wide = grip.offsetWidth;
    touch.right = !touch.right;
    grip.style.left = `${touch.x - $('wheel').getBoundingClientRect().left - (touch.right ? 1.5 : -0.5) * wide}px`;
    grip.getBoundingClientRect(); // in place before iOS looks where your finger is
  }
  function tick(ms = 8) {
    const now = performance.now();
    if (now - ticked < 45) return; // faster than this feels like a buzz
    ticked = now;
    if (navigator.vibrate) navigator.vibrate(ms); else if (touch) flipGrip(); else if (IOS) $('haptic-label').click();
  }
  /** Turns the disc, with a tick for every slice that passes the arrow. */
  function turnTo(deg) {
    const size = 360 / wheel.on.length, passed = Math.round(wheel.at / size) !== Math.round(deg / size);
    wheel.at = deg;
    $('disc').style.transform = `rotate(${deg}deg)`;
    if (passed) tick();
  }
  /** After a change to your lists: other titles on the wheel where needed, but a result stays until the next turn. */
  function refill() {
    const can = new Set(wheelPool().map((t) => t.id));
    if (!wheel.winner && !wheel.spinning && (wheel.on.length < Math.min(SLICES, can.size) || wheel.on.some((t) => !can.has(t.id)))) resetWheel();
  }
  const mayTurn = () => wheelPool().length > 1 && !wheel.spinning && !waiting();
  /** Every next turn gets new titles. */
  function freshTitles() { if (wheel.winner) { wheel.on = draw(wheelPool(), SLICES); wheel.winner = null; } }
  /** `speed` in degrees per second is how fast you threw the wheel; without it the button was used. */
  function spin(speed) {
    if (!mayTurn()) return;
    freshTitles();
    const n = wheel.on.length, size = 360 / n, pick = randomBelow(n), won = wheel.on[pick], start = wheel.at;
    const byHand = typeof speed === 'number', way = byHand && speed < 0 ? -1 : 1, v = byHand ? Math.min(2400, Math.max(420, Math.abs(speed))) : 0;
    // the pick is made first, so a throw is just as fair; the wheel then turns until that slice is at the arrow
    const aim = -pick * size + (Math.random() - 0.5) * size * 0.7, far = start + way * (byHand ? v * (3 + v / 1200) / 3 : 1980);
    const to = far + ((((aim - far + 180) % 360) + 360) % 360) - 180;
    // a throw starts at the speed of your finger and slows down from there
    const power = byHand ? 3 : 4, time = byHand ? 3000 * Math.abs(to - start) / v : 4600;
    const land = () => {
      wheel.spinning = null; wheel.winner = won;
      wheel.at = ((to % 360) + 360) % 360;
      $('disc').style.transform = `rotate(${wheel.at}deg)`;
      render();
      $('say').textContent = '';
      setTimeout(() => { if (wheel.winner === won) $('say').textContent = `${tr('Dit wordt het', 'You’re watching')}: ${nameIn(won)}`; }, 60);
      if (!calm.matches) { confetti(); ticked = 0; tick(18); }
    };
    if (calm.matches) { land(); return; }
    let frame = 0, began = 0;
    const step = (now) => {
      began ||= now;
      const p = Math.min(1, (now - began) / time);
      turnTo(start + (to - start) * (1 - (1 - p) ** power));
      if (p < 1) frame = requestAnimationFrame(step); else land();
    };
    frame = requestAnimationFrame(step);
    wheel.spinning = { cancel: () => cancelAnimationFrame(frame) };
    render();
  }
  /** Turning by hand: the disc follows your finger, and a flick throws it. */
  function holdWheel() {
    const disc = $('grip') || $('disc');
    let held = null;
    const angle = (e) => { const r = $('wheel').getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
    disc.addEventListener('pointerdown', (e) => {
      if ($('grip') && !touch) touch = { id: e.pointerId, x: e.clientX, right: $('grip').checked }; // also during a turn, to feel the titles pass
      if (held || e.button || !mayTurn()) return;
      held = { id: e.pointerId, x: e.clientX, y: e.clientY, last: angle(e), on: null, trail: [] };
      disc.setPointerCapture(e.pointerId);
    });
    disc.addEventListener('pointermove', (e) => {
      if (touch && e.pointerId === touch.id) touch.x = e.clientX;
      if (!held || e.pointerId !== held.id) return;
      if (!held.on) {
        if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 6) return;
        if (!mayTurn()) { held = null; return; }
        freshTitles(); render();
        held.on = wheel.on; held.last = angle(e);
      }
      if (held.on !== wheel.on || wheel.spinning) { held = null; return; } // the titles changed meanwhile
      const now = angle(e), by = ((now - held.last + 540) % 360) - 180;
      held.last = now;
      turnTo(wheel.at + by);
      held.trail.push([e.timeStamp, wheel.at]);
      held.trail = held.trail.filter(([t]) => e.timeStamp - t < 100);
    });
    const release = (e) => {
      if (touch && e.pointerId === touch.id) { touch = null; $('grip').style.left = ''; }
      if (!held || e.pointerId !== held.id) return;
      const { on, trail } = held;
      held = null;
      const [first, last] = [trail[0], trail.at(-1)];
      if (e.type !== 'pointerup' || on !== wheel.on || trail.length < 2 || e.timeStamp - last[0] > 80 || last[0] === first[0]) return;
      const speed = (last[1] - first[1]) / (last[0] - first[0]) * 1000;
      if (Math.abs(speed) > 90) spin(speed); // slower than that is only moving it
    };
    disc.addEventListener('pointerup', release);
    disc.addEventListener('pointercancel', release);
  }
  function confetti() {
    const el = document.createElement('div'), r = (a, b) => a + Math.random() * (b - a);
    el.className = 'confetti';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = [...Array(26)].map((_, i) => {
      const round = i % 3 === 0, w = round ? r(8, 12) : r(6, 9);
      return `<i style="--c:${['#1B4FCB', '#82B4FF', '#DCE9FF', '#3E7BF0', '#A9CBFF'][i % 5]};--w:${w}px;--h:${round ? w : r(12, 18)}px;--x:${r(-190, 190)}px;--y:${r(-230, -50)}px;--r:${r(-260, 260)}deg;--t:${r(1.2, 1.9)}s"></i>`;
    }).join('');
    $('wheel-card').appendChild(el);
    setTimeout(() => el.remove(), 2000);
  }

  // ---------------------------------------------------------------- icons
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (d, w = 1.9) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ICON = {
    close: icon('M6 6l12 12M18 6 6 18', 2.4), check: icon('M5 12.5l4.5 4.5L19 7.5', 3), turn: icon('M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9M19.5 4v5h-5', 2.4),
    list: icon('M7.500 4h9A1.500 1.500 0 0 1 18 5.500V20l-6-4.200L6 20V5.500A1.500 1.500 0 0 1 7.500 4z', 2.1), seen: icon('M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM8.300 12.300l2.600 2.600 4.900-5.300', 2.1),
    chevron: '<svg class="chevron" viewBox="0 0 8 13" aria-hidden="true"><path d="M1.5 1.5 6.5 6.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  /** The logo: kiesje in Inter Black, with a little bucket of popcorn as the dot on the j. */
  const WORDMARK = `<svg class="wordmark" viewBox="0 -880 3000 1100" role="img" aria-label="kiesje"><path fill="currentColor" d="M49.8 0H246.1V-155.3L275.4 -192.4L386.7 0H610.4L419.9 -306.6L605.5 -545.9H384.8L252.9 -362.3H246.1V-727.5H49.8ZM656.2 0H852.5V-545.9H656.2ZM753.9 -601.6C807.1 -601.6 850.6 -641.6 850.6 -691.4C850.6 -741.2 807.1 -781.2 753.9 -781.2C700.7 -781.2 657.2 -741.2 657.2 -691.4C657.2 -641.6 700.7 -601.6 753.9 -601.6ZM1213.9 9.8C1353 9.8 1444.8 -51.8 1472.7 -149.9L1299.8 -175.3C1288.1 -145 1257.8 -127.9 1217.8 -127.9C1163.6 -127.9 1127.4 -160.2 1125 -227.5H1480.5V-272.5C1480.5 -446.3 1374 -552.7 1209 -552.7C1040 -552.7 932.6 -440.4 932.6 -271.5C932.6 -94.7 1038.6 9.8 1213.9 9.8ZM1126.5 -335C1132.3 -386.7 1161.1 -415 1210.9 -415C1260.7 -415 1289.6 -386.7 1295.4 -335ZM1802.2 9.8C1958 9.8 2071.3 -63.5 2071.3 -180.7C2071.3 -261.2 2016.6 -308.6 1905.3 -328.1L1793.9 -347.7C1752.9 -355 1742.2 -370.6 1742.2 -386.7C1742.2 -409.2 1769 -421.9 1802.7 -421.9C1840.8 -421.9 1872.1 -405.8 1880.9 -370.1L2053.7 -395C2036.6 -494.1 1943.4 -552.7 1798.8 -552.7C1642.6 -552.7 1546.9 -488.8 1546.9 -375C1546.9 -289.1 1602.1 -234.9 1712.9 -214.8L1809.6 -197.3C1852.5 -189.5 1872.1 -178.2 1872.1 -157.2C1872.1 -134.8 1849.6 -123 1811 -123C1755.4 -123 1728.5 -147 1715.8 -189.9L1534.2 -163.6C1552.7 -56.2 1653.8 9.8 1802.2 9.8ZM2146.5 -545.9V14.6C2146.5 45.9 2132.3 59.6 2085 59.6H2062.5V204.1H2102.5C2246.1 204.1 2342.8 162.1 2342.8 18.6V-545.9ZM2704.1 9.8C2843.3 9.8 2935.1 -51.8 2962.9 -149.9L2790 -175.3C2778.3 -145 2748 -127.9 2708 -127.9C2653.8 -127.9 2617.7 -160.2 2615.2 -227.5H2970.7V-272.5C2970.7 -446.3 2864.3 -552.7 2699.2 -552.7C2530.3 -552.7 2422.9 -440.4 2422.9 -271.5C2422.9 -94.7 2528.8 9.8 2704.1 9.8ZM2616.7 -335C2622.6 -386.7 2651.4 -415 2701.2 -415C2751 -415 2779.8 -386.7 2785.6 -335Z"/><g transform="translate(2245 -622)"><g fill="var(--corn)"><circle cx="-76" cy="-158" r="54"/><circle cx="76" cy="-158" r="54"/><circle cy="-192" r="66"/></g><path d="M-128 -142H128L94 0H-94Z" fill="var(--logo)" stroke="var(--logo)" stroke-width="16" stroke-linejoin="round"/></g></svg>`;
  const NAV = [
    ['pick', ['Draaien', 'Spin'], 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 3.500v6M12 14.500v6M3.500 12h6M14.500 12h6M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z'],
    ['discover', ['Ontdekken', 'Discover'], 'M5.500 4.500h13A2 2 0 0 1 20.500 6.500v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM8.500 20h7M10.500 8.200v4.600l3.800-2.300z'],
    ['list', ['Kijklijst', 'Watchlist'], 'M7.500 4h9A1.500 1.500 0 0 1 18 5.500V20l-6-4.200L6 20V5.500A1.500 1.500 0 0 1 7.500 4z'],
    ['seen', ['Gezien', 'Watched'], 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM8.300 12.300l2.600 2.600 4.900-5.300'],
    ['settings', ['Instellingen', 'Settings'], 'M4 7.5h8M17 7.5h3M4 16.5h3M12 16.5h8M14.5 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM9.5 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z'],
  ];

  const tabName = (id) => tr(...NAV.find((n) => n[0] === id)[1]);

  // ---------------------------------------------------------------- the tabs
  const kinds = (all) => [...(all ? [['all', tr('Alles', 'All')]] : []), ['film', tr('Films', 'Movies')], ['serie', tr('Series', 'Shows')]];
  const manyOf = (type) => (type === 'film' ? tr('films', 'movies') : tr('series', 'shows'));
  const oneOf = (t) => (t.type === 'film' ? tr('Film', 'Movie') : tr('Serie', 'Show'));
  const segment = (action, options, current, label) => `<div class="segment${options.length === 2 ? ' two' : ''}" role="group" aria-label="${label}">${options.map(([id, l]) => `<button data-action="${action}" data-id="${id}" aria-pressed="${id === current}" class="${id === current ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const servicesText = (t) => t.services.map((s) => nameOf(SERVICES, s)).join(', ');
  const kindText = (t) => [oneOf(t), t.year].filter(Boolean).join(' · ');
  const blank = (title, text, button, to = 'settings') => `<div class="blank">${figure('empty')}<h2>${title}</h2><p>${text}</p>${button ? `<button class="primary-button" data-action="tab" data-id="${to}">${button}</button>` : ''}</div>`;
  const noServices = () => blank(tr('Welke diensten heb je?', 'Which services do you have?'), tr('Kies je streamingdiensten en genres, dan weet kiesje waar het uit kan kiezen.', 'Choose your streaming services and genres, so kiesje knows what to pick from.'), tr('Kies je diensten', 'Choose your services'));
  const nothing = () => blank(tr('Niets gevonden', 'Nothing found'), tr('Er past niets bij deze diensten en genres. Kies er een paar bij.', 'Nothing matches these services and genres. Add a few more.'), tr('Pas je keuzes aan', 'Change your choices'));
  const note = () => (live.failed ? `<p class="section-footer warn">${failText()}</p>` : '');

  /** The two buttons for a title: on the kijklijst and Gezien. A title is on one of them at most. */
  function marks(t, look, isListed, isSeen) {
    const one = (kind, label, off, now) => `<button class="mark${now ? ' on' : ''}" data-action="mark" data-kind="${kind}" data-id="${esc(t.id)}" aria-pressed="${now}" aria-label="${esc(`${nameIn(t)}: ${now ? off : label}`)}">${ICON[kind]}${look === 'small' ? '' : `<span>${look === 'long' ? (now ? off : label) : tabName(kind)}</span>`}</button>`;
    return `<div class="marks ${look}">${one('list', tr('Zet op kijklijst', 'Add to watchlist'), tr('Haal van kijklijst', 'Remove from list'), isListed(t))}${one('seen', tr('Al gezien', 'Watched it'), tr('Toch niet gezien', 'Not watched'), isSeen(t))}</div>`;
  }
  /** Puts a title on a list, or takes it off when it is on there already. */
  function mark(kind, id) {
    const t = find(id);
    if (!t) return;
    const before = { list: state.list, seen: state.seen }, was = on(kind)(t), place = kind === 'list' ? tr('je kijklijst', 'your watchlist') : tabName('seen');
    for (const k of ['list', 'seen']) state[k] = Object.fromEntries(Object.entries(state[k]).filter(([, x]) => !same(x, t)));
    if (!was) state[kind][t.id] = { id: t.id, type: t.type, name: t.name, year: t.year, genres: t.genres, services: t.services, about: t.about, poster: t.poster, lang: t.lang || 'nl', at: Date.now() };
    save('list', 'seen'); closeSheet(); refill(); render();
    if (!kept) { toast(lostText()); return; }
    toast(`${nameIn(t)} ${was ? tr(`is van ${place} af`, `is off ${place}`) : tr(`staat ${kind === 'list' ? 'op' : 'bij'} ${place}`, `is ${kind === 'list' ? 'on' : 'in'} ${place}`)}.`, () => { Object.assign(state, before); save('list', 'seen'); refill(); });
  }

  function renderPick() {
    const mine = state.source === 'list', n = wheelPool().length, ready = (mine || state.services.length) && n, busy = waiting();
    setHTML('source', segment('source', [['new', tr('Nieuwe tips', 'New picks')], ['list', tr('Mijn kijklijst', 'My watchlist')]], state.source, tr('Waaruit kiest het rad?', 'What does the wheel pick from?')));
    setHTML('type', segment('type', kinds(true), state.type, tr('Wat wil je zien?', 'What do you want to see?')));
    $('type').hidden = !mine && !state.services.length;
    $('wheel-card').hidden = $('spin').hidden = !ready;
    setHTML('pick-blank', n && ready ? '' : mine ? blank(Object.keys(state.list).length ? tr(`Geen ${manyOf(state.type)} op je kijklijst`, `No ${manyOf(state.type)} on your watchlist`) : tr('Je kijklijst is nog leeg', 'Your watchlist is empty'), tr('Zet bij Ontdekken titels op je kijklijst, dan kan het rad daaruit kiezen.', 'Add titles to your watchlist in Discover, and the wheel can pick from them.'), tr('Naar Ontdekken', 'Go to Discover'), 'discover') : !state.services.length ? noServices() : nothing());
    if (!ready) return;
    const w = wheel.winner, spinning = !!wheel.spinning;
    $('wheel-card').dataset.mood = busy || spinning ? 'spin' : w ? 'good' : 'calm';
    setHTML('disc', wheelSVG());
    document.querySelectorAll('.slice').forEach((s) => { const won = wheel.on[s.dataset.i] === w; s.classList.toggle('off', !!w && !won); s.classList.toggle('win', !!w && won); });
    setHTML('hub-in', figure(busy || spinning ? 'spin' : w ? 'good' : 'calm', true));
    setHTML('result', w ? `<button class="won" data-action="title" data-id="${esc(w.id)}"><span><small>${esc(kindText(w))} · ${esc(servicesText(w))}</small><b>${esc(nameIn(w))}</b></span>${ICON.chevron}</button>${marks(w, 'wide', on('list'), on('seen'))}`
      : `<div class="ask"><b>${busy ? tr('Aanbod ophalen', 'Getting titles') : spinning ? tr('Even kiezen', 'Choosing') : tr('Wat gaan we kijken?', 'What are we watching?')}</b><small>${live.failed && !mine ? esc(failText()) : busy ? tr('Een paar tellen', 'Just a moment') : n === 1 ? (mine ? tr('Er staat maar één titel. Zet er nog een bij om te draaien.', 'There’s only one title. Add another to spin.') : tr('Er is nog maar één titel over. Kies er genres of diensten bij.', 'Only one title left. Add genres or services.')) : mine ? tr(`Uit ${n} titels op je kijklijst`, `From ${n} titles on your watchlist`) : tr(`Uit ${n} nieuwe titels. Geef het rad een zwieper.`, `From ${n} new titles. Give the wheel a spin.`)}</small></div>`);
    setHTML('spin-in', `${ICON.turn}<span>${spinning ? tr('Even kiezen', 'Choosing') : w ? tr('Draai nog een keer', 'Spin again') : tr('Draai het rad', 'Spin the wheel')}</span>`);
    for (const id of ['spin', 'hub']) if (spinning || busy || n < 2) $(id).setAttribute('aria-disabled', 'true'); else $(id).removeAttribute('aria-disabled');
  }

  const tile = (t, genre, big) => `<span class="tile g-${genre}${big ? ' big' : ''}"><b>${esc(nameIn(t))}</b><small>${esc(servicesText(t))}</small>${t.poster ? `<img src="${POSTER}${t.poster}" alt="" loading="lazy">` : ''}</span>`;
  let mix = {}; // the order of the titles on the shelves, until you ask for others
  function renderDiscover() {
    const isListed = on('list'), isSeen = on('seen');
    const all = pool(state.shelf), shelves = GENRES.filter((g) => !state.genres.length || state.genres.includes(g[0])).map(([id]) => {
      const items = all.filter((t) => t.genres.includes(id));
      for (const t of items) mix[t.id] ??= Math.random();
      return { id, name: genreOf(id), items: items.sort((a, b) => mix[a.id] - mix[b.id]) };
    });
    const full = shelves.filter((s) => s.items.length), none = shelves.filter((s) => !s.items.length).map((s) => s.name.toLowerCase());
    setHTML('tab-discover', `${segment('shelf', kinds(), state.shelf, tr('Films of series', 'Movies or shows'))}
      ${!state.services.length ? noServices() : live.busy ? blank(tr('Aanbod ophalen', 'Getting titles'), tr('Een paar tellen.', 'Just a moment.')) : !full.length ? nothing() : `<div class="page-head"><h1>${state.shelf === 'film' ? tr('Films', 'Movies') : tr('Series', 'Shows')} ${tr('voor jou', 'for you')}</h1><button class="other" data-action="other">${ICON.turn}${tr('Andere', 'Others')}</button></div>${note()}
      ${full.map((s) => `<section class="shelf"><h2>${s.name}</h2><div class="cards" id="cards-${s.id}">${s.items.slice(0, 12).map((t) => `<div class="card"><button class="open" data-action="title" data-id="${esc(t.id)}" data-genre="${s.id}" aria-label="${esc(`${nameIn(t)}, ${kindText(t)}, ${servicesText(t)}`)}">${tile(t, s.id)}<span class="under">${esc(t.poster ? nameIn(t) : t.year || oneOf(t))}</span></button>${marks(t, 'small', isListed, isSeen)}</div>`).join('')}</div></section>`).join('')}
      ${none.length ? `<p class="section-footer">${tr('Geen', 'No')} ${manyOf(state.shelf)} ${tr('gevonden bij', 'found for')} ${none.join(', ')}.</p>` : ''}`}`);
  }

  let listType = 'all'; // which part of the kijklijst and Gezien you see
  function renderList(kind) {
    const isListed = on('list'), isSeen = on('seen'), all = Object.values(state[kind]).sort((a, b) => b.at - a.at), items = all.filter((t) => listType === 'all' || t.type === listType);
    const empty = kind === 'list' ? [tr('Je kijklijst is nog leeg', 'Your watchlist is empty'), tr('Tik bij het rad of bij Ontdekken op het lintje om een film of serie te bewaren voor later.', 'Tap the bookmark at the wheel or in Discover to save a movie or show for later.')] : [tr('Nog niets gezien', 'Nothing watched yet'), tr('Tik bij het rad of bij Ontdekken op het vinkje. Wat je gezien hebt, komt niet meer op het rad.', 'Tap the checkmark at the wheel or in Discover. What you’ve watched won’t come up on the wheel again.')];
    setHTML(`tab-${kind}`, `<div class="page-head"><h1>${tabName(kind)}</h1>${all.length ? `<span class="amount">${items.length} ${items.length === 1 ? tr('titel', 'title') : tr('titels', 'titles')}</span>` : ''}</div>
      ${!all.length ? blank(...empty) : `${segment('kind', kinds(true), listType, tr('Wat wil je zien?', 'What do you want to see?'))}
      ${items.length ? `<div class="group list titles">${items.map((t) => `<div class="title-row"><button class="open" data-action="title" data-id="${esc(t.id)}"><span class="thumb g-${t.genres[0] || 'misdaad'}">${ICON[kind]}${t.poster ? `<img src="${POSTER}${t.poster}" alt="" loading="lazy">` : ''}</span><span class="what"><b>${esc(nameIn(t))}</b><small>${esc([kindText(t), servicesText(t)].filter(Boolean).join(' · '))}</small></span></button>${marks(t, 'small', isListed, isSeen)}</div>`).join('')}</div>`
      : `<p class="section-footer">${tr('Hier staan nog geen', 'There are no')} ${manyOf(listType)}${tr('', ' here yet')}.</p>`}
      ${kind === 'seen' ? `<button class="primary-button wide quiet" data-action="clear-seen">${tr('Maak deze lijst leeg', 'Empty this list')}</button>` : ''}`}`);
  }

  const lostText = () => tr('Bewaren lukt niet op dit toestel. Je keuzes verdwijnen als je kiesje sluit.', 'This device can’t save. Your choices disappear when you close kiesje.');
  function renderSettings() {
    const chips = (action, list, on) => `<div class="chips">${list.map(([id, name]) => `<button data-action="${action}" data-id="${id}" aria-pressed="${on.includes(id)}" class="${on.includes(id) ? 'on' : ''}">${on.includes(id) ? ICON.check : ''}${name}</button>`).join('')}</div>`;
    const counts = state.services.length ? `${pool('film').length} ${manyOf('film')} ${tr('en', 'and')} ${pool('serie').length} ${manyOf('serie')}` : '';
    const thin = !live.titles && state.services.filter((s) => STARTERS[s].length < 10).map((s) => nameOf(SERVICES, s));
    setHTML('tab-settings', `<div class="page-head"><h1>${tabName('settings')}</h1><div class="segment two lang" role="group" aria-label="Taal / Language">${[['nl', 'NL', 'Nederlands'], ['en', 'EN', 'English']].map(([id, l, name]) => `<button data-action="lang" data-id="${id}" lang="${id}" aria-label="${name}" aria-pressed="${id === state.lang}" class="${id === state.lang ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      ${kept ? '' : `<p class="section-footer warn first">${lostText()}</p>`}
      <div class="section-title first">${tr('Mijn streamingdiensten', 'My streaming services')}</div>${chips('service', SERVICES, state.services)}
      ${thin && thin.length ? `<p class="section-footer">${tr('Voor', 'For')} ${thin.join(', ').replace(/, ([^,]*)$/, tr(' en $1', ' and $1'))} ${tr('staan er nog weinig titels in. Het live aanbod hieronder lost dat op.', 'there are only a few titles so far. The live titles below fix that.')}</p>` : ''}
      <div class="section-title">${tr('Genres die ik leuk vind', 'Genres I like')}</div>${chips('genre', GENRES.map((g) => [g[0], genreOf(g[0])]), state.genres)}
      <p class="section-footer">${state.genres.length ? '' : tr('Niets gekozen, dus alle genres doen mee. ', 'None chosen, so all genres count. ')}${counts ? tr(`Nu ${counts} om uit te kiezen.`, `Now ${counts} to choose from.`) : ''}</p>
      <div class="section-title">${tr('Live aanbod', 'Live titles')}</div>
      ${DEMO ? `<div class="group"><div class="row">${tr('In dit voorbeeld kiest kiesje uit een vaste selectie. Het live aanbod werkt pas als de app op internet staat.', 'In this preview kiesje picks from a fixed selection. Live titles only work once the app is online.')}</div></div>`
    : state.key ? `<div class="group list"><div class="row"><span>${live.busy ? tr('Aanbod ophalen', 'Getting titles') : live.titles ? tr('Staat aan', 'On') : tr('Nu even niet', 'Not right now')}</span><span class="row-value">${live.titles ? `${live.titles.length} ${tr('titels', 'titles')}` : ''}</span></div><button class="row danger" data-action="forget-key"><span>${tr('Verwijder de sleutel', 'Remove the key')}</span></button></div>${note()}`
      : `<div class="group"><input class="field" id="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="${tr('Sleutel van TMDB', 'TMDB key')}" placeholder="${tr('Plak hier je TMDB-sleutel', 'Paste your TMDB key here')}"></div><button class="primary-button wide" data-action="save-key">${tr('Zet het live aanbod aan', 'Turn on live titles')}</button><p class="section-footer">${tr('Nu kiest kiesje uit een vaste selectie. Met een gratis sleutel van', 'Right now kiesje picks from a fixed selection. With a free key from')} <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noopener">themoviedb.org</a> ${tr('ziet het wat er vandaag in Nederland op jouw diensten staat. De sleutel blijft op dit toestel.', 'it sees what’s on your services in the Netherlands today. The key stays on this device.')}</p>`}
      <div class="section-title">${tr('Weergave', 'Appearance')}</div>${segment('theme', [['auto', tr('Automatisch', 'Automatic')], ['light', tr('Licht', 'Light')], ['dark', tr('Donker', 'Dark')]], state.theme, tr('Weergave', 'Appearance'))}
      <div class="section-title">${tr('Over', 'About')}</div><p class="section-footer first">kiesje ${VERSION}. ${tr('Het aanbod van streamingdiensten verandert. Tik bij een titel op Waar te kijken om het na te gaan.', 'What streaming services offer changes. Tap Where to watch on a title to check.')}${DEMO ? '' : ` This product uses the TMDB API but is not endorsed or certified by TMDB. ${tr('Gegevens over waar je kunt kijken komen van JustWatch.', 'Data on where to watch comes from JustWatch.')}`}</p>`);
  }

  // ---------------------------------------------------------------- the page
  let tab = 'pick', sheet = null, sheetFrom = null, scroller = null, toastTimer = 0, undo = null;
  const tabScroll = {}, drawn = {};
  const $ = (id) => document.getElementById(id);
  /** Only touches the page where something changed, so the character keeps moving smoothly. */
  function setHTML(id, html) { if (drawn[id] !== html) { drawn[id] = html; $(id).innerHTML = html; } }

  function build() {
    $('app').innerHTML = `${FIGURE_DEFS}<div class="backdrop" aria-hidden="true"><i></i><i></i><i></i></div>
      <main id="scroller" class="scroller"><div class="page"><header class="top with-home">${homeButton(state.lang)}${WORDMARK}<span id="count"></span></header>
        <div data-tab="pick" id="tab-pick"><div id="source"></div><div id="type"></div><div id="pick-blank"></div>
          <section class="wheel-card" id="wheel-card"><div class="space" id="space"><div class="wheel" id="wheel"><div class="disc" id="disc"></div>${IOS ? '<input type="checkbox" switch class="grip" id="grip" tabindex="-1" aria-hidden="true">' : ''}<div class="arrow" aria-hidden="true"></div><button class="hub" id="hub" data-action="spin"><span class="in" id="hub-in"></span>${TAP}</button></div></div><div class="result" id="result"></div></section>
          <button class="primary-button wide spin" id="spin" data-action="spin"><span class="in" id="spin-in"></span>${TAP}</button><div class="sr" id="say" role="status"></div></div>
        <div data-tab="discover" id="tab-discover" hidden></div><div data-tab="list" id="tab-list" hidden></div><div data-tab="seen" id="tab-seen" hidden></div><div data-tab="settings" id="tab-settings" hidden></div></div></main>
      <nav class="nav" id="nav">${NAV.map(([id, , d]) => `<button data-action="tab" data-id="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span></span></button>`).join('')}</nav>
      <div class="dim" id="dim" data-action="close" hidden></div>
      <section class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1" hidden><div class="sheet-grab" aria-hidden="true"></div>
        <header class="sheet-head"><h2 id="sheet-title"></h2><button class="round-button" data-action="close" id="sheet-close">${ICON.close}</button></header><div class="sheet-body" id="sheet-body"></div></section>
      <div class="toast" id="toast" role="status"></div>${IOS ? '<div class="haptic" aria-hidden="true"><input type="checkbox" switch id="haptic" tabindex="-1"><label id="haptic-label" for="haptic"></label></div>' : ''}`;
    scroller = $('scroller');
    holdWheel();
    resetWheel();
  }
  /** The words that build() puts on the page once. */
  function applyLang() {
    document.documentElement.lang = state.lang;
    $('hub').setAttribute('aria-label', tr('Draai het rad', 'Spin the wheel'));
    $('nav').setAttribute('aria-label', tr('Navigatie', 'Navigation'));
    $('sheet-close').setAttribute('aria-label', tr('Sluit', 'Close'));
    for (const b of document.querySelectorAll('.nav button')) b.querySelector('span').textContent = tabName(b.dataset.id);
  }
  function render() {
    // a redrawn button keeps the focus, and a redrawn shelf its place
    const was = document.activeElement, key = was && was.dataset && was.dataset.action ? `[data-action="${was.dataset.action}"]${was.dataset.id ? `[data-id="${CSS.escape(was.dataset.id)}"]` : ''}` : '';
    const typed = $('key') && $('key').value, places = [...document.querySelectorAll('.cards')].map((c) => [c.id, c.scrollLeft]);
    document.querySelector('.page').classList.toggle('fit', tab === 'pick');
    for (const s of document.querySelectorAll('[data-tab]')) s.hidden = s.dataset.tab !== tab;
    $('count').textContent = state.services.length > 2 ? `${state.services.length} ${tr('diensten', 'services')}` : state.services.map((s) => nameOf(SERVICES, s)).join(tr(' en ', ' and '));
    ({ pick: renderPick, discover: renderDiscover, list: () => renderList('list'), seen: () => renderList('seen'), settings: renderSettings })[tab]();
    fitWheel();
    if (typed && $('key')) $('key').value = typed;
    for (const [id, left] of places) if ($(id)) $(id).scrollLeft = left;
    for (const b of document.querySelectorAll('.nav button')) {
      b.classList.toggle('on', b.dataset.id === tab);
      if (b.dataset.id === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    if (key && !was.isConnected && !sheet) { const el = document.querySelector(key); if (el) el.focus({ preventScroll: true }); }
  }
  /** As large as fits in the card. */
  function fitWheel() { const s = $('space'); if (tab === 'pick' && s.clientWidth) $('wheel').style.setProperty('--size', `${Math.floor(Math.min(s.clientWidth - 26, s.clientHeight, 440))}px`); }
  function showTab(next) {
    if (next === tab) { scroller.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); return; }
    tabScroll[tab] = scroller.scrollTop;
    tab = next;
    render();
    scroller.scrollTop = tabScroll[tab] || 0;
    if (tab !== 'settings') loadLive(); // your choices are complete now
  }

  function openSheet(id, genre) {
    const t = find(id);
    if (!t) return;
    const el = $('sheet'), dim = $('dim'), g = genre || t.genres[0] || 'misdaad';
    sheetFrom = document.activeElement;
    sheet = { id };
    $('toast').classList.remove('open');
    $('sheet-title').textContent = kindText(t);
    const facts = [[tr('Te zien op', 'Watch it on'), servicesText(t)], ['Genre', t.genres.map(genreOf).join(', ')]].filter((r) => r[1]);
    $('sheet-body').innerHTML = `<div class="about">${tile(t, g, true)}<div><h3>${esc(nameIn(t))}</h3><dl>${facts.map(([l, v]) => `<dt>${l}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div></div>
      <p class="story" id="story">${esc(aboutIn(t) || tr('Er is nog geen beschrijving in het Nederlands.', 'There is no description in English yet.'))}</p>
      ${marks(t, 'long', on('list'), on('seen'))}
      <a class="primary-button wide" href="https://www.justwatch.com/nl/zoek?q=${encodeURIComponent(nameIn(t))}" target="_blank" rel="noopener">${tr('Waar te kijken', 'Where to watch')}</a>`;
    el.hidden = dim.hidden = false;
    $('sheet-body').scrollTop = 0;
    if ($('story').scrollHeight > $('story').clientHeight + 2) $('story').tabIndex = 0; // only on a small screen: the text scrolls, the buttons stay
    el.getBoundingClientRect(); // so that it slides from below
    el.classList.add('open'); dim.classList.add('open');
    markSheet();
    el.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!sheet) return;
    const el = $('sheet'), dim = $('dim');
    document.activeElement.blur();
    sheet = null;
    el.classList.remove('open'); dim.classList.remove('open');
    markSheet();
    if (sheetFrom && sheetFrom.isConnected) sheetFrom.focus({ preventScroll: true });
    setTimeout(() => { if (!sheet) el.hidden = dim.hidden = true; }, 340);
  }
  /** The tab behind an open sheet can't be used, and the bar at the top gets just as dark. */
  function markSheet() { document.querySelectorAll('#scroller, .nav').forEach((x) => { x.inert = !!sheet; }); applyTheme(); }

  function toast(text, back) {
    const el = $('toast');
    undo = back || null;
    el.innerHTML = `<span>${esc(text)}</span>${back ? `<button data-action="undo">${tr('Zet terug', 'Undo')}</button>` : ''}`;
    el.classList.add('open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('open'), back ? 6000 : 3500);
  }

  /** Same as in buitje and restje: iOS can make the page taller than the visible screen in a Home Screen app. */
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
    document.querySelector('.page').classList.toggle('tiny', visible < 620);
    fitWheel();
  }

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  /** Automatisch follows the phone; Licht and Donker always win. */
  function applyTheme() {
    const viewer = DEMO && document.documentElement.dataset.theme; // the preview's own light/dark button
    const dark = state.theme === 'dark' || (state.theme !== 'light' && (viewer ? viewer === 'dark' : systemDark.matches));
    document.documentElement.classList.toggle('dark', dark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = sheet ? (dark ? '#050912' : '#757D8B') : dark ? '#0D1526' : '#DCE7F7';
  }

  // ---------------------------------------------------------------- actions
  const toggle = (key, id) => { state[key] = state[key].includes(id) ? state[key].filter((x) => x !== id) : [...state[key], id]; const could = kept; save(key); resetWheel(); render(); if (could && !kept) toast(lostText()); };
  const ACTIONS = {
    spin: () => spin(), close: closeSheet, tab: (el) => showTab(el.dataset.id),
    undo() { if (undo) undo(); undo = null; $('toast').classList.remove('open'); render(); },
    title: (el) => openSheet(el.dataset.id, el.dataset.genre),
    source(el) { state.source = el.dataset.id; save('source'); resetWheel(); render(); },
    type(el) { state.type = el.dataset.id; save('type'); resetWheel(); render(); },
    shelf(el) { state.shelf = el.dataset.id; save('shelf'); render(); document.querySelectorAll('.cards').forEach((c) => { c.scrollLeft = 0; }); },
    other() { mix = {}; render(); document.querySelectorAll('.cards').forEach((c) => { c.scrollLeft = 0; }); },
    service: (el) => toggle('services', el.dataset.id), genre: (el) => toggle('genres', el.dataset.id),
    mark: (el) => mark(el.dataset.kind, el.dataset.id),
    kind(el) { listType = el.dataset.id; render(); },
    'clear-seen'() { const old = state.seen; state.seen = {}; save('seen'); refill(); render(); toast(tr('De lijst is leeg. Alles doet weer mee.', 'The list is empty. Everything can come up again.'), () => { state.seen = old; save('seen'); refill(); }); },
    'save-key'() {
      const key = $('key').value.trim();
      if (!/^([0-9a-f]{32}|[\w-]+\.[\w-]+\.[\w-]+)$/i.test(key)) { toast(tr('Dat lijkt geen TMDB-sleutel. Kopieer hem nog eens.', 'That doesn’t look like a TMDB key. Copy it again.')); return; }
      $('key').value = '';
      state.key = key; save('key');
      if (!state.services.length) toast(tr('Kies ook je streamingdiensten.', 'Choose your streaming services too.'));
      render(); loadLive();
    },
    'forget-key'() { state.key = ''; save('key'); LS.set('live', null); loadLive(); render(); },
    lang(el) {
      if (state.lang === el.dataset.id) return;
      state.lang = el.dataset.id; save('lang');
      $('toast').classList.remove('open');
      applyLang(); render(); loadLive(); translateLists();
    },
    theme(el) { state.theme = el.dataset.id; save('theme'); applyTheme(); render(); },
  };
  document.addEventListener('click', (e) => { const el = e.target.closest('[data-action]'); if (el && ACTIONS[el.dataset.action]) ACTIONS[el.dataset.action](el); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'Enter' && e.target.id === 'key') { e.preventDefault(); ACTIONS['save-key'](); }
  });
  // a poster that doesn't load makes room for the title behind it
  document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
  // iOS can leave the page shifted up after the keyboard closes.
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input')) window.scrollTo(0, 0); }, 50));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !wheel.spinning && !sheet && tab !== 'settings') loadLive(); }); // a new day
  window.addEventListener('resize', fitScreen);
  window.addEventListener('pageshow', fitScreen);
  for (const ms of [300, 1200]) setTimeout(fitScreen, ms); // iOS settles the size shortly after launch
  systemDark.addEventListener('change', applyTheme);
  if (DEMO) new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ---------------------------------------------------------------- start
  function start(hot) {
    if (hot && hot.state) { load((k) => hot.state[k]); if (NAV.some((n) => n[0] === hot.tab)) tab = hot.tab; }
    build(); applyLang(); applyTheme(); render(); fitScreen(); loadLive(); translateLists();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ tab, state: { ...state, key: '' } }));
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);

  if (!DEMO) {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* not allowed */ }
  }
})();
