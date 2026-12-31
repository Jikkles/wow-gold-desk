/* What smoke.js checks beyond "every tab draws": the sums, worked out by hand from its made-up
   prices, and the features that need clicks. Each gets a fresh page; open() takes { saved, size, hash }. */
const assert = require("assert/strict");
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.01 * Math.max(1, Math.abs(b)), `${what}: expected ${b}, got ${a}`);
/* set up already, no discounts or listing fees, so sums stay simple */
const PLAIN = { setup: 1, have: ["cooking", "leatherworking"], hon: false, bart: 0, mc: 0, cut: 5, share: 20, listH: 0, sub: false, sales: "avg", v8: 1 };
const checks = [];
const check = (name, run) => checks.push({ name, run });

check("tab labels don't overlap, on desktop or phone", async open => {
  for (const size of [[1440, 900], [390, 844]]) {
    const d = await open({ saved: PLAIN, size });
    const bad = await d.page.$$eval("nav.tabs button", bs => bs.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent));
    assert.deepEqual(bad, []);
  }
});
check("farming: sales cap what a drop is worth", async open => {
  const d = await open({ saved: { ...PLAIN, gatherH: 2 } });
  // 100 sold a day x 20% share over 2 hours = 10 an hour at 1000; the other 4 go to a vendor at 50
  near(await d.desk("FA[8172].spd=100;sellHour(8172,14,1000,50)"), 10200, "14 an hour");
  near(await d.desk("sellHour(8172,5,1000,50)"), 5000, "5 an hour");
  assert.ok(await d.desk("farmCalc().every(a=>a.steady<=a.gph+.01&&a.gph<=a.drops.reduce((s,x)=>s+(x.price||0)*.95*x.ph,0)+.01)"), "never worth more than selling everything");
});
check("cards skip outliers and slow sellers", async open => {
  const d = await open({ saved: PLAIN });
  assert.equal(await d.desk("S.hideOut.cooking"), true);
  const t = await d.page.innerText("#cards-cooking");
  assert.ok(!/Slow Seller Stew[^\n]*days to sell/.test(t), t);
});
check("Horde sees no Alliance wording on Flips", async open => {
  const d = await open({ saved: { ...PLAIN, faction: "horde", tab: "flips", frisk2: "all", fout: false } });
  await d.page.waitForSelector("#flipT tbody tr td:nth-child(5)");
  assert.ok(!/Alliance/.test(await d.page.evaluate(() => document.getElementById("t-flips").innerHTML)));
});

check("craft or buy: a cheaper-to-make material is costed at its own materials", async open => {
  const d = await open({ saved: { ...PLAIN, sub: true } });
  // Cured Thick Hide: 1000 hide + 50 salt = 1050 to make, 5000 to buy. Armor: 2 hides + 4 leather at 100
  const armor = () => d.desk("(r=>({cost:r.cost,p:r.p1,save:r.subSave,made:r.nMade}))(calc('leatherworking').find(r=>r.product===900010))");
  let a = await armor();
  near(a.cost, 2 * 1050 + 400, "cost"); near(a.p, 40000 * .95 - 2500, "profit"); near(a.save, 2 * 3950, "saving"); assert.equal(a.made, 1);
  const x = await d.desk("expandMats('leatherworking',{8172:3})");
  assert.deepEqual(x.buy, { 8169: 3, 4289: 3 }); assert.equal(x.make[0].crafts, 3);
  await d.page.evaluate(() => { document.getElementById("sub").click(); });
  a = await armor();
  near(a.cost, 2 * 5000 + 400, "cost with it off"); assert.equal(a.made, 0);
});
check("craft or buy: only with professions you have, never on a cooldown", async open => {
  const d = await open({ saved: { ...PLAIN, sub: true, have: ["cooking"] } });
  assert.equal(await d.desk("!!makeCosts('blacksmithing').how[8172]"), false);
  assert.equal(await d.desk("!!makeCosts('leatherworking').how[8172]"), true);
  assert.equal(await d.desk("!!makeCosts('alchemy').how[12360]"), false);
  await d.desk("toggle('cross','leatherworking',9201);renderAll()");
  assert.equal(await d.desk("!!makeCosts('leatherworking').how[8172]"), false, "crossed out");
});

check("vendors: buying from a vendor to list on the AH", async open => {
  const d = await open({ saved: PLAIN });
  // Fine Thread: 1s from a vendor, 150 on the AH: 149 x .95 - 100, at 20% of 5000 a day
  const r = await d.desk("vendorBuys().find(r=>r.id===2321)");
  near(r.unit, 41.55, "profit each"); near(r.day, 41550, "profit a day");
});
check("vendors: AH listings under the vendor price are confirmed on Wowhead first", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "vend", vview: "sell" } });
  await d.page.waitForFunction(() => /Wool Cloth/.test(document.getElementById("vendT").innerText));
  assert.equal(await d.desk("VS[2592]"), 33);
  await d.desk("(async()=>{TA[273127].ask=FA[273127].minp=5340;await checkVendorSells(60);while(vsMax)await new Promise(r=>setTimeout(r,50));if(VS[273127]===undefined)await checkVendorSells(60)})()");
  assert.equal(await d.desk("VS[273127]"), 5000, "Golem Heart sells for 50s, not the feed's 2g 50s");
  assert.ok(!/Golem Heart/.test(await d.page.innerText("#vendT")));
  assert.equal(await d.desk("FA[2592].minp=TA[2592].ask=32,vendorSells().some(r=>r.id===2592)"), false, "a 3% margin is left out");
});
check("dashboard: every panel fills, and a row opens its tab searched", async open => {
  const d = await open({ saved: { ...PLAIN, stars: { cooking: [9001] } } });
  assert.equal(await d.desk("S.tab"), "home");
  await d.page.waitForFunction(() => !/Loading Blackwater/.test(document.getElementById("homeP").innerText));
  assert.equal(await d.page.locator(".hp").count(), 9);
  const p = await d.page.locator(".hp").allInnerTexts();
  assert.match(p[0], /Today's plan[\s\S]*Bat Hachee/); assert.match(p[1], /Bat Hachee/); assert.ok(!/Thick Test Armor/.test(p[0] + p[1]), "an unlearned pattern is not under Crafting");
  await d.page.locator('.hrow[data-go="cooking"]').first().click();
  assert.equal(await d.desk("S.tab+'|'+location.hash+'|'+!!S.q.cooking"), "cooking|#cooking|true");
  assert.ok(await d.page.locator("#tbl-cooking tbody tr[data-rid]").count() >= 1);
  await d.page.goBack();
});
check("a link to a tab opens it, and back returns", async open => {
  const d = await open({ saved: PLAIN, hash: "#fish" });
  assert.equal(await d.desk("S.tab"), "fish");
  await d.page.click('nav.tabs [data-t="farm"]'); await d.page.goBack();
  await d.page.waitForFunction(() => document.getElementById("t-fish").classList.contains("on"));
});

check("shopping list: groups by where to buy, makes what's cheaper to make, and undoes", async open => {
  const d = await open({ saved: { ...PLAIN, sub: true, tab: "leatherworking", v5: 1, hideOut: {} } });
  await d.page.click('#tbl-leatherworking tr[data-rid="9202"] .cart');
  assert.equal(await d.page.locator("#tbl-leatherworking tr.det").count(), 0, "adding must not open the row");
  assert.deepEqual(await d.desk("S.plan"), { "leatherworking:9202": 1 });
  await d.desk("S.plan['leatherworking:9202']=3;S.list={'2321:vendor':10,'2592:bw':4};renderShop()");
  const p = await d.desk("shopPlan(planRows())"), at = (id, w) => p.list.find(x => x.id === id && x.where === w);
  assert.equal(at(8169, "ah").q, 6); assert.equal(at(4289, "vendor").q, 6); assert.equal(at(4304, "ah").q, 12); assert.equal(at(8172, "ah"), undefined);
  assert.equal(at(2321, "vendor").u, 100); assert.equal(at(2592, "bw").q, 4); assert.equal(p.make[0].crafts, 6);
  await d.page.click('nav.tabs [data-t="shop"]');
  const text = await d.page.innerText("#shopT"); for (const g of ["From vendors", "Alliance auction house", "Blackwater auction house"]) assert.ok(text.includes(g), g);
  await d.page.click("#shopClear"); assert.equal(await d.desk("shopPlan(planRows()).list.length"), 0);
  await d.page.click("#toast [data-undo]"); assert.equal(await d.desk("S.plan['leatherworking:9202']"), 3);
});
check("first visit: asks, starts plain, and remembers", async open => {
  const d = await open();
  await d.page.waitForSelector("#setupDlg[open]");
  assert.equal(d.calls.length, 0, "nothing is fetched until you've picked a realm");
  await d.page.selectOption("#su-faction", "horde"); await d.page.check('#su-profs [value="alchemy"]'); await d.page.check("#su-g-skin"); await d.page.click("#su-form .primary");
  await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  assert.deepEqual(await d.desk("[S.faction,S.have,disc(),S.mc,Object.values(S.stars).flat().length]"), ["horde", ["alchemy"], 0, 0, 0]);
  assert.match(await d.page.innerText("#barSum"), /Horde · Alchemy/);
  assert.equal(await d.desk("S.farmSkin&&document.getElementById('farmSkin').checked"), true);
  await d.page.reload(); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  assert.equal(await d.page.locator("#setupDlg[open]").count(), 0);
  assert.deepEqual(d.errors, []);
});
check("a desk from before the setup screen keeps its settings, stars and discount", async open => {
  const d = await open({ saved: { region: "eu", stars: { cooking: [9001] }, cross: { cooking: [9002] }, plan: { "cooking:9001": 40 }, tab: "cooking" } });
  assert.equal(await d.page.locator("#setupDlg[open]").count(), 0);
  assert.equal(await d.desk("S.tab"), "cooking");
  const s = await d.desk("S"); near(await d.desk("disc()"), .19, "10% twice over multiplies");
  assert.ok(s.stars.cooking.includes(9001)); assert.deepEqual(s.cross.cooking, [9002]); assert.equal(s.plan["cooking:9001"], 40); assert.equal(+s.mc, 50); assert.deepEqual(s.have, ["cooking", "first_aid", "leatherworking"]); assert.equal(s.farmSkin, true);
});
check("item search: / finds an item and its panel links to recipes", async open => {
  const d = await open({ saved: PLAIN });
  await d.page.keyboard.press("/"); await d.page.keyboard.type("cured thick"); await d.page.keyboard.press("Enter");
  const t = await d.page.innerText("#itemDlg"); assert.match(t, /Cured Thick Hide/); assert.match(t, /Made with/); assert.match(t, /Thick Test Armor/);
  await d.page.click('#itemDlg [data-go="leatherworking"]');
  assert.equal(await d.desk("S.tab"), "leatherworking"); assert.equal(await d.page.locator("#itemDlg[open]").count(), 0);
});
check("settings fold away, and still work", async open => {
  const d = await open({ saved: PLAIN, size: [390, 844] });
  assert.ok(await d.page.evaluate(() => document.querySelector("nav.tabs").getBoundingClientRect().top) < 420, "tabs start near the top on a phone");
  assert.equal(await d.page.isVisible("#share"), false);
  await d.page.click("#barBtn"); await d.page.fill("#share", "35");
  assert.match(await d.page.innerText("#barSum"), /35% share/);
});
check("changing realm mid-refresh ends on the new realm", async open => {
  const d = await open({ saved: PLAIN });
  await d.desk("(async()=>{const a=load();S.faction='horde';await load();await a})()");
  assert.equal(await d.desk("meta.house+houseWas"), "113eu,pvp,horde");
});

check("deposits: expected losses come off the profit, and can be turned off", async open => {
  const d = await open({ saved: { ...PLAIN, listH: 24 } });
  // vendor pays 500 for the hide; as many expire as sell, so one lost 60% deposit per sale
  near(await d.desk("depLoss(8172)"), 300, "24 hours"); near(await d.desk("S.listH='8',depLoss(8172)"), 100, "8 hours");
  const p = h => d.desk(`(S.listH='${h}',renderAll(),calc('leatherworking').find(r=>r.product===8172).p1)`);
  near(await p(0) - await p(24), 300, "profit difference");
});
check("a second visit reuses the big files, and prices still refresh", async open => {
  const d = await open({ saved: PLAIN }), first = [...d.calls];
  assert.ok(first.some(c => c.endsWith("/history")));
  const avg = await d.desk("avg7All(8172)"); d.calls.length = 0;
  await d.page.reload(); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  assert.ok(!d.calls.some(c => /history$|recipes$/.test(c)), d.calls.join());
  assert.ok(d.calls.some(c => c.endsWith("/items")));
  assert.equal(await d.desk("avg7All(8172)"), avg);
  await d.desk("kept('history:eu:110',HOUR,async()=>({items:{}}),'tomorrow')");
  assert.equal((await d.desk("idbDo('readonly',s=>s.getAllKeys())")).filter(k => k.startsWith("history")).length, 1, "a new day replaces the old copy"); assert.equal(await d.desk("REC.leatherworking.length"), 3);
});

check("the tour reaches every step, on desktop and phone", async open => {
  // a crafter, someone who only gathers, and a phone with the tips hidden
  for (const [size, more] of [[[1440, 900], {}], [[1440, 900], { have: [], gather: ["herb"] }], [[390, 844], {}], [[390, 844], { tips: false }]]) {
    const d = await open({ saved: { ...PLAIN, ...more, tab: "how" }, size });
    const steps = await d.desk("TOUR.length"); assert.ok(steps > 5);
    await d.page.click("#tourStart");
    for (let i = 1; i <= steps; i++) {
      assert.match(await d.page.innerText("#tourN"), new RegExp(`^Step ${i} of ${steps}$`));
      const s = await d.page.evaluate(() => { const r = x => x.getBoundingClientRect(), h = document.querySelectorAll(".tourhl"), b = h[0] && r(h[0]), t = r(document.getElementById("tour")); return { n: h.length, w: b && b.width, top: b && b.top, h: b && b.height, panel: t.top, wide: document.documentElement.scrollWidth - innerWidth }; });
      const where = `step ${i} at ${size[0]}px: ${JSON.stringify(s)}`;
      assert.ok(s.n === 1 && s.w > 0 && s.h > 0, "nothing outlined, " + where); assert.ok(s.top >= 0 && s.top + Math.min(s.h, 40) <= s.panel, "outline hidden, " + where); assert.ok(s.panel > 0 && s.wide <= 1, where);
      await d.page.click("#tourNext");
    }
    assert.equal(await d.page.isVisible("#tour"), false); assert.equal(await d.desk("S.tab"), "home");
    assert.equal(await d.page.isVisible("#opts"), false, "Settings folds away again"); assert.deepEqual(d.errors, []);
  }
});
check("tour: late prices keep the outline on screen, and on the plan they redraw", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "how" }, size: [390, 844] });
  await d.page.click("#tourStart"); await d.desk("renderHome()"); await d.page.waitForTimeout(100);
  assert.equal(await d.page.locator("#plan.tourhl").count(), 1);
  await d.desk("tourGo(2)");
  await d.page.evaluate(() => { const x = document.createElement("div"); x.style.height = "500px"; document.getElementById("t-cooking").prepend(x); }); await d.page.waitForTimeout(300);
  const [top, panel] = await d.page.evaluate(() => [".tourhl", "#tour"].map(q => document.querySelector(q).getBoundingClientRect().top));
  assert.ok(top >= 0 && top < panel, `outline at ${top}, panel at ${panel}`);
});
check("tour: Back goes back, and End tour or Escape leaves you there", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "how" } });
  for (const stop of [() => d.page.click("#tourX"), () => d.page.keyboard.press("Escape")]) {
    await d.desk("goTab('how')"); await d.page.click("#tourStart"); await d.page.click("#tourNext"); await d.page.click("#tourNext"); assert.equal(await d.desk("S.tab"), "cooking");
    await d.page.click("#tourBack"); assert.equal(await d.desk("S.tab"), "shop");
    await stop(); assert.equal(await d.page.isVisible("#tour"), false); assert.equal(await d.desk("S.tab"), "shop"); assert.equal(await d.page.locator(".tourhl").count(), 0);
  }
});
check("a new visitor is offered the tour once; a desk from before isn't", async open => {
  const go = async () => { const d = await open(); await d.page.click("#su-form .primary"); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML)); return d; };
  const back = async d => { await d.page.reload(); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML)); return d.page.isVisible("#welcome"); };
  let d = await go(); assert.ok(await d.page.isVisible("#welcome")); assert.equal(await back(d), true, "still offered until answered");
  await d.page.click("#welNo"); assert.equal(await d.page.isVisible("#welcome"), false); assert.equal(await back(d), false);
  d = await go(); await d.page.click("#welGo"); assert.ok(await d.page.isVisible("#tour")); assert.equal(await d.page.isVisible("#welcome"), false); assert.equal(await back(d), false); assert.deepEqual(d.errors, []);
  d = await open({ saved: PLAIN }); assert.equal(await d.page.isVisible("#welcome"), false);
});
check("first visit: discounts and Master Chef are asked, and Master Chef only of cooks", async open => {
  const d = await open(); await d.page.waitForSelector("#setupDlg[open]"); assert.ok(await d.page.isVisible("#su-mc"));
  await d.page.check('#su-profs [value="alchemy"]'); assert.equal(await d.page.isVisible("#su-mc"), false);
  await d.page.check('#su-profs [value="cooking"]'); await d.page.fill("#su-mc", "30"); await d.page.check("#su-hon"); await d.page.selectOption("#su-bart", "10"); await d.page.click("#su-form .primary");
  await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  near(await d.desk("disc()"), .19, "both discounts"); assert.deepEqual(await d.desk("[+S.mc,document.getElementById('mc').value,document.getElementById('hon').checked]"), [30, "30", true]); assert.deepEqual(d.errors, []);
});
check("help: every tab says how to use it, tips can be hidden, and the Help tab leads everywhere", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "home" } });
  const bare = await d.page.$$eval("nav.tabs [data-t]", b => b.map(x => x.dataset.t).filter(t => t !== "how" && document.querySelectorAll(`#t-${t}>.tip li`).length < 2)); assert.deepEqual(bare, []);
  await d.desk("goTab('cooking')"); assert.equal(await d.page.isVisible("#t-cooking .tip ol"), false); await d.page.click("#t-cooking .tip summary");
  await d.page.waitForSelector("#t-cooking .tipc:not([hidden])");   // filled by the toggle event, which comes just after the click
  assert.match(await d.page.innerText("#t-cooking .tipc"), /Profit \/ day[\s\S]*share of daily sales/, "the columns are explained without hovering");
  await d.page.click("#t-cooking [data-tipsoff]"); assert.equal(await d.page.isVisible("#t-cooking .tip"), false); await d.desk("goTab('flips')"); assert.equal(await d.page.isVisible("#t-flips .tip"), false);
  await d.page.click("#toast [data-undo]"); assert.ok(await d.page.isVisible("#t-flips .tip"));
  await d.desk("goTab('how')"); await d.page.uncheck("#tipsOn"); assert.equal(await d.desk("S.tips"), false); await d.page.check("#tipsOn");
  for (const t of await d.page.$$eval("#goals [data-help]", b => b.map(x => x.dataset.help))) { await d.desk("goTab('how')"); await d.page.click(`#goals [data-help="${t}"]`); assert.equal(await d.desk("S.tab"), t); assert.ok(await d.page.isVisible(`#t-${t} .tip ol`), t); }
  assert.deepEqual(d.errors, []);
});
check("help: the sums can be searched", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "how" } }), shown = () => d.page.$$eval("#howSums details", l => l.filter(x => x.offsetParent).map(x => x.querySelector("summary").textContent));
  await d.page.click('#howView [data-v="sums"]'); assert.equal(await d.page.isVisible("#howStart"), false); assert.equal((await shown()).length, 41);
  await d.page.fill("#sumQ", "95 hours"); assert.deepEqual(await shown(), ["Tailoring"]); assert.ok(await d.page.isVisible("#howSums details[open] p"));
  await d.page.fill("#sumQ", "zzz"); assert.ok(await d.page.isVisible("#sumNone")); await d.page.fill("#sumQ", ""); assert.equal((await shown()).length, 41); assert.equal(await d.page.isVisible("#sumNone"), false);
});

