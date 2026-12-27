// ---------- help: the line at the top of every tab, and the Help tab ----------
// One entry per tab. lead = what it's for, steps = how to use it. Column and box meanings come from the titles already on the page.
const HAVE_STEP='Press <b>I have this recipe</b> on any drop, reputation or quest recipe you\'ve learned, and <b>✕</b> on any you haven\'t. Trainer recipes start marked. The desk only recommends recipes you have.';
const HELP={
 home:{lead:'The best thing to do right now, picked from every tab.',steps:[
  'Type what you can spend into <b>Today\'s plan</b>. It picks crafts you can do together for that much.',
  'Press <b>Add to shopping list</b> for the whole plan, or 🛒 beside a single thing.',
  'Click any line to see the detail behind it, or a panel\'s title to open its tab.',
  'From your second visit, <b>What\'s changed</b> comes first, with the profits and prices that moved while you were away.']},
 craft:{lead:'What each recipe costs to make, and what you\'d earn from it.',steps:[
  'The cards at the top are the quick answer. In the table, look for a green <b>Make</b> under Verdict.',
  'Then check <b>Profit / day</b>. A big profit is no use if only one sells a week, and this counts how many you can really sell.',
  HAVE_STEP,
  'Click a row for its materials, how long it takes to sell and where to learn it. Click a heading to sort.',
  'Press 🛒 to put a batch on your shopping list, or <b>★</b> to follow a recipe\'s materials on the Materials tab.']},
 flips:{lead:'Buy on the neutral Blackwater auction house, then sell for more on your own.',steps:[
  'Stay on <b>Low risk</b> to begin with.',
  'Buy no more than <b>Suggested buy</b>. That\'s about what you can sell in two days.',
  'Go to a goblin auction house (Gadgetzan, Booty Bay or Everlook), buy, collect from your mailbox and list at home.',
  'Check both prices in game before you buy.']},
 vend:{lead:'Small, simple profits between vendors and the auction house.',steps:[
  '<b>Vendor → auction house</b> lists vendor goods that sell for more on the auction house.',
  '<b>Auction house → vendor</b> lists auctions going for less than a vendor pays. Buy them and sell them to any vendor. There\'s no waiting for a buyer.']},
 farm:{lead:'Where to kill mobs for the most gold an hour.',steps:[
  'Areas are ranked by <b>Steady gold / hour</b>, which leaves out rare, lucky drops.',
  'Click an area for its map and what drops there.',
  'Tick <b>I skin</b> if you do. Time yourself once and type your own <b>Kills / hour</b>, because the starting number is a guess.']},
 skin:{lead:'What each leather sells for, and where to skin it.',steps:[
  '<b>Leathers</b> shows the price, the best place, and whether crafting with it first pays more.',
  '<b>Where to skin</b> ranks areas by the leather alone.',
  'Type your Skinning skill to hide mobs you can\'t skin yet.']},
 herb:{lead:'Which herbs sell, and where to pick them.',steps:[
  '<b>Herbs</b> shows what sells and the best zone for each. Click one for its map.',
  '<b>Farming routes</b> has a loop to run in each zone.',
  'Type your Herbalism skill to hide the ones you can\'t pick yet.']},
 mine:{lead:'Which ores and stones sell, and where to mine them.',steps:[
  '<b>Ores</b> shows what sells and the best zone for each. Click one for its map.',
  '<b>Farming routes</b> has a loop to run in each zone.',
  'Type your Mining skill to hide veins you can\'t mine yet.']},
 fish:{lead:'Where to fish for the most gold an hour.',steps:[
  '<b>Fishing areas</b> ranks each zone\'s coast and inland water. Click one to see what you can catch.',
  '<b>Mithril Bound Trunks</b> has routes along the coasts where trunks come up.',
  '<b>By catch</b> works the other way round: pick a fish and see where to get it.']},
 level:{lead:'The cheapest way to level a crafting profession to 300 at today\'s prices.',steps:[
  'Pick the profession and type your skill in <b>From skill</b>.',
  'Work down the table, making what each row says until you reach its skill.',
  '<b>Add the materials to my shopping list</b> gets everything you need in one go.']},
 mats:{lead:'When to stock up on what your ★ recipes need.',steps:[
  'Press <b>★</b> on recipes in the craft tabs. This tab is empty until you do.',
  'Buy when the <b>Buy?</b> column says so. It compares today\'s price with the 7-day average.']},
 shop:{lead:'Everything you plan to buy, grouped by where to get it.',steps:[
  'Press 🛒 on any tab to add things, or set how many of a ★ recipe you want to craft.',
  'Buy what the table says and tick things off as you go. If you already own some, put the number under <b>Have</b>.',
  'Below the table is what to craft, and in what order.',
  '<b>Copy shopping list</b> gives you plain text to paste anywhere.']},
 stats:{lead:'What you sold, spent and made, read from the TSM addon.',steps:[
  'The top shows where your gold is heading if you keep going as you are. Type a goal to see when you\'d reach it.',
  'Under <b>What happened</b>, pick the days to look at.',
  '<b>What I sold</b> shows which items earned the most, and <b>Better or worse</b> compares with the time before.']},
};
const WORDS=[
 ['AH','Auction house. "Your AH" is the one for the realm and faction you picked.'],
 ['Blackwater','The neutral auction house, used by both factions. You reach it in Gadgetzan, Booty Bay and Everlook.'],
 ['Flip','Buying something only to sell it for more somewhere else.'],
 ['Your share','How much of an item\'s daily sales you expect to win. It\'s in Settings, and every "a day" figure uses it.'],
 ['Profit / day','What you\'d earn in a day from that one recipe, counting only as many as you\'d sell.'],
 ['Margin','Profit compared with what the materials cost. At 50%, spending 1g makes you 50s.'],
 ['Make, Thin, Skip','The verdict on a recipe. Make has a margin of 20% or more, Thin has less, and Skip loses money.'],
 ['Market value','The average price of the cheapest 15% listed. It\'s steadier than the single lowest listing.'],
 ['7-day average','The usual price over the last week. The desk compares today\'s price with it to say if something is cheap or dear.'],
 ['Outlier','A price that looks wrong, often because hardly any are listed. These are hidden and never recommended.'],
 ['Deposit','What you pay to list an auction. You get it back if it sells and lose it if it expires.'],
 ['Scan','A copy of everything on the auction house at one moment. New ones arrive about once an hour.'],
 ['Region avg','Sales averaged over your whole region, used when your own auction house\'s figures are missing. It\'s usually too low.'],
];
const helpOf=t=>HELP[PROFS[t]?'craft':t];
// what the columns and boxes on screen mean, from their hover text, which a phone can't show
function tipCols(t){const sec=$('t-'+t),seen=new Set(),text=el=>[...el.childNodes].map(n=>n.nodeType===3?n.textContent.trim():n.nodeName==='INPUT'&&n.type==='number'?'…':'').join(' ').replace(/^[\s…]+|[\s…]+$/g,'');
 return[...sec.querySelectorAll('.tw>table>thead th[title],.filters label[title]')].filter(el=>el.offsetParent&&!el.closest('details:not([open])')).map(el=>[el.nodeName==='TH'?el.textContent.trim():text(el),el.title]).filter(([n])=>n&&!seen.has(n)&&seen.add(n)).map(([n,d])=>`<dt>${esc(n)}</dt><dd>${esc(d)}</dd>`).join('')}
