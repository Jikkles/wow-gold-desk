// ---------- dashboard: the best of every tab ----------
const myProfs=()=>S.have&&S.have.length?S.have:Object.keys(PROFS);
// Under this return, a small drop in price while it's listed turns the profit into a loss. Flips are held to it too
const MIN_RETURN=.05;
function bestCrafts(){return myProfs().flatMap(prof=>calc(prof).filter(r=>!r.cross&&!r.out&&!r.xm&&r.inc>0&&r.margin>=MIN_RETURN&&r.days!=null&&r.days<=7&&!(prof==='cooking'&&S.hideOven&&r.oven)).map(r=>({...r,prof}))).sort((a,b)=>b.inc-a.inc)}
const knownCraft=r=>r.known&&(r.star||r.solid);
// ---------- today's plan: a set of crafts you could really do together ----------
// Adds crafts a few at a time, always the ones that pay best next. Materials used by several crafts are shared out, so they get dearer
// as the cheap listings go; crafts of the same item share its sales; and all of it fits your budget and Max crafts / day.
// A few big earners beat a long list: one of something that sells within about 5 days at your share is worth
// making today (listed cheapest it's next in line, so often sooner), and what adds little is left out.
const PLAN_ROWS=8,PLAN_LEAST=.05,wholeOnes=x=>Math.floor(x+.8);
function planCrafts(all=bestCrafts()){const budget=+S.budget>0?+S.budget*1e4:Infinity,most=Math.max(1,+S.cap||500);
 // materials you own (from TSM) needn't be bought, though using them still costs what they'd sell for. Ones already made count as sold first
 const own=tsmStock(),buys=(id,q)=>Math.max(0,q-(own[id]||0));
 const run=(crafts,thrift)=>{const need={},sold={},n=new Map(),got=new Map(),done=new Set();let spent=0,profit=0,left=most;
  const add=(r,k)=>{let x=0,mine=0;for(const m of r.raw){const h=need[m.id]||0,a=buys(m.id,h),b=buys(m.id,h+m.q*k);if(b>listedOf(m.id)+1e-9)return null;x+=bulkExtra(m.id,b,m.u)-bulkExtra(m.id,a,m.u);mine+=(m.q*k-(b-a))*(m.u||0)}return{r,k,all:r.cost*k+x,cost:Math.max(0,r.cost*k+x-mine),gain:r.p1*k-x}};
  const fits=o=>o&&o.gain>=o.all*MIN_RETURN&&spent+o.cost<=budget;
  for(;;){let top=null;for(const r of crafts){if(done.has(r))continue;const max=wholeOnes(r.want),room=Math.min(max-(n.get(r)||0),left,wholeOnes((r.mine-(sold[r.product]||0)-tsmMade(r.product))/r.yld));let k=Math.min(room,Math.ceil(max/20)),o=k>0?add(r,k):null;
    while(k>1&&!fits(o)){k=Math.floor(k/2);o=add(r,k)}
    if(!fits(o)){done.add(r);continue}o.score=o.gain/(k**(1-thrift)*Math.max(1,o.cost)**thrift);if(!top||o.score>top.score)top=o}
   if(!top)break;const {r,k}=top;for(const m of r.raw)need[m.id]=(need[m.id]||0)+m.q*k;sold[r.product]=(sold[r.product]||0)+k*r.yld;n.set(r,(n.get(r)||0)+k);got.set(r,(got.get(r)||0)+top.gain);spent+=top.cost;profit+=top.gain;left-=k}
  return{rows:[...n].map(([r,n])=>({r,n,gain:got.get(r)})).sort((a,b)=>b.gain-a.gain),spent,profit}};
 // thrift 0 makes the most of each craft and 1 of each coin; try the range, keep the crafts worth the bother, and take the best
 const crafts=all.filter(knownCraft).slice(0,40);
 return[0,.25,.5,.75,1].map(t=>{const p=run(crafts,t),keep=p.rows.slice(0,PLAN_ROWS).filter(x=>x.gain>=p.profit*PLAN_LEAST);return keep.length<p.rows.length?run(keep.map(x=>x.r),t):p}).sort((a,b)=>b.profit-a.profit)[0]}
let dayPlan=null;
function planBody(all){const p=dayPlan=planCrafts(all);if(!p.rows.length)return `<p class="more">${+S.budget>0?'Nothing that returns 5% or more fits that budget.':'Nothing you can make returns 5% or more right now.'}</p>`;
 const slow=(r,n)=>{const d=n*r.yld/r.mine;return d>=1.5?` · <span class="w" title="At your share of what sells">~${Math.round(d)} days to sell</span>`:''};
 return p.rows.map(({r,n,gain})=>`<div class="hr1"><button class="hrow" data-go="${r.prof}" data-q="${esc(r.name)}">${icon(r.product)}<span class="hn"><b>${esc(r.name)}</b><small>${PROFS[r.prof].label} · make ${n}${n>1?`, ${plain(gain/n)} each`:''}${slow(r,n)}</small></span><span class="hv"><b>${coin(gain)}</b><small>profit</small></span></button></div>`).join('')
  +`<div class="plansum"><span>Spend about <b>${coin(p.spent)}</b><br>Make about <b>${coin(p.profit)}</b> profit once it sells</span><button class="primary" id="planAdd">Add to shopping list</button></div>`}
