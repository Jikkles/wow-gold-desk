// ---------- data ----------
// A feed that goes quiet for this long is given up on, so it can't hold up the rest. A slow connection is fine while something keeps arriving
let STALL=15000;
async function getJSON(u,stall=STALL){const c=new AbortController();let tm;const wait=()=>{clearTimeout(tm);tm=setTimeout(()=>c.abort(),stall)};
 try{wait();const r=await fetch(u,{signal:c.signal});if(!r.ok)throw new Error(r.status+' '+u);
  const from=r.body.getReader(),text=new TextDecoder();let t='';for(;;){wait();const {done,value}=await from.read();if(done)break;t+=text.decode(value,{stream:true})}
  return JSON.parse(t+text.decode())}
 catch(e){throw c.signal.aborted?new Error('timed out'):e}finally{clearTimeout(tm)}}
// asked for now and waited for later; if it fails, that's dealt with where it's waited for
const early=p=>{p.catch(()=>{});return p};
// AHledger price table. Quick failures are retried; everything gives up after 8 s so the other feeds aren't held up
async function ahlTable(tries=3,opt={}){const end=Date.now()+8000;let err;
 for(let i=0;i<tries;i++){const left=end-Date.now();if(left<500)break;const c=new AbortController(),tm=setTimeout(()=>c.abort(),left);
  try{const r=await fetch(`${AHL}/pricetable/forever.${S.ruleset}.${S.faction}.${S.region}`,{...opt,signal:c.signal});if(!r.ok){const e=new Error('HTTP '+r.status);e.stop=r.status<500;throw e}const t=await r.text();if(!t.startsWith('AHL1|')){const e=new Error('unexpected format');e.stop=true;throw e}return t}
  catch(e){err=e.name==='AbortError'?new Error('timed out'):e;if(e.stop)break}finally{clearTimeout(tm)}
  if(i<tries-1)await new Promise(r=>setTimeout(r,700*(i+1)))}
 throw err||new Error('timed out')}
// AHledger's ninth column isn't documented, but a seventh of it tracks what a house really sells a day. Checked on 26 Dec 2026 against
// tk.gg's counts for EU PvP Alliance and a separate project's for two US houses: from 200 a day it's typically within 1.3 to 1.8 times
// the real figure (the region's average was 8 to 11 times too low). It runs several times too high for slower sellers and gear, so not those
const AHS_LEAST=200;
function ahlSales(lines){AHS={};for(const l of lines.slice(1)){const f=l.split(':'),v=+f[8]/7,x=FA[f[0]];if(v>=AHS_LEAST&&x&&x.cls!=null&&!NC.has(x.cls))AHS[f[0]]=Math.round(v)}}
function initStars(prof){if(!S.jik){S.stars[prof]=S.stars[prof]||[];return}if(prof==='cooking'&&S.stars.cooking&&!S.favV7){const ids=REC.cooking.filter(x=>x.name==='Prehistoric Pulled Raptor').map(x=>x.recipe);if(ids.length){S.stars.cooking=[...new Set([...S.stars.cooking,...ids])];if(S.cross.cooking)S.cross.cooking=S.cross.cooking.filter(r=>!ids.includes(r));S.favV7=1;save()}}
if(prof==='cooking'&&S.stars.cooking&&!S.favV6){const ids=REC.cooking.filter(x=>x.name==='Flank au Poivre').map(x=>x.recipe);S.stars.cooking=[...new Set([...S.stars.cooking,...ids])];if(S.cross.cooking)S.cross.cooking=S.cross.cooking.filter(r=>!ids.includes(r));S.favV6=1;save()}
if(prof==='cooking'&&S.stars.cooking&&!S.favV5){const ids=REC.cooking.filter(x=>FAVC.has(x.name)).map(x=>x.recipe);S.stars.cooking=[...new Set([...S.stars.cooking,...ids])];S.favV5=1;save()}if(S.stars[prof])return;S.stars[prof]=REC[prof].filter(x=>(FAV[prof]||[]).includes(x.name)).map(x=>x.recipe);save()}
// one that fails doesn't take the others with it, and is asked for again at the next check. Returns the professions still without recipes
const noRecipes=()=>Object.keys(PROFS).filter(p=>!REC[p].length);
async function loadStatic(){
 const recipes=async prof=>{const r=await kept('recipes:'+prof,24*HOUR,()=>getJSON(`${API}/recipes?profession=${prof}`));const seen=new Set();REC[prof]=r.recipes.filter(x=>x.product&&!seen.has(x.recipe)&&seen.add(x.recipe));if(prof==='enchanting')RECX[prof]=r.recipes.filter(x=>!x.product&&!seen.has(x.recipe)&&seen.add(x.recipe));initStars(prof)};
 const items=async()=>{if(Object.keys(TKI).length)return;const t=await kept('items',24*HOUR,()=>getJSON(`${TK}/api/recipes`));TKI=t.items||{};TKV=t.vendor||{}};
 await Promise.allSettled([...noRecipes().map(recipes),items()]);return noRecipes()}
