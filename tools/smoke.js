/* Opens the desk in a headless browser against made-up prices and checks that every tab draws, plus
   the sums and features in tools/checks.js.
     node tools/smoke.js               the built index.html
     node tools/smoke.js --file x.html another copy (only the "every tab draws" part)
     node tools/smoke.js --api dir     prices recorded from the real feeds, instead of made-up ones
     node tools/smoke.js --part 1/3    only the first third of the checks (part 1 also draws the tabs), to run parts side by side
     node tools/smoke.js --shots dir   also save a desktop and a phone screenshot of every tab
   Needs Playwright's Chromium, which this repo doesn't install. Point PLAYWRIGHT at a copy:
     PLAYWRIGHT="C:/path/to/node_modules/playwright" node tools/smoke.js
   Nothing leaves the machine: every request is answered here or blocked. Exits 1 on any problem. */
const fs = require("fs");
const path = require("path");
const os = require("os");
const vm = require("vm");
const { ROOT, INDEX } = require("./build");

const NOW = 1798240800000;   // the page's clock stands still here
const URL_ = "https://desk.test/";
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };

function playwright() {
  for (const at of [process.env.PLAYWRIGHT, "playwright"].filter(Boolean)) try { return require(at); } catch (e) { /* next */ }
  console.error("Playwright was not found. Set PLAYWRIGHT to an installed copy's folder (see the top of tools/smoke.js).");
  process.exit(2);
}

/* ---- made-up feeds ---- */
const R = (recipe, name, product, reagents, qty = 1, taught_by = []) => ({ recipe, spell: recipe + 1e6, name, product, qty, reagents, skill: 200, taught_by });
const RECIPES = {
  cooking: [R(8623, "Prehistoric Pulled Raptor", 250067, [[12184, 1], [2692, 1]]), R(9001, "Bat Hachee", 900001, [[12223, 2], [2692, 1]]), R(9002, "Slow Seller Stew", 900002, [[12223, 1]])],
  first_aid: [R(9101, "Runecloth Bandage", 14529, [[14047, 1]]), R(9102, "Heavy Runecloth Bandage", 14530, [[14047, 2]])],
  leatherworking: [R(9201, "Cured Thick Hide", 8172, [[8169, 1], [4289, 1]]), R(9202, "Thick Test Armor", 900010, [[8172, 2], [4304, 4]], 1, [900011]), R(9203, "Rugged Armor Kit", 15564, [[8170, 5]])],
  alchemy: [R(9301, "Superior Healing Potion", 3928, [[8838, 1], [3372, 1]]), R(9840, "Transmute: Arcanite", 12360, [[12359, 1], [12363, 1]]),
    // for the levelling plan: two from a trainer (no learning skill, like the real feed: 54211 and 1832 are in LEARN, at 1 and 15), one from a recipe item
    { ...R(54211, "Elixir of Minor Force", 900020, [[765, 1]]), skill: null, yellow: 10, grey: 30 }, { ...R(1832, "Test Tonic", 900021, [[2447, 1]]), skill: null, yellow: 15, grey: 25 }, { ...R(9312, "Bargain Brew", 900022, [[2449, 1]], 1, [900012]), skill: 5, yellow: 300, grey: 320 }],
  tailoring: [
    // for the levelling plan: the cloak uses the bolts made on the way to it
    { ...R(2359, "Test Bolt", 900030, [[765, 2]]), skill: null, yellow: 10, grey: 10 }, { ...R(2360, "Test Cloak", 900031, [[900030, 1], [2449, 1]]), skill: 10, yellow: 40, grey: 50 },
    R(9401, "Bolt of Runecloth", 14048, [[14047, 5]]), R(9402, "Runecloth Bag", 14046, [[14048, 5], [14341, 1]])],
  blacksmithing: [R(9501, "Dense Sharpening Stone", 12404, [[12365, 1]])],
  engineering: [R(9601, "Dense Blasting Powder", 15992, [[12365, 2]])],
  enchanting: [R(9701, "Wizard Oil", 20750, [[16204, 3], [3372, 1]]),
    // no product: it goes straight onto gear
    { ...R(4289, "Enchant Bracer - Inferior Stamina", null, [[765, 1]]), skill: null, yellow: 20, grey: 25 }],
};
/* prices the checks rely on: [lowest = market = median, sold a day, listed] */
const FIXED = { 8172: [5000, 100, 50], 8169: [1000, 900, 500], 4304: [100, 900, 500], 900010: [40000, 30, 20], 900001: [900, 1000, 90], 12223: [100, 5000, 900],
  900002: [350, 1, 40], 12184: [300, 900, 90], 250067: [700, 200, 90], 14047: [500, 9000, 900], 14048: [2000, 500, 90], 2321: [150, 5000, 900], 2592: [12, 4000, 900],
  765: [100, 900, 900], 2447: [50, 900, 900], 2449: [10, 900, 900], 900030: [500, 1, 9], 900012: [300, 5, 9] };
