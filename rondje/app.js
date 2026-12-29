/* rondje: follow your cycle or your pregnancy.
   Everything stays on the phone (localStorage). The app sends nothing anywhere. */
(function () {
  'use strict';
  const VERSION = '1.2';
  const DEMO = !!window.RONDJE_DEMO; // set only in the preview build

  // ---------------------------------------------------------------- storage and state
  const LS = {
    get(key, fallback) { try { const v = JSON.parse(localStorage.getItem('rondje.' + key)); return v == null ? fallback : v; } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem('rondje.' + key, JSON.stringify(value)); return true; } catch (e) { toast(T('Bewaren lukt niet op dit toestel.')); return false; } },
  };
  const DATA = ['mode', 'periods', 'days', 'cycle', 'preg', 'appts', 'past']; // everything that goes into a backup
  const EMPTY = () => ({ mode: null, periods: [], days: {}, cycle: { len: 28, period: 5, fertile: true }, preg: null, appts: [], past: [] });
  const state = { lang: LS.get('lang', /^en/i.test(navigator.language || '') ? 'en' : 'nl'), theme: LS.get('theme', 'auto'), ...EMPTY(), month: 0 };
  for (const k of DATA) state[k] = LS.get(k, state[k]);
  const save = (...keys) => keys.forEach((k) => LS.set(k, state[k]));
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------------------------------------------------------------- language
  const EN = {
    'Bewaren lukt niet op dit toestel.': 'Saving doesn’t work on this device.',
    'weken': 'weeks',
    'en': 'and',
    'dag': 'day',
    'dagen': 'days',
    'vandaag': 'today',
    'morgen': 'tomorrow',
    'over': 'in',
    'Hoe voel je je vandaag?': 'How do you feel today?',
    'Klachten, stemming en notitie': 'Symptoms, mood and notes',
    'Wat wil je bijhouden?': 'What do you want to track?',
    'Je kunt later altijd wisselen.': 'You can always switch later.',
    'Mijn cyclus': 'My cycle',
    'Mijn zwangerschap': 'My pregnancy',
    'Wat je invult blijft op deze telefoon. rondje heeft geen account en stuurt niets door.': 'What you fill in stays on this phone. rondje has no account and sends nothing anywhere.',
    'Wanneer begon je laatste menstruatie?': 'When did your last period start?',
    'Vul die in, dan rekent rondje de volgende uit.': 'Fill it in and rondje works out the next one.',
    'dag ongesteld': 'day of your period',
    'dagen ongesteld': 'days of your period',
    'Begonnen op': 'Started on',
    'dag later dan verwacht': 'day later than expected',
    'dagen later dan verwacht': 'days later than expected',
    'Een paar dagen verschil komt vaak voor.': 'A few days’ difference is common.',
    'Je menstruatie wordt vandaag verwacht': 'Your period is expected today',
    'Dit is een schatting.': 'This is an estimate.',
    'dag tot je menstruatie': 'day until your period',
    'dagen tot je menstruatie': 'days until your period',
    'Rond': 'Around',
    'nu dag': 'day',
    'Kies de datum': 'Choose the date',
    'Menstruatie is voorbij': 'Period has ended',
    'Menstruatie begonnen': 'Period started',
    'Verwacht': 'Expected',
    'Eisprong': 'Ovulation',
    'Vruchtbaar': 'Fertile',
    'Dag': 'Day',
    'Vruchtbare dagen': 'Fertile days',
    't/m': 'to',
    'geschat': 'estimated',
    'Vandaag uitgerekend': 'Due today',
    'na de uitgerekende datum': 'past your due date',
    'nu': 'now',
    'zwanger': 'pregnant',
    'Zet een afspraak erin': 'Add an appointment',
    'Bijvoorbeeld de verloskundige': 'For example the midwife',
    'Wanneer bel je direct?': 'When to call straight away',
    'Klachten waarbij je niet wacht': 'Symptoms that can’t wait',
    'Menstruatie': 'Period',
    'Verwachte menstruatie': 'Expected period',
    'Vruchtbaar (geschat)': 'Fertile (estimated)',
    'Eisprong (geschat)': 'Ovulation (estimated)',
    'Uitgerekend': 'Due date',
    'Met notitie of afspraak': 'With a note or appointment',
    'Notitie of afspraak': 'Note or appointment',
    'Vorige maand': 'Previous month',
    'Volgende maand': 'Next month',
    'Terug naar vandaag': 'Back to today',
    'Tik op een dag om iets in te vullen.': 'Tap a day to fill something in.',
    'Verwachte dagen zijn schattingen.': 'Expected days are estimates.',
    'Nog geen menstruatie ingevuld': 'No periods yet',
    'Tik op + om er een toe te voegen. Ook eerdere mag.': 'Tap + to add one. Earlier ones too.',
    'Je cyclus is gemiddeld korter dan 21 dagen.': 'Your cycle is shorter than 21 days on average.',
    'Je cyclus is gemiddeld langer dan 42 dagen.': 'Your cycle is longer than 42 days on average.',
    'Bespreek dit eens met je huisarts.': 'It’s worth discussing with your GP.',
    'dagen per cyclus': 'days per cycle',
    'dagen per cyclus, ingesteld': 'days per cycle, as set',
    'Je cycli duurden': 'Your cycles lasted',
    'tot': 'to',
    'Menstruaties': 'Periods',
    'deze cyclus': 'this cycle',
    'Vaak ingevuld, laatste 3 maanden': 'Often filled in, last 3 months',
    'keer': 'time',
    'keer ': 'times',
    'Eerste': 'First',
    'Tweede': 'Second',
    'Derde': 'Third',
    'Afspraken': 'Appointments',
    'Nieuwe afspraak': 'New appointment',
    'Regelen en kiezen': 'To arrange and decide',
    'Onderzoeken en vaccinaties zijn altijd je eigen keuze. Je verloskundige vertelt je er meer over.': 'Tests and vaccinations are always your own choice. Your midwife can tell you more.',
    'Geweest': 'Past',
    'Minder': 'Less',
    'Meer': 'More',
    'Instellingen': 'Settings',
    'Ik houd bij': 'I’m tracking',
    'Cyclus': 'Cycle',
    'Dagen per cyclus': 'Days per cycle',
    'rondje rekent nu met je eigen gemiddelde': 'rondje now uses your own average',
    'Dagen ongesteld': 'Days of bleeding',
    'Toon vruchtbare dagen': 'Show fertile days',
    'Zwangerschap': 'Pregnancy',
    'Uitgerekende datum': 'Due date',
    'Bijhouden stoppen': 'Stop tracking',
    'Weergave': 'Appearance',
    'Automatisch': 'Automatic',
    'Licht': 'Light',
    'Donker': 'Dark',
    'Taal': 'Language',
    'Je gegevens': 'Your data',
    'Maak een reservekopie': 'Make a backup',
    'Zet een reservekopie terug': 'Restore a backup',
    'Wis alles': 'Erase everything',
    'Wat je invult staat alleen op dit toestel. rondje heeft geen account en stuurt niets door.': 'What you fill in is only on this device. rondje has no account and sends nothing anywhere.',
    'Een reservekopie is niet versleuteld, dus bewaar hem op een plek die alleen jij kunt openen. Terugzetten vervangt alles wat er nu in staat.': 'A backup is not encrypted, so keep it somewhere only you can open. Restoring replaces everything in the app now.',
    'Over': 'About',
    'Onderzoeken bij zwangerschap (RIVM)': 'Tests during pregnancy (RIVM)',
    'rondje geeft schattingen en algemene informatie, geen medisch advies. Gebruik het niet als anticonceptie.': 'rondje gives estimates and general information, not medical advice. Don’t use it as contraception.',
    'Dit is een voorbeeld met verzonnen gegevens.': 'This is a preview with made-up data.',
    'Buikkrampen': 'Cramps',
    'Hoofdpijn': 'Headache',
    'Rugpijn': 'Back pain',
    'Moe': 'Tired',
    'Opgeblazen': 'Bloated',
    'Gevoelige borsten': 'Tender breasts',
    'Puistjes': 'Spots',
    'Veel trek': 'Cravings',
    'Slecht slapen': 'Poor sleep',
    'Tussendoor bloedverlies': 'Bleeding between periods',
    'Misselijk': 'Nausea',
    'Brandend maagzuur': 'Heartburn',
    'Bekkenpijn': 'Pelvic pain',
    'Harde buik': 'Tight belly',
    'Dikke handen of voeten': 'Swollen hands or feet',
    'Bloedverlies': 'Bleeding',
    'Blij': 'Happy',
    'Rustig': 'Calm',
    'Prikkelbaar': 'Irritable',
    'Gespannen': 'Tense',
    'Verdrietig': 'Sad',
    'Eerste dag van je laatste menstruatie': 'First day of your last period',
    'Als je het weet': 'If you know',
    'Weet je het niet? Laat dit dan zo. rondje rekent met je eigen gemiddelde zodra je twee menstruaties hebt ingevuld.': 'Not sure? Leave this as it is. rondje uses your own average once you have filled in two periods.',
    'Klaar': 'Done',
    'Laatste menstruatie': 'Last period',
    'Je uitgerekende datum': 'Your due date',
    'Neem de datum over die je van je verloskundige of gynaecoloog kreeg.': 'Use the date your midwife or gynaecologist gave you.',
    'rondje telt hier 40 weken bij op. Heb je na een echo een andere datum gekregen, vul dan die in.': 'rondje adds 40 weeks to this. If you got a different date after a scan, use that one.',
    'van je menstruatie': 'of your period',
    'Rond deze dag verwacht je je menstruatie. Dit is een schatting.': 'Your period is expected around this day. This is an estimate.',
    'Waarschijnlijk vruchtbaar. Dit is een schatting.': 'Probably fertile. This is an estimate.',
    'Rond deze dag is waarschijnlijk je eisprong. Dit is een schatting.': 'You probably ovulate around this day. This is an estimate.',
    'Dit was de laatste dag': 'This was the last day',
    'Laatste dag': 'Last day',
    'Wijzig deze menstruatie': 'Edit this period',
    'Hoort nog bij mijn menstruatie': 'Still part of my period',
    'Menstruatie begon op deze dag': 'Period started on this day',
    'Deze dag moet nog komen.': 'This day is still to come.',
    'Hoeveel bloedverlies?': 'How much bleeding?',
    'Weinig': 'Light',
    'Gemiddeld': 'Medium',
    'Veel': 'Heavy',
    'Klachten': 'Symptoms',
    'Dit kan een reden zijn om direct je verloskundige te bellen. Bekijk wanneer.': 'This can be a reason to call your midwife straight away. See when.',
    'Stemming': 'Mood',
    'Notitie': 'Note',
    'Menstruatie wijzigen': 'Edit period',
    'Menstruatie toevoegen': 'Add a period',
    'Eerste dag': 'First day',
    'Laatste dag (mag leeg)': 'Last day (optional)',
    'Bewaar': 'Save',
    'Verwijder': 'Delete',
    'Afspraak': 'Appointment',
    'Wat': 'What',
    'Bijvoorbeeld controle': 'For example check-up',
    'Tijd (mag leeg)': 'Time (optional)',
    'Wat wil je vragen?': 'What do you want to ask?',
    'Zet in de agenda van je telefoon': 'Add to your phone’s calendar',
    'In deze periode': 'Around this time',
    'Bel direct bij': 'Call straight away if',
    'Bel je verloskundige of gynaecoloog, ook ’s nachts. Is het levensbedreigend of krijg je niemand te pakken, bel dan 112.': 'Call your midwife or gynaecologist, also at night. If it is life-threatening or you can’t reach anyone, call 112.',
    'Bron: folder Zwanger! van verloskundigen, huisartsen, gynaecologen en kraamzorg, mei 2026.': 'Source: the Dutch brochure Zwanger! by midwives, GPs, gynaecologists and maternity care, May 2026.',
    'De eisprong is meestal rond 14 dagen voor je volgende menstruatie. rondje telt die dag en de 5 dagen ervoor als vruchtbaar.': 'Ovulation is usually around 14 days before your next period. rondje counts that day and the 5 days before it as fertile.',
    'Dit is een schatting. Je eisprong kan eerder of later zijn, dus gebruik dit niet om een zwangerschap te voorkomen.': 'This is an estimate. You may ovulate earlier or later, so don’t use this to prevent a pregnancy.',
    'Wil je dit niet zien? Zet het uit bij Instellingen.': 'Don’t want to see this? Turn it off in Settings.',
    'Wat je hebt ingevuld blijft bewaard op dit toestel. Je hoeft hier niets uit te leggen.': 'What you filled in stays on this device. You don’t have to explain anything here.',
    'Mijn baby is geboren': 'My baby has been born',
    'Stop met bijhouden': 'Stop tracking',
    'Gaat het niet goed met je zwangerschap of met jou? Je verloskundige of huisarts is er ook om erover te praten.': 'Is something wrong with your pregnancy, or are you not doing well? Your midwife or GP is also there to talk.',
    'Alles wat je hebt ingevuld wordt van dit toestel gewist. Dit kun je niet terugdraaien.': 'Everything you filled in will be erased from this device. You can’t undo this.',
    'Ja, wis alles': 'Yes, erase everything',
    'Annuleer': 'Cancel',
    'Navigatie': 'Navigation',
    'Sluit': 'Close',
    'Vandaag invullen': 'Fill in today',
    'Vandaag': 'Today',
    'Kalender': 'Calendar',
    'Weken': 'Weeks',
    'Agenda': 'Planner',
    'Zet terug': 'Undo',
    'Alles is teruggezet.': 'Everything is restored.',
    'Dit is geen reservekopie van rondje.': 'This is not a rondje backup.',
    'Kies een datum in de afgelopen 4 maanden.': 'Choose a date in the past 4 months.',
    'Deze datum kan niet kloppen. Kijk hem nog eens na.': 'This date can’t be right. Please check it.',
    'Menstruatie ingevuld': 'Period filled in',
    'Laatste dag ingevuld': 'Last day filled in',
    'Menstruatie aangepast': 'Period updated',
    'Kies een eerste dag die al geweest is.': 'Choose a first day in the past.',
    'De laatste dag klopt niet. Kijk hem nog eens na.': 'The last day isn’t right. Please check it.',
    'Er staat al een menstruatie op deze dagen.': 'There is already a period on these days.',
    'Menstruatie bewaard': 'Period saved',
    'Menstruatie verwijderd': 'Period deleted',
    'Vul in wat het is en kies een dag.': 'Fill in what it is and choose a day.',
    'Afspraak bewaard': 'Appointment saved',
    'Afspraak verwijderd': 'Appointment deleted',
    'Alles is gewist.': 'Everything is erased.',
    'Een stipje': 'A speck',
    'van hoofd tot billen': 'from head to bottom',
    'van hoofd tot hielen': 'from head to heels',
    'gemiddeld gewicht': 'average weight',
    'Dit zijn gemiddelden. Elke baby groeit anders, dus kleine verschillen zijn normaal. Je verloskundige kijkt hoe jouw baby groeit.': 'These are averages. Every baby grows differently, so small differences are normal. Your midwife checks how your baby is growing.',
    'Vanaf week 14 wordt de lengte tot de hielen gemeten, daarom is er dan een sprong.': 'From week 14 the length is measured to the heels, which is why it jumps there.',
    'Lengte, gewicht en ontwikkeling: perinatology.com en MedlinePlus. De tekeningen zijn vereenvoudigd.': 'Length, weight and development: perinatology.com and MedlinePlus. The drawings are simplified.',
    'Elk moment': 'Any moment',
    'Meld het 3 weken vooraf. Start tussen': 'Tell them 3 weeks ahead. Starts between',
    'Alle afspraken': 'All appointments',
    'Eerst regelen en kiezen': 'Next to arrange and decide',
    'Hele lijst': 'Whole list',
    'van': 'of',
    'klaar': 'done',
    'Afgevinkt': 'Ticked off',
  };
  const T = (nl) => (state.lang === 'en' && Object.hasOwn(EN, nl) ? EN[nl] : nl);
  const L = (nl, en) => (state.lang === 'en' ? en : nl);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const plural = (n, one, many) => `${n} ${T(n === 1 ? one : many)}`;

  // ---------------------------------------------------------------- dates: always 'yyyy-mm-dd' in local time
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const day = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const plus = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const diff = (a, b) => Math.round((day(a) - day(b)) / 864e5); // a - b in days
  const isDate = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(day(s)) === s;
  const format = (d, o) => new Intl.DateTimeFormat(state.lang === 'en' ? 'en-GB' : 'nl-NL', o).format(d);
  const shortDate = (s) => format(day(s), { day: 'numeric', month: 'short', ...(Math.abs(diff(s, today())) > 300 && { year: 'numeric' }) });
  const longDate = (s) => format(day(s), { weekday: 'long', day: 'numeric', month: 'long' });

  // ---------------------------------------------------------------- the cycle
  const byStart = () => [...state.periods].sort((a, b) => a.start.localeCompare(b.start));
  const mean = (a) => a.reduce((n, x) => n + x, 0) / a.length;
  const periodLength = () => { const l = byStart().filter((p) => p.end).slice(-6).map((p) => diff(p.end, p.start) + 1); return l.length ? Math.round(mean(l)) : state.cycle.period; };
  const isOpen = (p) => !p.end && p === byStart().at(-1) && diff(today(), p.start) < 10;
  /** Last day of a period: filled in, still going on, or estimated when nobody filled it in. */
  function endOf(p) {
    if (p.end) return p.end;
    if (isOpen(p)) return today();
    const next = byStart().find((x) => x.start > p.start), end = plus(p.start, periodLength() - 1);
    return next && end >= next.start ? plus(next.start, -1) : end;
  }
  const periodOn = (d) => state.periods.find((p) => p.start <= d && d <= endOf(p));
  /** Real cycles, newest last. A gap of more than 60 days means that something was not filled in, or a pregnancy. */
  function cycles() {
    const p = byStart();
    return p.slice(1).map((x, i) => ({ start: p[i].start, len: diff(x.start, p[i].start), period: diff(endOf(p[i]), p[i].start) + 1 })).filter((c) => c.len >= 15 && c.len <= 60);
  }
  function outlook() {
    const last = byStart().at(-1), known = cycles().slice(-6).map((c) => c.len);
    const len = known.length ? Math.round(mean(known)) : state.cycle.len, period = Math.min(periodLength(), len - 1);
    if (!last) return { len, period };
    const next = plus(last.start, len), left = diff(next, today());
    return { len, period, last, next, left, stale: left < -30, dayNo: diff(today(), last.start) + 1, ovulation: plus(next, -14) };
  }
  /** What a day is: p = period, e = expected period, f = fertile, o = around ovulation. */
  function kindOf(d, o = outlook()) {
    if (periodOn(d)) return 'p';
    if (state.mode !== 'cycle' || !o.last || o.stale) return '';
    for (let k = 1; k <= (o.left < 0 ? 1 : 4); k++) {
      const start = plus(o.last.start, k * o.len), n = diff(d, start);
      if (n >= 0 && n < o.period && d >= today()) return 'e';
      if (state.cycle.fertile && n <= -14 && n >= -19) return n === -14 ? 'o' : 'f';
    }
    return '';
  }
  function startPeriod(d) {
    const next = byStart().find((p) => p.start > d && diff(p.start, d) <= 7);
    if (next) next.start = d;
    else {
      const last = byStart().at(-1);
      if (last && !last.end && last.start < d) last.end = endOf(last) >= d ? plus(d, -1) : endOf(last);
      state.periods.push({ id: newId(), start: d, end: null });
    }
    save('periods');
  }

  // ---------------------------------------------------------------- the pregnancy
  const pregDays = (d = today()) => 280 - diff(state.preg.due, d);
  const weekOf = (d) => Math.floor(pregDays(d) / 7);
  const weekStart = (w) => plus(state.preg.due, w * 7 - 280);
  const weeksText = (n) => { const w = Math.floor(n / 7), d = n % 7; return `${plural(w, 'week', 'weken')}${d ? ` ${T('en')} ${plural(d, 'dag', 'dagen')}` : ''}`; };
  const infoOf = (w) => [...WEEKS].reverse().find((s) => s[0] <= w) || WEEKS[0];
  const number = (n, digits) => new Intl.NumberFormat(state.lang === 'en' ? 'en-GB' : 'nl-NL', { maximumFractionDigits: digits }).format(n);
  const lengthOf = (w) => { const n = infoOf(w)[1]; return !n ? '' : n < 1 ? `${Math.round(n * 10)} mm` : `${number(n, 1)} cm`; };
  const weightOf = (w) => { const n = infoOf(w)[2]; return !n ? '' : n < 1000 ? `${n} g` : `${number(n / 1000, 1)} kg`; };
  const weekTitle = (w) => { const i = infoOf(w); return L(i[3], i[4]); };
  const trimester = (w) => (w < 13 ? 1 : w < 28 ? 2 : 3);
  const nextAppts = () => state.appts.filter((a) => a.date >= today()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const relative = (d) => { const n = diff(d, today()); return n === 0 ? T('vandaag') : n === 1 ? T('morgen') : n > 1 && n < 14 ? `${T('over')} ${n} ${T('dagen')}` : shortDate(d); };

  // ---------------------------------------------------------------- icons
  const icon = (d, w = 1.9) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const CAL = 'M6.5 5.5h11A2.5 2.5 0 0 1 20 8v9.500a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.500V8a2.5 2.5 0 0 1 2.5-2.5zM4 10h16M8.5 3.500v3.500M15.5 3.500v3.5';
  const ICON = {
    plus: icon('M12 5v14M5 12h14', 2.4), close: icon('M6 6l12 12M18 6 6 18', 2.4), check: icon('M5 12.5l4.5 4.5L19 7.5', 3),
    calendar: icon(CAL), smile: icon('M12 3.500a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM8.5 14c1.800 2.600 5.200 2.600 7 0M9 9.500v.6M15 9.500v.6', 2),
    phone: icon('M7.5 4h2l1.5 4-2 1.500a11 11 0 0 0 5.5 5.500l1.5-2 4 1.500v2A2.5 2.5 0 0 1 17.300 19 13.5 13.5 0 0 1 5 6.700 2.5 2.5 0 0 1 7.5 4z'),
    flower: icon('M12 9.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM12 9.500c-3.5-2-2.5-6 0-6s3.5 4 0 6M14.400 11.200c.8-3.900 5-4 5.700-1.600s-2.700 4.5-5.700 1.600M13.5 14c4 .4 4.800 4.5 2.700 5.900s-5.200-1.900-2.700-5.900M10.5 14c2.5 4 .6 7.300-1.5 5.900s-1.300-5.5 1.5-5.900M9.600 11.200c-3 2.900-6.400.8-5.700-1.600s4.900-2.300 5.700 1.600', 1.7),
    chevron: '<svg class="chevron" viewBox="0 0 8 13" aria-hidden="true"><path d="M1.5 1.5 6.5 6.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  /** The logo: rondje in Inter Black, with a heart in the round o and a drop as the dot on the j. */
  const WORDMARK = `<svg class="wordmark" viewBox="0 -880 3260 1100" role="img" aria-label="rondje"><path fill="currentColor" d="M49.8 0H246.1V-284.2C246.1 -346.7 288.6 -387.7 346.7 -387.7C366.7 -387.7 399.4 -384.8 418.9 -377.9V-544.9C403.3 -549.8 386.2 -552.7 369.1 -552.7C311 -552.7 265.6 -518.6 246.1 -441.4H240.2V-545.9H49.8ZM746.6 9.8C923.8 9.8 1028.3 -103.5 1028.3 -271.5C1028.3 -439 923.8 -552.7 746.6 -552.7C568.4 -552.7 463.9 -439 463.9 -271.5C463.9 -103.5 568.4 9.8 746.6 9.8ZM1304.7 -306.6C1304.7 -360.8 1335.4 -393.6 1383.8 -393.6C1433.1 -393.6 1461.9 -360.8 1461.9 -306.6V0H1658.2V-347.7C1658.2 -466.8 1583.5 -552.7 1467.8 -552.7C1374.5 -552.7 1322.8 -497.1 1295.9 -422.9L1292.5 -545.9H1108.4V0H1304.7ZM1953.1 6.8C2029.8 6.8 2082 -34.2 2104.5 -89.8H2109.4V0H2303.7V-727.5H2107.4V-450.2H2104.5C2083.5 -505.9 2032.2 -552.7 1951.2 -552.7C1843.3 -552.7 1738.3 -470.2 1738.3 -272.5C1738.3 -84 1836.4 6.8 1953.1 6.8ZM2025.4 -143.6C1971.2 -143.6 1940.4 -191.9 1940.4 -272.5C1940.4 -353.5 1971.2 -402.3 2025.4 -402.3C2079.1 -402.3 2112.3 -353.5 2112.3 -272.5C2112.3 -193.4 2079.1 -143.6 2025.4 -143.6ZM2403.3 -545.9V14.6C2403.3 45.9 2389.2 59.6 2341.8 59.6H2319.3V204.1H2359.4C2502.9 204.1 2599.6 162.1 2599.6 18.6V-545.9ZM2960.9 9.8C3100.1 9.8 3191.9 -51.8 3219.7 -149.9L3046.9 -175.3C3035.2 -145 3004.9 -127.9 2964.8 -127.9C2910.6 -127.9 2874.5 -160.2 2872.1 -227.5H3227.5V-272.5C3227.5 -446.3 3121.1 -552.7 2956.1 -552.7C2787.1 -552.7 2679.7 -440.4 2679.7 -271.5C2679.7 -94.7 2785.6 9.8 2960.9 9.8ZM2873.5 -335C2879.4 -386.7 2908.2 -415 2958 -415C3007.8 -415 3036.6 -386.7 3042.5 -335Z"/><path fill="var(--drop)" d="M746 -108C640 -178 578 -236 578 -314C578 -372 620 -410 668 -410C702 -410 730 -392 746 -362C762 -392 790 -410 824 -410C872 -410 914 -372 914 -314C914 -236 852 -178 746 -108Z"/><path fill="var(--drop)" d="M2501 -880C2518 -820 2592 -774 2592 -700C2592 -646 2552 -610 2501 -610C2450 -610 2410 -646 2410 -700C2410 -774 2484 -820 2501 -880Z"/></svg>`;
  const NAVS = {
    home: ['Vandaag', 'M4 11.2 12 4.5l8 6.7V18a2 2 0 0 1-2 2h-3.2v-5a2.8 2.8 0 0 0-5.6 0v5H6a2 2 0 0 1-2-2z'],
    calendar: ['Kalender', CAL],
    cycle: ['Cyclus', 'M19.5 9.200A8 8 0 0 0 5 8.200M5 4.500v4h4M4.5 14.800A8 8 0 0 0 19 15.800M19 19.500v-4h-4'],
    weeks: ['Weken', 'M12 20C5 15.5 3.5 12 3.5 9.200A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2.200C20.5 12 19 15.5 12 20z'],
    plan: ['Agenda', 'M9.5 6.500H20M9.5 12H20M9.5 17.500H20M4 6.500l1.200 1.200L7.300 5.500M4 12l1.200 1.200L7.300 11M4 17.500l1.200 1.200 2.100-2.200'],
    settings: ['Instellingen', 'M4 7.5h8M17 7.5h3M4 16.5h3M12 16.5h8M14.5 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM9.5 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z'],
  };
  const tabs = () => (state.mode === 'cycle' ? ['home', 'calendar', 'cycle', 'settings'] : state.mode === 'pregnancy' ? ['home', 'calendar', 'weeks', 'plan', 'settings'] : ['home', 'settings']);
  const segment = (action, options, current, cls = '') => `<div class="segment ${cls}" role="group">${options.map(([id, label]) => `<button data-action="${action}" data-v="${id}" aria-pressed="${id === current}" class="${id === current ? 'on' : ''}">${label}</button>`).join('')}</div>`;

  // ---------------------------------------------------------------- Vandaag
  /** A ring of `total` parts with coloured pieces [from, to, colour] and a marker for today. */
  function ring(total, parts, mark, fig) {
    const R = 104, C = 2 * Math.PI * R, unit = C / total;
    const arc = ([a, b, colour]) => { const len = Math.max(0.1, (b - a) * unit - 18); return `<circle cx="120" cy="120" r="${R}" stroke="var(--${colour})" stroke-width="18" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-(a * unit + 9)).toFixed(1)}"/>`; };
    const angle = mark / total * 2 * Math.PI;
    return `<div class="ring"><svg viewBox="0 0 240 240" aria-hidden="true"><circle class="disc" cx="120" cy="120" r="84"/><circle cx="120" cy="120" r="${R}" stroke="var(--track)" stroke-width="18"/>${parts.map(arc).join('')}<circle class="marker" cx="${(120 + R * Math.cos(angle)).toFixed(1)}" cy="${(120 + R * Math.sin(angle)).toFixed(1)}" r="12"/></svg>${fig}</div>`;
  }
  const nowLine = (n, title, text) => `<div class="now-line"><div class="big-number">${n}</div><div class="now-text"><div class="condition">${title}</div><div class="minmax">${text}</div></div></div>`;
  const plainLine = (title, text) => `<div class="plain"><div class="condition">${title}</div><div class="minmax">${text}</div></div>`;
  const fact = (action, ico, title, text, more = '') => `<button class="fact" data-action="${action}" ${more}><span class="fact-icon">${ico}</span><span class="fact-text"><b>${title}</b><small>${text}</small></span>${ICON.chevron}</button>`;
  function feelFact() {
    const l = state.days[today()] || {}, all = [l.mood && T(l.mood), ...(l.symptoms || []).map(T)].filter(Boolean);
    return fact('day', ICON.smile, T('Hoe voel je je vandaag?'), esc(all.length ? all.join(', ') : T('Klachten, stemming en notitie')), `data-d="${today()}"`);
  }

  function welcomeHTML() {
    return `<section class="now-card">${ring(28, [[0, 5, 'drop'], [9, 15, 'fert']], 18.5, figure('drop', 'good', true))}
      ${plainLine(T('Wat wil je bijhouden?'), T('Je kunt later altijd wisselen.'))}
      <div class="two-up"><button class="primary-button" data-action="setup" data-v="cycle">${T('Cyclus')}</button><button class="primary-button" data-action="setup" data-v="pregnancy">${T('Zwangerschap')}</button></div></section>
      <p class="section-footer">${T('Wat je invult blijft op deze telefoon. rondje heeft geen account en stuurt niets door.')}</p>`;
  }

  function cycleHome() {
    const o = outlook(), open = o.last && isOpen(o.last), kind = kindOf(today(), o);
    const parts = [[0, o.period, 'drop']];
    if (state.cycle.fertile && o.len - 19 >= 0) parts.push([Math.max(o.period, o.len - 19), o.len - 13, 'fert']);
    let line, fig = figure('drop', 'calm', true);
    if (!o.last || o.stale) line = plainLine(T('Wanneer begon je laatste menstruatie?'), T('Vul die in, dan rekent rondje de volgende uit.'));
    else if (open) { line = nowLine(o.dayNo, T(o.dayNo === 1 ? 'dag ongesteld' : 'dagen ongesteld'), `${T('Begonnen op')} ${shortDate(o.last.start)}`); fig = figure('drop', 'rest', true); }
    else if (o.left < 0) line = nowLine(-o.left, T(o.left === -1 ? 'dag later dan verwacht' : 'dagen later dan verwacht'), T('Een paar dagen verschil komt vaak voor.'));
    else if (o.left === 0) line = plainLine(T('Je menstruatie wordt vandaag verwacht'), T('Dit is een schatting.'));
    else { line = nowLine(o.left, T(o.left === 1 ? 'dag tot je menstruatie' : 'dagen tot je menstruatie'), `${T('Rond')} ${shortDate(o.next)}, ${T('nu dag')} ${o.dayNo}`); if (kind === 'f' || kind === 'o') fig = figure('bloom', 'good', true); }
    const button = !o.last || o.stale ? `<button class="primary-button" data-action="period-new">${T('Kies de datum')}</button>`
      : open ? `<button class="primary-button quiet" data-action="period-stop">${T('Menstruatie is voorbij')}</button>`
        : `<button class="primary-button" data-action="period-start">${T('Menstruatie begonnen')}</button>`;
    const pills = !o.last || o.stale ? '<div style="height:14px"></div>' : `<div class="pills">${[...Array(o.left < 0 ? 7 : 14)].map((_, i) => {
      const d = plus(today(), i), k = kindOf(d, o), no = diff(d, o.last.start) + 1;
      return `<button class="pill" data-action="day" data-d="${d}"><small class="${k === 'p' || k === 'e' ? 'p' : k ? 'f' : ''}">${i ? format(day(d), { weekday: 'short', day: 'numeric' }) : T('vandaag')}</small>${figure(k === 'p' || k === 'e' ? 'drop' : k ? 'flower' : 'ball', k === 'p' ? 'rest' : k ? 'good' : 'calm')}<b>${k === 'e' ? T('Verwacht') : k === 'o' ? T('Eisprong') : k === 'f' ? T('Vruchtbaar') : `${T('Dag')} ${o.left >= 0 && no > o.len ? no - o.len : no}`}</b></button>`;
    }).join('')}</div>`;
    let fert = '';
    if (state.cycle.fertile && o.last && !o.stale && o.left >= 0) {
      const ov = o.ovulation >= today() ? o.ovulation : plus(o.ovulation, o.len);
      fert = fact('fertile', ICON.flower, T('Vruchtbare dagen'), `${shortDate(plus(ov, -5))} ${T('t/m')} ${shortDate(ov)}, ${T('geschat')}`);
    }
    return `<section class="now-card">${ring(o.len, parts, o.last && !o.stale ? Math.min(o.len - .5, o.dayNo - .5) : 0, fig)}${line}${button}</section>${pills}<div class="facts">${fert}${feelFact()}</div>`;
  }

  function pregHome() {
    const n = pregDays(), w = Math.floor(n / 7), left = 280 - n, appt = nextAppts()[0];
    const text = left > 0 ? L(`Nog ${plural(left, 'dag', 'dagen')}`, `${plural(left, 'dag', 'dagen')} to go`) : left === 0 ? T('Vandaag uitgerekend') : `${plural(-left, 'dag', 'dagen')} ${T('na de uitgerekende datum')}`;
    const pills = [...Array(8)].map((_, i) => w + i).filter((x) => x >= 4 && x <= 41).map((x) => {
      return `<button class="pill" data-action="week" data-w="${x}"><small class="${x === w ? 'p' : ''}">${x === w ? T('nu') : `${T('week')} ${x}`}</small>${fetus(x)}<b>${lengthOf(x) || (x < 6 ? T('Een stipje') : T('Elk moment'))}</b></button>`;
    }).join('');
    return `<button class="now-card" data-action="week" data-w="${w}">${ring(280, [[0, Math.min(280, Math.max(12, n)), 'drop']], Math.min(280, n), fetus(w, 'ring'))}
        ${nowLine(w, `${T(w === 1 ? 'week' : 'weken')}${n % 7 ? ` ${T('en')} ${plural(n % 7, 'dag', 'dagen')}` : ` ${T('zwanger')}`}`, text)}<span class="more-line">${weekTitle(w)}${lengthOf(w) ? `, ${lengthOf(w)}` : ''}${ICON.chevron}</span></button>
      ${pills ? `<div class="pills">${pills}</div>` : '<div style="height:14px"></div>'}
      <div class="facts">${appt ? fact('appt', ICON.calendar, esc(appt.title), `${relative(appt.date)}${appt.time ? `, ${esc(appt.time)}` : ''}`, `data-id="${esc(appt.id)}"`) : fact('appt-new', ICON.calendar, T('Zet een afspraak erin'), T('Bijvoorbeeld de verloskundige'))}
        ${feelFact()}${fact('call', ICON.phone, T('Wanneer bel je direct?'), T('Klachten waarbij je niet wacht'))}</div>`;
  }
  const homeHTML = () => (state.mode === 'cycle' ? cycleHome() : state.mode === 'pregnancy' ? pregHome() : welcomeHTML());

  // ---------------------------------------------------------------- Kalender
  function calendarHTML() {
    const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() + state.month, 1, 12), o = outlook(), preg = state.mode === 'pregnancy';
    const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
    const names = [...Array(7)].map((_, i) => format(new Date(2024, 0, 1 + i, 12), { weekday: 'short' }).slice(0, 2));
    const label = { p: T('Menstruatie'), e: T('Verwachte menstruatie'), f: T('Vruchtbaar (geschat)'), o: T('Eisprong (geschat)') };
    const cells = [...Array(count)].map((_, i) => {
      const d = plus(iso(first), i), k = preg && pregDays(d) > 10 ? '' : kindOf(d, o), l = state.days[d], dot = l || state.appts.some((a) => a.date === d);
      const n = preg ? pregDays(d) : -1, wk = n >= 0 && n <= 294 && n % 7 === 0 ? n / 7 : null, due = preg && d === state.preg.due;
      const says = [longDate(d), due ? T('Uitgerekend') : label[k], wk != null && `${wk} ${T('weken')}`, dot && T('Met notitie of afspraak')].filter(Boolean).join(', ');
      return `<button class="day ${due ? 'o' : k}${wk != null && !k && !due ? ' wk' : ''}${d === today() ? ' today' : ''}" style="${i ? '' : `grid-column:${lead + 1}`}" data-action="day" data-d="${d}" aria-label="${esc(says)}">${wk != null ? `<small${due ? ' style="color:inherit"' : ''}>${wk}w</small>` : ''}${i + 1}${dot ? '<i></i>' : ''}</button>`;
    }).join('');
    const legend = preg ? [['o', 'Uitgerekend'], ['p', 'Menstruatie'], ['n', 'Notitie of afspraak']] : [['p', 'Menstruatie'], ['e', 'Verwacht'], ...(state.cycle.fertile ? [['f', 'Vruchtbaar'], ['o', 'Eisprong']] : []), ['n', 'Notitie of afspraak']];
    return `<section class="cal"><header class="cal-head"><button data-action="month" data-v="-1" aria-label="${T('Vorige maand')}">${ICON.chevron}</button><h1>${cap(format(first, { month: 'long', year: 'numeric' }))}</h1><button data-action="month" data-v="1" aria-label="${T('Volgende maand')}">${ICON.chevron}</button></header>
      <div class="days-grid">${names.map((x) => `<span aria-hidden="true">${x}</span>`).join('')}${cells}</div>
      <div class="legend">${legend.map(([c, x]) => `<span><i class="${c}"></i>${T(x)}</span>`).join('')}</div></section>
      ${state.month ? `<button class="primary-button wide quiet" data-action="month" data-v="0">${T('Terug naar vandaag')}</button>` : ''}
      <p class="section-footer">${T('Tik op een dag om iets in te vullen.')}${preg ? '' : ` ${T('Verwachte dagen zijn schattingen.')}`}</p>`;
  }

  // ---------------------------------------------------------------- Cyclus
  const blankHTML = (title, text, fig) => `<div class="blank">${figure(fig, 'rest')}<h2>${title}</h2><p>${text}</p></div>`;
  function cycleHTML() {
    const list = byStart().reverse(), done = cycles(), o = outlook(), lens = done.map((c) => c.len);
    if (!list.length) return blankHTML(T('Nog geen menstruatie ingevuld'), T('Tik op + om er een toe te voegen. Ook eerdere mag.'), 'drop').replace('margin-top', '');
    const recent = lens.slice(-6), avg = recent.length ? mean(recent) : 0;
    const note = recent.length >= 3 && (avg < 21 || avg > 42) ? `<button class="warning-line" data-action="about-cycle"><span>${T(avg < 21 ? 'Je cyclus is gemiddeld korter dan 21 dagen.' : 'Je cyclus is gemiddeld langer dan 42 dagen.')} ${T('Bespreek dit eens met je huisarts.')}</span></button>` : '';
    const count = {};
    for (const [d, l] of Object.entries(state.days)) if (diff(today(), d) < 90) for (const s of l.symptoms || []) count[s] = (count[s] || 0) + 1;
    const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 4), max = Math.max(...lens, o.len);
    return `<div class="stats"><div class="stat"><b>${o.len}</b><span>${T(lens.length ? 'dagen per cyclus' : 'dagen per cyclus, ingesteld')}</span></div><div class="stat"><b>${o.period}</b><span>${T('dagen ongesteld')}</span></div></div>${note}
      ${lens.length > 1 ? `<p class="section-footer">${T('Je cycli duurden')} ${Math.min(...lens)} ${T('tot')} ${Math.max(...lens)} ${T('dagen')}.</p>` : ''}
      <div class="section-title">${T('Menstruaties')}</div><div class="group list">${list.map((p) => {
    const c = done.find((x) => x.start === p.start), days = diff(endOf(p), p.start) + 1;
    return `<button class="row bar-row" data-action="period-edit" data-id="${esc(p.id)}"><span><b>${shortDate(p.start)} ${T('t/m')} ${isOpen(p) ? T('nu') : shortDate(endOf(p))}</b><span class="row-value">${c ? `${c.len} ${T('dagen')}` : p === list[0] ? T('deze cyclus') : ''}</span></span>
          <span class="bar" style="width:${c ? Math.round(c.len / max * 100) : 100}%"><i style="width:${Math.min(100, Math.round(days / (c ? c.len : max) * 100))}%"></i></span></button>`;
  }).join('')}</div>
      ${top.length ? `<div class="section-title">${T('Vaak ingevuld, laatste 3 maanden')}</div><div class="group list">${top.map(([s, n]) => `<div class="row"><span>${T(s)}</span><span class="row-value">${plural(n, 'keer', 'keer ')}</span></div>`).join('')}</div>` : ''}`;
  }

  // ---------------------------------------------------------------- Weken
  function weekCard(w, tag = 'h1') {
    const i = infoOf(w), length = lengthOf(w), weight = weightOf(w);
    return `<section class="week-card"><div class="week-picture">${fetus(w)}</div><${tag}>${weekTitle(w)}</${tag}><p>${L(i[5], i[6])}</p></section>
      ${length ? `<div class="stats${weight ? '' : ' one'}"><div class="stat"><b>${length}</b><span>${T(w < 14 ? 'van hoofd tot billen' : 'van hoofd tot hielen')}</span></div>${weight ? `<div class="stat"><b>${weight}</b><span>${T('gemiddeld gewicht')}</span></div>` : ''}</div>` : ''}`;
  }
  function weeksHTML() {
    const w = weekOf(today());
    return `${weekCard(w)}${[1, 2, 3].map((t) => `<div class="section-title">${T(['Eerste', 'Tweede', 'Derde'][t - 1])} ${T('trimester')}</div><div class="group list">${[...Array(37)].map((_, i) => i + 4).filter((x) => trimester(x) === t).map((x) => `<button class="row food${x < w ? ' past' : ''}" data-action="week" data-w="${x}"><span class="food-main">${fetus(x)}<span class="food-text"><b>${T('Week')} ${x}${x === w ? `, ${T('nu')}` : ''}</b><small>${weekTitle(x)}</small></span>${lengthOf(x) ? `<span class="days">${lengthOf(x)}</span>` : ''}</span></button>`).join('')}</div>`).join('')}
      <p class="section-footer">${T('Dit zijn gemiddelden. Elke baby groeit anders, dus kleine verschillen zijn normaal. Je verloskundige kijkt hoe jouw baby groeit.')} ${T('Vanaf week 14 wordt de lengte tot de hielen gemeten, daarom is er dan een sprong.')}</p>`;
  }

  // ---------------------------------------------------------------- Agenda
  const todoWhen = (t) => (t[0] === 'leave' ? `${T('Meld het 3 weken vooraf. Start tussen')} ${shortDate(plus(state.preg.due, 1 - 42))} ${T('en')} ${shortDate(plus(state.preg.due, 1 - 28))}` : L(t[5], t[6]));
  const isSmall = () => document.querySelector('.page').classList.contains('small');
  const doneList = () => TODO.filter((t) => (state.preg.done || []).includes(t[0]));
  const apptRow = (a) => `<button class="row food" data-action="appt" data-id="${esc(a.id)}"><span class="food-main"><span class="fact-icon">${ICON.calendar}</span><span class="food-text"><b>${esc(a.title)}</b><small>${longDate(a.date)}${a.time ? `, ${esc(a.time)}` : ''}</small></span></span></button>`;
  function todoRow(t) {
    const w = weekOf(today()), on = doneList().includes(t), now = !on && w >= t[1] && w <= t[2];
    return `<button class="row todo${on ? ' done' : ''}" data-action="todo" data-id="${t[0]}" role="checkbox" aria-checked="${on}"><i class="tick${on ? ' on' : ''}"><i>${ICON.check}</i></i><span class="food-text"><b>${L(t[3], t[4])}</b><small>${todoWhen(t)}</small></span>${now ? `<span class="days now">${T('nu')}</span>` : ''}</button>`;
  }
  /** Fits on one screen: what comes next. The complete lists open in a sheet. */
  function planHTML() {
    const small = isSmall(), soon = nextAppts(), show = soon.slice(0, small ? 1 : 2), open = TODO.filter((t) => !doneList().includes(t)).sort((a, b) => a[1] - b[1]).slice(0, small ? 3 : 4);
    const all = state.appts.length > show.length ? `<button class="row" data-action="all-appts"><span>${T('Alle afspraken')}</span><span class="row-value">${state.appts.length}</span></button>` : '';
    return `<div class="section-title first">${T('Afspraken')}</div><div class="group list">${show.map(apptRow).join('')}${all}<button class="row" data-action="appt-new"><span class="row-title accent">${ICON.plus}${T('Nieuwe afspraak')}</span></button></div>
      <div class="section-title">${T(open.length ? 'Eerst regelen en kiezen' : 'Regelen en kiezen')}</div><div class="group list">${open.map(todoRow).join('')}<button class="row" data-action="all-todo"><span>${T('Hele lijst')}</span><span class="row-value">${doneList().length} ${T('van')} ${TODO.length} ${T('klaar')}</span></button></div>`;
  }

  // ---------------------------------------------------------------- Instellingen
  const stepper = (label, key, sub = '') => `<div class="row"><span class="row-text"><span>${T(label)}</span>${sub ? `<span class="row-sub">${T(sub)}</span>` : ''}</span><span class="stepper"><button data-action="step" data-k="${key}" data-v="-1" aria-label="${T('Minder')}">−</button><span>${state.cycle[key]}</span><button data-action="step" data-k="${key}" data-v="1" aria-label="${T('Meer')}">+</button></span></div>`;
  function settingsHTML() {
    const sub = (t) => `<div class="section-title">${T(t)}</div>`, known = cycles().length;
    return `<div class="page-head"><h1>${T('Instellingen')}</h1></div>
      ${state.mode ? `<div class="section-title first">${T('Ik houd bij')}</div>${segment('mode', [['cycle', T('Mijn cyclus')], ['pregnancy', T('Mijn zwangerschap')]], state.mode, 'two')}` : ''}
      ${state.mode === 'cycle' ? `${sub('Cyclus')}<div class="group list">${stepper('Dagen per cyclus', 'len', known ? 'rondje rekent nu met je eigen gemiddelde' : '')}${stepper('Dagen ongesteld', 'period')}
        <button class="row" data-action="fertile-toggle" role="switch" aria-checked="${!!state.cycle.fertile}"><span>${T('Toon vruchtbare dagen')}</span><i class="switch"></i></button></div>` : ''}
      ${state.mode === 'pregnancy' ? `${sub('Zwangerschap')}<div class="group list"><button class="row" data-action="setup" data-v="pregnancy"><span>${T('Uitgerekende datum')}</span><span class="row-value">${shortDate(state.preg.due)}</span></button></div>` : ''}
      ${sub('Weergave')}${segment('theme', [['auto', T('Automatisch')], ['light', T('Licht')], ['dark', T('Donker')]], state.theme)}
      ${sub('Taal')}${segment('lang', [['nl', 'Nederlands'], ['en', 'English']], state.lang, 'two')}
      ${sub('Meer')}<div class="group list"><button class="row" data-action="data"><span>${T('Je gegevens')}</span>${ICON.chevron}</button><button class="row" data-action="about"><span>${T('Over')} rondje</span>${ICON.chevron}</button></div>`;
  }

  // ---------------------------------------------------------------- the sheets
  const SYMPTOMS = {
    cycle: ['Buikkrampen', 'Hoofdpijn', 'Rugpijn', 'Moe', 'Opgeblazen', 'Gevoelige borsten', 'Puistjes', 'Veel trek', 'Slecht slapen', 'Tussendoor bloedverlies'],
    pregnancy: ['Misselijk', 'Moe', 'Brandend maagzuur', 'Rugpijn', 'Bekkenpijn', 'Harde buik', 'Hoofdpijn', 'Dikke handen of voeten', 'Slecht slapen', 'Bloedverlies'],
  };
  const MOODS = ['Blij', 'Rustig', 'Prikkelbaar', 'Gespannen', 'Verdrietig'];
  /** Complaints that are on the list of when to call the midwife. */
  function alarm(d, symptoms = []) {
    if (state.mode !== 'pregnancy') return false;
    const n = pregDays(d), has = (s) => symptoms.includes(s);
    return has('Bloedverlies') || (n > 140 && (has('Hoofdpijn') || has('Dikke handen of voeten'))) || (n < 259 && has('Harde buik'));
  }
  const chips = (action, list, on) => `<div class="chips">${list.map((s) => `<button data-action="${action}" data-v="${s}" aria-pressed="${on(s)}" class="${on(s) ? 'on' : ''}">${T(s)}</button>`).join('')}</div>`;
  const dateField = (label, id, value, min, max) => `<label class="section-title" for="${id}">${T(label)}</label><div class="group"><input class="field" type="date" id="${id}" value="${esc(value || '')}" ${min ? `min="${min}"` : ''} ${max ? `max="${max}"` : ''}></div>`;
  const error = () => (sheet.error ? `<p class="warning-line" role="alert"><span>${T(sheet.error)}</span></p>` : '');

  const SHEETS = {
    'all-appts': () => [T('Afspraken'), `<div class="group list">${nextAppts().map(apptRow).join('')}<button class="row" data-action="appt-new"><span class="row-title accent">${ICON.plus}${T('Nieuwe afspraak')}</span></button></div>
      ${state.appts.some((a) => a.date < today()) ? `<div class="section-title">${T('Geweest')}</div><div class="group list">${state.appts.filter((a) => a.date < today()).sort((a, b) => b.date.localeCompare(a.date)).map(apptRow).join('')}</div>` : ''}`],
    'all-todo': () => [T('Regelen en kiezen'), `<div class="group list">${TODO.map(todoRow).join('')}</div><p class="section-footer">${T('Onderzoeken en vaccinaties zijn altijd je eigen keuze. Je verloskundige vertelt je er meer over.')}</p>`],
    data: () => [T('Je gegevens'), `<p class="lead">${T('Wat je invult staat alleen op dit toestel. rondje heeft geen account en stuurt niets door.')}</p>
      <div class="group list">${DEMO ? '' : `<button class="row" data-action="export"><span>${T('Maak een reservekopie')}</span>${ICON.chevron}</button><button class="row" data-action="import"><span>${T('Zet een reservekopie terug')}</span>${ICON.chevron}</button>`}<button class="row danger" data-action="wipe">${T('Wis alles')}</button></div><input type="file" id="file" accept=".json,application/json" hidden>
      ${DEMO ? '' : `<p class="section-footer">${T('Een reservekopie is niet versleuteld, dus bewaar hem op een plek die alleen jij kunt openen. Terugzetten vervangt alles wat er nu in staat.')}</p>`}`],
    about: () => [`${T('Over')} rondje`, `<p class="lead">${T('rondje geeft schattingen en algemene informatie, geen medisch advies. Gebruik het niet als anticonceptie.')}</p>
      <div class="group list"><a class="row" href="https://www.thuisarts.nl" target="_blank" rel="noopener"><span>Thuisarts.nl</span>${ICON.chevron}</a><a class="row" href="https://www.pns.nl" target="_blank" rel="noopener"><span>${T('Onderzoeken bij zwangerschap (RIVM)')}</span>${ICON.chevron}</a></div>
      <p class="section-footer">${T('Lengte, gewicht en ontwikkeling: perinatology.com en MedlinePlus. De tekeningen zijn vereenvoudigd.')}</p>
      <p class="section-footer">rondje ${VERSION}${DEMO ? `. ${T('Dit is een voorbeeld met verzonnen gegevens.')}` : ''}</p>`],
    setup() {
      const d = sheet.draft;
      if (sheet.mode === 'cycle') {
        return [T('Mijn cyclus'), `${dateField('Eerste dag van je laatste menstruatie', 'f-start', d.start, plus(today(), -120), today())}
          <div class="section-title">${T('Als je het weet')}</div><div class="group list">${stepper('Dagen per cyclus', 'len')}${stepper('Dagen ongesteld', 'period')}</div>
          <p class="section-footer">${T('Weet je het niet? Laat dit dan zo. rondje rekent met je eigen gemiddelde zodra je twee menstruaties hebt ingevuld.')}</p>${error()}
          <button class="primary-button wide" data-action="setup-save">${T('Klaar')}</button>`];
      }
      return [T('Mijn zwangerschap'), `${segment('by', [['due', T('Uitgerekende datum')], ['lmp', T('Laatste menstruatie')]], d.by, 'two')}
        ${d.by === 'due' ? dateField('Je uitgerekende datum', 'f-due', d.due, plus(today(), -21), plus(today(), 280)) : dateField('Eerste dag van je laatste menstruatie', 'f-lmp', d.lmp, plus(today(), -301), today())}
        <p class="section-footer">${T(d.by === 'due' ? 'Neem de datum over die je van je verloskundige of gynaecoloog kreeg.' : 'rondje telt hier 40 weken bij op. Heb je na een echo een andere datum gekregen, vul dan die in.')}</p>${error()}
        <button class="primary-button wide" data-action="setup-save">${T('Klaar')}</button>`];
    },
    day() {
      const d = sheet.d, l = state.days[d] || {}, future = d > today(), o = outlook(), k = kindOf(d, o), preg = state.mode === 'pregnancy', appts = state.appts.filter((a) => a.date === d);
      const p = periodOn(d), before = byStart().filter((x) => x.start < d).at(-1), near = !p && before && diff(d, before.start) <= 9;
      const info = preg ? (pregDays(d) >= 0 && pregDays(d) <= 301 ? `${weeksText(pregDays(d))} ${T('zwanger')}` : '')
        : p ? `${T('Dag')} ${diff(d, p.start) + 1} ${T('van je menstruatie')}` : { e: T('Rond deze dag verwacht je je menstruatie. Dit is een schatting.'), f: T('Waarschijnlijk vruchtbaar. Dit is een schatting.'), o: T('Rond deze dag is waarschijnlijk je eisprong. Dit is een schatting.') }[k] || '';
      const rows = preg || future ? '' : p ? `${d !== p.end ? `<button class="row" data-action="period-end">${T('Dit was de laatste dag')}</button>` : `<div class="row"><span>${T('Laatste dag')}</span><span class="row-value">${ICON.check.replace('<svg', '<svg width="20"')}</span></div>`}<button class="row" data-action="period-edit" data-id="${esc(p.id)}"><span>${T('Wijzig deze menstruatie')}</span>${ICON.chevron}</button>`
        : `${near ? `<button class="row" data-action="period-extend" data-id="${esc(before.id)}">${T('Hoort nog bij mijn menstruatie')}</button>` : ''}${near ? '' : `<button class="row" data-action="period-start" data-d="${d}"><span class="row-title accent">${T('Menstruatie begon op deze dag')}</span></button>`}`;
      return [cap(longDate(d)), `${info ? `<p class="lead">${info}</p>` : ''}${rows ? `<div class="group list">${rows}</div>` : ''}
        ${appts.length ? `<div class="group list">${appts.map((a) => `<button class="row" data-action="appt" data-id="${esc(a.id)}"><span>${esc(a.title)}</span><span class="row-value">${esc(a.time)}</span></button>`).join('')}</div>` : ''}
        ${future ? `${preg ? `<button class="primary-button wide" data-action="appt-new" data-d="${d}">${T('Nieuwe afspraak')}</button>` : `${info ? '' : `<p class="lead">${T('Deze dag moet nog komen.')}</p>`}`}`
    : `${p && !preg ? `<div class="section-title">${T('Hoeveel bloedverlies?')}</div>${segment('flow', [['light', T('Weinig')], ['normal', T('Gemiddeld')], ['heavy', T('Veel')]], l.flow)}` : ''}
        <div class="section-title">${T('Klachten')}</div>${chips('symptom', SYMPTOMS[preg ? 'pregnancy' : 'cycle'], (s) => (l.symptoms || []).includes(s))}
        ${alarm(d, l.symptoms) ? `<button class="warning-line" data-action="call"><span>${T('Dit kan een reden zijn om direct je verloskundige te bellen. Bekijk wanneer.')}</span>${ICON.chevron}</button>` : ''}
        <div class="section-title">${T('Stemming')}</div>${chips('mood', MOODS, (s) => l.mood === s)}
        <label class="section-title" for="note">${T('Notitie')}</label><div class="group"><textarea class="field" id="note" style="min-height:84px" maxlength="2000">${esc(l.note || '')}</textarea></div>
        <button class="primary-button wide" data-action="close">${T('Klaar')}</button>`}`];
    },
    period() {
      const d = sheet.draft;
      return [T(sheet.id ? 'Menstruatie wijzigen' : 'Menstruatie toevoegen'), `${dateField('Eerste dag', 'f-start', d.start, '', today())}${dateField('Laatste dag (mag leeg)', 'f-end', d.end, '', today())}${error()}
        <button class="primary-button wide" data-action="period-save">${T('Bewaar')}</button>${sheet.id ? `<button class="primary-button wide quiet danger" data-action="period-delete">${T('Verwijder')}</button>` : ''}`];
    },
    appt() {
      const d = sheet.draft;
      return [T(sheet.id ? 'Afspraak' : 'Nieuwe afspraak'), `<label class="section-title first" for="f-title">${T('Wat')}</label><div class="group"><input class="field" id="f-title" autocomplete="off" maxlength="80" placeholder="${T('Bijvoorbeeld controle')}" value="${esc(d.title)}"></div>
        <div class="two-up"><div>${dateField('Dag', 'f-date', d.date)}</div><div><label class="section-title" for="f-time">${T('Tijd (mag leeg)')}</label><div class="group"><input class="field" type="time" id="f-time" value="${esc(d.time)}"></div></div></div>
        <label class="section-title" for="f-note">${T('Wat wil je vragen?')}</label><div class="group"><textarea class="field" id="f-note" style="min-height:100px" maxlength="2000">${esc(d.note)}</textarea></div>${error()}
        <button class="primary-button wide" data-action="appt-save">${T('Bewaar')}</button>
        ${sheet.id && !DEMO ? `<button class="primary-button wide quiet" data-action="ics">${T('Zet in de agenda van je telefoon')}</button>` : ''}${sheet.id ? `<button class="primary-button wide quiet danger" data-action="appt-delete">${T('Verwijder')}</button>` : ''}`];
    },
    week() {
      const w = sheet.w;
      return [`${T('Week')} ${w}`, `${weekCard(w, 'h3')}<p class="section-footer">${longDate(weekStart(w))} ${T('t/m')} ${longDate(plus(weekStart(w), 6))}</p>
        ${TODO.some((t) => w >= t[1] && w <= t[2]) ? `<div class="section-title">${T('In deze periode')}</div><div class="group list">${TODO.filter((t) => w >= t[1] && w <= t[2]).map((t) => `<div class="row"><span class="row-text"><span>${L(t[3], t[4])}</span><span class="row-sub">${todoWhen(t)}</span></span></div>`).join('')}</div>` : ''}`];
    },
    call: () => [T('Bel direct bij'), `<div class="group"><ul class="call-list">${CALL.map((c) => `<li>${L(c[0], c[1])}</li>`).join('')}</ul></div>
      <p class="section-footer">${T('Bel je verloskundige of gynaecoloog, ook ’s nachts. Is het levensbedreigend of krijg je niemand te pakken, bel dan 112.')}</p><p class="section-footer">${T('Bron: folder Zwanger! van verloskundigen, huisartsen, gynaecologen en kraamzorg, mei 2026.')}</p>`],
    fertile: () => [T('Vruchtbare dagen'), `<section class="week-card flat">${figure('flower', 'good')}<div><p style="margin:0;color:var(--text)">${T('De eisprong is meestal rond 14 dagen voor je volgende menstruatie. rondje telt die dag en de 5 dagen ervoor als vruchtbaar.')}</p></div></section>
      <p class="warning-line"><span>${T('Dit is een schatting. Je eisprong kan eerder of later zijn, dus gebruik dit niet om een zwangerschap te voorkomen.')}</span></p>
      <p class="section-footer">${T('Wil je dit niet zien? Zet het uit bij Instellingen.')}</p>`],
    stop: () => [T('Bijhouden stoppen'), `<p class="lead">${T('Wat je hebt ingevuld blijft bewaard op dit toestel. Je hoeft hier niets uit te leggen.')}</p>
      <button class="primary-button wide" data-action="stop-do" data-v="born">${T('Mijn baby is geboren')}</button><button class="primary-button wide quiet" data-action="stop-do" data-v="stopped">${T('Stop met bijhouden')}</button>
      <p class="section-footer">${T('Gaat het niet goed met je zwangerschap of met jou? Je verloskundige of huisarts is er ook om erover te praten.')}</p>`],
    wipe: () => [T('Wis alles'), `<p class="lead">${T('Alles wat je hebt ingevuld wordt van dit toestel gewist. Dit kun je niet terugdraaien.')}</p><button class="primary-button wide" data-action="wipe-do">${T('Ja, wis alles')}</button><button class="primary-button wide quiet" data-action="close">${T('Annuleer')}</button>`],
  };

  // ---------------------------------------------------------------- the page
  let tab = 'home', sheet = null, sheetFrom = null, scroller = null, toastTimer = 0, undo = null;
  const tabScroll = {}, drawn = {};
  const $ = (id) => document.getElementById(id);
  /** Only touches the page where something changed, so the character keeps moving smoothly. */
  function setHTML(id, html) { if (drawn[id] !== html) { drawn[id] = html; $(id).innerHTML = html; } }

  function build() {
    for (const k of Object.keys(drawn)) delete drawn[k];
    document.documentElement.lang = state.lang;
    if (!tabs().includes(tab)) tab = 'home';
    $('app').innerHTML = `${FIGURE_DEFS}<div class="backdrop" aria-hidden="true"><i></i><i></i><i></i></div>
      <main id="scroller" class="scroller"><div class="page"><header class="top with-home">${homeButton(state.lang)}${WORDMARK}<span id="date"></span><button class="round-button" id="add" data-action="add">${ICON.plus}</button></header>
        ${tabs().map((id) => `<div data-tab="${id}" id="tab-${id}" hidden></div>`).join('')}</div></main>
      <nav class="nav" style="--tabs:${tabs().length}" aria-label="${T('Navigatie')}">${tabs().map((id) => `<button data-action="tab" data-nav="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${NAVS[id][1]}"/></svg><span>${T(NAVS[id][0])}</span></button>`).join('')}</nav>
      <div class="dim" id="dim" data-action="close" hidden></div>
      <section class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1" hidden><div class="sheet-grab" aria-hidden="true"></div>
        <header class="sheet-head"><h2 id="sheet-title"></h2><button class="round-button" data-action="close" aria-label="${T('Sluit')}">${ICON.close}</button></header><div class="sheet-body" id="sheet-body"></div></section>
      <div class="toast" id="toast" role="status"></div>`;
    scroller = $('scroller');
    addSheetSwipe($('sheet'));
    fitScreen();
  }
  const TAB = { home: homeHTML, calendar: calendarHTML, cycle: cycleHTML, weeks: weeksHTML, plan: planHTML, settings: settingsHTML };
  function render() {
    document.querySelector('.page').classList.toggle('fit', tab === 'home');
    for (const s of document.querySelectorAll('[data-tab]')) s.hidden = s.dataset.tab !== tab;
    setHTML('date', format(new Date(), { weekday: 'short', day: 'numeric', month: 'long' }));
    setHTML('tab-' + tab, TAB[tab]());
    $('add').hidden = !state.mode || tab === 'settings';
    $('add').setAttribute('aria-label', T(tab === 'cycle' ? 'Menstruatie toevoegen' : tab === 'plan' ? 'Nieuwe afspraak' : 'Vandaag invullen'));
    for (const b of document.querySelectorAll('.nav button')) {
      b.classList.toggle('on', b.dataset.nav === tab);
      if (b.dataset.nav === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    fitRing();
    if (sheet && !sheet.draft) drawSheet();
  }
  /** Vandaag fits on one screen: the ring takes the height that is left. */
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
    if (meta) meta.content = sheet ? (dark ? '#16060C' : '#A98089') : dark ? '#35111F' : '#FCE1E8';
  }


  // ---------------------------------------------------------------- saving, backup and the phone's own calendar
  function setDay(d, change) {
    const l = { ...state.days[d], ...change };
    for (const k of Object.keys(l)) if (!l[k] || (Array.isArray(l[k]) && !l[k].length)) delete l[k];
    if (Object.keys(l).length) state.days[d] = l; else delete state.days[d];
    save('days');
  }
  const done = (text, back) => { closeSheet(); render(); toast(T(text), back); };
  /** Change the periods, with a way back. */
  function changePeriods(change, text) {
    const old = JSON.stringify(state.periods);
    change(); save('periods');
    done(text, () => { state.periods = JSON.parse(old); save('periods'); });
  }
  function fail(text) { sheet.error = text; drawSheet(); $('sheet-body').querySelector('[role="alert"]').scrollIntoView({ block: 'nearest' }); }
  async function shareFile(text, name, type) {
    const file = new File([text], name, { type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { /* closed */ } return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const exportData = () => shareFile(JSON.stringify({ app: 'rondje', version: 1, made: new Date().toISOString(), ...Object.fromEntries(DATA.map((k) => [k, state[k]])) }, null, 1), `rondje-${today()}.json`, 'application/json');
  function checkBackup(d) {
    const obj = (x) => x && typeof x === 'object' && !Array.isArray(x), str = (x) => typeof x === 'string', num = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
    return d.app === 'rondje' && [null, 'cycle', 'pregnancy'].includes(d.mode) && [d.periods, d.appts, d.past].every(Array.isArray) && obj(d.days) && obj(d.cycle)
      && num(d.cycle.len, 15, 60) && num(d.cycle.period, 1, 14)
      && d.periods.every((p) => obj(p) && str(p.id) && isDate(p.start) && (p.end === null || (isDate(p.end) && p.end >= p.start)))
      && Object.entries(d.days).every(([k, l]) => isDate(k) && obj(l) && (!l.symptoms || (Array.isArray(l.symptoms) && l.symptoms.every(str))) && (!l.note || str(l.note)) && (!l.mood || str(l.mood)) && (!l.flow || str(l.flow)))
      && d.appts.every((a) => obj(a) && str(a.id) && str(a.title) && isDate(a.date) && str(a.time) && str(a.note))
      && (d.preg === null || (obj(d.preg) && isDate(d.preg.due) && (!d.preg.done || Array.isArray(d.preg.done)))) && (d.mode !== 'pregnancy' || d.preg);
  }
  async function importData(file) {
    try {
      const d = JSON.parse(await file.text());
      if (!checkBackup(d)) throw new Error('format');
      for (const k of DATA) state[k] = d[k];
      save(...DATA); closeSheet(); build(); render(); toast(T('Alles is teruggezet.'));
    } catch (e) { toast(T('Dit is geen reservekopie van rondje.')); }
  }
  function shareAppt(a) {
    const text = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'), date = (s) => s.replace(/-/g, '');
    const when = a.time ? `DTSTART:${date(a.date)}T${a.time.replace(':', '')}00\r\nDURATION:PT30M` : `DTSTART;VALUE=DATE:${date(a.date)}`;
    const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    return shareFile(`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//rondje//NL\r\nBEGIN:VEVENT\r\nUID:${a.id}@rondje\r\nDTSTAMP:${stamp}\r\n${when}\r\nSUMMARY:${text(a.title)}\r\nBEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:${text(a.title)}\r\nTRIGGER:-P1D\r\nEND:VALARM\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`, 'afspraak.ics', 'text/calendar');
  }

  function openSetup(mode) {
    const last = byStart().at(-1), due = state.preg && state.preg.due;
    openSheet({ name: 'setup', mode, draft: mode === 'cycle' ? { start: '' } : { by: due || !last ? 'due' : 'lmp', due: due || '', lmp: last && diff(today(), last.start) <= 301 ? last.start : '' } });
  }
  function setMode(mode) { state.mode = mode; state.month = 0; save('mode'); closeSheet(); build(); render(); }

  const ACTIONS = {
    tab: (el) => showTab(el.dataset.nav), close: () => { closeSheet(); render(); },
    undo() { if (undo) undo(); undo = null; $('toast').classList.remove('open'); render(); },
    add() { if (tab === 'cycle') ACTIONS['period-new'](); else if (tab === 'plan') ACTIONS['appt-new']({ dataset: {} }); else openSheet({ name: 'day', d: today() }); },
    day: (el) => openSheet({ name: 'day', d: el.dataset.d }), week: (el) => openSheet({ name: 'week', w: +el.dataset.w }),
    call: () => openSheet({ name: 'call' }), fertile: () => openSheet({ name: 'fertile' }), 'about-cycle': () => {},
    month(el) { const v = +el.dataset.v; state.month = v ? state.month + v : 0; render(); document.querySelector(`#tab-calendar [data-action="month"][data-v="${v || 1}"]`).focus({ preventScroll: true }); },
    // set up and switch
    setup: (el) => openSetup(el.dataset.v),
    by(el) { sheet.draft.by = el.dataset.v; sheet.error = ''; drawSheet(); },
    'setup-save'() {
      const d = sheet.draft, t = today();
      if (sheet.mode === 'cycle') {
        if (d.start) {
          if (!isDate(d.start) || d.start > t || diff(t, d.start) > 120) { fail('Kies een datum in de afgelopen 4 maanden.'); return; }
          if (!periodOn(d.start)) startPeriod(d.start);
        }
        setMode('cycle'); return;
      }
      const due = d.by === 'due' ? d.due : isDate(d.lmp) ? plus(d.lmp, 280) : '';
      if (!isDate(due) || diff(due, t) < -21 || diff(due, t) > 280) { fail('Deze datum kan niet kloppen. Kijk hem nog eens na.'); return; }
      state.preg = { done: [], ...state.preg, due }; save('preg'); setMode('pregnancy');
    },
    mode(el) {
      const v = el.dataset.v;
      if (v === state.mode) return;
      if (DEMO && state.preg) { setMode(v); return; }
      if (v === 'pregnancy') openSetup(v); else openSheet({ name: 'stop' });
    },
    stop: () => openSheet({ name: 'stop' }),
    'stop-do'(el) { state.past = [...state.past, { ...state.preg, how: el.dataset.v, on: today() }]; state.preg = null; save('past', 'preg'); setMode('cycle'); },
    step(el) {
      const k = el.dataset.k, [min, max] = k === 'len' ? [20, 45] : [2, 10];
      state.cycle = { ...state.cycle, [k]: Math.min(max, Math.max(min, state.cycle[k] + +el.dataset.v)) }; save('cycle');
      if (sheet) { drawSheet(); return; }
      render(); document.querySelector(`#tab-settings [data-k="${k}"][data-v="${el.dataset.v}"]`).focus({ preventScroll: true });
    },
    'fertile-toggle'() { state.cycle = { ...state.cycle, fertile: !state.cycle.fertile }; save('cycle'); render(); document.querySelector('#tab-settings [role="switch"]').focus({ preventScroll: true }); },
    // periods
    'period-start'(el) { changePeriods(() => startPeriod(el.dataset.d || today()), 'Menstruatie ingevuld'); },
    'period-stop'() { const p = byStart().at(-1); openSheet({ name: 'period', id: p.id, draft: { start: p.start, end: today() } }); },
    'period-end'() { const d = sheet.d; changePeriods(() => { periodOn(d).end = d; }, 'Laatste dag ingevuld'); },
    'period-extend'(el) { const d = sheet.d; changePeriods(() => { state.periods.find((p) => p.id === el.dataset.id).end = d; }, 'Menstruatie aangepast'); },
    'period-new': () => openSheet({ name: 'period', draft: { start: '', end: '' } }),
    'period-edit'(el) { const p = state.periods.find((x) => x.id === el.dataset.id); openSheet({ name: 'period', id: p.id, draft: { start: p.start, end: p.end || '' } }); },
    'period-save'() {
      const { start, end } = sheet.draft, id = sheet.id, t = today();
      if (!isDate(start) || start > t) { fail('Kies een eerste dag die al geweest is.'); return; }
      if (end && (!isDate(end) || end > t || end < start || diff(end, start) > 20)) { fail('De laatste dag klopt niet. Kijk hem nog eens na.'); return; }
      const others = state.periods.filter((p) => p.id !== id), to = end || start;
      if (others.some((p) => p.start <= to && start <= (p.end || p.start))) { fail('Er staat al een menstruatie op deze dagen.'); return; }
      changePeriods(() => { state.periods = [...others, { id: id || newId(), start, end: end || null }]; }, 'Menstruatie bewaard');
    },
    'period-delete'() { const id = sheet.id; changePeriods(() => { state.periods = state.periods.filter((p) => p.id !== id); }, 'Menstruatie verwijderd'); },
    // a day
    flow(el) { setDay(sheet.d, { flow: (state.days[sheet.d] || {}).flow === el.dataset.v ? '' : el.dataset.v }); render(); },
    symptom(el) { const s = (state.days[sheet.d] || {}).symptoms || [], v = el.dataset.v; setDay(sheet.d, { symptoms: s.includes(v) ? s.filter((x) => x !== v) : [...s, v] }); render(); },
    mood(el) { setDay(sheet.d, { mood: (state.days[sheet.d] || {}).mood === el.dataset.v ? '' : el.dataset.v }); render(); },
    // appointments and things to arrange
    'appt-new': (el) => openSheet({ name: 'appt', draft: { title: '', date: el.dataset.d || '', time: '', note: '' } }),
    appt(el) { const a = state.appts.find((x) => x.id === el.dataset.id); openSheet({ name: 'appt', id: a.id, draft: { ...a } }); },
    'appt-save'() {
      const d = sheet.draft, title = d.title.trim();
      if (!title || !isDate(d.date)) { fail('Vul in wat het is en kies een dag.'); return; }
      const a = { id: sheet.id || newId(), title, date: d.date, time: d.time, note: d.note };
      state.appts = [...state.appts.filter((x) => x.id !== a.id), a]; save('appts'); done('Afspraak bewaard');
    },
    'appt-delete'() { const old = state.appts; state.appts = old.filter((a) => a.id !== sheet.id); save('appts'); done('Afspraak verwijderd', () => { state.appts = old; save('appts'); }); },
    ics: () => shareAppt(state.appts.find((a) => a.id === sheet.id)),
    todo(el) { const id = el.dataset.id, l = state.preg.done || []; state.preg = { ...state.preg, done: l.includes(id) ? l.filter((x) => x !== id) : [...l, id] }; save('preg'); render(); if (!sheet && !l.includes(id)) toast(T('Afgevinkt'), () => { state.preg = { ...state.preg, done: l }; save('preg'); }); },
    'all-todo': () => openSheet({ name: 'all-todo' }), 'all-appts': () => openSheet({ name: 'all-appts' }), data: () => openSheet({ name: 'data' }), about: () => openSheet({ name: 'about' }),
    // settings
    theme(el) { state.theme = el.dataset.v; save('theme'); applyTheme(); render(); },
    lang(el) { state.lang = el.dataset.v; save('lang'); build(); render(); },
    export: exportData, import: () => $('file').click(),
    wipe: () => openSheet({ name: 'wipe' }),
    'wipe-do'() { try { for (const k of DATA) localStorage.removeItem('rondje.' + k); } catch (e) { /* nothing was saved */ } Object.assign(state, EMPTY()); undo = null; closeSheet(); tab = 'home'; build(); render(); toast(T('Alles is gewist.')); },
  };
  document.addEventListener('click', (e) => { const el = e.target.closest('[data-action]'); if (el && ACTIONS[el.dataset.action]) ACTIONS[el.dataset.action](el); });
  document.addEventListener('input', (e) => {
    const { id, value } = e.target;
    if (sheet && id === 'note') setDay(sheet.d, { note: value });
    else if (sheet && sheet.draft && id.startsWith('f-')) sheet.draft[id.slice(2)] = value;
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'file' && e.target.files[0]) { importData(e.target.files[0]); e.target.value = ''; } });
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
  function start(hot) {
    if (DEMO && !state.mode && !LS.get('seen', false)) {
      const t = today(); let s = plus(t, -10);
      state.periods = [28, 29, 27, 28, 30].map((len, i) => { const p = { id: newId(), start: s, end: plus(s, i % 2 ? 5 : 4) }; s = plus(s, -len); return p; });
      state.days = { [plus(t, -10)]: { symptoms: ['Buikkrampen', 'Moe'], flow: 'normal' }, [plus(t, -9)]: { symptoms: ['Buikkrampen'], flow: 'heavy' }, [plus(t, -2)]: { mood: 'Blij' }, [plus(t, -13)]: { symptoms: ['Hoofdpijn', 'Moe'] } };
      state.preg = { due: plus(t, 280 - 171), done: ['midwife', 'nipt', 'scan13', 'kraamzorg', 'scan20'] };
      state.appts = [{ id: newId(), title: L('Controle verloskundige', 'Midwife check-up'), date: plus(t, 6), time: '10:20', note: '' }];
      state.mode = 'cycle'; save(...DATA); LS.set('seen', true);
    }
    if (state.mode === 'pregnancy' && !(state.preg && isDate(state.preg.due))) state.mode = 'cycle';
    if (hot && hot.tab) { tab = hot.tab; }
    applyTheme(); build(); render();
    if (hot && hot.sheet && SHEETS[hot.sheet.name]) openSheet(hot.sheet);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ tab, sheet }));
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);

  if (!DEMO) {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
})();
