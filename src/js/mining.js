// ---------- mining: what each ore sells for, where it is, and a loop through each zone's veins ----------
// The loop itself, and the maps, are the ones Herbalism uses (herb-routes.js)
const oreNames=ids=>ids.map(i=>ORES[i]).join(', ').replace(/, ([^,]*)$/,' or $1');
const veinsUpTo=max=>VEINS.map(([id,name,skill,rare,z])=>({id,name,skill,rare,z})).filter(v=>v.skill<=max);
// Veins in one zone, as spots: two veins recorded in the same place are one spot, where either can be up. Rare veins are drawn on the map but don't count:
// they turn up now and then on a commoner one's spot, and nobody records how often
function mineRoute(vs){const key=vs.map(v=>v.name+v.zone+(v.rare?'r':'')+Math.round(herbNet(v.id)||0)).join();if(_loops.has(key))return _loops.get(key);
 const spots=[];vs.forEach((v,i)=>{if(!v.rare)for(const p of v.pts){const s=spots.find(s=>!s.v.includes(i)&&hrDist(s.p,p)<=.6);s?s.v.push(i):spots.push({p,v:[i]})}});
 const stops=herbLoop(spots.map(s=>[...s.p,s.v.reduce((t,i)=>t+Math.max(1,herbNet(vs[i].id)||0),0)/s.v.length])),on=spots.filter(s=>onLoop(s.p,stops)),part=vs.map(()=>0);
 for(const s of on)for(const i of s.v)part[i]+=1/s.v.length;
 const r={stops,n:on.length,total:spots.length,mix:vs.map((v,i)=>({on:v.pts.filter(p=>onLoop(p,stops)).length,share:on.length?part[i]/on.length:0}))};
 if(_loops.size>200)_loops.clear();_loops.set(key,r);return r}
// Ore from one vein, all its hits together: guides say 2 to 4, and no exact count is recorded
const OREPER=3;
const inZone=(vs,z)=>vs.filter(v=>v.z[z]).map(v=>({...v,zone:z,pts:v.z[z]}));
function mineRoutes(max){const vs=veinsUpTo(max),hr=Math.max(0,+S.mineNodes||0),out=[];
 for(const z in MINEZ){const hs=inZone(vs,z);if(!hs.some(v=>!v.rare))continue;const route=mineRoute(hs),mix=hs.map((v,i)=>({v,...route.mix[i]})),ore={};
  for(const m of mix)if(m.share)ore[m.v.id]=(ore[m.v.id]||0)+m.share;
  const priced=Object.keys(ore).some(id=>herbNet(+id)!=null),sum=f=>priced?Object.entries(ore).reduce((t,[id,s])=>{const net=herbNet(+id);return t+(net==null?0:f(+id,s,net))},0):null;
  out.push({key:z,z,name:MINEZ[z],hs,route,mix,n:route.n,total:route.total,skill:Math.max(...hs.map(v=>v.skill)),worth:sum((id,s,net)=>s*net),gph:hr?sum((id,s,net)=>sellHour(id,hr*OREPER*s,net)):null})}
 return out}
// an ore's veins in the zone with most of them
function oreBest(id,max=300){const vs=veinsUpTo(max).filter(v=>v.id===id).map(v=>({...v,rare:0})),n={};for(const v of vs)for(const z in v.z)n[z]=(n[z]||0)+v.z[z].length;
 const top=Object.keys(n).sort((a,b)=>n[b]-n[a]);return{skill:Math.min(...vs.map(v=>v.skill)),z:top[0],zones:top,spots:n[top[0]],hs:inZone(vs,top[0])}}
// where to mine an item: its best zone, or the ores it comes with
function oreWhere(id){const x=OREX.find(x=>x[0]===id);if(ORES[id]){const b=oreBest(id);return{name:ORES[id],text:MINEZ[b.z],skill:b.skill}}return x?{name:x[1],text:'with '+oreNames(x[4]),skill:x[2]}:null}
function oreRows(max=300){const own=Object.keys(ORES).map(Number).filter(id=>VEINS.some(v=>v[0]===id&&v[2]<=max)).map(id=>{const b=oreBest(id,max);return{id,name:ORES[id],...b,zone:MINEZ[b.z]}});
 return [...own,...OREX.filter(x=>x[2]<=max).map(([id,name,skill,how,from])=>({id,name,skill,how,from,zone:'With '+oreNames(from),spots:null}))].map(r=>{const price=farmPrice(r.id),a7=avg7All(r.id),sold=soldDay(r.id),net=herbNet(r.id);
  return{...r,price,pct:price&&a7?(price-a7)/a7:null,sold,day:net==null?null:net*sold*shareOf(r.id)}})}
