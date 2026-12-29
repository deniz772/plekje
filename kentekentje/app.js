/* kentekentje: type a Dutch number plate and see the APK, the fuel, the age, the make and the model.
   Below that, in a compact grid: the state, ownership, engine, sizes and what was found at earlier APK tests.
   Data: RDW open data (opendata.rdw.nl), free, no key and no server in between.
     m9d7-ebf2  Gekentekende_voertuigen            one row per plate
     8ys7-d773  Gekentekende_voertuigen_brandstof  one row per plate and fuel
     a34c-vvps  Geconstateerde_Gebreken            one row per defect found at a test
     hx2c-gt7k  Gebreken                           what the number of a defect means
   Only the plate goes to the RDW. The plates you looked at stay on the phone (localStorage). */
(function () {
  'use strict';
  const VERSION = '1.6';
  const DEMO = window.KENTEKENTJE_DEMO || null; // set only in the preview build
  const API = 'https://opendata.rdw.nl/resource/';
  const TIMEOUT = 12000;
  const MAX_RECENT = 20;

  // ---------------------------------------------------------------- storage and state
  const LS = {
    get(key, fallback) { try { const v = JSON.parse(localStorage.getItem('kentekentje.' + key)); return v == null ? fallback : v; } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem('kentekentje.' + key, JSON.stringify(value)); } catch (e) { /* full or private mode */ } },
  };
  const state = {
    theme: LS.get('theme', 'auto'),
    lang: LS.get('lang', 'nl') === 'en' ? 'en' : 'nl',
    recent: LS.get('recent', []),  // cars, the last one you looked at first
    plate: '',                     // what is in the field, without dashes
    car: null,                     // the car on screen
    defects: '',                   // '', 'busy' or 'failed': asking for the defects of this car
    allTests: false,               // the defects of every test, in place of the details
    busy: false,
    problem: null,                 // { kind, text }: why there is no (new) answer
  };
  if (!Array.isArray(state.recent)) state.recent = [];
  state.recent = state.recent.filter((c) => c && typeof c.plate === 'string');
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------------------------------------------------------------- Dutch and English
  const t = (nl, en) => (state.lang === 'en' ? en : nl);
  const locale = () => t('nl-NL', 'en-GB');
  /** A word from the RDW. One that english.js does not have stays Dutch. */
  const word = (v) => (v && state.lang === 'en' && Object.hasOwn(EN_WORDS, v.toLowerCase()) ? EN_WORDS[v.toLowerCase()] : v);

  // ---------------------------------------------------------------- number plates
  const clean = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  /** ZK405V → ZK-405-V. A dash goes between letters and digits, and halfway a group of four. */
  function dashed(plate) {
    if (plate.length !== 6) return plate;
    const groups = plate.match(/[A-Z]+|\d+/g).flatMap((g) => (g.length === 4 ? [g.slice(0, 2), g.slice(2)] : [g]));
    return groups.join('-');
  }

  // ---------------------------------------------------------------- dates
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const day = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const today = () => iso(new Date());
  const format = (d, o) => new Intl.DateTimeFormat(locale(), o).format(d);
  const shortDate = (s) => format(day(s), { day: 'numeric', month: 'short', year: 'numeric' });
  const daysTo = (s) => Math.round((day(s) - day(today())) / 864e5);
  /** The RDW gives a date as 20280110 and, in the _dt fields, as 2028-01-10T00:00:00.000. */
  function readDate(...values) {
    for (const v of values) {
      const m = String(v ?? '').match(/^(\d{4})-?(\d\d)-?(\d\d)(?:T|$)/);
      if (m && iso(day(`${m[1]}-${m[2]}-${m[3]}`)) === `${m[1]}-${m[2]}-${m[3]}`) return `${m[1]}-${m[2]}-${m[3]}`;
    }
    return null;
  }
  function monthsBefore(s, n) {
    const d = day(s), last = new Date(d.getFullYear(), d.getMonth() - n + 1, 0, 12);
    return iso(new Date(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate()), 12));
  }
  function ageOf(s) {
    const a = day(s), b = day(today());
    const months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0);
    return { years: Math.floor(months / 12), months };
  }
  function ageText(s) {
    const { years, months } = ageOf(s);
    if (months < 1) return t('gloednieuw', 'brand new');
    if (years < 1) return `${months} ${months === 1 ? t('maand', 'month') : t('maanden', 'months')}`;
    return `${years} ${t('jaar', years === 1 ? 'year' : 'years')}`;
  }

  // ---------------------------------------------------------------- the car
  /** The RDW writes everything in capitals: VOLKSWAGEN → Volkswagen, but BMW, GTI and 320D stay. */
  const tidy = (s) => String(s || '').trim().replace(/\s+/g, ' ').split(/([ \-/])/).map((w) => (/^[A-ZÀ-Ý]{4,}$/.test(w) ? w.charAt(0) + w.slice(1).toLowerCase() : w)).join('');
  // Only what the app shows is kept on the phone. The RDW leaves out empty fields, or writes 0 or N.v.t.
  const KEEP = ['wam_verzekerd', 'openstaande_terugroepactie_indicator', 'tellerstandoordeel', 'jaar_laatste_registratie_tellerstand', 'export_indicator', 'taxi_indicator',
    'cilinderinhoud', 'aantal_cilinders', 'zuinigheidsclassificatie', 'massa_ledig_voertuig', 'toegestane_maximum_massa_voertuig', 'maximum_trekken_massa_geremd', 'maximum_massa_trekken_ongeremd',
    'aantal_zitplaatsen', 'aantal_deuren', 'inrichting', 'lengte', 'breedte', 'hoogte_voertuig', 'catalogusprijs'];
  const KEEP_FUEL = ['brandstof_omschrijving', 'nettomaximumvermogen', 'netto_max_vermogen_elektrisch', 'brandstofverbruik_gecombineerd', 'brandstof_verbruik_gecombineerd_wltp', 'co2_uitstoot_gecombineerd', 'emissie_co2_gecombineerd_wltp',
    'uitlaatemissieniveau', 'emissiecode_omschrijving', 'elektrisch_verbruik_enkel_elektrisch_wltp', 'actie_radius_enkel_elektrisch_wltp'];
  const pick = (row, keys) => Object.fromEntries(keys.filter((k) => row[k] != null && !/^(0+([.,]0+)?|n\.v\.t\.?|niet geregistreerd|geen verstrekking.*|)$/i.test(String(row[k]).trim())).map((k) => [k, String(row[k]).trim()]));
  function carFrom(row, fuels, fuelRows = []) {
    const make = String(row.merk || '').trim().toUpperCase();
    let model = String(row.handelsbenaming || '').trim().toUpperCase();
    if (make && model.startsWith(make + ' ')) model = model.slice(make.length).trim(); // some makers repeat their name
    const colour = String(row.eerste_kleur || '').trim().toUpperCase();
    return {
      plate: clean(row.kenteken), make: tidy(make), model: tidy(model), type: String(row.voertuigsoort || '').trim(),
      colour: Object.hasOwn(CAR_COLOURS, colour) ? colour : '',
      apk: readDate(row.vervaldatum_apk_dt, row.vervaldatum_apk), first: readDate(row.datum_eerste_toelating_dt, row.datum_eerste_toelating),
      fuels, at: Date.now(),
      more: {
        ...pick(row, KEEP), owner: readDate(row.datum_tenaamstelling_dt, row.datum_tenaamstelling),
        dutch: readDate(row.datum_eerste_tenaamstelling_in_nederland_dt, row.datum_eerste_tenaamstelling_in_nederland), fuel: fuelRows.map((f) => pick(f, KEEP_FUEL)),
      },
    };
  }
  const nameOf = (c) => [c.make, c.model].filter(Boolean).join(' ') || t('Merk onbekend', 'Unknown make');
  function fuelText(c) {
    if (!c.fuels) return t('Niet opgehaald', 'Not loaded');
    if (!c.fuels.length) return t('Onbekend', 'Unknown');
    const names = c.fuels.map(word).map((f, i) => (i && f !== f.toUpperCase() ? f.toLowerCase() : f));
    return names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} ${t('en', 'and')} ${names.at(-1)}`;
  }

  /** What the APK date means today. RDW: from 2 months before the date a new test keeps the same date;
      from 50 years old a vehicle needs no APK any more. */
  function apkOf(c) {
    const old = c.first && ageOf(c.first).years >= 50;
    if (!c.apk || (old && daysTo(c.apk) < 0)) {
      return old ? { mood: 'good', level: 'good', title: t('Geen APK nodig', 'No APK needed'), text: t('Vanaf 50 jaar hoeft het niet meer.', 'Not required from 50 years old.'), chip: t('geen APK', 'no APK') }
        : { mood: 'calm', level: '', title: t('Geen APK-datum', 'No APK date'), text: t('Niet bekend bij de RDW. Niet elk voertuig moet gekeurd worden.', 'Not known to the RDW. Not every vehicle needs a test.'), chip: t('geen datum', 'no date') };
    }
    const n = daysTo(c.apk), on = `<b>${shortDate(c.apk).replace(/ /g, '\u00a0')}</b>`;
    if (n < 0) return { mood: 'off', level: 'now', number: -n, title: n === -1 ? t('dag verlopen', 'day expired') : t('dagen verlopen', 'days expired'), text: `${t('Verliep op', 'Expired on')} ${on}`, chip: t('verlopen', 'expired'), note: t('De APK is verlopen. Rijden zonder APK kan een boete geven.', 'The APK has expired. Driving without one can get you a fine.') };
    if (n === 0) return { mood: 'now', level: 'now', title: t('APK verloopt vandaag', 'APK expires today'), text: on, chip: t('vandaag', 'today'), note: t('Vandaag is de vervaldatum van de APK.', 'Today is the last day of the APK.') };
    const s = { number: n, title: n === 1 ? t('dag APK over', 'day of APK left') : t('dagen APK over', 'days of APK left'), text: `${t('Verloopt op', 'Expires on')} ${on}`, chip: n === 1 ? t('1 dag', '1 day') : n < 100 ? `${n} ${t('dagen', 'days')}` : `${Math.round(n / 30.44)} ${t('maanden', 'months')}` };
    if (today() < monthsBefore(c.apk, 2)) return { ...s, mood: 'good', level: 'good' };
    return { ...s, mood: n < 15 ? 'now' : 'soon', level: n < 15 ? 'now' : 'soon', note: t('APK bijna verlopen. Nu keuren kan al, de datum schuift dan niet naar voren.', 'APK almost expired. You can test now and keep the same date.') };
  }

  /** For a screen reader: what the coloured labels in the grid say. */
  function warningsOf(c) {
    const m = c.more || {}, list = [];
    if (m.wam_verzekerd === 'Nee' && !/aanh|oplegger/i.test(c.type)) list.push(t('Volgens de RDW niet verzekerd (WAM).', 'Not insured according to the RDW (WAM).'));
    if (m.openstaande_terugroepactie_indicator === 'Ja') list.push(t('Er staat een terugroepactie open.', 'There is an open recall.'));
    if (m.tellerstandoordeel === 'Onlogisch') list.push(t('De tellerstand is onlogisch.', 'The odometer reading is illogical.'));
    return list;
  }
  const number = (v, digits = 0) => new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(Number(v));
  const unit = (v, u, digits) => (Number(v) > 0 ? `${number(v, digits)} ${u}` : '');
  /** The grid: [label, value, level]. What the RDW does not know is left out. */
  function cellsOf(c) {
    const m = c.more || {}, engine = [];
    const wam = m.wam_verzekerd, recall = m.openstaande_terugroepactie_indicator, meter = m.tellerstandoordeel;
    for (const f of m.fuel || []) {
      const electric = f.brandstof_omschrijving === 'Elektriciteit', kind = electric ? t('elektr.', 'electric') : (word(f.brandstof_omschrijving) || '').toLowerCase();
      const add = (label, value) => value && engine.push([label, value, kind]);
      const kw = Number((electric && f.netto_max_vermogen_elektrisch) || f.nettomaximumvermogen || f.netto_max_vermogen_elektrisch);
      if (kw > 0) add(t('Vermogen', 'Power'), `${number(kw * 1.35962)} ${t('pk', 'hp')}, ${number(kw)} kW`);
      if (electric) {
        add(t('Verbruik', 'Consumption'), unit(f.elektrisch_verbruik_enkel_elektrisch_wltp / 10, 'kWh/100 km', 1));
        add(t('Bereik elektr.', 'Electric range'), unit(f.actie_radius_enkel_elektrisch_wltp, 'km'));
        continue;
      }
      if (/^(benzine|diesel|lpg|alcohol)$/i.test(f.brandstof_omschrijving || '')) add(t('Verbruik', 'Consumption'), unit(f.brandstof_verbruik_gecombineerd_wltp || f.brandstofverbruik_gecombineerd, 'l/100 km', 1));
      add(t('CO₂-uitstoot', 'CO₂ emissions'), unit(f.emissie_co2_gecombineerd_wltp || f.co2_uitstoot_gecombineerd, 'g/km'));
      const euro = f.uitlaatemissieniveau || (/^[1-6]$/.test(f.emissiecode_omschrijving || '') ? `EURO ${f.emissiecode_omschrijving}` : '');
      add(t('Emissieklasse', 'Emission class'), euro.replace(/^EURO/, 'Euro'));
    }
    // The name of the fuel only where two fuels give the same kind of number.
    const twice = (label) => engine.filter((e) => e[0] === label).length > 1;
    engine.sort((a, b) => engine.findIndex((e) => e[0] === a[0]) - engine.findIndex((e) => e[0] === b[0]));
    // Two numbers that belong together share a place; one that is missing takes its half of the label along.
    const pair = (both, one, two, a, b, show, after) => (a && b ? [both, `${show(a)}/${show(b)}${after}`] : a ? [one, show(a) + after] : [two, b ? show(b) + after : '']);
    const size = [m.lengte, m.breedte, m.hoogte_voertuig];
    return [
      [t('WAM-verzekerd', 'WAM insured'), word(wam), wam === 'Ja' ? 'good' : wam === 'Nee' && warningsOf(c).length ? 'now' : ''],
      [t('Terugroepactie', 'Recall'), recall === 'Ja' ? 'Open' : recall === 'Nee' ? t('Geen', 'None') : recall, recall === 'Nee' ? 'good' : recall === 'Ja' ? 'soon' : ''],
      [m.jaar_laatste_registratie_tellerstand ? `${t('Tellerstand', 'Odometer')} ${m.jaar_laatste_registratie_tellerstand}` : t('Tellerstand', 'Odometer'), word(meter), meter === 'Logisch' ? 'good' : meter === 'Onlogisch' ? 'soon' : ''],
      [t('Brandstof', 'Fuel'), fuelText(c)],
      [t('Leeftijd', 'Age'), c.first ? ageText(c.first) : t('Onbekend', 'Unknown')],
      [t('Eerste toelating', 'First admission'), c.first && shortDate(c.first)],
      [t('Op naam sinds', 'Owner since'), m.owner && shortDate(m.owner)],
      [t('In NL sinds', 'In NL since'), m.dutch && m.dutch !== c.first && shortDate(m.dutch)],
      ...engine.map(([label, value, kind]) => [twice(label) ? `${label} ${kind}` : label, value]),
      [t('Motor', 'Engine'), [unit(m.cilinderinhoud, 'cc'), m.aantal_cilinders && `${m.aantal_cilinders} ${t('cil.', 'cyl.')}`].filter(Boolean).join(', ')],
      [t('Energielabel', 'Energy label'), m.zuinigheidsclassificatie],
      pair(t('Zitpl./deuren', 'Seats/doors'), t('Zitplaatsen', 'Seats'), t('Deuren', 'Doors'), m.aantal_zitplaatsen, m.aantal_deuren, String, ''),
      pair(t('Leeg/max gewicht', 'Empty/max weight'), t('Leeg gewicht', 'Empty weight'), t('Max gewicht', 'Max weight'), m.massa_ledig_voertuig, m.toegestane_maximum_massa_voertuig, number, ' kg'),
      pair(t('Trekt geremd/niet', 'Tow braked/not'), t('Trekt geremd', 'Tow braked'), t('Trekt ongeremd', 'Tow unbraked'), m.maximum_trekken_massa_geremd, m.maximum_massa_trekken_ongeremd, number, ' kg'),
      [size[2] ? t('L × b × h in cm', 'L × w × h in cm') : t('L × b in cm', 'L × w in cm'), size[0] && size[1] ? size.filter(Boolean).join('×') : ''],
      [t('Catalogusprijs', 'List price'), Number(m.catalogusprijs) > 0 ? `€ ${number(m.catalogusprijs)}` : ''],
      [t('Geëxporteerd', 'Exported'), m.export_indicator === 'Ja' && word('Ja'), 'soon'], ['Taxi', m.taxi_indicator === 'Ja' && word('Ja'), 'soon'], // only when it is so
    ].filter((cell) => cell[1]);
  }

  // ---------------------------------------------------------------- asking the RDW
  /** Holds both languages, so that the message on screen changes along with the setting. */
  class Problem extends Error { constructor(kind, nl, en) { super(); Object.assign(this, { kind, nl, en }); } get message() { return t(this.nl, this.en); } }
  const ask = (dataset, plate) => query(dataset, `kenteken=${encodeURIComponent(plate)}`);
  async function query(dataset, params) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), TIMEOUT);
    try {
      const res = await fetch(`${API}${dataset}.json?${params}`, { signal: stop.signal, cache: 'no-store' });
      if (res.status === 429) throw new Problem('api', 'De RDW krijgt nu te veel vragen. Probeer het zo nog eens.', 'The RDW is getting too many requests. Try again in a moment.');
      if (!res.ok) throw new Problem('api', `De RDW geeft een foutmelding (${res.status}). Probeer het later nog eens.`, `The RDW reports an error (${res.status}). Try again later.`);
      const rows = await res.json().catch((e) => { if (stop.signal.aborted) throw e; return null; });
      if (!Array.isArray(rows)) throw new Problem('api', 'De RDW gaf een antwoord dat ik niet kan lezen. Probeer het later nog eens.', 'I can’t read the answer from the RDW. Try again later.');
      return rows;
    } catch (e) {
      if (e instanceof Problem) throw e;
      if (navigator.onLine === false) throw new Problem('offline', 'Je bent offline. Zoeken kan weer als je internet hebt.', 'You’re offline. You can search again once you have internet.');
      if (stop.signal.aborted) throw new Problem('api', 'De RDW reageert niet. Probeer het later nog eens.', 'The RDW is not responding. Try again later.');
      throw new Problem('api', 'De RDW is nu niet bereikbaar. Kijk of je internet het doet en probeer het nog eens.', 'Can’t reach the RDW. Check your internet and try again.');
    } finally { clearTimeout(timer); }
  }
  async function getCar(plate) {
    if (DEMO) {
      await new Promise((done) => setTimeout(done, 350));
      const found = DEMO.cars.find((c) => c.row.kenteken === plate);
      if (found) return carFrom(found.row, found.fuels);
      throw new Problem('demo', 'In dit voorbeeld kan ik de RDW niet bereiken. Kies hieronder een voorbeeldauto.', 'This preview can’t reach the RDW. Pick a sample car below.');
    }
    const [rows, fuels] = await Promise.all([
      ask('m9d7-ebf2', plate),
      ask('8ys7-d773', plate).catch(() => null), // the rest is still worth showing
    ]);
    if (!rows.length) throw new Problem('missing', 'De RDW kent dit kenteken niet. Kijk of je het goed hebt getypt.', 'The RDW doesn’t know this plate. Check that you typed it correctly.');
    if (fuels) fuels.sort((a, b) => a.brandstof_volgnummer - b.brandstof_volgnummer);
    return carFrom(rows[0], fuels && [...new Set(fuels.map((f) => f.brandstof_omschrijving).filter(Boolean))], fuels || []);
  }
  /** What was found at earlier tests, the last one first: [{ date, items: [{ id, count, text }] }]. */
  async function getDefects(plate) {
    const rows = await query('a34c-vvps', `kenteken=${encodeURIComponent(plate)}&$order=${encodeURIComponent('meld_datum_door_keuringsinstantie DESC')}&$limit=100`);
    const ids = [...new Set(rows.map((r) => String(r.gebrek_identificatie || '')).filter((id) => /^\w+$/.test(id)))];
    const names = ids.length ? await query('hx2c-gt7k', `$where=${encodeURIComponent(`gebrek_identificatie in(${ids.map((id) => `'${id}'`).join(',')})`)}`) : [];
    const nameFor = new Map(names.map((n) => [n.gebrek_identificatie, n.gebrek_omschrijving]));
    const tests = new Map();
    for (const r of rows) {
      const date = readDate(r.meld_datum_door_keuringsinstantie_dt, r.meld_datum_door_keuringsinstantie);
      if (!date) continue;
      const count = Number(r.aantal_gebreken_geconstateerd), id = String(r.gebrek_identificatie);
      const items = tests.get(date) || tests.set(date, []).get(date);
      if (!items.some((i) => i.id === id && i.count === count)) items.push({ id, count, text: nameFor.get(id) || '' });
    }
    return [...tests].map(([date, items]) => ({ date, items }));
  }
  function defectText(i) {
    if (typeof i === 'string') return i; // saved by a version before 1.6
    const text = (state.lang === 'en' && Object.hasOwn(EN_DEFECTS, i.id) && EN_DEFECTS[i.id]) || i.text || `${t('Gebrek', 'Defect')} ${i.id}`;
    return i.count > 1 ? `${text} (${i.count}×)` : text;
  }
  /** Asked after the car is on screen, which never waits for it. */
  async function loadDefects() {
    const c = state.car, mine = run;
    if (DEMO || !c || !c.more || state.defects === 'busy') return;
    state.defects = 'busy';
    render();
    try {
      const found = await getDefects(c.plate);
      if (mine !== run) return;
      c.defects = found;
      LS.set('recent', state.recent);
      state.defects = '';
    } catch (e) {
      if (mine !== run) return;
      state.defects = 'failed';
    }
    render();
  }

  let run = 0; // only the last question counts
  async function look(plate) {
    const mine = ++run;
    // What the phone still knows shows at once; the RDW's answer replaces it.
    Object.assign(state, { plate, car: state.recent.find((c) => c.plate === plate) || null, busy: true, problem: null, defects: '', allTests: false });
    render();
    try {
      const car = await getCar(plate);
      if (mine !== run) return;
      if (state.car && state.car.defects) car.defects = state.car.defects; // until the new answer is there
      state.car = car;
      state.recent = [car, ...state.recent.filter((c) => c.plate !== car.plate)].slice(0, MAX_RECENT);
      LS.set('recent', state.recent);
      if (document.activeElement === $('plate')) $('plate').blur(); // puts the keyboard away, so the answer is in view
    } catch (e) {
      if (mine !== run) return;
      state.problem = e instanceof Problem ? e : new Problem('api', 'Er ging iets mis. Probeer het nog eens.', 'Something went wrong. Try again.');
      if (state.problem.kind === 'missing') state.car = null;
    }
    state.busy = false;
    render();
    if (state.car && !state.problem) loadDefects();
  }
  function clearPlate() { run++; Object.assign(state, { plate: '', car: null, busy: false, problem: null, defects: '', allTests: false }); }

  // ---------------------------------------------------------------- icons
  const icon = (d, w = 1.9) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ICON = {
    close: icon('M6 6l12 12M18 6 6 18', 2.6), warning: icon('M12 4 21 19.5H3zM12 10v4.5M12 17v.1', 2), info: icon('M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5M12 7.9v.1', 2),
  };
  const STARS = `<svg viewBox="0 0 24 24" aria-hidden="true">${[...Array(12)].map((_, i) => `<circle cx="${(12 + 9 * Math.sin(i * Math.PI / 6)).toFixed(1)}" cy="${(12 - 9 * Math.cos(i * Math.PI / 6)).toFixed(1)}" r="1.5" fill="#FFD34D"/>`).join('')}</svg>`;
  /** The logo: kentekentje in Inter Black, with a little number plate as the dot on the j. */
  const WORDMARK = '<svg class="wordmark" viewBox="0 -880 6060 1100" role="img" aria-label="kentekentje"><path fill="currentColor" d="M49.8 0H246.1V-155.3L275.4 -192.4L386.7 0H610.4L419.9 -306.6L605.5 -545.9H384.8L252.9 -362.3H246.1V-727.5H49.8ZM918 9.8C1057.1 9.8 1148.9 -51.8 1176.8 -149.9L1003.9 -175.3C992.2 -145 961.9 -127.9 921.9 -127.9C867.7 -127.9 831.5 -160.2 829.1 -227.5H1184.6V-272.5C1184.6 -446.3 1078.1 -552.7 913.1 -552.7C744.1 -552.7 636.7 -440.4 636.7 -271.5C636.7 -94.7 742.7 9.8 918 9.8ZM830.6 -335C836.4 -386.7 865.2 -415 915 -415C964.8 -415 993.7 -386.7 999.5 -335ZM1459 -306.6C1459 -360.8 1489.7 -393.6 1538.1 -393.6C1587.4 -393.6 1616.2 -360.8 1616.2 -306.6V0H1812.5V-347.7C1812.5 -466.8 1737.8 -552.7 1622.1 -552.7C1528.8 -552.7 1477.1 -497.1 1450.2 -422.9L1446.8 -545.9H1262.7V0H1459ZM2231.4 -545.9H2137.7V-675.8H1941.4V-545.9H1872.1V-403.3H1941.4V-157.2C1941.4 -48.3 2003.9 8.3 2126.5 8.3C2161.6 8.3 2201.2 4.9 2246.1 -7.3L2222.7 -147.5C2215.3 -145 2186.5 -141.1 2174.8 -141.1C2148.9 -141.1 2137.7 -152.3 2137.7 -175.3V-403.3H2231.4ZM2573.2 9.8C2712.4 9.8 2804.2 -51.8 2832 -149.9L2659.2 -175.3C2647.5 -145 2617.2 -127.9 2577.1 -127.9C2522.9 -127.9 2486.8 -160.2 2484.4 -227.5H2839.8V-272.5C2839.8 -446.3 2733.4 -552.7 2568.4 -552.7C2399.4 -552.7 2292 -440.4 2292 -271.5C2292 -94.7 2397.9 9.8 2573.2 9.8ZM2485.8 -335C2491.7 -386.7 2520.5 -415 2570.3 -415C2620.1 -415 2648.9 -386.7 2654.8 -335ZM2918 0H3114.3V-155.3L3143.6 -192.4L3254.9 0H3478.5L3288.1 -306.6L3473.6 -545.9H3252.9L3121.1 -362.3H3114.3V-727.5H2918ZM3786.1 9.8C3925.3 9.8 4017.1 -51.8 4044.9 -149.9L3872.1 -175.3C3860.4 -145 3830.1 -127.9 3790 -127.9C3735.8 -127.9 3699.7 -160.2 3697.3 -227.5H4052.7V-272.5C4052.7 -446.3 3946.3 -552.7 3781.2 -552.7C3612.3 -552.7 3504.9 -440.4 3504.9 -271.5C3504.9 -94.7 3610.8 9.8 3786.1 9.8ZM3698.7 -335C3704.6 -386.7 3733.4 -415 3783.2 -415C3833 -415 3861.8 -386.7 3867.7 -335ZM4327.1 -306.6C4327.1 -360.8 4357.9 -393.6 4406.2 -393.6C4455.6 -393.6 4484.4 -360.8 4484.4 -306.6V0H4680.7V-347.7C4680.7 -466.8 4606 -552.7 4490.2 -552.7C4397 -552.7 4345.2 -497.1 4318.4 -422.9L4314.9 -545.9H4130.9V0H4327.1ZM5099.6 -545.9H5005.9V-675.8H4809.6V-545.9H4740.2V-403.3H4809.6V-157.2C4809.6 -48.3 4872.1 8.3 4994.6 8.3C5029.8 8.3 5069.3 4.9 5114.3 -7.3L5090.8 -147.5C5083.5 -145 5054.7 -141.1 5043 -141.1C5017.1 -141.1 5005.9 -152.3 5005.9 -175.3V-403.3H5099.6ZM5179.7 -545.9V14.6C5179.7 45.9 5165.5 59.6 5118.2 59.6H5095.7V204.1H5135.7C5279.3 204.1 5376 162.1 5376 18.6V-545.9ZM5737.3 9.8C5876.5 9.8 5968.3 -51.8 5996.1 -149.9L5823.2 -175.3C5811.5 -145 5781.2 -127.9 5741.2 -127.9C5687 -127.9 5650.9 -160.2 5648.4 -227.5H6003.9V-272.5C6003.9 -446.3 5897.5 -552.7 5732.4 -552.7C5563.5 -552.7 5456.1 -440.4 5456.1 -271.5C5456.1 -94.7 5562 9.8 5737.3 9.8ZM5649.9 -335C5655.8 -386.7 5684.6 -415 5734.4 -415C5784.2 -415 5813 -386.7 5818.8 -335Z"/><g transform="translate(5285 -745) rotate(-9)"><rect x="-150" y="-88" width="300" height="176" rx="46" fill="var(--plate)"/><path d="M-104 -88H-62V88H-104A46 46 0 0 1 -150 42V-42A46 46 0 0 1 -104 -88Z" fill="#6F93FF"/></g></svg>';
  const NAV = [
    ['search', 'Zoeken', 'Search', 'M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5'],
    ['recent', 'Bekeken', 'Recent', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.3l2.8 1.7'],
    ['settings', 'Instellingen', 'Settings', 'M4 7.5h8M17 7.5h3M4 16.5h3M12 16.5h8M14.5 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM9.5 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z'],
  ];
  const segment = (action, options, current) => `<div class="segment" role="group" style="grid-template-columns:repeat(${options.length},1fr)">${options.map(([v, l]) => `<button data-action="${action}" data-v="${v}" class="${v === current ? 'on' : ''}" aria-pressed="${v === current}">${l}</button>`).join('')}</div>`;

  // ---------------------------------------------------------------- the tabs
  const coloured = (c) => c.colour || 'GRIJS';
  const card = (mood, colour, inside) => `<section class="now-card compact" data-mood="${mood}"><div class="mascot">${figure(mood, colour, true)}</div>${inside}</section>`;
  const note = (level, text, more = '') => `<div class="note ${level}">${level ? ICON.warning : ICON.info}<span>${esc(text)}</span>${more}</div>`;
  const retry = () => `<button data-action="retry">${t('Opnieuw', 'Retry')}</button>`;
  const pills = (cars) => `<div class="pills">${cars.map((c) => { const a = apkOf(c); return `<button class="pill" data-action="look" data-v="${esc(c.plate)}"><small class="${a.level}">${a.chip}</small>${figure(a.mood, coloured(c))}<b>${esc(dashed(c.plate))}</b></button>`; }).join('')}</div>`;
  const demoCars = () => DEMO.cars.map((c) => carFrom(c.row, c.fuels));

  function answerHTML() {
    const { car: c, problem: p, busy } = state;
    if (c) {
      const a = apkOf(c), m = c.more || {};
      const d = a.number == null ? 0 : String(a.number).length;
      const about = [word(c.type), word(c.colour.toLowerCase()), word((m.inrichting || '').toLowerCase())].filter(Boolean).join(', ');
      return `${DEMO ? note('', t('Voorbeeld met verzonnen gegevens, niet van de RDW.', 'Sample with made-up data, not from the RDW.')) : ''}
        ${p ? note('', `${p.kind === 'offline' ? t('Je bent offline.', 'You’re offline.') : t('De RDW is nu niet bereikbaar.', 'Can’t reach the RDW.')} ${t('Dit is van', 'This is from')} ${format(new Date(c.at || 0), { day: 'numeric', month: 'long' })}.`, retry()) : ''}
        ${card(a.mood, coloured(c), `${d ? `<div class="big-number ${d > 2 ? `d${Math.min(d, 5)}` : ''}">${a.number}</div>` : ''}<div class="apk-text"><div class="condition">${a.title}</div><div class="minmax">${a.text}</div></div>`)}
        ${a.note ? note(a.level, a.note) : ''}
        ${state.allTests ? '' : `<section class="sheet"><h2>${esc(nameOf(c))}<small>${esc(about)}</small></h2><dl class="cells">${cellsOf(c).map(([label, value, level]) => `<div><dt>${esc(label)}</dt><dd${level ? ` class="${level}"` : ''}>${esc(value)}</dd></div>`).join('')}</dl></section>`}`;
    }
    const others = DEMO ? demoCars() : state.recent.slice(0, room.cars);
    const below = others.length ? pills(others) : '';
    if (busy) return `<div class="busy">${card('calm', 'GEEL', `<div class="apk-text"><div class="condition">${t('Even zoeken', 'Searching')}</div><div class="minmax">${t('Ik vraag het aan de RDW.', 'Asking the RDW.')}</div></div>`)}</div>${below}`;
    if (p) {
      const title = { missing: t('Niet gevonden', 'Not found'), offline: t('Geen internet', 'No internet'), demo: t('Alleen een voorbeeld', 'Just a sample'), short: t('Nog niet compleet', 'Not complete yet') }[p.kind] || t('Dat lukte niet', 'That didn’t work');
      return card(p.kind === 'missing' ? 'empty' : p.kind === 'api' ? 'now' : 'calm', p.kind === 'missing' ? 'GRIJS' : 'GEEL', `<div class="apk-text"><div class="condition">${title}</div><div class="minmax">${esc(p.message)}</div>${p.kind === 'api' || p.kind === 'offline' ? `<button class="primary-button" data-action="retry">${t('Opnieuw', 'Retry')}</button>` : ''}</div>`) + below;
    }
    return `${DEMO ? note('', t('Dit is een voorbeeld. Kies een voorbeeldauto, de RDW is hier niet bereikbaar.', 'This is a sample. Pick a sample car, the RDW can’t be reached here.')) : ''}${card('good', 'GEEL', `<div class="apk-text"><div class="condition">${t('Typ een kenteken', 'Type a number plate')}</div><div class="minmax">${t('Dan zie je meteen de APK en alle gegevens.', 'See the APK and all the details right away.')}</div></div>`)}${below}`;
  }

  function testsHTML() {
    const c = state.car;
    if (DEMO || !c || !c.more) return '';
    let inside;
    if (c.defects && c.defects.length) {
      const shown = state.allTests ? c.defects : c.defects.slice(0, room.tests), left = c.defects.length - shown.length;
      inside = `${shown.map((test) => `<p><b>${shortDate(test.date)}</b> ${test.items.map(defectText).map(esc).join(' · ')}</p>`).join('')}${state.allTests ? `<button data-action="tests">${t('Terug naar de gegevens', 'Back to the details')}</button>`
        : left ? `<button data-action="tests">${t(`${shown.length ? 'Nog' : 'Bekijk'} ${left} ${left === 1 ? 'keuring' : 'keuringen'}`, `${shown.length ? '' : 'Show '}${left} ${shown.length ? 'more ' : ''}${left === 1 ? 'test' : 'tests'}`)}</button>` : ''}`;
    }
    else if (state.defects === 'failed') inside = `<p>${t('Niet opgehaald.', 'Not loaded.')} <button data-action="defects">${t('Opnieuw', 'Retry')}</button></p>`;
    else inside = `<p>${c.defects ? t('Geen bekend bij de RDW.', 'None known to the RDW.') : state.defects === 'busy' || state.busy ? t('Even ophalen…', 'Loading…') : t('Niet opgehaald.', 'Not loaded.')}</p>`;
    return `<section class="sheet tests"><h2>${t('Gebreken bij de APK', 'APK defects')}${c.defects && c.defects.length && (state.allTests || room.tests) ? `<small>${t('kan daarna gemaakt zijn', 'may have been fixed since')}</small>` : ''}</h2>${inside}</section>`;
  }

  function recentHTML() {
    const head = `<div class="page-head"><h1>${t('Bekeken', 'Recent')}</h1></div>`;
    if (!state.recent.length) return `${head}<div class="blank">${figure('empty', 'GRIJS')}<h2>${t('Nog niets bekeken', 'Nothing here yet')}</h2><p>${t('Kentekens die je opzoekt, vind je hier terug.', 'Plates you look up show up here.')}</p></div>`;
    return `${head}<div class="group list">${state.recent.map((c) => {
      const a = apkOf(c);
      return `<div class="row car"><button class="car-main" data-action="look" data-v="${esc(c.plate)}">${figure(a.mood, coloured(c))}<span class="car-text"><b>${esc(dashed(c.plate))}</b><small>${esc(nameOf(c))}</small></span><span class="days ${a.level}">${a.chip}</span></button><button class="remove" data-action="remove" data-v="${esc(c.plate)}" aria-label="${t('Verwijder', 'Remove')} ${esc(dashed(c.plate))}">${ICON.close}</button></div>`;
    }).join('')}</div><p class="section-footer">${DEMO ? t('Dit zijn verzonnen auto’s. ', 'These cars are made up. ') : t('Dit is de stand van toen je keek. Tik op een auto voor de nieuwste gegevens. ', 'This is how it was when you looked. Tap a car for the latest details. ')}${t('Deze lijst staat alleen op dit toestel.', 'This list is only on this device.')}</p>
      <div class="group" style="margin-top:14px"><button class="row danger" data-action="wipe">${t('Wis de lijst', 'Clear the list')}</button></div>`;
  }

  function settingsHTML() {
    return `<div class="page-head"><h1>${t('Instellingen', 'Settings')}</h1></div>
      <div class="section-title first">${t('Taal', 'Language')}</div>${segment('lang', [['nl', 'Nederlands'], ['en', 'English']], state.lang)}
      <div class="section-title">${t('Weergave', 'Appearance')}</div>${segment('theme', [['auto', t('Automatisch', 'Automatic')], ['light', t('Licht', 'Light')], ['dark', t('Donker', 'Dark')]], state.theme)}
      <div class="section-title">${t('Kleuren van de APK', 'APK colours')}</div><div class="group list about">
        <div class="row"><span>${t('Meer dan 2 maanden', 'More than 2 months')}</span><span class="days good">${t('goed', 'good')}</span></div><div class="row"><span>${t('De laatste 2 maanden', 'Last 2 months')}</span><span class="days soon">${t('bijna', 'soon')}</span></div><div class="row"><span>${t('De laatste 2 weken, of verlopen', 'Last 2 weeks, or expired')}</span><span class="days now">${t('let op', 'act now')}</span></div></div>
      <p class="section-footer">${t('Laat je de auto in de laatste 2 maanden keuren, dan schuift de APK-datum niet naar voren.', 'If you test in the last 2 months, the APK date stays the same.')}</p>
      <div class="section-title">${t('Over', 'About')}</div><div class="group list about"><div class="row"><span>${t('Bekeken kentekens', 'Plates looked up')}</span><span class="row-value">${state.recent.length}</span></div><div class="row"><span>${t('Gegevens', 'Data')}</span><span class="row-value">${DEMO ? t('Verzonnen voorbeeld', 'Made-up sample') : 'RDW open data'}</span></div></div>
      <p class="section-footer">kentekentje ${VERSION} · ${DEMO ? t('Dit is een voorbeeld met verzonnen auto’s.', 'This is a sample with made-up cars.') : t('Alleen het kenteken gaat naar de RDW. De rest blijft op dit toestel.', 'Only the plate goes to the RDW. The rest stays on this device.')}</p>`;
  }

  // ---------------------------------------------------------------- the page
  let tab = 'search', scroller = null, toastTimer = 0, undo = null;
  const tabScroll = {}, drawn = {};
  const $ = (id) => document.getElementById(id);
  /** Only touches the page where something changed, so the character keeps moving smoothly. */
  function setHTML(id, html) { if (drawn[id] !== html) { drawn[id] = html; $(id).innerHTML = html; } }

  function build() {
    document.documentElement.lang = state.lang;
    for (const id of Object.keys(drawn)) delete drawn[id];
    $('app').innerHTML = `${FIGURE_DEFS}<div class="backdrop" aria-hidden="true"><i></i><i></i><i></i></div>
      <main id="scroller" class="scroller"><div class="page"><header class="top with-home">${homeButton(state.lang)}${WORDMARK}<span id="date"></span></header>
        <div data-tab="search" id="tab-search" hidden><form class="plate" id="plate-form" novalidate><span class="plate-nl" aria-hidden="true">${STARS}NL</span>
          <input id="plate" type="text" inputmode="text" enterkeyhint="search" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="14" aria-label="${t('Kenteken', 'Number plate')}" placeholder="XX-999-X"><button type="button" data-action="clear" id="clear" aria-label="${t('Wis het kenteken', 'Clear the plate')}" hidden><i>${ICON.close}</i></button></form>
          <div id="answer" style="flex:1;display:flex;flex-direction:column"></div><div id="tests"></div><p id="live" role="status" style="position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%)"></p></div>
        <div data-tab="recent" id="tab-recent" hidden></div><div data-tab="settings" id="tab-settings" hidden></div></div></main>
      <nav class="nav" aria-label="${t('Navigatie', 'Navigation')}">${NAV.map(([id, nl, en, d]) => `<button data-action="tab" data-nav="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span>${t(nl, en)}</span></button>`).join('')}</nav>
      <div class="toast" id="toast" role="status"></div>`;
    scroller = $('scroller');
    fitScreen();
  }
  function spoken() {
    const { car: c, problem: p, busy } = state;
    if (busy) return '';
    if (c) { const a = apkOf(c); return `${nameOf(c)}. ${a.number ?? ''} ${a.title}. ${a.text.replace(/<[^>]+>/g, '')} ${warningsOf(c).join(' ')}`; }
    return p ? p.message : '';
  }
  /** The search tab should not need scrolling: first the text gets a little smaller, then the oldest tests
      go behind a button, and on the start screen the cars you looked at longest ago stay away. */
  const room = { tests: Infinity, cars: 9 };
  function fitAnswer() {
    const page = document.querySelector('.page'), draw = () => { setHTML('answer', answerHTML()); setHTML('tests', testsHTML()); };
    const tooLong = () => scroller.scrollHeight > scroller.clientHeight + 1;
    Object.assign(room, { tests: Infinity, cars: 9 });
    page.classList.remove('tight', 'tighter');
    scroller.classList.remove('fits');
    draw();
    if (tooLong()) page.classList.add('tight');
    if (tooLong()) page.classList.add('tighter');
    if (tooLong() && state.car && !state.allTests) for (room.tests = (state.car.defects || []).length; tooLong() && room.tests > 0;) { room.tests--; draw(); }
    if (!state.car) while (tooLong() && room.cars > 0) { room.cars -= 3; draw(); }
    scroller.classList.toggle('fits', !tooLong());
  }
  function render() {
    document.querySelector('.page').classList.toggle('fit', tab === 'search');
    for (const s of document.querySelectorAll('[data-tab]')) s.hidden = s.dataset.tab !== tab;
    setHTML('date', format(new Date(), { weekday: 'short', day: 'numeric', month: 'short' }));
    const input = $('plate'), show = dashed(state.plate);
    if (input.value !== show) input.value = show;
    $('clear').hidden = !state.plate;
    if (tab === 'search') { setHTML('live', esc(spoken())); fitAnswer(); } else scroller.classList.remove('fits');
    if (tab === 'recent') setHTML('tab-recent', recentHTML());
    if (tab === 'settings') setHTML('tab-settings', settingsHTML());
    for (const b of document.querySelectorAll('.nav button')) {
      b.classList.toggle('on', b.dataset.nav === tab);
      if (b.dataset.nav === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
  }
  function showTab(next) {
    if (next === tab) { scroller.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    tabScroll[tab] = scroller.scrollTop;
    tab = next;
    render();
    scroller.scrollTop = tabScroll[tab] || 0;
  }
  function toast(text, back) {
    const el = $('toast');
    undo = back || null;
    el.innerHTML = `<span>${esc(text)}</span>${back ? `<button data-action="undo">${t('Zet terug', 'Undo')}</button>` : ''}`;
    el.classList.add('open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('open'), back ? 6000 : 3000);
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
    if (tab === 'search' && $('answer').firstChild) fitAnswer();
  }

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  /** Automatisch follows the phone; Licht and Donker always win. */
  function applyTheme() {
    const viewer = DEMO && document.documentElement.dataset.theme; // the preview's own light/dark button
    const dark = state.theme === 'dark' || (state.theme !== 'light' && (viewer ? viewer === 'dark' : systemDark.matches));
    document.documentElement.classList.toggle('dark', dark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#0E0D0A' : '#FFB800';
  }

  // ---------------------------------------------------------------- what the buttons do
  const ACTIONS = {
    tab: (el) => showTab(el.dataset.nav),
    look(el) { if (tab !== 'search') showTab('search'); scroller.scrollTop = 0; look(el.dataset.v); },
    retry: () => look(state.plate),
    defects: () => loadDefects(),
    tests() { state.allTests = !state.allTests; scroller.scrollTop = 0; render(); },
    clear() { clearPlate(); render(); $('plate').focus(); },
    remove(el) {
      const old = state.recent;
      state.recent = old.filter((c) => c.plate !== el.dataset.v);
      LS.set('recent', state.recent); render();
      toast(`${dashed(el.dataset.v)} ${t('is verwijderd', 'removed')}`, () => { state.recent = old; LS.set('recent', old); });
    },
    wipe() {
      const old = state.recent;
      state.recent = [];
      LS.set('recent', []); render();
      toast(t('De lijst is leeg', 'The list is empty'), () => { state.recent = old; LS.set('recent', old); });
    },
    undo() { if (undo) undo(); undo = null; $('toast').classList.remove('open'); render(); },
    lang(el) { if (el.dataset.v === state.lang) return; state.lang = el.dataset.v; LS.set('lang', state.lang); build(); render(); },
    theme(el) { state.theme = el.dataset.v; LS.set('theme', state.theme); applyTheme(); render(); },
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (el && ACTIONS[el.dataset.action]) ACTIONS[el.dataset.action](el);
  });
  /** The plate gets its dashes, and six characters are enough to start looking. */
  function typed(input) {
    const raw = input.value, plate = clean(raw), before = clean(raw.slice(0, input.selectionStart ?? raw.length)).length;
    if (plate === state.plate) { if (raw !== dashed(plate)) place(input, dashed(plate), before); return; }
    clearPlate();
    state.plate = plate;
    place(input, dashed(plate), before);
    if (plate.length === 6) look(plate); else render();
  }
  function place(input, value, count) {
    input.value = value;
    let at = 0;
    for (let n = 0; at < value.length && n < count; at++) if (value[at] !== '-') n++;
    if (document.activeElement === input) input.setSelectionRange(at, at);
  }
  document.addEventListener('input', (e) => { if (e.target.id === 'plate' && !e.isComposing) typed(e.target); });
  document.addEventListener('compositionend', (e) => { if (e.target.id === 'plate') typed(e.target); });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.plate.length === 6) { look(state.plate); return; }
    state.problem = state.plate ? new Problem('short', 'Een Nederlands kenteken heeft 6 letters en cijfers. De streepjes hoeven niet.', 'A Dutch plate has 6 letters and digits. You can skip the dashes.') : null;
    render();
    const f = $('plate-form');
    f.classList.remove('nudge'); f.getBoundingClientRect(); f.classList.add('nudge');
  });
  // iOS can leave the page shifted up after the keyboard closes.
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input')) window.scrollTo(0, 0); }, 50));
  const wake = () => { if (!document.hidden) render(); }; // a new day
  document.addEventListener('visibilitychange', wake);
  setInterval(wake, 10 * 60 * 1000);
  window.addEventListener('online', () => { if (state.problem && state.problem.kind === 'offline' && state.plate.length === 6) look(state.plate); });
  window.addEventListener('resize', fitScreen);
  window.addEventListener('pageshow', fitScreen);
  if (document.fonts) document.fonts.ready.then(fitScreen);
  for (const ms of [300, 1200]) setTimeout(fitScreen, ms); // iOS settles the size shortly after launch
  systemDark.addEventListener('change', applyTheme);
  if (DEMO) new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ---------------------------------------------------------------- start
  function start(hot) {
    if (hot && NAV.some(([id]) => id === hot.tab)) tab = hot.tab;
    applyTheme(); build(); render();
    if (hot && hot.plate) { state.plate = clean(hot.plate); if (state.plate.length === 6) look(state.plate); else render(); }
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ tab, plate: state.plate }));
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);

})();