check("profit a day: a week's sales, a range, and material supply", async open => {
  const d = await open({ saved: PLAIN });
  // Bat Hachee: 900 x .95 - (2 x 100 + 40) = 615 each; 1000 a day over the week, 4000 yesterday; lowest listing 500
  const r = await d.desk("WK[900001]={all:1000,sure:1000},T[900001].vol=T[900001].sure=4000,P[900001].minp=500,TA[12223].near=40,(r=>({inc:r.inc,lo:r.incLow,hi:r.incHi,s:r.supply}))(calc('cooking').find(r=>r.rid===9001))");
  // sold at 899: the 40 at 500 would go within hours, and the next is 900. 135 meat are near 100 each; past them it climbs 10 over the
  // next 315, so 400 cost 265 x 265 / 2 x 10 / 315 more. Yesterday's sales would take 500 crafts, but only 450 crafts' meat is listed
  const more = n => (n - 135) ** 2 / 2 * 10 / 315, tight = (a, b, w) => assert.ok(Math.abs(a - b) < 1, `${w}: expected ${b}, got ${a}`);
  tight(r.inc, 200 * (899 * .95 - 240) - more(400), "a day"); tight(r.lo, 200 * (499 * .95 - 240) - more(400), "low"); tight(r.hi, 450 * (899 * .95 - 240) - more(900), "high");
  assert.deepEqual(r.s, { crafts: 67, id: 12223, have: 135, need: 400 }, "15% of 900 listed at this price");
  // with only 600 of the 1000 confirmed, the low end sells 600: 60 crafts
  tight(await d.desk("WK[900001].sure=600,calc('cooking').find(r=>r.rid===9001).incLow"), 120 * (499 * .95 - 240) - more(240), "low, confirmed only");
  await d.desk("renderProf('cooking')"); assert.equal(await d.page.getAttribute("#tbl-cooking thead th:nth-child(3)", "data-k"), "inc");
  assert.match(await d.page.innerText('#tbl-cooking'), /mats for ~67/);
});
check("sales: your own house's 7-day average, in units", async open => {
  const d = await open({ saved: PLAIN });
  // today and anything over 7 days ago don't count; a day with no row sold nothing; 12 watched hours count as half a day
  const week = rows => d.desk(`(t=>weekSales({f:["d","vol","hours","sure"],rows:${JSON.stringify(rows)}.map(([n,...r])=>[t-n*864e5,...r])}))(utcDay(Date.now()))`);
  let w = await week([[9, 99999, 24, 0], [7, 700, 24, 350], [6, 700, 24, 0], [5, 700, 24, 0], [4, 700, 24, 0], [3, 700, 24, 0], [1, 700, 24, 350], [0, 99999, 12, 0]]);
  near(w.all, 600, "sold"); near(w.sure, 100, "confirmed"); assert.equal(Object.keys(w.days).length, 7, "whole days, for your real share");
  w = await week([[2, 100, 12, 0], [1, 200, 24, 0]]); near(w.all, 200, "part of a day");
  assert.equal(await week([[0, 500, 12, 0]]), null, "only today");
  // TSM's regional figure, 10 here, never drags the house's own down
  const v = s => d.desk(`S.sales='${s}',P[900001].spd=FA[900001].spd=10,T[900001].vol=3000,T[900001].sure=1000,salesOf(900001).v`);
  assert.equal(await v("avg"), 3000, "last 24 hours until the average loads");
  await d.desk("WK[900001]={all:2000,sure:800}");
  assert.equal(await v("avg"), 2000); assert.equal(await v("sure"), 800); assert.equal(await v("day"), 3000); assert.equal(await v("tsm"), 10);
  await v("avg"); assert.equal(await d.desk("avgSold(900001)"), 2000, "every tab uses the same figure");
  await d.desk("goTab('cooking')"); assert.match(await d.page.innerText('#tbl-cooking tr[data-rid="9001"]'), /2,000\s+800 confirmed/);
  // averages kept from before are used for 2 days
  await d.desk("idbDo('readwrite',s=>s.put({900001:{all:480,sure:0,day:utcDay(Date.now())-2*864e5},900010:{all:480,sure:0,day:utcDay(Date.now())-3*864e5}},salesKey()))");
  await d.desk("(async()=>{WK={};await keptSales()})()"); assert.equal(await d.desk("salesOf(900001).v+'|'+salesOf(900001).from+'|'+salesOf(900010).from"), "480|week|day");
});
/* answers tk.gg's one-item requests: 480 sold on each of the last 7 days, or whatever body() gives. Returns the ids asked for */
const itemFeed = async (d, body) => {
  const asked = [], today = Math.floor(await d.desk("Date.now()") / 864e5) * 864e5;
  await d.page.waitForTimeout(700); await d.page.waitForFunction(() => window.__desk("!salesBusy"));   // what opening the page asked for
  await d.page.route(/\/item\/\d+\?hours=1/, r => {
    asked.push(+/item\/(\d+)/.exec(r.request().url())[1]); const b = body ? body(today) : { daily: { f: ["d", "vol", "hours", "sure"], rows: [1, 2, 3, 4, 5, 6, 7].map(n => [today - n * 864e5, 480, 24, 240]) } };
    return b ? r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }) : r.abort();
  });
  await d.desk("salesNone.for=null"); return asked;
};
const settled = async d => { let was = -1, n = 0; for (let i = 0; i < 30 && n < 2; i++) { await d.page.waitForTimeout(600); const now = await d.desk("salesBusy?-1:Object.keys(WK).length+salesNone.ids.size"); n = now >= 0 && now === was ? n + 1 : 0; was = now; } };
check("sales: 7-day averages are asked for only on screen, once a day", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "cooking" }, size: [1440, 500] }), asked = await itemFeed(d);
  await d.desk("scrollTo(0,0),lookSales()"); await settled(d); await d.page.evaluate(() => document.querySelector('#tbl-cooking tr[data-rid="9001"]').scrollIntoView({ block: "center" })); await settled(d);
  assert.equal(await d.desk("salesOf(900001).v+'|'+salesOf(900001).from"), "480|week"); assert.equal(asked.length, new Set(asked).size, "once each");
  assert.ok(!asked.includes(12223) && !asked.includes(2692), "not the materials"); assert.match(await d.page.innerText('#tbl-cooking tr[data-rid="9001"]'), /480\s+240 confirmed/);
  // a long list: only the rows that have been on the screen
  await d.desk("goTab('farm'),scrollTo(0,0)"); await settled(d); const all = await d.page.$$eval("#t-farm [data-tt]", e => new Set(e.map(x => x.dataset.tt)).size), n = asked.length;
  assert.ok(n > 1 && n < all, n + " of " + all);
  // an opened item is asked for wherever it is, and its panel fills in
  await d.desk("itemPanel(8172)"); await d.page.waitForFunction(() => document.getElementById("ipSold").textContent === "480"); assert.ok(asked.includes(8172)); await d.desk("$('itemDlg').close()"); await settled(d);
  // nothing twice: not on a refresh, nor after a reload, when the kept ones are used
  const upTo = asked.length; await d.desk("load()"); await settled(d); assert.equal(asked.length, upTo, "refresh");
  await d.desk("(async()=>{WK={};await keptSales();lookSales()})()"); await settled(d); assert.equal(asked.length, upTo, "reload"); assert.equal(await d.desk("WK[8172].all"), 480); assert.deepEqual(d.errors, []);
});
check("sales: tk.gg isn't asked more than it should be", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "home", sales: "day" } }), asked = await itemFeed(d);
  for (const s of ["day", "tsm"]) { await d.desk("S.sales='" + s + "',goTab('cooking')"); await d.page.waitForTimeout(700); } assert.equal(asked.length, 0, "a setting that doesn't use them");
  // 100 rows a day at most, but what you open still loads
  await d.desk("for(let i=1;i<=98;i++)WK[-i]={all:1,sure:0,day:utcDay(Date.now()),days:{}};S.sales='avg',goTab('farm')"); await settled(d); assert.equal(asked.length, 2, "two left of the 100");
  await d.desk("openSales(900001)"); await settled(d); assert.equal(asked.length, 3); assert.equal(asked[2], 900001);
  // not answering: a few tries, then left alone, and the last 24 hours stand in
  const e = await open({ saved: { ...PLAIN, tab: "farm" } }), tries = await itemFeed(e, () => null); await e.desk("lookSales()"); await settled(e); await e.desk("goTab('cooking')"); await settled(e);
  assert.ok(tries.length >= 3 && tries.length <= 4, String(tries.length)); assert.equal(await e.desk("salesOf(900001).from"), "day"); assert.deepEqual(e.errors, []);
});
check("TSM: an item's real share is measured once its average has loaded, with no request of its own", async open => {
  const d = await open({ saved: PLAIN }), asked = await itemFeed(d);
  await tsmLoad(d, tsmLua({ sold: [1, 2, 3].map(n => [900001, 48, n]), left: [1, 2, 3].map(n => [900001, n]) })); assert.equal(await d.desk("tsmShares().items[900001]??null"), null);
  await d.desk("openSales(900001)"); await d.page.waitForFunction(() => window.__desk("!!(tsmShares()||{items:{}}).items[900001]")); near(await d.desk("shareOf(900001)"), .1, "48 of 480");
  await settled(d); assert.equal(asked.filter(i => i === 900001).length, 1);
});
check("feeds: Blackwater comes from Umbral once a refresh", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "home" } }); await d.page.waitForFunction(() => window.__desk("flipTs>0"));
  assert.ok(!d.calls.some(c => /^\/api\/m\/eu-2-116/.test(c)), "not from tk.gg");
  d.calls.length = 0; await d.desk("(async()=>{await load();await loadFlips()})()"); assert.equal(d.calls.filter(c => c.endsWith("/items")).length, 2, "yours and Blackwater's");
});
check("sales: busy goods are estimated from AHledger when tk.gg is out, and nothing else is", async open => {
  const d = await open({ saved: PLAIN }), at = id => d.desk("(s=>s.v+'|'+s.from)(salesOf(" + id + "))"), mark = id => d.desk("soldMark(" + id + ")");
  const row = (id, n) => [id, 500, 500, 90, 500, 500, 10, 5, n, "", 500].join(":"), table = ["AHL1|forever/pvp/alliance/eu|1798240000|4", row(900001, 7000), row(900010, 1393), row(8172, 70000), row(2592, 0)].join("\n");
  await d.page.route(/ahledger/, r => r.fulfill({ status: 200, contentType: "text/plain", headers: { "access-control-allow-origin": "*" }, body: table }));
  await d.desk("load()"); assert.equal((await at(900001)).split("|")[1], "day", "tk.gg's own count comes first");
  await d.page.route(/tk\.gg/, r => r.abort()); await d.desk("(async()=>{T={};TA={};await load()})()");
  assert.equal(await at(900001), "1000|ahl", "a seventh of 7,000"); assert.match(await mark(900001), /AHledger est/);
  assert.match(await at(900010), /region/, "199 a day is too slow to trust"); assert.match(await at(2592), /region/); assert.match(await mark(900010), /region avg/);
  assert.match(await d.page.innerText("#err"), /estimated from AHledger/); await d.desk("goTab('cooking')"); assert.match(await d.page.innerText('#tbl-cooking tr[data-rid="9001"]'), /AHledger est/);
  assert.equal(await at(8172), "10000|ahl"); await d.desk("FA[8172].cls=4,ahlSales(['','8172:1:1:1:1:1:1:1:70000'])"); assert.match(await at(8172), /region/, "never gear");
  await d.desk("S.sales='tsm'"); assert.match(await at(900001), /region/, "picked in Settings"); assert.equal(await mark(900001), ""); await d.desk("S.sales='avg'");
  await d.page.route(/ahledger/, r => r.abort()); await d.desk("(async()=>{S.faction='horde';await load()})()"); assert.match(await at(900001), /region/, "never another house's"); assert.deepEqual(d.errors, []);
});
check("flips: how many are near the lowest Blackwater price is never guessed high", async open => {
  const d = await open({ saved: PLAIN }), at = (mkt, med, qty = 100) => d.desk(`nearLow(${JSON.stringify({ minp: 1000, mkt, med, qty })})`);
  assert.equal(await at(1000, 1040), 50, "half cost no more than the median"); assert.equal(await at(1020, 2000), 15, "the cheapest 15%"); assert.equal(await at(1300, 2000), 1, "one cheap listing"); assert.equal(await at(1000, 1000, 1), 1);
  await d.page.waitForFunction(() => window.__desk("flipTs>0"));
  assert.deepEqual(await d.desk("(b=>[b.ask,b.listed,b.near,b.cls])(TB[900001])"), await d.desk("(p=>[p.minp,p.qty,Math.floor(p.qty*.5),'Trade Goods'])(PB[900001])"));
});
check("flips: Umbral being down is said, not left loading", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "home" } }); await d.page.waitForFunction(() => window.__desk("flipTs>0"));
  await d.page.route(/faction=neutral/, r => r.abort()); await d.desk("(async()=>{S.faction='horde';await load();await loadFlips()})()");
  assert.match(await d.page.innerText("#homeP"), /Flips need Umbral Market/); assert.ok(!/Loading Blackwater/.test(await d.page.innerText("#homeP")));
});
check("sales: a desk from before keeps its own choice, moved to the new names", async open => {
  const was = async s => { const d = await open({ saved: { ...PLAIN, sales: s, v8: undefined } }); return d.desk("S.sales+'|'+$('sales').value"); };
  assert.equal(await was("sure"), "avg|avg"); assert.equal(await was("house"), "day|day"); assert.equal(await was("tsm"), "tsm|tsm");
});
check("sell price: 1c under the lowest, ignoring strays", async open => {
  const d = await open({ saved: PLAIN }), at = x => d.desk(`sellAt(900001,${JSON.stringify(x)})`);   // 1000 sold a day, so up to 100 is a stray
  assert.equal(await at({ minp: 500, mkt: 700, near: 400, next: 800 }), 499, "plenty at that price");
  assert.equal(await at({ minp: 500, mkt: 900, near: 3, next: 800 }), 799, "1c under the next one");
  assert.equal(await at({ minp: 500, mkt: 700, near: 3, next: 800 }), 700, "never over the market value");
  assert.equal(await at({ minp: 500, mkt: 700, near: null, next: null }), 499, "cautious when it isn't known");
  assert.equal(await at({ minp: 1, mkt: 1 }), 1, "never free");
  await d.desk("S.basis='med',P[900001].med=5000,renderAll()"); assert.equal(await d.desk("calc('cooking').find(r=>r.rid===9001).sell"), 899, "the buying price setting doesn't change it");
  await d.page.waitForFunction(() => window.__desk("flipTs>0"));   // Blackwater loads after the rest
  const r = await d.desk("[flipRows()[0].id,vendorBuys()[0].id].map(id=>[sellAt(id),FA[id].minp-1])"); for (const [a, b] of r) assert.equal(a, b);
});
check("sell price: a spike counts as the usual price, but materials cost what they cost", async open => {
  const d = await open({ saved: PLAIN });
  const price = (id, v) => d.desk(`for(const t of [P,FA])t[${id}]={...t[${id}],minp:${v},mkt:${v},med:${v}};renderAll()`), craft = () => d.desk("(r=>({sell:r.sell,p1:r.p1,cost:r.cost}))(calc('cooking').find(r=>r.rid===9001))");
  await price(900001, 1300); assert.equal((await craft()).sell, 1299, "up, but not a spike");
  await price(900001, 1400); let r = await craft(); assert.equal(r.sell, 900, "the usual price"); near(r.p1, 900 * .95 - r.cost, "profit uses it");
  assert.match(await d.desk("spikeText(900001)"), /listed 13s 99c/); assert.equal(await d.desk("listAt(900001)"), 1399, "Flips and Vendors keep their own limits");
  await d.desk("HALL[900001]=[900,900,900,1400,1400,1400,1400,1400].map(v=>[v,v,v,9])"); assert.equal((await craft()).sell, 1399, "high most of the week is the new normal");
  await d.desk("HALL[900001]=HALL[900001].slice(-4)"); assert.equal((await craft()).sell, 1399, "too little history to say");
  // the bat wing the craft needs, and that bats drop: 100 is usual
  const was = await craft(); await price(12223, 300); r = await craft(); near(r.cost - was.cost, 400, "materials cost today's price");
  assert.match(await d.desk("matRow({r:12223,q:2,u:300,buy:300},'cooking')"), /usually 1s/);
  const farm = await d.desk("farmCalc().flatMap(a=>a.drops).filter(x=>x.id===12223).map(x=>x.price)"); assert.ok(farm.length && farm.every(p => p === 100), "farmed at the usual price");
  await d.desk("P[13759]=FA[13759]={...FA[13759],minp:9e5,mkt:9e5}"); assert.ok(await d.desk("fishCalc().I[13759].u.raw===weekMid(13759)"), "and fished");
  for (const t of ["farm", "fish", "cooking", "herb", "mine", "skin"]) { await d.desk(`goTab('${t}')`); assert.ok(!/NaN|undefined/.test(await d.page.innerText("#t-" + t)), t); }
  assert.deepEqual(d.errors, []);
});
check("crowded markets: your share shrinks past a day of stock", async open => {
  const d = await open({ saved: PLAIN }), share = q => d.desk(`P[900001].qty=${q},shareOf(900001)`);   // 1000 sold a day
  near(await share(1000), .2, "1 day"); near(await share(2000), .2 * 2 ** -.85, "2 days"); near(await share(12000), .2 * 12 ** -.85, "12 days"); near(await d.desk("shareOf()"), .2, "no item");
  await share(12000); near(await d.desk("calc('cooking').find(r=>r.rid===9001).mine"), 1000 * .2 * 12 ** -.85, "what you'd sell a day");
  await d.desk("goTab('cooking')"); assert.match(await d.page.innerText('#tbl-cooking tr[data-rid="9001"]'), /12 days listed/);
  await d.desk("P[900001].spd=0,T[900001].sure=0,T[900001].vol=0,TA[900001].vol=0,TA[900001].sure=0,FA[900001].spd=0"); assert.equal(await d.desk("shareOf(900001)"), .2, "nothing sold is not a crowd");
});
check("buying in bulk: past the cheap listings a material gets dearer, up to the vendor's price", async open => {
  const d = await open({ saved: { ...PLAIN, sub: true } });
  // 900 meat listed, 135 of them near 100, median 300: from 135 to 450 the price climbs by 200
  await d.desk("P[12223].med=300"); assert.equal(await d.desk("bulkExtra(12223,135,100)"), 0); near(await d.desk("bulkExtra(12223,450,100)"), 315 * 200 / 2, "to halfway");
  assert.equal(await d.desk("FA[2321].med=900,bulkExtra(2321,3000,90)"), await d.desk("(3000-buyable(2321))*(vend(2321)-90)"), "a vendor sells it at 100");
  // armor's hides are made, so what runs out is the raw hide: 2 for each armor
  assert.deepEqual(await d.desk("rawMats('leatherworking',[[8172,2],[4304,4]]).map(m=>[m.id,m.q])"), [[8169, 2], [4304, 4]]);
  // each craft earns 100: worth making until the next one's meat costs 100 more, at 157.5 past the first 135
  near(await d.desk("bestCount(100,400,[{id:12223,q:1,u:100}])"), 135 + 157.5, "stops when it no longer pays"); near(await d.desk("bestCount(1e6,4000,[{id:12223,q:1,u:100}])"), 900, "and at what's listed");
  const L = await d.desk("S.plan={'cooking:9001':200},(L=>({x:L.extra,c:L.cost}))(shopPlan(planRows()).list.find(x=>x.id===12223))"); near(L.x, 265 * 265 / 2 * 200 / 315, "shopping list extra"); near(L.c, 40000 + L.x, "shopping list cost");
});
check("today's plan: shares materials and crafts, keeps to a budget, and fills the shopping list", async open => {
  const d = await open({ saved: { ...PLAIN, stars: { cooking: [9001, 9002, 8623], leatherworking: [9202] } } });
  const plan = () => d.desk("(p=>({rows:p.rows.map(x=>[x.r.prof+':'+x.r.rid,x.n,x.gain]),spent:p.spent,profit:p.profit}))(planCrafts())");
  const sums = await d.desk(`(p=>{const need={};let cost=0,sales=0;for(const {r,n} of p.rows){cost+=r.cost*n;sales+=(r.p1+r.cost)*n;for(const m of r.raw)need[m.id]=[(need[m.id]||[0])[0]+m.q*n,m.u]}for(const id in need)cost+=bulkExtra(+id,...need[id]);return{cost,profit:sales-cost,spent:p.spent,said:p.profit,over:Object.keys(need).filter(id=>need[id][0]>listedOf(+id)+.01)}})(planCrafts())`);
  near(sums.spent, sums.cost, "spend, all materials added up"); near(sums.said, sums.profit, "profit, all materials added up"); assert.deepEqual(sums.over, [], "never more than is listed");
  let p = await plan(); assert.ok(p.rows.length > 1 && p.rows.length <= 8); near(p.rows.reduce((s, r) => s + r[2], 0), p.profit, "rows add up"); assert.ok(p.rows.reduce((s, r) => s + r[1], 0) <= 500);
  const free = p.profit; await d.page.fill("#budget", "1"); p = await plan(); assert.ok(p.spent <= 10000 && p.spent > 5000 && p.profit < free, JSON.stringify(p));
  assert.equal(await d.page.evaluate(() => document.activeElement.id), "budget"); await d.desk("renderHome()"); assert.equal(await d.page.evaluate(() => document.activeElement.id), "budget", "a refresh leaves you typing");
  await d.page.click("#planAdd"); await d.page.click("#planAdd"); assert.deepEqual(await d.desk("S.plan"), Object.fromEntries(p.rows.map(r => [r[0], r[1]])), "twice doesn't double it");
  await d.desk("S.cap=10;renderAll()"); assert.equal((await plan()).rows.reduce((s, r) => s + r[1], 0) <= 10, true, "crafts a day");
  await d.page.fill("#budget", "0.001"); assert.match(await d.page.innerText("#plan"), /Nothing that returns 5% or more fits/); assert.deepEqual(d.errors, []);
});
check("today's plan: spends a budget well, and least effort makes most of it from far fewer crafts", async open => {
  const d = await open({ saved: { ...PLAIN } });
  // a dear craft that pays best each, two cheap ones that pay best for the gold, and one that returns most of all but only pennies: 54, 11 and 8 silver, with no shared materials
  const list = [[68500, 5400, 113], [2600, 1100, 400], [1300, 800, 144], [30, 70, 500]];
  const plan = (budget, ease) => d.desk(`(()=>{S.budget=${budget};S.cap=500;const p=planCrafts(${JSON.stringify(list)}.map(([cost,p1,want],i)=>({cost,p1,want,mine:want,yld:1,raw:[],product:990001+i,rid:i,known:true,star:true})),${ease});return{profit:p.profit,spent:p.spent,crafts:p.crafts,n:p.rows.reduce((s,x)=>s+x.n,0),most:p.most&&p.most.profit}})()`);
  // the most any mix could make
  const most = gold => { let best = 0; const [A, B, C, D] = list; for (let a = 0; a <= A[2]; a++) for (let c = 0; c <= C[2]; c++) for (let b = 0; b <= B[2]; b += 4) { const left = gold * 1e4 - a * A[0] - c * C[0] - b * B[0], n = Math.min(500 - a - b - c, Math.floor(left / D[0])); if (n < 0) break; best = Math.max(best, a * A[1] + b * B[1] + c * C[1] + n * D[1]); } return best; };
  for (const gold of [25, 100, 200, 400, 600, 2000]) {
    const p = await plan(gold, false), top = most(gold); assert.ok(p.spent <= gold * 1e4 && p.n <= 500 && p.crafts === p.n, `${gold}g: ${JSON.stringify(p)}`); assert.ok(p.profit >= top * .93, `${gold}g makes ${p.profit} of ${top}`);
    const e = await plan(gold, true); assert.ok(e.spent <= gold * 1e4 && e.crafts < p.crafts && e.profit >= p.profit * 2 / 3 && e.most === p.profit, `${gold}g, least effort: ${JSON.stringify([e, p])}`);
  }
  await d.desk("S.budget='';S.stars={cooking:[9001,9002,8623],leatherworking:[9202]};renderAll()");
  const all = await d.desk("dayPlan.crafts"); await d.page.check("#planEase"); assert.ok(await d.desk("S.planEase&&dayPlan.crafts") < all, "ticking it redraws the plan"); assert.match(await d.page.innerText("#planBody"), /Making the most takes/);
  await d.desk("renderHome()"); assert.equal(await d.page.isChecked("#planEase"), true, "and it stays ticked"); await d.page.uncheck("#planEase"); assert.equal(await d.desk("dayPlan.crafts"), all); assert.deepEqual(d.errors, []);
});
check("today's plan: a few big earners that sell beat a long list, and thin returns are left out", async open => {
  const d = await open({ saved: { ...PLAIN, stars: { leatherworking: [9202] } } });
  // the armor costs 10400. p: what it sells for, sold: how many a day. 20 are listed, so slow days are crowded; qty 3 keeps them clear
  const armor = (p, sold, made = 0) => d.desk(`(()=>{Object.assign(P[900010],{minp:${p},mkt:${p},med:${p},qty:3});HALL={};H={};WK={};T[900010].vol=T[900010].sure=TA[900010].vol=TA[900010].sure=${sold};_mk={};TSM=${made}?{at:Date.now(),region:'eu',houses:{'pvp|alliance':{chars:[],recipes:{},stock:{900010:${made}},listed:{},sold:{},left:{},money:0,gold:{},led:[],when:{}}}}:null;const x=planCrafts().rows.find(x=>x.r.rid===9202);TSM=null;return x?x.n:0})()`);
  assert.equal(await armor(40000, 10), 2, "sells 2 a day at 20%"); assert.equal(await armor(40000, 2), 1, "0.4 a day: one, that takes a few days");
  assert.equal(await armor(40000, .5), 0, "0.1 a day is too slow"); assert.equal(await armor(40000, 2, 1), 0, "not another while the last is unsold");
  // after the 5% cut: 11300 leaves 335 (3%), 11600 leaves 620 (6%)
  const offered = () => d.desk("bestCrafts().some(r=>r.rid===9202)");
  await armor(11300, 10); assert.equal(await offered(), false, "3% back isn't worth it"); await armor(11600, 10); assert.equal(await offered(), true, "6% is");
  assert.ok(await d.desk("planCrafts().rows.every((x,i,a)=>x.gain>=a.reduce((s,y)=>s+y.gain,0)*.04)"), "nothing that adds next to nothing");
  await d.desk("(()=>{Object.assign(P[900010],{minp:40000,mkt:40000,med:40000,qty:3});T[900010].vol=T[900010].sure=2;TA[900010].vol=TA[900010].sure=2;renderAll()})()");
  assert.match(await d.page.innerText("#plan"), /Thick Test Armor\s+Leatherworking · make 1 · ~4 days to sell/); assert.deepEqual(d.errors, []);
});
check("a feed that never answers is given up on, and Refresh works again after", async open => {
  const status = d => d.page.innerText("#status"), done = d => d.page.waitForFunction(() => window.__desk("loading===null"));
  for (const [feed, left] of [[/umbralmarket.*\/items/, /Umbral Market: timed out/], [/tk\.gg\/api\/m\//, /tk\.gg isn't answering/], [/\/history/, /history unavailable/]]) {
    const d = await open({ saved: { ...PLAIN, tab: "cooking" } }), hang = () => {};
    // the kept history would hide a hang
    await d.desk("idbDo('readwrite',s=>s.clear())"); await d.page.route(feed, hang); await d.desk("(()=>{STALL=300;load()})()"); await done(d);
    assert.match(await d.page.innerText("#err"), left); assert.ok(await d.desk("calc('cooking').some(r=>r.sell>0)"), "the other feeds still show prices");
    await d.page.unroute(feed, hang); await d.page.click("#refresh"); await done(d); assert.ok(!left.test(await d.page.innerText("#err"))); assert.match(await status(d), /last scan/); assert.deepEqual(d.errors, []);
  }
});
check("a slow feed isn't given up on while it's still sending", async open => {
  const d = await open({ saved: PLAIN });
  await d.desk("fetch=async()=>{let i=0;return new Response(new ReadableStream({async pull(c){await new Promise(z=>setTimeout(z,100));c.enqueue(new TextEncoder().encode(i?' ':'[1'));if(++i>8){c.enqueue(new TextEncoder().encode(',2]'));c.close()}}}))},0");
  assert.deepEqual(await d.desk("getJSON('x',500)"), [1, 2], "900 ms in all, never 500 without a word");
});
check("one recipe list failing leaves the other professions, and it's asked for again", async open => {
  const d = await open({ saved: PLAIN }), feed = /recipes\?profession=cooking/, off = r => r.abort(), n = () => d.desk("[REC.cooking.length,REC.alchemy.length,REC.enchanting.length,Object.keys(TKV).length].map(x=>x>0)");
  await d.page.route(feed, off); await d.desk("(async()=>{await idbDo('readwrite',s=>s.clear());for(const p in REC)REC[p]=[];TKI={};TKV={};await load()})()");
  assert.deepEqual(await n(), [false, true, true, true]); assert.match(await d.page.innerText("#err"), /Recipes for Cooking didn't load/);
  await d.page.unroute(feed, off); await d.desk("checkFeeds()"); assert.deepEqual(await n(), [true, true, true, true]); assert.ok(!/Recipes/.test(await d.page.innerText("#err"))); assert.deepEqual(d.errors, []);
});
check("tabs: professions you don't have wait under More", async open => {
  let d = await open({ saved: PLAIN }); const shown = () => d.page.$$eval("#profTabs [data-t]", b => b.filter(x => !x.hidden).map(x => x.dataset.t));
  assert.deepEqual(await shown(), ["cooking", "leatherworking"]); await d.page.click("#moreProf"); assert.equal((await shown()).length, 8); assert.equal(await d.page.getAttribute("#moreProf", "aria-expanded"), "true");
  await d.page.click('nav.tabs [data-t="alchemy"]'); await d.page.click("#moreProf"); assert.deepEqual(await shown(), ["cooking", "leatherworking", "alchemy"], "the open one stays");
  await d.page.click('nav.tabs [data-t="home"]'); assert.deepEqual(await shown(), ["cooking", "leatherworking"]);
  await d.page.click("#barBtn"); await d.page.click("#setupBtn"); await d.page.check('#su-profs [value="tailoring"]'); await d.page.click("#su-form .primary"); await d.page.waitForFunction(() => !document.querySelector('#profTabs [data-t="tailoring"]').hidden); assert.deepEqual(await shown(), ["cooking", "leatherworking", "tailoring"]);
  d = await open({ saved: { ...PLAIN, have: [] } }); assert.equal((await shown()).length, 8); assert.equal(await d.page.isVisible("#moreProf"), false);
});
check("setup: gathering professions you don't have wait under More, and skipping shows everything", async open => {
  let d = await open(); const loaded = () => d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  const shown = () => d.page.$$eval("nav.tabs [data-t]", b => b.filter(x => !x.hidden && ["skin", "herb", "mine", "fish"].includes(x.dataset.t)).map(x => x.dataset.t)), fishing = () => d.page.locator('#homeP h3 [data-go="fish"]').count();
  await d.page.check('#su-profs [value="alchemy"]'); await d.page.check("#su-g-herb"); await d.page.check("#su-g-mine"); await d.page.click("#su-form .primary"); await loaded();
  assert.deepEqual(await shown(), ["herb", "mine"]); assert.equal(await fishing(), 0); assert.match(await d.page.innerText("#barSum"), /Alchemy \+ Herbalism \+ Mining/);
  await d.page.click("#moreGather"); assert.equal((await shown()).length, 4); await d.page.click('nav.tabs [data-t="fish"]'); await d.page.click("#moreGather"); assert.deepEqual(await shown(), ["herb", "mine", "fish"], "the open one stays");
  await d.page.click('nav.tabs [data-t="home"]'); await d.page.reload(); await loaded(); assert.deepEqual(await shown(), ["herb", "mine"], "remembered");
  assert.deepEqual(await d.desk("readBackup(backupText()).gather"), ["herb", "mine"]);
  await d.page.click("#barBtn"); await d.page.click("#setupBtn"); assert.equal(await d.page.isChecked("#su-g-herb"), true); await d.page.check("#su-g-fish"); await d.page.click("#su-form .primary");
  await d.page.waitForSelector('#homeP h3 [data-go="fish"]'); assert.deepEqual(await shown(), ["herb", "mine", "fish"]); assert.deepEqual(d.errors, []);
  for (const skip of [() => d.page.keyboard.press("Escape"), () => d.page.click("#su-form .primary")]) {
    d = await open(); await d.page.waitForSelector("#setupDlg[open]"); await skip(); await loaded();
    assert.equal((await shown()).length, 4); assert.equal(await d.page.isVisible("#moreGather"), false); assert.equal(await fishing(), 1); assert.match(await d.page.innerText("#barSum"), /All professions/);
  }
  d = await open({ saved: PLAIN }); assert.equal((await shown()).length, 4, "a desk that was never asked keeps them all");
});
check("I have this recipe: patterns only count once you say so", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "leatherworking", v5: 1, hideOut: {} } }), row = '#tbl-leatherworking tr[data-rid="9202"]', btn = d.page.locator(row + ' [data-act="know"]'), cards = () => d.page.innerText("#cards-leatherworking");
  const steady = async () => (await cards()).split("Worth learning")[0], show = v => d.page.selectOption("#view-leatherworking", v), there = () => d.page.locator(row).count();
  assert.ok(!/Thick Test Armor/.test(await steady())); assert.match((await cards()).split("Worth learning")[1], /Thick Test Armor/);
  const hide = '#tbl-leatherworking tr[data-rid="9201"]', hideBtn = d.page.locator(hide + ' [data-act="know"]');
  assert.equal(await hideBtn.getAttribute("aria-pressed"), "true", "a trainer teaches this one"); assert.equal(await d.page.locator('tr[data-rid="9203"] [data-act="know"]').getAttribute("aria-pressed"), "false", "no pattern, but no trainer either");
  await hideBtn.click(); assert.deepEqual(await d.desk("[S.cross.leatherworking,calc('leatherworking').find(r=>r.rid===9201).known]"), [[9201], false]); await hideBtn.click(); assert.deepEqual(await d.desk("[S.cross.leatherworking,S.know.leatherworking]"), [[], []]);
  assert.deepEqual(await d.desk("[fromTrainer('cooking',{recipe:52640,yellow:1}),fromTrainer('leatherworking',{recipe:51874,yellow:320}),fromTrainer('leatherworking',{recipe:2195,yellow:50}),fromTrainer('leatherworking',{recipe:2195,taught_by:[1]})]"), [true, false, true, false], "campfire, Polar Tunic, light hide, anything with a pattern");
  await show("mine"); assert.equal(await there(), 0); await show("need"); assert.equal(await there(), 1); await show("all");
  await btn.click(); assert.equal(await btn.getAttribute("aria-pressed"), "true"); assert.equal(await d.page.locator("#tbl-leatherworking tr.det").count(), 0, "doesn't open the row");
  assert.match(await steady(), /Thick Test Armor/); await show("need"); assert.equal(await there(), 0); await show("mine"); assert.equal(await there(), 1);
  assert.ok(await d.desk("planCrafts().rows.some(x=>x.r.rid===9202)")); assert.deepEqual(await d.desk("readBackup(backupText()).know"), { leatherworking: [9202] });
  await d.page.reload(); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML)); assert.equal(await there(), 1, "remembered"); await show("all");
  await d.page.click(row + ' [data-act="cross"]'); assert.equal(await btn.getAttribute("aria-pressed"), "false"); await btn.click(); assert.deepEqual(await d.desk("[S.cross.leatherworking,S.know.leatherworking]"), [[], [9202]], "having it uncrosses it");
  await d.page.click(row + ' [data-act="stars"]'); await btn.click(); assert.deepEqual(await d.desk("[S.stars.leatherworking,S.know.leatherworking]"), [[], []], "not having it unstars it");
  await d.page.click('nav.tabs [data-t="home"]'); await d.page.click('[data-have="leatherworking:9202"]'); assert.match(await d.page.locator(".hp").nth(1).innerText(), /Thick Test Armor/);
  await d.page.click("#toast [data-undo]"); assert.ok(!/Thick Test Armor/.test(await d.page.locator(".hp").nth(1).innerText())); assert.deepEqual(d.errors, []);
});
check("craft tables: a few columns, the rest a click away and still sortable", async open => {
  for (const size of [[1440, 900], [390, 844]]) {
    const d = await open({ saved: { ...PLAIN, mc: 50, tab: "cooking", v5: 1, hideOut: {}, sort: { cooking: { k: "p100", d: -1 } } }, size });
    assert.equal(await d.page.locator("#tbl-cooking thead th").count(), 9); assert.equal(await d.page.inputValue("#sort-cooking"), "p100");
    await d.page.selectOption("#sort-cooking", "days"); assert.deepEqual(await d.desk("S.sort.cooking"), { k: "days", d: 1 });
    await d.page.click('#tbl-cooking tr[data-rid="9001"] .caret'); const t = await d.page.innerText("#tbl-cooking tr.det");
    for (const x of ["Price vs 7 days", "Mats vs 7 days", "Mats via Blackwater", "Cost of 100 crafts", "Days to sell", "Listed now", "Learn from", "without Master Chef"]) assert.ok(t.includes(x), x);
    const b = await d.page.locator("#tbl-cooking .dfacts").boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= size[0], JSON.stringify(b));
    assert.deepEqual(await d.page.$$eval("#tbl-cooking .reags > span", (s, w) => s.flatMap(x => { const r = [...x.children].map(c => c.getBoundingClientRect()); return r.filter((a, i) => a.right > w || r.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)).map(() => x.innerText); }), size[0]), [], "materials overlap or run off");
    assert.ok(await d.page.$$eval("#tbl-cooking .reags > .mat", s => s.length === 2 && s[1].getBoundingClientRect().top >= s[0].getBoundingClientRect().bottom), "one material per line");
    if (size[0] > 1000) assert.ok(await d.page.$eval("#t-cooking .tw", e => e.scrollWidth <= e.clientWidth + 1), "no sideways scrolling");
    assert.deepEqual(d.errors, []);
  }
});
check("craft tables: sorted by profit on 100 crafts with Master Chef, or on a stack", async open => {
  // a desk that was sorted by profit a day moves over once, and a later choice sticks
  const d = await open({ saved: { ...PLAIN, mc: 50, tab: "cooking", v5: 1, v6: 1, hideOut: {}, sort: { cooking: { k: "inc", d: -1 }, leatherworking: { k: "inc", d: -1 } } } });
  assert.deepEqual(await d.desk("[S.sort.cooking,S.sort.leatherworking]"), [{ k: "p100", d: -1 }, { k: "p100", d: -1 }]);
  const head = p => d.page.innerText(`#tbl-${p} th.sorted`), order = p => d.desk(`[...document.querySelectorAll('#tbl-${p} tbody tr[data-rid]')].map(t=>calc('${p}').find(r=>r.rid==t.dataset.rid).p100??-1e15)`);
  assert.match(await head("cooking"), /Profit \/ 100 \+ 50% MC/i); let o = await order("cooking"); assert.ok(o.length > 1); assert.deepEqual(o, [...o].sort((a, b) => b - a));
  await d.page.click('nav.tabs [data-t="leatherworking"]');
  assert.match(await head("leatherworking"), /Profit \/ stack/i); o = await order("leatherworking"); assert.ok(o.length > 1); assert.deepEqual(o, [...o].sort((a, b) => b - a));
  await d.page.selectOption("#sort-leatherworking", "inc"); await d.page.reload(); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  assert.equal(await d.desk("S.sort.leatherworking.k"), "inc"); assert.deepEqual(d.errors, []);
});
check("cooking: profit on 100 crafts says if Master Chef is in it, and shows both", async open => {
  // a desk that was sorted by the old "without Master Chef" keeps that order
  const d = await open({ saved: { ...PLAIN, mc: 50, tab: "cooking", v5: 1, v7: 1, hideOut: {}, sort: { cooking: { k: "p0", d: -1 } } } }), cell = () => d.page.innerText('#tbl-cooking tr[data-rid="9001"] td:nth-child(2)');
  assert.equal(await d.page.inputValue("#sort-cooking"), "p100n"); assert.match(await d.page.innerText("#tbl-cooking th.sorted"), /100 \+ 50% MC/i);
  // 100 crafts at 899 x .95 with 240 of mats; the 65 meat past the 135 near today's price cost 67 more
  assert.match(await cell(), /^10g 40s 40c\s+6g 13s 38c without MC$/);
  const p = await d.desk("[...document.querySelectorAll('#tbl-cooking tbody tr[data-rid]')].map(t=>calc('cooking').find(r=>r.rid==t.dataset.rid).p100n)"); assert.ok(p.length > 1); assert.deepEqual(p, [...p].sort((a, b) => b - a));
  const mc = v => d.page.evaluate(v => { const e = document.getElementById("mc"); e.value = v; e.dispatchEvent(new Event("input")); }, v);
  await mc(0); assert.equal((await cell()).trim(), "6g 13s 38c"); assert.match(await d.page.innerText("#tbl-cooking th.sorted"), /no MC/i); assert.deepEqual(d.errors, []);
});
check("where to buy: a vendor item lists its vendors, and which discounts count there", async open => {
  const d = await open({ saved: { ...PLAIN, hon: true, bart: 10, tab: "vend", vview: "buy", vq: "fine thread" } });
  await d.page.click('#vendT [data-where="2321"]'); assert.match(await d.page.innerText("#whereBuy"), /Stormwind City/); await d.page.click("#itemDlg [data-close]");
  await d.desk("itemPanel(14341)"); let t = await d.page.innerText("#whereBuy");
  assert.match(t, /40s 50c from a vendor you're Honored with, 45s 0c from any other/); assert.match(t, /Bombus Finespindle/); assert.match(t, /Outfitter Eric \(Gnomeregan Exiles\)/); assert.match(t, /Cowardly Crosby \(no reputation\)/); assert.ok(await d.desk("Object.values(VNPC).every(v=>typeof v[3]==='string')"), "every vendor's reputation is known"); assert.match(t, /Neutral vendors/i);
  // what Bombus Finespindle in Ironforge really charged, Honored and with Bartering rank 2, on 26 Dec 2026
  assert.deepEqual(await d.desk("TKV={2320:10,2321:100,4289:50,4291:500,8343:2000,14341:5000,2325:1000,6260:50,2604:50},Object.keys(TKV).map(i=>[+i,vend(i)])"), [[2320, 9], [2321, 81], [2325, 810], [2604, 41], [4289, 41], [4291, 405], [6260, 41], [8343, 1620], [14341, 4050]]);
  near(await d.desk("vend(3372)"), 32.4, "five Leaded Vials at 1s 62c");
  assert.match(t, /Stormwind City Alexandra Bolero/); assert.ok(!/Orgrimmar/.test(t), "no Horde vendors");
  await d.desk("S.faction='horde';itemPanel(14341)"); t = await d.page.innerText("#whereBuy"); assert.match(t, /Orgrimmar/); assert.ok(!/Stormwind/.test(t));
  await d.page.click("#itemDlg [data-close]"); await d.desk("S.faction='alliance';S.hon=false;S.bart=0;goTab('home')");
  await d.page.locator(".hp", { hasText: "Vendor goods that sell" }).locator(".hrow[data-item]").first().click(); assert.ok(await d.page.isVisible("#whereBuy"), "from the Dashboard"); assert.deepEqual(d.errors, []);
});
check("a big margin is only an outlier in a quiet market, and thin evidence isn't recommended", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "home" } });
  const out = "calc('cooking').find(r=>r.rid===9001).out";
  assert.equal(await d.desk("P[900001].mkt=P[900001].minp=5000,P[900001].med=5000,H[900001]=HALL[900001]=null," + out), false, "90 listed, 1000 sold");
  assert.equal(await d.desk("P[900001].qty=5," + out), true, "5 listed");
  const learn = () => d.page.locator(".hp").nth(2).innerText();
  await d.desk("renderHome()"); assert.match(await learn(), /Thick Test Armor/);
  await d.desk("T[900010].vol=T[900010].sure=1,renderHome()"); assert.ok(!/Thick Test Armor/.test(await learn()), "1 sold a day");
});
check("a feed being down never shows the last auction house's prices or sales", async open => {
  let d = await open({ saved: PLAIN }); await d.page.route(/umbralmarket/, r => r.abort()); d.calls.length = 0;
  await d.desk("(async()=>{S.faction='horde';await load()})()");
  assert.ok(d.calls.some(c => c.endsWith("eu-2-113")) && !d.calls.some(c => c.endsWith("eu-2-110")), d.calls.join());
  assert.equal(await d.desk("meta.house"), 113); assert.ok(await d.desk("FA[2592].n==='Wool Cloth'&&ahOf(900001)===900"), "the other feed fills in");
  d = await open({ saved: PLAIN }); await d.page.route(/tk\.gg/, r => r.abort());
  assert.equal(await d.desk("(async()=>{T[900001].sure=777;S.faction='horde';await load();return Object.keys(T).length+Object.keys(TA).length})()"), 0);
  await d.page.route(/umbralmarket/, r => r.abort()); await d.desk("(async()=>{S.faction='alliance';await load()})()");
  assert.match(await d.page.innerText("#err"), /Refresh prices/); assert.ok(!/Gil Desk/.test(await d.page.content()));
});
check("tk.gg being down is said plainly, its stand-in figures are marked, and it's noticed coming back", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "home" } }), text = s => d.page.innerText(s), off = r => r.abort();
  assert.ok(!/region avg/.test(await d.page.innerHTML("#t-cooking"))); assert.ok(!/regional averages/.test(await text("#plan")));
  await d.page.route(/tk\.gg/, off); await d.desk("load()");
  assert.match(await text("#err"), /last time it answered/, "the same house keeps what it had");
  await d.desk("(async()=>{S.faction='horde';await load();await loadFlips()})()");
  assert.match(await text("#err"), /tk\.gg isn't answering.*region avg.*every 2 minutes/); assert.ok(!/Failed to fetch/.test(await text("#err"))); assert.match(await text("#status"), /tk\.gg offline/);
  assert.match(await text("#plan"), /regional averages/); assert.ok(await d.desk("flipRows().length>0"), "flips don't need it");
  await d.desk("goTab('cooking')"); assert.match(await text("#tbl-cooking"), /region avg/);
  await d.desk("S.vview='sell',goTab('vend')"); assert.match(await text("#vendT"), /needs tk\.gg/);
  await d.desk("S.vview='buy',renderVend()"); assert.match(await text("#vendT"), /region avg/);
  // still down: the check changes nothing. Back, with the scan it had before: loads again
  await d.desk("checkFeeds()"); assert.ok(await d.desk("!!meta.tkOff"));
  await d.page.unroute(/tk\.gg/, off); await d.page.route(/tk\.gg\/api\/markets/, r => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ houses: [{ key: "eu-2-113", snapshot: 1 }] }) }));
  await d.desk("checkFeeds()"); assert.equal(await d.desk("meta.tkOff"), null); assert.ok(await d.desk("Object.keys(TA).length>0"));
  assert.equal(await d.page.isVisible("#err"), false); assert.ok(!/offline/.test((await text("#status")).replace(/AHledger offline/, ""))); await d.desk("renderVend()"); assert.ok(!/region avg/.test(await text("#vendT")));
});
check("vendor check: carries on past false alarms, and never says it's checking when it isn't", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "vend", vview: "sell" } });
  await d.desk("(async()=>{while(vsMax)await new Promise(r=>setTimeout(r,20));VS={};window.setTimeout=(f=>(g,t)=>f(g,t===250?0:t))(setTimeout);let k=0;for(const id in TA){if(k++>=90)break;TA[id].ask=100;TA[id].near=1;TA[id].sell=1000;FA[id].minp=100}await checkVendorSells(60)})()");
  assert.equal(await d.desk("vsMax+vendorSells().slice(0,60).filter(r=>!r.ok).length"), 0); assert.ok(!/Checking|couldn't/.test(await d.page.innerText("#hintV")));
  await d.page.route(/wowhead/, r => r.abort()); await d.desk("(async()=>{VS={};await checkVendorSells(60)})()");
  assert.match(await d.page.innerText("#hintV"), /couldn't be checked/); assert.ok(!/Checking/.test(await d.page.innerText("#t-vend")));
});
check("shopping list: typing survives Tab and a refresh; have and got it come off", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "shop", stars: { cooking: [9001, 9002] } } }), box = r => d.page.locator(`[data-plan="cooking:${r}"]`), on = () => d.page.evaluate(() => document.activeElement.dataset.plan);
  await d.page.click("#shopPick summary"); await box(9001).fill("5"); await d.page.keyboard.press("Tab"); assert.equal(await on(), "cooking:9002");
  await d.page.keyboard.type("1"); await d.desk("load()"); await d.page.keyboard.type("2"); assert.equal(await on(), "cooking:9002"); assert.equal(await d.desk("S.plan['cooking:9002']"), 12);
  await d.page.click("h1"); await d.page.waitForFunction(() => document.querySelectorAll("#shopPlanned [data-plan]").length === 2);
  const left = () => d.desk("shopPlan(planRows()).list.find(x=>x.id===12223).left"); assert.equal(await left(), 22);
  await d.page.locator('[data-own="12223"]').fill("7"); assert.equal(await left(), 15); await d.page.click("h1");
  await d.page.waitForFunction(() => /15/.test(document.querySelector('[data-own="12223"]').closest("tr").children[3].innerText));
  await d.page.check('[data-got="12223:ah"]'); assert.equal(await left(), 0); assert.ok(!/12223/.test(await d.desk("window.__shopText")));
  await d.desk("S.plan['cooking:9001']=6;renderShop()"); assert.equal(await left(), 17, "needing more brings it back");
});
check("dashboard: the cart adds a day's worth and stays put", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "home" } });
  await d.page.waitForFunction(() => !/Loading Blackwater/.test(document.getElementById("homeP").innerText));
  await d.page.locator('.hr1', { hasText: "Bat Hachee" }).locator(".cart").first().click();
  assert.equal(await d.desk("S.tab"), "home"); assert.equal(await d.desk("S.plan['cooking:9001']"), 200);
  for (const i of [1, 3, 4]) assert.ok(await d.page.locator(".hp").nth(i).locator(".cart").count(), "panel " + i);
});
check("headings sort from the keyboard and say so", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "vend", vview: "buy" } });
  assert.equal(await d.page.$$eval("th[data-k]", t => t.filter(x => x.tabIndex < 0).length), 0);
  await d.page.focus('#vendT th[data-k="name"]'); await d.page.keyboard.press("Enter");
  assert.equal(await d.page.getAttribute('#vendT th[data-k="name"]', "aria-sort"), "ascending"); assert.equal(await d.page.evaluate(() => document.activeElement.dataset.k), "name");
  await d.page.keyboard.press(" "); assert.equal(await d.page.getAttribute('#vendT th[data-k="name"]', "aria-sort"), "descending");
});
check("backup: comes back the same, and rejects anything else", async open => {
  const d = await open({ saved: { ...PLAIN, stars: { cooking: [9001] }, plan: { "cooking:9001": 3 }, share: 35 } }), text = await d.desk("backupText()"), was = await d.desk("[S.stars,S.plan,S.share]");
  await d.desk("S.stars={};S.plan={};S.share=5;save()"); d.page.on("dialog", x => x.accept());
  await Promise.all([d.page.waitForEvent("load"), d.page.setInputFiles("#bkFile", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(text) })]);
  await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  assert.deepEqual(await d.desk("[S.stars,S.plan,S.share]"), was);
  for (const bad of ["nope", "[]", '{"app":"x","settings":{}}']) assert.equal(await d.desk(`(()=>{try{readBackup(${JSON.stringify(bad)});return 0}catch(e){return 1}})()`), 1, bad);
  assert.deepEqual(await d.desk(`(s=>[s.have,s.stars,s.plan,s.view])(readBackup('{"app":"jikkygolddesk","settings":{"have":["x","cooking"],"stars":{"y":[1],"cooking":["9","<b>"]},"plan":{"x:1":2,"cooking:<i>":3},"view":"hm"}}'))`), [["cooking"], { cooking: [9] }, {}, null].map((x, i) => i === 3 ? undefined : x));
});
check("herbs: worth a day, and maps", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "herb" } });
  near(await d.desk("herbRows({}).find(r=>r.id===765).day"), 900 * .2 * 99 * .95, "Silverleaf a day");
  await d.page.click('[data-h="765"]'); assert.ok(await d.page.locator("#herbT .mapbox i").count() > 100);
  assert.equal(await d.page.locator('#herbT tr[data-h]').count(), 36); assert.ok(await d.desk("HERBX.every(x=>x[4].every(i=>HERBS.some(h=>h[0]===i)))"));
  await d.page.click('[data-h="248822"]'); assert.match(await d.page.innerText('#herbT tr.det'), /Lotus Claw[\s\S]*Demonsage · Mount Hyjal/);
  await d.desk("itemPanel(249274)"); assert.match(await d.page.innerText('#itemDlg'), /Pick it\s+with Sungrass/); await d.page.keyboard.press('Escape');
  assert.deepEqual(d.errors, []);
});
const planOf = (d, p) => d.desk(`(L=>({cost:L.cost,rec:L.recipes,mats:L.mats,steps:L.steps.map(s=>s.c?[s.c.x.name,s.from,s.to,s.n]:["gap",s.from,s.to])}))(levelPlan("${p}"))`);
check("herb routes: a loop past most of the worth, that follows skill and price", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "herb", herbTab: "routes" } });
  // a tight square of herbs and one far away: the loop is the square, and skips the outlier
  const sq = await d.desk("herbLoop([[10,10,1],[10,30,1],[30,30,1],[30,10,1],[20,10,1],[20,30,1],[95,95,1]])");
  assert.equal(sq.length, 6); assert.ok(!sq.some(p => p[0] > 90)); near(await d.desk(`loopLen(${JSON.stringify(sq)})`), 2 * 20 + 2 * 20 * 772 / 515, "round the square, not across it");
  const rs = await d.desk("zoneRoutes(herbRows({})).map(r=>({k:r.key,n:r.n,t:r.total,on:r.mix.reduce((s,m)=>s+m.on*herbNet(m.h.id)*herbYield(m.h.id),0),all:r.hs.reduce((s,h)=>s+h.pts.length*herbNet(h.id)*herbYield(h.id),0)}))");
  assert.equal(rs.length, 18); for (const r of rs) assert.ok(r.on >= r.all * .7 && r.n <= r.t, JSON.stringify(r));
  await d.page.click('[data-hr="616"]'); assert.equal(await d.page.locator("#hrT svg.route polyline").count(), 2); assert.match(await d.page.innerText("#hrT tr.det"), /Dreamfoil[\s\S]*Marefoil/);
  assert.equal(await d.page.locator("#hrT .mini .ico").count(), 4, "an icon each");
  // each name in the table has its dots' colour
  assert.ok(await d.page.$eval("#hrT tr.det", r => { const c = e => getComputedStyle(e), keys = [...r.querySelectorAll(".mini .hkey")].map(e => c(e).color), dots = new Set([...r.querySelectorAll(".hdot")].map(e => e.classList.contains("ring") ? c(e).color : c(e).backgroundColor)); return keys.length === 4 && new Set(keys).size === 4 && keys.every(x => dots.has(x)); }));
  assert.deepEqual([await d.page.inputValue("#herbSkill"), await d.page.inputValue("#herbNodes")], ["300", "30"], "where the boxes start");
  // 30 nodes of 4 Silverleaf: 900 sold a day x 20% over 2 hours = 90 an hour at 95, the other 30 to a vendor at 10
  near(await d.desk("zoneRoutes(herbRows({}).filter(h=>h.id===765))[0].gph"), 90 * 95 + 30 * 10, "gold an hour");
  await d.page.fill("#herbNodes", "50"); assert.ok(await d.desk("zoneRoutes(herbRows({})).every(r=>r.rare?r.gph===null:r.gph>0&&r.per>=2&&r.per<=4&&r.gph<=r.worth*50*r.per+1)"));
  await d.page.fill("#herbNodes", ""); assert.equal(await d.desk("zoneRoutes(herbRows({}))[0].gph"), null, "cleared: no gold an hour");
  await d.page.fill("#herbSkill", "20"); assert.equal(await d.page.locator("#hrT tr[data-hr]").count(), 1, "only Zephras Isle at 20");
  await d.page.click('#herbView [data-v="herbs"]'); await d.page.click('[data-h="765"]'); assert.equal(await d.page.locator("#herbT svg.route").count(), 1);
  assert.deepEqual(d.errors, []);
});
check("herb routes: the map fits a phone", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "herb", herbTab: "routes" }, size: [390, 844] });
  await d.page.click('[data-hr="616"] .caret'); const b = await d.page.locator("#hrT .mapbox").boundingBox();
  assert.ok(b.x >= 0 && b.x + b.width <= 390, JSON.stringify(b));
});
check("mining: ores, maps and where stones come from", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "mine" } });
  assert.equal(await d.page.locator("#mineT tr[data-m]").count(), 18);
  near(await d.desk("oreRows().find(r=>r.id===2770).day"), await d.desk("farmPrice(2770)*.95*soldDay(2770)*shareOf(2770)"), "Copper Ore a day");
  assert.ok(await d.desk("OREX.every(x=>x[4].every(i=>ORES[i]))&&VEINS.every(v=>ORES[v[0]]&&v[2]>0&&Object.keys(v[4]).every(z=>MINEZ[z]))&&VEINS.every(v=>Object.values(v[4]).flat().every(p=>p.length===2&&p.every(n=>n>=0&&n<=100)))"));
  await d.page.click('[data-m="10620"]'); assert.equal(await d.page.locator("#mineT svg.route").count(), 1); assert.match(await d.page.innerText("#mineT tr.det"), /Mount Hyjal[\s\S]*Also in/);
  await d.page.click('[data-m="249391"]'); assert.match(await d.page.innerText("#mineT"), /no veins of its own[\s\S]*Copper Ore/);
  await d.page.fill("#mineSkill", "245"); assert.equal(await d.desk("oreBest(10620,245).hs.length"), 1, "no Rich Thorium at 245"); assert.equal(await d.page.locator('[data-m="248815"]').count(), 0);
  await d.desk("itemPanel(248815)"); assert.match(await d.page.innerText("#itemDlg"), /Mine it\s+Mount Hyjal Mining 300/);
  await d.page.click('#itemDlg [data-go="mine"]'); assert.equal(await d.page.locator("#mineT tr[data-m]").count(), 2, "the ore, and Pitchblende, which comes with it"); assert.equal(await d.page.inputValue("#mineSkill"), "300");
  assert.deepEqual(d.errors, []);
});
check("mining routes: shared spots count once, rare veins don't add worth, and skill is followed", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "mine", mineTab: "routes" } });
  // two veins on the same spot, one more of the first, and a rare one that must not count
  const r = await d.desk("mineRoute([{id:2770,name:'a',zone:0,pts:[[10,10],[50,50]]},{id:2771,name:'b',zone:0,pts:[[10,10.1]]},{id:2775,name:'c',zone:0,rare:1,pts:[[10,10],[90,90]]}])");
  assert.equal(r.total, 2); assert.deepEqual(r.mix.map(m => m.share), [.75, .25, 0]);
  const rs = await d.desk("mineRoutes(300).map(r=>({k:r.key,n:r.n,t:r.total,s:r.mix.reduce((t,m)=>t+m.share,0),rare:r.mix.some(m=>m.v.rare&&m.share),w:r.worth,max:Math.max(...r.hs.map(v=>herbNet(v.id)))}))");
  assert.equal(rs.length, 40); for (const r of rs) { near(r.s, 1, "shares"); assert.ok(!r.rare && r.n >= r.t * .5 && r.n <= r.t && r.w > 0 && r.w <= r.max + .01, JSON.stringify(r)); }
  await d.page.click('[data-mr="616"]'); assert.match(await d.page.innerText("#mrT tr.det"), /Rich Thorium Vein[\s\S]*Heavy Thorium Vein/); assert.equal(await d.page.locator("#mrT svg.route polyline").count(), 2);
  await d.page.click('[data-mr="616"]'); await d.page.click('[data-mr="331"]');
  assert.equal(await d.page.locator("#mrT .mini .ico").count(), 5, "an icon each");
  // each name in the table has its dots' colour
  assert.ok(await d.page.$eval("#mrT tr.det", r => { const c = e => getComputedStyle(e), keys = [...r.querySelectorAll(".mini .hkey")].map(e => c(e).color), dots = new Set([...r.querySelectorAll(".hdot")].map(e => e.classList.contains("ring") ? c(e).color : c(e).backgroundColor)); return keys.length === 5 && new Set(keys).size === 5 && keys.every(x => dots.has(x)); }));
  assert.deepEqual([await d.page.inputValue("#mineSkill"), await d.page.inputValue("#mineNodes")], ["300", "30"], "where the boxes start");
  near(await d.desk("mineRoutes(1).find(r=>r.key==='16593').gph"), await d.desk("sellHour(2770,30*3,herbNet(2770))"), "30 veins of 3 copper");
  await d.page.fill("#mineNodes", "50"); assert.ok(await d.desk("mineRoutes(300).every(r=>r.gph>0&&r.gph<=r.worth*150+1)"));
  await d.page.fill("#mineSkill", "20"); assert.ok(await d.desk("mineRoutes(20).every(r=>r.hs.length===1&&r.hs[0].id===2770)")); assert.equal(await d.page.locator('[data-mr="616"]').count(), 0);
  assert.deepEqual(d.errors, []);
});
check("gathering boxes: blank or 1 becomes 300 once, your own skill stays", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "herb", herbSkill: "1", mineSkill: "120", herbHr: "41" } });
  assert.deepEqual(await d.desk("[S.herbSkill,S.mineSkill,S.herbNodes]"), [300, "120", 30]);
  await d.page.fill("#herbSkill", "1"); await d.page.reload(); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  assert.equal(await d.page.inputValue("#herbSkill"), "1", "typed after that, it sticks");
});
check("mining routes: the map fits a phone", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "mine", mineTab: "routes" }, size: [390, 844] });
  await d.page.click('[data-mr="331"] .caret'); const b = await d.page.locator("#mrT .mapbox").boundingBox();
  assert.ok(b.x >= 0 && b.x + b.width <= 390, JSON.stringify(b));
});
check("levelling: the cheapest recipes, buying one when it pays", async open => {
  // an Alchemy range typed in before there was a Levelling tab carries over
  const d = await open({ saved: { ...PLAIN, tab: "level", lvProf: "alchemy", lvFrom: "1", lvTo: "21" } });
  // Force: 100 a craft, certain to 10. Brew: 10 a craft from 5, once its 300 recipe is bought
  let p = await planOf(d, "alchemy"); assert.deepEqual(p.steps, [["Elixir of Minor Force", 1, 5, 4], ["Bargain Brew", 5, 21, 16]]); near(p.cost, 560, "materials"); near(p.rec, 300, "recipe"); assert.deepEqual(p.mats, { 765: 4, 2449: 16 });
  await d.page.click("#lvAdd"); assert.deepEqual(await d.desk("S.list"), { "765:auto": 4, "2449:auto": 16 });
  await d.desk("toggle('cross','alchemy',9312);renderAll()");
  // without it: 9 + 5/.75 of Force, then Tonic, which trainers teach at 15: 5/.75 + 1/.25
  p = await planOf(d, "alchemy"); assert.deepEqual(p.steps, [["Elixir of Minor Force", 1, 15, 16], ["Test Tonic", 15, 21, 11]]); near(p.cost, 2150, "materials without it");
  // not having learned a trainer's recipe yet doesn't rule it out: you can on the way
  await d.desk("setHave('alchemy',54211,false);renderAll()"); assert.equal(await d.desk("crossed('alchemy',54211)"), true); assert.deepEqual((await planOf(d, "alchemy")).steps, p.steps); await d.desk("setHave('alchemy',54211,true);renderAll()");
  // a recipe with no trainer on record only counts once you say you have it
  await d.desk("delete LEARN.alchemy[1832];REC.alchemy.find(x=>x.recipe===1832).yellow=21;renderAll()"); assert.equal((await planOf(d, "alchemy")).steps.length, 1);
  await d.desk("setHave('alchemy',1832,true);S.lv.alchemy={from:1,to:25};renderAll()"); assert.equal((await planOf(d, "alchemy")).steps.at(-1)[0], "Test Tonic");
  assert.deepEqual(d.errors, []);
});
check("levelling: recipes vendors sell join the route, or are offered beside it", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "level", lvProf: "alchemy", lv: { alchemy: { from: 1, to: 21 } } } });
  const set = (row, side = "N") => d.desk(`VRNPC.push(["Test Vendor","Test Town","${side}"]);VREC.alchemy[9312]=${JSON.stringify(row).replace('"V"', "VRNPC.length-1")};renderAll()`), alts = () => d.desk("levelPlan('alchemy').steps.map(s=>s.alts.map(a=>[a.c.x.name,a.from,a.to,a.n,a.cost]))");
  // Bargain Brew's recipe is 300 on the AH: a vendor asking 200 is used instead, one asking 400 isn't
  await set([200, ["V"], []]); let p = await planOf(d, "alchemy"); assert.equal(p.steps[1][0], "Bargain Brew"); near(p.rec, 200, "the vendor's price"); assert.match(await d.page.innerText("#lvT"), /Test Vendor, Test Town, 2s/);
  await set([400, ["V"], []]); near((await planOf(d, "alchemy")).rec, 300, "the AH is cheaper"); assert.match(await d.page.innerText("#lvT"), /On the AH, 3s/);
  // not on the AH, and the vendor wants reputation and a station: the route does without, and offers it for the levels it covers
  await d.desk("for(const all of [P,FA,T,TA,H,HALL])delete all[900012]"); assert.equal(await d.desk("ahOf(900012)??null"), null);
  await set([200, [], ["V"], "Honored with Testers", "Loom"]); p = await planOf(d, "alchemy"); assert.deepEqual(p.steps.map(s => s[0]), ["Elixir of Minor Force", "Test Tonic"]); near(p.rec, 0, "nothing to buy");
  assert.deepEqual(await alts(), [[["Bargain Brew", 5, 15, 10, 100]], [["Bargain Brew", 15, 21, 6, 60]]]);
  assert.match(await d.page.innerText("#lvT .lvalt"), /or 5 to 15[\s\S]*sold out[\s\S]*Needs Honored with Testers[\s\S]*Needs a Loom/);
  // one costing over twice the route isn't worth a row
  await set([90000, ["V"], [], "Honored with Testers"]); assert.deepEqual(await alts(), [[], []]); await set([200, [], ["V"], "Honored with Testers", "Loom"]);
  // once it's yours it's in the route, and the other side's vendors are never offered
  await d.desk("setHave('alchemy',9312,true);renderAll()"); assert.equal((await planOf(d, "alchemy")).steps[1][0], "Bargain Brew"); await d.desk("setHave('alchemy',9312,false);S.cross.alchemy=[]");
  await set([200, ["V"], []], "H"); assert.deepEqual(await alts(), [[], []]); await d.desk("S.faction='horde'"); assert.equal((await planOf(d, "alchemy")).steps[1][0], "Bargain Brew");
  assert.deepEqual(d.errors, []);
});
check("levelling: the vendor recipe list is sound", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "level" } });
  assert.deepEqual(await d.desk("Object.keys(VREC).filter(p=>!PROFS[p])"), []); assert.equal(await d.desk("Object.values(VREC).flatMap(Object.values).length"), 331);
  assert.ok(await d.desk("VRNPC.every(v=>v[0]&&v[1]&&'AHN'.includes(v[2]))&&Object.values(VREC).flatMap(Object.values).every(([c,a,b])=>c>0&&a.length+b.length&&[...a,...b].every(i=>VRNPC[i]))"));
  const v = await d.desk("soldRecipe('tailoring',58570)"); assert.deepEqual([v.cost, v.who[0][0], v.rep, v.station, v.open], [75000, "Mishta", "Honored with Cenarion Circle", "Loom", false]);
});
check("levelling: every profession, enchants that make no item, and crafts used up later", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "level", have: ["tailoring"] } });
  assert.equal(await d.page.getAttribute('#lvPick [data-v="tailoring"]', "aria-selected"), "true", "starts on your profession");
  await d.page.fill("#lvTo", "20");
  // 9 bolts at 200 to reach 10, then 10 cloaks: 9 use those bolts, one more is bought for 500, plus 10 each
  let p = await planOf(d, "tailoring"); assert.deepEqual(p.steps, [["Test Bolt", 1, 10, 9], ["Test Cloak", 10, 20, 10]]); near(p.cost, 1800 + 500 + 100, "bolts bought once"); assert.deepEqual(p.mats, { 765: 18, 2449: 10, 900030: 1 });
  await d.page.click('#lvPick [data-v="enchanting"]'); assert.equal(await d.page.inputValue("#lvTo"), "300", "each profession keeps its own range");
  assert.match(await d.page.innerText("#lvT"), /1 to 25\s+Enchant Bracer - Inferior Stamina[\s\S]*25 to \d+\s+No recipe/);
  assert.equal(await d.desk("calc('enchanting').some(r=>!r.product)"), false, "enchants stay off the Craft tab");
  for (const k of await d.desk("Object.keys(PROFS)")) { await d.page.click(`#lvPick [data-v="${k}"]`); assert.ok(!/NaN|undefined|Infinity/.test(await d.page.innerText("#t-level")), k); assert.ok(await d.desk(`Object.values(LEARN.${k}).length>5`), k); }
  await d.desk("S.lv=5;S.lvProf='nope';save()"); await d.page.reload(); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  assert.deepEqual(d.errors, []);
});

