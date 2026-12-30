/* buitje — web app: weather characters, a weather card and round tiles.
   Weather now, per hour, details and 7 days: KNMI's HARMONIE model via Open-Meteo.
   Measured temperature: KNMI EDR API. Weather report: KNMI Open Data API.
   Place names and search: PDOK Locatieserver (Dutch government).
   KNMI requests go through this site's own /api relay (_worker.js),
   because KNMI's servers don't allow direct requests from web pages (CORS). */
(() => {
  'use strict';

  // KNMI's shared anonymous Open Data key (valid until 1 August 2027).
  const ANONYMOUS_OPEN_DATA_KEY =
    'eyJvcmciOiI1ZTU1NGUxOTI3NGE5NjAwMDEyYTNlYjEiLCJpZCI6IjUzYTg1ZDBhMmQ5YzRkYzJiYWNlNzQ4NTQ2Zjk4ODExIiwiaCI6Im11cm11cjEyOCJ9';
  const MAX_AGE = 10 * 60 * 1000;            // forecast: refresh at most every 10 minutes
  const NATIONAL_MAX_AGE = 30 * 60 * 1000;   // KNMI weather report
  const MEASURED_MAX_AGE = 2 * 3600 * 1000;  // measurements older than 2 hours are hidden
  const DEMO = window.BUITJE_DEMO || null;   // set only in the preview build
  const RELAY = false; // plekje is on GitHub Pages, which can't run _worker.js: no KNMI report and no measured temperature
  const TZ = 'Europe/Amsterdam';
  const DE_BILT = { id: '0-20000-0-06260', name: 'De Bilt', lat: 52.0989, lon: 5.1797 };
  const FALLBACK_HERE = { here: true, fallback: true, name: 'De Bilt', region: 'Utrecht', lat: 52.1093, lon: 5.1806 };

  // ---------------------------------------------------------------- storage

  const LS = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(key);
        return v == null ? fallback : JSON.parse(v);
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* full or private mode */ }
    },
  };

  const state = {
    view: LS.get('buitje.view', { type: 'here' }),    // { type: 'here' } or { type: 'place', place }
    here: LS.get('buitje.here', null),                // name of the current location
    saved: LS.get('buitje.places', []),               // starred places
    forecasts: DEMO ? {} : LS.get('buitje.forecasts', {}),
    national: DEMO ? null : LS.get('buitje.national', null),
    english: DEMO ? DEMO.english || {} : LS.get('buitje.english', {}), // the report's Dutch texts → English
    translation: null, // 'busy', 'off' (not switched on in Cloudflare) or 'failed'
    loading: false,
    messages: {},                                     // forecast / measured / national
    lang: LS.get('buitje.lang', 'nl') === 'en' ? 'en' : 'nl', // Dutch or English
    theme: LS.get('buitje.theme', 'auto'),            // auto, light or dark
    results: [],                                      // places found by the search
    months: DEMO ? {} : LS.get('buitje.months', {}),  // days per place for Maand
    month: null,                                      // month on screen, "2026-12"
    dayOpen: null,                                    // day on the info screen
    forcedScene: null,                                // demo: show a chosen weather type
  };

  const getKeys = () => LS.get('buitje.keys', { openData: '', edr: '' });

  /** The place on screen. */
  function currentPlace() {
    if (state.view.type === 'place' && state.view.place) return state.view.place;
    return state.here ? { ...state.here, here: true } : FALLBACK_HERE;
  }
  const placeKey = (p) => (p.here ? 'here' : `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`);
  const samePlace = (a, b) => Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;
  const isSaved = (p) => state.saved.some((s) => samePlace(s, p));

  function saveForecasts() {
    // Keep only what can be shown: current location and starred places.
    const keep = new Set(['here', ...state.saved.map(placeKey)]);
    if (state.view.type === 'place') keep.add(placeKey(state.view.place));
    for (const k of Object.keys(state.forecasts)) if (!keep.has(k)) delete state.forecasts[k];
    LS.set('buitje.forecasts', state.forecasts);
  }

  // ---------------------------------------------------------------- language
  // The app is written in Dutch; T() gives the English text when English is chosen.

  const LOCALE = { nl: 'nl-NL', en: 'en-GB' };
  const EN = {
    "Helder": "Clear",
    "Zonnig": "Sunny",
    "Overwegend helder": "Mostly clear",
    "Overwegend zonnig": "Mostly sunny",
    "Half bewolkt": "Partly cloudy",
    "Bewolkt": "Cloudy",
    "Mist": "Fog",
    "Motregen": "Drizzle",
    "IJzel": "Freezing rain",
    "Lichte regen": "Light rain",
    "Regen": "Rain",
    "Zware regen": "Heavy rain",
    "Lichte sneeuw": "Light snow",
    "Zware sneeuw": "Heavy snow",
    "Sneeuw": "Snow",
    "Lichte buien": "Light showers",
    "Buien": "Showers",
    "Zware buien": "Heavy showers",
    "Sneeuwbuien": "Snow showers",
    "Onweer": "Thunderstorm",
    "Het stormt": "Stormy",
    "Het waait hard": "Very windy",
    "Heldere nacht": "Clear night",
    "Het is zonnig": "Sunny",
    "Het is mistig": "Foggy",
    "Het regent": "Raining",
    "Flinke regen": "Heavy rain",
    "Het sneeuwt": "Snowing",
    "Zon": "Sun",
    "Storm": "Storm",
    "Zonsondergang": "Sunset",
    "Regen in de nacht": "Rain at night",
    "Echt weer": "Real weather",
    "Vandaag": "Today",
    "Kaart": "Map",
    "Morgen": "Tomorrow",
    "Er ging iets mis.": "Something went wrong.",
    "De weerverwachting is nu even te vaak opgevraagd. Probeer het later opnieuw.": "The forecast has been requested too often. Please try again later.",
    "De weerverwachting is nu niet beschikbaar.": "The forecast is not available right now.",
    "Plaatsen zoeken lukt nu niet.": "Searching for places is not working right now.",
    "Je bent offline. Je ziet het laatst opgehaalde weer.": "You are offline. This is the last weather that was loaded.",
    "KNMI is nu niet bereikbaar. Je ziet het laatst opgehaalde weer.": "KNMI cannot be reached right now. This is the last weather that was loaded.",
    "De EDR API-sleutel werkt niet. Let op: dit is een andere sleutel dan die voor de verwachting.": "The EDR API key does not work. Note: this is a different key from the one for the weather report.",
    "De KNMI API-sleutel is ongeldig of verlopen. Vul een nieuwe sleutel in bij Instellingen.": "The KNMI API key is invalid or has expired. Enter a new key in Settings.",
    "Deze server kan geen KNMI-gegevens doorgeven. Zet buitje op Cloudflare Pages, met het bestand _worker.js erbij.": "This server cannot pass on KNMI data. Put buitje on Cloudflare Pages, together with the file _worker.js.",
    "KNMI krijgt nu te veel verzoeken met deze sleutel. Probeer het zo opnieuw, of gebruik een eigen sleutel.": "KNMI is getting too many requests with this key. Try again in a moment, or use your own key.",
    "Het KNMI-bestand kon niet gelezen worden.": "The KNMI file could not be read.",
    "Het KNMI-bestand mist de verwachting.": "The KNMI file has no forecast.",
    "Het KNMI-bestand mist de dagen.": "The KNMI file has no days.",
    "Leeg weerbericht.": "Empty weather report.",
    "Geen weerstations gevonden.": "No weather stations found.",
    "KNMI gaf een foutmelding": "KNMI returned an error",
    "De Bilt als je locatie uit staat": "De Bilt when your location is off",
    "Plaats": "Place",
    "Kies een andere plaats": "Choose another place",
    "om": "at",
    "Even kijken…": "Just a moment…",
    "Geen weerdata": "No weather data",
    "graden": "degrees",
    "Geen temperatuur": "No temperature",
    "locatie staat uit": "location is off",
    "km/u": "km/h",
    "Neerslag": "Rain",
    "Voelt als": "Feels like",
    "Weer ophalen…": "Loading the weather…",
    "Het weer kon nog niet worden opgehaald.": "The weather could not be loaded yet.",
    "Opnieuw proberen": "Try again",
    "Nu": "Now",
    "Weer per uur": "Weather per hour",
    "Luchtvochtigheid": "Humidity",
    "vandaag": "today",
    "stoten": "gusts",
    "verwacht": "expected",
    "Uit": "From",
    "uur zon": "hours of sun",
    "kans op regen": "chance of rain",
    "Over de hele dag": "Over the whole day",
    "'s Nachts": "At night",
    "Kans op een natte dag": "Chance of a wet day",
    "Zon op": "Sunrise",
    "Zon onder": "Sunset",
    "nog geen verwachting": "no forecast yet",
    "geen gegevens": "no data",
    "gemiddeld": "average",
    "neerslag": "rain",
    "Maand ophalen…": "Loading the month…",
    "Vorige maand": "Previous month",
    "Volgende maand": "Next month",
    "ma": "Mo",
    "di": "Tu",
    "wo": "We",
    "do": "Th",
    "vr": "Fr",
    "za": "Sa",
    "zo": "Su",
    "Nog geen verwachting": "No forecast yet",
    "Geen gegevens": "No data",
    "Gemiddeld rond deze datum": "Average around this date",
    "Max. gemiddeld": "Average max.",
    "Min. gemiddeld": "Average min.",
    "Het weer is hooguit 16 dagen vooruit te voorspellen. Daarom zie je hier hoe het rond deze datum gemiddeld was in de afgelopen 10 jaar.": "The weather can be predicted at most 16 days ahead. So this shows the average around this date over the past 10 years.",
    "Er zijn nog geen gegevens voor deze dag.": "There is no data for this day yet.",
    "Volgens het weermodel": "By the weather model",
    "Verwachting": "Forecast",
    "Onzekere verwachting": "Uncertain forecast",
    "uur": "hours",
    "Normaal": "Normal",
    "en": "and",
    "Verder vooruit": "Further ahead",
    "Waarschuwing": "Warning",
    "Geen waarschuwingen": "No warnings",
    "Weerbericht": "Report",
    "Weerbericht ophalen…": "Loading the weather report…",
    "Geen weerbericht": "No weather report",
    "Het weerbericht kon nog niet worden opgehaald.": "The weather report could not be loaded yet.",
    "Landelijk weerbericht van het KNMI": "National report by KNMI",
    "Waarschuwingen": "Warnings",
    "Vanochtend": "This morning",
    "Vanmorgen": "This morning",
    "Vanmiddag": "This afternoon",
    "Vanavond": "This evening",
    "Vannacht": "Tonight",
    "Komende nacht": "Tonight",
    "Morgenochtend": "Tomorrow morning",
    "Morgenmiddag": "Tomorrow afternoon",
    "Morgenavond": "Tomorrow evening",
    "Morgennacht": "Tomorrow night",
    "Morgen overdag": "Tomorrow daytime",
    "Overmorgen": "Day after tomorrow",
    "Maandag": "Monday",
    "Dinsdag": "Tuesday",
    "Woensdag": "Wednesday",
    "Donderdag": "Thursday",
    "Vrijdag": "Friday",
    "Zaterdag": "Saturday",
    "Zondag": "Sunday",
    "Ochtend": "Morning",
    "Middag": "Afternoon",
    "Avond": "Evening",
    "Nacht": "Night",
    "Overdag": "Daytime",
    "Later": "Later",
    "Grijs: gemiddelde van 10 jaar": "Grey: 10-year average",
    "Natte week": "Wet week",
    "Wisselvallige week": "Changeable week",
    "Overwegend droge week": "Mostly dry week",
    "Droge week": "Dry week",
    "kans op onweer": "chance of thunder",
    "kans op sneeuw": "chance of snow",
    "Navigatie": "Navigation",
    "Week": "Week",
    "Maand": "Month",
    "Instellingen": "Settings",
    "Sluit": "Close",
    "Plaatsen": "Places",
    "Zoek een plaats in Nederland": "Search a place in the Netherlands",
    "Verwijder": "Remove",
    "Bewaar": "Save",
    "Typ minstens 2 letters.": "Type at least 2 letters.",
    "Zoeken…": "Searching…",
    "Geen plaats gevonden.": "No place found.",
    "Zoeken lukt nu niet. Ben je online?": "Searching is not working right now. Are you online?",
    "Zoeken lukt nu niet.": "Searching is not working right now.",
    "Mijn locatie": "My location",
    "Tik op een plaats voor het weer daar. Tik op de ster om hem te verwijderen.": "Tap a place to see its weather. Tap the star to remove it.",
    "Zoek een plaats en tik op de ster om hem hier te bewaren.": "Search for a place and tap the star to save it here.",
    "Bekijk een weertype (voorbeeld)": "See a type of weather (example)",
    "Nog niet": "Not yet",
    "Plak hier je sleutel": "Paste your key here",
    "Weergave": "Appearance",
    "Gemeten temperatuur · EDR API": "Measured temperature · EDR API",
    "Weerbericht · Open Data API": "Weather report · Open Data API",
    "Aanvragen": "Get a key",
    "EDR-sleutel aanvragen bij KNMI": "Request an EDR key from KNMI",
    "Open Data-sleutel aanvragen bij KNMI": "Request an Open Data key from KNMI",
    "Gratis. Voor de echte temperatuur van een KNMI-weerstation binnen 30 km.": "Free. For the real temperature from a KNMI weather station within 30 km.",
    "Leeg laten mag: dan geldt de gedeelde sleutel van KNMI, tot 1 augustus 2027.": "You can leave this empty: KNMI’s shared key then applies, until 1 August 2027.",
    "Over": "About",
    "Bronnen": "Sources",
    "Bijgewerkt": "Updated",
    "Je gegevens blijven op dit toestel.": "Your data stays on this device.",
    "Bewaard": "Saved",
    "Automatisch": "Automatic",
    "Licht": "Light",
    "Donker": "Dark",
    "Taal": "Language",
  };
  const T = (nl) => (state.lang === 'en' && Object.hasOwn(EN, nl) ? EN[nl] : nl);

  // ---------------------------------------------------------------- helpers

  /** "Mijn locatie" is stored in Dutch when the place name is unknown. */
  const placeName = (p) => (p.name === 'Mijn locatie' ? T('Mijn locatie') : p.name);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = (s) => (s ? s[0].toLocaleUpperCase(LOCALE[state.lang]) + s.slice(1) : s);

  const ymdFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
  const ymd = (date) => ymdFormat.format(date);
  const dateOf = (dayString) => new Date(dayString + 'T12:00:00Z');
  /** Dates and times in the chosen language; made again when the language changes. */
  let formats = {};
  function makeFormats() {
    const locale = LOCALE[state.lang];
    formats = {
      timeFormat: new Intl.DateTimeFormat(locale, { timeZone: TZ, hour: '2-digit', minute: '2-digit' }),
      longDateFormat: new Intl.DateTimeFormat(locale, { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }),
      headDate: new Intl.DateTimeFormat(locale, { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }),
      weekdayLong: new Intl.DateTimeFormat(locale, { timeZone: TZ, weekday: 'long' }),
      shortDate: new Intl.DateTimeFormat(locale, { timeZone: TZ, day: 'numeric', month: 'short' }),
      monthOnly: new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'long' }),
      monthName: new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'long', year: 'numeric' }),
      headDateTime: new Intl.DateTimeFormat(locale, { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
      shortDateTime: new Intl.DateTimeFormat(locale, { timeZone: TZ, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }),
    };
  }
  const fmtTime = (ms) => formats.timeFormat.format(new Date(ms));

  function dayLabel(day) {
    const today = ymd(new Date());
    const tomorrow = ymd(new Date(Date.now() + 86400000));
    if (day === today) return T('Vandaag');
    if (day === tomorrow) return T('Morgen');
    return cap(formats.weekdayLong.format(dateOf(day)));
  }

  /** Minutes Amsterdam is ahead of UTC at a moment (60 or 120). */
  function amsterdamOffset(ms) {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'shortOffset' })
      .formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName');
    const m = part && part.value.match(/GMT([+-]\d+)(?::(\d+))?/);
    return m ? Number(m[1]) * 60 + (m[2] ? Math.sign(Number(m[1])) * Number(m[2]) : 0) : 60;
  }

  /** KNMI writes Dutch local time without an offset: "2026-12-17T15:17:02". */
  function knmiLocal(str) {
    const m = str && str.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/);
    if (!m) return null;
    const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    return guess - amsterdamOffset(guess) * 60000;
  }

  // ---------------------------------------------------------------- formatting

  const deg = (v) => (v == null ? '–' : `${Math.round(v) || 0}°`);
  const pct = (v) => (v == null ? '–' : `${v}%`);
  const num = (v) => v.toLocaleString(LOCALE[state.lang], { maximumFractionDigits: 1 });

  // ---------------------------------------------------------------- weather type

  /** WMO weather code from the hourly KNMI model, with day/night. */
  function wmo(code, isDay) {
    const w = wmoDutch(code, isDay);
    return { ...w, label: T(w.label) };
  }
  function wmoDutch(code, isDay) {
    const c = Number(code);
    const night = isDay === false;
    if (c === 0) return { kind: night ? 'clearNight' : 'sunny', label: night ? 'Helder' : 'Zonnig' };
    if (c === 1) return { kind: night ? 'clearNight' : 'sunny', label: night ? 'Overwegend helder' : 'Overwegend zonnig' };
    if (c === 2) return { kind: night ? 'partlyCloudyNight' : 'partlyCloudy', label: 'Half bewolkt' };
    if (c === 3) return { kind: 'cloudy', label: 'Bewolkt' };
    if (c === 45 || c === 48) return { kind: 'fog', label: 'Mist' };
    if (c >= 51 && c <= 55) return { kind: 'chanceOfRain', label: 'Motregen' };
    if (c === 56 || c === 57 || c === 66 || c === 67) return { kind: 'rain', label: 'IJzel' };
    if (c === 61) return { kind: 'rain', label: 'Lichte regen' };
    if (c === 63) return { kind: 'rain', label: 'Regen' };
    if (c === 65) return { kind: 'heavyRain', label: 'Zware regen' };
    if (c >= 71 && c <= 77) return { kind: 'snow', label: c === 71 ? 'Lichte sneeuw' : c === 75 ? 'Zware sneeuw' : 'Sneeuw' };
    if (c === 80) return { kind: night ? 'rain' : 'showers', label: 'Lichte buien' };
    if (c === 81) return { kind: night ? 'rain' : 'showers', label: 'Buien' };
    if (c === 82) return { kind: 'heavyRain', label: 'Zware buien' };
    if (c === 85 || c === 86) return { kind: 'snow', label: 'Sneeuwbuien' };
    if (c >= 95) return { kind: 'heavyRain', label: 'Onweer' };
    return { kind: 'cloudy', label: 'Bewolkt' };
  }

  const COMPASS = ['N', 'NNO', 'NO', 'ONO', 'O', 'OZO', 'ZO', 'ZZO', 'Z', 'ZZW', 'ZW', 'WZW', 'W', 'WNW', 'NW', 'NNW'];
  const compass = (degrees) => {
    if (degrees == null) return '–';
    const c = COMPASS[Math.round(((degrees % 360) + 360) % 360 / 22.5) % 16];
    return state.lang === 'en' ? c.replace(/O/g, 'E').replace(/Z/g, 'S') : c;
  };

  // ---------------------------------------------------------------- icons (coloured)

  const LINE = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
  /** Icon kind for a WMO code: the same kinds as wmo(), plus thunder. */
  const iconKind = (code, isDay) => (Number(code) >= 95 ? 'thunder' : wmo(code, isDay).kind);

  const ICON = {
    sun: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" ${LINE}/><path ${LINE} d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.400 5.600 17 7M7 17l-1.400 1.400"/></svg>`,
    close: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${LINE.replace('1.6', '2.4')} d="M6 6l12 12M18 6 6 18"/></svg>`,
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5a7 7 0 0 0-7 7c0 5 7 12 7 12s7-7 7-12a7 7 0 0 0-7-7zm0 9.6a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z"/></svg>',
    star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${LINE} stroke-width="1.8" d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/></svg>`,
    starOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/></svg>',
    search: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" ${LINE} stroke-width="2.2"/><path ${LINE} stroke-width="2.2" d="M15 15l5 5"/></svg>`,
    location: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 3.5 3.8 10.6c-.7.3-.6 1.3.1 1.5l6.4 1.6 1.6 6.4c.2.7 1.2.8 1.5.1z"/></svg>',
    chevron: '<svg class="chevron" viewBox="0 0 8 13" aria-hidden="true"><path d="M1.5 1.5 6.5 6.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg class="chevron-down" viewBox="0 0 13 8" aria-hidden="true"><path d="M1.5 1.5 6.5 6.5l5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    thermometer: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${LINE} d="M10 4.5a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0z"/><path ${LINE} d="M12 10v6"/></svg>`,
    humidity: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${LINE} d="M12 3.5c3.4 4.2 5.8 7.4 5.8 10.6a5.8 5.8 0 0 1-11.6 0C6.2 10.9 8.6 7.7 12 3.5z"/><path ${LINE} d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.4"/></svg>`,
    wind: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${LINE} d="M3 9h10.5a2.75 2.75 0 1 0-2.75-2.75M3 14h15a2.75 2.75 0 1 1-2.75 2.75M3 18.5h6"/></svg>`,
    umbrella: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${LINE} d="M3.5 12a8.5 8.5 0 0 1 17 0zM12 12v6.5a2 2 0 0 1-4 0M12 3.5V2.5"/></svg>`,
    sunrise: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${LINE} d="M6.5 17a5.5 5.5 0 0 1 11 0M3 20.5h18M12 3.5v5M9.5 6l2.5-2.5L14.5 6M4.8 12.3l1.4 1M19.2 12.3l-1.4 1"/></svg>`,
    sunset: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${LINE} d="M6.5 17a5.5 5.5 0 0 1 11 0M3 20.5h18M12 8.5v-5M9.5 6l2.5 2.5L14.5 6M4.8 12.3l1.4 1M19.2 12.3l-1.4 1"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${LINE.replace('1.6', '1.9')} d="M4 7.500h8M17 7.500h3M4 16.500h3M12 16.500h8M14.500 5a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM9.500 14a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z"/></svg>`,
    warning: '<svg viewBox="0 0 24 24" aria-hidden="true" width="14" height="14"><path d="M12 3 22 20H2z" fill="currentColor"/><path d="M12 9.5v5M12 17.3v.2" stroke="var(--card)" stroke-width="2" stroke-linecap="round"/></svg>',
    key: `<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20"><circle cx="8" cy="12" r="4" ${LINE} stroke-width="2"/><path ${LINE} stroke-width="2" d="M12 12h9M18 12v3M21 12v2"/></svg>`,
    noData: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${LINE} d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 11.5 3.3 3.3 0 0 0 7 18z"/><path ${LINE} d="M4 4l16 16"/></svg>`,
  };

  const wordmark = (cls = '') =>
    `<img class="wordmark wm-light ${cls}" src="img/wordmark-light.png" alt="buitje"><img class="wordmark wm-dark ${cls}" src="img/wordmark-dark.png" alt="buitje">`;


  // ---------------------------------------------------------------- weather characters
  // buitje's own round, soft figures: a cloud, a sun and a moon with a mood for every
  // kind of weather. Drawn as SVG (viewBox 200 × 190); only the large one moves.

  const BUDDY_DEFS = (() => {
    const lin = (id, stops, d = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${d}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
    const rad = (id, stops, d) => `<radialGradient id="${id}" ${d}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`;
    return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      ${rad('b-cloud', [[0, '#FFFFFF'], [0.5, '#F7FAFF'], [0.8, '#D9E4FA'], [1, '#AFC3EE']], 'cx=".4" cy=".22" r=".86"')}
      ${rad('b-grey', [[0, '#F4F7FD'], [0.45, '#DCE5F5'], [0.8, '#B4C3E2'], [1, '#8298C8']], 'cx=".4" cy=".22" r=".86"')}
      ${rad('b-dark', [[0, '#CBD3EE'], [0.45, '#A3AEDB'], [0.8, '#7682BC'], [1, '#535D9B']], 'cx=".4" cy=".22" r=".86"')}
      ${rad('b-gloss', [[0, '#FFFFFF', 0.95], [1, '#FFFFFF', 0]], 'cx=".5" cy=".5" r=".5"')}
      ${rad('b-shade', [[0, '#7F9ADB', 0.42], [1, '#7F9ADB', 0]], 'cx=".5" cy=".5" r=".5"')}
      ${rad('b-sun', [[0, '#FFF3A8'], [0.45, '#FFD84D'], [0.82, '#FFB524'], [1, '#F6930F']], 'cx=".38" cy=".28" r=".8"')}
      ${lin('b-ray', [[0, '#FFDD5E'], [1, '#FFAE1F']])}
      ${rad('b-moon', [[0, '#FFFDEB'], [0.5, '#FFEDB0'], [0.85, '#F5CF77'], [1, '#DDA94E']], 'cx=".38" cy=".28" r=".82"')}
      ${rad('b-blush', [[0, '#FF8FA3', 0.75], [1, '#FF8FA3', 0]], 'cx=".5" cy=".5" r=".5"')}
      ${rad('b-drop', [[0, '#BDEBFF'], [0.45, '#4DB8FF'], [1, '#1D6FEB']], 'cx=".36" cy=".5" r=".75"')}
      ${lin('b-bolt', [[0, '#FFE873'], [1, '#FFB000']])}
      ${rad('b-snow', [[0, '#FFFFFF'], [0.6, '#E3F0FF'], [1, '#93BDF5']], 'cx=".36" cy=".3" r=".8"')}
      ${lin('b-hat', [[0, '#5A9BFF'], [1, '#2257D6']])}
      ${lin('b-mist', [[0, '#FFFFFF'], [1, '#B9C9EA']])}
      <clipPath id="b-clip"><path d="${'M50 136C25 136 10 119 12 100C14 83 28 72 45 73C44 46 66 26 93 27C113 28 128 38 135 54C162 49 188 67 188 96C188 119 171 136 148 136Z'}"/></clipPath>
    </defs></svg>`;
  })();
  const CLOUD_PATH = 'M50 136C25 136 10 119 12 100C14 83 28 72 45 73C44 46 66 26 93 27C113 28 128 38 135 54C162 49 188 67 188 96C188 119 171 136 148 136Z';

  /** Face around the point (0, 0). */
  function buddyFace(mood) {
    const eye = (x) => `<g transform="translate(${x} 0)"><ellipse rx="6.4" ry="8.4" fill="#1B2650"/><circle cx="2.2" cy="-3.2" r="2.5" fill="#fff"/><circle cx="-2" cy="3.4" r="1.2" fill="#fff" opacity=".7"/></g>`;
    const line = (d, w = 3.6) => `<path d="${d}" fill="none" stroke="#1B2650" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const eyes = {
      happy: line('M-28 2Q-21 -8 -14 2M14 2Q21 -8 28 2', 4),
      sleep: line('M-28 -2Q-21 6 -14 -2M14 -2Q21 6 28 -2', 4),
      squeeze: line('M-28 -6L-16 0L-28 6M28 -6L16 0L28 6', 4),
    }[mood === 'sun' ? 'happy' : mood === 'sleep' || mood === 'fog' ? 'sleep' : mood === 'cold' || mood === 'blow' ? 'squeeze' : ''] || eye(-21) + eye(21);
    const mouth = {
      sun: '<path d="M-11 10Q0 13 11 10Q9 25 0 25Q-9 25 -11 10Z" fill="#8F2D4B"/><path d="M-6.5 20.500Q0 15.500 6.500 20.500Q4 25 0 25Q-4 25 -6.500 20.500Z" fill="#FF8FA3"/>',
      smile: line('M-9 12Q0 21 9 12'),
      calm: line('M-7 14Q0 18 7 14'),
      sad: line('M-8 18Q0 10 8 18'),
      oh: '<ellipse cy="17" rx="5.500" ry="7" fill="#8F2D4B"/>',
      cold: line('M-11 16L-5.500 12L0 16L5.500 12L11 16'),
      sleep: line('M-5 13Q0 17 5 13'),
      fog: '<ellipse cy="15" rx="4" ry="4.500" fill="#8F2D4B"/>',
      blow: '<ellipse cx="4" cy="15" rx="4.500" ry="5" fill="#8F2D4B"/>',
    }[mood];
    return `<g class="b-eyes">${eyes}</g>${mouth}<ellipse cx="-36" cy="12" rx="10" ry="7" fill="url(#b-blush)"/><ellipse cx="36" cy="12" rx="10" ry="7" fill="url(#b-blush)"/>`;
  }

  function buddy(kind, label = '', big = false) {
    const face = (x, y, s, mood) => `<g transform="translate(${x} ${y}) scale(${big ? s : s * 1.28})">${buddyFace(mood)}</g>`;
    const cloud = (mood, { x = 0, y = 0, s = 1, fill = 'b-cloud', extra = '' } = {}) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="b-float">
        <path d="${CLOUD_PATH}" fill="url(#${fill})"/>
        <g clip-path="url(#b-clip)">
          <ellipse cx="150" cy="138" rx="66" ry="34" fill="url(#b-shade)"/><ellipse cx="52" cy="140" rx="60" ry="26" fill="url(#b-shade)"/>
          <ellipse cx="128" cy="74" rx="17" ry="30" fill="url(#b-shade)" transform="rotate(24 128 74)" opacity=".7"/>
          <ellipse cx="84" cy="50" rx="27" ry="17" fill="url(#b-gloss)" transform="rotate(-18 84 50)"/><ellipse cx="154" cy="73" rx="17" ry="10" fill="url(#b-gloss)"/><ellipse cx="36" cy="91" rx="14" ry="9" fill="url(#b-gloss)" transform="rotate(-24 36 91)"/>
        </g>${face(92, 92, 1, mood)}${extra}</g></g>`;
    const sun = (x, y, r, mood) => {
      let rays = '';
      for (let i = 0; i < 10; i++) rays += `<rect x="-${r * 0.1}" y="-${r * 1.62}" width="${r * 0.2}" height="${r * (i % 2 ? 0.24 : 0.36)}" rx="${r * 0.1}" fill="url(#b-ray)" transform="rotate(${i * 36})"/>`;
      return `<g transform="translate(${x} ${y})"><g class="b-spin">${rays}</g><circle r="${r}" fill="url(#b-sun)"/><ellipse cx="${-r * 0.36}" cy="${-r * 0.52}" rx="${r * 0.34}" ry="${r * 0.2}" fill="url(#b-gloss)" transform="rotate(-28 ${-r * 0.36} ${-r * 0.52})"/>${mood ? face(0, -2, r / 56, mood) : ''}</g>`;
    };
    const star = (x, y, s, i) => `<path class="b-star" style="animation-delay:${-i * 0.7}s" transform="translate(${x} ${y}) scale(${s})" d="M0 -10Q1.800 -1.800 10 0Q1.800 1.800 0 10Q-1.800 1.800 -10 0Q-1.800 -1.800 0 -10Z" fill="url(#b-ray)"/>`;
    const moon = (x, y, r, mood) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="url(#b-moon)"/><g fill="#D9A652" opacity=".34"><circle cx="${r * 0.5}" cy="${-r * 0.5}" r="${r * 0.15}"/><circle cx="${-r * 0.62}" cy="${r * 0.44}" r="${r * 0.12}"/><circle cx="${r * 0.3}" cy="${r * 0.72}" r="${r * 0.1}"/></g><ellipse cx="${-r * 0.36}" cy="${-r * 0.52}" rx="${r * 0.32}" ry="${r * 0.18}" fill="url(#b-gloss)" transform="rotate(-28 ${-r * 0.36} ${-r * 0.52})"/>${mood ? face(0, 0, r / 56, mood) : ''}</g>`;
    const drop = (x, y, s, i) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="b-drop" style="animation-delay:${-(i * 0.37) % 1.5}s"><path d="M0 -13C5 -5 8.500 0 8.500 5A8.500 8.500 0 0 1 -8.500 5C-8.500 0 -5 -5 0 -13Z" fill="url(#b-drop)"/><ellipse cx="-3" cy="5" rx="1.800" ry="3.400" fill="#fff" opacity=".75"/></g></g>`;
    const flake = (x, y, r, i) => `<circle class="b-snow" style="animation-delay:${-i * 0.6}s" cx="${x}" cy="${y}" r="${r}" fill="url(#b-snow)"/>`;
    const bolt = '<g class="b-bolt"><path d="M104 122H132L118 146H137L98 190L107 157H88Z" fill="url(#b-bolt)" stroke="#FFF3B0" stroke-width="2" stroke-linejoin="round"/></g>';
    const S = big ? 1 : 1.35;
    const up = { x: 9, y: -14, s: 0.91 };
    const hat = '<g transform="translate(92 29) rotate(-7)"><path d="M-37 8C-36 -30 36 -30 37 8Z" fill="url(#b-hat)"/><rect x="-42" y="2" width="84" height="15" rx="7.500" fill="#EAF2FF"/><circle cy="-26" r="10" fill="url(#b-snow)"/></g>';
    let g;
    switch (kind) {
      case 'sunny': g = sun(100, 97, 54, 'sun'); break;
      case 'clearNight': g = star(26, 48, 1.1, 0) + star(172, 40, 1.4, 1) + star(180, 128, 0.8, 2) + star(38, 146, 0.8, 3) + moon(100, 96, 58, 'sleep'); break;
      case 'partlyCloudy': g = sun(143, 56, 32) + cloud('smile', { x: 2, y: 34, s: 0.92 }); break;
      case 'partlyCloudyNight': g = star(28, 42, 1, 0) + star(66, 22, 0.7, 2) + star(188, 28, 0.7, 1) + moon(140, 54, 34) + cloud('sleep', { x: 2, y: 34, s: 0.92 }); break;
      case 'fog': g = cloud('fog', { x: 6, y: -6, s: 0.93, fill: 'b-grey' }) + ['30 128 126', '58 148 118', '40 168 96'].map((v, i) => { const [x, y, w] = v.split(' '); return `<rect class="b-mist" style="animation-delay:${-i}s" x="${x}" y="${y}" width="${w}" height="12" rx="6" fill="url(#b-mist)"/>`; }).join(''); break;
      case 'chanceOfRain': g = [[62, 142], [100, 154], [138, 142]].map(([x, y], i) => drop(x, y, 0.8 * S, i)).join('') + cloud('calm', up); break;
      case 'showers': g = sun(146, 44, 28) + [[58, 146], [96, 158], [134, 146]].map(([x, y], i) => drop(x, y, S, i)).join('') + cloud('smile', { x: 6, y: 2, s: 0.88 }); break;
      case 'rain': g = [[52, 142], [82, 160], [112, 144], [142, 158]].map(([x, y], i) => drop(x, y, S, i)).join('') + cloud('calm', { ...up, fill: 'b-grey' }); break;
      case 'heavyRain': g = [[40, 138], [68, 160], [96, 142], [124, 164], [152, 140]].map(([x, y], i) => drop(x, y, 1.2 * S, i)).join('') + cloud('sad', { ...up, fill: 'b-grey' }); break;
      case 'thunder': g = [[48, 144], [70, 164], [152, 146]].map(([x, y], i) => drop(x, y, S, i)).join('') + bolt + cloud('oh', { ...up, fill: 'b-dark' }); break;
      case 'snow': g = [[44, 146, 7], [72, 164, 5.5], [100, 148, 7], [128, 166, 6], [154, 146, 7]].map(([x, y, r], i) => flake(x, y, r * S * 0.9, i)).join('') + cloud('cold', { x: 9, y: 0, s: 0.91, extra: hat }); break;
      case 'wind': g = cloud('blow', { x: -2, y: 14, s: 0.82 }) + '<g class="b-wind" fill="none" stroke="url(#b-mist2)" stroke-width="7" stroke-linecap="round"><path d="M112 134H172A13 13 0 1 0 159 121"/><path d="M92 152H184"/><path d="M122 170H158A10 10 0 1 1 148 180"/></g>'; break;
      default: g = cloud('calm', { x: 0, y: 12 });
    }
    g = g.replace('url(#b-mist2)', 'var(--gust)');
    return `<svg class="buddy ${big ? 'big' : ''}" viewBox="0 0 200 190" role="img" aria-label="${esc(label)}">${g}</svg>`;
  }

  // ---------------------------------------------------------------- weather type for the card

  /** Scene type for a WMO weather code. */
  function sceneKind(code) {
    const c = Number(code);
    if (c === 0 || c === 1) return 'clear';
    if (c === 2) return 'partly';
    if (c === 3) return 'cloudy';
    if (c === 45 || c === 48) return 'fog';
    if (c >= 51 && c <= 57) return 'drizzle';
    if (c === 65 || c === 67 || c === 82) return 'heavy';
    if ((c >= 61 && c <= 66) || (c >= 80 && c <= 81)) return 'rain';
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
    if (c >= 95) return 'thunder';
    return 'cloudy';
  }

  /** The phrase on the card. */
  const sceneText = (kind, time, wind) => T(sceneDutch(kind, time, wind));
  function sceneDutch(kind, time, wind) {
    if (wind >= 62 && kind !== 'thunder') return 'Het stormt';
    if (wind >= 39 && ['clear', 'partly', 'cloudy'].includes(kind)) return 'Het waait hard';
    return {
      clear: time === 'night' ? 'Heldere nacht' : 'Het is zonnig',
      partly: 'Half bewolkt', cloudy: 'Bewolkt', fog: 'Het is mistig', drizzle: 'Motregen',
      rain: 'Het regent', heavy: 'Flinke regen', snow: 'Het sneeuwt', thunder: 'Onweer',
    }[kind] || 'Bewolkt';
  }

  // ---------------------------------------------------------------- KNMI parsing

  function parseXML(text) {
    const doc = new DOMParser().parseFromString(String(text).trim(), 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Het KNMI-bestand kon niet gelezen worden.');
    return doc;
  }

  /** middellange_termijn_verwachting_*.xml: one flat record with fields like zonneschijnkans_dag1. */
  function parseOutlook(text) {
    const doc = parseXML(text);
    const record = doc.getElementsByTagName('Middellange_x0020_en_x0020_lange_x0020_Termijn')[0]
      || doc.documentElement.firstElementChild;
    if (!record) throw new Error('Het KNMI-bestand mist de verwachting.');

    const f = {};
    for (const el of record.children) f[el.tagName] = el.textContent.trim();
    const text_ = (k) => (f[k] ? f[k] : null);
    const number = (k) => {
      const v = text_(k);
      if (v == null) return null;
      const n = Number(v.replace(',', '.'));
      return Number.isFinite(n) ? n : null;
    };
    const range = (lo, hi) => {
      const a = number(lo), b = number(hi);
      const v = a ?? b;
      return v == null ? null : { low: a ?? v, high: b ?? v };
    };

    const days = [];
    for (let n = 1; n <= 10; n++) {
      const dd = number(`dag${n}_dd`), mm = number(`dag${n}_mm`), yy = number(`dag${n}_yy`);
      if (dd == null || mm == null || yy == null) continue;
      const year = yy < 100 ? 2000 + yy : yy;
      days.push({
        date: `${year}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`,
        longLabel: text_(`dag${n}_dddd_dd_mmmm`) || '',
        sun: number(`zonneschijnkans_dag${n}`),
        rain: number(`neerslagkans_dag${n}`),
        rainMin: number(`neerslaghoeveelheid_min_dag${n}`),
        rainMax: number(`neerslaghoeveelheid_max_dag${n}`),
        minTemp: range(`minimumtemperatuur_min_dag${n}`, `minimumtemperatuur_max_dag${n}`),
        maxTemp: range(`maximumtemperatuur_min_dag${n}`, `maximumtemperatuur_max_dag${n}`),
        windDir: text_(`windrichting_dag${n}`),
        windForce: number(`windkracht_dag${n}`),
      });
    }
    if (!days.length) throw new Error('Het KNMI-bestand mist de dagen.');
    days.sort((a, b) => a.date.localeCompare(b.date));

    return {
      summary: text_('verwachting_meerdaagse'),
      longTerm: text_('verwachting_lange_termijn_tekst'),
      issued: knmiLocal(doc.documentElement.getAttribute('generated')),
      days,
    };
  }

  /** basisverwachting_*.xml: blocks with field_id Kop / Kort / Verwachting. */
  function parseReport(text) {
    const doc = parseXML(text);
    const content = (id) => {
      for (const block of doc.getElementsByTagName('block')) {
        const fid = block.getElementsByTagName('field_id')[0];
        if (fid && fid.textContent.trim() === id) {
          const c = block.getElementsByTagName('field_content')[0];
          const v = c ? c.textContent.trim() : '';
          return v || null;
        }
      }
      return null;
    };
    const issuedEl = doc.getElementsByTagName('report_dtg_issued')[0];
    const report = {
      headline: content('Kop'),
      summary: content('Kort'),
      sections: splitSections(content('Verwachting') || ''),
      issued: issuedEl ? knmiLocal(issuedEl.textContent.trim()) : null,
    };
    if (!report.headline && !report.summary && !report.sections.length) throw new Error('Leeg weerbericht.');
    return report;
  }

  /** "[Vanavond] is het droog. [Komende nacht] ..." → titled paragraphs. */
  function splitSections(text) {
    const cleaned = text.replace('(Bron: KNMI)', '').trim();
    if (!cleaned) return [];
    const matches = [...cleaned.matchAll(/\[([^\]]+)\]/g)];
    if (!matches.length) return [{ title: 'Verwachting', text: cleaned }];
    return matches.map((m, i) => {
      const end = i + 1 < matches.length ? matches[i + 1].index : cleaned.length;
      let body = cleaned.slice(m.index + m[0].length, end).trim();
      if (body.endsWith(',')) body = body.slice(0, -1) + '.';
      return { title: m[1], text: body };
    });
  }

  /** EDR /locations: GeoJSON FeatureCollection of stations. */
  function parseStations(json) {
    return (json.features || []).map((f) => {
      const p = f.properties || {};
      const c = (f.geometry && f.geometry.coordinates) || [];
      const id = f.id || p.id;
      if (!id || c.length < 2) return null;
      return { id: String(id), name: p.name || String(id), lat: c[1], lon: c[0] };
    }).filter(Boolean);
  }

  /** EDR data query: CoverageJSON with domain.axes.t.values and ranges.ta.values. */
  function parseTemperatures(json, stations) {
    const coverages = json.coverages || [json];
    const result = {};
    for (const cov of coverages) {
      const axes = cov.domain && cov.domain.axes;
      const times = axes && axes.t && axes.t.values;
      const values = cov.ranges && cov.ranges.ta && cov.ranges.ta.values;
      if (!times || !values) continue;
      let id = cov['eumetnet:locationId'];
      if (!id && axes.x && axes.y) {
        const x = axes.x.values[0], y = axes.y.values[0];
        let best = null, bestD = Infinity;
        for (const s of stations) {
          const d = Math.hypot(s.lon - x, s.lat - y);
          if (d < bestD) { bestD = d; best = s; }
        }
        id = best && best.id;
      }
      if (!id) continue;
      for (let i = Math.min(times.length, values.length) - 1; i >= 0; i--) {
        if (typeof values[i] === 'number') {
          const t = Date.parse(times[i]);
          if (!Number.isNaN(t)) { result[id] = { time: t, value: values[i] }; break; }
        }
      }
    }
    return result;
  }

  // ---------------------------------------------------------------- network

  class ApiError extends Error {
    constructor(status, kind) { super(kind); this.status = status; this.kind = kind; }
  }

  async function request(url, key, kind) {
    let res;
    try {
      res = await fetch(url, { headers: { 'X-KNMI-Key': key }, cache: 'no-store' });
    } catch {
      throw new ApiError(0, kind);
    }
    if (!res.ok) throw new ApiError(res.status, kind);
    const type = res.headers.get('content-type') || '';
    // GitHub Pages and other plain hosts answer /api with an HTML page.
    if (type.includes('text/html')) throw new ApiError(404, kind);
    return res;
  }

  function messageFor(err) {
    if (!(err instanceof ApiError)) return err && err.message ? T(err.message) : T('Er ging iets mis.');
    const edr = err.kind === 'edr';
    if (err.kind === 'forecast' && err.status !== 0) return err.status === 429
      ? T('De weerverwachting is nu even te vaak opgevraagd. Probeer het later opnieuw.')
      : T('De weerverwachting is nu niet beschikbaar.');
    if (err.kind === 'places' && err.status !== 0) return T('Plaatsen zoeken lukt nu niet.');
    switch (err.status) {
      case 0:
        return navigator.onLine === false
          ? T('Je bent offline. Je ziet het laatst opgehaalde weer.')
          : T('KNMI is nu niet bereikbaar. Je ziet het laatst opgehaalde weer.');
      case 401: case 403:
        return edr
          ? T('De EDR API-sleutel werkt niet. Let op: dit is een andere sleutel dan die voor de verwachting.')
          : T('De KNMI API-sleutel is ongeldig of verlopen. Vul een nieuwe sleutel in bij Instellingen.');
      case 404:
        return T('Deze server kan geen KNMI-gegevens doorgeven. Zet buitje op Cloudflare Pages, met het bestand _worker.js erbij.');
      case 429:
        return T('KNMI krijgt nu te veel verzoeken met deze sleutel. Probeer het zo opnieuw, of gebruik een eigen sleutel.');
      default:
        return `${T('KNMI gaf een foutmelding')} (${err.status}).`;
    }
  }

  const latestXML = async (dataset, key) =>
    (await request(`api/latest?dataset=${dataset}`, key, 'open')).text();

  function getLocation() {
    const cached = LS.get('buitje.location', null);
    if (cached && Date.now() - cached.at < 24 * 3600 * 1000) return Promise.resolve(cached);
    if (!('geolocation' in navigator)) return Promise.resolve(cached);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lon: pos.coords.longitude, at: Date.now() };
          LS.set('buitje.location', loc);
          resolve(loc);
        },
        () => resolve(cached),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 30 * 60 * 1000 }
      );
    });
  }

  function distanceKm(a, b) {
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }

  async function loadStations(key) {
    const cached = LS.get('buitje.stations', null);
    if (cached && Date.now() - cached.at < 7 * 86400000 && cached.list.length) return cached.list;
    try {
      const list = parseStations(await (await request('api/edr/locations', key, 'edr')).json());
      if (!list.length) throw new Error('Geen weerstations gevonden.');
      LS.set('buitje.stations', { at: Date.now(), list });
      return list;
    } catch (e) {
      if (cached && cached.list.length) return cached.list;
      throw e;
    }
  }

  const prettyStation = (name) => (name === name.toUpperCase()
    ? name.replace(/ AWS$/, '').toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase())
    : name);


  // ---------------------------------------------------------------- forecast per place (KNMI model via Open-Meteo)

  async function fetchJSON(url, kind) {
    let res;
    try { res = await fetch(url, { cache: 'no-store' }); } catch { throw new ApiError(0, kind); }
    if (!res.ok) throw new ApiError(res.status, kind);
    return res.json();
  }

  async function fetchForecast(place) {
    const params = new URLSearchParams({
      latitude: place.lat.toFixed(3),
      longitude: place.lon.toFixed(3),
      models: 'knmi_seamless',
      timezone: TZ,
      forecast_days: '7',
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
      hourly: 'temperature_2m,precipitation_probability,precipitation,weather_code,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_direction_10m_dominant,sunrise,sunset',
    });
    return parseForecast(await fetchJSON(`https://api.open-meteo.com/v1/forecast?${params}`, 'forecast'));
  }

  /** Open-Meteo JSON → { current, hours, days }. Times are local (Europe/Amsterdam). */
  function parseForecast(j) {
    const offset = (j.utc_offset_seconds || 0) * 1000;
    const at = (t) => (t ? Date.parse(t + 'Z') - offset : null);
    const h = j.hourly || {};
    const col = (obj, name, i) => (obj && obj[name] ? obj[name][i] : null);

    const hours = (h.time || []).map((t, i) => ({
      time: at(t),
      temp: col(h, 'temperature_2m', i),
      prob: col(h, 'precipitation_probability', i),
      precip: col(h, 'precipitation', i),
      code: col(h, 'weather_code', i),
      isDay: col(h, 'is_day', i) !== 0,
    })).filter((x) => x.temp != null && x.code != null);

    const d = j.daily || {};
    const days = (d.time || []).map((date, i) => {
      // Fill anything the daily summary lacks from the hours of that day.
      const dayHours = hours.filter((x) => ymd(new Date(x.time)) === date);
      const daytime = dayHours.filter((x) => { const hh = +hourFormat.format(new Date(x.time)); return hh >= 7 && hh <= 20; });
      const max = (arr) => (arr.length ? Math.max(...arr) : null);
      const min = (arr) => (arr.length ? Math.min(...arr) : null);
      return {
        date,
        code: col(d, 'weather_code', i) ?? max((daytime.length ? daytime : dayHours).map((x) => x.code)),
        max: col(d, 'temperature_2m_max', i) ?? max(dayHours.map((x) => x.temp)),
        min: col(d, 'temperature_2m_min', i) ?? min(dayHours.map((x) => x.temp)),
        prob: col(d, 'precipitation_probability_max', i) ?? max(dayHours.map((x) => x.prob).filter((v) => v != null)),
        precip: col(d, 'precipitation_sum', i) ?? (dayHours.length ? dayHours.reduce((s, x) => s + (x.precip || 0), 0) : null),
        wind: col(d, 'wind_speed_10m_max', i),
        windDir: col(d, 'wind_direction_10m_dominant', i),
        sunrise: at(col(d, 'sunrise', i)),
        sunset: at(col(d, 'sunset', i)),
      };
    }).filter((x) => x.max != null && x.min != null);

    const c = j.current || {};
    return {
      fetchedAt: Date.now(),
      current: c.temperature_2m == null ? null : {
        time: at(c.time), temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m,
        code: c.weather_code, isDay: c.is_day !== 0, wind: c.wind_speed_10m, windDir: c.wind_direction_10m, gusts: c.wind_gusts_10m,
      },
      hours,
      days,
    };
  }

  /** The weather right now: the model's "current", or the matching hour when offline. */
  function nowOf(entry) {
    if (entry.current && Date.now() - entry.current.time < 3600 * 1000) return entry.current;
    const hour = entry.hours.find((x) => x.time <= Date.now() && Date.now() < x.time + 3600 * 1000);
    return hour ? { ...hour, feels: null, humidity: null, wind: null } : null;
  }
  const upcomingDays = (entry) => entry.days.filter((x) => x.date >= ymd(new Date())).slice(0, 7);

  // ---------------------------------------------------------------- measured temperature (EDR)

  // ---- Maand: the past three months, 16 days ahead, and what is normal for the time of year

  const MONTH_DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,wind_direction_10m_dominant,sunshine_duration,sunrise,sunset';
  const MONTH_MAX_AGE = 3 * 3600 * 1000;
  const addDays = (date, n) => new Date(dateOf(date).getTime() + n * 86400000).toISOString().slice(0, 10);

  function parseMonthDays(j) {
    const d = j.daily || {}, offset = (j.utc_offset_seconds || 0) * 1000;
    const at = (t) => (t ? Date.parse(t + 'Z') - offset : null);
    const out = {};
    (d.time || []).forEach((date, i) => {
      const v = (name) => (d[name] ? d[name][i] : null);
      if (v('temperature_2m_max') == null || v('weather_code') == null) return;
      out[date] = {
        date, code: v('weather_code'), max: v('temperature_2m_max'), min: v('temperature_2m_min'), prob: v('precipitation_probability_max'),
        precip: v('precipitation_sum'), wind: v('wind_speed_10m_max'), windDir: v('wind_direction_10m_dominant'),
        sun: v('sunshine_duration'), sunrise: at(v('sunrise')), sunset: at(v('sunset')),
      };
    });
    return out;
  }

  const monthParams = (place, extra) => new URLSearchParams({ latitude: place.lat.toFixed(2), longitude: place.lon.toFixed(2), timezone: TZ, ...extra });
  const fetchRecentDays = async (place) => parseMonthDays(await fetchJSON(`https://api.open-meteo.com/v1/forecast?${monthParams(place, { past_days: '92', forecast_days: '16', daily: `${MONTH_DAILY},precipitation_probability_max` })}`, 'forecast'));
  const fetchOldDays = async (place, from, to) => parseMonthDays(await fetchJSON(`https://archive-api.open-meteo.com/v1/archive?${monthParams(place, { start_date: from, end_date: to, daily: MONTH_DAILY })}`, 'forecast'));

  /** Averages per calendar day ("12-25") over the last ten years, smoothed over 15 days. */
  async function fetchNormals(place) {
    const year = +ymd(new Date()).slice(0, 4);
    const j = await fetchJSON(`https://archive-api.open-meteo.com/v1/archive?${monthParams(place, { start_date: `${year - 10}-01-01`, end_date: `${year - 1}-12-31`, daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum' })}`, 'forecast');
    return normalsFrom(j.daily);
  }
  function normalsFrom(d) {
    const sums = Array.from({ length: 366 }, () => [0, 0, 0, 0]); // n, max, min, wet days
    const index = (md) => Math.round((Date.parse(`2024-${md}T00:00:00Z`) - Date.UTC(2024, 0, 1)) / 86400000);
    d.time.forEach((date, i) => {
      const max = d.temperature_2m_max[i], min = d.temperature_2m_min[i];
      if (max == null || min == null) return;
      const s = sums[index(date.slice(5))];
      s[0]++; s[1] += max; s[2] += min; s[3] += (d.precipitation_sum[i] || 0) >= 1 ? 1 : 0;
    });
    const out = {};
    for (let k = 0; k < 366; k++) {
      const t = [0, 0, 0, 0];
      for (let w = -7; w <= 7; w++) sums[(k + w + 366) % 366].forEach((v, n) => { t[n] += v; });
      if (t[0]) out[new Date(Date.UTC(2024, 0, 1 + k)).toISOString().slice(5, 10)] = { max: Math.round((t[1] / t[0]) * 10) / 10, min: Math.round((t[2] / t[0]) * 10) / 10, prob: Math.round((t[3] / t[0]) * 100) };
    }
    return out;
  }

  /** The stored month data of a place; starts again when "Mijn locatie" has moved. */
  function monthStore(place) {
    const key = placeKey(place);
    let m = state.months[key];
    if (!m || Math.abs(m.lat - place.lat) > 0.1 || Math.abs(m.lon - place.lon) > 0.1) m = state.months[key] = { lat: place.lat, lon: place.lon, at: 0, days: {}, normals: null };
    return m;
  }

  let monthBusy = false;
  async function refreshMonth(force = false) {
    if (monthBusy) return;
    const place = currentPlace(), m = monthStore(place), today = ymd(new Date());
    const from = `${state.month}-01`, to = addDays(`${addDays(from, 31).slice(0, 7)}-01`, -1);
    if (DEMO) { demoMonth(place, m); return; }
    const jobs = [];
    if (force || Date.now() - m.at > MONTH_MAX_AGE) jobs.push(fetchRecentDays(place).then((days) => { Object.assign(m.days, days); m.at = Date.now(); }));
    if (from < addDays(today, -92) && !m.days[from]) jobs.push(fetchOldDays(place, from, to).then((days) => { m.days = { ...days, ...m.days }; }));
    if (!m.normals) jobs.push(fetchNormals(place).then((n) => { m.normals = n; }));
    if (!jobs.length) return;
    monthBusy = true;
    showSpinner(true);
    render();
    const failed = (await Promise.allSettled(jobs)).find((x) => x.status === 'rejected');
    state.messages.month = failed ? messageFor(failed.reason) : null;
    monthBusy = false;
    showSpinner(state.loading);
    // Keep the last places only; the storage of a web app is small.
    const keep = Object.keys(state.months).filter((k) => state.months[k].at).sort((a, b) => state.months[b].at - state.months[a].at).slice(0, 4);
    LS.set('buitje.months', Object.fromEntries(keep.map((k) => [k, state.months[k]])));
    render();
    // The month or the place was changed while loading.
    if (!failed && tab === 'month' && (`${state.month}-01` !== from || monthStore(currentPlace()) !== m)) refreshMonth();
  }

  /** What is known about a day: past, forecast, or only what is normal. */
  function dayInfo(date) {
    const place = currentPlace(), m = monthStore(place), today = ymd(new Date());
    const entry = state.forecasts[placeKey(place)];
    const week = date >= today && entry && entry.days ? entry.days.find((d) => d.date === date) : null;
    const known = m.days[date] || week ? { ...(m.days[date] || {}), ...(week || {}) } : null; // the same numbers as in Week
    const normal = m.normals ? m.normals[date.slice(5)] : null;
    const type = known ? (date < today ? 'past' : date > addDays(today, 7) ? 'unsure' : 'forecast') : normal ? 'normal' : 'none';
    return { date, type, normal, ...(known || {}) };
  }

  async function fetchMeasured(place, edrKey) {
    if (!edrKey) { state.messages.measured = null; return null; }
    try {
      const stations = await loadStations(edrKey);
      const candidates = stations
        .map((s) => [s, distanceKm(place, s)])
        .filter((x) => x[1] <= 30)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 6)
        .map((x) => x[0]);
      if (!candidates.length) { state.messages.measured = null; return null; }

      const end = new Date();
      const start = new Date(end.getTime() - 2 * 3600 * 1000);
      const iso = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
      const url = `api/edr/locations/${candidates.map((s) => s.id).join(',')}`
        + `?parameter-name=ta&datetime=${encodeURIComponent(iso(start) + '/' + iso(end))}`;
      const temps = parseTemperatures(await (await request(url, edrKey, 'edr')).json(), candidates);

      for (const s of candidates) {
        const m = temps[s.id];
        if (m) {
          state.messages.measured = null;
          return { temp: m.value, time: m.time, station: prettyStation(s.name), distanceKm: distanceKm(place, s) };
        }
      }
      state.messages.measured = null; // no station nearby with a recent value: use the model
      return null;
    } catch (e) {
      state.messages.measured = messageFor(e);
      return null;
    }
  }

  // ---------------------------------------------------------------- KNMI weather report (Open Data)

  async function fetchNational(openKey) {
    if (state.national && Date.now() - state.national.fetchedAt < NATIONAL_MAX_AGE) return state.national;
    const [outlookXML, reportXML] = await Promise.all([
      latestXML('outlook_weather_forecast', openKey).catch(() => null),
      latestXML('short_term_weather_forecast', openKey),
    ]);
    let longTerm = state.national && state.national.longTerm;
    try { if (outlookXML) longTerm = parseOutlook(outlookXML).longTerm || longTerm; } catch { /* keep old */ }
    return { report: parseReport(reportXML), longTerm, fetchedAt: Date.now() };
  }

  /** KNMI often runs the heading into the sentence: "[Vanavond] is het droog." */
  const runsOn = (part) => /^[a-z]/.test(part.text);
  const dutchText = (part) => (runsOn(part) ? `${part.title} ${part.text}` : part.text);

  /** All Dutch texts on the Weerbericht tab, with headings that buitje has no English for. */
  function reportTexts() {
    const r = state.national && state.national.report;
    if (!r) return [];
    const parts = reportParts();
    const headings = parts.map((x) => x.title).filter((t) => !(t in EN) && !Object.values(EN).includes(t));
    return [...new Set([r.headline, r.summary, ...parts.map(dutchText), ...headings].filter(Boolean))];
  }

  /** English for the report, through Cloudflare. Kept on the phone, so every text is translated once. */
  async function translateReport() {
    if (!RELAY || state.lang !== 'en' || DEMO || state.translation === 'busy') return;
    const texts = reportTexts();
    const missing = texts.filter((t) => !state.english[t]);
    if (!missing.length) { state.translation = null; return; }
    state.translation = 'busy';
    render();
    let result = 'failed';
    try {
      const res = await fetch('api/translate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texts: missing }),
      });
      if (res.status === 501) result = 'off';
      if (res.ok) {
        const { translations } = await res.json();
        const all = { ...state.english };
        missing.forEach((t, i) => { if (translations[i]) all[t] = translations[i]; });
        // Only keeps what belongs to the current report.
        state.english = Object.fromEntries(reportTexts().filter((t) => all[t]).map((t) => [t, all[t]]));
        LS.set('buitje.english', state.english);
        if (missing.every((t) => state.english[t])) result = null;
      }
    } catch { /* offline: the Dutch text stays */ }
    state.translation = result;
    render();
  }

  // ---------------------------------------------------------------- places (PDOK Locatieserver)

  const PDOK = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1/';

  /** PDOK directly; through the site's relay if the phone can't reach it directly. */
  async function pdok(path, params) {
    const query = new URLSearchParams(params).toString();
    try {
      return await fetchJSON(`${PDOK}${path}?${query}`, 'places');
    } catch (e) {
      if (e.status !== 0) throw e;
      if (!RELAY) throw e;
      return fetchJSON(`api/pdok/${path}?${query}`, 'places');
    }
  }

  function placeFromDoc(doc) {
    const m = /POINT\(([-\d.]+) ([-\d.]+)\)/.exec(doc.centroide_ll || '');
    if (!m) return null;
    const name = doc.woonplaatsnaam || doc.gemeentenaam;
    const region = doc.gemeentenaam && doc.gemeentenaam !== name
      ? `${doc.gemeentenaam}, ${doc.provincienaam}`
      : doc.provincienaam || '';
    return { name, region, lat: +m[2], lon: +m[1] };
  }

  async function searchPlaces(q) {
    if (DEMO) return demoSearch(q);
    const json = await pdok('free', {
      q, fq: 'type:woonplaats', rows: '12',
      fl: 'woonplaatsnaam,gemeentenaam,provincienaam,centroide_ll',
    });
    return ((json.response && json.response.docs) || []).map(placeFromDoc).filter(Boolean);
  }

  /** The current location with its place name. */
  async function resolveHere() {
    const loc = await getLocation();
    if (!loc) return FALLBACK_HERE;
    if (state.here && !state.here.fallback && distanceKm(state.here, loc) < 1) return { ...state.here, here: true };
    let here = { name: 'Mijn locatie', region: '', lat: loc.lat, lon: loc.lon };
    try {
      const json = await pdok('reverse', {
        lat: loc.lat.toFixed(5), lon: loc.lon.toFixed(5), type: 'woonplaats', rows: '1',
        fl: 'woonplaatsnaam,gemeentenaam,provincienaam,centroide_ll',
      });
      const doc = json.response && json.response.docs && json.response.docs[0];
      if (doc) here = { ...here, name: doc.woonplaatsnaam || here.name, region: doc.provincienaam || '' };
    } catch { /* keep "Mijn locatie" */ }
    state.here = here;
    LS.set('buitje.here', here);
    return { ...here, here: true };
  }

  // ---------------------------------------------------------------- refresh

  async function refresh(force = false) {
    if (state.loading) return;
    let place = currentPlace();
    const cached = state.forecasts[placeKey(place)];
    if (!force && cached && cached.fetchedAt && Date.now() - cached.fetchedAt < MAX_AGE) return;

    if (DEMO) { demoLoad(place); render(); return; }

    state.loading = true;
    showSpinner(true);
    try {
      if (place.here) {
        place = await resolveHere();
        render(); // show the place name straight away
      }
      const keys = getKeys();
      const [forecast, measured, national] = await Promise.all([
        fetchForecast(place)
          .then((f) => { state.messages.forecast = null; return f; })
          .catch((e) => { state.messages.forecast = messageFor(e); return null; }),
        RELAY ? fetchMeasured(place, keys.edr) : null,
        !RELAY ? null : fetchNational(keys.openData || ANONYMOUS_OPEN_DATA_KEY)
          .then((n) => { state.messages.national = null; return n; })
          .catch((e) => { state.messages.national = messageFor(e); return null; }),
      ]);

      const key = placeKey(place);
      const entry = { ...(state.forecasts[key] || {}) };
      if (forecast) Object.assign(entry, forecast);
      if (measured) entry.measured = measured;
      if (Object.keys(entry).length) state.forecasts[key] = entry;
      saveForecasts();
      if (national) { state.national = national; LS.set('buitje.national', national); }
    } finally {
      state.loading = false;
      showSpinner(false);
      render();
      translateReport();
    }
  }

  // ---------------------------------------------------------------- screen

  const hourFormat = new Intl.DateTimeFormat('nl-NL', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' });
  const degNum = (v) => { const n = Math.round(v) || 0; return n < 0 ? `−${-n}` : String(n); };

  // Scene forced from the address (#weer=onweer,nacht,60) or from the demo's buttons.
  const SCENE_WORDS = {
    zon: 'clear', zonnig: 'clear', helder: 'clear', halfbewolkt: 'partly', bewolkt: 'cloudy', mist: 'fog',
    motregen: 'drizzle', regen: 'rain', zwareregen: 'heavy', sneeuw: 'snow', onweer: 'thunder',
  };
  const TIME_WORDS = { dag: 'day', ochtend: 'dawn', avond: 'dusk', nacht: 'night' };
  function forcedScene() {
    if (state.forcedScene) return state.forcedScene;
    const m = location.hash.match(/weer=([a-z,0-9]+)/i);
    if (!m) return null;
    const parts = m[1].toLowerCase().split(',');
    const kind = SCENE_WORDS[parts[0]];
    if (!kind) return null;
    return { kind, time: TIME_WORDS[parts[1]] || 'day', wind: Number(parts[2]) || 10, sun: parts[1] === 'avond' ? 0.97 : parts[1] === 'ochtend' ? 0.03 : 0.45 };
  }

  /** Day, dawn, dusk or night from today's sunrise and sunset, plus how far the sun is along. */
  function dayPhase(entry, now) {
    const t = Date.now();
    const today = entry && entry.days ? entry.days.find((d) => d.date === ymd(new Date())) : null;
    if (today && today.sunrise && today.sunset) {
      const sr = today.sunrise, ss = today.sunset, min = 60000;
      let time = 'day';
      if (t < sr - 40 * min || t > ss + 40 * min) time = 'night';
      else if (t < sr + 50 * min) time = 'dawn';
      else if (t > ss - 50 * min) time = 'dusk';
      return { time, sun: Math.min(1, Math.max(0, (t - sr) / (ss - sr))) };
    }
    const hh = +hourFormat.format(new Date());
    const night = now ? now.isDay === false : hh < 8 || hh >= 17;
    return { time: night ? 'night' : 'day', sun: Math.min(1, Math.max(0, (hh - 8) / 9)) };
  }

  function sceneFor(entry, now) {
    const forced = forcedScene();
    if (forced) return forced;
    const phase = dayPhase(entry, now);
    if (!now) return { kind: 'partly', time: phase.time, wind: 10, sun: phase.sun };
    const wind = Math.max(now.wind || 0, (now.gusts || 0) * 0.7);
    return { kind: sceneKind(now.code), time: phase.time, wind: Math.round(wind), sun: Math.round(phase.sun * 100) / 100 };
  }

  /** The large character for the scene. */
  function buddyKind(scene) {
    const night = scene.time === 'night';
    if (scene.wind >= 39 && ['clear', 'partly', 'cloudy'].includes(scene.kind)) return 'wind';
    return {
      clear: night ? 'clearNight' : 'sunny', partly: night ? 'partlyCloudyNight' : 'partlyCloudy', cloudy: 'cloudy', fog: 'fog',
      drizzle: 'chanceOfRain', rain: 'rain', heavy: 'heavyRain', snow: 'snow', thunder: 'thunder',
    }[scene.kind] || 'cloudy';
  }

  /** Which colour goes behind the character. */
  const skyOf = (scene) => (scene.time === 'night' ? 'night' : scene.wind >= 39 && ['clear', 'partly'].includes(scene.kind) ? 'cloudy' : scene.kind);

  function cardHTML(place, entry, now, scene) {
    const measured = measuredNow(entry);
    const temp = now ? (measured ? measured.temp : now.temp) : null;
    const today = entry && entry.days ? upcomingDays(entry)[0] : null;
    const noLocation = now && place.here && place.fallback; // then this isn't really where you are
    const text = now || forcedScene() ? sceneText(scene.kind, scene.time, scene.wind) : state.loading ? T('Even kijken…') : T('Geen weerdata');
    const warnings = [now && state.messages.forecast, state.messages.measured].filter(Boolean);
    return heroHTML({
      sky: skyOf(scene), time: scene.time, kind: buddyKind(scene), label: text, temp, live: true,
      line: today ? `Max. ${deg(today.max)} · min. ${deg(today.min)}` : '',
      note: noLocation ? cap(T('locatie staat uit')) : '', warnings,
    });
  }

  /** The big card on Vandaag, and on the info screen of a day. */
  function heroHTML({ sky, time, kind, label, temp, text, live, line, note, warnings = [] }) {
    const number = temp != null ? degNum(temp) : '–';
    return `<div class="card-wrap" data-sky="${sky}" data-time="${time}">
        <div class="now-card">
          <div class="mascot">${buddy(kind, label, true)}</div>
          <div class="big-temp${number.length > 2 ? ' long' : ''}" aria-label="${temp != null ? `${number} ${T('graden')}` : T('Geen temperatuur')}">${number}${temp != null ? '<i></i>' : ''}</div>
          <div class="condition"${live ? ' aria-live="polite"' : ''}>${esc(text || label)}</div>
          ${line ? `<div class="minmax">${line}</div>` : ''}
          ${note ? `<div class="source">${note}</div>` : ''}
          ${warnings.map((w) => `<div class="warning-line">${esc(w)}</div>`).join('')}
        </div>
      </div>`;
  }

  function emptyHTML() {
    if (state.loading) return `<div class="empty"><p>${T('Weer ophalen…')}</p></div>`;
    return `<div class="empty"><h2>${T('Geen weerdata')}</h2><p>${esc(state.messages.forecast || T('Het weer kon nog niet worden opgehaald.'))}</p>
      <button class="primary-button" data-action="retry">${T('Opnieuw proberen')}</button></div>`;
  }

  /** The recent measurement at a KNMI station, if there is one. */
  const measuredNow = (entry) => (entry && entry.measured && Date.now() - entry.measured.time < MEASURED_MAX_AGE ? entry.measured : null);

  /** The hours to show: one day, or without a date the next 24 hours. Past hours are left out. */
  function shownHours(entry, date) {
    const now = Date.now();
    return entry.hours
      .filter((x) => x.time > now - 3600000 && (date ? ymd(new Date(x.time)) === date : x.time <= now + 24 * 3600000))
      .map((hour) => {
        // "Nu" is the same weather and temperature as at the top of the screen.
        const current = hour.time <= now, latest = current && nowOf(entry), measured = current && measuredNow(entry);
        return latest ? { ...hour, code: latest.code ?? hour.code, isDay: latest.isDay, temp: measured ? measured.temp : latest.temp } : hour;
      });
  }

  /** Pills with the weather per hour, for those hours. */
  function hoursHTML(entry, date) {
    const shown = shownHours(entry, date);
    const hasProb = shown.some((x) => x.prob != null);
    return shown.map((x) => {
      const current = x.time <= Date.now();
      const hh = hourFormat.format(new Date(x.time));
      return `<div class="hour${current ? ' current' : ''}">
        <div class="hour-time">${current ? T('Nu') : `${hh}:00`}</div>
        ${buddy(iconKind(x.code, x.isDay), wmo(x.code, x.isDay).label)}
        <div class="hour-temp">${deg(x.temp)}</div>
        <div class="hour-prob${x.prob >= 10 ? '' : ' dry'}">${hasProb ? pct(x.prob) : ''}</div>
      </div>`;
    }).join('');
  }

  /** One row per day; the bar runs from the lowest to the highest temperature, on the same scale for the whole week. */
  function daysHTML(days) {
    const known = days.filter((d) => d.max != null && d.min != null);
    const low = Math.min(...known.map((d) => d.min)), span = Math.max(Math.max(...known.map((d) => d.max)) - low, 1);
    const at = (t) => Math.round(((t - low) / span) * 1000) / 10;
    return days.map((d) => {
      const label = wmo(d.code, true).label, bar = d.max != null && d.min != null;
      return `<button class="day-row" data-action="open-day" data-day="${d.date}">
          <span class="day-text"><b>${cap(dayLabel(d.date).split(' ')[0])}</b><small>${esc(dateFormatShort(d.date))}</small></span>
          ${buddy(iconKind(d.code, true), label)}
          <span class="day-low">${deg(d.min)}</span>
          <span class="day-bar" aria-hidden="true">${bar ? `<i style="left:${at(d.min)}%;right:${Math.round((100 - at(d.max)) * 10) / 10}%"></i>` : ''}</span>
          <b class="day-high">${deg(d.max)}</b>
        </button>`;
    }).join('');
  }

  /** The place in the top card of Week and Maand; opens Plaatsen. */
  const placeHTML = (place) => `<button class="report-source lead-place" data-action="menu" aria-label="${T('Plaats')}: ${esc(placeName(place))}. ${T('Kies een andere plaats')}">${place.here ? ICON.location : ICON.pin}<span>${esc(placeName(place))}</span></button>`;

  /** The white card at the top of Week and Maand, with the weather that is there most often as character. */
  function leadHTML(cls, days, place, inside) {
    const counts = {};
    days.forEach((d) => { const k = iconKind(d.code, true); counts[k] = (counts[k] || 0) + 1; });
    const kind = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || 'cloudy';
    const example = days.find((d) => iconKind(d.code, true) === kind);
    return `<section class="now-card report-lead ${cls}" data-sky="${example ? sceneKind(example.code) : 'fog'}" data-time="day">
        <div class="mascot" aria-hidden="true">${buddy(kind, '', true)}</div>
        ${placeHTML(place)}
        ${inside}
      </section>`;
  }

  /** "Natte week" and "Donderdag kans op sneeuw", worked out from the forecast itself. */
  function weekWords(days) {
    const en = state.lang === 'en';
    const name = (d) => {
      const label = dayLabel(d.date);
      return !en ? label.toLowerCase() : label === T('Vandaag') || label === T('Morgen') ? label.toLowerCase() : `on ${label}`;
    };
    const wet = days.filter((d) => d.prob >= 50 || d.precip >= 1).length;
    const title = T(wet >= 5 ? 'Natte week' : wet >= 3 ? 'Wisselvallige week' : wet >= 1 ? 'Overwegend droge week' : 'Droge week');
    const find = (kind) => days.find((d) => sceneKind(d.code) === kind);
    const thunder = find('thunder'), special = thunder || find('snow'), what = thunder ? T('kans op onweer') : T('kans op sneeuw');
    const highs = days.filter((d) => d.max != null).map((d) => d.max);
    const from = highs.length ? deg(Math.min(...highs)) : '–', to = highs.length ? deg(Math.max(...highs)) : '–';
    return {
      title,
      text: special ? cap(en ? `${what} ${name(special)}` : `${name(special)} ${what}`)
        : from === to ? (en ? `Around ${to} by day` : `Overdag rond ${to}`) : en ? `${from} to ${to} by day` : `Overdag ${from} tot ${to}`,
    };
  }

  const dateFormatShort = (date) => formats.shortDate.format(dateOf(date)).replace('.', '');

  const hasWarning = () => {
    const r = state.national && state.national.report;
    return !!r && r.sections.some((x) => /^waarschuwing/i.test(x.title) && !/geen waarschuwing/i.test(x.text));
  };

  /** One row in the card with rows: a name with a small line below it, and the number on the right. */
  const factHTML = (icon, label, note, value) => `<div class="fact"><span class="fact-icon">${icon}</span><span class="fact-text"><b>${label}</b><small>${note}</small></span><b class="fact-value">${value}</b></div>`;

  /** Sunrise and sunset, with the sun on its way in between; before and after that it is a moon at the start or the end.
      For another day than today the whole bar is filled, with the sun in the middle. `note` is a line above the bar. */
  function sunHTML(day, note = '', today = true) {
    const up = day && day.sunrise, down = day && day.sunset, t = Date.now();
    const known = up && down && down > up;
    const at = !known ? 0 : today ? Math.round(Math.min(1, Math.max(0, (t - up) / (down - up))) * 1000) / 10 : 50;
    const night = today && (t < up || t > down);
    const bar = `<div class="sun-bar${known && night ? ' night' : ''}" aria-hidden="true">${known ? `<i style="width:${today ? at : 100}%"></i><u style="left:${at}%"></u>` : ''}</div>`;
    return `<div class="sun"><span><small>${T('Zon op')}</small><b>${up ? fmtTime(up) : '–'}</b></span><div class="sun-middle">${note ? `<small>${note}</small>` : ''}${bar}</div><span class="sun-down"><small>${T('Zon onder')}</small><b>${down ? fmtTime(down) : '–'}</b></span></div>`;
  }

  function todayHTML(entry, now) {
    if (!entry || !entry.hours || !now) return emptyHTML();
    const today = upcomingDays(entry)[0];
    const row = factHTML;
    const wind = [now.wind != null ? compass(now.windDir) : '', now.gusts != null ? `${T('stoten')} ${Math.round(now.gusts)} ${T('km/u')}` : ''].filter(Boolean).join(', ');
    return `<div class="hours" aria-label="${T('Weer per uur')}">${hoursHTML(entry)}</div>
      <div class="facts">
        ${row(ICON.umbrella, T('Neerslag'), today && today.precip != null ? `${num(Math.round(today.precip * 10) / 10)} mm ${T('vandaag')}` : '–', today ? pct(today.prob) : '–')}
        ${row(ICON.wind, 'Wind', wind || '–', now.wind != null ? `${Math.round(now.wind)} ${T('km/u')}` : '–')}
        ${row(ICON.thermometer, T('Voelt als'), `${T('Luchtvochtigheid')} ${now.humidity != null ? `${Math.round(now.humidity)}%` : '–'}`, now.feels != null ? deg(now.feels) : '–')}
      </div>
      ${sunHTML(today)}`;
  }

  const thisMonth = () => ymd(new Date()).slice(0, 7);
  const shiftMonth = (month, n) => { const d = new Date(`${month}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };

  function monthHTML(place) {
    const month = state.month, first = `${month}-01`, today = ymd(new Date());
    const count = +addDays(`${shiftMonth(month, 1)}-01`, -1).slice(8);
    const lead = (dateOf(first).getUTCDay() + 6) % 7; // weeks start on Monday
    const days = Array.from({ length: count }, (_, i) => dayInfo(addDays(first, i)));
    const cells = days.map((d) => {
      const known = d.type !== 'normal' && d.type !== 'none';
      const label = known ? wmo(d.code, true).label : d.type === 'normal' ? T('nog geen verwachting') : T('geen gegevens');
      const temp = known ? d.max : d.normal ? d.normal.max : null;
      return `<button class="cell ${known ? '' : 'normal'}${d.date === today ? ' today' : ''}${d.type === 'past' ? ' past' : ''}" data-action="open-day" data-day="${d.date}" aria-label="${esc(formats.longDateFormat.format(dateOf(d.date)))}, ${label}${temp != null ? `, ${known ? '' : `${T('gemiddeld')} `}${degNum(temp)} ${T('graden')}` : ''}">
        <span class="cell-day">${+d.date.slice(8)}</span>${known ? buddy(iconKind(d.code, true), '') : '<span class="cell-none"></span>'}<span class="cell-temp">${temp != null ? deg(temp) : ''}</span></button>`;
    }).join('');
    const past = days.filter((d) => d.type === 'past');
    const rain = past.reduce((s, d) => s + (d.precip || 0), 0);
    const mean = past.reduce((s, d) => s + (d.max + d.min) / 2, 0) / past.length;
    const averages = days.some((d) => d.type === 'normal');
    const facts = past.length ? `${T('gemiddeld')} ${deg(mean)}, ${num(Math.round(rain))}\u00a0mm ${T('neerslag')}` : averages ? T('Grijs: gemiddelde van 10 jaar') : '';
    const note = state.messages.month ? state.messages.month
      : monthBusy && !past.length && days.every((d) => d.type === 'none') ? T('Maand ophalen…')
      : averages && past.length ? T('Grijs: gemiddelde van 10 jaar') : '';
    const step = (n, label, off) => `<button class="${n < 0 ? 'prev' : 'next'}" data-action="month-step" data-step="${n}" aria-label="${T(label)}"${off ? ' disabled' : ''}>${ICON.chevron}<span>${cap(formats.monthOnly.format(new Date(`${shiftMonth(month, n)}-15T12:00:00Z`)))}</span></button>`;
    return `${leadHTML('month-lead', days.filter((d) => d.type !== 'normal' && d.type !== 'none'), place, `<h1>${cap(formats.monthName.format(new Date(`${first}T12:00:00Z`)))}</h1><p>${cap(facts)}</p>`)}
      <section class="month-card">
        <div class="calendar" style="--rows:${Math.ceil((lead + count) / 7)}">
          ${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((d) => `<span class="weekday">${T(d)}</span>`).join('')}
          ${lead ? `<span style="grid-column:span ${lead}"></span>` : ''}${cells}
        </div>
        ${note ? `<p class="month-note">${esc(note)}</p>` : ''}
        <div class="month-nav">${step(-1, 'Vorige maand', month <= shiftMonth(thisMonth(), -12))}${step(1, 'Volgende maand', month >= shiftMonth(thisMonth(), 11))}</div>
      </section>`;
  }

  /** The info screen of one day: a weather card, the hours if there are any, and details. */
  function dayHTML(place, entry) {
    if (!state.dayOpen) return { card: '', below: '' };
    const d = dayInfo(state.dayOpen);
    const row = factHTML;
    const card = (sky, kind, label, temp, text, line, note) => heroHTML({ sky, time: 'day', kind, label, temp, text, line, note });
    if (d.type === 'normal' || d.type === 'none') {
      const n = d.normal;
      return {
        card: card('fog', 'cloudy', T('Nog geen verwachting'), n ? n.max : null, d.date < ymd(new Date()) ? T('Geen gegevens') : T('Nog geen verwachting'), n ? T('Gemiddeld rond deze datum') : '', ''),
        below: `${n ? `<div class="facts">
          ${row(ICON.sun, T('Overdag'), T('Max. gemiddeld'), deg(n.max))}
          ${row(ICON.thermometer, T("'s Nachts"), T('Min. gemiddeld'), deg(n.min))}
          ${row(ICON.umbrella, T('Neerslag'), T('Kans op een natte dag'), `${n.prob}%`)}
        </div>` : ''}<div class="report-card day-note"><p>${n ? T('Het weer is hooguit 16 dagen vooruit te voorspellen. Daarom zie je hier hoe het rond deze datum gemiddeld was in de afgelopen 10 jaar.') : esc(state.messages.month || T('Er zijn nog geen gegevens voor deze dag.'))}</p></div>`,
      };
    }
    const label = wmo(d.code, true).label, past = d.type === 'past';
    const source = { past: T('Volgens het weermodel'), forecast: T('Verwachting'), unsure: T('Onzekere verwachting') }[d.type];
    const hours = !past && entry && entry.hours ? hoursHTML(entry, d.date) : '';
    const mm = d.precip != null ? `${num(Math.round(d.precip * 10) / 10)} mm` : '–';
    return {
      card: card(sceneKind(d.code), iconKind(d.code, true), label, d.max, label, `Max. ${deg(d.max)} · min. ${deg(d.min)}`, source),
      below: `${hours ? `<div class="hours" aria-label="${T('Weer per uur')}">${hours}</div>` : ''}
        <div class="facts">
          ${past ? row(ICON.umbrella, T('Neerslag'), T('Over de hele dag'), mm) : row(ICON.umbrella, T('Neerslag'), `${mm} ${T('verwacht')}`, pct(d.prob))}
          ${row(ICON.wind, 'Wind', d.windDir != null ? `${T('Uit')} ${compass(d.windDir)}` : '–', d.wind != null ? `${Math.round(d.wind)} ${T('km/u')}` : '–')}
          ${row(ICON.thermometer, T('Normaal'), d.normal ? `${d.normal.prob}% ${T('kans op regen')}` : '–', d.normal ? `${deg(d.normal.max)} ${T('en')} ${deg(d.normal.min)}` : '–')}
        </div>
        ${sunHTML(d, d.sun != null ? `${num(Math.round(d.sun / 360) / 10)} ${T('uur zon')}` : '', d.date === ymd(new Date()))}`,
    };
  }

  /** The parts of the report to choose from; a line that there are no warnings is left out. */
  function reportParts() {
    const n = state.national;
    if (!n || !n.report) return [];
    const warning = (x) => /^waarschuwing/i.test(x.title);
    const parts = n.report.sections.filter((x) => !warning(x) || hasWarning()).map((x) => ({ ...x, alert: warning(x) }));
    if (n.longTerm) parts.push({ title: T('Verder vooruit'), text: n.longTerm });
    return parts;
  }

  /** The parts of the report, sorted by day: "Vanmiddag" becomes "Middag" next to "Vandaag". */
  function partGroups(parts, heading) {
    const groups = [['Vandaag', /^(van|vandaag|komende nacht)/i], ['Morgen', /^morgen/i], ['Later', /./]].map(([name, test]) => ({ name, test, parts: [] }));
    parts.forEach((x) => groups.find((g) => g.test.test(x.title)).parts.push(x));
    return groups.filter((g) => g.parts.length).map((g) => {
      const used = new Set();
      return { name: g.name, parts: g.parts.map((x) => {
        const time = g.name !== 'Later' && ['ochtend', 'middag', 'avond', 'nacht', 'overdag'].find((t) => x.title.toLowerCase().endsWith(t));
        const label = time && !used.has(time) ? T(cap(time)) : heading(x.title);
        if (time) used.add(time);
        return { part: x, label };
      }) };
    });
  }

  /** Only the first sentence of KNMI's headline; the rest is in the parts below. */
  const firstSentence = (t) => t.replace(/^(.{12,}?)[.!?]\s+\S.*$/s, '$1').replace(/\.$/, '');

  function reportHTML(scene) {
    const n = state.national, r = n && n.report;
    if (!r) {
      return `<div class="page-head"><h1>${T('Weerbericht')}</h1></div><div class="empty">${state.loading ? `<p>${T('Weerbericht ophalen…')}</p>` : `<h2>${T('Geen weerbericht')}</h2><p>${esc(state.messages.national || T('Het weerbericht kon nog niet worden opgehaald.'))}</p>
        <button class="primary-button" data-action="retry">${T('Opnieuw proberen')}</button>`}</div>`;
    }
    const parts = reportParts();
    const alert = parts.find((x) => x.alert), tiles = parts.filter((x) => !x.alert);
    // A warning always shows in its own card; the card at the bottom starts with the first part of the day.
    const part = parts.find((x) => x.title === state.reportPart) || tiles[0] || alert;
    const calm = !alert && r.sections.some((x) => /^waarschuwing/i.test(x.title));
    const english = (dutch) => (state.lang === 'en' && state.english[dutch]) || null;
    const text = (tag, dutch) => (dutch ? `<${tag} lang="${english(dutch) ? 'en' : 'nl'}">${esc(english(dutch) || dutch)}</${tag}>` : '');
    const heading = (title) => english(title) || T(title);
    const partHTML = (part) => {
      if (!runsOn(part)) return `<h3>${esc(heading(part.title))}</h3>${text('p', part.text)}`;
      const whole = english(dutchText(part));
      if (!whole) return `<p lang="nl"><strong>${esc(part.title)}</strong> ${esc(part.text)}</p>`;
      const start = heading(part.title);
      return whole.toLowerCase().startsWith(start.toLowerCase())
        ? `<p lang="en"><strong>${esc(whole.slice(0, start.length))}</strong>${esc(whole.slice(start.length))}</p>` : `<p lang="en">${esc(whole)}</p>`;
    };
    const texts = reportTexts();
    const note = state.lang !== 'en' ? '' : texts.every(english) ? ', translated automatically'
      : state.translation === 'busy' ? ', translating…'
        : state.translation === 'off' ? ', in Dutch. Translation is not switched on in Cloudflare yet' : ', not translated yet';
    const button = (x, inside, cls, name) => `<button data-action="report-part" aria-label="${esc(name)}${cls === 'alert-card' ? `: ${esc(english(x.text) || x.text)}` : ''}" data-i="${parts.indexOf(x)}" aria-pressed="${x === part}" class="${cls}${x === part ? ' on' : ''}">${inside}</button>`;
    const headline = r.headline || T('Weerbericht');
    const groups = partGroups(tiles, heading).map(({ name, parts: list }) => `<span class="part-day">${T(name)}</span>
        <div class="part-row" style="--n:${list.length === 4 ? 2 : Math.min(3, list.length)}">${list.map(({ part: x, label }) => button(x, `<span>${esc(label)}</span>`, 'part-tile', heading(x.title))).join('')}</div>`).join('');
    return `<section class="now-card report-lead" data-sky="${skyOf(scene)}" data-time="${scene.time}">
        <div class="mascot" aria-hidden="true">${buddy(buddyKind(scene), '', true)}</div>
        <div class="report-source">KNMI${r.issued ? ` · ${formats.headDateTime.format(new Date(r.issued)).replace(',', '')}` : ''}</div>
        <h1 lang="${english(headline) ? 'en' : 'nl'}">${esc(firstSentence(english(headline) || headline))}</h1>
        ${calm ? `<p>${T('Geen waarschuwingen')}</p>` : ''}
      </section>
      ${alert ? button(alert, `<i>${ICON.warning}</i>${text('em', alert.text)}`, 'alert-card', T('Waarschuwing')) : ''}
      <div class="parts">${groups}</div>
      ${part ? `<section class="report-card part" aria-live="polite">${parts.map((x) => `<div${x === part ? ' class="shown"' : ''}>${partHTML(x)}</div>`).join('')}</section>` : ''}
      ${note ? `<footer class="footer"><div>${T('Landelijk weerbericht van het KNMI')}${note}</div></footer>` : ''}`;
  }

  /** Smaller sizes for a small iPhone, and for a report with long parts, so that nothing has to be scrolled. */
  function fitReport() {
    const page = document.getElementById(tab);
    const small = scroller.clientHeight < 815;
    document.querySelector('.page').classList.toggle('small', small); // the same for all tabs
    document.getElementById('sheet').classList.toggle('small', small);
    if (tab !== 'report') return;
    for (const [compact, smallest] of [[false, 15.5], [true, 13]]) {
      page.classList.toggle('compact', compact);
      for (let size = 17; size >= smallest; size -= 0.5) {
        page.style.setProperty('--report', `${size}px`);
        if (scroller.scrollHeight <= scroller.clientHeight) return;
      }
    }
  }

  function weekHTML(place, entry, now) {
    if (!entry || !entry.hours || !now) return emptyHTML();
    const days = upcomingDays(entry), words = weekWords(days);
    return `${leadHTML('week-lead', days, place, `<h1>${esc(words.title)}</h1><p>${esc(words.text)}</p>`)}
      <div class="week">${daysHTML(days)}</div>`;
  }

  // ---------------------------------------------------------------- rendering

  /**
   * As a Home Screen app, iOS can start the page below the status bar while the page
   * keeps the height of the whole screen. The bottom then falls off the screen by the
   * height of the status bar. This measures that part and keeps it out of the layout.
   */
  function fitScreen() {
    const root = document.documentElement;
    const full = root.clientHeight;
    let visible = Math.min(full, window.innerHeight || full);
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;width:0;height:env(safe-area-inset-top);visibility:hidden';
    document.body.appendChild(probe);
    const topInset = probe.offsetHeight;
    probe.remove();
    const s = window.screen, long = Math.max(s.width, s.height);
    const portrait = window.innerWidth <= Math.min(s.width, s.height) + 1;
    if (navigator.standalone && /iPhone/.test(navigator.userAgent) && portrait && topInset < 1 && visible > long - 20) {
      const bar = { 667: 20, 736: 20, 812: 50, 844: 47, 926: 47, 896: 48, 852: 59, 932: 59, 912: 68 }[long] || 62;
      visible = long - bar;
    }
    const cut = Math.max(0, Math.round(full - visible));
    const value = `${cut}px`;
    if (root.style.getPropertyValue('--cut') === value) return false;
    root.style.setProperty('--cut', value);
    if (cut > 0 && long > 740) root.style.setProperty('--safe-bottom', '34px');
    else root.style.removeProperty('--safe-bottom');
    return true;
  }
  function refit() {
    if (built) { fitScreen(); fitReport(); }
  }

  const NAV = [
    ['home', 'Vandaag', 'M4 11.200 12 4.500l8 6.700V18a2 2 0 0 1-2 2h-3.200v-5a2.800 2.800 0 0 0-5.600 0v5H6a2 2 0 0 1-2-2z'],
    ['report', 'Weerbericht', 'M7 3.500h7.500L19 8v10a2.500 2.500 0 0 1-2.500 2.500h-9.500A2.500 2.500 0 0 1 4.500 18V6A2.500 2.500 0 0 1 7 3.500zM14 3.800V8.500h4.800M8.200 12.500h7.300M8.200 16.200h5'],
    ['map', 'Kaart', 'M9 5 4.500 6.800v12.700L9 17.700l6 1.800 4.500-1.800V5L15 6.800zM9 5v12.700M15 6.800v12.700'],
    ['week', 'Week', 'M5 9.500h14M8 3.500v3M16 3.500v3M6.500 5h11A2.500 2.500 0 0 1 20 7.500v10a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 17.500v-10A2.500 2.500 0 0 1 6.500 5zM8 13.500h.01M12 13.500h.01M16 13.500h.01M8 16.800h.01M12 16.800h.01'],
    ['month', 'Maand', 'M5 8.800h14M8 3.500v3M16 3.500v3M6.500 5h11A2.500 2.500 0 0 1 20 7.500v10a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 17.500v-10A2.500 2.500 0 0 1 6.500 5zM4 12.500h16M4 16.200h16M9.300 9v11M14.700 9v11'],
    ['settings', 'Instellingen', 'M4 7.500h8M17 7.500h3M4 16.500h3M12 16.500h8M14.500 5a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM9.500 14a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z'],
  ].filter(([id]) => RELAY || id !== 'report');

  let built = false;
  let rainMap = null; // the Kaart tab, see map.js
  let scroller = null;
  function build() {
    document.getElementById('app').innerHTML = `${BUDDY_DEFS}
      <div class="backdrop" aria-hidden="true"><i></i><i></i><i></i></div>
      <main id="scroller" class="scroller"><div class="page">
        <header class="top with-home">${homeButton(state.lang)}${wordmark()}<span id="date"></span><button class="place-button" id="place" data-action="menu"></button>
          <button class="round-button" id="places-button" data-action="menu"></button></header>
        <div data-tab="home"><section id="card"></section><div id="today"></div></div>
        <div data-tab="report" id="report" hidden></div>
        <div data-tab="map" id="map" hidden></div>
        <div data-tab="week" id="week" hidden></div>
        <div data-tab="month" id="month" hidden></div>
        <div data-tab="settings" hidden>${settingsHTML()}</div>
      </div></main>
      <div class="refreshing" aria-hidden="true"></div>
      <nav class="nav" style="--tabs:${NAV.length}" aria-label="${T('Navigatie')}">${NAV.map(([id, label, d]) => `<button data-action="${id}" data-nav="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span>${T(label)}</span></button>`).join('')}</nav>
      <div class="dim" id="dim" data-action="close-sheet" hidden></div>
      <section class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1" hidden>
        <div class="sheet-grab" aria-hidden="true"></div>
        <header class="sheet-head"><h2 id="sheet-title"></h2><button class="round-button" data-action="close-sheet" aria-label="${T('Sluit')}">${ICON.close}</button></header>
        <div class="sheet-body">
          <div data-sheet="day"><section id="day-card"></section><div id="day-below"></div></div>
          <div data-sheet="menu">${searchHTML()}</div>
        </div>
      </section>`;
    sheet = null;
    fitScreen();
    scroller = document.getElementById('scroller');
    if (rainMap) rainMap.hide();
    const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    rainMap = buitjeMap(document.getElementById('map'), {
      lang: state.lang, demo: DEMO && DEMO.map,
      icons: { plus: svg('M12 5v14M5 12h14'), minus: svg('M5 12h14'), here: ICON.location, play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l11-6.500z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>', pause: svg('M8.500 6v12M15.500 6v12') },
      knownPlace: () => (DEMO ? { lat: 52.089, lon: 5.095, at: Date.now() } : LS.get('buitje.location', null)), // the exact spot, not the middle of the town
      savePlace: (loc) => LS.set('buitje.location', loc),
      chosenPlace: () => (state.view.type === 'place' ? state.view.place : null),
    });
    if (tab === 'map') requestAnimationFrame(() => rainMap.show());
    addPull(scroller);
    addSheetSwipe(document.getElementById('sheet'));
    built = true;
  }

  let tab = 'home';
  const tabScroll = { home: 0, map: 0, report: 0, week: 0, month: 0, settings: 0 };
  /** Switches between the tabs; tapping the open tab goes back to the top. */
  function showTab(next) {
    if (next === tab) { scroller.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    tabScroll[tab] = scroller.scrollTop;
    tab = next;
    render();
    if (tab === 'map') rainMap.show(); else rainMap.hide();
    scroller.scrollTop = tabScroll[tab];
    if (tab === 'report') translateReport(); // tries again if it didn't work before
  }

  let sheet = null; // 'menu' (Plaatsen) or 'day': the screen that is open on top of the tab
  let sheetFrom = null;
  function openSheet(name) {
    const el = document.getElementById('sheet'), dim = document.getElementById('dim');
    sheet = name;
    sheetFrom = document.activeElement;
    render();
    el.querySelectorAll('[data-sheet]').forEach((x) => { x.hidden = x.dataset.sheet !== name; });
    el.classList.toggle('full', name === 'menu'); // keeps its height while the search results change
    el.hidden = dim.hidden = false;
    el.querySelector('.sheet-body').scrollTop = 0;
    el.style.transform = dim.style.opacity = '';
    el.getBoundingClientRect(); // so that it slides from below
    el.classList.add('open');
    dim.classList.add('open');
    markSheet();
    el.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!sheet) return;
    const el = document.getElementById('sheet'), dim = document.getElementById('dim');
    if (sheet === 'menu') { clearSearch(); if (el.contains(document.activeElement)) document.activeElement.blur(); }
    sheet = null;
    el.classList.remove('open', 'dragging');
    dim.classList.remove('open');
    el.style.transform = dim.style.opacity = '';
    markSheet();
    if (sheetFrom && sheetFrom.isConnected) sheetFrom.focus({ preventScroll: true });
    setTimeout(() => { if (!sheet) el.hidden = dim.hidden = true; }, 340);
  }
  /** The tab behind an open sheet can't be used, and the bar at the top gets just as dark. */
  function markSheet() {
    document.querySelectorAll('#scroller, .nav').forEach((x) => { x.inert = !!sheet; });
    applyTheme();
  }

  /** Swiping down closes the sheet: from the top part always, further down when its content is at the top. */
  function addSheetSwipe(el) {
    const body = el.querySelector('.sheet-body'), dim = document.getElementById('dim');
    let start = null, dy = 0, on = false;
    el.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      start = sheet && e.touches.length === 1 && (!body.contains(e.target) || body.scrollTop <= 0) ? { x: t.clientX, y: t.clientY, time: e.timeStamp } : null;
      dy = 0; on = false;
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (!start) return;
      const t = e.touches[0], x = t.clientX - start.x;
      dy = t.clientY - start.y;
      if (!on) {
        if (Math.abs(x) < 6 && Math.abs(dy) < 6) return;
        if (dy <= 0 || Math.abs(x) > dy) { start = null; return; } // scrolling, or swiping through the hours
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
      if (e.type === 'touchend' && (dy > 120 || fast)) closeSheet();
      else el.style.transform = dim.style.opacity = '';
    };
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
  }

  function markNav() {
    for (const el of document.querySelectorAll('[data-tab]')) el.hidden = el.dataset.tab !== tab;
    document.querySelector('.page').classList.toggle('fit', tab !== 'settings');
    if (RELAY) document.querySelector('[data-nav="report"]').classList.toggle('alert', hasWarning());
    const button = document.getElementById('places-button');
    button.hidden = tab !== 'home'; // Week and Maand have their own place button
    setHTML('places-button', ICON.pin);
    button.setAttribute('aria-label', T('Plaatsen'));
    for (const b of document.querySelectorAll('.nav button')) {
      b.classList.toggle('on', b.dataset.nav === tab);
      if (b.dataset.nav === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
  }

  const drawn = {};
  /** Only touches the page where something changed, so the character keeps moving smoothly. */
  function setHTML(id, html) {
    if (drawn[id] === html) return;
    drawn[id] = html;
    document.getElementById(id).innerHTML = html;
  }

  function render() {
    if (!built) build();
    const place = currentPlace();
    const entry = state.forecasts[placeKey(place)];
    const now = entry && entry.hours ? nowOf(entry) : null;
    const scene = sceneFor(entry, now);
    // Vandaag shows the place next to the button that changes it, with a short date so that long names fit.
    const placeButton = document.getElementById('place');
    placeButton.hidden = tab !== 'home';
    placeButton.setAttribute('aria-label', `${T('Plaats')}: ${placeName(place)}. ${T('Kies een andere plaats')}`);
    setHTML('place', `${place.here ? ICON.location : ICON.pin}<span class="place-name">${esc(placeName(place))}</span>`);
    // At the right on the other tabs; next to the logo where the place is at the right.
    document.getElementById('date').classList.toggle('right', tab !== 'home');
    setHTML('date', esc((tab === 'home' ? formats.headDate : formats.longDateFormat).format(new Date())));
    const strip = document.querySelector('.parts');
    const partsLeft = strip ? strip.scrollLeft : 0;
    setHTML('report', reportHTML(scene));
    const newStrip = document.querySelector('.parts');
    if (newStrip && newStrip !== strip) newStrip.scrollLeft = partsLeft;
    setHTML('card', cardHTML(place, entry, now, scene));
    const before = document.querySelector('#today .hours');
    const left = before ? before.scrollLeft : 0;
    setHTML('today', todayHTML(entry, now));
    const after = document.querySelector('#today .hours');
    if (after && after !== before) after.scrollLeft = left;
    setHTML('week', weekHTML(place, entry, now));
    if (tab === 'month') setHTML('month', monthHTML(place));
    if (sheet) setHTML('sheet-title', sheet === 'menu' ? T('Plaatsen') : state.dayOpen ? cap(esc(formats.longDateFormat.format(dateOf(state.dayOpen)))) : '');
    if (sheet === 'day') {
      const day = dayHTML(place, entry);
      setHTML('day-card', day.card);
      const old = document.querySelector('#day-below .hours'), at = old ? old.scrollLeft : 0;
      setHTML('day-below', day.below);
      const strip = document.querySelector('#day-below .hours');
      if (strip && strip !== old) strip.scrollLeft = at;
    }
    setHTML('places', placesHTML());
    setHTML('updated', esc(updatedText()));
    setHTML('theme', themeHTML());
    setHTML('language', languageHTML());
    markNav();
    fitReport();
  }

  /** Hours start at 08:00; the night is a swipe to the left. */
  function startAtMorning(el) {
    const strip = el.querySelector('.hours');
    const morning = strip && [...strip.children].find((h) => h.textContent.trim().startsWith('08:00'));
    if (morning) strip.scrollLeft = morning.offsetLeft - strip.firstElementChild.offsetLeft;
  }

  function showSpinner(on) {
    const s = document.querySelector('.refreshing');
    if (s) s.classList.toggle('visible', on);
  }

  /** Pull the page down to refresh. */
  function addPull(el) {
    let startY = null;
    el.addEventListener('touchstart', (e) => { startY = el.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    el.addEventListener('touchend', (e) => {
      if (startY != null && e.changedTouches[0].clientY - startY > 110 && el.scrollTop <= 0 && !state.loading) { refresh(true); if (tab === 'month') refreshMonth(true); }
      startY = null;
    });
  }

  // ---------------------------------------------------------------- Plaatsen and Instellingen
  // Both have text fields, so they are built once and only their changing parts are redrawn.

  const DEMO_SCENES = [
    ['Zon', 'zon,dag,8'], ['Half bewolkt', 'halfbewolkt,dag,14'], ['Regen', 'regen,dag,25'], ['Onweer', 'onweer,dag,45'],
    ['Sneeuw', 'sneeuw,dag,10'], ['Mist', 'mist,ochtend,4'], ['Storm', 'bewolkt,dag,70'], ['Zonsondergang', 'zon,avond,12'],
    ['Heldere nacht', 'zon,nacht,6'], ['Regen in de nacht', 'regen,nacht,30'], ['Echt weer', ''],
  ];

  const searchHTML = () => `<div class="search-field">${ICON.search}<input id="search-input" type="search" inputmode="search" placeholder="${T('Zoek een plaats in Nederland')}" aria-label="${T('Zoek een plaats in Nederland')}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div>
    <div id="search-results" class="group list"></div>
    <p class="section-footer" id="search-hint" aria-live="polite" hidden></p>
    <div id="places"></div>`;

  let searchTimer = null, searchSeq = 0;
  function setHint(text) {
    const hint = document.getElementById('search-hint');
    hint.textContent = text;
    hint.hidden = !text;
  }
  function drawResults() {
    document.getElementById('search-results').innerHTML = state.results.map((p, i) => `<div class="row place-item">
      <button class="row-main" data-action="pick-result" data-i="${i}"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${esc(p.region)}</span></button>
      <button class="star${isSaved(p) ? ' on' : ''}" data-action="star-result" data-i="${i}" aria-pressed="${isSaved(p)}" aria-label="${isSaved(p) ? T('Verwijder') : T('Bewaar')} ${esc(p.name)}">${isSaved(p) ? ICON.starOn : ICON.star}</button></div>`).join('');
  }
  function clearSearch() {
    clearTimeout(searchTimer);
    searchSeq++;
    state.results = [];
    document.getElementById('search-input').value = '';
    document.getElementById('places').hidden = false;
    setHint('');
    drawResults();
  }
  function onSearch() {
    clearTimeout(searchTimer);
    const mine = ++searchSeq;
    const q = document.getElementById('search-input').value.trim();
    document.getElementById('places').hidden = !!q;
    if (q.length < 2) { state.results = []; drawResults(); setHint(q ? T('Typ minstens 2 letters.') : ''); return; }
    searchTimer = setTimeout(async () => {
      setHint(T('Zoeken…'));
      try {
        const results = await searchPlaces(q);
        if (mine !== searchSeq) return;
        state.results = results.slice(0, 8);
        drawResults();
        setHint(results.length ? '' : T('Geen plaats gevonden.'));
      } catch (e) {
        if (mine === searchSeq) setHint(e.status === 0 ? T('Zoeken lukt nu niet. Ben je online?') : T('Zoeken lukt nu niet.'));
      }
    }, 250);
  }

  function placesHTML() {
    const place = currentPlace();
    const here = state.here || FALLBACK_HERE;
    const row = (p, i) => `<div class="row place-item${!place.here && samePlace(p, place) ? ' current' : ''}">
        <button class="row-main" data-action="select-place" data-i="${i}"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${esc(p.region)}</span></button>
        <button class="star on" data-action="remove-place" data-i="${i}" aria-label="${T('Verwijder')} ${esc(p.name)}">${ICON.starOn}</button>
      </div>`;
    return `<div class="group list">
        <button class="row${place.here ? ' current' : ''}" data-action="select-here"><span class="row-text"><span class="row-title">${T('Mijn locatie')}</span><span class="row-sub">${esc(state.here ? placeName(here) : T('De Bilt als je locatie uit staat'))}</span></span><span class="loc">${ICON.location}</span></button>
        ${!place.here && !isSaved(place) ? `<div class="row place-item current"><span class="row-main"><span class="row-title">${esc(placeName(place))}</span><span class="row-sub">${esc(place.region || '')}</span></span>
          <button class="star" data-action="star" aria-label="${T('Bewaar')} ${esc(placeName(place))}">${ICON.star}</button></div>` : ''}
        ${state.saved.map(row).join('')}
      </div>
      <p class="section-footer">${state.saved.length ? T('Tik op een plaats voor het weer daar. Tik op de ster om hem te verwijderen.') : T('Zoek een plaats en tik op de ster om hem hier te bewaren.')}</p>
      ${DEMO ? `<div class="section-title">${T('Bekijk een weertype (voorbeeld)')}</div>
      <div class="demo-scenes">${DEMO_SCENES.map(([label, key]) => `<button data-action="demo-scene" data-scene="${key}" class="${(state.forcedScene ? state.forcedSceneKey === key : !key) ? 'on' : ''}">${T(label)}</button>`).join('')}</div>` : ''}`;
  }

  function updatedText() {
    const entry = state.forecasts[placeKey(currentPlace())];
    return entry && entry.fetchedAt ? formats.shortDateTime.format(new Date(entry.fetchedAt)) : T('Nog niet');
  }

  function settingsHTML() {
    const keys = getKeys();
    const field = (id, value) => `<input class="key-input" id="${id}" type="text" placeholder="${T('Plak hier je sleutel')}" value="${esc(value)}" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false">`;
    return `<div class="page-head"><h1>${T('Instellingen')}</h1>${RELAY ? `<button class="save-button" id="save-settings" data-action="save-settings">${T('Bewaar')}</button>` : ''}</div>
      <div class="section-title first" id="theme-title">${T('Weergave')}</div>
      <div class="segment" id="theme" role="group" aria-labelledby="theme-title"></div>
      <div class="section-title" id="language-title">${T('Taal')}</div>
      <div class="segment two" id="language" role="group" aria-labelledby="language-title"></div>
      ${RELAY ? `<label class="section-title" for="edr-key">${T('Gemeten temperatuur · EDR API')}</label>
      <div class="group key-row">${field('edr-key', keys.edr)}<a href="https://developer.dataplatform.knmi.nl/apis/" target="_blank" rel="noopener" aria-label="${T('EDR-sleutel aanvragen bij KNMI')}">${ICON.key}${T('Aanvragen')}</a></div>
      <p class="section-footer">${T('Gratis. Voor de echte temperatuur van een KNMI-weerstation binnen 30 km.')}</p>
      <label class="section-title" for="open-key">${T('Weerbericht · Open Data API')}</label>
      <div class="group key-row">${field('open-key', keys.openData)}<a href="https://developer.dataplatform.knmi.nl/open-data-api" target="_blank" rel="noopener" aria-label="${T('Open Data-sleutel aanvragen bij KNMI')}">${ICON.key}${T('Aanvragen')}</a></div>
      <p class="section-footer">${T('Leeg laten mag: dan geldt de gedeelde sleutel van KNMI, tot 1 augustus 2027.')}</p>` : ''}
      <div class="section-title">${T('Over')}</div>
      <div class="group list about">
        <div class="row"><span>${T('Bronnen')}</span><span class="row-value">KNMI, Open-Meteo, PDOK</span></div>
        <div class="row"><span>${T('Bijgewerkt')}</span><span class="row-value" id="updated"></span></div>
      </div>
      <p class="section-footer">buitje 8.0 · ${T('Je gegevens blijven op dit toestel.')}</p>`;
  }

  const THEMES = [['auto', 'Automatisch'], ['light', 'Licht'], ['dark', 'Donker']];
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  /** Automatisch follows the iPhone; Licht and Donker always win. */
  function applyTheme() {
    const viewer = DEMO && document.documentElement.dataset.theme; // the preview's own light/dark button
    const dark = state.theme === 'dark' || (state.theme !== 'light' && (viewer ? viewer === 'dark' : systemDark.matches));
    document.documentElement.classList.toggle('dark', dark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = sheet ? (dark ? '#080E24' : '#8A93B0') : dark ? '#111D47' : '#E3ECFD';
  }
  systemDark.addEventListener('change', applyTheme);
  if (DEMO) new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const themeHTML = () => THEMES.map(([id, label]) => `<button data-action="theme" data-theme="${id}" aria-pressed="${state.theme === id}" class="${state.theme === id ? 'on' : ''}">${T(label)}</button>`).join('');
  const LANGUAGES = [['nl', 'Nederlands'], ['en', 'English']];
  const languageHTML = () => LANGUAGES.map(([id, label]) => `<button data-action="language" data-lang="${id}" lang="${id}" aria-pressed="${state.lang === id}" class="${state.lang === id ? 'on' : ''}">${label}</button>`).join('');

  /** Builds the page again in the other language; the open tab and typed keys stay. */
  function setLanguage(lang) {
    if (lang === state.lang) return;
    state.lang = lang;
    LS.set('buitje.lang', lang);
    const fields = RELAY ? ['edr-key', 'open-key'] : [];
    const typed = fields.map((id) => document.getElementById(id).value);
    state.messages = {};
    state.reportPart = null;
    applyLanguage();
    for (const id of Object.keys(drawn)) delete drawn[id];
    built = false;
    render();
    fields.forEach((id, i) => { document.getElementById(id).value = typed[i]; });
    refresh(true); // messages come back in the new language
  }
  function applyLanguage() {
    makeFormats();
    document.documentElement.lang = state.lang;
  }

  function saveSettings() {
    const edr = document.getElementById('edr-key').value.trim();
    const openData = document.getElementById('open-key').value.trim();
    LS.set('buitje.keys', { edr, openData });
    state.national = null; // fetch the report again with the new key
    if (document.activeElement) document.activeElement.blur();
    const button = document.getElementById('save-settings');
    button.textContent = T('Bewaard');
    setTimeout(() => { button.textContent = T('Bewaar'); }, 2000);
    refresh(true);
  }

  // ---------------------------------------------------------------- choosing places

  function showPlace(view) {
    state.view = view;
    LS.set('buitje.view', view);
    clearSearch();
    if (document.activeElement) document.activeElement.blur();
    closeSheet(); // the tab behind it now shows the new place
    render();
    if (tab === 'month') refreshMonth();
    refresh();
  }

  function toggleStar(place) {
    if (isSaved(place)) {
      state.saved = state.saved.filter((p) => !samePlace(p, place));
    } else {
      state.saved.push({ name: place.name, region: place.region || '', lat: place.lat, lon: place.lon });
    }
    LS.set('buitje.places', state.saved);
    render();
    drawResults();
  }

  // ---------------------------------------------------------------- demo (preview build only)

  const DEMO_PLACES = [
    ['Amsterdam', 'Noord-Holland', 52.373, 4.893], ['Rotterdam', 'Zuid-Holland', 51.922, 4.479],
    ['Utrecht', 'Utrecht', 52.089, 5.095], ['Den Haag', 'Zuid-Holland', 52.077, 4.313],
    ['Eindhoven', 'Noord-Brabant', 51.441, 5.47], ['Groningen', 'Groningen', 53.219, 6.567],
    ['Zandvoort', 'Noord-Holland', 52.36, 4.535], ['Maastricht', 'Limburg', 50.851, 5.691],
  ].map(([name, region, lat, lon]) => ({ name, region, lat, lon }));

  function demoSearch(q) {
    const s = q.toLowerCase();
    return DEMO_PLACES.filter((p) => p.name.toLowerCase().includes(s));
  }

  function demoMonth(place, m) {
    if (m.at) return;
    const today = ymd(new Date()), day = (date) => Date.parse(`${date}T00:00:00Z`) / 86400000;
    const summer = (date) => (1 + Math.cos((((day(date) % 365.25) - 200) / 365.25) * 2 * Math.PI)) / 2; // 0 in January, 1 in July
    const warmth = (date) => 3 + 15 * summer(date);
    const codes = [3, 61, 80, 2, 63, 81, 1, 0, 3, 51, 45, 2, 3, 65, 3, 71, 95, 1];
    const normals = { time: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_sum: [] };
    for (let i = 0; i < 366; i++) {
      const date = addDays('2024-01-01', i), t = warmth(date);
      normals.time.push(date); normals.temperature_2m_max.push(t + 3.5); normals.temperature_2m_min.push(t - 3); normals.precipitation_sum.push(i % 5 < 2 ? 3 : 0);
    }
    m.normals = normalsFrom(normals);
    for (let i = -400; i <= 15; i++) {
      const date = addDays(today, i), n = day(date), code = codes[(n * 7 + (n % 5)) % codes.length];
      const max = warmth(date) + 3.5 + 3.5 * Math.sin(n * 0.7), s = summer(date);
      m.days[date] = { date, code: code === 71 && max > 5 ? 3 : code, max, min: max - 5, prob: i >= 0 ? (code >= 51 ? 80 : 15) : null, precip: code >= 51 ? 1 + (n % 7) : 0, wind: 12 + (n % 5) * 6, windDir: (n * 47) % 360,
        sun: (code < 3 ? 0.7 : code === 3 ? 0.25 : 0.1) * (28000 + s * 31000), sunrise: Date.parse(`${date}T07:47:00Z`) - s * 4.2 * 3600000, sunset: Date.parse(`${date}T15:30:00Z`) + s * 4.5 * 3600000 };
    }
    m.at = Date.now();
    render();
  }

  function demoLoad(place) {
    if (place.here && !state.here) { state.here = { name: 'Utrecht', region: 'Utrecht', lat: 52.089, lon: 5.095 }; place = { ...state.here, here: true }; }
    const seed = Math.round((place.lat * 7 + place.lon * 3) * 10) % 5;
    const start = Math.floor(Date.now() / 3600000) * 3600000;
    const codes = [2, 3, 3, 61, 61, 80, 3, 2, 1, 0, 0, 1, 2, 3, 3, 3, 2, 2, 1, 1, 2, 3, 61, 63, 3];
    const hours = [];
    for (let i = 0; i < 24 * 7; i++) {
      const time = start + i * 3600000;
      const hh = +hourFormat.format(new Date(time));
      const code = codes[(i + seed) % codes.length];
      hours.push({
        time, code, isDay: hh >= 9 && hh < 17,
        temp: Math.round((6 + seed * 0.4 + 2.5 * Math.sin(((hh - 9) / 24) * 2 * Math.PI) - i / 60) * 10) / 10,
        prob: code >= 61 ? 70 : code === 80 ? 45 : 5 + ((i * 7) % 12),
        precip: code >= 61 ? 0.6 : code === 80 ? 0.3 : 0,
      });
    }
    const dayCodes = [80, 61, 3, 2, 63, 81, 1];
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = ymd(new Date(Date.now() + i * 86400000));
      const dh = hours.filter((x) => ymd(new Date(x.time)) === date);
      const temps = dh.length ? dh.map((x) => x.temp) : [6, 9];
      return {
        date, code: dayCodes[(i + seed) % 7], max: Math.max(...temps) + 1, min: Math.min(...temps) - 1,
        prob: [100, 90, 40, 20, 85, 70, 15][(i + seed) % 7], precip: [3.2, 2.1, 0.3, 0, 4.5, 1.8, 0][(i + seed) % 7],
        wind: 20 + i * 3, windDir: 200, sunrise: Date.parse(`${date}T07:47:00Z`), sunset: Date.parse(`${date}T15:30:00Z`),
      };
    });
    const now = hours[0];
    state.forecasts[placeKey(place)] = {
      fetchedAt: Date.now(),
      current: { ...now, time: Date.now(), feels: now.temp - 3, humidity: 89, wind: 26, windDir: 160, gusts: 44 },
      hours, days,
      measured: DEMO.showMeasured && place.here ? { temp: now.temp + 0.4, time: Date.now() - 20 * 60000, station: 'De Bilt', distanceKm: 6 } : null,
    };
    if (RELAY && !state.national) {
      state.national = { report: parseReport(DEMO.reportXML), longTerm: parseOutlook(DEMO.outlookXML).longTerm, fetchedAt: Date.now() };
    }
  }

  // ---------------------------------------------------------------- events

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    switch (el.dataset.action) {
      case 'retry': refresh(true); break;
      case 'star': toggleStar(currentPlace()); break;
      case 'star-result': toggleStar(state.results[+el.dataset.i]); break;
      case 'menu': openSheet('menu'); break;
      case 'close-sheet': closeSheet(); break;
      case 'home': showTab('home'); break;
      case 'map': showTab('map'); break;
      case 'week': showTab('week'); break;
      case 'month':
        if (tab === 'month' || !state.month) state.month = thisMonth(); // tapping the open tab goes back to this month
        if (tab === 'month') render(); else showTab('month');
        refreshMonth();
        break;
      case 'month-step':
        state.month = shiftMonth(state.month, +el.dataset.step);
        render();
        refreshMonth();
        break;
      case 'open-day':
        state.dayOpen = el.dataset.day;
        openSheet('day');
        startAtMorning(document.getElementById('day-below'));
        if (!state.month) state.month = thisMonth();
        refreshMonth(); // what's normal for this day, when Maand hasn't been opened yet
        break;
      case 'settings': showTab('settings'); break;
      case 'save-settings': saveSettings(); break;
      case 'language': setLanguage(el.dataset.lang); break;
      case 'theme':
        state.theme = el.dataset.theme;
        LS.set('buitje.theme', state.theme);
        applyTheme();
        render();
        break;
      case 'select-here': showPlace({ type: 'here' }); break;
      case 'select-place': showPlace({ type: 'place', place: state.saved[+el.dataset.i] }); break;
      case 'remove-place':
        state.saved.splice(+el.dataset.i, 1);
        LS.set('buitje.places', state.saved);
        render();
        break;
      case 'pick-result': if (state.results && state.results[+el.dataset.i]) showPlace({ type: 'place', place: state.results[+el.dataset.i] }); break;
      case 'report': showTab('report'); break;
      case 'report-part':
        state.reportPart = reportParts()[+el.dataset.i].title;
        render();
        { const on = document.querySelector('#report .on'); if (on) on.focus({ preventScroll: true }); }
        break;
      case 'demo-scene': {
        const key = el.dataset.scene;
        state.forcedScene = null;
        state.forcedSceneKey = key;
        if (key) {
          location.hash = `weer=${key}`;
          state.forcedScene = forcedScene();
        } else {
          history.replaceState(null, '', location.pathname + location.search);
        }
        closeSheet();
        tab = 'home';
        render();
        scroller.scrollTop = 0;
        break;
      }
    }
  });

  document.addEventListener('input', (e) => { if (e.target.id === 'search-input') onSearch(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); // puts the keyboard away
  });
  // iOS can leave the page shifted up after the keyboard closes.
  document.addEventListener('focusout', () => setTimeout(() => {
    if (!document.activeElement || !document.activeElement.matches('input')) window.scrollTo(0, 0);
  }, 50));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    render();
    refresh();
  });
  window.addEventListener('hashchange', () => render());
  window.addEventListener('resize', refit);
  window.addEventListener('pageshow', refit);
  for (const ms of [300, 1200]) setTimeout(refit, ms); // iOS settles the size shortly after launch
  window.addEventListener('online', () => refresh(true));
  // Keep the sun and the day/night scene up to date while the app stays open.
  setInterval(() => { if (!document.hidden) render(); }, 5 * 60 * 1000);


  applyTheme();
  applyLanguage();
  render();
  refresh();
})();