const VENDOR = { 2692: 40, 4289: 50, 3372: 200, 14341: 5000, 2321: 100 };
const SELL = { 2592: 33, 273127: 25000 };   // what a vendor pays; Golem Heart's is wrong on purpose (the feed quotes 5)
const WOWHEAD_SELL = { 2592: "<span class=\"moneycopper\">33</span>", 273127: "<span class=\"moneysilver\">50</span>" };

function madeUp() {
  const src = f => { const p = path.join(ROOT, "src/data", f); return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : ""; };
  const data = vm.runInNewContext(`${src("farming.js")};${src("fishing.js")};${src("herbs.js")};${src("mining.js")};({FARM,FISHI,FISHC,HERBS:[...HERBS,...HERBX,...Object.entries(ORES).map(([i,n])=>[+i,n]),...OREX]})`);
  const names = new Map();
  for (const a of data.FARM) for (const d of a.drops || a[6] || []) Array.isArray(d) ? names.set(d[0], d[1]) : names.set(d.id, d.name);
  for (const f of data.FISHI) names.set(f[0], f[1]);
  for (const k in data.FISHC) for (const r of data.FISHC[k][1]) names.set(r[0], r[1]);
  for (const h of data.HERBS) names.set(h[0], h[1]);
  for (const p in RECIPES) for (const r of RECIPES[p]) { names.set(r.product, r.name); for (const [i] of r.reagents) if (!names.has(i)) names.set(i, "Material " + i); for (const t of r.taught_by) names.set(t, "Pattern: " + r.name); }
  names.set(2592, "Wool Cloth"); names.set(273127, "Golem Heart"); names.set(2321, "Fine Thread"); names.set(8172, "Cured Thick Hide");
  const price = id => FIXED[id] || [(id % 977) * 40 + 200, id % 300, 10 + id % 90];
  const ids = [...names.keys()];
  const fields = ["id", "bkey", "sfx", "name", "q", "icon", "cls", "sub", "ilvl", "req", "minp", "mkt", "med", "qty", "n", "chg24", "inv", "sold_per_day", "sale_rate", "avg_sale"];
  const items = mul => ({ fields, ts: NOW / 1000 - 300, scanned: NOW / 1000 - 300, rows: ids.map(id => { const [p, s, q] = price(id), v = Math.round(p * mul); return [id, "", "", names.get(id), 1, "inv_misc_coin_01", 7, 0, 1, 1, v, v, v, q, 5, 0, 5, s, .5, v]; }) });
  const f = ["ask", "ask2", "listed", "listings", "depth5", "median", "open24", "open7d", "hi24", "lo24", "vol24", "value24", "added24", "cancelled24", "expired24", "avgListed24", "flowHours", "sure24", "lastSoldT", "lastSoldP"];
  const tk = mul => ({ house: 110, t: NOW - 300000, hours: 24, f, items: ids.map(id => { const [p, s, q] = price(id), v = Math.round(p * mul); return { id, name: names.get(id), q: "COMMON", icon: "", cls: "Trade Goods", sub: "", sell: SELL[id] ?? Math.round(p / 10), buy: VENDOR[id] || 0, lvl: 1, o: [v, v, q, 5, 40, v, v, v, v, v, s, 0, 0, 0, s, q, 24, s, NOW - 1e6, v] }; }) });
  const midnight = Math.floor(NOW / 864e5) * 86400;
  const hist = { ts: NOW / 1000, fields: ["minp", "mkt", "med", "qty"], days: Array.from({ length: 12 }, (_, i) => midnight - (11 - i) * 86400), items: Object.fromEntries(ids.map(id => [id, Array.from({ length: 12 }, () => [price(id)[0], price(id)[0], price(id)[0], 10])])) };
  return Object.assign(url => {
    const p = url.pathname, q = url.searchParams;
    if (p.endsWith("/houses")) return { sets: [{ set: "A", ruleset: "pvp", label: "PvP", empty: false, houses: { alliance: 110, horde: 113, neutral: 116 }, scanned: { alliance: NOW / 1000 - 300, horde: NOW / 1000 - 300, neutral: NOW / 1000 - 300 } }] };
    if (p.endsWith("/items")) return items(q.get("faction") === "neutral" ? .7 : 1);
    if (p.endsWith("/history")) return hist;
    if (p.endsWith("/recipes") && q.get("profession")) return { recipes: RECIPES[q.get("profession")] };
    if (p === "/api/recipes") return { items: {}, vendor: VENDOR };
    if (/\/item\/\d+$/.test(p)) return { daily: { f: ["d", "vol", "hours", "sure"], rows: [] } };   // too new for an average, so the sums use the last 24 hours
    if (/^\/api\/m\//.test(p)) return tk(p.endsWith("116") ? .7 : 1);
    return null;
  }, { trained: Object.fromEntries(Object.entries(RECIPES).map(([p, l]) => [p, l.filter(r => !r.taught_by.length && r.yellow == null && r.recipe !== 9203).map(r => r.recipe)])) });
}
function recorded(dir) {
  const j = f => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  return url => {
    const p = url.pathname, q = url.searchParams;
    if (p.endsWith("/houses")) return j("houses.json");
    if (p.endsWith("/items")) return j(`items_${q.get("faction")}.json`);
    if (p.endsWith("/history")) return j("history.json");
    if (p.endsWith("/recipes") && q.get("profession")) return j(`r_${q.get("profession")}.json`);
    if (p === "/api/recipes") return j("tkrecipes.json");
    if (/\/item\/\d+$/.test(p)) return null;
    if (/^\/api\/m\//.test(p)) return j(p.endsWith("116") ? "tk116.json" : "tk110.json");
    return null;
  };
}

/* runs the jobs a few at a time: with every page open at once, a small machine is too busy to click in time */
async function pool(jobs, size) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < jobs.length) { const i = next++; out[i] = await jobs[i](); } }));
  return out;
}