check("levelling: fits a phone, even with a wide font", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "level", lvProf: "alchemy" }, size: [390, 844] });
  await d.page.addStyleTag({ content: "*{font-family:Verdana,'DejaVu Sans',sans-serif!important}" });
  assert.ok(await d.page.locator("#lvMats .chip .w").count() > 0, "a long label to test with");
  assert.ok(await d.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

/* the desk as it was at the last visit, hours ago: today's prices with some changed */
const seedVisit = (d, hours, change) => d.desk(`(async()=>{await(visitQ=visitQ.then(async()=>{const v=await idbDo('readonly',s=>s.get('visit:'+houseWas));v.prev=null;v.cur.t-=${hours}*HOUR;(${change})(v.cur);await idbDo('readwrite',s=>s.put(v,'visit:'+houseWas))}));await load();await visitQ})()`);
check("what's changed: compares prices with the last visit, using today's settings", async open => {
  const d = await open({ saved: { ...PLAIN, stars: { cooking: [9001] } } });
  assert.match(await d.page.locator(".hp").last().innerText(), /What's changed[\s\S]*Nothing to compare yet/);
  // Bat Hachee was 500 and its meat 200: 500 x .95 - 440 = 35 a craft then, 900 x .95 - 240 = 615 now
  await seedVisit(d, 20, "c=>{c.p[900001]=[500,500,500];c.p[12223]=[200,200,200]}");
  const c = await d.desk("(c=>({n:c.crafts.map(x=>[x.r.product,x.o.p1,x.r.p1]),m:c.mats.map(m=>[m.id,m.d])}))(visitChanges())");
  const bat = c.n.find(x => x[0] === 900001); near(bat[1], 35, "profit then"); near(bat[2], 615, "profit now"); assert.deepEqual(c.m, [[12223, -.5]]);
  const t = await d.page.locator(".hp").first().innerText(); assert.match(t, /What's changed[\s\S]*Bat Hachee/); assert.match(t, /▼ 50%\s*cheaper/);
  near(await d.desk("calc('cooking').find(r=>r.product===900001).p1"), 615, "today's prices are put back");
  await d.desk("S.cut=50;renderAll()"); assert.equal(await d.desk("visitChanges().crafts.length>0&&visitChanges().crafts.every(x=>x.r.product===900001)"), true, "a new AH cut isn't a price change");
  await d.page.click('#changes [data-item="12223"]'); assert.equal(await d.page.locator("#itemDlg[open] .pcbox").count(), 1);
  assert.deepEqual(d.errors, []);
});
check("what's changed: a dearer material isn't bad news, and says when it's worth gathering", async open => {
  const d = await open({ saved: { ...PLAIN, stars: { cooking: [9001] } } });
  await seedVisit(d, 20, "c=>{c.p[12223]=[50,50,50]}");
  const row = d.page.locator('#changes [data-item="12223"]');
  assert.match(await row.innerText(), /▲ 100%\s*dearer/); assert.equal(await row.locator(".hv .b, .hv .g").count(), 0, "neither good nor bad");
  // Meaty Bat Wing drops from bats: worth it once it earns a tenth of the best hour
  const share = "(b=>Math.max(...farmCalc().flatMap(a=>a.drops.filter(x=>x.id===12223).map(x=>x.gph)))/b)(Math.max(...farmCalc().map(a=>a.steady),...fishCalc().areas.map(a=>a.gph)))";
  const price = v => d.desk(`for(const t of [P,FA])t[12223]={...t[12223],minp:${v},mkt:${v},med:${v}};renderAll()`);
  await price(1); assert.ok(await d.desk(share) < .1); assert.equal(await d.desk("gatherWays()(12223)"), null, "small change");
  await d.desk("HALL[12223]=[]"); await price(1e6); assert.ok(await d.desk(share) >= .1); assert.match(await row.innerText(), /worth more to farm/);
  assert.equal(await d.desk("gatherWays()(900001)"), null, "nothing drops it");
  // a price far above the week's is flagged, not recommended; one that's been high all week is fine
  const week = v => d.desk(`HALL[12223]=Array(8).fill([${v},${v},${v},900]);renderAll()`);
  await week(4e5); assert.match(await row.innerText(), /usually 40g/); assert.doesNotMatch(await row.innerText(), /worth more/);
  await week(9e5); assert.match(await row.innerText(), /worth more to farm/); assert.doesNotMatch(await row.innerText(), /usually/);
  // Raw Nightfin Snapper is only fished, so it takes Fishing
  await d.desk("P[13759]=FA[13759]={...P[12223]};HALL[13759]=[];renderAll()"); assert.equal(await d.desk("gatherWays()(13759)"), "fish");
  await d.desk("S.gather=['skin']"); assert.equal(await d.desk("gatherWays()(13759)"), null, "not a fisher");
  assert.deepEqual(d.errors, []);
});
check("what's changed: a quick reload isn't a new visit, and each auction house has its own", async open => {
  const d = await open({ saved: PLAIN });
  await seedVisit(d, 3, "c=>{}"); assert.equal(await d.desk("SINCE"), null, "3 hours");
  await seedVisit(d, 5, "c=>{}"); const at = await d.desk("SINCE.t"); assert.ok(at < await d.desk("Date.now()") - 4 * 36e5, "5 hours");
  await d.page.reload(); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  assert.equal(await d.desk("visitQ.then(()=>SINCE.t)"), at, "the same visit after a reload");
  assert.match(await d.page.innerText("#changes"), /has moved much/);
  await d.desk("(async()=>{S.faction='horde';await load();await visitQ})()"); assert.equal(await d.desk("SINCE"), null, "Horde has no last visit");
  await d.desk("(async()=>{S.faction='alliance';await load();await visitQ})()"); assert.equal(await d.desk("SINCE.t"), at);
  await d.desk("(async()=>{visitOk=false;await markVisit()})()"); assert.equal(await d.desk("SINCE"), null, "nothing is compared on backup prices");
});
check("what's changed: a refresh that finds no prices leaves the last visit alone", async open => {
  const d = await open({ saved: PLAIN }); await seedVisit(d, 5, "c=>{}");
  await d.page.route(/umbralmarket|auctionhouse\.tk|ahledger/, r => r.abort());
  await d.desk("(async()=>{await load();document.dispatchEvent(new Event('visibilitychange'));await visitQ})()");
  assert.equal(await d.desk("Object.keys(P).length"), 0); assert.ok(await d.desk("idbDo('readonly',s=>s.get('visit:'+houseWas)).then(v=>Object.keys(v.cur.p).length>10&&Object.keys(v.prev.p).length>10)"));
});
check("what's changed: flips that are new or gone", async open => {
  const d = await open({ saved: PLAIN });
  await d.page.waitForFunction(() => window.__desk("flipTs>0")); await d.desk("visitQ");
  const ids = await d.desk("bestFlips().map(r=>r.id)"); assert.ok(ids.length > 1);
  await seedVisit(d, 20, `c=>{c.f.ids=c.f.ids.filter(i=>i!==${ids[0]}).concat(1);c.f.top=[1]}`);
  assert.deepEqual(await d.desk("(c=>[c.fresh.map(r=>r.id),c.gone])(visitChanges())"), [[ids[0]], [1]]);
  await d.desk("S.share=50"); assert.deepEqual(await d.desk("(c=>[c.fresh,c.gone])(visitChanges())"), [[], []], "not after changing a setting that picks them");
});
check("price chart: days line up, gaps stay gaps, and today is the live price", async open => {
  const d = await open({ saved: PLAIN });
  await d.desk("HALL[8172]=[[1,100,1,5],[1,200,1,5],null,[1,300,1,5],[1,200,1,5],[1,200,1,5],[1,200,1,5]];FA[8172].mkt=90;itemPanel(8172)");
  const ds = await d.desk("priceDays(8172)"); assert.equal(ds.length, 7); assert.equal(ds[2].v, null); assert.equal(ds[6].v, 90); assert.equal(ds[6].t - ds[0].t, 6 * 864e5);
  const n = await d.desk("priceNote(priceDays(8172))"); near(n.avg, 200, "average leaves out today and gaps"); assert.equal(n.text, "Cheapest in 7 days");
  assert.equal((await d.page.getAttribute("#itemDlg .pcline", "d")).match(/M/g).length, 2, "the line breaks where none were listed");
  const b = await d.page.locator("#itemDlg .pcbox").boundingBox(); await d.page.mouse.move(b.x + b.width - 2, b.y + 40); assert.match(await d.page.innerText(".pctip"), /Today: 90c/);
  await d.page.mouse.move(b.x + b.width / 6, b.y + 40); assert.match(await d.page.innerText(".pctip"), /2s 0c.*5 listed/);
  await d.page.focus("#itemDlg .pcbox"); for (let i = 0; i < 4; i++) await d.page.keyboard.press("ArrowLeft"); assert.match(await d.page.innerText(".pctip"), /none listed/);
  assert.match(await d.desk("HALL[8172]=[[1,1,1,1]],priceChart(8172)"), /Not enough/); assert.deepEqual(d.errors, []);
});
check("skinning: leathers, the best use for each, and areas by skill", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "skin", farmSkin: false } });
  assert.ok(await d.page.locator("#skinT tr[data-sk]").count() > 10);
  // Thick Hide: 1000 x .95 = 950 raw. Cured: 5000 x .95 - 50 salt = 4700 from one hide
  const r = await d.desk("skinRows().find(r=>r.id===8169)"); near(r.net, 950, "raw"); near(r.top.each, 4700, "cured"); assert.equal(r.top.r.product, 8172);
  assert.match(await d.page.innerText('[data-sk="8169"]'), /Craft Cured Thick Hide/);
  await d.desk("toggle('cross','leatherworking',9201);renderAll()"); assert.equal(await d.desk("skinRows().find(r=>r.id===8169).top"), null, "not with a recipe you don't have");
  await d.page.click('[data-sk="8170"]'); assert.equal(await d.page.locator("#skinT .pcbox").count(), 1);
  assert.deepEqual(await d.desk("[1,10,11,20,41,60,63].map(skinNeed)"), [1, 1, 10, 100, 205, 300, 300]);
  await d.page.click('#skinView [data-v="places"]');
  const as = await d.desk("skinAreas().map(a=>({s:a.skinGph,g:a.gph,n:a.skins.length,k:a.skill}))"); for (const a of as) assert.ok(a.n && a.s >= 0 && a.s <= a.g + .01 && a.k <= 300, JSON.stringify(a));
  await d.page.fill("#skinSkill", "225"); const few = await d.page.locator("#spT tr[data-sp]").count(); assert.ok(few > 0 && few < as.length);
  await d.page.locator("#spT tr[data-sp]").first().click(); assert.equal(await d.page.locator("#spT .mapbox").count(), 1);
  await d.page.click('#spT [data-go="farm"]'); assert.equal(await d.desk("S.tab"), "farm"); assert.ok(await d.page.locator("#farmT tr.farmrow").count() >= 1);
  await d.desk("itemPanel(8170)"); await d.page.locator('#itemDlg [data-go="skin"]').first().click(); assert.equal(await d.page.inputValue("#skinSkill"), "300"); assert.equal(await d.page.locator("#skinT tr[data-sk]").count(), 1);
  assert.deepEqual(d.errors, []);
});
check("skinning: Fel Leather and Fel Hide, from Mount Hyjal", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "skin" } });
  for (const id of [248825, 248824]) {
    assert.equal(await d.page.locator(`#skinT tr[data-sk="${id}"]`).count(), 1);
    const r = await d.desk(`(r=>({ph:r.ph,zones:[...new Set(r.at.map(x=>x.a.zone))]}))(skinRows().find(r=>r.id===${id}))`); assert.ok(r.ph > 0); assert.deepEqual(r.zones, ["Mount Hyjal"]);
  }
  const sf = await d.desk("skinAreas().filter(a=>a.mobs.some(m=>[248041,249474].includes(m.id))).map(a=>({i:a.i,z:a.zone,sf:a.sf,n:a.spawns,sum:a.mobs.reduce((s,m)=>s+m.n,0),far:Math.max(...a.pts.map(p=>Math.hypot(p[0]-a.cx,p[1]-a.cy))),fel:a.skins.some(d=>d.id===248825)}))");
  assert.ok(sf.length >= 8); for (const a of sf) assert.ok(a.z === "Mount Hyjal" && a.sf > .999 && a.n === a.sum && a.far < 10 && a.fel, JSON.stringify(a));
  await d.page.click('#skinView [data-v="places"]'); await d.page.click(`#spT [data-sp="${sf[0].i}"]`); assert.match(await d.page.innerText("#spT tr.det"), /Only skins are counted here/);
  assert.equal(await d.desk("Object.keys(FARM_SKIN).includes('249230')"), false, "Defiling Hounds never give it"); assert.deepEqual(d.errors, []);
});
check("skinning: an open leather fits a phone", async open => {
  const d = await open({ saved: { ...PLAIN, tab: "skin" }, size: [390, 844] });
  await d.page.click('[data-sk="8170"] .caret'); const b = await d.page.locator("#skinT .pcbox").boundingBox();
  assert.ok(b.x >= 0 && b.x + b.width <= 390, JSON.stringify(b)); assert.ok(await d.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

/* a small TSM file, as the game writes it. NOW is 25 Dec 2026, 23:20 UTC; sales are on the three days before */
const TSM_AT = 1798240800000, tsmDay = n => Math.floor(TSM_AT / 864e5) * 86400 - n * 86400 + 3600;
function tsmLua({ sold = [], left = [], recipes = [1009001, 1009202], stock = { 12223: 500, 8172: 2 }, listed = {}, more = [] } = {}) {
  const q = o => "{\n" + Object.entries(o).map(([i, n]) => '["i:' + i + '"] = ' + n + ",\n").join("") + "}";
  const csv = (head, rows) => '"' + [head, ...rows].join("\\n") + '"';
  return "\r\nTradeSkillMasterDB = {\r\n" + [
    '["_version"] = 156', '["g@ @coreOptions@x"] = { "a \\"quoted\\" }", -- [1]\n nil, -- [2]\n}',
    '["s@Test Er - Alliance - PvP@internalData@bagQuantity"] = ' + q(stock), '["s@Test Er - Alliance - PvP@internalData@auctionQuantity"] = ' + q(listed),
    '["s@Alt - Alliance - PvP@internalData@bankQuantity"] = ' + q({ 12223: 100, "8169::::1": 1 }), '["s@Foe - Horde - PvP@internalData@bagQuantity"] = ' + q({ 12223: 9999 }),
    '["f@Alliance - PvP@internalData@crafts"] = {\n' + recipes.map(r => '["c:' + r + '"] = {\n["players"] = {\n["Test Er"] = {\n},\n},\n},').join("\n") + "\n}",
    '["r@PvP@internalData@csvSales"] = ' + csv("itemString,stackSize,quantity,price,otherPlayer,player,time,source", [...sold.map(([i, n, d, who = "Test Er", src = "Auction"]) => ["i:" + i, 1, n, 5, "Secret Buyer", who, tsmDay(d), src].join())]),
    '["r@PvP@internalData@csvCancelled"] = ' + csv("itemString,stackSize,quantity,player,time", left.map(([i, d]) => ["i:" + i, 1, 1, "Test Er", tsmDay(d)].join())), ...more,
  ].join(",\r\n") + ",\r\n}\r\n";
}
const tsmLoad = async (d, lua) => { await d.page.setInputFiles("#tsmInput", { name: "TradeSkillMaster.lua", mimeType: "text/plain", buffer: Buffer.from(lua) }); await d.page.waitForFunction(() => window.__desk("!!TSM||$('tsmErr').textContent!==''")); };
/* days this browser already has: every item sold 1,000 on each */
const tsmFeed = d => d.desk("idbDo('readwrite',s=>s.put({items:Object.fromEntries([900001,8170,14047,12223].map(id=>[id,Object.fromEntries([1,2,3,4,5].map(n=>[utcDay(Date.now())-n*864e5,1000]))]))},'tsmshare:'+salesKey()))");
check("TSM: without it nothing shows or changes, and a wrong file is refused kindly", async open => {
  const d = await open({ saved: PLAIN });
  assert.equal(await d.desk("TSM"), null); assert.equal(await d.page.locator("#tsmAgain").isVisible(), false); near(await d.desk("shareOf(12223)"), .2, "the setting");
  assert.equal(await d.desk("tsmKnows('cooking',9001)"), null); assert.equal(await d.desk("tsmMade(12223)"), 0); assert.ok(!/TSM/.test(await d.page.innerText("#homeP")));
  await d.page.click("#barBtn"); await d.page.click("#tsmBtn"); assert.equal(await d.page.locator("#tsmOn").isVisible(), false);
  await tsmLoad(d, "SomethingElseDB = {\n}"); assert.match(await d.page.innerText("#tsmErr"), /TradeSkillMaster\.lua/); assert.equal(await d.desk("TSM"), null);
  await tsmLoad(d, tsmLua().slice(0, 300)); assert.match(await d.page.innerText("#tsmErr"), /cut short/); assert.equal(await d.desk("TSM"), null);
  await d.page.click("#tsmDlg [data-close]"); assert.equal(await d.page.locator("#tsmDlg").isVisible(), false); assert.deepEqual(d.errors, []);
});
check("TSM: recipes it has seen are yours, others in that profession aren't, and your own marks win", async open => {
  const d = await open({ saved: PLAIN }); await tsmLoad(d, tsmLua());
  const known = (p, r) => d.desk("calc('" + p + "').find(r=>r.rid===" + r + ").known");
  assert.equal(await known("cooking", 9001), true); assert.equal(await known("cooking", 9002), false, "a trainer's, but TSM says no");
  assert.equal(await known("leatherworking", 9202), true, "learned from a pattern"); assert.equal(await known("alchemy", 9301), true, "TSM hasn't seen Alchemy, so trainer recipes are assumed");
  await d.desk("setHave('cooking',9002,true);setHave('cooking',9001,false)"); assert.equal(await known("cooking", 9002), true); assert.equal(await known("cooking", 9001), false);
  await d.desk("setHave('cooking',9002,false);setHave('cooking',9001,true)"); assert.equal(await known("cooking", 9002), false); assert.equal(await known("cooking", 9001), true);
  await d.page.evaluate(() => document.getElementById("tsm-recipes").click()); assert.equal(await known("cooking", 9002), true, "switched off");
  const kept = await d.desk("idbDo('readonly',s=>s.get('tsm')).then(JSON.stringify)"); assert.ok(kept.includes("Test Er") && !kept.includes("Secret Buyer")); assert.deepEqual(d.errors, []);
});
check("TSM: what you own fills the shopping list for crafts only, and a typed number wins", async open => {
  const d = await open({ saved: { ...PLAIN, sub: true, know: { leatherworking: [9201] } } }); await tsmLoad(d, tsmLua());
  const at = (id, w) => d.desk("shopPlan(planRows()).list.find(x=>x.id===" + id + "&&x.where==='" + w + "')");
  // 700 needed, 500 in bags and 100 in the alt's bank; the Horde character's don't count
  await d.desk("S.plan={'cooking:9002':700};renderAll()"); assert.equal((await at(12223, "ah")).left, 100);
  await d.desk("S.plan={};S.list={'12223:bw':50};renderAll()"); assert.equal((await at(12223, "bw")).left, 50, "a flip is something to buy");
  await d.desk("S.list={};S.plan={'cooking:9002':700};S.own={12223:0};renderAll()"); assert.equal((await at(12223, "ah")).left, 700);
  // 3 armors take 6 cured hides: 2 are made already, and the alt has 1 of the 4 raw ones left to cure
  await d.desk("S.own={};S.plan={'leatherworking:9202':3};renderAll()"); assert.equal((await at(8169, "ah")).left, 3);
  assert.equal(await d.desk("shopPlan(planRows()).make[0].crafts"), 4); assert.deepEqual(d.errors, []);
});
check("TSM: today's plan spends less on what you own, and doesn't remake what you've made", async open => {
  const d = await open({ saved: { ...PLAIN, have: ["cooking"] } }), plan = () => d.desk("(p=>({spent:p.spent,profit:p.profit,n:(p.rows.find(x=>x.r.rid===9001)||{}).n||0}))(planCrafts())");
  const all = [1008623, 1009001, 1009002], before = await plan(); assert.ok(before.n > 0);
  await tsmLoad(d, tsmLua({ recipes: all, stock: { 12223: 10 } })); const some = await plan(); assert.equal(some.n, before.n); near(before.spent - some.spent, 110 * 100 + (some.profit - before.profit), "110 owned at 100 each, and fewer dear listings needed"); assert.ok(some.profit > before.profit);
  await tsmLoad(d, tsmLua({ recipes: all, stock: {}, listed: { 900001: 50 } })); await d.page.waitForFunction(() => window.__desk("tsmMade(900001)") === 50); assert.equal((await plan()).n, before.n - 50);
  await tsmLoad(d, tsmLua({ recipes: all, stock: {}, listed: { 900001: 5000 } })); await d.page.waitForFunction(() => window.__desk("tsmMade(900001)") === 5000); assert.equal((await plan()).n, 0); assert.deepEqual(d.errors, []);
});
check("TSM: your real share comes from days you had some left over", async open => {
  const d = await open({ saved: PLAIN }); await tsmFeed(d);
  const days = [1, 2, 3], sold = [...days.map(n => [900001, 50, n]), ...days.map(n => [12223, 10, n]), ...[1, 2, 3, 4].flatMap(n => [[8170, 30, n], [14047, 40, n]]), [900001, 900, 1, "Foe"], [900001, 900, 2, "Test Er", "Vendor"]];
  const left = [...days.map(n => [900001, n]), ...[1, 2, 3, 4].flatMap(n => [[8170, n], [14047, n]])];
  await tsmLoad(d, tsmLua({ sold, left })); await d.page.waitForFunction(() => window.__desk("!!tsmShares()&&!!tsmShares().items[900001]"));
  near(await d.desk("shareOf(900001)"), .05, "150 of 3,000; not the other faction's or a vendor's");
  // 900001 at 5% three times, 8170 at 3% and 14047 at 4% four times each: the middle one is 4%
  near(await d.desk("tsmShares().usual"), .04, "usual"); near(await d.desk("shareOf(12223)"), .04, "always sold out, so it's not measured at 1%");
  await d.desk("S.share=2"); near(await d.desk("shareOf(12223)"), .02, "a lower setting still counts"); await d.desk("S.share=20");
  await d.page.evaluate(() => document.getElementById("tsm-share").click()); near(await d.desk("shareOf(900001)"), .2, "switched off"); assert.deepEqual(d.errors, []);
});
check("TSM: kept after a reload, only used for its own auction house, and disconnects cleanly", async open => {
  const d = await open({ saved: PLAIN }); await tsmLoad(d, tsmLua());
  await d.page.reload(); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML)); assert.equal(await d.desk("tsmMade(12223)"), 600);
  await d.desk("(async()=>{S.region='us';await load()})()"); assert.equal(await d.desk("tsmHere()"), null, "a US house"); await d.desk("(async()=>{S.region='eu';S.faction='horde';await load()})()"); assert.equal(await d.desk("tsmMade(12223)"), 9999);
  await d.desk("(async()=>{S.faction='neutral';await load()})()"); assert.equal(await d.desk("tsmHere()"), null); await d.desk("$('tsmDlg').showModal()"); assert.match(await d.page.innerText("#tsmState"), /isn't being used/);
  await d.page.click("#tsmDrop"); await d.page.waitForFunction(() => window.__desk("TSM===null")); assert.equal(await d.desk("idbDo('readonly',s=>s.get('tsm')).then(x=>x===undefined)"), true); assert.deepEqual(d.errors, []);
});
check("TSM: a connected file is read again when TSM saves, or offers a button if the browser wants a click", async open => {
  const d = await open({ saved: PLAIN });
  // waits for all of it: the page lets go of the last file just after it has read the new one
  await d.page.evaluate(t => { window.lua = t; }, tsmLua()); await d.desk("tsmPicked(new File([lua],'TradeSkillMaster.lua'))");
  await d.page.evaluate(([a]) => { window.perm = "prompt"; window.__desk("0"); window.fakeFile = { queryPermission: async () => perm, requestPermission: async () => perm = "granted", getFile: async () => new File([a], "TradeSkillMaster.lua", { lastModified: Date.now() + 5000 }) }; }, [tsmLua({ stock: { 12223: 7 } })]);
  await d.desk("tsmFile=fakeFile;tsmCheck()"); assert.equal(await d.page.locator("#tsmAgain").isVisible(), true); assert.equal(await d.desk("tsmMade(12223)"), 600);
  await d.page.click("#tsmAgain"); await d.page.waitForFunction(() => window.__desk("tsmMade(12223)") === 107); await d.page.locator("#tsmAgain").waitFor({ state: "hidden" }); assert.deepEqual(d.errors, []);
});
check("TSM: looks for a newer save every 10 minutes", async open => {
  const d = await open({ saved: PLAIN }); await d.page.clock.install(); await d.page.reload(); await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML));
  await d.page.evaluate(([a]) => { window.looks = 0; window.fakeFile = { queryPermission: async () => { looks++; return "granted"; }, getFile: async () => new File([a], "TradeSkillMaster.lua", { lastModified: 1798240805000 }) }; }, [tsmLua({ stock: { 12223: 7 } })]);
  await d.desk("tsmFile=fakeFile;0"); await d.page.clock.runFor(9 * 60000); assert.equal(await d.page.evaluate(() => looks), 0);
  await d.page.clock.runFor(61000); await d.page.waitForFunction(() => window.__desk("tsmMade(12223)") === 107); assert.equal(await d.page.evaluate(() => looks), 1); assert.deepEqual(d.errors, []);
});
/* a ledger with prices: 12223 is bought at 100 and is the only thing in Bat Hachee (900001: 2 of it, and a 2692 nobody bought, 40 from a vendor) */
function ledgerLua(o = {}) {
  const csv = (head, rows) => '"' + [head, ...rows].join("\\n") + '"', H = "itemString,stackSize,quantity,price,otherPlayer,player,time,source", sale = (i, q, p, d, src = "Auction", who = "Test Er") => ["i:" + i, q, q, p, "Secret Buyer", who, tsmDay(d), src].join();
  const gold = days => csv("minute,copper", days.map(([d, c]) => tsmDay(d) / 60 + "," + c));
  return tsmLua({ ...o, more: [
    '["r@PvP@internalData@csvSales"] = ' + csv(H, [sale(900001, 10, 1000, 1), sale(900001, 10, 1200, 1), sale(8172, 5, 300, 2), sale(2592, 4, 33, 2, "Vendor"), sale(12223, 9, 999, 1, "Auction", "Foe")]),
    '["r@PvP@internalData@csvBuys"] = ' + csv(H, [sale(12223, 100, 100, 2), sale(8172, 2, 200, 3)]),
    '["r@PvP@internalData@csvExpense"] = ' + csv("type,amount,otherPlayer,player,time", ["Repair Bill,500,Merchant,Test Er," + tsmDay(1), "Money Transfer,99999,Alt,Test Er," + tsmDay(1)]),
    '["r@PvP@internalData@csvIncome"] = ' + csv("type,amount,otherPlayer,player,time", ["Money Transfer,99999,Test Er,Alt," + tsmDay(1)]),
    '["r@PvP@internalData@csvCancelled"] = ' + csv("itemString,stackSize,quantity,player,time", ["i:900001,30,60,Test Er," + tsmDay(1), "i:900001,30,30,Foe," + tsmDay(1)]),
    '["r@PvP@internalData@csvExpired"] = ' + csv("itemString,stackSize,quantity,player,time", ["i:8172,5,15,Test Er," + tsmDay(2)]),
    // up 1000, nothing, then up 5000 over the three days before yesterday's end; the alt's 7000 never moves
    '["s@Test Er - Alliance - PvP@internalData@goldLog"] = ' + gold([[4, 20000], [3, 21000], [1, 26000]]), '["s@Alt - Alliance - PvP@internalData@goldLog"] = ' + gold([[5, 7000]]),
    '["s@Test Er - Alliance - PvP@internalData@money"] = 30000', '["s@Alt - Alliance - PvP@internalData@money"] = 7000', '["s@Foe - Horde - PvP@internalData@money"] = 5',
  ] });
}
// saved at the page's own now, unlike an uploaded file, which gets the real date
const ledgerLoad = (d, lua = ledgerLua()) => d.page.evaluate(([a, t]) => { window.ledger = new File([a], "TradeSkillMaster.lua", { lastModified: t }); return window.__desk("tsmPicked(ledger)"); }, [lua, TSM_AT]);
check("My sales: money in and out by day, leaving out gold sent between characters and other factions", async open => {
  const d = await open({ saved: { ...PLAIN, mc: 0 } }); assert.equal(await d.page.locator("#statTab").isVisible(), false, "no tab without TSM");
  await ledgerLoad(d); await d.page.click("#statTab");
  const day = n => d.desk(`(()=>{const s=statSum(tsmHere().led.filter(r=>r[0]===statEnd()-${n}*864e5));return [s.inn,s.out,s.n]})()`);
  assert.deepEqual(await day(1), [22000, 500, 2]); assert.deepEqual(await day(2), [1632, 10000, 1]); assert.deepEqual(await day(3), [0, 400, 0]);
  assert.match(await d.page.innerText("#statCards"), /2\.4g[\s\S]*1\.1g[\s\S]*\+1\.3g/);
  await d.page.click("#statSpan [data-s=d1]"); assert.match(await d.page.innerText("#statCards"), /2 auctions sold/); assert.match(await d.page.innerText("#statWhen"), /Thursday,? 24 December/);
  await d.page.click("#statPrev"); assert.match(await d.page.innerText("#statCards"), /1 auction sold/); await d.page.click("#statNext"); await d.page.click("#statNext"); assert.equal(await d.page.locator("#statNext").isDisabled(), true);
  assert.ok(!(await d.desk("idbDo('readonly',s=>s.get('tsm')).then(JSON.stringify)")).includes("Secret Buyer")); assert.deepEqual(d.errors, []);
});
check("My sales: profit takes off what you paid, or what the materials cost, and sorts", async open => {
  const d = await open({ saved: { ...PLAIN, mc: 0 } }); await ledgerLoad(d); await d.page.click("#statTab"); await d.page.click("#statView [data-v=sold]");
  const p = id => d.desk(`statSold(tsmHere(),tsmHere().led).find(x=>x.id===${id}).profit`);
  near(await p(900001), 22000 - 20 * 240, "20 made from 2 at 100 and 1 at 40"); near(await p(8172), 1500 - 400, "2 of the 5 were bought at 200, the rest found"); near(await p(2592), 132, "found");
  await d.desk("S.mc=50;0"); near(await p(900001), 22000 - 20 * 160, "Master Chef makes half as many again");
  const top = () => d.page.innerText("#statSoldT tbody tr:first-child"); assert.match(await top(), /Bat Hachee[\s\S]*Cooking/); await d.page.click("#statSoldT th[data-k=profit]"); assert.match(await top(), /Wool Cloth/);
  await d.page.click("#statView [data-v=spent]"); assert.match(await d.page.innerText("#statSpentT"), /Repair Bill/); assert.ok(!/Transfer/.test(await d.page.innerText("#statSpentT"))); assert.deepEqual(d.errors, []);
});
check("My sales: projections carry on your real gold, and say what TSM didn't record", async open => {
  const d = await open({ saved: PLAIN }); await ledgerLoad(d); await d.page.click("#statTab");
  const p = await d.desk("(()=>{const p=statProject(tsmHere(),3);return{...p,a:p.at(7)}})()");
  assert.equal(p.n, 3); near(p.rate, 2000, "6000 over 3 days"); near(p.a.mid, 37000 + 14000, "in a week"); assert.ok(p.a.lo < p.a.mid && p.a.hi > p.a.mid);
  near(p.inn - p.out + p.other, 2000, "adds up"); near(p.out, 10900 / 3, "spent a day"); assert.match(await d.page.innerText("#statHow"), /without TSM recording why/); assert.match(await d.page.innerText("#statProj"), /Now[\s\S]*3\.7g[\s\S]*Fri,? 1 Jan/);
  assert.equal(await d.desk("statProject({...tsmHere(),gold:{}},14)"), null); assert.deepEqual(d.errors, []);
});
check("My sales: without a ledger it says what to do, and an older copy is read again", async open => {
  const d = await open({ saved: PLAIN, hash: "#stats" }); assert.match(await d.page.innerText("#statNone"), /optional/); await d.page.click("#statLink"); assert.equal(await d.page.locator("#tsmDlg").isVisible(), true); await d.page.click("#tsmDlg [data-close]");
  await ledgerLoad(d); assert.equal(await d.page.locator("#statAll").isVisible(), true);
  await d.desk("for(const h of Object.values(TSM.houses))delete h.led;TSM.v=1;renderAll()"); assert.match(await d.page.innerText("#statNone"), /once more/);
  await d.page.evaluate(([a]) => { window.fakeFile = { queryPermission: async () => "granted", getFile: async () => new File([a], "TradeSkillMaster.lua", { lastModified: window.__desk("TSM.at") }) }; }, [ledgerLua()]);
  await d.desk("tsmFile=fakeFile;tsmCheck()"); assert.equal(await d.page.locator("#statAll").isVisible(), true); assert.deepEqual(d.errors, []);
});
check("My sales: what didn't sell, and the deposits it lost", async open => {
  const d = await open({ saved: { ...PLAIN, listH: 24 } }); await ledgerLoad(d); await d.page.click("#statTab"); await d.page.click("#statView [data-v=unsold]");
  const u = id => d.desk(`statUnsold(tsmHere().led).find(x=>x.id===${id})`), a = await u(900001), b = await u(8172);
  assert.deepEqual([a.sa, a.c, a.e, a.rate], [20, 60, 0, .25]); near(a.dep, 60 * .6 * 90, "a vendor pays 90"); assert.deepEqual([b.sa, b.c, b.e], [5, 0, 15]);
  assert.match(await d.page.innerText("#statUnsoldP"), /100 units listed, 25 sold[\s\S]*24 hours/); assert.match(await d.page.innerText("#statCards"), /2 auctions|3 auctions/);
  await d.desk("S.listH=0;renderStats()"); assert.match(await d.page.innerText("#statUnsoldP"), /List for/); assert.deepEqual(d.errors, []);
});
check("My sales: a gold goal says when, and the chart reads by day", async open => {
  const d = await open({ saved: PLAIN }); await ledgerLoad(d); await d.page.click("#statTab"); await d.page.selectOption("#statBase", "7"); // 3 or 4 days of gold: up 2000 a day over the last 3
  const g = c => d.desk(`statGoal(statProject(tsmHere(),3),37000,${c})`); assert.deepEqual([(await g(47000)).day, (await g(37000)).done], [5, true]); assert.ok((await g(47000)).soon < 5); assert.equal((await g(9e9)).day, null);
  await d.page.fill("#goal", "4"); assert.match(await d.page.innerText("#goalWhen"), /around .* 202[67]/); assert.equal(await d.page.locator(".lcgoal").innerText(), "goal 4g");
  await d.page.fill("#goal", "3"); assert.match(await d.page.innerText("#goalWhen"), /there/); await d.page.fill("#goal", ""); assert.equal(await d.page.innerText("#goalWhen"), ""); assert.equal(await d.page.locator(".lcgoal").count(), 0);
  await d.page.focus("#statBase"); await d.page.keyboard.press("Tab"); await d.page.keyboard.press("Tab"); const tip = () => d.page.innerText("#statGold .pctip");
  assert.match(await tip(), /Fri,? 25 Dec: 3\.7g/); await d.page.keyboard.press("ArrowLeft"); assert.match(await tip(), /24 Dec: 3\.3g/); await d.page.keyboard.press("ArrowRight"); await d.page.keyboard.press("ArrowRight"); assert.match(await tip(), /26 Dec: about/);
  await d.page.click("#statSpan [data-s=d0]"); assert.ok(!/NaN|undefined/.test(await d.page.innerHTML("#statGold"))); assert.deepEqual(d.errors, []);
});
check("My sales: what it's all worth, capped at what would sell, and how it's changed", async open => {
  // 40 of 8172 at 4999 less 5%: 100 sold a day x 20% x 30 days is plenty. 900002 sells 1 a day, so 6 of 20 count and a vendor takes the rest at 35
  const lua = ledgerLua({ stock: { 8172: 30, 900002: 20 }, listed: { 8172: 10 } }), d = await open({ saved: { ...PLAIN, sales: "day" } });
  await ledgerLoad(d, lua); await d.page.click("#statTab");
  const w = await d.desk("statWorth(tsmHere())"), one = 4999 * .95; near(w.listed, 10 * one, "on auction");
  const slow = await d.desk("soldDay(900002)*shareOf(900002)*30"); near(w.stock, 30 * one + slow * 349 * .95 + (20 - slow) * 35 + (100 * 99 + 999) * .95, "bags, and the alt's bank: 100 of 12223 and one 8169"); assert.ok(slow < 20);
  assert.match(await d.page.innerText("#worthCards"), /from tomorrow/); assert.match(await d.page.innerText("#worthTop"), /Cured Thick Hide/);
  await d.desk("(async()=>{await worthQ;const l=WORTH[worthKey()],e=statEnd();l[e-3*DAY]=[30000,l[e][1]];l[e-9*DAY]=[17000,l[e][1]-10000];renderStats()})()");
  assert.match(await d.page.innerText("#worthCards"), /up 3g since Wed,? 16 Dec[\s\S]*up 2g[\s\S]*up 1g/);
  await d.page.evaluate(() => document.getElementById("tsm-stock").click()); assert.equal(await d.page.locator("#statWorth").isVisible(), false, "switched off");
  await d.desk("tsmOff()"); assert.equal(await d.desk("idbDo('readonly',s=>s.get('tsmworth')).then(x=>x===undefined)"), true); assert.deepEqual(d.errors, []);
});
check("My sales: an item's panel shows what you've got for it, and whether it still pays", async open => {
  const d = await open({ saved: PLAIN }); await d.desk("itemPanel(900001)"); assert.ok(!/Your sales/.test(await d.page.innerText("#itemBody")), "nothing without TSM");
  await ledgerLoad(d); await d.desk("itemPanel(900001)"); const s = await d.desk("itemSales(900001)");
  // 20 at 1100 each, costing 240. Today: 899 less 5%, from 2 at 100 and 1 at 40
  assert.equal(s.q, 20); near(s.each, 1100, "each"); near(s.was, 860, "profit then"); near(s.now, 899 * .95 - 240, "profit now");
  assert.match(await d.page.innerText("#itemBody"), /Your sales of it[\s\S]*20 at 11s/); assert.match(await d.page.innerText("#itemBody"), /You'd make 29% less/); assert.equal(await d.page.locator("#itemBody .lcbox").count(), 0, "one day is no chart");
  await d.desk("tsmHere().led.push([statEnd()-5*DAY,'sa',900001,10,9000,1],[statEnd()-30*DAY,'sa',900001,10,15000,1]);itemPanel(900001)");
  assert.equal(await d.page.locator("#itemBody .lcbox").count(), 1); assert.match(await d.page.innerText("#itemBody"), /Last 14 days\s*30 at 10s/);
  await d.desk("itemPanel(14047)"); assert.ok(!/Your sales/.test(await d.page.innerText("#itemBody")), "never sold"); assert.deepEqual(d.errors, []);
});
check("My sales: compares with the time before, biggest change first", async open => {
  const d = await open({ saved: { ...PLAIN, mc: 0 } }); await ledgerLoad(d); await d.page.click("#statTab"); await d.page.click("#statView [data-v=vs]");
  assert.match(await d.page.innerText("#statVsP"), /enough history yet/); await d.page.click("#statSpan [data-s=all]"); assert.match(await d.page.innerText("#statVsP"), /Pick 7 days/);
  // the 24th against the 23rd: 20 of 900001 (17200 profit) after none; 5 of 8172 (1100) and 4 of 2592 (132) after which there were none
  await d.page.click("#statSpan [data-s=d1]"); const v = await d.desk("statCompare(tsmHere())"); near(v.B.made, 17200, "now"); near(v.A.made, 1232, "before");
  const by = Object.fromEntries(v.items.map(x => [x.id, x.ch])); near(by[900001], 17200, "up"); near(by[8172], -1100, "down"); assert.match(await d.page.innerText("#statVsT tbody tr:first-child"), /Bat Hachee/);
  assert.match(await d.page.innerText("#statVsCards"), /2\.2g[\s\S]*more than before/);
  // 7 full days, once there's history: 18 to 24 Dec against 11 to 17 Dec
  await d.desk("tsmHere().led.push([statEnd()-8*DAY,'sv',2592,10,500,1],[statEnd()-14*DAY,'sv',2592,1,50,1],[statEnd(),'sv',2592,1,7777,1]);statSpan='7';renderStats()"); const w = await d.desk("statCompare(tsmHere())");
  assert.match(await d.page.innerText("#statVsP"), /18 Dec to 24 Dec, against 11 Dec to 17 Dec/); near(w.A.sum.inn, 550, "before"); near(w.B.sum.inn, 23632, "today is left out"); assert.deepEqual(d.errors, []);
});
check("My sales: a sale costs what you'd paid by then, and that day's price once it runs out", async open => {
  const d = await open({ saved: { ...PLAIN, mc: 0 } }); await ledgerLoad(d); const p = "statSold(tsmHere(),tsmHere().led).find(x=>x.id===900001).profit";
  near(await d.desk(p), 17200, "as bought"); await d.desk("tsmHere().led.push([statEnd(),'ba',12223,100,900000,1]);0"); near(await d.desk(p), 17200, "a dear purchase after the sale changes nothing");
  // 40 more, earlier on the same day as the sale: 120 of 12223 needed and only 100 bought, so 20 cost the 300 it was listed at on that day
  await d.desk("tsmHere().led.push([statEnd()-DAY,'sa',900001,40,40000,1]);HALL={...HALL,[12223]:HALL[12223].map((x,i,a)=>HDAYS[HDAYS.length-a.length+i]===statEnd()-DAY?[300,300,300,9]:x)};0");
  near(await d.desk(p), 62000 - 100 * 100 - 20 * 300 - 60 * 40, "ran out");
  // Runecloth drops from mobs, so knowing a dear way to make it doesn't make it crafted
  await d.desk("REC.cooking.push({recipe:1,spell:77,name:'x',product:14047,qty:1,reagents:[[12223,50]]});tsmHere().recipes[77]=1;tsmHere().led.push([statEnd(),'sa',14047,10,4000,1]);0");
  assert.deepEqual(await d.desk("(x=>[x.parts[0].src,x.profit])(statSold(tsmHere(),tsmHere().led).find(x=>x.id===14047))"), ["found", 4000]); assert.deepEqual(d.errors, []);
});
check("My sales: when auctions sell, once there are enough to go on", async open => {
  const d = await open({ saved: PLAIN }); await ledgerLoad(d); await d.page.click("#statTab"); await d.page.click("#statView [data-v=when]");
  assert.match(await d.page.innerText("#stat-when"), /TSM has 3 so far/, "vendor sales don't count");
  const slots = await d.desk("Object.entries(tsmHere().when).map(([k,x])=>[+k,x[0]])"), hour = await d.page.evaluate(t => new Date(t).getHours(), tsmDay(1) * 1000); assert.deepEqual(slots, [[3 * 24 + hour, 1], [4 * 24 + hour, 2]], "Wednesday and Thursday");
  // 120 at 19:00 on Sundays, 30 at 23:00 and 30 at 00:00 on Mondays; first sale 23 Dec, moved back to 7 Dec so there have been 2 Sundays
  await d.desk("tsmHere().when={[19]:[120,240000],[24+23]:[30,0],[24]:[30,0]};tsmHere().led.push([statEnd()-18*DAY,'sa',2592,1,1,1]);renderStats()"); const w = await d.desk("statWhen(tsmHere())");
  assert.equal(w.day.l, "Sunday"); near(w.day.n, 60, "over 2 Sundays"); near(w.days[0].n, 20, "over 3 Mondays"); assert.equal(w.top, 17);
  assert.match(await d.page.innerText("#stat-when"), /Sundays, and between 17:00 and 20:00, when 67%/); assert.deepEqual(d.errors, []);
});
check("Dashboard: what's sold since your last visit, once TSM has recorded something new", async open => {
  const d = await open({ saved: PLAIN }); await ledgerLoad(d); await d.desk("(async()=>{await visitQ})()"); assert.equal(await d.page.locator("#soldSince").count(), 0, "first visit");
  const kept = () => d.desk("idbDo('readonly',s=>s.get('visit:'+houseWas))"); assert.deepEqual((await kept()).cur.s[900001], [20, 22000, 2], "noted as soon as TSM is read");
  // five hours later TSM has 5 more of 8172 and 7 of something new
  await d.desk("(async()=>{const k='visit:'+houseWas,v=await idbDo('readonly',s=>s.get(k));v.cur.t-=5*HOUR;await idbDo('readwrite',s=>s.put(v,k));tsmHere().led.push([statEnd(),'sa',8172,5,30000,1],[statEnd(),'sa',2592,7,700,2],[statEnd(),'sv',2592,7,700,2]);await markVisit();renderHome()})()");
  const t = await d.page.innerText("#soldSince"); assert.match(t, /3 auctions brought in 3\.1g/); assert.match(t, /Cured Thick Hide\s*5 sold[\s\S]*Wool Cloth\s*7 sold/); assert.ok(!/Hachee/.test(t));
  await d.page.click("#soldSince [data-go]"); assert.equal(await d.page.locator("#statAll").isVisible(), true); await d.desk("goTab('home');tsmOff()"); await d.page.waitForFunction(() => !document.getElementById("soldSince")); assert.deepEqual(d.errors, []);
});
check("My sales: fits a phone in every view", async open => {
  const d = await open({ saved: PLAIN, size: [390, 844] }); await ledgerLoad(d); await d.desk("goTab('stats')");
  for (const v of ["days", "sold", "spent", "unsold", "vs", "when"]) { await d.page.click(`#statView [data-v=${v}]`); assert.ok(await d.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), v); assert.ok(!/NaN|undefined|Infinity/.test(await d.page.innerText("#t-stats"))); }
  assert.deepEqual(d.errors, []);
});
check("What you own: into the plan, on the auction house, to a vendor or kept for a better day", async open => {
  const d = await open({ saved: { ...PLAIN, sales: "day" } }); assert.equal(await d.page.locator("#owned").count(), 0, "nothing without TSM");
  await d.desk("HALL={...HALL,765:HALL[765].map(()=>[200,200,200,9])};0");   // usually 200, 100 today
  await tsmLoad(d, tsmLua({ recipes: [1009001], stock: { 12223: 500, 8172: 60, 2592: 100, 765: 20, 273127: 3, 900002: 5, 777777: 9 }, listed: { 8172: 10 } }));
  // Wool's 33 and Golem Heart's 25000 (really 5000) both beat the auction house on paper, so Wowhead is asked first
  await d.page.waitForFunction(() => window.__desk("VS[2592]===33&&VS[273127]===5000&&!ownChecking"));
  const m = await d.desk("ownMoves()"), by = k => Object.fromEntries(m[k].map(x => [x.id, x])), list = by("list");
  // the plan's crafts take 2 each. The alt's 100 count too, and the rest is held back for the week
  const crafts = await d.desk("dayPlan.rows.find(x=>x.r.rid===9001).n"); assert.ok(crafts > 100); assert.deepEqual([by("craft")[12223].n, by("craft")[12223].have, list[12223]], [Math.min(600, crafts * 2), 600, undefined]);
  // 100 sold a day at a 20% share is 40 over two days, less 10 already up
  assert.equal(list[8172].n, 30); near(list[8172].v, 30 * 4999 * .95, "after the cut");
  assert.equal(list[273127].n, 3); assert.deepEqual([list[900002].n, list[900002].slow], [1, true], "one auction of a slow seller");
  near(by("vendor")[2592].v, 3300, "vendor"); assert.deepEqual(m.wait.map(x => [x.id, x.n, x.at, x.usual]), [[765, 20, 99, 200]]);
  assert.ok(!Object.values(m).flat().some(x => x && x.id === 777777), "not on the auction house, so no advice"); assert.deepEqual(m.check, []);
  const t = await d.page.innerText("#owned"); assert.match(t, /List on the auction house[\s\S]*list 30 of 60 at 49s 99c · 10 already up[\s\S]*slow to sell[\s\S]*Use in today's plan[\s\S]*for Bat Hachee[\s\S]*Sell to a vendor[\s\S]*Wool Cloth[\s\S]*Wait for a better price[\s\S]*▼ 51%/); assert.deepEqual(d.errors, []);
});
check("What you own: a spike isn't counted on, enough already up means no more, and you can keep things", async open => {
  const d = await open({ saved: { ...PLAIN, sales: "day" } }); await d.desk("HALL={...HALL,8172:HALL[8172].map(()=>[2000,2000,2000,9])};0");
  await d.desk("delete TA[2592]");   // no vendor price from tk.gg, so Wowhead is asked
  await tsmLoad(d, tsmLua({ recipes: [1009001], stock: { 8172: 60, 14047: 50, 2592: 100 }, listed: { 14047: 9000 } }));
  await d.page.waitForFunction(() => /Sell to a vendor[\s\S]*Wool Cloth/.test((document.getElementById("owned") || {}).innerText));
  await d.page.waitForFunction(() => document.getElementById("owned")); const x = await d.desk("ownMoves().list"), hide = x.find(r => r.id === 8172); assert.deepEqual([hide.at, hide.count], [4999, 2000]); near(hide.v, 40 * 2000 * .95, "at the usual price");
  assert.match(await d.page.innerText("#owned"), /usually 20s/); assert.ok(!x.some(r => r.id === 14047), "plenty up already");
  await d.page.click('#owned [data-keep="8172"]'); assert.ok(!/Cured Thick Hide/.test(await d.page.innerText("#owned"))); assert.deepEqual(await d.desk("readBackup(backupText()).keep"), { 8172: 1 });
  await d.page.click("#toast [data-undo]"); assert.match(await d.page.innerText("#owned"), /Cured Thick Hide/); await d.page.click('#owned [data-keep="8172"]');
  await d.page.click("#owned [data-unkeep]"); assert.match(await d.page.innerText("#owned"), /Cured Thick Hide/); assert.deepEqual(await d.desk("S.keep"), {});
  await d.page.click('#owned [data-item="8172"]'); assert.equal(await d.page.locator("#itemDlg").isVisible(), true); await d.desk("$('itemDlg').close()");
  await d.page.evaluate(() => document.getElementById("tsm-stock").click()); assert.equal(await d.page.locator("#owned").count(), 0, "switched off"); assert.deepEqual(d.errors, []);
});
check("What you own: fits a phone", async open => {
  const d = await open({ saved: PLAIN, size: [390, 844] }); await tsmLoad(d, tsmLua({ stock: { 8172: 60, 12223: 500, 2592: 100, 900002: 5 } })); await d.page.waitForFunction(() => document.getElementById("owned"));
  assert.ok(await d.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("#owned .hr1")].every(r => r.scrollWidth <= r.clientWidth + 1))); assert.deepEqual(d.errors, []);
});
check("backup: brings back what you were worth each day, without losing days this browser has", async open => {
  const d = await open({ saved: PLAIN }); await ledgerLoad(d); await d.desk("(async()=>{await worthQ;const l=WORTH[worthKey()],e=statEnd();l[e-3*DAY]=[100,200];l[e-2*DAY]=[300,400];await idbDo('readwrite',s=>s.put(WORTH,'tsmworth'))})()");
  await d.page.click("#barBtn"); const [file] = await Promise.all([d.page.waitForEvent("download"), d.page.click("#bkSave")]), text = require("fs").readFileSync(await file.path(), "utf8"), days = await d.desk("[statEnd()-3*DAY,statEnd()-2*DAY]");
  const saved = JSON.parse(text).worth["eu|pvp|alliance"]; assert.deepEqual([saved[days[0]], Object.keys(saved).length], [[100, 200], 3]);
  await d.desk("(async()=>{await idbDo('readwrite',s=>s.put({'eu|pvp|alliance':{[statEnd()-2*DAY]:[7,8]}},'tsmworth'))})()"); d.page.on("dialog", x => x.accept());
  await Promise.all([d.page.waitForEvent("load"), d.page.setInputFiles("#bkFile", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(text) })]);
  await d.page.waitForFunction(() => / scan <b>/.test(document.getElementById("status").innerHTML)); const got = (await d.desk("worthNow()"))["eu|pvp|alliance"]; assert.deepEqual([got[days[0]], got[days[1]]], [[100, 200], [7, 8]]);
  assert.deepEqual(await d.desk(`readWorth('{"worth":{"eu|pvp|horde":{"5":[1,2],"x":[1,2],"6":["<b>",2],"7":[1]},"<b>":{"5":[1,2]},"a|b|c":[1]}}')`), { "eu|pvp|horde": { 5: [1, 2] } }); assert.deepEqual(await d.desk("readWorth(backupText())"), {}); assert.deepEqual(d.errors, []);
});
check("TSM: its window fits a phone", async open => {
  const d = await open({ saved: { ...PLAIN, barOpen: true }, size: [390, 844] }); await tsmLoad(d, tsmLua()); await d.page.click("#tsmBtn");
  const b = await d.page.locator("#tsmDlg").boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= 390, JSON.stringify(b)); assert.ok(await d.page.evaluate(() => { const x = document.getElementById("tsmDlg"); return x.scrollWidth <= x.clientWidth; }));
});

module.exports = checks;
