# Jikky's Gold Desk

Works out what to craft, flip, farm and fish for gold in WoW Forever, priced live from your own auction house.

### **[→ Open the desk](https://jikkles.github.io/wow-gold-desk/)**

It runs entirely in the browser from one HTML file: no install, accounts or keys. Pick your realm, faction and professions on the first visit and it remembers them. Settings can save it all to a file, to restore on another computer.

## Tabs

- **Dashboard.** What's changed since your last visit, a plan of crafts to do today within your budget, and the best craft, flip, vendor deal, farm and fishing spot right now.
- **My sales** (only with the TSM addon connected). What you sold, spent and made each day, which items earned the most, what didn't sell, how this week compares with last, and where your gold is heading.
- **Craft** (eight professions; ones you don't have are under More, and so are gathering professions). Every recipe's materials, profit per craft and profit per day at your share of real sales. A material is costed at what it takes to make when that's cheaper than buying it.
- **Flips.** Buy on Blackwater, sell on your own auction house, rated by risk.
- **Vendors.** Vendor goods that sell for more on the auction house, and auctions listed for less than a vendor pays.
- **Skinning.** What each leather sells for, where to skin it, and whether to craft with it first.
- **Herbalism.** Which herbs sell, where they grow, and a loop to farm in each zone.
- **Mining.** The same for ores and stones, with a loop past the veins in each zone.
- **Mob farming** and **Fishing.** Gold an hour by area, with maps, limited to what your auction house actually buys.
- **Levelling.** The cheapest way to level any of the eight crafting professions to 300 at today's prices, and what to buy for it, with recipes vendors sell as alternatives.
- **Materials** and **Shopping list.** When to buy, and one list grouped by where to go. 🛒 on any tab adds to it.

Press `/` to look up any item, with a chart of its price over the last 30 days. Every tab has its own link, such as [#flips](https://jikkles.github.io/wow-gold-desk/#flips). Every tab says how to use it at the top (✕ hides that), and the **Help** tab has a two-minute tour, the words the desk uses and how the sums work.

## TradeSkillMaster (optional)

If you use the TSM addon, Settings can read its saved file for the recipes you know, what you own and your real share of sales. The Dashboard then also says what to do with what's in your bags: list it, craft with it, vendor it or wait. It's read in your browser and never uploaded. Everything works without it.

## Data

Prices: [Umbral Market](https://umbralmarket.com/forever), [auctionhouse.tk.gg](https://auctionhouse.tk.gg/) and [AHledger](https://ahledger.com/wow-forever/economy), whichever has the newest scan. Tooltips, drop rates and vendor prices: Wowhead and MetaForge. Recipe vendors: MetaForge, [Zockify](https://www.zockify.com/forever/), QuestieDB and [WoW-Professions](https://www.wow-professions.com/forever/). Where Mount Hyjal's stags and foxes are: [QuestieDB](https://github.com/Questie/QuestieDB). Not affiliated with Blizzard.

## Changing it

`index.html` is **built**: edit the files in `src/`, not `index.html` itself.

```
node tools/build.js           # after editing src/
node tools/build.js --check   # does index.html match src/?
node tools/smoke.js           # open every tab in a headless browser and check the sums
```

| In `src/` | What it is |
| --- | --- |
| `index.html`, `style.css` | The page and its styles |
| `js/*.js` | One file per tab or job, joined in the order `index.html` lists them. They share one scope. |
| `data/*.js` | Drop rates, spawn points, herbs, veins, trainer skills, recipe vendors, fishing catches and stack sizes |

Run several `--part 1/3` style shares side by side to finish it sooner. The smoke test needs Playwright (see the top of [tools/smoke.js](tools/smoke.js)) and uses made-up prices, so it never touches the real feeds. GitHub runs it after every push, and only publishes the site if it passes. To have git refuse a commit where `index.html` is out of date: `git config core.hooksPath .githooks`.
