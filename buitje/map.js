/* buitje: the Kaart tab. Rain, snow or wind on a map, now and up to one hour ahead.
   Rain: KNMI's radar forecast (pySTEPS), as pictures from KNMI's open map service. That service allows one
   picture per second and has a quota that everyone shares, so there is one picture per 10 minutes for the whole country.
   Snow and wind: the weather model per quarter of an hour, through Open-Meteo, for a grid of points.
   Base map: BRT Achtergrondkaart from Kadaster, through PDOK. */
// eslint-disable-next-line no-unused-vars
function buitjeMap(root, { lang, icons, knownPlace, savePlace, chosenPlace, demo }) {
  const L = (nl, en) => (lang === 'en' ? en : nl);
  const STEP = 10, STEPS = 6, MIN = 60000; // the slider: every 10 minutes, up to an hour
  const WMS = 'https://anonymous.api.dataplatform.knmi.nl/wms/adaguc-server?DATASET=radar_forecast_2.0a&SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=precipitation_nowcast&STYLES=rainrate-blue-to-purple/nearest&CRS=EPSG:3857&FORMAT=image/png&TRANSPARENT=TRUE';
  const TILES = 'https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/grijs/EPSG:3857/';

  // ---------------------------------------------------------------- positions: x and y run from 0 to 1 over the whole world (Web Mercator)
  const lonX = (lon) => (lon + 180) / 360;
  const latY = (lat) => { const s = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
  const yLat = (y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI;
  const AREA = { west: 2, east: 8.4, south: 50.1, north: 54.1 }; // what the weather is drawn for
  const BOX = { x: lonX(AREA.west), y: latY(AREA.north), w: lonX(AREA.east) - lonX(AREA.west), h: latY(AREA.south) - latY(AREA.north) };
  const HOLLAND = { lat: 52.15, lon: 5.3 };
  const inside = (p) => p && p.lat > 50.6 && p.lat < 53.7 && p.lon > 3.1 && p.lon < 7.4;

  // ---------------------------------------------------------------- the page
  const LAYERS = [['rain', 'Regen', 'Rain'], ['snow', 'Sneeuw', 'Snow'], ['wind', 'Wind', 'Wind']];
  const RAIN = [[0, '#99DBFF'], [0.2, '#1EA7F6'], [0.5, '#33B5FF'], [1, '#0A80F5'], [2, '#0063C6'], [5, '#FFCF66'], [10, '#FFA62B'], [20, '#D94D45'], [40, '#B44CF0']]; // mm per hour, KNMI's own colours
  const SNOW = [[0.05, '#C9C2FF'], [0.3, '#A79BFF'], [1, '#7F6BF2'], [2, '#5B3FD0'], [4, '#3A1F9E']]; // cm per hour
  const WIND = [[0, '#CFE6F5'], [12, '#9FD3E8'], [20, '#74C6B4'], [29, '#A9D26B'], [39, '#F2CF4A'], [50, '#F29A3B'], [62, '#E2574C'], [75, '#B23A8E']]; // km/h: Beaufort 0, 3, 4, 5, 6, 7, 8, 9
  const beaufort = (kmh) => [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118].filter((v) => kmh >= v).length;
  const LEGEND = {
    rain: [L('licht', 'light'), ['#99DBFF', '#1EA7F6', '#0A80F5', '#0063C6', '#FFCF66', '#FFA62B', '#D94D45', '#B44CF0'], L('zwaar', 'heavy')],
    snow: [L('weinig', 'little'), SNOW.map((x) => x[1]), L('veel', 'a lot')],
    wind: ['0', WIND.map((x) => x[1]), '9 Bft'],
  };
  let layer = 'rain', step = 0, start = 0, playing = 0, shown = false;
  root.innerHTML = `<div class="segment" role="group" aria-label="${L('Kies wat je op de kaart ziet', 'Choose what to see on the map')}">${LAYERS.map(([id, nl, en]) => `<button type="button" data-layer="${id}">${L(nl, en)}</button>`).join('')}</div>
    <div class="map-card"><div class="map-view" role="img"><div class="map-tiles"></div><img class="map-rain" alt="" hidden><canvas class="map-field" width="96" height="96" hidden></canvas><canvas class="map-arrows" hidden></canvas><i class="map-pin" hidden></i><i class="map-dot" hidden></i></div>
      <div class="map-legend" aria-hidden="true"></div>
      <div class="map-buttons"><button type="button" class="round-button" data-map="in" aria-label="${L('Inzoomen', 'Zoom in')}">${icons.plus}</button><button type="button" class="round-button" data-map="out" aria-label="${L('Uitzoomen', 'Zoom out')}">${icons.minus}</button><button type="button" class="round-button" data-map="here" aria-label="${L('Naar mijn locatie', 'Go to my location')}">${icons.here}</button></div>
      <p class="map-note" role="status" hidden></p><small class="map-source"></small></div>
    <div class="map-time"><button type="button" class="round-button" data-map="play"></button><div class="map-slide"><div class="map-when"><b></b><span></span></div><input type="range" min="0" max="${STEPS}" step="1" value="0" aria-label="${L('Tijd', 'Time')}"><div class="map-ends" aria-hidden="true"><span>${L('Nu', 'Now')}</span><span>+30 min</span><span>+1 ${L('uur', 'hour')}</span></div></div></div>`;
  const q = (s) => root.querySelector(s);
  const view = q('.map-view'), tilesEl = q('.map-tiles'), rainEl = q('.map-rain'), fieldEl = q('.map-field'), arrowsEl = q('.map-arrows'), dotEl = q('.map-dot'), pinEl = q('.map-pin'), noteEl = q('.map-note'), slider = q('input');

  // ---------------------------------------------------------------- moving and zooming
  const at = { x: lonX(HOLLAND.lon), y: latY(HOLLAND.lat), z: 0 }; // the middle of the view; z is set on first show
  const scale = () => 256 * 2 ** at.z;
  const width = () => view.clientWidth, height = () => view.clientHeight;
  const toScreen = (x, y) => [(x - at.x) * scale() + width() / 2, (y - at.y) * scale() + height() / 2];
  const wholeZoom = () => Math.log2(Math.min(width() / (lonX(7.35) - lonX(3.2)), height() / (latY(50.65) - latY(53.65))) / 256);
  function keepInside() {
    at.z = Math.min(12, Math.max(wholeZoom() - 0.4, at.z));
    at.x = Math.min(lonX(7.4), Math.max(lonX(3.1), at.x));
    at.y = Math.min(latY(50.6), Math.max(latY(53.7), at.y));
  }
  function zoomBy(dz, sx = width() / 2, sy = height() / 2) { // around that point on the screen
    const old = scale(), px = at.x + (sx - width() / 2) / old, py = at.y + (sy - height() / 2) / old;
    at.z += dz; at.z = Math.min(12, Math.max(wholeZoom() - 0.4, at.z));
    at.x = px - (sx - width() / 2) / scale(); at.y = py - (sy - height() / 2) / scale();
    keepInside(); draw();
  }
  const fingers = new Map();
  let pinch = 0, lastTap = 0, moved = false;
  const spot = (e) => { const r = view.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); fingers.set(e.pointerId, spot(e)); pinch = 0; if (fingers.size === 1) moved = false; });
  view.addEventListener('pointermove', (e) => {
    const old = fingers.get(e.pointerId);
    if (!old) return;
    const now = spot(e);
    if (Math.abs(now.x - old.x) + Math.abs(now.y - old.y) > 2) moved = true;
    const n = fingers.size;
    fingers.set(e.pointerId, now);
    at.x -= (now.x - old.x) / scale() / n; at.y -= (now.y - old.y) / scale() / n;
    if (n === 2) {
      const [a, b] = [...fingers.values()], far = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch && far > 0) { zoomBy(Math.log2(far / pinch), (a.x + b.x) / 2, (a.y + b.y) / 2); }
      pinch = far;
    }
    keepInside(); draw();
  });
  const lift = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    pinch = 0;
    if (e.type !== 'pointerup' || moved || fingers.size) return;
    if (e.timeStamp - lastTap < 320) { const p = spot(e); zoomBy(1, p.x, p.y); lastTap = 0; } else lastTap = e.timeStamp;
  };
  view.addEventListener('pointerup', lift);
  view.addEventListener('pointercancel', lift);
  view.addEventListener('wheel', (e) => { e.preventDefault(); const p = spot(e); zoomBy(-e.deltaY / 300, p.x, p.y); }, { passive: false });
  // Pulling the map down is not pulling the page down to refresh.
  for (const type of ['touchstart', 'touchmove', 'touchend']) view.addEventListener(type, (e) => e.stopPropagation(), { passive: true });

  // ---------------------------------------------------------------- the base map
  const tiles = new Map();
  function drawTiles() {
    if (demo) { drawOutline(); return; }
    const z = Math.min(13, Math.max(6, Math.round(at.z + 0.35))), n = 2 ** z, size = scale() / n;
    const [left, top] = [at.x - width() / 2 / scale(), at.y - height() / 2 / scale()], right = at.x + width() / 2 / scale(), bottom = at.y + height() / 2 / scale();
    const need = new Set();
    for (let x = Math.floor(left * n); x <= Math.floor(right * n); x++) for (let y = Math.floor(top * n); y <= Math.floor(bottom * n); y++) {
      const key = `${z}/${x}/${y}`;
      need.add(key);
      if (tiles.has(key)) continue;
      const img = new Image(256, 256);
      img.alt = ''; img.draggable = false; img.dataset.z = z; img.style.zIndex = z;
      img.onload = () => { img.classList.add('on'); img.dataset.done = '1'; tidy(); };
      img.onerror = () => { img.dataset.done = '1'; tidy(); };
      img.src = `${TILES}${key}.png`;
      tiles.set(key, img); tilesEl.append(img);
    }
    /** Pictures of another zoom level stay below until the new ones are there. */
    const tidy = () => { const ready = [...need].every((k) => tiles.has(k) && tiles.get(k).dataset.done); for (const [k, img] of tiles) if (!need.has(k) && (ready || +img.dataset.z === z)) { img.remove(); tiles.delete(k); } };
    tidy();
    for (const [k, img] of tiles) {
      const [tz, x, y] = k.split('/').map(Number), m = 2 ** tz, [sx, sy] = toScreen(x / m, y / m), s = scale() / m;
      img.style.transform = `translate(${sx}px,${sy}px) scale(${s / 256 * 1.002})`;
    }
    return size;
  }
  function drawOutline() { // the preview has no internet: only the shape of the country
    if (!tilesEl.firstChild) tilesEl.innerHTML = `<svg class="map-outline" viewBox="0 0 1000 1000" preserveAspectRatio="none">${demo.outline.map((ring) => `<path d="M${ring.map(([lon, lat]) => `${((lonX(lon) - BOX.x) / BOX.w * 1000).toFixed(1)} ${((latY(lat) - BOX.y) / BOX.h * 1000).toFixed(1)}`).join('L')}Z"/>`).join('')}</svg>`;
    cover(tilesEl.firstChild);
  }
  /** Lays something over the area that the weather is drawn for. */
  function cover(el) {
    const [x, y] = toScreen(BOX.x, BOX.y);
    el.style.width = `${BOX.w * scale()}px`; el.style.height = `${BOX.h * scale()}px`; el.style.transform = `translate(${x}px,${y}px)`;
  }

  // ---------------------------------------------------------------- rain: KNMI's pictures, one by one
  const pictures = new Map(); // address → { img, state: 'wait', 'busy', 'ok' or 'failed' }
  const M = 2 * 20037508.342789244, WIDE = 1000, HIGH = Math.round(WIDE * BOX.h / BOX.w);
  const bbox = [BOX.x, BOX.y + BOX.h, BOX.x + BOX.w, BOX.y].map((v, i) => Math.round((i % 2 ? 0.5 - v : v - 0.5) * M)).join(',');
  const timeOf = (k) => start + k * STEP * MIN;
  const rainUrl = (k) => `${WMS}&BBOX=${bbox}&WIDTH=${WIDE}&HEIGHT=${HIGH}&TIME=${new Date(timeOf(k)).toISOString().replace('.000', '')}`;
  let lastAsk = 0, queueTimer = 0, radarDown = false;
  function loadRain() {
    clearTimeout(queueTimer);
    if (!shown || layer !== 'rain' || demo || radarDown) return;
    // The time on the slider comes first, then the rest of the hour.
    const next = [step, ...Array(STEPS + 1).keys()].find((k) => !pictures.has(rainUrl(k)));
    if (next === undefined) return;
    const wait = lastAsk + 1150 - Date.now();
    if (wait > 0) { queueTimer = setTimeout(loadRain, wait); return; }
    lastAsk = Date.now();
    const url = rainUrl(next), pic = { img: new Image(), state: 'busy' };
    pictures.set(url, pic);
    pic.img.onload = () => { pic.state = 'ok'; draw(); };
    pic.img.onerror = () => {
      pic.tries = (pic.tries || 0) + 1;
      if (pic.tries < 3) { setTimeout(() => { lastAsk = Date.now(); pic.img.src = `${url}&again=${pic.tries}`; }, 2500 * pic.tries); return; }
      pic.state = 'failed';
      if (![...pictures.values()].some((p) => p.state === 'ok')) { radarDown = true; controls(); loadGrid(); } // then the weather model has to do
      draw();
    };
    pic.img.src = url;
    queueTimer = setTimeout(loadRain, 1150);
  }

  // ---------------------------------------------------------------- snow and wind (and rain without the radar): a grid from the weather model
  const ROWS = 11, COLS = 11;
  const gridLat = (r) => AREA.south + (AREA.north - AREA.south) * r / (ROWS - 1), gridLon = (c) => AREA.west + (AREA.east - AREA.west) * c / (COLS - 1);
  let grid = null, gridBusy = false, gridFailed = false;
  async function loadGrid() {
    if (demo) { grid = demo.grid(ROWS, COLS, start); draw(); return; }
    if (gridBusy || (grid && Date.now() - grid.at < 15 * MIN)) return;
    gridBusy = true; gridFailed = false; draw();
    try {
      const spots = [...Array(ROWS * COLS).keys()].map((i) => [gridLat(Math.floor(i / COLS)), gridLon(i % COLS)]);
      const params = new URLSearchParams({ latitude: spots.map((p) => p[0].toFixed(2)).join(','), longitude: spots.map((p) => p[1].toFixed(2)).join(','), minutely_15: 'precipitation,snowfall,wind_speed_10m,wind_direction_10m', forecast_minutely_15: '7', timezone: 'GMT' });
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const list = await res.json(), num = (v) => (Number.isFinite(v) ? v : 0);
      if (!Array.isArray(list) || list.length !== spots.length) throw new Error('format');
      const times = list[0].minutely_15.time.map((t) => Date.parse(`${t}Z`));
      grid = {
        at: Date.now(), times,
        frames: times.map((_, i) => ({
          rain: list.map((p) => num(p.minutely_15.precipitation[i]) * 4), snow: list.map((p) => num(p.minutely_15.snowfall[i]) * 4), // per hour
          u: list.map((p) => -num(p.minutely_15.wind_speed_10m[i]) * Math.sin(num(p.minutely_15.wind_direction_10m[i]) * Math.PI / 180)),
          v: list.map((p) => -num(p.minutely_15.wind_speed_10m[i]) * Math.cos(num(p.minutely_15.wind_direction_10m[i]) * Math.PI / 180)),
        })),
      };
    } catch (e) { gridFailed = true; }
    gridBusy = false; draw();
  }
  /** A function that gives the value at a place, for the time on the slider. */
  function sampler(name) {
    const t = timeOf(step), last = grid.times.length - 1;
    let i = grid.times.findIndex((x) => x > t); i = i < 0 ? last : Math.max(1, i);
    const f = Math.min(1, Math.max(0, (t - grid.times[i - 1]) / (grid.times[i] - grid.times[i - 1]))), a = grid.frames[i - 1][name], b = grid.frames[i][name];
    return (lat, lon) => {
      const r = Math.min(ROWS - 1.001, Math.max(0, (lat - AREA.south) / (AREA.north - AREA.south) * (ROWS - 1))), c = Math.min(COLS - 1.001, Math.max(0, (lon - AREA.west) / (AREA.east - AREA.west) * (COLS - 1)));
      const r0 = Math.floor(r), c0 = Math.floor(c), dr = r - r0, dc = c - c0, k = r0 * COLS + c0;
      const mix = (l) => (l[k] * (1 - dc) + l[k + 1] * dc) * (1 - dr) + (l[k + COLS] * (1 - dc) + l[k + COLS + 1] * dc) * dr;
      return mix(a) * (1 - f) + mix(b) * f;
    };
  }
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  let fieldKey = '';
  function drawField(name, scaleOf, least) {
    const key = `${name}${timeOf(step)}${grid.at}`;
    if (key === fieldKey) return;
    fieldKey = key;
    const N = 96, ctx = fieldEl.getContext('2d'), out = ctx.createImageData(N, N), stops = scaleOf.map(([v, c]) => [v, rgb(c)]);
    const get = name === 'wind' ? ((u, v) => (la, lo) => Math.hypot(u(la, lo), v(la, lo)))(sampler('u'), sampler('v')) : sampler(name);
    for (let y = 0; y < N; y++) {
      const lat = yLat(BOX.y + BOX.h * (y + 0.5) / N);
      for (let x = 0; x < N; x++) {
        const value = get(lat, AREA.west + (AREA.east - AREA.west) * (x + 0.5) / N);
        let i = stops.findIndex((s) => s[0] > value); i = i < 0 ? stops.length : i;
        const a = stops[Math.max(0, i - 1)], b = stops[Math.min(stops.length - 1, i)], f = b === a ? 0 : Math.min(1, Math.max(0, (value - a[0]) / (b[0] - a[0])));
        const edge = Math.min(1, Math.min(x, y, N - 1 - x, N - 1 - y) / 10), o = (y * N + x) * 4; // fades out at the sides
        for (let c = 0; c < 3; c++) out.data[o + c] = a[1][c] + (b[1][c] - a[1][c]) * f;
        out.data[o + 3] = 255 * edge * (least ? Math.min(1, Math.max(0, value / least - 0.5)) : 1);
      }
    }
    ctx.putImageData(out, 0, 0);
  }
  /** Arrows that point where the wind blows to, with the force in Beaufort. */
  function drawArrows() {
    const dpr = Math.min(3, window.devicePixelRatio || 1), w = width(), h = height(), ctx = arrowsEl.getContext('2d');
    if (arrowsEl.width !== Math.round(w * dpr) || arrowsEl.height !== Math.round(h * dpr)) { arrowsEl.width = Math.round(w * dpr); arrowsEl.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const gap = 62, u = sampler('u'), v = sampler('v'), s = scale(), ink = getComputedStyle(view).getPropertyValue('--map-ink').trim() || '#0F172A';
    const x0 = -(((at.x * s - w / 2) % gap) + gap) % gap, y0 = -(((at.y * s - h / 2) % gap) + gap) % gap;
    ctx.strokeStyle = ctx.fillStyle = ink; ctx.lineWidth = 2.4; ctx.lineCap = ctx.lineJoin = 'round'; ctx.font = '700 12px "Google Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let sx = x0 + gap / 2; sx < w; sx += gap) for (let sy = y0 + gap / 2; sy < h; sy += gap) {
      const lon = (at.x + (sx - w / 2) / s) * 360 - 180, lat = yLat(at.y + (sy - h / 2) / s);
      if (lon < AREA.west + 0.4 || lon > AREA.east - 0.4 || lat < AREA.south + 0.25 || lat > AREA.north - 0.25) continue;
      const a = u(lat, lon), b = v(lat, lon), speed = Math.hypot(a, b);
      ctx.save(); ctx.translate(sx, sy - 7);
      if (speed >= 1) { ctx.rotate(Math.atan2(-b, a)); ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(4, -5.5); ctx.lineTo(10, 0); ctx.lineTo(4, 5.5); ctx.stroke(); }
      ctx.restore(); ctx.fillText(String(beaufort(speed)), sx, sy + 13);
    }
  }

  // ---------------------------------------------------------------- where you are
  let me = null, asking = false, noLocation = false;
  const place = (el, p) => { el.hidden = !p; if (p) { const [x, y] = toScreen(lonX(p.lon), latY(p.lat)); el.style.transform = `translate(${x}px,${y}px)`; } };
  const centre = (p, z) => { at.x = lonX(p.lon); at.y = latY(p.lat); if (z) at.z = z; keepInside(); draw(); };
  /** Asks the phone where you are, unless it told us less than half an hour ago. */
  function locate(force, then) {
    const known = knownPlace();
    if (known) me = known;
    if (demo || (!force && known && Date.now() - known.at < 30 * MIN) || asking || !navigator.geolocation) { noLocation = !me; if (then) then(); draw(); return; }
    asking = true;
    navigator.geolocation.getCurrentPosition((pos) => {
      asking = false; noLocation = false;
      me = { lat: pos.coords.latitude, lon: pos.coords.longitude, at: Date.now() }; savePlace(me);
      if (then) then(); draw();
    }, () => { asking = false; noLocation = !me; if (then) then(); draw(); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * MIN });
  }

  // ---------------------------------------------------------------- drawing
  let waiting = 0;
  function draw() { if (!waiting) waiting = requestAnimationFrame(() => { waiting = 0; paint(); }); }
  function noteText() {
    const model = layer !== 'rain' || radarDown;
    if (!model && !demo) {
      const p = pictures.get(rainUrl(step));
      if (p && p.state === 'failed') return L('Dit moment is er niet bij. Kies een andere tijd.', 'This moment is missing. Choose another time.');
      if (!p || p.state === 'busy') return navigator.onLine === false ? L('Je bent offline.', 'You’re offline.') : L('Radar ophalen…', 'Loading the radar…');
    } else if (!grid) return gridBusy || !gridFailed ? L('Kaart ophalen…', 'Loading the map…') : navigator.onLine === false ? L('Je bent offline.', 'You’re offline.') : L('De kaart is nu niet beschikbaar. Probeer het later opnieuw.', 'The map isn’t available now. Try again later.');
    else if (layer === 'snow' && !grid.frames.some((f) => f.snow.some((v) => v >= 0.05))) return L('Geen sneeuw verwacht het komende uur', 'No snow expected in the next hour');
    else if (layer === 'rain' && !demo) return L('De radar is nu niet bereikbaar. Dit is een grovere verwachting.', 'The radar can’t be reached now. This is a rougher forecast.');
    if (noLocation) return L('Zet je locatie aan om de blauwe stip te zien.', 'Turn on your location to see the blue dot.');
    return '';
  }
  function paint() {
    if (!shown || !width()) return;
    drawTiles();
    const model = layer !== 'rain' || radarDown || demo, pic = !model && pictures.get(rainUrl(step));
    if (pic && pic.state === 'ok') { if (rainEl.src !== pic.img.src) rainEl.src = pic.img.src; rainEl.hidden = false; cover(rainEl); } else if (model || !pic || pic.state === 'failed') rainEl.hidden = true; else cover(rainEl);
    fieldEl.hidden = !(model && grid); fieldEl.style.opacity = layer === 'wind' ? 0.5 : ''; // so that the place names stay readable
    arrowsEl.hidden = !(layer === 'wind' && grid);
    if (model && grid) { drawField(...(layer === 'wind' ? ['wind', WIND, 0] : layer === 'snow' ? ['snow', SNOW, 0.1] : ['rain', RAIN, 0.15])); cover(fieldEl); if (layer === 'wind') drawArrows(); }
    place(dotEl, me); place(pinEl, chosenPlace());
    const note = noteText();
    noteEl.hidden = !note; if (noteEl.textContent !== note) noteEl.textContent = note;
  }
  const clock = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' });
  function controls() {
    root.querySelectorAll('[data-layer]').forEach((b) => { const on = b.dataset.layer === layer; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const [from, colours, to] = LEGEND[layer];
    q('.map-legend').innerHTML = `<span>${from}</span><i style="background:linear-gradient(90deg,${colours.map((c, i) => `${c} ${i / colours.length * 100}% ${(i + 1) / colours.length * 100}%`).join(',')})"></i><span>${to}</span>`;
    q('.map-source').textContent = `${layer === 'rain' && !radarDown ? 'KNMI' : 'Open-Meteo'}, Kadaster`;
    const when = clock.format(new Date(timeOf(step))), rel = step ? `${L('over', 'in')} ${step * STEP === 60 ? L('een uur', 'an hour') : `${step * STEP} min`}` : L('nu', 'now');
    q('.map-when b').textContent = when; q('.map-when span').textContent = rel;
    slider.value = step; slider.style.setProperty('--at', `${step / STEPS * 100}%`); slider.setAttribute('aria-valuetext', `${when}, ${rel}`);
    const play = q('[data-map="play"]'); play.innerHTML = playing ? icons.pause : icons.play; play.setAttribute('aria-label', playing ? L('Pauze', 'Pause') : L('Speel het komende uur af', 'Play the next hour'));
    view.setAttribute('aria-label', `${L('Kaart van Nederland', 'Map of the Netherlands')}: ${L(...LAYERS.find((x) => x[0] === layer).slice(1))}, ${when}`);
  }
  function setStep(k) { step = k; controls(); loadRain(); draw(); }
  function pause() { clearInterval(playing); playing = 0; controls(); }
  function play() {
    if (playing) { pause(); return; }
    playing = setInterval(() => {
      const next = (step + 1) % (STEPS + 1), pic = layer === 'rain' && !radarDown && !demo ? pictures.get(rainUrl(next)) : { state: 'ok' };
      if (pic && (pic.state === 'ok' || pic.state === 'failed')) setStep(next); // waits for a picture that is still on its way
    }, 800);
    controls();
  }
  /** Moves the hour along: the radar makes a new forecast every 5 minutes. */
  function freshen() {
    const now = Math.floor(Date.now() / (5 * MIN)) * 5 * MIN;
    if (start && now - start < STEP * MIN) return;
    start = now; radarDown = false;
    for (const url of pictures.keys()) if (![...Array(STEPS + 1).keys()].some((k) => rainUrl(k) === url)) pictures.delete(url);
    if (demo) grid = null;
  }
  const load = () => { if (layer === 'rain' && !demo && !radarDown) loadRain(); else loadGrid(); };

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.layer) { layer = b.dataset.layer; if (gridFailed) gridFailed = false; controls(); load(); draw(); return; }
    switch (b.dataset.map) {
      case 'in': zoomBy(0.8); break;
      case 'out': zoomBy(-0.8); break;
      case 'here': locate(true, () => { if (inside(me)) centre(me, Math.max(at.z, 8.6)); }); break;
      case 'play': play(); break;
    }
  });
  slider.addEventListener('input', () => { if (playing) pause(); setStep(+slider.value); });
  if (window.ResizeObserver) new ResizeObserver(() => { if (shown && width()) { keepInside(); draw(); } }).observe(view);
  setInterval(() => { if (shown && !document.hidden) { freshen(); controls(); load(); draw(); } }, MIN);

  controls();
  return {
    show() {
      const first = !shown && !at.z;
      shown = true; freshen(); controls(); load();
      if (first) { at.z = wholeZoom(); keepInside(); }
      locate(false); draw();
    },
    hide() { if (playing) pause(); shown = false; clearTimeout(queueTimer); },
    draw,
  };
}
