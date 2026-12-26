// ---------- what's changed since your last visit ----------
// Each auction house keeps two sets of prices in the browser: this visit's and the last one's. Prices are kept, not profits, so
// the old profit is worked out with today's settings and sales, and changing a setting never looks like the market moving.
// Coming back after 4 hours away counts as a new visit; reloading sooner, or a refresh in a hidden tab, doesn't.
const VISIT_GAP=4*HOUR;
let SINCE=null,visitOk=false,visitQ=Promise.resolve();
const flipSet=()=>[S.share,!!tsmHere('share'),S.cut,S.listH,S.fdays,S.fsell].join();
// flips: what was good, noted once Blackwater's listings are in
function markVisit(flips){const key='visit:'+houseWas,ok=visitOk;return visitQ=visitQ.then(async()=>{
 if(key!=='visit:'+houseWas)return;if(!ok){SINCE=null;return}
 let v=null;try{v=await idbDo('readonly',s=>s.get(key))}catch(e){}
 if(key!=='visit:'+houseWas)return;
 v=v||{prev:null,cur:null};const now=Date.now();
 if(!document.hidden){if(v.cur&&now-v.cur.t>VISIT_GAP)v={prev:v.cur,cur:null};
  const p={};for(const id in P){const x=P[id];if(x.minp>0||x.mkt>0)p[id]=[x.minp,x.mkt,x.med,x.near,x.next]}
  v.cur={t:now,p,f:flips||(v.cur&&v.cur.f)||null,s:soldTotals()};
  try{await idbDo('readwrite',s=>s.put(v,key))}catch(e){}}
 if(key==='visit:'+houseWas)SINCE=v.prev}).catch(()=>{})}
const markFlips=()=>{const all=bestFlips();return markVisit({set:flipSet(),ids:all.map(r=>r.id),top:all.slice(0,5).map(r=>r.id)})};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!loading&&visitOk)markVisit().then(()=>{if(S.tab==='home')renderHome()})});
// runs fn as if it were the last visit
function atLastVisit(fn){const keep=[P,_mk],was={};for(const id in P){const o=SINCE.p[id];was[id]={...P[id],minp:o?o[0]:null,mkt:o?o[1]:null,med:o?o[2]:null,...(o&&o.length>3?{near:o[3],next:o[4]}:{})}}P=was;_mk={};try{return fn()}finally{[P,_mk]=keep}}
function visitChanges(){
 const known=r=>r.known&&!r.xm&&!(r.prof==='cooking'&&S.hideOven&&r.oven),all=()=>myProfs().flatMap(prof=>calc(prof).map(r=>({...r,prof}))).filter(r=>known(r)&&r.p1!=null&&r.inc!=null);
 const ids=[...new Set(starredRows().flatMap(r=>r.parts.filter(p=>!p.isV&&!p.made).map(p=>p.r)))].filter(id=>SINCE.p[id]);
 const now=all(),[then,matWas]=atLastVisit(()=>[new Map(all().map(r=>[r.prof+r.rid,r])),new Map(ids.map(id=>[id,ahOf(id)]))]);
 // crafts worth making then or now, whose profit moved 15% and enough to notice next to your best one
 const top=Math.max(0,...now.filter(r=>!r.out).map(r=>r.inc)),crafts=now.map(r=>({r,o:then.get(r.prof+r.rid)})).filter(({r,o})=>o&&SINCE.p[r.product]&&!r.out&&!o.out&&(r.star||r.solid)&&Math.max(r.inc,o.inc)>0&&Math.abs(r.p1-o.p1)>=.15*Math.abs(o.p1)&&Math.abs(r.inc-o.inc)>=.03*top)
  .sort((a,b)=>Math.abs(b.r.inc-b.o.inc)-Math.abs(a.r.inc-a.o.inc)).slice(0,5);
 const mats=ids.map(id=>({id,was:matWas.get(id),now:ahOf(id)})).filter(m=>m.was>0&&m.now>0).map(m=>({...m,d:(m.now-m.was)/m.was})).filter(m=>Math.abs(m.d)>=.1).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,4);
 const f=SINCE.f,best=f&&f.set===flipSet()?bestFlips():[],on=new Set(best.map(r=>r.id)),fresh=best.slice(0,5).filter(r=>!f.ids.includes(r.id)).slice(0,2),gone=best.length?f.top.filter(id=>!on.has(id)).slice(0,2):[];
 return{crafts,mats,fresh,gone}}