function tipFill(){const d=document.querySelector(`#t-${S.tab}>.tip details[open]`);if(!d)return;const c=tipCols(S.tab),box=d.querySelector('.tipc');box.hidden=!c;box.querySelector('dl').innerHTML=c}
function addTips(){for(const t of [...Object.keys(PROFS),...Object.keys(HELP)].filter(t=>$('t-'+t))){const h=helpOf(t),el=document.createElement('div');el.className='tip';
  el.innerHTML=`<details><summary><span>${h.lead}</span> <b>How to use this tab</b></summary><ol>${h.steps.map(s=>`<li>${s}</li>`).join('')}</ol><div class="tipc" hidden><h4>What the columns and boxes mean</h4><dl class="words"></dl></div></details><button class="ib x" data-tipsoff title="Hide these tips on every tab" aria-label="Hide these tips on every tab">✕</button>`;
  $('t-'+t).prepend(el);el.querySelector('details').addEventListener('toggle',tipFill)}
 $('t-home').insertAdjacentHTML('afterbegin','<div class="welcome" id="welcome" hidden><p><b>New here?</b> The tour shows you how to find something worth making and what to buy for it. It takes about two minutes.</p><p><button class="primary" id="welGo">Take the tour</button> <button id="welNo">No thanks</button></p></div>');
 $('welGo').addEventListener('click',()=>tourGo(0));$('welNo').addEventListener('click',()=>{S.toured=1;save();showTips()});
 showTips()}