// Blackwater's listings, for the prices beside your own and for Flips: asked for once a refresh
let bwAsked=null;
const bwItems=()=>bwAsked=bwAsked||getJSON(`${API}/items?region=${S.region}&set=${meta.set}&faction=neutral`).catch(e=>{bwAsked=null;throw e});
// one refresh at a time: asking again during one (changing realm, say) runs another straight after
let loading=null,loadAgain=false;
function load(){if(loading){loadAgain=true;return loading}
 loading=(async()=>{do{loadAgain=false;await loadOnce()}while(loadAgain)})().finally(()=>{loading=null});return loading}
let houseWas=null;
async function loadOnce(){visitOk=false;bwAsked=null;
 const hk=[S.region,S.ruleset,S.faction].join();// another auction house: nothing from the last one may be left to fill gaps if a feed is down
 if(houseWas&&houseWas!==hk){P={};PB={};H={};HALL={};HDAYS=[];SINCE=null;T={};WK={};AHS={};FA={};TA={};TB={};flipTs=0;meta={}}houseWas=hk;
 const st=$('status'),er=$('err');st.innerHTML='<span class="dot load"></span>Fetching prices…';er.style.display='none';er.textContent='';const warn=[],src=[];
 // everything that can be is asked for at once, then used in the order it's needed
 const housesP=early(kept('houses:'+S.region,0,()=>getJSON(`${API}/houses?region=${S.region}`))),ahlP=S.faction==='neutral'?null:early(ahlTable());let tkP=null;
 const askTk=house=>early(getJSON(`${TK}/api/m/${S.region}-2-${house}`));
 const gone=await loadStatic();if(gone.length)warn.push((gone.length===Object.keys(PROFS).length?'Recipes':'Recipes for '+gone.map(p=>PROFS[p].label).join(', '))+' didn\'t load. '+triedAgain());
 const want=new Set([DEEPROCK,REFINED]);for(const p in REC)for(const x of [...REC[p],...(RECX[p]||[])]){if(x.product)want.add(x.product);x.reagents.forEach(r=>want.add(r[0]));(x.taught_by||[]).forEach(t=>want.add(t))}
 try{
  // always asked for, but the kept copy still says which house is which if Umbral is down
  const hs=await housesP;const set=hs.sets.find(s=>s.ruleset===S.ruleset&&!s.empty);if(!set)throw new Error('no '+S.ruleset+' house');
  meta={set:set.set,house:set.houses[S.faction],label:set.label,umHouse:set.scanned&&set.scanned[S.faction]?set.scanned[S.faction]*1000:null};
  const itP=early(getJSON(`${API}/items?region=${S.region}&set=${set.set}&faction=${S.faction}`)),useBW=S.useBW&&S.faction!=='neutral';if(useBW)early(bwItems());tkP=askTk(meta.house);
  // 5 MB, and it only gains one entry a day: keep the last 30 days of each item, for up to 6 hours of the same day
  const histP=early(kept(`history:${S.region}:${meta.house}`,6*HOUR,async()=>{const got=await getJSON(`${API}/history?region=${S.region}&house=${meta.house}`),all=got.items||{},items={};for(const id in all)items[id]=all[id].slice(-30);return{items,days:(got.days||[]).slice(-30)}},new Date(Date.now()).toISOString().slice(0,10)+' 30 days'));
  const it=await itP;const f=it.fields,ix=k=>f.indexOf(k);P={};
  FA={};for(const r of it.rows){if(!r[ix('bkey')])FA[r[0]]={n:r[ix('name')],q:r[ix('q')],icon:r[ix('icon')],minp:r[ix('minp')],mkt:r[ix('mkt')],med:r[ix('med')],qty:r[ix('qty')],spd:r[ix('sold_per_day')],cls:r[ix('cls')]}}
  meta.bwHouse=set.houses.neutral;
  for(const r of it.rows){const id=r[0];if(!want.has(id))continue;if(P[id]&&r[ix('bkey')])continue;P[id]={n:r[ix('name')],q:r[ix('q')],icon:r[ix('icon')],minp:r[ix('minp')],mkt:r[ix('mkt')],med:r[ix('med')],qty:r[ix('qty')],spd:r[ix('sold_per_day')]}}
  meta.ts=(it.scanned||it.ts)*1000;src.push('Umbral');
  PB={};if(useBW){try{const bw=await bwItems();const bf=bw.fields,bx=k=>bf.indexOf(k);for(const r of bw.rows){const id=r[0];if(!want.has(id))continue;if(PB[id]&&r[bx('bkey')])continue;PB[id]={minp:r[bx('minp')],mkt:r[bx('mkt')],med:r[bx('med')],qty:r[bx('qty')]}}src.push('Blackwater')}catch(e){warn.push('Blackwater prices unavailable')}}
  try{const h=await histP;HALL=h.items||{};HDAYS=(h.days||[]).map(t=>t*1000);H={};for(const id of want)if(h.items[id])H[id]=h.items[id]}catch(e){warn.push('7-day history unavailable')}
 }catch(e){warn.push('Umbral Market: '+e.message);P={}}
 meta.tkOff=null;meta.umTs=src.includes('Umbral')?meta.ts:null;
 try{const house=meta.house||({eu:{pvp:{alliance:110,horde:113,neutral:116}}}[S.region]?.[S.ruleset]?.[S.faction]);
  if(house){const m=await(tkP||askTk(house));const fi=m.f,g=n=>fi.indexOf(n);
   // a house tk.gg has watched for under 24 hours: scaled up to a day
   const aDay=(o,k)=>{const v=g(k)>=0?o[g(k)]:null,h=o[g('flowHours')];return v!=null&&h>0&&h<24?v*24/h:v};TA={};for(const x of m.items)TA[x.id]={name:x.name,q:x.q,listed:x.o[g('listed')],exp:x.o[g('expired24')]||0,sell:x.sell||0,near:x.o[g('depth5')],ask:x.o[g('ask')],next:g('ask2')>=0?x.o[g('ask2')]:null,median:x.o[g('median')],vol:aDay(x.o,'vol24'),sure:aDay(x.o,'sure24')};
   T={};for(const x of m.items)if(want.has(x.id))T[x.id]={ask:x.o[g('ask')],median:x.o[g('median')],vol:aDay(x.o,'vol24'),sure:aDay(x.o,'sure24')};
   meta.tkTs=m.t;
   if(!Object.keys(P).length){for(const id in T)P[id]={minp:T[id].ask,mkt:T[id].ask,med:T[id].median,qty:TA[id].listed??null,spd:null};
    FA={};for(const id in TA){const x=TA[id];FA[id]={n:x.name,q:QS[String(x.q).toUpperCase()]??1,minp:x.ask,mkt:x.ask,med:x.median,qty:x.listed??null,spd:null}}meta.ts=m.t;meta.fresh='tk.gg'}
   else if(m.t&&meta.ts&&m.t>meta.ts+60000){// tk.gg has a newer Blizzard scan than Umbral: use its lowest buyouts and medians
    const fix=(dst,src)=>{for(const id in src){const d=dst[id],s=src[id];if(!d||!s||!s.ask)continue;d.minp=s.ask;if(s.median)d.med=s.median;if(d.mkt!=null){if(d.mkt<s.ask)d.mkt=s.ask;if(s.median&&d.mkt>s.median)d.mkt=s.median}}};
    fix(P,T);fix(FA,TA);meta.ts=m.t;meta.fresh='tk.gg'}
   else meta.fresh='Umbral';
   src.push('tk.gg')}
 }catch(e){meta.tkOff=e.message||'no answer'}
 // AHledger: player-uploaded in-game scans (often newer than Blizzard's hourly data); own faction house only
 meta.ahlTs=null;meta.ahlOff=null;
 if(S.faction!=='neutral'&&Object.keys(P).length){try{
  const txt=await(ahlP||ahlTable());const L=txt.split('\n');const hd=L[0].split('|');
  const ts=(+hd[2])*1000;meta.ahlTs=ts;src.push('AHledger');ahlSales(L);
  if(ts>(meta.ts||0)+60000){
   const apply=(dst,id,mn,md,q)=>{const d=dst[id];if(!d)return;d.minp=mn;if(md)d.med=md;if(q!=null)d.qty=q;if(d.mkt!=null){if(d.mkt<mn)d.mkt=mn;if(md&&d.mkt>md)d.mkt=md}};
   for(let i=1;i<L.length;i++){const f=L[i].split(':');if(f.length<4)continue;const id=+f[0],md=+f[1],mn=+f[2],q=+f[3];if(!mn)continue;apply(P,id,mn,md,q);apply(FA,id,mn,md,q)}
   meta.ts=ts;meta.fresh='AHledger'}
 }catch(e){meta.ahlOff=e.message||'no answer'}}
 // how many sit near the lowest price and what comes next, where tk.gg saw the same lowest price
 for(const all of [P,FA])for(const id in all){const d=all[id],t=TA[id],same=t&&t.ask>0&&Math.abs(t.ask-d.minp)<=d.minp*.05;d.near=same?t.near??null:null;d.next=same?t.next??null:null}
 if(meta.tkOff)warn.push(!Object.keys(P).length?'tk.gg: '+meta.tkOff:Object.keys(AHS).length&&!Object.keys(TA).length?"tk.gg isn't answering, so sales of busy items are estimated from AHledger. Slower ones say \"region avg\", which is usually too low. Auctions a vendor pays more for are missing until it's back. "+triedAgain()
  :"tk.gg isn't answering, so the desk can't see what your auction house sells. Prices still work from the other feeds. "
  +(Object.keys(TA).length?'Sales are from the last time it answered. ':'Where sales say "region avg", profit a day is usually too low, and so is Today\'s plan. Auctions a vendor pays more for are missing until it\'s back. ')+triedAgain());
 if(!Object.keys(P).length){st.innerHTML='<span class="dot err"></span>Couldn\'t load prices';er.textContent='No price source answered. '+warn.join(' · ')+'. Check your connection, then press Refresh prices to try again.';er.style.display='block';renderAll();return}
 const ago=meta.ts?Math.max(0,Math.round((Date.now()-meta.ts)/60000)):null,stale=ago!=null&&ago>90;const hm=t=>t?new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'?';
 const fresh=` · <span title="Umbral scan ${hm(meta.umTs)} · tk.gg scan ${hm(meta.tkTs)} · AHledger scan ${hm(meta.ahlTs)}">freshest: <b>${esc(meta.fresh||'Umbral')}</b> (${hm(meta.ts)})</span>`;
 st.innerHTML=`<span class="dot ${stale?'load':'ok'}"></span>${stale?'<b class="w">Prices are '+ago+' min old</b> · ':''}${esc(S.region.toUpperCase())} ${esc(meta.label||S.ruleset)} ${S.faction==='neutral'?'Blackwater':S.faction[0].toUpperCase()+S.faction.slice(1)} · last scan <b>${meta.ts?new Date(meta.ts).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'?'}</b>${ago!=null?` (${ago} min ago)`:''}${meta.tkOff?` · <span class="w" title="tk.gg didn't answer (${esc(meta.tkOff)}). ${triedAgain()}">tk.gg offline</span>`:''} <details class="feeds"><summary>Where from?</summary>${esc(src.join(' + '))}${fresh}${meta.ahlOff?` · <span class="w" title="AHledger didn't answer (${esc(meta.ahlOff)}). Prices still work from the other feeds. ${S.auto?'It is checked again every 2 minutes.':'Press Refresh prices to try again.'}">AHledger offline, using ${esc(src.filter(x=>x!=='Blackwater').join(' + '))}</span>`:''}</details>`;
 if(warn.length){er.textContent=warn.join(' · ');er.style.display='block'}
 try{if(ws&&ws.readyState===1&&houseKey())ws.send(JSON.stringify({type:'sub',key:houseKey()}))}catch(e){}
 visitOk=src.includes('Umbral');await markVisit();// the backup feeds price things differently, so they'd look like changes
 await keptSales();renderAll();tsmText();loadTsmShare();keepWorth();
 if(S.tab==='flips'||S.tab==='home'||flipTs)loadFlips();
 if(S.tab==='home')checkVendorSells(12);
 if(S.tab==='vend'&&S.vview==='sell')checkVendorSells(60);
}