/* ---- one page. opts: saved (localStorage state), size, hash ---- */
async function open(browser, file, feed, { saved, size = [1440, 900], hash = "" } = {}) {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] } });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [], calls = [];
  page.on("pageerror", e => errors.push(String(e.message || e)));
  page.on("console", m => { if (m.type() === "error" && !/net::ERR|Failed to load resource|WebSocket/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(([t, s]) => {
    const OD = Date; function D(...a) { return a.length ? new OD(...a) : new OD(t); }
    D.prototype = OD.prototype; D.now = () => t; D.UTC = OD.UTC; D.parse = OD.parse; window.Date = D;
    if (s && !localStorage.getItem("jikkygolddesk")) localStorage.setItem("jikkygolddesk", JSON.stringify(s));
  }, [NOW, saved || null]);
  // tests read the page's own functions through this; it is added here, never shipped
  const html = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").replace(/\n\}\n<\/script>/, "\nwindow.__desk=c=>eval(c);\n}\n</script>")
    // the made-up recipes count as a trainer's, all but one (9203), which has no known source
    .replace("\nconst LEARN=", () => `\nqueueMicrotask(()=>{const t=${JSON.stringify(feed.trained || {})};for(const p in t)for(const r of t[p])LEARN[p][r]??=1});\nconst LEARN=`);
  await page.route("**/*", route => {
    const u = new URL(route.request().url());
    const json = b => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) });
    if (u.href.startsWith(URL_)) return u.pathname === "/" ? route.fulfill({ contentType: "text/html", body: html }) : route.abort();
    if (!/zamimg|fonts\./.test(u.host)) calls.push(u.pathname);
    const m = /^\/forever\/tooltip\/item\/(\d+)/.exec(u.pathname);
    if (m) return json({ name: "Item", icon: "inv_misc_coin_01", tooltip: `<b>Item</b>${WOWHEAD_SELL[m[1]] ? `<div class="whtt-sellprice">Sell Price: ${WOWHEAD_SELL[m[1]]}</div>` : ""}` });
    const b = feed(u);
    return b ? json(b) : route.abort();
  });
  await page.goto(URL_ + hash);
  if (!saved) return { page, context, errors, calls, desk: code => page.evaluate(c => window.__desk(c), code) };   // a first visit waits for its setup
  await page.waitForFunction(() => / scan <b>|Couldn/.test(document.getElementById("status").innerHTML) && window.__desk("loading===null"), null, { timeout: 30000 });   // the tabs are drawn just after the status line
  return { page, context, errors, calls, desk: code => page.evaluate(c => window.__desk(c), code) };
}

