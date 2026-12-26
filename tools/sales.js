/* Works out what each auction house sells, from Blizzard's own hourly data. GitHub runs it (.github/workflows/sales.yml):
     BLIZZARD_CLIENT_ID=… BLIZZARD_CLIENT_SECRET=… node tools/sales.js <state folder> <output folder>
   The state folder carries the last scan and the counts from run to run. The output is one small file a house, which the desk reads.

   Blizzard doesn't say what sold, so two scans are compared. Buyers of stackable goods always get the cheapest, so:
     fewer left in the same auction           sold, for certain
     gone, and cheaper than all that stayed   sold, for certain, unless its time could have run out
     gone, at the same price as one that stayed, or nothing stayed   probably sold
     gone, but something cheaper stayed       cancelled, so not counted
   Gear works the same way, but buyers can pick any auction, so none of it is certain. An auction listed and bought between two scans is
   never seen, so real sales are a bit higher. */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const HOUR = 36e5, DAY = 24 * HOUR;
const MAX_GAP = 3;      // hours. Any longer between scans and too much could have expired to tell
const RULESET = 2;      // every ruleset lists every house, so any one will do
const LEFT = { SHORT: 0, MEDIUM: .5, LONG: 2, VERY_LONG: 12 };   // the least time, in hours, each could have left

/* Blizzard's two lists as [auction id, what it is, price each, how many, least hours left, stackable]. Bid-only auctions are left out */
function readScan(gear, goods) {
  const out = [];
  for (const a of goods || []) if (a.unit_price > 0) out.push([a.id, String(a.item.id), a.unit_price, a.quantity || 1, LEFT[a.time_left] ?? 0, 1]);
  for (const a of gear || []) if (a.buyout > 0) out.push([a.id, a.item.id + (a.item.bonus_lists ? "|" + [...a.item.bonus_lists].sort().join() : ""), a.buyout / (a.quantity || 1), a.quantity || 1, LEFT[a.time_left] ?? 0, 0]);
  return out;
}

/* what sold between two scans: item id -> [all, certain] */
function compare(was, now, hours) {
  const left = new Map(now.map(a => [a[0], a[3]])), stayed = new Map(), sold = {};
  const add = (key, n, sure) => { const s = sold[key.split("|")[0]] ??= [0, 0]; s[0] += n; if (sure) s[1] += n; };
  for (const [id, key, price] of was) if (left.has(id)) stayed.set(key, Math.min(stayed.get(key) ?? Infinity, price));
  for (const [id, key, price, n, least, stacks] of was) {
    if (left.has(id)) { if (left.get(id) < n) add(key, n - left.get(id), stacks); continue; }
    const floor = stayed.get(key), expired = least < hours;
    if (floor != null && price < floor) add(key, n, stacks && !expired);
    else if ((floor == null || price === floor) && !expired) add(key, n, false);
  }
  return sold;
}

/* takes a new scan into a house's state */
function step(state, scan, ts) {
  const s = state || { hours: [], days: {} }, gap = s.ts ? (ts - s.ts) / HOUR : null;
  if (gap != null && gap <= 0) return s;
  if (gap != null && gap <= MAX_GAP) {
    const items = compare(s.scan, scan, gap), d = Math.floor((ts - 1) / DAY) * DAY, day = s.days[d] ??= { h: 0, items: {} };
    s.hours.push({ t: ts, h: gap, items }); day.h += gap;
    for (const id in items) { const x = day.items[id] ??= [0, 0]; x[0] += items[id][0]; x[1] += items[id][1]; }
  }
  s.hours = s.hours.filter(x => x.t > ts - DAY);
  for (const d in s.days) if (+d < Math.floor(ts / DAY) * DAY - 7 * DAY) delete s.days[d];
  s.scan = scan; s.ts = ts;
  return s;
}

/* what the desk reads: units a day over the last 24 hours, and over the last 7 full days. Hours nobody was watching are scaled up for;
   with under 12 (or a full 24 for the week) there's too little to go on, and it's null */
