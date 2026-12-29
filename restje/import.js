/* restje: turns something copied from a website into a recipe.
   readRecipe({ html, text }) gives { name, serves, minutes, ingredients, steps, source }, or null if there is no
   recipe in it. Only text is taken from the page; nothing is loaded or run. */
const readRecipe = (() => {
  const UNIT = '(?:kg|kilo|gr?|gram|grams|mg|ml|cl|dl|l|liter|litre|el|eetlepels?|tl|theelepels?|kl|tbsps?|tablespoons?|tsps?|teaspoons?|cups?|oz|ounces?|lbs?|pounds?|stuks?|st|blik(?:ken|jes?)?|pak(?:ken|jes?)?|zak(?:ken|jes?)?|pot(?:ten|jes?)?|bak(?:ken|jes?)?|bos(?:jes?)?|teen(?:tjes?)?|tenen|teentjes|cloves?|snee(?:tjes?)?|sneden|slices?|plak(?:ken|jes?)?|tins?|cans?|takjes?|sprigs?|handje|handjes|handvol|handful|snufjes?|pinch|scheut(?:je)?|stengels?|blaadjes|krop|struik|stronk|cm)';
  const NUM = '(?:(?:ca\\.?|circa|ongeveer|about|±|~)\\s*)?(?:\\d+(?:[.,/]\\d+)?(?:\\s+\\d+/\\d+|\\s*[½¼¾])?|[½¼¾])(?:\\s*(?:-|–|à|tot|to|x|×)\\s*\\d+(?:[.,]\\d+)?)?';
  const re = (s) => new RegExp(s, 'i');
  const AMOUNT = re(`^${NUM}(?:\\s*${UNIT})?\\.?$`), STARTS = re(`^(?:${NUM}(?:\\s|${UNIT}\\b)|(?:snuf|scheut|handvol|handje|beetje|klont|pinch|handful|splash)\\w*\\s|(?:een|a|an)\\s\\w+)`);
  const TRAILS = re(`^([^\\d]{2,60}?)\\s*[:–,-]?\\s+(${NUM}\\s*${UNIT}\\.?)$`);

  const ING = /^(?:de |je |alle )?(?:ingredi[eë]nten(?:lijst)?|ingredients)(?:\s*[:(].{0,60}|\s+(?:voor|for)\s.{1,50})?$/i;
  const NEED = /^(?:benodigdheden|(?:wat|dit) heb je nodig.{0,30}|what you(?:'|’)?ll need|you will need|boodschappen(?:lijst(?:je)?)?)\s*:?$/i;
  const METHOD = /^(?:(?:de )?bereiding(?:swijze|sstappen)?|bereiden|aan de slag|werkwijze|instructies|(?:de )?stappen(?:plan)?|(?:zo|hoe) (?:maak|bereid) je .{1,50}|zo maak je het|(?:preparation )?method|instructions|directions|preparation|steps|how to make .{1,50})\s*:?\??$/i;
  const STOP = /^(?:voedingswaarden?|nutrition|voeding per|reacties|comments?\b|reviews?\b|beoordel|waardeer|(?:\w+ ?)?tips?$|goes well|notes?\b|notities|opmerking|gerelateerd|related|meer (?:recepten|lekkers|van)|andere recepten|ook (?:lekker|te zien|leuk|interessant)|dit vind je|misschien|you (?:may|might)|more (?:recipes|like)|bekijk ook|lees ook|ontdek|lekker van|deel (?:dit recept|dit artikel|via|op (?:facebook|whatsapp|pinterest|insta|x\b))|share|nieuwsbrief|newsletter|schrijf je|volg (?:ons|mij)|reageer|(?:geef|plaats|laat) (?:een|je) reactie|leave a|over (?:de |deze )?(?:auteur|schrijver|mij|ons)|about (?:the author|us|me)|keuken(?:spullen|gerei|apparatuur)|equipment|materiaal|materialen|bewaar(?:advies|tip)|trefwoorden|keywords?|tags?\b|categorie|course\b|cuisine\b|video|copyright|©|privacy|cookie|recept door|recipe by|bron:|did you make|heb je dit)/i;
  const JUNK = /^(?:print(?:en)?|bewaar(?:en)?|save|opslaan|kopieer|copy|delen|share|pin(?:nen)?|menu|zoeken?|search|home|inloggen|log ?in|jump to.*|ga naar (?:het )?recept.*|naar (?:het )?recept|advertentie|advertisement|ad|voeg (?:alles )?toe(?: aan .*)?|zet op (?:je |de |mijn )?(?:lijst|boodschappen).*|in winkelmand.*|bestel(?:len)?|bestel (?:de|je|alle) (?:ingr|boods|prod).*|kies (?:je |een )?(?:winkel|supermarkt|aantal).*|aantal personen.*|\(?op basis van.*|porties|personen|servings?|serves.*|metric|us customary|(?:\d+(?:\/\d+)?x\s*){1,4}|kookstand.*|cook mode.*|prevent your screen.*|houd (?:je )?scherm.*|scherm aan.*|foto(?:'s|: .*|graf.*)?|volgende|vorige|next|previous|[-+−–]|minder|meer|stap|step|☆.*|★.*|\d+ ?(?:st(?:er|ar)s?|reacties|comments|reviews|kcal).*)$/i;
  const SUB = /^(?:voor (?:de|het|een|bij|erbij|op)|for the|verder|extra|ook nodig|optioneel|optional|garnering|topping|to serve|om te serveren)\b[^\d,]{0,40}$/i;

  const clean = (s) => String(s ?? '').replace(/[\u00ad\u200b-\u200f\ufeff]/g, '').replace(/⁄/g, '/').replace(/(\d)?([⅓⅔⅛⅜⅝⅞⅕⅖])/g, (_, n, f) => `${n ? `${n} ` : ''}${{ '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅕': '1/5', '⅖': '2/5' }[f]}`)
    .replace(/\s+/g, ' ').replace(/^[\s▢☐□○●•◦▪·*✓✔–—-]+(?=[^\s])/, '').trim();
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const unique = (list) => { const seen = new Set(); return list.filter((x) => { const k = x.toLowerCase(); return !seen.has(k) && seen.add(k); }); };

  // ---------- from a page to lines
  const BLOCK = /^(?:ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DD|DIV|DL|DT|FIGCAPTION|FIGURE|FOOTER|FORM|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|SECTION|TABLE|TBODY|TR|UL|LABEL|BUTTON)$/;
  function linesFromHTML(doc) {
    const out = [];
    let buf = '';
    const flush = (kind) => { const t = clean(buf); buf = ''; if (t) out.push({ t, kind }); };
    const walk = (node, kind) => {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { buf += n.nodeValue; continue; }
        if (n.nodeType !== 1 || /^(?:SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|SELECT|TEXTAREA|IFRAME|HEAD|INPUT)$/i.test(n.tagName)) continue;
        const tag = n.tagName;
        if (tag === 'BR') { flush(kind); continue; }
        if (!BLOCK.test(tag)) { buf += tag === 'TD' || tag === 'TH' || tag === 'SPAN' ? ' ' : ''; walk(n, kind); if (tag === 'TD' || tag === 'TH' || tag === 'SPAN') buf += ' '; continue; }
        flush(kind);
        if ((tag === 'LI' || tag === 'TR') && !n.querySelector('li, tr, h1, h2, h3')) {
          // one point in a list is one line, also when the amount and the name have their own boxes
          const parts = [];
          const gather = (x) => { for (const c of x.childNodes) { if (c.nodeType === 3) parts.push(c.nodeValue); else if (c.nodeType === 1 && !/^(?:SCRIPT|STYLE|SVG|BUTTON|INPUT|NOSCRIPT)$/i.test(c.tagName)) { const gap = BLOCK.test(c.tagName) || /^(?:SPAN|TD|TH|BR)$/.test(c.tagName) ? ' ' : ''; parts.push(gap); gather(c); parts.push(gap); } } };
          gather(n);
          buf = parts.join('').replace(/\s+([,.;:)])/g, '$1'); flush('li');
        } else { const k = /^H[1-6]$/.test(tag) ? tag.toLowerCase() : ''; walk(n, k); flush(k); }
      }
    };
    walk(doc.body || doc, '');
    flush('');
    return out;
  }

  // ---------- the recipe that many sites put in the page for search engines
  const minutesISO = (s) => { const m = String(s || '').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/); return m ? (m[1] || 0) * 1440 + (m[2] || 0) * 60 + +(m[3] || 0) : 0; };
  function fromData(doc, raw) {
    const plain = (s) => clean(new DOMParser().parseFromString(String(s ?? ''), 'text/html').body.textContent);
    const texts = [...(doc ? doc.querySelectorAll('script[type="application/ld+json"]') : [])].map((s) => s.textContent);
    if (/^\s*[[{]/.test(raw)) texts.push(raw);
    for (const t of texts) {
      let j;
      try { j = JSON.parse(t); } catch (e) { continue; }
      const queue = [j];
      for (let i = 0; i < queue.length && i < 500; i++) {
        const x = queue[i];
        if (Array.isArray(x)) { queue.push(...x); continue; }
        if (!x || typeof x !== 'object') continue;
        if (![].concat(x['@type']).includes('Recipe')) { queue.push(...[].concat(x['@graph'] || [], x.mainEntity || [])); continue; }
        const steps = [];
        const add = (s) => { if (Array.isArray(s)) s.forEach(add); else if (typeof s === 'string') steps.push(...s.split(/<\/(?:p|li)>|<br\s*\/?>|\n/i).map(plain)); else if (s && s.itemListElement) add(s.itemListElement); else if (s) steps.push(plain(s.text || s.name)); };
        add(x.recipeInstructions);
        const url = typeof x.url === 'string' ? x.url : typeof x.mainEntityOfPage === 'string' ? x.mainEntityOfPage : '';
        return { name: plain(x.name), serves: +(String([].concat(x.recipeYield)[0] ?? '').match(/\d+/) || [0])[0], minutes: minutesISO(x.totalTime) || minutesISO(x.prepTime) + minutesISO(x.cookTime), ingredients: tidyIngredients([].concat(x.recipeIngredient || x.ingredients || []).map((s) => ({ t: plain(s) }))), steps: tidySteps(steps.map((s) => ({ t: s }))), source: url };
      }
    }
    return null;
  }

  // ---------- from lines to a recipe
  const isAmount = (t) => AMOUNT.test(t), isHead = (t) => ING.test(t) || METHOD.test(t) || NEED.test(t);
  const sentence = (t) => t.length > 45 || (t.length > 18 && /[.!]$/.test(t));

  function tidyIngredients(lines) {
    const list = lines.map((l) => l.t).filter((t) => t && !JUNK.test(t) && !/^https?:/.test(t));
    const out = [], first = list.findIndex(isAmount), nameFirst = first > 0 && list.filter(isAmount).length > 1 && !STARTS.test(list[0]) && !SUB.test(list[first - 1]) && !/:$/.test(list[first - 1]) && isAmount(list.at(-1));
    for (let i = 0; i < list.length; i++) {
      let t = list[i];
      const next = list[i + 1];
      if (nameFirst) { if (isAmount(t)) continue; if (next && isAmount(next)) t = `${next} ${t}`; } else if (isAmount(t)) {
        if (!next || isAmount(next)) continue; // an amount that lost its name
        t = `${t} ${next}`; i++;
      }
      if (/:$/.test(t) || SUB.test(t) || t.length > 140) continue; // 'Voor de saus:' is not something you buy
      const m = t.match(TRAILS) || t.match(/^([^\d(]{2,40}?)\s+(\d{1,2}|[½¼¾])$/);
      out.push(m && !STARTS.test(t) ? `${m[2]} ${m[1].charAt(0).toLowerCase()}${m[1].slice(1)}` : t);
    }
    return unique(out).slice(0, 60);
  }
  function tidySteps(lines) {
    const out = [];
    for (const { t } of lines) {
      const s = clean(t.replace(/^(?:stap|step)\s*\d+\s*[:.)-]?\s*/i, '').replace(/^\d{1,2}\s*[.):]\s*(?=\D)/, '').replace(/^\d{1,2}\s+(?=[A-ZÀ-Ý][a-zà-ÿ])/, ''));
      if (s.length < 9 || JUNK.test(s) || isAmount(s) || /^https?:/.test(s) || /:$/.test(s) && s.length < 50) continue;
      out.push(cap(s));
    }
    let steps = unique(out);
    const ends = (s) => /[.!)]$/.test(s);
    if (steps.filter(ends).length > steps.length / 2) steps = steps.filter((s) => ends(s) || s.length > 18); // loose words from the page around it
    if (steps.length !== 1 || steps[0].length < 220) return steps.slice(0, 40);
    // one block of text: a step for every few sentences
    return (steps[0].match(/[^.!?]+(?:[.!?](?=\d)[^.!?]*)*[.!?]*\s*/g) || steps).reduce((a, s) => { if (a.length && (a.at(-1) + s).length < 170) a[a.length - 1] += s; else a.push(s); return a; }, []).map((s) => s.trim()).filter(Boolean).slice(0, 40);
  }

  const duration = (t) => { const h = t.match(/(\d+(?:[.,]\d+)?)\s*(?:uur|uren|u\b|hours?|hrs?\b|h\b)/i), m = t.match(/(\d+)\s*(?:-\s*\d+\s*)?(?:min\b|minuten|minuut|minutes?|mins\b|m\b)/i); return (h ? parseFloat(h[1].replace(',', '.')) * 60 : 0) + (m ? +m[1] : 0); };
  function findMinutes(lines) {
    const parts = new Map();
    let any = 0;
    for (let i = 0; i < lines.length; i++) {
      let t = lines[i].t;
      if (t.length > 60) continue;
      const min = duration(t);
      if (!min) continue;
      if (!/[a-z]{4,}/i.test(t.replace(/minu\w+|mins?|uur|uren|hours?/gi, '')) && i) t = `${lines[i - 1].t} ${t}`; // the label is often on the line above
      if (/tota(?:l|al|le)/i.test(t)) return Math.round(min);
      const label = (t.match(/voorbereid|prep|oven|kook|cook|bak|bereid|wacht|rust|marin|koel/i) || [''])[0].toLowerCase();
      if (/wacht|rust|marin|koel/.test(label)) continue;
      if (label && !parts.has(label)) parts.set(label, min);
      any ||= min;
    }
    return Math.round([...parts.values()].reduce((a, b) => a + b, 0) || any);
  }
  function findServes(lines) {
    for (let i = 0; i < lines.length; i++) {
      const t = lines[i].t;
      if (t.length > 90) continue;
      const m = t.match(/(\d{1,2})\s*(?:[-–à]\s*\d+\s*)?(?:personen|persoon|pers\b|porties|portions?|servings?|people|eters)/i) || t.match(/\bvoor (\d{1,2}) stuks/i) || t.match(/(?:serves|servings|porties|personen|yields?|makes)\s*:?\s*(\d{1,2})\b/i);
      if (m && +m[1]) return +m[1];
      const sign = (l) => /^[-+−–]$/.test(l.t); // the buttons of a counter
      if (/^(?:aantal )?(?:personen|porties|servings|serves|yield)\s*:?$/i.test(t)) { const near = [lines.slice(Math.max(0, i - 3), i).reverse(), lines.slice(i + 1, i + 4)].map((l) => (l.find((x) => !sign(x)) || { t: '' }).t).find((x) => /^\d{1,2}$/.test(x)); if (near) return +near; }
    }
    return 0;
  }
  function findName(lines, until) {
    const h1 = lines.find((l) => l.kind === 'h1' && l.t.length > 2 && !isHead(l.t));
    if (h1) return h1.t;
    const before = lines.slice(0, until), ok = before.map((l, i) => ({ ...l, i })).filter(({ t }) => t.length > 3 && t.length <= 80 && /[a-zà-ÿ]{3}/i.test(t) && !JUNK.test(t) && !STOP.test(t) && !isHead(t) && !isAmount(t) && !duration(t) && !/[.!:]$|https?:|kcal|\bpersonen\b|^(?:door|by|van) |^\d+ (?:g|ml)\b|^(?:hoofd|bij|voor|na)gerecht$|^(?:recepten|recipes|lunch|diner|dessert)$/i.test(t));
    if (!ok.length) return '';
    const score = (l) => (/^h[2-3]$/.test(l.kind) ? 4 : 0) + (before.filter((x) => x.t === l.t).length > 1 ? 3 : 0) + (lines.slice(l.i + 1, l.i + 3).some((x) => sentence(x.t)) ? 3 : 0) + (l.t.includes(' ') ? 1 : 0) + (l.i === 0 ? 2 : 0) - (l.kind === 'li' ? 3 : 0);
    return ok.reduce((a, b) => (score(b) > score(a) ? b : a)).t;
  }

  function fromLines(lines) {
    const hasIng = lines.some((l) => ING.test(l.t));
    // a tip between two steps is left out; a heading like 'Reacties' ends the recipe
    const type = lines.map(({ t }) => (/^(?:\w+ ?)?tips?\s*:\s*\S/i.test(t) ? 'skip' : ING.test(t) ? 'ing' : METHOD.test(t) ? 'method' : NEED.test(t) ? (hasIng ? 'stop' : 'ing') : t.length < 60 && !/\.$/.test(t) && STOP.test(t) ? 'stop' : ''));
    const sections = [];
    type.forEach((k, i) => {
      if (k !== 'ing' && k !== 'method') return;
      let end = i + 1;
      while (end < lines.length && (!type[end] || type[end] === 'skip')) end++;
      sections.push({ k, i, body: lines.slice(i + 1, end).filter((l, n) => type[i + 1 + n] !== 'skip') });
    });
    let ing = null, method = null, at = lines.length;
    for (const s of sections) {
      if (s.k === 'ing') {
        // without a heading above it, the method starts at the first real sentence after the ingredients
        const cut = s.body.findIndex((l, n) => n > 1 && l.t.length > 60 && /[.!]$/.test(l.t) && !STARTS.test(l.t));
        const list = tidyIngredients(cut < 0 ? s.body : s.body.slice(0, cut)), good = list.filter((t) => STARTS.test(t)).length * 2 + list.length;
        if (list.length && (!ing || good > ing.good)) { ing = { list, good, i: s.i, body: s.body, rest: cut < 0 ? [] : s.body.slice(cut) }; }
        at = Math.min(at, s.i);
      } else {
        const list = tidySteps(s.body), good = list.filter(sentence).length * 2 + (list.length ? 1 : 0);
        if (good > 1 && (!method || good > method.good)) method = { list, good, i: s.i };
      }
    }
    if (!ing) { // no heading: the longest run of lines that start with an amount
      let best = [0, 0], from = -1;
      for (let i = 0; i <= lines.length; i++) {
        const hit = i < lines.length && STARTS.test(lines[i].t) && lines[i].t.length < 90 && !/personen|servings|kcal|\bmin/i.test(lines[i].t);
        if (hit && from < 0) from = i;
        if (!hit && from >= 0) { if (i - from > best[1] - best[0]) best = [from, i]; from = -1; }
      }
      for (let n = 0; n < 6 && best[1] < lines.length && best[1] - best[0] > 1 && !type[best[1]] && /^[^\d.!?:]{3,40}$/.test(lines[best[1]].t); n++) best[1]++; // 'zout' at the end
      if (best[1] - best[0] > 1) { at = best[0]; ing = { list: tidyIngredients(lines.slice(...best)), body: [], i: best[0], rest: lines.slice(best[1]) }; }
    }
    if (!method && ing && ing.rest.length) {
      const end = ing.rest.findIndex((l) => STOP.test(l.t));
      const list = tidySteps((end < 0 ? ing.rest : ing.rest.slice(0, end)).filter((l) => sentence(l.t)));
      if (list.length) method = { list, i: ing.i };
    }
    if (!ing && !method) return null;
    const until = Math.min(at, method ? method.i : at) || Math.max(at, method ? method.i : 0);
    const short = lines.filter((l) => !(method && method.list.includes(cap(l.t))));
    const link = lines.map((l) => (l.t.match(/^https?:\/\/\S+$/) || [''])[0]).find(Boolean) || '';
    return { name: findName(lines, until), serves: ing && (findServes(lines.slice(ing.i, ing.i + 6))) || findServes(short), minutes: findMinutes(short), ingredients: ing ? ing.list : [], steps: method ? method.list : [], source: link };
  }

  return ({ html = '', text = '' }) => {
    html = html.slice(0, 3e6); text = text.slice(0, 5e5);
    if (!html && /<(?:html|body|script|li|p)\b[^>]*>/i.test(text)) { html = text; text = ''; }
    const doc = html ? new DOMParser().parseFromString(html, 'text/html') : null;
    const lines = (s) => s.split(/\r?\n/).map((l) => ({ t: clean(l), kind: '' })).filter((l) => l.t);
    const size = (r) => (r ? Math.min(r.ingredients.length, 30) + (r.steps.length ? 8 : 0) + (r.name ? 2 : 0) : 0);
    let r = fromData(doc, text);
    if (size(r) < 5) r = [doc && fromLines(linesFromHTML(doc)), text && fromLines(lines(text))].reduce((a, b) => (size(b) > size(a) ? b : a), r);
    if (!r || !r.ingredients.length && !r.steps.length) return null;
    return { name: cap(clean(r.name)).slice(0, 80), serves: r.serves >= 1 && r.serves <= 20 ? r.serves : 0, minutes: r.minutes > 0 && r.minutes < 3000 ? r.minutes : 0, ingredients: r.ingredients, steps: r.steps, source: /^https?:\/\//.test(r.source) ? r.source : '' };
  };
})();
