// ---------- herbs ----------
const herbNames=ids=>{const n=ids.map(i=>HERBS.find(h=>h[0]===i)[1]);return n.length>4?`${n.slice(0,3).join(', ')} and ${n.length-3} more`:n.join(n.length===2?' or ':', ')};
// where to pick an item: its best zone, or the herbs it comes with
function herbWhere(id){const h=HERBS.find(x=>x[0]===id),x=HERBX.find(x=>x[0]===id);return h?{name:h[1],text:HERBZ[h[3]],skill:h[2]}:x?{name:x[1],text:'with '+herbNames(x[4]),skill:x[2]}:null}
// what one sells for after the cut and lost deposits
function herbNet(id){const p=farmSell(id);return p==null?null:Math.max(0,p*(1-Math.max(0,+S.cut||0)/100)-depLoss(id))}
function herbRows(need){
 return [...HERBS,...HERBX.map(([id,name,skill,how,from])=>[id,name,skill,null,[],how,from])].map(([id,name,skill,z,pts,how,from])=>{const price=farmPrice(id),a7=avg7All(id),sold=soldDay(id),net=herbNet(id);
  return{id,name,skill,z,how,from,zone:z?HERBZ[z]:'With '+herbNames(from),pts,spots:z?pts.length:null,price,pct:price&&a7?(price-a7)/a7:null,sold,day:net==null?null:net*sold*shareOf(id),need:need[id]||0}})}
const herbOpen=new Set();
function renderHerb(){const view=S.herbTab==='routes'?'routes':'herbs';document.querySelectorAll('#herbView button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===view));$('herbList').hidden=view!=='herbs';$('herbRoutes').hidden=$('herbHrL').hidden=view!=='routes';
 const q=(S.herbQ||'').toLowerCase().trim(),max=+S.herbSkill>0?+S.herbSkill:300,{k,d}=S.herbSort||{k:'price',d:-1};
 if(view==='routes')return renderHerbRoutes(herbRows({}).filter(r=>r.skill<=max),q);
 const rows=herbRows(levelPlan('alchemy').mats).filter(r=>r.skill<=max&&(!q||(r.name+' '+r.zone).toLowerCase().includes(q))).sort((a,b)=>k==='name'||k==='zone'?d*a[k].localeCompare(b[k]):d*((a[k]??-1e15)-(b[k]??-1e15)));
 $('herbT').querySelector('tbody').innerHTML=rows.map(r=>{const o=herbOpen.has(r.id);
  return `<tr class="farmrow" data-h="${r.id}" style="cursor:pointer"><td><div class="nm"><span class="caret">${o?'▾':'▸'}</span>${icon(r.id)}<div>${link(r.id,r.name)}</div></div></td><td><b>${coin(r.price)}</b></td><td>${pct(r.pct)}</td><td>${r.skill}</td><td class="src">${esc(r.zone)}${r.how?`<small class="m" style="display:block">${esc(r.how)}</small>`:''}</td><td>${r.spots??'<span class="m">–</span>'}</td><td>${few(r.sold)}${regionMark(r.id)}</td><td>${coin(r.day)}</td><td>${r.need?few(r.need):'<span class="m">–</span>'}</td></tr>`
  +(o?`<tr class="det"><td colspan="9">${r.from?`<p style="margin:4px 0">${esc(r.name)} has no nodes of its own. You get it as a bonus (${esc(r.how)}) when you pick:</p><div class="chips">${r.from.map(i=>HERBS.find(h=>h[0]===i)).map(h=>`<span class="chip" data-tt="${h[0]}">${esc(h[1])} · ${esc(HERBZ[h[3]])} · skill ${h[2]}</span>`).join('')}</div>`:`<div class="farmmap" style="max-width:620px">${herbMap([r],r.z,herbRoute([r]))}<p class="m" style="font-size:12px;margin:4px 0 0">${herbKey([r])}. Every spawn point recorded in ${esc(r.zone)}, the zone with the most, and a loop past the best of them. Only some are up at once.</p></div>`}</td></tr>`:'')}).join('')||'<tr><td colspan="9" class="more">No herbs match.</td></tr>';
 const m=sortMark($('herbT'),k,d,'tbody tr.farmrow');$('hintHerb').innerHTML=`${rows.length} herbs · sorted by <b>${esc(m.name)}</b> (${d<0?'highest':'lowest'} first)`}

// start at full skill and 30 nodes an hour; runs once, so clearing a box or typing your own sticks
if(!S.v6){for(const k of ['herbSkill','mineSkill'])if(!(+S[k]>1))S[k]=300;for(const k of ['herbNodes','mineNodes'])if(S[k]==null)S[k]=30;delete S.herbHr;delete S.mineHr;S.v6=1}
{for(const k of ['herbQ','herbSkill']){$(k).value=S[k]??'';$(k).addEventListener('input',e=>{S[k]=e.target.value;save();renderHerb()})}
 $('herbT').querySelector('thead').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;const s=S.herbSort||{k:'price',d:-1};S.herbSort={k,d:s.k===k?-s.d:['name','zone','skill'].includes(k)?1:-1};save();renderHerb()});
 $('herbT').querySelector('tbody').addEventListener('click',e=>{if(e.target.closest('a'))return;const tr=e.target.closest('[data-h]');if(!tr)return;const id=+tr.dataset.h;herbOpen.has(id)?herbOpen.delete(id):herbOpen.add(id);renderHerb()});}

