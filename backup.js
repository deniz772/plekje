/* plekje: one backup of all apps, as a file. Used by the settings of the start screen.
   A file is checked completely before anything on the phone is replaced. */
const plekjeBackup = (() => {
  // Everything the apps save, except what they can fetch again (kiesje.live, the weather of buitje).
  const KEYS = {
    kentekentje: ['recent'],
    rondje: ['mode', 'periods', 'days', 'cycle', 'preg', 'appts', 'past', 'bag'],
    kiesje: ['services', 'genres', 'type', 'source', 'shelf', 'list', 'seen', 'key'],
    restje: ['items', 'recipes', 'list', 'log', 'eans'],
    buitje: ['places', 'view'],
    tripje: ['trips', 'active'],
  };
  const LOOKS = ['lang', 'theme'];
  const ALL = ['plekje', ...Object.keys(KEYS)];

  const arr = Array.isArray, obj = (x) => !!x && typeof x === 'object' && !arr(x), str = (x) => typeof x === 'string';
  const day = (s) => str(s) && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s));
  const num = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const strings = (x) => arr(x) && x.every(str);
  const optional = (x, ok) => x === undefined || x === null || ok(x);

  const CHECK = {
    kentekentje: {
      recent: (l) => arr(l) && l.every((c) => obj(c) && str(c.plate) && /^[A-Z0-9]{1,8}$/.test(c.plate) && strings(c.fuels) && optional(c.defects, (d) => arr(d) && d.every(obj))),
    },
    rondje: {
      mode: (m) => m === null || m === 'cycle' || m === 'pregnancy',
      periods: (l) => arr(l) && l.every((p) => obj(p) && str(p.id) && day(p.start) && (p.end === null || (day(p.end) && p.end >= p.start))),
      days: (d) => obj(d) && Object.entries(d).every(([k, l]) => day(k) && obj(l) && optional(l.symptoms, strings) && optional(l.note, str) && optional(l.mood, str) && optional(l.flow, str)),
      cycle: (c) => obj(c) && num(c.len, 15, 60) && num(c.period, 1, 14),
      preg: (p) => p === null || (obj(p) && day(p.due) && optional(p.done, arr)),
      appts: (l) => arr(l) && l.every((a) => obj(a) && str(a.id) && str(a.title) && day(a.date) && str(a.time) && str(a.note)),
      past: (l) => arr(l) && l.every(obj),
      bag: (l) => arr(l) && l.every((x) => obj(x) && str(x.id) && str(x.name) && ['papers', 'you', 'baby', 'partner'].includes(x.cat)),
    },
    kiesje: { // kiesje itself also cleans what it reads
      services: strings, genres: strings, type: str, source: str, shelf: str, key: str,
      list: (l) => obj(l), seen: (l) => obj(l),
    },
    restje: {
      items: (l) => arr(l) && l.every((i) => obj(i) && i.id && i.name && day(i.date) && ['fridge', 'freezer', 'pantry'].includes(i.place) && ['tht', 'tgt', 'rest'].includes(i.kind)),
      recipes: (l) => arr(l) && l.every((r) => obj(r) && r.id && (str(r.starter) || (r.name && r.serves > 0 && arr(r.ingredients) && arr(r.steps)))),
      list: (l) => arr(l) && l.every((x) => obj(x) && x.id && x.name),
      log: (l) => arr(l) && l.every((x) => obj(x) && day(x.date)),
      eans: (e) => obj(e) && Object.values(e).every((x) => obj(x) && str(x.name)),
    },
  };
  // Two apps that came later: a backup from before that leaves them alone.
  const place = (p) => obj(p) && str(p.name) && Number.isFinite(p.lat) && Number.isFinite(p.lon) && optional(p.region, str);
  CHECK.buitje = { places: (l) => arr(l) && l.every(place), view: (v) => obj(v) && (v.type === 'here' || (v.type === 'place' && place(v.place))) };
  CHECK.tripje = {
    active: str,
    trips: (l) => arr(l) && l.every((t) => obj(t) && str(t.id) && str(t.name) && day(t.start) && day(t.end) && t.end >= t.start && str(t.kind)
      && arr(t.bag) && t.bag.every((x) => obj(x) && str(x.id) && str(x.name) && ['docs', 'clothes', 'wash', 'tech', 'extra'].includes(x.cat))
      && arr(t.plan) && t.plan.every((p) => obj(p) && str(p.type) && str(p.title) && str(p.id) && day(p.date) && (p.end === '' || day(p.end)) && /^(|\d\d:\d\d)$/.test(p.time) && str(p.note) && str(p.link))),
  };
  const look = (key, v) => (key === 'lang' ? ['nl', 'en'] : ['auto', 'light', 'dark']).includes(v);

  const saved = (key) => { const raw = localStorage.getItem(key); return raw === null ? undefined : JSON.parse(raw); };

  /** Everything on this phone, ready to go into a file. Throws when the phone does not let us read. */
  function collect() {
    const data = { app: 'plekje', version: 1, made: new Date().toISOString(), looks: {}, apps: {} };
    for (const app of ALL) for (const k of LOOKS) { const v = saved(`${app}.${k}`); if (look(k, v)) data.looks[`${app}.${k}`] = v; }
    const order = saved('plekje.order');
    if (strings(order)) data.looks['plekje.order'] = order;
    for (const [app, keys] of Object.entries(KEYS)) {
      data.apps[app] = {};
      for (const k of keys) { const v = saved(`${app}.${k}`); if (v !== undefined && v !== null) data.apps[app][k] = v; }
    }
    return data;
  }

  /** Reads and checks a file. Also takes a backup made in rondje or restje, which then only replaces that app. */
  function parse(text) {
    let d = JSON.parse(text);
    if (!obj(d)) throw new Error('format');
    if (d.app === 'rondje' || d.app === 'restje') {
      const own = Object.fromEntries(KEYS[d.app].filter((k) => d[k] !== undefined).map((k) => [k, d[k]]));
      d = { app: 'plekje', version: 1, made: d.made, looks: {}, apps: { [d.app]: own } };
    }
    if (d.app !== 'plekje' || d.version !== 1 || !obj(d.apps)) throw new Error('format');
    const apps = {};
    for (const [app, checks] of Object.entries(CHECK)) {
      if (d.apps[app] === undefined) continue;
      if (!obj(d.apps[app])) throw new Error('format');
      apps[app] = {};
      for (const [k, ok] of Object.entries(checks)) {
        const v = d.apps[app][k];
        if (v === undefined || v === null) continue;
        if (!ok(v)) throw new Error(`${app}.${k}`);
        apps[app][k] = v;
      }
    }
    if (!Object.keys(apps).length) throw new Error('format');
    if (apps.rondje && apps.rondje.mode === 'pregnancy' && !apps.rondje.preg) throw new Error('rondje.preg');
    const looks = {};
    for (const app of ALL) for (const k of LOOKS) { const key = `${app}.${k}`, v = obj(d.looks) ? d.looks[key] : undefined; if (look(k, v)) looks[key] = v; }
    if (obj(d.looks) && strings(d.looks['plekje.order'])) looks['plekje.order'] = d.looks['plekje.order']; // the start screen checks the names
    return { made: d.made, looks, apps };
  }

  /** Replaces the data of every app in the backup. If the phone refuses halfway, everything goes back as it was. */
  function restore({ looks, apps }) {
    const next = new Map(Object.entries(looks).map(([k, v]) => [k, JSON.stringify(v)]));
    for (const app of Object.keys(apps)) for (const k of KEYS[app]) next.set(`${app}.${k}`, apps[app][k] === undefined ? null : JSON.stringify(apps[app][k]));
    if (apps.kiesje) next.set('kiesje.live', null); // fetched again
    const old = new Map([...next.keys()].map((k) => [k, localStorage.getItem(k)]));
    const put = (map) => { for (const [k, v] of map) if (v === null) localStorage.removeItem(k); for (const [k, v] of map) if (v !== null) localStorage.setItem(k, v); };
    try { put(next); } catch (e) { for (const k of next.keys()) localStorage.removeItem(k); put(old); throw e; }
  }

  const size = (x) => (arr(x) ? x.length : obj(x) ? Object.keys(x).length : 0);
  /** What is in it, to show before replacing. Says nothing personal about rondje. */
  const count = ({ apps: { kentekentje: a, rondje: b, kiesje: c, restje: d, buitje: e, tripje: f } }) => ({
    kentekentje: a && size(a.recent), rondje: b && (b.mode || size(b.periods) || size(b.days) || size(b.appts) || size(b.past) ? 1 : 0),
    kiesje: c && size(c.list), key: !!(c && c.key), restje: d && size(d.items), buitje: e && size(e.places), tripje: f && size(f.trips),
  });

  return { collect, parse, restore, count };
})();
