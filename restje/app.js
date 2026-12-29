/* restje: what is in your kitchen, what to eat first, what to cook with it, and what to buy.
   Everything stays on the phone (localStorage). */
(function () {
  'use strict';
  const VERSION = '1.2';
  const DEMO = !!window.RESTJE_DEMO; // set only in the preview build

  // ---------------------------------------------------------------- storage and state
  const LS = {
    get(key, fallback) { try { const v = JSON.parse(localStorage.getItem('restje.' + key)); return v == null ? fallback : v; } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem('restje.' + key, JSON.stringify(value)); return true; } catch (e) { toast(T('Bewaren lukt niet op dit toestel.')); return false; } },
  };
  const state = {
    lang: LS.get('lang', 'nl'), theme: LS.get('theme', 'auto'),
    items: LS.get('items', null), recipes: LS.get('recipes', null), list: LS.get('list', null), log: LS.get('log', null), eans: LS.get('eans', {}),
    place: 'fridge', search: '',
  };
  const save = (...keys) => keys.forEach((k) => LS.set(k, state[k]));
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------------------------------------------------------------- language
  const EN = {
    'Plak een recept van een website': 'Paste a recipe from a website', 'Recept plakken': 'Paste a recipe', 'Open het recept in Safari.': 'Open the recipe in Safari.', 'Houd je vinger op een woord en kies Selecteer alles, of sleep van de titel tot de laatste stap. Tik dan op Kopieer.': 'Hold your finger on a word and choose Select All, or drag from the title to the last step. Then tap Copy.', 'Kom terug en tik hieronder op Plak.': 'Come back and tap Paste below.',
    'Plak': 'Paste', 'Of plak het hier': 'Or paste it here', 'Houd je vinger hier en tik op Plak': 'Hold your finger here and tap Paste', 'Maak er een recept van': 'Turn it into a recipe', 'restje zoekt zelf de titel, ingrediënten en stappen op. De rest van de pagina valt weg.': 'restje finds the title, ingredients and steps. The rest of the page is left out.',
    'Plakken lukte niet. Houd je vinger in het vak hieronder en tik op Plak.': 'Pasting didn’t work. Hold your finger in the box below and tap Paste.', 'Er is nog niets gekopieerd.': 'Nothing has been copied yet.', 'Hier vind ik geen recept in. Kopieer de ingrediënten en de bereiding mee.': 'I can’t find a recipe in this. Copy the ingredients and the method too.',
    'De link is bewaard. restje kan de pagina zelf niet openen: kopieer nu ook de tekst van het recept en plak die.': 'The link is saved. restje can’t open the page itself: now copy the text of the recipe as well and paste it.',
    'Kijk even na of alles klopt en bewaar het dan.': 'Check that everything is right, then save it.', 'Ik vond geen ingrediënten. Vul ze hieronder aan.': 'I found no ingredients. Add them below.', 'Ik vond geen bereiding. Vul die hieronder aan.': 'I found no method. Add it below.', 'Het aantal personen stond er niet bij.': 'The number of servings wasn’t mentioned.',
    'Link naar het recept (mag leeg)': 'Link to the recipe (optional)', 'Bekijk het origineel': 'View the original',
    'Scan de streepjescode': 'Scan the barcode', 'Richt de camera op de streepjescode': 'Point the camera at the barcode', 'Houd hem op ongeveer 15 cm.': 'Hold it about 15 cm away.', 'Camera starten': 'Starting the camera', 'Gevonden': 'Found it', 'Opzoeken': 'Looking it up',
    'Geen toegang tot de camera. Sta hem toe in de instellingen van je iPhone, of maak een foto.': 'No access to the camera. Allow it in your iPhone settings, or take a photo.', 'De camera werkt hier niet. Maak een foto of typ het nummer.': 'The camera doesn’t work here. Take a photo or type the number.',
    'Maak een foto': 'Take a photo', 'Of typ het nummer': 'Or type the number', 'Zoek': 'Look up', 'Lamp': 'Light', 'Geen streepjescode gevonden. Probeer het dichterbij, met genoeg licht.': 'No barcode found. Try closer, with enough light.', 'Dat nummer klopt niet. Kijk het nog eens na.': 'That number isn’t right. Please check it.',
    'Dit product is nog niet bekend. Vul de naam in, dan onthoudt restje hem voor de volgende keer.': 'This product isn’t known yet. Fill in the name and restje remembers it for next time.', 'Opzoeken lukt nu niet. Vul de naam in, dan onthoudt restje hem voor de volgende keer.': 'Can’t look it up right now. Fill in the name and restje remembers it for next time.',
    'Gevonden bij Open Food Facts. Klopt de naam niet, pas hem dan aan.': 'Found on Open Food Facts. If the name is wrong, change it.', 'Herkend van de vorige keer.': 'Recognised from last time.', 'Alleen het nummer gaat naar Open Food Facts om het product op te zoeken. Het camerabeeld blijft op je toestel.': 'Only the number goes to Open Food Facts to look up the product. The camera image stays on your device.',
    'Scan volgende': 'Scan next', 'Productgegevens': 'Product data', 'Probeer een voorbeeld': 'Try an example', 'In dit voorbeeld werkt de camera niet.': 'The camera doesn’t work in this preview.',
    'Vandaag': 'Today', 'Voorraad': 'Kitchen', 'Recepten': 'Recipes', 'Lijst': 'Shopping', 'Instellingen': 'Settings', 'Navigatie': 'Navigation', 'Sluit': 'Close',
    'Voeg iets toe': 'Add something', 'Nieuw recept': 'New recipe', 'Nog niets in huis': 'Nothing in yet', 'Zet erin wat je in de koelkast hebt.': 'Add what you have in the fridge.',
    'eerst opeten': 'to eat first', 'dingen in huis': 'things in', 'ding in huis': 'thing in', 'Alles is nog goed.': 'Everything is still good.',
    'vandaag': 'today', 'morgen': 'tomorrow', 'gisteren': 'yesterday', 'dagen': 'days', 'weken': 'weeks', 'maanden': 'months', 'te laat': 'past date', 'dagen over': 'days past', 'dag over': 'day past',
    'is over de datum. Niet meer eten.': 'is past its date. Don’t eat it.', 'dingen zijn over de datum. Niet meer eten.': 'things are past their date. Don’t eat them.',
    'Gebruikt': 'Uses', 'en': 'and', 'alles in huis': 'you have everything', 'mist': 'missing', 'min': 'min', 'Bekijk je recepten': 'See your recipes', 'Deze maand': 'This month', 'opgegeten': 'eaten', 'weggegooid': 'thrown away',
    'Koelkast': 'Fridge', 'Vriezer': 'Freezer', 'Kast': 'Cupboard', 'Hier staat nog niets': 'Nothing here yet', 'Tik op + om iets toe te voegen.': 'Tap + to add something.',
    'Tik op het rondje als iets op is.': 'Tap the circle when something is finished.', 'is op': 'is finished', 'is weggegooid': 'was thrown away', 'Zet terug': 'Undo',
    'Wat heb je?': 'What do you have?', 'Bijvoorbeeld spinazie': 'For example spinach', 'Hoeveel (mag leeg)': 'How much (optional)', 'Bijvoorbeeld 200 g': 'For example 200 g', 'Waar': 'Where', 'Goed tot': 'Good until', 'Soort datum': 'Kind of date',
    'Zelf geschat': 'My estimate', 'Dit is een schatting. Staat er een datum op de verpakking, neem dan die over.': 'This is an estimate. If there is a date on the packaging, use that one.',
    'THT (ten minste houdbaar tot): daarna mag het vaak nog, als het er goed uitziet, ruikt en smaakt.': 'Best before: after this it is often still fine, if it looks, smells and tastes good.',
    'TGT (te gebruiken tot): na deze datum niet meer eten.': 'Use by: don’t eat it after this date.',
    'Voor restjes en geopende dingen: na deze datum niet meer eten.': 'For leftovers and opened food: don’t eat it after this date.',
    'Bewaar': 'Save', 'Wijzig': 'Edit', 'Opgegeten': 'Eaten', 'Weggegooid': 'Thrown away', 'Naar de vriezer': 'Move to freezer', 'Ontdooien': 'Thaw', 'in de vriezer gezet': 'moved to the freezer', 'ontdooit. Eet het morgen op.': 'is thawing. Eat it tomorrow.',
    'Vandaag opeten': 'Eat today', 'Morgen opeten': 'Eat tomorrow', 'Nog goed tot': 'Good until', 'Niet meer eten': 'Don’t eat this', 'Kijk, ruik en proef': 'Look, smell and taste', 'De THT-datum is voorbij, maar het kan nog goed zijn.': 'It is past its best-before date, but it may still be fine.',
    'De datum is voorbij. Gooi het weg.': 'It is past its date. Throw it away.', 'Kook ermee': 'Cook with it', 'Verwijder uit de lijst': 'Remove without counting', 'Zoek een recept of ingrediënt': 'Search recipes or ingredients',
    'Geen recepten gevonden': 'No recipes found', 'Tik op + om je eigen recept te bewaren of er een van een website te plakken.': 'Tap + to save your own recipe or paste one from a website.', 'Personen': 'Servings', 'Ingrediënten': 'Ingredients', 'Bereiding': 'Method', 'personen': 'servings',
    'Zet wat mist op de lijst': 'Add what’s missing to the list', 'Gekookt': 'Cooked it', 'Verwijder recept': 'Delete recipe', 'Naam': 'Name', 'Bijvoorbeeld oma’s stamppot': 'For example grandma’s stew', 'Minuten': 'Minutes',
    'Eén ingrediënt per regel': 'One ingredient per line', 'Eén stap per regel': 'One step per line', 'is bewaard': 'is saved', 'is verwijderd': 'was deleted', 'op de lijst gezet': 'added to the list', 'Stond al op de lijst': 'Already on the list',
    'Voeg toe aan de lijst': 'Add to the list', 'Voeg toe': 'Add', 'De lijst is leeg': 'The list is empty', 'Wat in een recept mist, zet je hier met één tik op.': 'One tap in a recipe puts what’s missing here.', 'Zet afgevinkte in huis': 'Put ticked items away', 'in huis gezet': 'put away',
    'Weergave': 'Appearance', 'Automatisch': 'Automatic', 'Licht': 'Light', 'Donker': 'Dark', 'Taal': 'Language', 'Reservekopie': 'Backup', 'Maak een reservekopie': 'Make a backup', 'Zet een reservekopie terug': 'Restore a backup', 'Bewaar af en toe een kopie in Bestanden. Je gegevens staan alleen op dit toestel.': 'Save a copy in Files now and then. Your data is only on this device.',
    'Terugzetten vervangt alles wat er nu in staat.': 'Restoring replaces everything in the app now.', 'Alles is teruggezet.': 'Everything is restored.', 'Dit is geen reservekopie van restje.': 'This is not a restje backup.', 'Over': 'About', 'In huis': 'In the kitchen', 'Bewaren lukt niet op dit toestel.': 'Saving doesn’t work on this device.',
    'Dit is een voorbeeld met verzonnen boodschappen.': 'This is a preview with made-up groceries.', 'Vul eerst een naam in.': 'Fill in a name first.', 'Vul een naam en ingrediënten in.': 'Fill in a name and ingredients.', 'Kies een datum.': 'Pick a date.', 'Wat is er op?': 'What did you finish?', 'Tik aan wat helemaal op is.': 'Tap what is completely finished.', 'Klaar': 'Done', 'Smakelijk eten!': 'Enjoy your meal!', 'Vandaag gekookt': 'Cooked today', 'Verwijder': 'Remove', 'Geen datum': 'No date', 'Minder': 'Fewer', 'Meer': 'More', 'Vernieuw': 'Clear',
  };
  const T = (nl) => (state.lang === 'en' && Object.hasOwn(EN, nl) ? EN[nl] : nl);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const and = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${T('en')} ${names.at(-1)}`);

  // ---------------------------------------------------------------- dates
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const day = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const inDays = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
  const daysLeft = (item) => Math.round((day(item.date) - day(inDays(0))) / 864e5);
  const format = (d, o) => new Intl.DateTimeFormat(state.lang === 'en' ? 'en-GB' : 'nl-NL', o).format(d);
  const shortDate = (s) => format(day(s), { day: 'numeric', month: 'short', ...(day(s) - Date.now() > 200 * 864e5 && { year: 'numeric' }) });
  function daysText(n) {
    if (n < 0) return n === -1 ? T('gisteren') : T('te laat');
    if (n < 2) return T(n ? 'morgen' : 'vandaag');
    if (n < 21) return `${n} ${T('dagen')}`;
    return n < 70 ? `${Math.round(n / 7)} ${T('weken')}` : `${Math.round(n / 30)} ${T('maanden')}`;
  }

  // ---------------------------------------------------------------- food
  const foodsOf = (text) => FOODS.filter(([, re]) => re.test(String(text).toLowerCase()));
  const foodOf = (text) => foodsOf(text)[0];
  const isOff = (item) => daysLeft(item) < 0 && item.kind !== 'tht';
  const level = (item) => { const n = daysLeft(item); return n < 1 ? 'now' : n < 3 ? 'soon' : ''; };
  const moodOf = (item) => { const n = daysLeft(item); return isOff(item) ? 'off' : n < 1 ? 'now' : n < 3 ? 'soon' : n < 5 ? 'calm' : 'good'; };
  const sorted = () => [...state.items].sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  /** The foods in an item: from its name, or else from the kind of product found with its barcode. */
  const itemFoods = (item) => { const f = foodsOf(item.name); return f.length || !item.food ? f : FOODS.filter((x) => x[0] === item.food); };
  const itemFig = (item) => (itemFoods(item)[0] || [])[2] || 'jar';
  function defaultsFor(name, place, food, keep) {
    let [, , , home, days, kind] = itemFoods({ name, food })[0] || ['', '', '', 'fridge', 5, 'rest'];
    if (keep === 'freezer') place ||= 'freezer';
    if (keep === 'tin') { home = 'pantry'; days = 365; kind = 'tht'; }
    const where = place || home;
    return where === 'freezer' ? { place: where, date: inDays(90), kind: 'tht' } : { place: where, date: inDays(days), kind };
  }
  /** '200 g spinazie' → amount '200 g', name 'spinazie' */
  function splitLine(line) {
    const m = line.trim().match(/^((?:\d+(?:[.,/]\d+)?(?:\s+\d+\/\d+|\s*[½¼¾])?|[½¼¾])\s*(?:(?:kg|kilo|g|gr|gram|ml|cl|dl|l|liter|eetlepels?|el|theelepels?|tl|pot(?:ten|jes?)?|bak(?:ken|jes?)?|bos(?:jes?)?|zakjes?|takjes?|plak(?:ken|jes?)|tbsp|tsp|stuks?|blik(?:ken)?|blikjes?|pak(?:ken)?|zak|tenen|teen|cloves?|sneetjes|slices|tins?|cans?|cups?)\b(?: of\b)?)?)\s+(.+)$/i);
    return m ? { amount: m[1].trim(), name: m[2].trim() } : { amount: '', name: line.trim() };
  }
  function scaleLine(line, factor) {
    if (factor === 1) return line;
    // 200, 1,5, 1/2, ½, 1 1/2 and 1½; a range such as 2-3 stays as it is
    return line.replace(/^\s*(?:(\d+)\/(\d+)|(\d+(?:[.,]\d+)?)?(?:\s*([½¼¾])|\s+(\d+)\/(\d+))?)(?=\s|[a-z])/i, (all, a, b, n, sign, c, d) => {
      if (!all.trim()) return all;
      const v = (a ? a / b : Number((n || '0').replace(',', '.')) + ({ '½': 0.5, '¼': 0.25, '¾': 0.75 }[sign] || 0) + (c ? c / d : 0)) * factor;
      const r = v >= 50 ? Math.round(v / 5) * 5 : v >= 10 ? Math.round(v) : Math.max(0.25, Math.round(v * 4) / 4);
      return String(r).replace('.', state.lang === 'en' ? '.' : ',');
    });
  }

  // ---------------------------------------------------------------- recipes
  /** A starter recipe follows the language until you change it. */
  function recipeView(r) {
    const s = r.starter && STARTERS.find((x) => x.id === r.starter);
    if (!s) return r;
    const [name, ingredients, steps] = s[state.lang === 'en' ? 'en' : 'nl'];
    return { id: r.id, serves: s.serves, minutes: s.minutes, name, ingredients: ingredients.split('\n'), steps: steps.split('\n') };
  }
  const recipes = () => state.recipes.map(recipeView);
  const words = (s) => s.toLowerCase().split(/[^a-zà-ÿ]+/).filter((w) => w.length > 3).map((w) => w.replace(/(en|es|s|e)$/, ''));
  function findItem(line, items) {
    const { name } = splitLine(line), keys = foodsOf(name).map((f) => f[0]).filter((k) => k !== 'leftover');
    if (keys.length) return items.find((i) => itemFoods(i).some((f) => f[0] === keys[0]));
    const w = words(name);
    return items.find((i) => words(i.name).some((x) => w.includes(x)));
  }
  function match(recipe) {
    const items = sorted().filter((i) => !isOff(i));
    const used = [], missing = [];
    const lines = recipe.ingredients.map((line) => {
      const item = findItem(line, items), basic = !item && BASICS.test(line.toLowerCase());
      if (item) { if (!used.includes(item)) used.push(item); } else if (!basic) missing.push(line);
      return { line, have: !!item || basic };
    });
    const score = used.reduce((n, i) => { const d = daysLeft(i); return n + (d < 3 ? 3 : d < 6 ? 1.5 : 0.4); }, 0) - missing.length * 0.8;
    return { recipe, used, missing, lines, score };
  }
  const suggestions = () => recipes().map(match).filter((m) => m.used.length).sort((a, b) => b.score - a.score);
  const matchText = (m) => {
    const use = m.used.slice(0, 2).map((i) => i.name.toLowerCase());
    const miss = m.missing.length ? `${T('mist')} ${m.missing.length}` : T('alles in huis');
    return use.length ? `${cap(miss)} · ${T('Gebruikt').toLowerCase()} ${and(use)}` : cap(miss);
  };

  // ---------------------------------------------------------------- icons
  const icon = (d, w = 1.9) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ICON = {
    plus: icon('M12 5v14M5 12h14', 2.4), close: icon('M6 6l12 12M18 6 6 18', 2.4), check: icon('M5 12.5l4.5 4.5L19 7.5', 3), search: icon('M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5', 2.2),
    chart: icon('M5 19v-6M12 19V5M19 19v-9', 2.4), warning: icon('M12 4 21 19.5H3zM12 10v4.5M12 17v.1', 2),
    chevron: '<svg class="chevron" viewBox="0 0 8 13" aria-hidden="true"><path d="M1.5 1.5 6.5 6.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  /** The logo: restje in Inter Black, with a leaf as the dot on the j. */
  const WORDMARK = `<svg class="wordmark" viewBox="0 -880 2820 1100" role="img" aria-label="restje"><path fill="currentColor" d="M49.8 0H246.1V-284.2C246.1 -346.7 288.6 -387.7 346.7 -387.7C366.7 -387.7 399.4 -384.8 418.9 -377.9V-544.9C403.3 -549.8 386.2 -552.7 369.1 -552.7C311 -552.7 265.6 -518.6 246.1 -441.4H240.2V-545.9H49.8ZM723.1 9.8C862.3 9.8 954.1 -51.8 981.9 -149.9L809.1 -175.3C797.3 -145 767.1 -127.9 727 -127.9C672.8 -127.9 636.7 -160.2 634.2 -227.5H989.7V-272.5C989.7 -446.3 883.3 -552.7 718.2 -552.7C549.3 -552.7 441.9 -440.4 441.9 -271.5C441.9 -94.7 547.8 9.8 723.1 9.8ZM635.7 -335C641.6 -386.7 670.4 -415 720.2 -415C770 -415 798.8 -386.7 804.7 -335ZM1289.5 9.8C1445.3 9.8 1558.5 -63.5 1558.5 -180.7C1558.5 -261.2 1503.9 -308.6 1392.5 -328.1L1281.2 -347.7C1240.2 -355 1229.4 -370.6 1229.4 -386.7C1229.4 -409.2 1256.3 -421.9 1290 -421.9C1328.1 -421.9 1359.3 -405.8 1368.1 -370.1L1541 -395C1523.9 -494.1 1430.6 -552.7 1286.1 -552.7C1129.8 -552.7 1034.1 -488.8 1034.1 -375C1034.1 -289.1 1089.3 -234.9 1200.1 -214.8L1296.8 -197.3C1339.8 -189.5 1359.3 -178.2 1359.3 -157.2C1359.3 -134.8 1336.9 -123 1298.3 -123C1242.6 -123 1215.8 -147 1203.1 -189.9L1021.4 -163.6C1040 -56.2 1141.1 9.8 1289.5 9.8ZM1931.1 -545.9H1837.3V-675.8H1641V-545.9H1571.7V-403.3H1641V-157.2C1641 -48.3 1703.5 8.3 1826.1 8.3C1861.2 8.3 1900.8 4.9 1945.7 -7.3L1922.3 -147.5C1915 -145 1886.1 -141.1 1874.4 -141.1C1848.6 -141.1 1837.3 -152.3 1837.3 -175.3V-403.3H1931.1ZM1989.1 -545.9V14.6C1989.1 45.9 1975 59.6 1927.6 59.6H1905.2V204.1H1945.2C2088.8 204.1 2185.4 162.1 2185.4 18.6V-545.9ZM2524.8 9.8C2663.9 9.8 2755.7 -51.8 2783.6 -149.9L2610.7 -175.3C2599 -145 2568.7 -127.9 2528.7 -127.9C2474.5 -127.9 2438.3 -160.2 2435.9 -227.5H2791.4V-272.5C2791.4 -446.3 2684.9 -552.7 2519.9 -552.7C2350.9 -552.7 2243.5 -440.4 2243.5 -271.5C2243.5 -94.7 2349.5 9.8 2524.8 9.8ZM2437.4 -335C2443.2 -386.7 2472 -415 2521.8 -415C2571.6 -415 2600.4 -386.7 2606.3 -335Z"/><g class="leaf" transform="translate(2105 -604)"><path d="M-14 0C-120 -60 -96 -210 110 -262C150 -90 90 20 -14 0Z" fill="var(--leaf)"/><path d="M-14 0C16 -70 52 -128 84 -182" fill="none" stroke="var(--card)" stroke-width="17" stroke-linecap="round"/></g></svg>`;
  ICON.barcode = icon('M4 7V5.5A1.5 1.5 0 0 1 5.5 4H7M17 4h1.5A1.5 1.5 0 0 1 20 5.5V7M20 17v1.5a1.5 1.5 0 0 1-1.5 1.5H17M7 20H5.5A1.5 1.5 0 0 1 4 18.5V17M8 8.5v7M11 8.5v7M13.5 8.5v7M16.5 8.5v7', 2);
  ICON.paste = icon('M9 4.5H7A1.5 1.5 0 0 0 5.5 6v13A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V6A1.5 1.5 0 0 0 17 4.5h-2M9 3.5h6v3H9zM9 11.5h6M9 15.5h4', 2);
  const POT = 'M4.5 10h15v6a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4zM2.5 10h19M9 6.5c0-1.5 1-1.5 1-3M14 6.5c0-1.5 1-1.5 1-3';
  const NAV = [
    ['home', 'Vandaag', 'M4 11.2 12 4.5l8 6.7V18a2 2 0 0 1-2 2h-3.2v-5a2.8 2.8 0 0 0-5.6 0v5H6a2 2 0 0 1-2-2z'],
    ['stock', 'Voorraad', 'M8 3.5h8A2.5 2.5 0 0 1 18.5 6v12a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 18V6A2.5 2.5 0 0 1 8 3.5zM5.5 10h13M9 6.5v1M9 13v2.5'],
    ['recipes', 'Recepten', POT],
    ['list', 'Lijst', 'M4.5 9.5h15l-1.3 8.3a2.5 2.5 0 0 1-2.5 2.2H8.3a2.5 2.5 0 0 1-2.5-2.2zM8 9.5l3-5.5M16 9.5l-3-5.5M10 13v3.5M14 13v3.5'],
    ['settings', 'Instellingen', 'M4 7.5h8M17 7.5h3M4 16.5h3M12 16.5h8M14.5 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM9.5 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z'],
  ];
  const PLACES = [['fridge', 'Koelkast'], ['freezer', 'Vriezer'], ['pantry', 'Kast']];
  const segment = (action, options, current, cls = '') => `<div class="segment ${cls}" role="group">${options.map(([id, label]) => `<button data-action="${action}" data-v="${id}" aria-pressed="${id === current}" class="${id === current ? 'on' : ''}">${label}</button>`).join('')}</div>`;

  // ---------------------------------------------------------------- the tabs
  function homeHTML() {
    const items = sorted(), off = items.filter(isOff), good = items.filter((i) => !isOff(i)), first = good.filter((i) => daysLeft(i) < 3);
    if (!items.length) {
      return `<section class="now-card" data-mood="empty"><div class="mascot">${figure('box', 'empty', true)}</div>
        <div class="condition">${T('Nog niets in huis')}</div><div class="minmax">${T('Zet erin wat je in de koelkast hebt.')}</div>
        <button class="primary-button" data-action="add">${T('Voeg iets toe')}</button></section>`;
    }
    const today = first.some((i) => daysLeft(i) < 1), mood = today ? 'now' : first.length ? 'soon' : 'good';
    const names = first.slice(0, 2).map((i) => { const n = daysLeft(i); return `${i.name} ${n < 0 ? T('Kijk, ruik en proef').toLowerCase() : daysText(n)}`; });
    const n = first.length || good.length;
    const warn = off.length ? `<button class="warning-line" data-action="${off.length > 1 ? 'show-off' : 'item'}" data-id="${esc(off[0].id)}"><span>${off.length > 1 ? `${off.length} ${T('dingen zijn over de datum. Niet meer eten.')}` : `${esc(off[0].name)} ${T('is over de datum. Niet meer eten.')}`}</span>${ICON.chevron}</button>` : '';
    const tips = suggestions().slice(0, 2);
    const month = inDays(0).slice(0, 7), log = state.log.filter((l) => l.date.startsWith(month)), eaten = log.filter((l) => l.eaten).length;
    return `<section class="now-card" data-mood="${mood}"><div class="mascot">${figure('box', mood, true)}</div>
        <div class="big-number">${n}</div>
        <div class="condition">${first.length ? T('eerst opeten') : T(n === 1 ? 'ding in huis' : 'dingen in huis')}</div>
        <div class="minmax">${first.length ? esc(names.join(', ')) : T('Alles is nog goed.')}</div></section>
      ${warn}
      ${good.length ? `<div class="pills">${good.slice(0, 10).map((i) => `<button class="pill" data-action="item" data-id="${esc(i.id)}"><small class="${level(i)}">${daysText(daysLeft(i))}</small>${figure(itemFig(i), moodOf(i))}<b>${esc(i.name)}</b></button>`).join('')}</div>` : '<div style="height:14px"></div>'}
      <div class="facts">${tips.map((m) => `<button class="fact" data-action="recipe" data-id="${esc(m.recipe.id)}"><span class="fact-icon">${icon(POT)}</span><span class="fact-text"><b>${esc(m.recipe.name)}</b><small>${esc(matchText(m))}</small></span>${m.recipe.minutes ? `<span class="fact-value">${esc(m.recipe.minutes)} ${T('min')}</span>` : ''}</button>`).join('')
        || `<button class="fact" data-action="recipes"><span class="fact-icon">${icon(POT)}</span><span class="fact-text"><b>${T('Bekijk je recepten')}</b></span>${ICON.chevron}</button>`}
        <div class="fact"><span class="fact-icon">${ICON.chart}</span><span class="fact-text"><b>${T('Deze maand')}</b><small>${eaten} ${T('opgegeten')}, ${log.length - eaten} ${T('weggegooid')}</small></span>${log.length ? `<span class="fact-value">${Math.round(eaten / log.length * 100)}%</span>` : ''}</div></div>`;
  }

  function foodRow(i) {
    const n = daysLeft(i);
    return `<div class="row food"><button class="food-main" data-action="item" data-id="${esc(i.id)}">${figure(itemFig(i), moodOf(i))}
        <span class="food-text"><b>${esc(i.name)}</b><small>${esc([i.amount, shortDate(i.date)].filter(Boolean).join(' · '))}</small></span><span class="days ${level(i)}">${daysText(n)}</span></button>
      <button class="tick" data-action="eaten" data-id="${esc(i.id)}" aria-label="${T('Opgegeten')}: ${esc(i.name)}"><i>${ICON.check}</i></button></div>`;
  }
  const blankHTML = (title, text, fig = 'box') => `<div class="blank">${figure(fig, 'empty')}<h2>${title}</h2><p>${text}</p></div>`;
  function stockHTML() {
    const count = (p) => state.items.filter((i) => i.place === p).length;
    const items = sorted().filter((i) => i.place === state.place);
    return segment('place', PLACES.map(([id, l]) => [id, `${T(l)} <small>${count(id) || ''}</small>`]), state.place)
      + (items.length ? `<div class="group list">${items.map(foodRow).join('')}</div><p class="section-footer">${T('Tik op het rondje als iets op is.')}</p>` : blankHTML(T('Hier staat nog niets'), T('Tik op + om iets toe te voegen.')));
  }

  const recipeRow = (m) => `<button class="row food" data-action="recipe" data-id="${esc(m.recipe.id)}"><span class="food-main">${figure(m.used[0] ? itemFig(m.used[0]) : m.recipe.ingredients.map(foodOf).find(Boolean)?.[2] || 'jar', 'good')}
      <span class="food-text"><b>${esc(m.recipe.name)}</b><small>${esc(matchText(m))}</small></span>${m.recipe.minutes ? `<span class="days">${esc(m.recipe.minutes)} ${T('min')}</span>` : ''}</span></button>`;
  function recipeResults() {
    const q = state.search.trim().toLowerCase();
    const found = recipes().map(match).filter((m) => !q || `${m.recipe.name}\n${m.recipe.ingredients.join('\n')}`.toLowerCase().includes(q)).sort((a, b) => b.score - a.score);
    return found.length ? `<div class="group list">${found.map(recipeRow).join('')}</div>` : blankHTML(T('Geen recepten gevonden'), T('Tik op + om je eigen recept te bewaren of er een van een website te plakken.'), 'jar');
  }
  const recipesHTML = () => `<div class="search-field">${ICON.search}<input id="search" type="search" enterkeyhint="search" autocomplete="off" aria-label="${T('Zoek een recept of ingrediënt')}" placeholder="${T('Zoek een recept of ingrediënt')}" value="${esc(state.search)}"></div><div id="results">${recipeResults()}</div>`;

  function listHTML() {
    const done = state.list.some((x) => x.done);
    return `<div class="search-field"><input id="buy" enterkeyhint="done" autocomplete="off" aria-label="${T('Voeg toe aan de lijst')}" placeholder="${T('Voeg toe aan de lijst')}"><button data-action="buy">${T('Voeg toe')}</button></div>
      ${state.list.length ? `<div class="group list">${state.list.map((x) => `<button class="row list-row${x.done ? ' done' : ''}" data-action="tick" data-id="${esc(x.id)}" role="checkbox" aria-checked="${!!x.done}"><i class="tick${x.done ? ' on' : ''}"><i>${ICON.check}</i></i><span>${esc(x.name)}</span></button>`).join('')}</div>` : blankHTML(T('De lijst is leeg'), T('Wat in een recept mist, zet je hier met één tik op.'), 'tomato')}
      ${done ? `<button class="primary-button wide" data-action="put-away">${T('Zet afgevinkte in huis')}</button>` : ''}`;
  }

  function settingsHTML() {
    const sub = (t) => `<div class="section-title">${T(t)}</div>`;
    return `<div class="page-head"><h1>${T('Instellingen')}</h1></div>
      <div class="section-title first">${T('Weergave')}</div>${segment('theme', [['auto', T('Automatisch')], ['light', T('Licht')], ['dark', T('Donker')]], state.theme)}
      ${sub('Taal')}${segment('lang', [['nl', 'Nederlands'], ['en', 'English']], state.lang, 'two')}
      ${DEMO ? '' : `${sub('Reservekopie')}<div class="group list"><button class="row" data-action="export"><span>${T('Maak een reservekopie')}</span>${ICON.chevron}</button>
        <button class="row" data-action="import"><span>${T('Zet een reservekopie terug')}</span>${ICON.chevron}</button></div><input type="file" id="file" accept=".json,application/json" hidden>
        <p class="section-footer">${T('Bewaar af en toe een kopie in Bestanden. Je gegevens staan alleen op dit toestel.')} ${T('Terugzetten vervangt alles wat er nu in staat.')}</p>`}
      ${sub('Over')}<div class="group list about"><div class="row"><span>${T('In huis')}</span><span class="row-value">${state.items.length}</span></div><div class="row"><span>${T('Recepten')}</span><span class="row-value">${state.recipes.length}</span></div><div class="row"><span>${T('Productgegevens')}</span><span class="row-value">Open Food Facts</span></div></div>
      <p class="section-footer">restje ${VERSION}${DEMO ? ` · ${T('Dit is een voorbeeld met verzonnen boodschappen.')}` : ''}</p>`;
  }

  // ---------------------------------------------------------------- the sheets
  const kindText = (k) => T({ tht: 'THT (ten minste houdbaar tot): daarna mag het vaak nog, als het er goed uitziet, ruikt en smaakt.', tgt: 'TGT (te gebruiken tot): na deze datum niet meer eten.', rest: 'Voor restjes en geopende dingen: na deze datum niet meer eten.' }[k]);
  const field = (label, id, attrs) => `<label class="section-title" for="${id}">${T(label)}</label><div class="group"><input class="field" id="${id}" autocomplete="off" ${attrs}></div>`;
  const SHEETS = {
    item() {
      const i = state.items.find((x) => x.id === sheet.id);
      if (!i) return ['', ''];
      const n = daysLeft(i), off = isOff(i), m = off ? 'off' : moodOf(i);
      const title = off ? T('Niet meer eten') : n < 0 ? T('Kijk, ruik en proef') : n < 2 ? T(n ? 'Morgen opeten' : 'Vandaag opeten') : `${n} ${T('dagen')}`;
      const text = off ? T('De datum is voorbij. Gooi het weg.') : n < 0 ? T('De THT-datum is voorbij, maar het kan nog goed zijn.') : `${T('Nog goed tot')} ${shortDate(i.date)}`;
      const cook = off ? [] : suggestions().filter((s) => s.used.includes(i)).slice(0, 3);
      return [i.name, `<section class="now-card" data-mood="${m === 'off' ? 'now' : m}"><div class="mascot">${figure(itemFig(i), m, true)}</div><div class="condition">${title}</div><div class="minmax">${text}</div><div class="minmax">${esc([i.amount, T(PLACES.find((p) => p[0] === i.place)[1])].filter(Boolean).join(' · '))}</div></section>
        <div class="two-up">${off ? '' : `<button class="primary-button wide" data-action="eaten" data-id="${esc(i.id)}">${T('Opgegeten')}</button>`}<button class="primary-button wide ${off ? '' : 'quiet'}" data-action="tossed" data-id="${esc(i.id)}">${T('Weggegooid')}</button></div>
        <div class="group list" style="margin-top:14px">${off ? '' : i.place === 'freezer' ? `<button class="row" data-action="thaw">${T('Ontdooien')}${ICON.chevron}</button>` : `<button class="row" data-action="freeze">${T('Naar de vriezer')}${ICON.chevron}</button>`}
          <button class="row" data-action="edit-item">${T('Wijzig')}${ICON.chevron}</button><button class="row danger" data-action="remove">${T('Verwijder uit de lijst')}</button></div>
        ${cook.length ? `<div class="section-title">${T('Kook ermee')}</div><div class="group list">${cook.map(recipeRow).join('')}</div>` : ''}`];
    },
    'item-form'() {
      const d = sheet.draft;
      return [T(sheet.id ? 'Wijzig' : 'Voeg iets toe'), `${sheet.id ? '' : `<button class="primary-button wide scan-button" data-action="scan">${ICON.barcode}${T('Scan de streepjescode')}</button>`}
        ${d.note ? `<p class="scan-note">${T(d.note)}</p>` : ''}${field('Wat heb je?', 'f-name', `maxlength="60" enterkeyhint="done" placeholder="${T('Bijvoorbeeld spinazie')}" value="${esc(d.name)}"`)}
        ${sheet.id || d.ean ? '' : `<div class="chips">${QUICK[state.lang === 'en' ? 'en' : 'nl'].map((q) => `<button data-action="quick" data-v="${q}">${q}</button>`).join('')}</div>`}
        ${field('Hoeveel (mag leeg)', 'f-amount', `maxlength="30" enterkeyhint="done" placeholder="${T('Bijvoorbeeld 200 g')}" value="${esc(d.amount)}"`)}
        <div id="f-rest">${itemRest()}</div><button class="primary-button wide" data-action="save-item">${T('Bewaar')}</button>`];
    },
    scan() {
      return [T('Scan de streepjescode'), `<div class="camera" id="camera"><video id="video" playsinline muted autoplay></video><i class="aim" aria-hidden="true"></i><button class="round-button" id="torch" data-action="torch" aria-label="${T('Lamp')}" aria-pressed="false" hidden>${icon('M13 3 6 13.5h5L10.5 21 18 10.5h-5z', 2)}</button></div>
        <p class="scan-status" id="scan-status" role="status"></p>
        ${DEMO ? `<button class="primary-button wide" data-action="demo-scan">${T('Probeer een voorbeeld')}</button>` : ''}
        <button class="primary-button wide quiet" data-action="photo">${T('Maak een foto')}</button><input type="file" id="photo" accept="image/*" capture="environment" hidden>
        <label class="section-title" for="ean">${T('Of typ het nummer')}</label><div class="search-field"><input id="ean" inputmode="numeric" maxlength="16" autocomplete="off" placeholder="8710400…"><button data-action="ean">${T('Zoek')}</button></div>
        <p class="section-footer">${T('Alleen het nummer gaat naar Open Food Facts om het product op te zoeken. Het camerabeeld blijft op je toestel.')}</p>`];
    },
    recipe() {
      const r = recipes().find((x) => x.id === sheet.id);
      if (!r) return ['', ''];
      const m = match(r), serves = sheet.serves || r.serves, factor = serves / r.serves;
      return [r.name, `<div class="group list"><div class="row"><span>${T('Personen')}</span><span class="stepper"><button data-action="serves" data-v="-1" aria-label="${T('Minder')}">−</button><span>${serves}</span><button data-action="serves" data-v="1" aria-label="${T('Meer')}">+</button></span></div>${r.minutes ? `<div class="row"><span>${T('Minuten')}</span><span class="row-value">${esc(r.minutes)}</span></div>` : ''}</div>
        <div class="section-title">${T('Ingrediënten')}</div><div class="group list">${m.lines.map((l) => `<div class="row ing"><span class="have${l.have ? '' : ' no'}">${l.have ? ICON.check : ''}</span><span>${esc(scaleLine(l.line, factor))}${l.have ? '' : ` <small class="row-sub">${T('mist')}</small>`}</span></div>`).join('')}</div>
        ${m.missing.length ? `<button class="primary-button wide quiet" data-action="buy-missing">${T('Zet wat mist op de lijst')}</button>` : ''}
        ${r.steps.length ? `<div class="section-title">${T('Bereiding')}</div><div class="group"><ol class="steps">${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''}
        <button class="primary-button wide" data-action="cooked">${T('Gekookt')}</button>
        <div class="group list" style="margin-top:14px">${/^https?:\/\//.test(r.source || '') ? `<a class="row" href="${esc(r.source)}" target="_blank" rel="noopener noreferrer">${T('Bekijk het origineel')}${ICON.chevron}</a>` : ''}<button class="row" data-action="edit-recipe">${T('Wijzig')}${ICON.chevron}</button><button class="row danger" data-action="delete-recipe">${T('Verwijder recept')}</button></div>`];
    },
    cooked() {
      const items = sheet.items.map((id) => state.items.find((i) => i.id === id)).filter(Boolean);
      return [T('Wat is er op?'), `<div class="group list">${items.map((i) => { const on = sheet.gone.includes(i.id); return `<button class="row list-row" data-action="gone" data-id="${esc(i.id)}" role="checkbox" aria-checked="${on}"><i class="tick${on ? ' on' : ''}"><i>${ICON.check}</i></i><span>${esc(i.name)}</span></button>`; }).join('')}</div>
        <p class="section-footer">${T('Tik aan wat helemaal op is.')}</p><button class="primary-button wide" data-action="cooked-done">${T('Klaar')}</button>`];
    },
    import() {
      const steps = ['Open het recept in Safari.', 'Houd je vinger op een woord en kies Selecteer alles, of sleep van de titel tot de laatste stap. Tik dan op Kopieer.', 'Kom terug en tik hieronder op Plak.'];
      return [T('Recept plakken'), `<div class="group"><ol class="steps">${steps.map((s) => `<li>${T(s)}</li>`).join('')}</ol></div>
        <button class="primary-button wide scan-button" data-action="paste">${ICON.paste}${T('Plak')}</button><p class="scan-status" id="paste-status" role="status"></p>
        <label class="section-title" for="paste">${T('Of plak het hier')}</label><div class="group"><textarea class="field" id="paste" placeholder="${T('Houd je vinger hier en tik op Plak')}"></textarea></div>
        <button class="primary-button wide quiet" data-action="read-paste">${T('Maak er een recept van')}</button>
        <p class="section-footer">${T('restje zoekt zelf de titel, ingrediënten en stappen op. De rest van de pagina valt weg.')}</p>`];
    },
    'recipe-form'() {
      const d = sheet.draft;
      return [T(sheet.id ? 'Wijzig' : 'Nieuw recept'), `${sheet.id ? '' : `<button class="primary-button wide scan-button" data-action="import-recipe">${ICON.paste}${T('Plak een recept van een website')}</button>`}
        ${d.note ? `<p class="scan-note">${d.note.map(T).join(' ')}</p>` : ''}${field('Naam', 'f-name', `maxlength="80" enterkeyhint="done" placeholder="${T('Bijvoorbeeld oma’s stamppot')}" value="${esc(d.name)}"`)}
        <div class="two-up"><div>${field('Personen', 'f-serves', `inputmode="numeric" maxlength="2" value="${esc(d.serves)}"`)}</div><div>${field('Minuten', 'f-minutes', `inputmode="numeric" maxlength="4" value="${esc(d.minutes)}"`)}</div></div>
        <label class="section-title" for="f-ingredients">${T('Ingrediënten')}</label><div class="group"><textarea class="field" id="f-ingredients" placeholder="${T('Eén ingrediënt per regel')}">${esc(d.ingredients)}</textarea></div>
        <label class="section-title" for="f-steps">${T('Bereiding')}</label><div class="group"><textarea class="field" id="f-steps" placeholder="${T('Eén stap per regel')}">${esc(d.steps)}</textarea></div>
        ${field('Link naar het recept (mag leeg)', 'f-source', `type="url" inputmode="url" autocapitalize="none" maxlength="500" enterkeyhint="done" placeholder="https://" value="${esc(d.source || '')}"`)}
        <button class="primary-button wide" data-action="save-recipe">${T('Bewaar')}</button>`];
    },
  };
  /** The part of the item form that fills itself in from the name. */
  function itemRest() {
    const d = sheet.draft, quick = [[0, cap(T('vandaag'))], [1, cap(T('morgen'))], [3, `3 ${T('dagen')}`], [7, `7 ${T('dagen')}`]];
    return `<div class="section-title">${T('Waar')}</div>${segment('f-place', PLACES.map(([id, l]) => [id, T(l)]), d.place)}
      <label class="section-title" for="f-date">${T('Goed tot')}</label><div class="group"><input class="field" type="date" id="f-date" value="${esc(d.date)}"></div>
      <div class="chips">${quick.map(([n, l]) => `<button data-action="f-days" data-v="${n}" class="${d.date === inDays(n) ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${d.touched ? '' : `<p class="section-footer">${T('Dit is een schatting. Staat er een datum op de verpakking, neem dan die over.')}</p>`}
      <div class="section-title">${T('Soort datum')}</div>${segment('f-kind', state.lang === 'en' ? [['tht', 'Best before'], ['tgt', 'Use by'], ['rest', T('Zelf geschat')]] : [['tht', 'THT'], ['tgt', 'TGT'], ['rest', T('Zelf geschat')]], d.kind)}
      <p class="section-footer">${kindText(d.kind)}</p>`;
  }
  const drawRest = () => { document.getElementById('f-rest').innerHTML = itemRest(); };
  function autofill() {
    const d = sheet.draft;
    if (sheet.id) return;
    const f = defaultsFor(d.name, d.placed && d.place, d.food, d.keep);
    d.place = f.place;
    if (!d.touched) { d.date = f.date; if (!d.kinded) d.kind = f.kind; }
    drawRest();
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
        ${NAV.map(([id]) => `<div data-tab="${id}" id="tab-${id}" hidden></div>`).join('')}</div></main>
      <nav class="nav" aria-label="${T('Navigatie')}">${NAV.map(([id, label, d]) => `<button data-action="tab" data-nav="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span>${T(label)}</span></button>`).join('')}</nav>
      <div class="dim" id="dim" data-action="close" hidden></div>
      <section class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1" hidden><div class="sheet-grab" aria-hidden="true"></div>
        <header class="sheet-head"><h2 id="sheet-title"></h2><button class="round-button" data-action="close" aria-label="${T('Sluit')}">${ICON.close}</button></header><div class="sheet-body" id="sheet-body"></div></section>
      <div class="toast" id="toast" role="status"></div>`;
    scroller = $('scroller');
    addSheetSwipe($('sheet'));
    fitScreen();
  }
  const TAB = { home: homeHTML, stock: stockHTML, recipes: recipesHTML, list: listHTML, settings: settingsHTML };
  function render() {
    document.querySelector('.page').classList.toggle('fit', tab === 'home');
    for (const s of document.querySelectorAll('[data-tab]')) s.hidden = s.dataset.tab !== tab;
    setHTML('date', format(new Date(), { weekday: 'short', day: 'numeric', month: 'long' }));
    setHTML('tab-' + tab, TAB[tab]());
    $('add').hidden = tab === 'list' || tab === 'settings';
    $('add').setAttribute('aria-label', T(tab === 'recipes' ? 'Nieuw recept' : 'Voeg iets toe'));
    for (const b of document.querySelectorAll('.nav button')) {
      b.classList.toggle('on', b.dataset.nav === tab);
      if (b.dataset.nav === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    if (sheet && sheet.name !== 'scan' && sheet.name !== 'import') drawSheet();
  }
  function showTab(next) {
    if (next === tab) { scroller.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    tabScroll[tab] = scroller.scrollTop;
    tab = next;
    render();
    scroller.scrollTop = tabScroll[tab] || 0;
  }

  function drawSheet() {
    const [title, body] = SHEETS[sheet.name]();
    $('sheet-title').textContent = title;
    $('sheet-body').innerHTML = body;
  }
  function openSheet(next) {
    const el = $('sheet'), dim = $('dim'), fresh = !sheet;
    stopCamera();
    $('toast').classList.remove('open');
    if (fresh) sheetFrom = document.activeElement;
    sheet = next;
    drawSheet();
    el.hidden = dim.hidden = false;
    $('sheet-body').scrollTop = 0;
    if (!fresh) return;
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
    stopCamera();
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
  }

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  /** Automatisch follows the iPhone; Licht and Donker always win. */
  function applyTheme() {
    const viewer = DEMO && document.documentElement.dataset.theme; // the preview's own light/dark button
    const dark = state.theme === 'dark' || (state.theme !== 'light' && (viewer ? viewer === 'dark' : systemDark.matches));
    document.documentElement.classList.toggle('dark', dark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = sheet ? (dark ? '#06150D' : '#86A08F') : dark ? '#0D2B1B' : '#E0F4E5';
  }

  // ---------------------------------------------------------------- scanning a barcode
  /* Codes that start with 2 are made in the shop, for example for weighed cheese: the last digits hold the
     price or weight, so only the first part says what it is, and no database knows them. */
  const inShop = (ean) => ean.length === 13 && ean[0] === '2';
  const eanKey = (ean) => (inShop(ean) ? ean.slice(0, 7) : ean);
  let camera = null; // { stream, timer, votes }: the camera that is on now
  let scanRun = 0;

  function openScan() { openSheet({ name: 'scan' }); startCamera(); }
  function scanStatus(text) { const el = $('scan-status'); if (el) el.textContent = T(text); }
  function stopCamera() {
    scanRun++;
    if (!camera) return;
    clearTimeout(camera.timer);
    camera.stream.getTracks().forEach((t) => t.stop());
    camera = null;
  }
  async function startCamera() {
    stopCamera();
    const run = scanRun, box = $('camera');
    if (DEMO || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      box.hidden = true;
      scanStatus(DEMO ? 'In dit voorbeeld werkt de camera niet.' : 'De camera werkt hier niet. Maak een foto of typ het nummer.');
      return;
    }
    scanStatus('Camera starten');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    } catch (e) {
      if (run !== scanRun) return;
      box.hidden = true;
      scanStatus(e.name === 'NotAllowedError' ? 'Geen toegang tot de camera. Sta hem toe in de instellingen van je iPhone, of maak een foto.' : 'De camera werkt hier niet. Maak een foto of typ het nummer.');
      return;
    }
    if (run !== scanRun) { stream.getTracks().forEach((t) => t.stop()); return; } // closed in the meantime
    camera = { stream, votes: {}, frames: 0 };
    const video = $('video'), track = stream.getVideoTracks()[0];
    video.srcObject = stream;
    video.play().catch(() => { /* autoplay does it */ });
    const can = track.getCapabilities ? track.getCapabilities() : {};
    $('torch').hidden = !can.torch;
    scanStatus('Richt de camera op de streepjescode');
    const look = () => {
      if (!camera || run !== scanRun) return;
      if (video.videoWidth) {
        if (++camera.frames % 12 === 0) camera.votes = {}; // forget what was in view a while ago
        const code = readEAN.winner(readEAN.read(snapshot(video, video.videoWidth, video.videoHeight, video.clientWidth / video.clientHeight, 960), camera.votes));
        if (code) { box.classList.add('found'); scanStatus('Gevonden'); found(code); return; }
        if (camera.frames === 40) scanStatus('Houd hem op ongeveer 15 cm.');
      }
      camera.timer = setTimeout(look, 90);
    };
    look();
  }
  const canvas = document.createElement('canvas');
  /** The middle of a picture in the given shape: exactly what you see in the camera window. */
  function snapshot(source, w, h, shape, size) {
    const cw = Math.min(w, h * shape), ch = Math.min(h, w / shape), scale = Math.min(1, size / Math.max(cw, ch));
    canvas.width = Math.round(cw * scale); canvas.height = Math.round(ch * scale);
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(source, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, canvas.width, canvas.height);
    return g.getImageData(0, 0, canvas.width, canvas.height);
  }
  async function readPhoto(file) {
    const run = scanRun, url = URL.createObjectURL(file), img = new Image();
    try {
      img.src = url;
      await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight;
      let code = null;
      for (const size of [1000, 1800, 640]) code ||= readEAN.winner(readEAN.read(snapshot(img, w, h, w / h, size)), 2);
      if (run !== scanRun) return;
      if (code) found(code); else scanStatus('Geen streepjescode gevonden. Probeer het dichterbij, met genoeg licht.');
    } catch (e) { scanStatus('Geen streepjescode gevonden. Probeer het dichterbij, met genoeg licht.'); } finally { URL.revokeObjectURL(url); }
  }

  /** What Open Food Facts knows: { name, amount, food, keep }, null if it doesn't know the product. */
  async function lookUp(ean) {
    if (inShop(ean)) return null;
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
    try {
      const fields = 'product_name,product_name_nl,product_name_en,generic_name_nl,brands,quantity,categories_tags';
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=${fields}&app_name=restje&app_version=${VERSION}`, { signal: stop.signal });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(res.status);
      return productFrom(await res.json());
    } finally { clearTimeout(timer); }
  }
  function productFrom(j) {
    const p = j && j.product, text = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
    if (!p) return null;
    const name = text(state.lang === 'en' ? p.product_name_en : p.product_name_nl, 60) || text(p.product_name, 60) || text(p.product_name_nl, 60) || text(p.generic_name_nl, 60) || text(p.product_name_en, 60) || text(p.brands, 60).split(',')[0];
    if (!name) return null;
    // from exact to general; 'en:semi-skimmed-milks' becomes 'semi skimmed milk'
    const tags = (Array.isArray(p.categories_tags) ? p.categories_tags : []).filter((t) => typeof t === 'string' && t.startsWith('en:')).map((t) => t.slice(3).split('-').map((w) => w.replace(/([^s])s$/, '$1')).join(' ')).reverse();
    const all = tags.join(' '), ready = /snack|crisp|biscuit|pizza|sauce|soup|meal|dessert|candies|sweet|beverage/.test(all.replace('plant based foods and beverage', '').replace('plant based food and beverage', ''));
    const food = ready && !/\bmilk\b|yogurt/.test(tags[0] || '') ? null : tags.map(foodOf).find(Boolean);
    return { name: cap(name), amount: text(p.quantity, 30), ...(food && { food: food[0] }), ...(/frozen/.test(all) ? { keep: 'freezer' } : /canned|tinned|crisp|biscuit|\bsnack/.test(all) ? { keep: 'tin' } : {}) };
  }
  /** A code was read or typed: straight to the form, filled in as far as possible. */
  async function found(ean) {
    stopCamera();
    const run = scanRun, known = state.eans[eanKey(ean)];
    let product = known, note = 'Herkend van de vorige keer.';
    if (!known) {
      scanStatus('Opzoeken');
      note = 'Gevonden bij Open Food Facts. Klopt de naam niet, pas hem dan aan.';
      try { product = await lookUp(ean); if (!product) note = 'Dit product is nog niet bekend. Vul de naam in, dan onthoudt restje hem voor de volgende keer.'; } catch (e) { note = 'Opzoeken lukt nu niet. Vul de naam in, dan onthoudt restje hem voor de volgende keer.'; }
    }
    if (run !== scanRun || !sheet || sheet.name !== 'scan') return; // closed while looking it up
    showProduct(ean, product, note);
  }
  function showProduct(ean, product, note) {
    const p = product || { name: '', amount: '' };
    openSheet({ name: 'item-form', draft: { name: p.name, amount: p.amount || '', food: p.food, keep: p.keep, ean, note, ...defaultsFor(p.name, null, p.food, p.keep) } });
  }

  // ---------------------------------------------------------------- a recipe from a website
  /* Websites don't let another web app open their pages, so you copy the page and restje reads what you copied.
     The copied page (html) says more than the plain text: which words are a title, a list or a step. */
  const pasteStatus = (text) => { const el = $('paste-status'); if (el) { el.textContent = T(text); el.scrollIntoView({ block: 'nearest' }); } };
  function takeRecipe(html, text) {
    if (!sheet || sheet.name !== 'import') return;
    const plain = (text || '').trim();
    if (!plain && !html) { pasteStatus('Er is nog niets gekopieerd.'); return; }
    if (/^https?:\/\/\S+$/.test(plain)) { sheet.source = plain; pasteStatus('De link is bewaard. restje kan de pagina zelf niet openen: kopieer nu ook de tekst van het recept en plak die.'); return; }
    let r = null;
    try { r = readRecipe({ html: html || '', text: plain }); } catch (e) { /* same message as no recipe */ }
    if (!r) { pasteStatus('Hier vind ik geen recept in. Kopieer de ingrediënten en de bereiding mee.'); return; }
    const note = [...(r.ingredients.length ? [] : ['Ik vond geen ingrediënten. Vul ze hieronder aan.']), ...(r.steps.length ? [] : ['Ik vond geen bereiding. Vul die hieronder aan.']), ...(r.serves ? [] : ['Het aantal personen stond er niet bij.']), 'Kijk even na of alles klopt en bewaar het dan.'];
    openSheet({ name: 'recipe-form', draft: { name: r.name, serves: r.serves || 2, minutes: r.minutes || '', ingredients: r.ingredients.join('\n'), steps: r.steps.join('\n'), source: r.source || sheet.source || '', note } });
  }
  async function pasteRecipe() {
    const failed = 'Plakken lukte niet. Houd je vinger in het vak hieronder en tik op Plak.';
    try {
      if (!navigator.clipboard) throw new Error('clipboard');
      if (!navigator.clipboard.read) { takeRecipe('', await navigator.clipboard.readText()); return; }
      const got = {};
      for (const item of await navigator.clipboard.read()) {
        for (const type of ['text/html', 'text/plain', 'text/uri-list']) if (!got[type] && item.types.includes(type)) got[type] = await (await item.getType(type)).text();
      }
      takeRecipe(got['text/html'], got['text/plain'] || got['text/uri-list']);
    } catch (e) { pasteStatus(failed); }
  }

  // ---------------------------------------------------------------- actions
  function finish(id, eaten) {
    const item = state.items.find((i) => i.id === id);
    if (!item) return;
    const entry = { id: newId(), date: inDays(0), name: item.name, eaten };
    state.items = state.items.filter((i) => i !== item);
    state.log = [...state.log, entry].slice(-600);
    save('items', 'log');
    closeSheet(); render();
    toast(`${item.name} ${T(eaten ? 'is op' : 'is weggegooid')}`, () => { state.items.push(item); state.log = state.log.filter((l) => l !== entry); save('items', 'log'); });
  }
  function buy(names) {
    const have = state.list.map((x) => x.name.toLowerCase());
    const add = names.map((n) => n.trim()).filter((n) => n && !have.includes(n.toLowerCase()));
    state.list = [...add.map((name) => ({ id: newId(), name })), ...state.list];
    save('list');
    return add.length;
  }
  function move(change, text) {
    const item = state.items.find((i) => i.id === sheet.id), old = { ...item };
    Object.assign(item, change);
    save('items'); closeSheet(); render();
    toast(`${item.name} ${T(text)}`, () => { Object.assign(item, old); save('items'); });
  }
  const itemForm = (name = '') => ({ name: 'item-form', draft: { name, amount: '', ...defaultsFor(name) } });
  async function exportData() {
    const data = JSON.stringify({ app: 'restje', version: 1, made: new Date().toISOString(), items: state.items, recipes: state.recipes, list: state.list, log: state.log, eans: state.eans }, null, 1);
    const file = new File([data], `restje-${inDays(0)}.json`, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { /* closed */ } return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function importData(file) {
    try {
      const d = JSON.parse(await file.text()), arr = Array.isArray;
      const dateOk = (s) => /^\d{4}-\d\d-\d\d$/.test(s);
      if (d.app !== 'restje' || ![d.items, d.recipes, d.list, d.log].every(arr)
        || !d.items.every((i) => i.id && i.name && dateOk(i.date) && PLACES.some((p) => p[0] === i.place) && ['tht', 'tgt', 'rest'].includes(i.kind))
        || !d.recipes.every((r) => r.id && (STARTERS.some((s) => s.id === r.starter) || (r.name && r.serves > 0 && arr(r.ingredients) && arr(r.steps))))
        || !d.list.every((x) => x.id && x.name) || !d.log.every((l) => dateOk(l.date))
        || (d.eans && (arr(d.eans) || typeof d.eans !== 'object' || !Object.values(d.eans).every((x) => x && typeof x.name === 'string')))) throw new Error('format');
      for (const k of ['items', 'recipes', 'list', 'log']) state[k] = d[k];
      state.eans = d.eans || {};
      save('items', 'recipes', 'list', 'log', 'eans'); render(); toast(T('Alles is teruggezet.'));
    } catch (e) { toast(T('Dit is geen reservekopie van restje.')); }
  }

  const ACTIONS = {
    tab: (el) => showTab(el.dataset.nav), recipes: () => showTab('recipes'), close: closeSheet,
    undo() { if (undo) undo(); undo = null; $('toast').classList.remove('open'); render(); },
    add() { openSheet(tab === 'recipes' ? { name: 'recipe-form', draft: { name: '', serves: 2, minutes: '', ingredients: '', steps: '', source: '' } } : itemForm()); },
    item: (el) => openSheet({ name: 'item', id: el.dataset.id }),
    recipe: (el) => openSheet({ name: 'recipe', id: el.dataset.id }),
    'show-off'() { state.place = sorted().find(isOff).place; showTab('stock'); },
    place(el) { state.place = el.dataset.v; render(); },
    eaten: (el) => finish(el.dataset.id, true), tossed: (el) => finish(el.dataset.id, false),
    freeze: () => move({ place: 'freezer', date: inDays(90), kind: 'tht' }, 'in de vriezer gezet'),
    thaw: () => move({ place: 'fridge', date: inDays(1), kind: 'rest' }, 'ontdooit. Eet het morgen op.'),
    remove() {
      const item = state.items.find((i) => i.id === sheet.id);
      state.items = state.items.filter((i) => i !== item);
      save('items'); closeSheet(); render();
      toast(`${item.name} ${T('is verwijderd')}`, () => { state.items.push(item); save('items'); });
    },
    'edit-item'() { const i = state.items.find((x) => x.id === sheet.id); openSheet({ name: 'item-form', id: i.id, draft: { ...i, touched: true } }); },
    'import-recipe': () => openSheet({ name: 'import' }), paste: pasteRecipe, 'read-paste': () => takeRecipe('', $('paste').value),
    scan: openScan,
    photo: () => $('photo').click(),
    ean() { const v = $('ean').value.replace(/\D/g, ''), code = v.length === 12 ? `0${v}` : v; if (readEAN.valid(code)) { $('ean').blur(); found(code); } else scanStatus('Dat nummer klopt niet. Kijk het nog eens na.'); },
    torch(el) { const on = el.getAttribute('aria-pressed') !== 'true'; if (camera) camera.stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }).then(() => el.setAttribute('aria-pressed', on)).catch(() => { el.hidden = true; }); },
    'demo-scan'() { showProduct('4006381333931', { name: state.lang === 'en' ? 'Semi-skimmed milk' : 'Halfvolle melk', amount: '1 l' }, 'Gevonden bij Open Food Facts. Klopt de naam niet, pas hem dan aan.'); },
    quick(el) { sheet.draft.name = el.dataset.v; $('f-name').value = el.dataset.v; autofill(); },
    'f-place'(el) { const d = sheet.draft; d.place = el.dataset.v; d.placed = true; if (sheet.id || d.touched) drawRest(); else autofill(); },
    'f-days'(el) { Object.assign(sheet.draft, { date: inDays(+el.dataset.v), touched: true }); drawRest(); },
    'f-kind'(el) { Object.assign(sheet.draft, { kind: el.dataset.v, kinded: true }); drawRest(); },
    'save-item'() {
      const d = sheet.draft, name = d.name.trim();
      if (!name) { toast(T('Vul eerst een naam in.')); $('f-name').focus(); return; }
      if (!/^\d{4}-\d\d-\d\d$/.test(d.date)) { toast(T('Kies een datum.')); return; }
      const item = { id: sheet.id || newId(), name: cap(name), amount: d.amount.trim(), place: d.place, date: d.date, kind: d.kind, added: d.added || inDays(0), ...(d.food && { food: d.food }), ...(d.ean && { ean: d.ean }) };
      if (item.ean) { state.eans[eanKey(item.ean)] = { name: item.name, amount: item.amount, ...(d.food && { food: d.food }), ...(d.keep && { keep: d.keep }) }; save('eans'); }
      state.items = [...state.items.filter((i) => i.id !== item.id), item];
      state.place = item.place;
      save('items'); closeSheet(); render();
      if (d.ean && !sheet) toast(`${item.name} ${T('is bewaard')}`, () => openScan(), T('Scan volgende')); else toast(`${item.name} ${T('is bewaard')}`);
    },
    serves(el) { const r = recipes().find((x) => x.id === sheet.id); sheet.serves = Math.min(20, Math.max(1, (sheet.serves || r.serves) + +el.dataset.v)); const top = $('sheet-body').scrollTop; drawSheet(); $('sheet-body').scrollTop = top; $('sheet-body').querySelector(`[data-action="serves"][data-v="${el.dataset.v}"]`).focus({ preventScroll: true }); },
    'buy-missing'() {
      const r = recipes().find((x) => x.id === sheet.id), n = buy(match(r).missing.map((l) => (/^\S+ (el|tl|eetlepels?|theelepels?|tbsp|tsp)\b/i.test(l) ? cap(splitLine(l).name) : scaleLine(l, (sheet.serves || r.serves) / r.serves)))); // nobody buys a spoonful
      closeSheet(); render(); toast(n ? `${n} ${T('op de lijst gezet')}` : T('Stond al op de lijst'));
    },
    cooked() {
      const used = match(recipes().find((x) => x.id === sheet.id)).used.map((i) => i.id);
      if (used.length) openSheet({ name: 'cooked', items: used, gone: [] }); else { closeSheet(); toast(T('Smakelijk eten!')); }
    },
    gone(el) { const id = el.dataset.id; sheet.gone = sheet.gone.includes(id) ? sheet.gone.filter((x) => x !== id) : [...sheet.gone, id]; drawSheet(); },
    'cooked-done'() {
      const items = state.items, log = state.log, gone = items.filter((i) => sheet.gone.includes(i.id));
      state.items = items.filter((i) => !gone.includes(i));
      state.log = [...log, ...gone.map((i) => ({ id: newId(), date: inDays(0), name: i.name, eaten: true }))].slice(-600);
      save('items', 'log'); closeSheet(); render();
      toast(T('Smakelijk eten!'), gone.length ? () => { state.items = items; state.log = log; save('items', 'log'); } : null);
    },
    'edit-recipe'() { const r = recipes().find((x) => x.id === sheet.id); openSheet({ name: 'recipe-form', id: r.id, draft: { ...r, minutes: r.minutes || '', ingredients: r.ingredients.join('\n'), steps: r.steps.join('\n') } }); },
    'save-recipe'() {
      const d = sheet.draft, lines = (s) => s.split('\n').map((l) => l.trim().replace(/^[-•*]\s*/, '')).filter(Boolean);
      const r = { id: sheet.id || newId(), name: d.name.trim(), serves: Math.min(20, Math.max(1, parseInt(d.serves, 10) || 2)), minutes: parseInt(d.minutes, 10) || 0, ingredients: lines(d.ingredients), steps: lines(d.steps), ...(/^https?:\/\/\S+$/.test((d.source || '').trim()) && { source: d.source.trim() }) };
      if (!r.name || !r.ingredients.length) { toast(T('Vul een naam en ingrediënten in.')); return; }
      state.recipes = sheet.id ? state.recipes.map((x) => (x.id === r.id ? r : x)) : [r, ...state.recipes];
      save('recipes'); closeSheet(); render(); toast(`${r.name} ${T('is bewaard')}`);
    },
    'delete-recipe'() {
      const old = state.recipes, name = recipes().find((x) => x.id === sheet.id).name;
      state.recipes = old.filter((r) => r.id !== sheet.id);
      save('recipes'); closeSheet(); render(); toast(`${name} ${T('is verwijderd')}`, () => { state.recipes = old; save('recipes'); });
    },
    buy() { const el = $('buy'); if (!el.value.trim()) { el.focus(); return; } const n = buy([el.value]); el.value = ''; render(); $('buy').value = ''; $('buy').focus(); if (!n) toast(T('Stond al op de lijst')); },
    tick(el) { const x = state.list.find((i) => i.id === el.dataset.id); x.done = !x.done; save('list'); render(); document.querySelector(`[data-action="tick"][data-id="${CSS.escape(x.id)}"]`).focus({ preventScroll: true }); },
    'put-away'() {
      const items = state.items, list = state.list, done = list.filter((x) => x.done);
      state.items = [...items, ...done.map((x) => { const { amount, name } = splitLine(x.name); return { id: newId(), name: cap(name), amount, added: inDays(0), ...defaultsFor(name) }; })];
      state.list = list.filter((x) => !x.done);
      save('items', 'list'); render(); toast(`${done.length} ${T('in huis gezet')}`, () => { state.items = items; state.list = list; save('items', 'list'); });
    },
    theme(el) { state.theme = el.dataset.v; save('theme'); applyTheme(); render(); },
    lang(el) { state.lang = el.dataset.v; save('lang'); build(); render(); },
    export: exportData, import: () => $('file').click(),
  };
  document.addEventListener('click', (e) => { const el = e.target.closest('[data-action]'); if (el && ACTIONS[el.dataset.action]) ACTIONS[el.dataset.action](el); });
  document.addEventListener('input', (e) => {
    const { id, value } = e.target;
    if (id === 'search') { state.search = value; $('results').innerHTML = recipeResults(); drawn['tab-recipes'] = null; return; }
    if (!sheet || !sheet.draft || !id.startsWith('f-')) return;
    sheet.draft[id.slice(2)] = value;
    if (sheet.name === 'item-form' && id === 'f-name') autofill();
    if (id === 'f-date') { sheet.draft.touched = true; }
  });
  document.addEventListener('paste', (e) => {
    if (e.target.id !== 'paste' || !e.clipboardData) return;
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    e.target.value = text;
    takeRecipe(e.clipboardData.getData('text/html'), text);
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'file' && e.target.files[0]) { importData(e.target.files[0]); e.target.value = ''; }
    if (e.target.id === 'photo' && e.target.files[0]) { readPhoto(e.target.files[0]); e.target.value = ''; } });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'Enter' && e.target.id === 'buy') ACTIONS.buy();
    else if (e.key === 'Enter' && e.target.id === 'ean') ACTIONS.ean();
    else if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); // puts the keyboard away
  });
  // iOS can leave the page shifted up after the keyboard closes.
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input, textarea')) window.scrollTo(0, 0); }, 50));
  const wake = () => { if (!document.hidden && !(sheet && sheet.draft)) render(); }; // a new day
  document.addEventListener('visibilitychange', wake);
  // The camera goes off when you leave the app, and on again when you come back to the scan screen.
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopCamera(); else if (sheet && sheet.name === 'scan' && !$('camera').hidden) startCamera(); });
  setInterval(wake, 10 * 60 * 1000);
  window.addEventListener('resize', fitScreen);
  window.addEventListener('pageshow', fitScreen);
  for (const ms of [300, 1200]) setTimeout(fitScreen, ms); // iOS settles the size shortly after launch
  systemDark.addEventListener('change', applyTheme);
  if (DEMO) new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ---------------------------------------------------------------- start
  function start(hot) {
    if (!state.recipes) { state.recipes = STARTERS.map((s) => ({ id: s.id, starter: s.id })); save('recipes'); }
    if (DEMO && !state.items) {
      const add = (name, amount, place, days, kind) => ({ id: newId(), name, amount, place, date: inDays(days), kind, added: inDays(-2) });
      state.items = [add('Spinazie', '200 g', 'fridge', 0, 'tht'), add('Zalmfilet', '2 stuks', 'fridge', 1, 'tgt'), add('Restje curry', '1 bakje', 'fridge', 1, 'rest'), add('Tomaten', '5 stuks', 'fridge', 4, 'tht'), add('Melk', '1 liter', 'fridge', 5, 'tht'), add('Paprika', '1 stuk', 'fridge', 6, 'tht'), add('Kaas', '300 g', 'fridge', 12, 'tht'), add('Eieren', '6 stuks', 'fridge', 16, 'tht'),
        add('Bananen', '3 stuks', 'pantry', 3, 'tht'), add('Uien', '4 stuks', 'pantry', 24, 'tht'), add('Aardappels', '1 kg', 'pantry', 18, 'tht'), add('Pasta', '500 g', 'pantry', 300, 'tht'), add('Brood', 'half', 'freezer', 40, 'tht'), add('Kipfilet', '300 g', 'freezer', 75, 'tht')];
      state.log = [...Array(12)].map((_, i) => ({ id: newId(), date: inDays(0), name: '', eaten: i !== 0 }));
      state.list = ['Yoghurt', '1 citroen', 'Koffie'].map((name) => ({ id: newId(), name }));
      save('items', 'log', 'list');
    }
    state.items ||= []; state.list ||= []; state.log ||= [];
    if (hot && TAB[hot.tab]) tab = hot.tab;
    applyTheme(); build(); render();
    if (hot && hot.sheet && SHEETS[hot.sheet.name]) { if (hot.sheet.name === 'scan') openScan(); else openSheet(hot.sheet); }
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ tab, sheet }));
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);

  if (!DEMO) {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
})();
