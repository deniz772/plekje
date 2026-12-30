/* plekje: the start screen. Every app keeps its own data under its own name (localStorage: 'restje.items' and so on).
   This page only reads two counts, and sets the language and appearance of all four apps at once. */
(() => {
  const VERSION = '1.3';
  const DEMO = !!window.PLEKJE_DEMO; // set only in the preview build
  const APPS = ['kentekentje', 'rondje', 'kiesje', 'restje'];
  const $ = (id) => document.getElementById(id);
  const read = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* full or private mode */ } };

  let lang = read('plekje.lang', /^en/i.test(navigator.language || '') ? 'en' : 'nl') === 'en' ? 'en' : 'nl';
  let theme = read('plekje.theme', 'auto');
  const t = (nl, en) => (lang === 'en' ? en : nl);
  // An app that was never opened starts in the language of this screen.
  for (const app of APPS) if (read(`${app}.lang`, null) === null) write(`${app}.lang`, lang);

  // ---------------------------------------------------------------- what is on the tiles
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ABOUT = {
    kentekentje: () => t('Kenteken en APK', 'Plate and APK'),
    // Never anything personal here: this screen is easy to read along with.
    rondje: () => t('Cyclus en zwangerschap', 'Cycle and pregnancy'),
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
  };
  const TEXT = {
    free: ['Nog een plekje vrij', 'Room for one more'],
    language: ['Taal', 'Language'], appearance: ['Weergave', 'Appearance'],
    forAll: ['Dit geldt meteen voor alle vier de apps.', 'This applies to all four apps at once.'],
    backup: ['Reservekopie van alle apps', 'Backup of all apps'],
    make: ['Maak een reservekopie', 'Make a backup'], pick: ['Zet een reservekopie terug', 'Restore a backup'],
    ask: ['Deze reservekopie terugzetten?', 'Restore this backup?'], no: ['Annuleer', 'Cancel'], yes: ['Zet terug', 'Restore'],
    backupText: ['Het bestand is niet versleuteld. Alles uit de vier apps staat erin, ook rondje en je TMDB-sleutel. Bewaar het waar alleen jij erbij kunt.',
      'The file is not encrypted. It holds everything from the four apps, including rondje and your TMDB key. Keep it where only you can open it.'],
    move: ['Gegevens uit je losse apps', 'Data from your separate apps'],
    moveText: ['Maak in de losse rondje en restje een reservekopie via Instellingen (bij rondje onder Je gegevens). Zet die hierboven terug. De losse kentekentje en kiesje hebben geen reservekopie en beginnen leeg.',
      'In the separate rondje and restje, make a backup in Settings (in rondje under Your data). Then restore it above. The separate kentekentje and kiesje have no backup and start empty.'],
  };

  function render() {
    document.documentElement.lang = lang;
    $('date').textContent = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'nl-NL', { weekday: 'short', day: 'numeric', month: 'long' }).format(new Date());
    document.querySelectorAll('.place').forEach((a) => { a.querySelector('.about').textContent = ABOUT[a.dataset.app](); });
    document.querySelectorAll('[data-text]').forEach((el) => { el.textContent = t(...TEXT[el.dataset.text]); });
    $('settings-title').textContent = t('Instellingen', 'Settings');
    $('open-settings').setAttribute('aria-label', t('Instellingen', 'Settings'));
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
  $('open-settings').addEventListener('click', () => dialog.showModal());
  $('close-settings').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog && e.clientY < dialog.getBoundingClientRect().top) dialog.close(); });
  const setAll = (key, value) => ['plekje', ...APPS].forEach((app) => write(`${app}.${key}`, value));
  $('lang').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { lang = b.dataset.v; setAll('lang', lang); render(); } });
  $('theme').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { theme = b.dataset.v; setAll('theme', theme); applyTheme(); render(); } });

  // ---------------------------------------------------------------- one backup for all four apps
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
    lines.push(t('Dit vervangt wat er nu in deze apps staat.', 'This replaces what is in these apps now.'));
    $('backup-what').textContent = lines.join('\n');
    $('backup-ask').hidden = false;
    $('backup-ask').scrollIntoView({ block: 'nearest' }); $('backup-ask').focus({ preventScroll: true });
  });
  $('backup-no').addEventListener('click', () => { drop(); $('backup-pick').focus(); });
  $('backup-yes').addEventListener('click', () => {
    try { plekjeBackup.restore(picked); } catch (e) { drop(); say(t('Terugzetten lukt niet. Er is niets veranderd.', 'Restoring didn’t work. Nothing was changed.')); return; }
    drop();
    lang = read('plekje.lang', lang) === 'en' ? 'en' : 'nl'; theme = read('plekje.theme', 'auto');
    applyTheme(); render();
    say(t('Alles is teruggezet.', 'Everything is restored.')); $('backup-pick').focus();
  });

  if (DEMO) { // claude.ai shows one page at a time, so there an app opens inside this one
    const BG = { kentekentje: ['#FFB800', '#0E0D0A'], rondje: ['#FCE1E8', '#35111F'], kiesje: ['#DCE7F7', '#0D1526'], restje: ['#E0F4E5', '#0D2B1B'] };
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
  window.addEventListener('pageshow', () => { theme = read('plekje.theme', 'auto'); applyTheme(); fitScreen(); render(); }); // also when you come back from an app
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); }); // a new day
  for (const ms of [300, 1200]) setTimeout(fitScreen, ms); // iOS settles the size shortly after launch
  systemDark.addEventListener('change', applyTheme);
  applyTheme(); render(); fitScreen();

  if (!DEMO) {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* not allowed */ }
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { /* offline support unavailable */ });
  }
})();
