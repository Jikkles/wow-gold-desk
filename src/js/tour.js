// ---------- tutorial: the steps under How it works, and the guided tour that walks through them ----------
// One list feeds both. tab = where the step happens, bar = needs Settings open, at = what to outline.
const tourProf=()=>myProfs()[0],labelOf=id=>$(id).closest('.grp')||$(id).closest('label');
const TOUR=[
 {part:'Set it up',h:'Pick your realm, faction and professions',bar:1,at:()=>$('setupBtn'),
  p:'Open <b>⚙ Settings</b> and press <b>My realm and professions</b>. Every price comes from the auction house you pick here, so get this one right. Your professions decide which crafts the Dashboard recommends, and which materials the desk can assume you make yourself.'},
 {h:'Add your vendor discounts',bar:1,at:()=>labelOf('hon'),
  p:'Tick <b>Honored</b> if you buy from vendors you\'re Honored with, and pick your <b>Bartering</b> rank. Anything bought from a vendor gets cheaper. If you cook with the Master Chef legacy point, put your bonus in the <b>Master Chef</b> box too; otherwise leave it at 0.'},
 {h:'Say how much you can sell',bar:1,at:()=>labelOf('share'),
  p:'<b>Your share</b> is how much of an item\'s daily sales you expect to win. At 20%, if 100 sell a day, the desk plans on you selling 20. It drives every "a day" figure, so lower it if your auctions often expire. Set <b>List for</b> to the auction length you use, so lost deposits come off your profit.'},
 {h:'Leave the rest alone for now',bar:1,at:()=>labelOf('basis'),
  p:'<b>Sales data</b> is how many units your auction house sells a day, averaged over 7 days. <b>Craft materials when cheaper</b> costs a material at what it takes to make when that beats buying it. <b>Show Blackwater prices</b> adds the neutral auction house for comparison. Your settings are saved in this browser.'},
 {h:'Check how fresh the prices are',at:()=>$('status'),
  p:'The line at the top shows when your auction house was last scanned. Prices update by themselves when a new scan arrives, or press <b>Refresh prices</b>. No site is truly live, so check the price in game before you spend a lot.'},
 {part:'Use the tabs',h:'Dashboard: start here',tab:'home',at:()=>$('homeP'),
  p:'The best of every other tab on one page: what to craft, flip, farm and fish right now. From your second visit, <b>What\'s changed</b> comes first, with the profits and prices that moved while you were away. <b>Today\'s plan</b> picks crafts you can do together within a budget. Click any line to go to it, press 🛒 to put it on your shopping list, or a panel\'s title to open its tab. <b>Worth learning</b> shows good recipes you don\'t have yet.'},
 {h:'Craft tabs: what\'s worth making',tab:tourProf,at:()=>$('cards-'+tourProf()),
  p:'Each profession has its own tab. The cards at the top are the quick answer. In the table below, recipes start sorted by profit on a full stack (100 crafts for Cooking). Check <b>Profit / day</b> too, because it counts how many you can really sell; the small range under it runs from a bad day to a good one. <b>Verdict</b> sums it up: Make, Thin (under 20% margin) or Skip. Click a heading to sort, or a row for its materials, days to sell and where to learn it. Professions you don\'t have are under <b>More</b>.'},
 {h:'Craft tabs: tell it what you know',tab:tourProf,at:()=>$('tbl-'+tourProf()).closest('.tw'),
  p:'Press <b>I have this recipe</b> on any drop, reputation or quest recipe you\'ve learned; trainer recipes start marked. <b>★</b> stars the ones you make often, which fills the Materials and Shopping list tabs. <b>✕</b> crosses out recipes you don\'t have, so they\'re never recommended. <b>🛒</b> adds a batch to your shopping list. Five minutes here makes the whole desk better.'},
 {h:'Flips: buy on Blackwater, sell at home',tab:'flips',at:()=>$('flipCards'),
  p:'Items that are cheaper on the neutral Blackwater auction house (Gadgetzan, Booty Bay or Everlook) than on your own. Start with <b>Low risk</b>, and buy no more than <b>Suggested buy</b>, which is about what you can sell in two days. Hover over a row to see any warnings.'},
 {h:'Vendors: small, simple profits',tab:'vend',at:()=>$('vview'),
  p:'<b>Vendor → auction house</b> lists vendor goods that sell for more on the auction house. <b>Auction house → vendor</b> lists auctions going for less than a vendor pays: buy them, sell them to any vendor, and there\'s no waiting for a buyer.'},
 {h:'Mob farming: where to kill things',tab:'farm',at:()=>$('farmQ').closest('.filters'),
  p:'Areas ranked by <b>Steady gold / hour</b>, which leaves out rare lucky drops. Tick <b>I skin</b> if you do, and type your own <b>Kills / hour</b> once you\'ve timed yourself, because the starting number is a guess. Click an area for its map and drops.'},
 {h:'Skinning: what to do with leather',tab:'skin',at:()=>$('skinView'),
  p:'<b>Leathers</b> shows what each one sells for, where to skin it, and whether crafting something with it first pays more. <b>Where to skin</b> ranks areas by the leather alone. Click a leather for its price chart.'},
 {h:'Herbalism: what to pick',tab:'herb',at:()=>$('herbView'),
  p:'<b>Herbs</b> shows which ones sell and the best zone for each. <b>Farming routes</b> has a loop to run in each zone, drawn on its map. Put your Herbalism skill in the box to hide the ones you can\'t pick yet.'},
 {h:'Mining: what to dig up',tab:'mine',at:()=>$('mineView'),
  p:'Works like Herbalism. <b>Ores</b> shows what sells and where it is, and <b>Farming routes</b> has a loop for each zone. Put your Mining skill in the box to leave out veins you can\'t mine yet.'},
 {h:'Fishing: where to cast',tab:'fish',at:()=>$('fishView'),
  p:'<b>Fishing areas</b> ranks each zone\'s coast and inland water by gold an hour. <b>Mithril Bound Trunks</b> has routes along the coasts where they come up. <b>By catch</b> works the other way round: pick a fish and see where to get it.'},
 {h:'Levelling: the cheapest way to 300',tab:'level',at:()=>$('lvPick'),
  p:'Pick a profession and type your skill. It works out the cheapest recipes to make at today\'s prices, what to buy for them, and can put all the materials on your shopping list.'},
 {h:'Materials: when to stock up',tab:'mats',at:()=>$('matT').closest('.tw'),
  p:'Everything your ★ recipes need, compared with its 7-day average. Buy when the <b>Buy?</b> column says so, and wait when it\'s pricey. It\'s empty until you star some recipes.'},
 {h:'Shopping list: go and buy it',tab:'shop',at:()=>$('shopPick'),
  p:'Set how many of each recipe you want to craft. The list below adds up the materials, groups them by where to buy them, and says what to make first. Tick things off as you buy them, or fill in <b>Have</b> if you own some already. <b>Copy shopping list</b> gives you plain text to paste anywhere.'},
 {h:'Look up any item',at:()=>$('find').parentNode,
  p:'Type a name in the box at the top (or press <b>/</b>) to see an item\'s prices, a chart of the last 30 days, what makes it, what uses it, and where to farm or fish it. Handy when something drops and you wonder if it\'s worth selling.'},
];
$('tourSteps').innerHTML=TOUR.map((s,i)=>`${s.part?`${i?'</ol>':''}<h3>${s.part}</h3><ol start="${i+1}">`:''}<li><h4>${s.h}</h4><p>${s.p}</p><button data-tour="${i}" aria-label="Show me: ${esc(s.h)}">Show me</button></li>`).join('')+'</ol>';
let tourAt=-1,tourBar=false;
function tourMark(el){document.querySelectorAll('.tourhl').forEach(x=>x.classList.remove('tourhl'));if(el)el.classList.add('tourhl')}
// Scroll only when the step is off screen or under the panel, and again if late prices move it, until the reader scrolls or clicks
const tourPlace=()=>{const el=document.querySelector('.tourhl');if(!el)return;scrollTo(0,0);const r=el.getBoundingClientRect();if(r.top+Math.min(r.height,220)>$('tour').getBoundingClientRect().top-12)scrollTo(0,r.top-80)};
const tourWatch=new ResizeObserver(tourPlace);
for(const ev of ['wheel','touchmove','pointerdown','keydown'])addEventListener(ev,()=>tourWatch.disconnect(),{passive:true,capture:true});
function tourGo(i){if(tourAt<0)tourBar=!!S.barOpen;tourAt=i;const s=TOUR[i];
 S.barOpen=!!s.bar||tourBar;showBar();if(s.tab)goTab(typeof s.tab==='function'?s.tab():s.tab);
 $('tourN').textContent=`Step ${i+1} of ${TOUR.length}`;$('tourH').textContent=s.h;$('tourP').innerHTML=s.p;$('tourBack').disabled=!i;$('tourNext').textContent=i===TOUR.length-1?'Finish':'Next';
 $('tour').hidden=false;document.body.classList.add('touring');const el=s.at();tourMark(el);tourPlace();tourWatch.disconnect();tourWatch.observe(document.querySelector('.wrap'));$('tourNext').focus({preventScroll:true})}
function tourEnd(){tourWatch.disconnect();tourAt=-1;S.barOpen=tourBar;save();showBar();tourMark();$('tour').hidden=true;document.body.classList.remove('touring')}
$('tourNext').addEventListener('click',()=>{if(tourAt<TOUR.length-1)return tourGo(tourAt+1);tourEnd();goTab('home');scrollTo(0,0)});
$('tourBack').addEventListener('click',()=>tourGo(Math.max(0,tourAt-1)));
$('tourX').addEventListener('click',tourEnd);
$('t-how').addEventListener('click',e=>{const b=e.target.closest('[data-tour]');if(b)tourGo(+b.dataset.tour)});
function showHow(){const v=S.howView||'start';document.querySelectorAll('#howView button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===v));$('howStart').hidden=v!=='start';$('howSums').hidden=v!=='sums'}
$('howView').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.howView=b.dataset.v;save();showHow()});
showHow();
