/* plekje: the start screen. Every app keeps its own data under its own name (localStorage: 'restje.items' and so on).
   This page only reads a few things for the tiles, and sets the language and appearance of all apps at once. */
(() => {
  const VERSION = '2.5';
  const DEMO = !!window.PLEKJE_DEMO; // set only in the preview build
  const APPS = ['kentekentje', 'rondje', 'kiesje', 'restje', 'buitje', 'tripje'];
  const $ = (id) => document.getElementById(id);
  const read = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* full or private mode */ } };

  let lang = read('plekje.lang', /^en/i.test(navigator.language || '') ? 'en' : 'nl') === 'en' ? 'en' : 'nl';
  let theme = read('plekje.theme', 'auto');
  // The order of the tiles, from left to right and from top to bottom. A new app comes at the end.
  const tidy = (list) => { const l = Array.isArray(list) ? list.filter((a, i) => APPS.includes(a) && list.indexOf(a) === i) : []; return [...l, ...APPS.filter((a) => !l.includes(a))]; };
  let order = tidy(read('plekje.order', ['buitje', 'rondje', 'kiesje', 'restje', 'kentekentje', 'tripje']));
  let moving = false, first = null; // swapping tiles: the tile you tapped first
  const t = (nl, en) => (lang === 'en' ? en : nl);
  // An app that was never opened starts in the language of this screen.
  for (const app of APPS) if (read(`${app}.lang`, null) === null) write(`${app}.lang`, lang);

  // ---------------------------------------------------------------- what is on the tiles
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);

  // Rain within the hour, for the place that buitje shows. Your location comes from buitje; this screen never asks for it.
  const MIN = 60000;
  function rainSpot() {
    const view = read('buitje.view', {}), chosen = view && view.type === 'place' && view.place, here = read('buitje.location', null);
    const p = chosen || (here && Date.now() - here.at < 12 * 60 * MIN ? here : null);
    if (!p || !(p.lat > 50.6 && p.lat < 53.7 && p.lon > 3.1 && p.lon < 7.4)) return null; // the radar is for the Netherlands
    const name = chosen ? chosen.name : Date.now() - here.at > 2 * 60 * MIN ? (read('buitje.here', null) || {}).name : ''; // the name when you may be somewhere else by now
    return { key: `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`, lat: +p.lat.toFixed(2), lon: +p.lon.toFixed(2), name: typeof name === 'string' ? name : '' };
  }
  let rainBusy = false;
  async function checkRain() {
    const spot = rainSpot(), last = read('buitje.rain', null);
    if (DEMO || rainBusy || !spot || document.hidden || (last && last.key === spot.key && Date.now() - last.at < 10 * MIN)) return;
    rainBusy = true;
    try { write('buitje.rain', { key: spot.key, at: Date.now(), ...await plekjeRain.ahead(spot.lat, spot.lon) }); render(); } catch (e) { if (navigator.onLine !== false) write('buitje.rain', { key: spot.key, at: Date.now(), failed: true }); } // the tile shows the forecast; tries again in 10 minutes
    rainBusy = false;
  }
  function rainText(hour) {
    const spot = DEMO ? { key: 'demo', name: '' } : rainSpot(), r = DEMO ? { key: 'demo', at: Date.now(), wet: false, change: Date.now() + 20 * MIN } : read('buitje.rain', null);
    if (!spot || !r || r.failed || r.key !== spot.key || Date.now() - r.at > 20 * MIN) return '';
    const snow = hour && [71, 73, 75, 77, 85, 86].includes(hour.code), what = snow ? t('sneeuw', 'snow') : t('regen', 'rain'), where = spot.name ? ` (${spot.name})` : '';
    if (r.change === null) return `${r.wet ? t(`nog een uur ${what}`, `${what} for an hour`) : t('komend uur droog', 'dry for an hour')}${where}`;
    const n = Math.round((r.change - Date.now()) / (5 * MIN)) * 5;
    if (n <= 0) return `${r.wet ? t('nu weer droog', 'dry again now') : t(`nu ${what}`, `${what} now`)}${where}`;
    return `${r.wet ? t(`droog over ${n} min`, `dry in ${n} min`) : t(`${what} over ${n} min`, `${what} in ${n} min`)}${where}`;
  }
  const rainSoon = () => { const r = read('buitje.rain', null), spot = rainSpot(); return !DEMO && !!spot && !!r && !r.failed && r.key === spot.key && !r.wet && r.change !== null && Date.now() - r.at < 20 * MIN; };
  const ABOUT = {
    kentekentje: () => t('Kenteken en APK', 'Plate and APK'),
    // Never anything personal here: this screen is easy to read along with.
    rondje: () => t('Week voor week', 'Week by week'),
    kiesje() {
      const list = read('kiesje.list', {}), n = list && typeof list === 'object' ? Object.keys(list).length : 0;
      return n ? t(`${n} op je kijklijst`, `${n} on your watchlist`) : t('Wat gaan we kijken?', 'What shall we watch?');
    },
    restje() {
      const items = read('restje.items', []), now = new Date();
      const tomorrow = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
      const n = Array.isArray(items) ? items.filter((i) => i && i.place !== 'freezer' && typeof i.date === 'string' && i.date && i.date <= tomorrow).length : 0;
      return n ? t(`${n} ${n === 1 ? 'ding moet' : 'dingen moeten'} snel op`, `${n} ${n === 1 ? 'thing' : 'things'} to eat soon`) : t('Wat eet je eerst op?', 'What to eat first?');
    },
    /** From the forecast that buitje fetched last, as long as that is from today. */
    buitje() {
      const all = read('buitje.forecasts', {}), view = read('buitje.view', {}), p = view && view.type === 'place' && view.place;
      const f = all && all[p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? `${p.lat.toFixed(3)},${p.lon.toFixed(3)}` : 'here'], now = Date.now();
      const hours = f && now - f.fetchedAt < 12 * 3600000 && Array.isArray(f.hours) ? f.hours : [];
      const at = hours.find((h) => h && h.time <= now && now - h.time < 3600000);
      if (!at || !Number.isFinite(at.temp)) return cap(rainText(null)) || t('Wat voor weer wordt het?', 'What’s the weather like?');
      const deg = `${Math.round(at.temp) || 0}°`.replace('-', '−'), wet = (h) => h.code >= 51 && h.prob !== 0;
      const alert = rainText(at);
      if (alert) return `${deg}, ${alert}`;
      if (wet(at)) return `${deg}, ${t('nu nat', 'wet now')}`;
      const next = hours.find((h) => h && h.time > now && h.time < now + 8 * 3600000 && wet(h) && (h.prob == null || h.prob >= 40));
      return next ? `${deg}, ${t('nat rond', 'wet around')} ${new Date(next.time).getHours()}:00` : `${deg}, ${t('voorlopig droog', 'dry for now')}`;
    },
    tripje() {
      const trips = read('tripje.trips', []), today = iso(new Date());
      const next = (Array.isArray(trips) ? trips : []).filter((x) => x && typeof x.start === 'string' && typeof x.end === 'string' && x.end >= today).sort((a, b) => (a.start < b.start ? -1 : 1))[0];
      if (!next) return t('Waar ga je heen?', 'Where to next?');
      if (next.start <= today) return `${t('Nu', 'Now')}: ${next.name}`;
      const n = Math.round((Date.parse(next.start) - Date.parse(today)) / 86400000);
      return `${next.name}, ${n === 1 ? t('morgen', 'tomorrow') : t(`nog ${n} dagen`, `${n} days to go`)}`;
    },
  };
  const TEXT = {
    tiles: ['Beginscherm', 'Start screen'], swap: ['Verplaats de tegels', 'Move the tiles'],
    language: ['Taal', 'Language'], appearance: ['Weergave', 'Appearance'],
    forAll: ['Dit geldt meteen voor alle apps.', 'This applies to all apps at once.'],
    backup: ['Reservekopie van alle apps', 'Backup of all apps'],
    make: ['Maak een reservekopie', 'Make a backup'], pick: ['Zet een reservekopie terug', 'Restore a backup'],
    ask: ['Deze reservekopie terugzetten?', 'Restore this backup?'], no: ['Annuleer', 'Cancel'], yes: ['Zet terug', 'Restore'],
    backupText: ['Het bestand is niet versleuteld. Alles uit de apps staat erin, ook rondje en je TMDB-sleutel. Bewaar het waar alleen jij erbij kunt.',
      'The file is not encrypted. It holds everything from the apps, including rondje and your TMDB key. Keep it where only you can open it.'],
    move: ['Gegevens uit je losse apps', 'Data from your separate apps'],
    moveText: ['Maak in de losse rondje en restje een reservekopie via Instellingen (bij rondje onder Je gegevens). Zet die hierboven terug. De losse kentekentje en kiesje hebben geen reservekopie en beginnen leeg.',
      'In the separate rondje and restje, make a backup in Settings (in rondje under Your data). Then restore it above. The separate kentekentje and kiesje have no backup and start empty.'],
  };

  function render() {
    document.documentElement.lang = lang;
    $('date').textContent = moving ? (first ? t('Tik op de andere tegel', 'Tap the other tile') : t('Tik op twee tegels', 'Tap two tiles')) : new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'nl-NL', { weekday: 'short', day: 'numeric', month: 'long' }).format(new Date());
    document.querySelectorAll('.place').forEach((a) => { a.querySelector('.about').textContent = ABOUT[a.dataset.app](); });
    document.querySelector('.place.buitje').classList.toggle('soon', DEMO || rainSoon());
    document.querySelectorAll('[data-text]').forEach((el) => { el.textContent = t(...TEXT[el.dataset.text]); });
    $('settings-title').textContent = t('Instellingen', 'Settings');
    $('open-settings').setAttribute('aria-label', moving ? t('Klaar', 'Done') : t('Instellingen', 'Settings'));
    $('places').classList.toggle('moving', moving);
    document.querySelector('.top').classList.toggle('moving', moving);
    document.querySelectorAll('.place').forEach((a) => a.classList.toggle('picked', a.dataset.app === first));
    $('close-settings').setAttribute('aria-label', t('Sluit', 'Close'));
    $('places').setAttribute('aria-label', t('Apps', 'Apps'));
    $('lang').setAttribute('aria-label', t('Taal', 'Language'));
    $('theme').setAttribute('aria-label', t('Weergave', 'Appearance'));
    const names = { auto: t('Automatisch', 'Automatic'), light: t('Licht', 'Light'), dark: t('Donker', 'Dark') };
    $('theme').querySelectorAll('button').forEach((b) => { b.textContent = names[b.dataset.v]; b.setAttribute('aria-pressed', b.dataset.v === theme); });
    $('lang').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === lang));
    $('version').textContent = `plekje ${VERSION}. ${DEMO ? t('Dit is een voorbeeld met verzonnen gegevens.', 'This is a preview with made-up data.') : t('Wat je invult blijft op dit toestel.', 'What you fill in stays on this device.')}`;
  }

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const viewer = DEMO && document.documentElement.dataset.theme; // the preview's own light/dark button
    const dark = theme === 'dark' || (theme !== 'light' && (viewer ? viewer === 'dark' : systemDark.matches));
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]').content = dark ? '#1C1430' : '#E9E2FA';
  }

  /** Same as in the apps: iOS can make the page taller than the visible screen in a Home Screen app. */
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
  }

  // ---------------------------------------------------------------- what the buttons do
  const dialog = $('settings');
  $('open-settings').addEventListener('click', () => { if (moving) stopMoving(); else dialog.showModal(); });
  // Swapping tiles: tap one and then the other. The apps don't open until you're done.
  function place() { const now = [...$('places').children].map((a) => a.dataset.app); if (order.some((a, i) => a !== now[i])) $('places').append(...order.map((a) => $('places').querySelector(`[data-app="${a}"]`))); }
  function stopMoving() { moving = false; first = null; render(); }
  $('swap').addEventListener('click', () => { dialog.close(); moving = true; first = null; render(); });
  $('places').addEventListener('click', (e) => {
    if (!moving) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const a = e.target.closest('.place');
    if (!a) return;
    const app = a.dataset.app;
    if (!first) first = app;
    else {
      if (first !== app) { const other = first; order = order.map((x) => (x === app ? other : x === other ? app : x)); write('plekje.order', order); place(); a.focus({ preventScroll: true }); }
      first = null;
    }
    render();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && moving) stopMoving(); });
  $('close-settings').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog && e.clientY < dialog.getBoundingClientRect().top) dialog.close(); });
  const setAll = (key, value) => ['plekje', ...APPS].forEach((app) => write(`${app}.${key}`, value));
  $('lang').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { lang = b.dataset.v; setAll('lang', lang); render(); } });
  $('theme').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { theme = b.dataset.v; setAll('theme', theme); applyTheme(); render(); } });

  // ---------------------------------------------------------------- one backup for all apps
  let picked = null; // a checked backup, waiting for your yes
  const say = (text) => { $('backup-said').textContent = text; };
  const drop = () => { picked = null; $('backup-ask').hidden = true; };
  $('backup').hidden = DEMO; // claude.ai does not let a page save files
  dialog.addEventListener('close', () => { drop(); say(''); });
  $('backup-make').addEventListener('click', async () => {
    drop(); say('');
    let file;
    try { file = new File([JSON.stringify(plekjeBackup.collect(), null, 1)], `plekje-${iso(new Date())}.json`, { type: 'application/json' }); }
    catch (e) { say(t('Het lukt niet om je gegevens te lezen.', 'Your data can’t be read.')); return; }
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); say(t('Kijk of het bestand echt is bewaard.', 'Check that the file really was saved.')); return; }
      catch (e) { if (e.name === 'AbortError') { say(t('Er is niets bewaard.', 'Nothing was saved.')); return; } } // otherwise: download it
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    say(t('De reservekopie staat bij je downloads.', 'The backup is in your downloads.'));
  });
  $('backup-pick').addEventListener('click', () => $('backup-file').click());
  $('backup-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    drop(); say('');
    if (!file) return;
    try { picked = plekjeBackup.parse(await file.text()); }
    catch (err) { say(t('Dit is geen goede reservekopie van plekje, rondje of restje.', 'This is not a valid backup of plekje, rondje or restje.')); return; }
    finally { e.target.value = ''; }
    const n = plekjeBackup.count(picked), made = new Date(picked.made), lines = [];
    if (!Number.isNaN(made.getTime())) lines.push(`${t('Gemaakt op', 'Made on')} ${new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'nl-NL', { dateStyle: 'long', timeStyle: 'short' }).format(made)}`);
    if (n.kentekentje !== undefined) lines.push(`kentekentje: ${n.kentekentje} ${n.kentekentje === 1 ? t('kenteken', 'plate') : t('kentekens', 'plates')}`);
    if (n.rondje !== undefined) lines.push(`rondje: ${n.rondje ? t('gegevens aanwezig', 'has data') : t('leeg', 'empty')}`);
    if (n.kiesje !== undefined) lines.push(`kiesje: ${n.kiesje} ${t('op je kijklijst', 'on your watchlist')}${n.key ? t(', met TMDB-sleutel', ', with TMDB key') : ''}`);
    if (n.restje !== undefined) lines.push(`restje: ${n.restje} ${n.restje === 1 ? t('ding', 'item') : t('dingen', 'items')} ${t('in huis', 'at home')}`);
    if (n.buitje !== undefined) lines.push(`buitje: ${n.buitje} ${n.buitje === 1 ? t('plaats', 'place') : t('plaatsen', 'places')}`);
    if (n.tripje !== undefined) lines.push(`tripje: ${n.tripje} ${n.tripje === 1 ? t('reis', 'trip') : t('reizen', 'trips')}`);
    lines.push(t('Dit vervangt wat er nu in deze apps staat.', 'This replaces what is in these apps now.'));
    $('backup-what').textContent = lines.join('\n');
    $('backup-ask').hidden = false;
    $('backup-ask').scrollIntoView({ block: 'nearest' }); $('backup-ask').focus({ preventScroll: true });
  });
  $('backup-no').addEventListener('click', () => { drop(); $('backup-pick').focus(); });
  $('backup-yes').addEventListener('click', () => {
    try { plekjeBackup.restore(picked); } catch (e) { drop(); say(t('Terugzetten lukt niet. Er is niets veranderd.', 'Restoring didn’t work. Nothing was changed.')); return; }
    drop();
    lang = read('plekje.lang', lang) === 'en' ? 'en' : 'nl'; theme = read('plekje.theme', 'auto'); order = tidy(read('plekje.order', order)); place();
    applyTheme(); render();
    say(t('Alles is teruggezet.', 'Everything is restored.')); $('backup-pick').focus();
  });

  if (DEMO) { // claude.ai shows one page at a time, so there an app opens inside this one
    const BG = { kentekentje: ['#FFB800', '#0E0D0A'], rondje: ['#FCE1E8', '#35111F'], kiesje: ['#DCE7F7', '#0D1526'], restje: ['#E0F4E5', '#0D2B1B'], buitje: ['#E3ECFD', '#111D47'], tripje: ['#FFE6D2', '#35190A'] };
    let open = null, from = null;
    $('places').addEventListener('click', (e) => {
      const a = e.target.closest('.place');
      if (!a) return;
      e.preventDefault();
      const app = a.dataset.app, dark = document.documentElement.classList.contains('dark');
      open = document.createElement('div'); from = a;
      open.className = 'open-app';
      open.style.background = BG[app][dark ? 1 : 0];
      const frame = document.createElement('iframe');
      frame.title = app; frame.src = `${app}/index.html`;
      const viewer = document.documentElement.dataset.theme;
      frame.addEventListener('load', () => { try { if (viewer) frame.contentDocument.documentElement.dataset.theme = viewer; } catch (err) { /* follows the phone */ } frame.focus(); });
      open.append(frame);
      document.body.append(open);
      document.querySelector('.page').inert = true;
    });
    window.addEventListener('message', (e) => {
      if (e.data !== 'plekje:home' || !open) return;
      open.remove(); open = null;
      document.querySelector('.page').inert = false;
      from.focus({ preventScroll: true }); render();
    });
    new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  // ---------------------------------------------------------------- start
  window.addEventListener('resize', fitScreen);
  window.addEventListener('pageshow', () => { theme = read('plekje.theme', 'auto'); applyTheme(); fitScreen(); render(); checkRain(); }); // also when you come back from an app
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); checkRain(); } }); // a new day
  setInterval(() => { if (!document.hidden) { render(); checkRain(); } }, MIN);
  for (const ms of [300, 1200]) setTimeout(fitScreen, ms); // iOS settles the size shortly after launch
  systemDark.addEventListener('change', applyTheme);
  place(); applyTheme(); render(); fitScreen();

  if (!DEMO) {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* not allowed */ }
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { /* offline support unavailable */ });
  }
})();
