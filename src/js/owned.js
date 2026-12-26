// ---------- what to do with what you own (from TSM) ----------
// Everything in your bags, banks and mail gets the most sensible use at today's prices: into today's plan, onto the auction house, to a
// vendor, or kept for a better day. Crafts in the plan already beat selling their materials, so a week's worth is held back for them.
const OWN_SELL=2,OWN_HOLD=7,OWN_LOW=.8,OWN_ROWS=4;// days of sales to list, days of crafting to hold back, how far under usual is worth waiting, rows a group
if(!S.keep||typeof S.keep!=='object')S.keep={};
function ownMoves(){const h=tsmHere('stock');if(!h||!meta.ts)return null;
 const cut=Math.max(0,+S.cut||0)/100,use={},out={craft:[],list:[],vendor:[],wait:[],check:[],unsure:[],kept:0};
 for(const {r,n} of dayPlan?dayPlan.rows:[])for(const m of r.raw){const u=use[m.id]=use[m.id]||{n:0,by:[]};u.n+=m.q*n;u.by.push({name:r.name,n:m.q*n})}
 for(const k in h.stock){const id=+k,have=h.stock[k];if(S.keep[id]){out.kept++;continue}
  // not on the auction house now: nothing to go by, and it may not be something you can sell
  if(!askOf(id))continue;
  const u=use[id];if(u)out.craft.push({id,n:Math.min(have,Math.ceil(u.n-1e-9)),have,by:u.by.sort((a,b)=>b.n-a.n)});
  const spare=have-(u?Math.min(have,Math.ceil(u.n*OWN_HOLD)):0);if(spare<1)continue;
  const dep=depLoss(id),net=p=>p*(1-cut)-dep,at=listAt(id,FA[id]),count=sellAt(id,FA[id]),each=net(count),usual=weekMid(id,0),quoted=(TA[id]||{}).sell||0;
  // tk.gg quotes some vendor prices for 5, so one that would win is confirmed on Wowhead before it's believed
  if(VS[id]==null&&quoted>0&&quoted>=each){out.check.push(id);continue}
  // with no figure at all (tk.gg is down, say) the advice stands for now, but Wowhead is asked
  if(VS[id]==null&&!TA[id])out.unsure.push(id);
  const pays=VS[id]||0;
  if(usual&&at<=usual*OWN_LOW&&net(usual)>pays){out.wait.push({id,n:spare,at,usual,v:(usual-at)*spare});continue}
  if(pays>0&&pays>=each){out.vendor.push({id,n:spare,pays,v:pays*spare});continue}
  const day=soldDay(id)*shareOf(id),up=h.listed[id]||0;if(!(day>0)||each<=0)continue;
  // what your share of sales would take in a couple of days, less what you already have up. A slow seller is still worth one auction
  const n=Math.min(spare,Math.max(up?0:1,Math.floor(day*OWN_SELL)-up));if(n<1)continue;
  out.list.push({id,n,have,up,at,count,v:each*n,slow:day*OWN_SELL<1,likely:each*Math.min(n,day*OWN_SELL)})}
 // under a silver isn't worth the trip
 for(const k of ['list','vendor','wait'])out[k]=out[k].filter(x=>x.v>=100);
 out.list.sort((a,b)=>b.likely-a.likely);out.vendor.sort((a,b)=>b.v-a.v);out.wait.sort((a,b)=>b.v-a.v);out.craft.sort((a,b)=>b.n*(ahOf(b.id)||0)-a.n*(ahOf(a.id)||0));
 return out}
let ownChecking=false;const ownTried=new Set();
async function checkOwned(ids){ids=ids.filter(id=>!ownTried.has(id)).slice(0,40);if(ownChecking||!ids.length)return;ownChecking=true;
 try{for(const id of ids){ownTried.add(id);await askVendor(id);await new Promise(z=>setTimeout(z,250))}}finally{ownChecking=false}
 if(S.tab==='home')drawOwned()}
function ownedHtml(){const m=ownMoves();if(!m)return'';checkOwned([...m.check,...m.unsure]);const num=n=>n.toLocaleString('en-GB');
 const row=(id,sub,val,unit)=>`<div class="hr1"><button class="hrow" data-item="${id}">${icon(id)}<span class="hn"><b>${esc(statName(id))}</b><small>${sub}</small></span><span class="hv"><b>${val}</b><small>${unit}</small></span></button><button class="ib havei" data-keep="${id}" title="I'm keeping this: leave it out" aria-label="Leave out ${esc(statName(id))}, I'm keeping it">✕</button></div>`;
 const group=(title,rows,draw)=>rows.length?`<h4>${title}</h4>${rows.slice(0,OWN_ROWS).map(draw).join('')}${rows.length>OWN_ROWS?`<details${ownOpen.has(title)?' open':''} data-own-more="${title}"><summary>${rows.length-OWN_ROWS} more</summary>${rows.slice(OWN_ROWS).map(draw).join('')}</details>`:''}`:'';
 const body=group('List on the auction house',m.list,x=>row(x.id,`list ${num(x.n)}${x.n<x.have?` of ${num(x.have)}`:''} at ${plain(x.at)}${x.up?` · ${num(x.up)} already up`:''}${x.at>x.count?` · <span class="w">usually ${plain(x.count)}</span>`:''}${x.slow?' · <span class="w">slow to sell</span>':''}`,coin(x.v),'after the cut'))
  +group('Use in today\'s plan',m.craft,x=>row(x.id,`for ${esc(x.by[0].name)}${x.by.length>1?` and ${x.by.length-1} more`:''}`,num(x.n),`of ${num(x.have)}`))
  +group('Sell to a vendor',m.vendor,x=>row(x.id,`${num(x.n)} at ${plain(x.pays)}, more than the auction house would leave you`,coin(x.v),'in all'))
  +group('Wait for a better price',m.wait,x=>row(x.id,`${num(x.n)} · ${plain(x.at)} now, usually ${plain(x.usual)}`,`<span class="w">▼ ${Math.round((1-x.at/x.usual)*100)}%</span>`,'under usual'));
 return `<h3>What to do with what you own</h3><p>From TSM's save at ${tsmWhen()}, so type /reload in game after selling or moving things. TSM can't tell which are soulbound.</p>${body||`<p class="more">${m.check.length&&ownChecking?'Checking vendor prices…':'Nothing you own needs doing right now.'}</p>`}${m.kept?`<p class="more">Leaving out ${m.kept} you're keeping. <button class="lk" data-unkeep>Show ${m.kept===1?'it':'them'} again</button></p>`:''}`}
const ownOpen=new Set();
const ownedPanel=()=>{const x=ownedHtml();return x?`<section class="hp" id="owned">${x}</section>`:''};
function drawOwned(){const el=$('owned');if(el)el.innerHTML=ownedHtml()}
$('homeP').addEventListener('toggle',e=>{const k=e.target.dataset.ownMore;if(k)e.target.open?ownOpen.add(k):ownOpen.delete(k)},true);
$('homeP').addEventListener('click',e=>{const b=e.target.closest('[data-keep]'),all=e.target.closest('[data-unkeep]');if(!b&&!all)return;const undo={keep:{...S.keep}};
 if(b)S.keep={...S.keep,[b.dataset.keep]:1};else{const h=tsmHere('stock'),k={...S.keep};for(const id in h?h.stock:{})delete k[id];S.keep=k}
 save();drawOwned();toast(b?`Leaving out ${statName(+b.dataset.keep)}`:'Showing everything you own again',undo)});