async function drawTabs(browser, file, feed, o = {}, shots) {
  const d = await open(browser, file, feed, o), out = [];
  const tabs = await d.page.$$eval("nav.tabs button[data-t]", bs => bs.map(b => b.dataset.t));
  for (const t of tabs) {
    const from = d.errors.length;
    await d.page.evaluate(k => document.querySelector(`nav.tabs button[data-t="${k}"]`).click(), t);
    await d.page.waitForTimeout(t === "flips" ? 1200 : 250);
    const got = await d.page.evaluate(k => {
      const s = document.getElementById("t-" + k), txt = s.innerText;
      return { shown: s.offsetParent !== null, rows: s.querySelectorAll("tbody tr").length, len: txt.length, bad: (/.{0,60}(\bNaN\b|\bundefined\b|\[object |Infinity).{0,40}/.exec(txt) || [""])[0], wide: document.documentElement.scrollWidth - innerWidth };
    }, t);
    const p = d.errors.slice(from).map(e => "script error: " + e.slice(0, 200));
    if (!got.shown || got.len < 40) p.push("nothing drawn");
    if (got.bad) p.push("odd text: " + got.bad);
    if (got.wide > 1) p.push(`page is ${got.wide}px wider than the screen`);
    out.push({ t, rows: got.rows, p });
    if (shots) await d.page.screenshot({ path: path.join(shots, `${t}-${(o.size || [1440])[0]}.png`) });
  }
  if (d.errors.length && !out.some(x => x.p.length)) out.push({ t: "(loading)", rows: 0, p: d.errors.slice(0, 3) });
  await d.context.close();
  return out;
}

if (require.main === module) (async () => {
  const file = opt("--file") ? path.resolve(opt("--file")) : INDEX;
  const feed = opt("--api") ? recorded(opt("--api")) : madeUp(), shots = opt("--shots");
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const { chromium } = playwright(), browser = await chromium.launch();
  let failed = 0;
  const say = (ok, name, why) => { if (!ok) failed++; console.log(`  ${ok ? "ok  " : "FAIL"} ${name}${why ? "\n         " + why : ""}`); };
  try {
    const checksFile = path.join(__dirname, "checks.js");
    const checks = !opt("--file") && !opt("--api") && fs.existsSync(checksFile) ? require(checksFile) : [];
    const [part, parts] = (opt("--part") || "1/1").split("/").map(Number);
    if (!(part >= 1 && part <= parts)) throw new Error("--part wants something like 2/3");
    const jobs = [
      ...[[1440, 900], [390, 844]].map(size => async () => part === 1 ? drawTabs(browser, file, feed, { saved: { setup: 1 }, size }, shots) : []),
      // each check gets its own page, so they can run side by side
      ...checks.filter((c, i) => i % parts === part - 1).map(c => async () => {
        const pages = [];   // closed when the check ends, or dozens pile up until the browser runs out of memory
        try { await c.run(async o => { const d = await open(browser, file, feed, o); pages.push(d); return d; }); return { name: c.name }; }
        catch (e) { return { name: c.name, why: String(e.message || e).split("\n").slice(0, 6).join("\n         ") }; }
        finally { for (const d of pages) await d.context.close().catch(() => {}); }
      }),
    ];
    const [desk, phone, ...rest] = await pool(jobs, Math.max(4, Math.min(12, os.cpus().length * 2)));
    for (const [n, l] of [["desktop", desk], ["phone", phone]]) for (const x of l) say(!x.p.length, `${n} ${x.t} (${x.rows} rows)`, x.p.join("\n         "));
    for (const r of rest) say(!r.why, r.name, r.why);
  } finally { await browser.close(); }
  console.log(failed ? `\nSMOKE TEST FAILED (${failed})` : "\nsmoke test passed");
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error("smoke test could not run: " + (e.stack || e)); process.exit(2); });
module.exports = { open, recorded, madeUp, playwright };
