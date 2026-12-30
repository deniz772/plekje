/* plekje: is it going to rain here within the hour? For the buitje tile on the start screen.
   KNMI's radar forecast for one spot, in steps of 10 minutes. KNMI allows one question per second and has a quota that
   everyone shares, so this asks one moment at a time and stops as soon as the answer is known.
   (Asking for all moments in one go gives wrong numbers: the service only fills in the first one.)
   Without the radar: the weather model per quarter of an hour, through Open-Meteo. */
const plekjeRain = (() => {
  const MIN = 60000, WET = 0.1; // mm per hour
  const WMS = 'https://anonymous.api.dataplatform.knmi.nl/wms/adaguc-server?DATASET=radar_forecast_2.0a&SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=precipitation_nowcast&QUERY_LAYERS=precipitation_nowcast&CRS=EPSG:3857&WIDTH=101&HEIGHT=101&I=50&J=50&INFO_FORMAT=application/json';
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

  async function radar(lat, lon, time) {
    const R = 20037508.342789244, x = lon * R / 180, y = Math.log(Math.tan((90 + lat) * Math.PI / 360)) * R / Math.PI;
    const box = [x - 5000, y - 5000, x + 5000, y + 5000].map(Math.round).join(','), at = new Date(time).toISOString().replace('.000', '');
    const res = await fetch(`${WMS}&BBOX=${box}&TIME=${at}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    const runs = Object.values((await res.json())[0].data), value = Number(runs[0][at]);
    if (!(value >= 0 && value < 500)) throw new Error('value');
    return value;
  }
  async function model(lat, lon) {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&minutely_15=precipitation&forecast_minutely_15=6&timezone=GMT`, { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    const m = (await res.json()).minutely_15;
    return m.time.map((t, i) => [Date.parse(`${t}Z`), m.precipitation[i] * 4]); // each number is the 15 minutes before that time
  }

  /** { wet: does it rain now, change: when that changes, or null when it stays like this for an hour, from: 'radar' or 'model' } */
  async function ahead(lat, lon) {
    const start = Math.floor(Date.now() / (5 * MIN)) * 5 * MIN;
    try {
      let wet = null;
      for (let k = 0; k <= 6; k++) {
        if (k) await pause(1150);
        const now = await radar(lat, lon, start + k * 10 * MIN) >= WET;
        if (wet === null) wet = now; else if (now !== wet) return { wet, change: start + k * 10 * MIN, from: 'radar' };
      }
      return { wet, change: null, from: 'radar' };
    } catch (e) {
      const list = (await model(lat, lon)).filter(([t]) => t > Date.now() - 5 * MIN && t < Date.now() + 75 * MIN);
      const wet = list[0][1] >= WET, next = list.find(([, v]) => (v >= WET) !== wet);
      return { wet, change: next ? next[0] - 15 * MIN : null, from: 'model' };
    }
  }
  return { ahead };
})();