const mineOpen=new Set(),mrOpen=new Set(),mineMax=()=>+S.mineSkill>0?+S.mineSkill:300;
const mineSorted=(rows,{k,d})=>rows.sort((a,b)=>k==='name'||k==='zone'?d*a[k].localeCompare(b[k]):d*((a[k]??-1e15)-(b[k]??-1e15)));
const mineMap=(hs,z,route)=>`<div class="farmmap">${herbMap(hs,z,route,MINEZ[z],'mining')}<p class="m" style="font-size:12px;margin:4px 0 0">${herbKey(hs)}${hs.some(v=>v.rare)?'. Rings are rare veins that sometimes take a spot.':''}</p></div>`;
function renderMine(){const view=S.mineTab==='routes'?'routes':'ores',q=(S.mineQ||'').toLowerCase().trim();document.querySelectorAll('#mineView button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===view));$('mineList').hidden=view!=='ores';$('mineRoutes').hidden=$('mineHrL').hidden=view!=='routes';
 if(view==='routes')return renderMineRoutes(q);
 const s=S.mineSort||{k:'price',d:-1},rows=mineSorted(oreRows(mineMax()).filter(r=>!q||(r.name+' '+r.zone+' '+(r.zones||[]).map(z=>MINEZ[z]).join(' ')).toLowerCase().includes(q)),s);
 $('mineT').querySelector('tbody').innerHTML=rows.map(r=>{const o=mineOpen.has(r.id);
  return `<tr class="farmrow" data-m="${r.id}" style="cursor:pointer"><td><div class="nm"><span class="caret">${o?'▾':'▸'}</span>${icon(r.id)}<div>${link(r.id,r.name)}</div></div></td><td><b>${coin(r.price)}</b></td><td>${pct(r.pct)}</td><td>${r.skill}</td><td class="src">${esc(r.zone)}${r.how?`<small class="m" style="display:block">${esc(r.how)}</small>`:''}</td><td>${r.spots??'<span class="m">–</span>'}</td><td>${few(r.sold)}${regionMark(r.id)}</td><td>${coin(r.day)}</td></tr>`
  +(o?`<tr class="det"><td colspan="8">${r.from?`<p style="margin:4px 0">${esc(r.name)} has no veins of its own. You get it (${esc(r.how)}) when you mine:</p><div class="chips">${r.from.map(i=>{const w=oreWhere(i);return `<span class="chip" data-tt="${i}">${esc(w.name)} · ${esc(w.text)} · skill ${w.skill}</span>`}).join('')}</div>`
   :`<div style="max-width:620px">${mineMap(r.hs,r.z,mineRoute(r.hs))}<p class="m" style="font-size:12px;margin:4px 0 0">Every spawn point recorded in ${esc(r.zone)}, the zone with the most, and a loop past the best of them. Only some are up at once.${r.zones.length>1?` Also in ${r.zones.slice(1,6).map(z=>`${esc(MINEZ[z])} (${VEINS.reduce((t,v)=>t+(v[0]===r.id&&v[2]<=mineMax()&&v[4][z]?v[4][z].length:0),0)})`).join(', ')}${r.zones.length>6?` and ${r.zones.length-6} more`:''}.`:''}</p></div>`}</td></tr>`:'')}).join('')||'<tr><td colspan="8" class="more">Nothing matches.</td></tr>';
 const m=sortMark($('mineT'),s.k,s.d,'tbody tr.farmrow');$('hintMine').innerHTML=`${rows.length} ores and stones · sorted by <b>${esc(m.name)}</b> (${s.d<0?'highest':'lowest'} first)`}
function renderMineRoutes(q){const s=S.mrSort||{k:'worth',d:-1},rs=mineSorted(mineRoutes(mineMax()).filter(r=>!q||(r.name+' '+r.hs.map(v=>v.name+' '+ORES[v.id]).join(' ')).toLowerCase().includes(q)),s);
 $('mrT').querySelector('tbody').innerHTML=rs.map(r=>{const o=mrOpen.has(r.key);
  return `<tr class="farmrow" data-mr="${r.key}" style="cursor:pointer"><td><div class="nm"><span class="caret">${o?'▾':'▸'}</span><div><b>${esc(r.name)}</b><small>${r.hs.map(v=>`${esc(v.name)} (${v.skill})`).join(', ')}</small></div></div></td><td><b>${coin(r.worth)}</b></td><td>${r.gph==null?'<span class="m">–</span>':coin(r.gph)}</td><td>${r.skill}</td><td>${r.n} <span class="m">of ${r.total}</span></td></tr>`
  +(o?`<tr class="det"><td colspan="5"><div class="farmdet hroute">${mineMap(r.hs,r.z,r.route)}<div><h4>On this route</h4><table class="mini"><thead><tr><th>Vein</th><th>Skill</th><th>Spawn points passed</th><th>Ore price</th></tr></thead><tbody>${r.mix.map((m,i)=>`<tr><td><div class="nm">${herbDot(m.v,i)}${icon(m.v.id,1)}<div>${link(m.v.id,m.v.name)}${m.v.rare?'<small class="m" style="display:block">rare, not counted in the worth</small>':''}</div></div></td><td>${m.v.skill}</td><td>${m.on} <span class="m">of ${m.v.pts.length}</span></td><td>${coin(farmPrice(m.v.id))}</td></tr>`).join('')}</tbody></table><p class="m" style="font-size:12px">A loop, so go either way round and keep going. Lines are straight: go around hills, water and enemy towns. Many veins are inside caves, so check any you pass.</p></div></div></td></tr>`:'')}).join('')||'<tr><td colspan="5" class="more">No routes match.</td></tr>';
 const m=sortMark($('mrT'),s.k,s.d,'tbody tr.farmrow');$('hintMine').innerHTML=`${rs.length} routes · sorted by <b>${esc(m.name)}</b> (${s.d<0?'highest':'lowest'} first)`}
{for(const k of ['mineQ','mineSkill','mineNodes']){$(k).value=S[k]??'';$(k).addEventListener('input',e=>{S[k]=e.target.value;save();renderMine()})}
 $('mineView').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.mineTab=b.dataset.v;save();renderMine()});
 for(const [t,sk,def,attr,opened] of [['mineT','mineSort','price','m',mineOpen],['mrT','mrSort','worth','mr',mrOpen]]){
  $(t).querySelector('thead').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;const s=S[sk]||{k:def,d:-1};S[sk]={k,d:s.k===k?-s.d:['name','zone','skill'].includes(k)?1:-1};save();renderMine()});
  $(t).querySelector('tbody').addEventListener('click',e=>{if(e.target.closest('a'))return;const tr=e.target.closest(`[data-${attr}]`);if(!tr)return;const id=attr==='m'?+tr.dataset.m:tr.dataset.mr;opened.has(id)?opened.delete(id):opened.add(id);renderMine()})}}