// drawn with every tab, so undo and a restored backup are picked up too
function showTips(){document.body.classList.toggle('notips',S.tips===false);$('tipsOn').checked=S.tips!==false;if($('welcome'))$('welcome').hidden=S.toured!==0;tipFill()}
$('tipsOn').addEventListener('change',e=>{S.tips=e.target.checked;save();showTips()});
document.addEventListener('click',e=>{if(e.target.closest('[data-tipsoff]')){const undo={tips:S.tips??true};S.tips=false;save();showTips();toast('Tips hidden. You can turn them back on under Help',undo)}
 else if(e.target.closest('.subtabs button'))setTimeout(tipFill)}); // another view has other columns
// opens a tab with its how-to unfolded
function helpTab(t){goTab(t);const d=document.querySelector(`#t-${t}>.tip details`);if(d&&S.tips!==false)d.open=true;scrollTo(0,0)}
function renderHelp(){const mine=(S.gather||[]).filter(t=>t!=='farm'),gather=mine.length?mine:Object.keys(GATHER),go=(t,l)=>`<button data-help="${t}">${l}</button>`;
 const goal=(h,p,b)=>`<div class="goal"><h4>${h}</h4><p>${p}</p><div>${b}</div></div>`,profs=myProfs();
 $('goals').innerHTML=goal('Know what to do today',HELP.home.lead,go('home','Dashboard'))
  +goal('Craft things to sell',HELP.craft.lead,profs.map(p=>go(p,PROFS[p].label)).join(''))
  +goal('Buy cheap, sell for more',`${HELP.flips.lead} Or trade with vendors.`,go('flips','Flips')+go('vend','Vendors'))
  +goal('Farm for gold','Where to go, ranked by what sells on your auction house.',go('farm','Mob farming')+gather.map(t=>go(t,GATHER[t])).join(''))
  +goal('Level a profession',HELP.level.lead,go('level','Levelling'))
  +goal('Buy materials','One list of what to buy, and when it\'s cheap.',go('shop','Shopping list')+go('mats','Materials'))
  +goal('Check if something is worth selling','Search for any item to see its price, what it\'s used in and where to get it.','<button data-find>Look up an item</button>')}
$('goals').addEventListener('click',e=>{const b=e.target.closest('[data-help]');if(b)return helpTab(b.dataset.help);if(e.target.closest('[data-find]')){scrollTo(0,0);$('find').focus()}});
$('words').innerHTML=WORDS.map(([w,d])=>`<dt>${w}</dt><dd>${d}</dd>`).join('');
$('helpBtn').addEventListener('click',()=>{goTab('how');scrollTo(0,0)});
// ---------- the sums, and searching them ----------
function showHow(){const v=S.howView||'start';document.querySelectorAll('#howView button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===v));$('howStart').hidden=v!=='start';$('howSums').hidden=v!=='sums'}
$('howView').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.howView=b.dataset.v;save();showHow()});
showHow();
$('sumQ').addEventListener('input',()=>{const q=$('sumQ').value.toLowerCase().trim(),all=[...document.querySelectorAll('#howSums details')],hit=all.filter(d=>d.textContent.toLowerCase().includes(q));
 for(const d of all){d.hidden=!hit.includes(d);d.open=!!q&&hit.length<=3&&!d.hidden}
 document.querySelectorAll('#howSums section').forEach(s=>s.hidden=!s.querySelector('details:not([hidden])'));$('sumNone').hidden=!!hit.length});