function bestFlips(){return flipTs?flipRows().filter(r=>!r.flag&&r.risk<2&&r.roi>=MIN_RETURN&&r.sugg>=1).sort((a,b)=>b.psug-a.psug):[]}
function bestFarms(){const seen=new Set();return farmCalc().sort((a,b)=>b.steady-a.steady).filter(a=>{const k=a.title+a.z;return a.steady>0&&!seen.has(k)&&seen.add(k)})}
function renderHome(){
 const row=(go,q,ic,name,sub,val,unit,cart)=>`<div class="hr1"><button class="hrow" ${go==='item'?`data-item="${q}"`:`data-go="${go}" data-q="${esc(q)}"`}>${ic}<span class="hn"><b>${esc(name)}</b><small>${sub}</small></span><span class="hv"><b>${coin(val)}</b><small>${unit}</small></span></button>${cart||'<span class="nocart"></span>'}</div>`;
 const perDay=r=>Math.max(1,Math.round(r.makes)),pace=r=>r.makes<.75?`make 1 every ~${Math.round(1/r.makes)} days`:`make ~${few(r.makes)} a day`,craftRow=(r,sub)=>row(r.prof,r.name,icon(r.product),r.name,sub,r.inc,(rangeOf(r)?rangeOf(r)+' ':'')+'a day',cartBtn(`craft:${r.prof}:${r.rid}:${perDay(r)}`,`Add ${perDay(r)} craft${perDay(r)===1?'':'s'} to your shopping list`)),itemCart=(id,n,w)=>cartBtn(`item:${id}:${Math.max(1,Math.round(n))}:${w}`,`Add ${Math.max(1,Math.round(n)).toLocaleString('en-GB')} to your shopping list`);
 const panel=(go,title,note,rows,none)=>`<section class="hp"><h3><button data-go="${go}">${title} ›</button></h3><p>${note}</p>${rows.join('')||`<p class="more">${none}</p>`}</section>`;
 const all=bestCrafts(),crafts=all.filter(knownCraft).slice(0,8),learn=all.filter(r=>!r.known&&r.solid).slice(0,5),flips=bestFlips().slice(0,5),buys=vendorBuys().filter(r=>r.day>0).sort((a,b)=>b.day-a.day).slice(0,3),sells=vendorSells().filter(r=>r.ok).slice(0,3),farms=bestFarms().slice(0,5);
 const f=fishCalc(),areas=[...f.areas].sort((a,b)=>b.gph-a.gph).slice(0,3),trunk=f.routes[0],em='<span class="ico" style="display:grid;place-items:center">🎣</span>';
 const mats=[...new Set(starredRows().flatMap(r=>r.parts.filter(p=>!p.isV&&!p.made).map(p=>p.r)))].map(id=>({id,s:sig(id)})).filter(x=>x.s!=null&&x.s<=-.1).sort((a,b)=>a.s-b.s).slice(0,5);
 const changes=changesPanel(),typed=document.activeElement&&document.activeElement.id==='budget';
 const plan=planBody(all);// first: the panel of what you own looks at it
 $('homeP').innerHTML=soldPanel()+(SINCE?changes:'')+`<section class="hp" id="plan"><h3>Today's plan</h3><p>Recipes you have that you can do together: they share materials and your ${Math.max(1,+S.cap||500).toLocaleString('en-GB')} crafts a day.${tsmHere('stock')?' Counts what TSM says you own: materials you needn\'t buy, and items already made.':''}${dayPlan.rows.some(x=>regionMark(x.r.product))?' <span class="w">Some sales are regional averages, so this is probably too low.</span>':''}</p><label class="budget">Spend up to <input type="number" id="budget" min="0" step="10" placeholder="any" value="${esc(S.budget??'')}"> gold</label><div id="planBody">${plan}</div></section>`+ownedPanel()+panel(crafts[0]?crafts[0].prof:myProfs()[0],'Crafting',`Best profit a day from ${S.have&&S.have.length?'your professions':'every profession'}, from recipes you have. Each assumes you make only that, so don't add them up.`,crafts.map(r=>craftRow(r,`${PROFS[r.prof].label} · ${pace(r)}${r.supply?` · <span class="w">cheap ${esc(nameOf(r.supply.id))} covers ~${r.supply.crafts}</span>`:''}`)),'Nothing you can make returns 5% or more right now.')
  +panel(learn[0]?learn[0].prof:myProfs()[0],'Worth learning','Better earners that need a recipe item. Already have one? Press ✓ and it moves to Crafting.',learn.map(r=>row(r.prof,r.name,icon(r.product),r.name,`${PROFS[r.prof].label} · ${r.patAH?'recipe on the AH for '+plain(r.patAH.p):r.pattern?'recipe not on the AH':'not from a trainer'}`,r.inc,(rangeOf(r)?rangeOf(r)+' ':'')+'a day',`<button class="ib havei" data-have="${r.prof}:${r.rid}" title="I have this recipe" aria-label="I have the recipe for ${esc(r.name)}">✓</button>`+(r.patAH?cartBtn(`item:${r.patAH.id}:1:ah`,'Add the recipe to your shopping list'):'<span class="nocart"></span>'))),'Nothing right now.')
  +panel('flips','Flips','Buy on Blackwater, sell on your AH. Low and medium risk only.',flips.map(r=>row('flips',r.name,icon(r.id),r.name,`buy ${r.sugg} at ${plain(r.buy)}, sell at ${plain(r.sell)}`,r.psug,'profit',itemCart(r.id,r.sugg,'bw'))),S.faction==='neutral'?'Pick Alliance or Horde to see flips.':flipTs?'No safe flips right now.':meta.flipOff?'Flips need Umbral Market, which isn\'t answering.':'Loading Blackwater listings…')
  +panel('vend','Vendors','Vendor goods that sell for more on the AH, and AH listings a vendor pays more for.',[...sells.map(r=>row('vend',r.name,icon(r.id),r.name,`buy ${r.near} at ${plain(r.buy)}, vendor pays ${plain(r.sell)}`,r.total,'profit',itemCart(r.id,r.near,'ah'))),...buys.map(r=>row('item',r.id,icon(r.id),r.name,`vendor ${plain(r.buy)}, sells for ${plain(r.sell)}`,r.day,'a day',itemCart(r.id,r.mine,'vendor')))],'Nothing right now.')
  +panel('farm','Mob farming','Steady gold an hour: drops you\'d expect at least hourly.',farms.map(a=>{const t=a.drops.filter(d=>d.ph>=1).sort((x,y)=>y.gph-x.gph)[0];return row('farm',a.title+' '+a.zone,icon(t.id),a.title,`${esc(a.zone)} · ${a.lmin===a.lmax?a.lmin:a.lmin+'–'+a.lmax} · ${esc(t.name)}`,a.steady,'an hour')}),'No prices yet.')
  +(noGather('fish')?'':panel('fish','Fishing','Best places to fish, by gold an hour.',[...(trunk?[row('trunk',trunk.a.name,em,trunk.a.name,`${Math.round(trunk.ph)} trunks an hour from wreckage pools`,trunk.gph,'an hour')]:[]),...areas.map(a=>row('fish',a.name,em,a.name,`open water · ${esc((a.rows[0]||{it:{}}).it.name||'')}`,a.gph,'an hour'))],'No prices yet.'))
  +panel('mats','Good time to buy','Materials for your ★ recipes that are 10%+ under their 7-day average.',mats.map(m=>row('mats','',icon(m.id),nameOf(m.id),`<span class="g">${Math.round(m.s*100)}%</span> vs its average`,ahOf(m.id),'each',itemCart(m.id,20,'auto'))),starredRows().length?'Nothing is unusually cheap right now.':'Star ★ the recipes you make to see their materials here.')+(SINCE?'':changes);
 if(typed)$('budget').focus(); // a refresh while you're typing keeps your place
}
$('homeP').addEventListener('input',e=>{if(e.target.id!=='budget')return;S.budget=e.target.value;save();$('planBody').innerHTML=planBody();drawOwned()});
// sets each craft to the plan's number, so pressing it twice doesn't double it
$('homeP').addEventListener('click',e=>{if(e.target.closest('#planAdd')&&dayPlan){const undo=cartState();for(const {r,n} of dayPlan.rows)S.plan[r.prof+':'+r.rid]=n;save();renderShop();return toast(`Added ${dayPlan.rows.length} craft${dayPlan.rows.length===1?'':'s'} to your shopping list`,undo)}
 const h=e.target.closest('[data-have]');if(h){const [prof,rid]=h.dataset.have.split(':'),undo={know:{...S.know},cross:{...S.cross}};setHave(prof,+rid,true);renderAll();return toast('Marked as a recipe you have',undo)}
 const it=e.target.closest('[data-item]');if(it)return itemPanel(+it.dataset.item);const b=e.target.closest('[data-go]');if(!b)return;let go=b.dataset.go;const q=b.dataset.q;
 if(go==='trunk'||go==='fish'){S.fishView=go==='trunk'?'trunk':'area';go='fish'}if(go==='flips'&&q){S.frisk2='all';S.fview='all'}
 if(go==='vend'&&q)S.vview=vendorBuys().some(r=>r.name===q&&r.unit>0)?'buy':'sell';goTab(go,q)});