// How you could gather a material that got dearer: 'farm', 'skin' or 'fish', whichever makes most of it. Only when the material alone
// earns a tenth of your best farming or fishing hour, after drop chance and what sells, so a big % on something cheap doesn't count
function gatherWays(){const areas=farmCalc(!!S.farmSkin,false),fish=noGather('fish')?null:fishCalc(),best=Math.max(0,...areas.map(a=>a.steady),...(fish?fish.areas.map(a=>a.gph):[]));
 return id=>{const ways=areas.flatMap(a=>a.drops.filter(d=>d.id===id&&d.ph>=1).map(d=>[d.skin?'skin':'farm',d.gph]));
  if(fish&&fish.I[id])for(const a of fish.I[id].areas)if(a.ph>=1)ways.push(['fish',a.gph]);
  const top=ways.sort((x,y)=>y[1]-x[1])[0];return top&&top[1]>0&&top[1]>=.1*best?top[0]:null}}
// The usual price (the middle one of the last 7 full days), when today's is at least half as much again or a third less. The cheap
// listings can sell out for an hour and then come back, so a price that far off may not be there when you look in game
function oddPrice(id){const u=weekMid(id,S.basis==='minp'?0:S.basis==='med'?2:1),now=ahOf(id);return u&&now>0&&(now>=u*ODD||now<=u/ODD)?u:null}
const visitTime=t=>new Date(t).toLocaleString('en-GB',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function changesPanel(){
 const wrap=(note,rows)=>`<section class="hp" id="changes"><h3>What's changed</h3><p>${note}</p>${rows}</section>`;
 if(!SINCE)return wrap('Compares prices with your last visit, once you\'ve been away 4 hours or more.','<p class="more">Nothing to compare yet. Next time, this shows which crafts, materials and flips have moved.</p>');
 const c=visitChanges(),way=c.mats.some(m=>m.d>0)?gatherWays():()=>null,mark=(d,cls)=>`<b${cls?` class="${cls}"`:''}>${d>0?'▲':'▼'} ${Math.abs(Math.round(d*100))}%</b>`;
 const row=(to,ic,name,sub,val,unit)=>`<div class="hr1"><button class="hrow" ${to}>${ic}<span class="hn"><b>${esc(name)}</b><small>${sub}</small></span><span class="hv">${val}<small>${unit}</small></span></button><span class="nocart"></span></div>`;
 const rows=[...c.crafts.map(({r,o})=>{const up=r.p1>o.p1;return row(`data-go="${r.prof}" data-q="${esc(r.name)}"`,icon(r.product),r.name,`${PROFS[r.prof].label} · ${plain(o.p1)} → ${plain(r.p1)} a craft`,o.p1<=0||r.p1<=0?`<b class="${up?'g':'b'}">${up?'▲':'▼'} ${r.p1<=0?'now a loss':'now pays'}</b>`:mark((r.p1-o.p1)/o.p1,up?'g':'b'),'profit')}),
  // no red or green: a dearer material costs crafters and pays gatherers, and the crafts above already show the cost
  ...c.mats.map(m=>{const odd=oddPrice(m.id),w=m.d>0&&!odd&&way(m.id);return row(`data-item="${m.id}"`,icon(m.id),nameOf(m.id),`material · ${plain(m.was)} → ${plain(m.now)}${odd?` · <span class="w" title="Far from its price over the last 7 days, so it may not last. Check in game first">usually ${plain(odd)}</span>`:w?` · <span class="g">worth more to ${w}</span>`:''}`,mark(m.d),m.d<0?'cheaper':'dearer')}),
  ...c.fresh.map(r=>row(`data-go="flips" data-q="${esc(r.name)}"`,icon(r.id),r.name,`flip · buy ${r.sugg} at ${plain(r.buy)}, sell at ${plain(r.sell)}`,'<b class="g">New</b>','flip')),
  ...c.gone.map(id=>row(`data-item="${id}"`,icon(id),nameOf(id),'was one of the best flips','<b class="m">Gone</b>','flip'))];
 return wrap(`Since your visit on ${visitTime(SINCE.t)}. Profits compare prices only, with today's settings and sales.`,rows.join('')||'<p class="more">Nothing you make or buy has moved much.</p>')}