function summary(s) {
  const rate = (parts, least) => {
    const h = parts.reduce((t, p) => t + p.h, 0), sum = {};
    if (h < least) return { h, get: () => null };
    for (const p of parts) for (const id in p.items) { const x = sum[id] ??= [0, 0]; x[0] += p.items[id][0]; x[1] += p.items[id][1]; }
    return { h, sum, get: id => (sum[id] || [0, 0]).map(v => Math.round(v / h * 240) / 10) };
  };
  const today = Math.floor(s.ts / DAY) * DAY;
  const day = rate(s.hours, 12), week = rate(Object.keys(s.days).filter(d => +d < today).map(d => s.days[d]), 24);
  const items = {};
  for (const id of new Set([...Object.keys(day.sum || {}), ...Object.keys(week.sum || {})])) items[id] = [...(day.get(id) || [null, null]), ...(week.get(id) || [null, null])];
  return { t: s.ts, dayHours: Math.round(day.h * 10) / 10, weekHours: Math.round(week.h * 10) / 10, f: ["day", "daySure", "week", "weekSure"], items };
}

/* ---- Blizzard ---- */
function blizzard(region, id, secret, get = fetch) {
  let token;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function ask(url, opt, tries = 3) {
    for (let i = 1; ; i++) {
      let r, why;
      try { r = await get(url, { ...opt, signal: AbortSignal.timeout(60000) }); if (r.ok) return { body: await r.json(), at: Date.parse(r.headers.get("last-modified") || "") || null }; why = "HTTP " + r.status; } catch (e) { why = e.message; }
      if (i >= tries || (r && r.status < 500 && r.status !== 429 && !r.ok)) throw new Error(`${why} from ${new URL(url).pathname}`);
      await wait(2000 * i);
    }
  }
  return async p => {
    token ??= ask("https://oauth.battle.net/token", { method: "POST", body: "grant_type=client_credentials", headers: { "content-type": "application/x-www-form-urlencoded", authorization: "Basic " + Buffer.from(id + ":" + secret).toString("base64") } }).then(r => r.body.access_token);
    return ask(`https://${region}.api.blizzard.com/data/wow/ruleset/${RULESET}/auctions/${p}`, { headers: { authorization: "Bearer " + await token, "battlenet-namespace": "dynamic-forever-" + region } });
  };
}

async function run({ region, stateDir, outDir, ask, say = console.log }) {
  const houses = (await ask("")).body.auctions || [], files = path.join(outDir, "sales");
  if (!houses.length) throw new Error("Blizzard listed no auction houses");
  fs.mkdirSync(stateDir, { recursive: true }); fs.mkdirSync(files, { recursive: true });
  let next = 0, bad = 0, scanned = 0;
  const one = async ({ id, name }) => {
    const file = path.join(stateDir, `${region}-${id}.json.gz`);
    let state = fs.existsSync(file) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(file))) : null;
    const gear = await ask(String(id));
    if (!gear.body.auctions) return say(`${id} ${name}: empty`);
    const goods = await ask(id + "/commodities"), ts = goods.at || gear.at;
    if (!ts) throw new Error("Blizzard didn't say when it scanned");
    if (state && ts <= state.ts) say(`${id} ${name}: nothing new`);
    else {
      const gap = state ? ((ts - state.ts) / HOUR).toFixed(1) + " hours since the last" : "first scan";
      state = step(state, readScan(gear.body.auctions, goods.body.auctions), ts); scanned++;
      fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(state)));
      say(`${id} ${name}: ${state.scan.length} auctions, ${gap}`);
    }
    fs.writeFileSync(path.join(files, `${region}-${id}.json`), JSON.stringify(summary(state)));
  };
  // a few at a time: each house is about 9 MB
  await Promise.all([1, 2, 3].map(async () => { while (next < houses.length) { const h = houses[next++]; try { await one(h); } catch (e) { bad++; say(`${h.id} ${h.name}: FAILED, ${e.message}`); } } }));
  if (bad === houses.length) throw new Error("no auction house could be read");
  return { scanned, bad };
}

if (require.main === module) (async () => {
  const [stateDir, outDir] = process.argv.slice(2), { BLIZZARD_CLIENT_ID: id, BLIZZARD_CLIENT_SECRET: secret, REGIONS = "eu" } = process.env;
  if (!stateDir || !outDir || !id || !secret) throw new Error("needs a state folder, an output folder, BLIZZARD_CLIENT_ID and BLIZZARD_CLIENT_SECRET");
  for (const region of REGIONS.split(",")) await run({ region, stateDir, outDir, ask: blizzard(region, id, secret) });
})().catch(e => { console.error("sales job failed: " + e.message); process.exit(1); });
module.exports = { readScan, compare, step, summary, blizzard, run };
