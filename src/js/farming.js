const FARM_SKIN={};for(const part of SKIN_RAW.split(';')){const [id,rest]=part.split(':');const t=rest.split(',').map(kv=>kv.split('=').map(Number)).filter(([i])=>SKIN_ITEMS[i]);if(t.length)FARM_SKIN[id]=t}
for(const a of FARM){const tot=a.mobs.reduce((s,m)=>s+m.n,0)||1;const acc={};let sf=0;for(const m of a.mobs){const t=FARM_SKIN[m.id];if(!t)continue;const w=m.n/tot;sf+=w;for(const [i,c] of t)acc[i]=(acc[i]||0)+c*w}
 a.sf=sf;a.skin=Object.entries(acc).map(([i,c])=>({id:+i,name:SKIN_ITEMS[i][0],q:SKIN_ITEMS[i][1],cs:7,pct:+c.toFixed(2),st:1,skin:true})).sort((x,y)=>y.pct-x.pct)}
const FARM_GEN=new Set(['Green','Marsh','Storm','Elder','Young','Giant','Murk','Thunderhead']);
const plural=w=>/(Wolf|Elf|f)$/.test(w)?w.replace(/f$/,'ves'):/[^aeiou]y$/.test(w)?w.slice(0,-1)+'ies':/(s|x|ch|sh)$/.test(w)?w+'es':w+'s';
function farmTitle(a){if(a.mobs.length===1&&/^Child of /.test(a.mobs[0].name))return a.mobs[0].name.replace(/^Child/,'Children');if(a.mobs.length===1){const ws=a.mobs[0].name.split(' ');ws[ws.length-1]=plural(ws[ws.length-1]);return ws.join(' ')}
 const first=a.mobs.map(m=>m.name.split(' ')[0]);if(first.every(w=>w===first[0])&&!FARM_GEN.has(first[0]))return first[0]+' camp';
 return a.mobs.slice(0,2).map(m=>m.name).join(' & ')+(a.mobs.length>2?' +'+(a.mobs.length-2):'')}
const farmOpen=new Set();
function farmPrice(id){const p=FA[id]||P[id];if(!p)return null;const v=p[S.basis]>0?p[S.basis]:p.minp>0?p.minp:null;return v}
const farmSell=id=>FA[id]||P[id]?sellAt(id,FA[id]||P[id]):null; // what you'd list it at
function farmLevel(a){let s=0,n=0;for(const m of a.mobs){s+=(m.min+m.max)/2*m.n;n+=m.n}return n?s/n:0}
function farmKph(a){const o=+S.fkph;if(o>0)return o;const L=farmLevel(a);return L<=42?120:L<=47?105:L<=52?90:L<=56?75:60}
const farmReag=d=>d.cs===7||d.cs===5||reagSet().has(d.id);
function skinSec(){const v=S.skinSec;return v===''||v==null||isNaN(+v)||+v<0?3:+v}
function farmCalc(sk=!!S.farmSkin,only=!!S.farmReag){const cut=Math.max(0,+S.cut||0)/100,ss=skinSec();
 return FARM.map(a=>{const skinOn=sk&&a.sf>0;const kph0=farmKph(a),kph=skinOn?Math.max(1,Math.round(3600/(3600/kph0+ss*a.sf))):kph0;const drops=(skinOn?a.drops.concat(a.skin):a.drops).map(d=>{const pr=farmSell(d.id);const per=d.pct/100*d.st;const net=pr==null?0:Math.max(0,pr*(1-cut)-depLoss(d.id)),ph=per*kph,g=net?sellHour(d.id,ph,net):0;return{...d,reag:farmReag(d),price:pr,per,ph,gph:g,val:g/kph,over:g<ph*net*.98,spd:FA[d.id]||P[d.id]||TA[d.id]?soldDay(d.id):null}}).filter(d=>!only||d.reag).sort((x,y)=>y.val-x.val||y.pct-x.pct);
  const vk=drops.reduce((s,d)=>s+d.val,0),lv=a.mobs.reduce((o,m)=>[Math.min(o[0],m.min),Math.max(o[1],m.max)],[99,0]);
  return{...a,title:farmTitle(a),zone:FARMZ[a.z],nm:a.mobs.length,drops,vk,kph,kph0,skinOn,gph:vk*kph,steady:drops.reduce((s,d)=>s+(d.ph>=1?d.gph:0),0),lmin:lv[0],lmax:lv[1],lavg:farmLevel(a)}})}
// icons for items with no AH listing: look them up on Wowhead's tooltip service, one at a time, only for areas you open
const icoBusy=new Set();
async function farmIcons(){const need=[...new Set([...document.querySelectorAll('#farmT span.ico[data-tt]')].map(e=>+e.dataset.tt))].filter(id=>ICO[id]===undefined&&!icoBusy.has(id));
 for(const id of need){icoBusy.add(id);try{const w=await getJSON(`https://nether.wowhead.com/forever/tooltip/item/${id}`);ICO[id]=w.icon||'';if(w.tooltip&&!TT[id])TT[id]={wh:cleanWH(w.tooltip)}}catch(e){ICO[id]=''}
  try{localStorage.setItem('jikkyicons',JSON.stringify(ICO))}catch(e){}
  if(ICO[id])document.querySelectorAll(`#farmT span.ico[data-tt="${id}"]`).forEach(el=>{el.outerHTML=icon(id,el.classList.contains('sm'))});
  await new Promise(r=>setTimeout(r,250))}}
// shown with an area whose mobs have no published drops
const bareNote=a=>FARM[a.i].drops.length?'':'<p class="w" style="font-size:12px">Only skins are counted here. Nobody has published what else these mobs drop, so expect a bit more than this.</p>';
const areaMap=a=>`<div class="farmmap"><div class="mapbox"><img src="https://wow.zamimg.com/images/wow/classicplus/maps/enus/zoom/${a.z}.jpg" alt="Map of ${esc(a.zone)}" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('nomap')">${a.pts.map(p=>`<i style="left:${p[0]}%;top:${p[1]}%"></i>`).join('')}<b class="ctr" style="left:${a.cx}%;top:${a.cy}%"></b></div>
    <div class="m" style="font-size:12px;margin-top:4px">${esc(a.zone)} · spawn points around ${a.cx}, ${a.cy} · <a href="https://www.wowhead.com/forever/zone=${a.z}" target="_blank" rel="noopener">zone on Wowhead</a></div></div>`;
function renderFarm(){if(!$('farmT'))return;const q=(S.farmQ||'').toLowerCase().trim(),zf=S.farmZ||'';
 let rows=farmCalc().filter(a=>(!zf||String(a.z)===zf)&&(!q||(a.title+' '+a.zone+' '+a.mobs.map(m=>m.name).join(' ')+' '+a.drops.map(d=>d.name).join(' ')).toLowerCase().includes(q)));
 const {k,d}=S.farmSort||{k:'steady',d:-1};
 rows.sort((x,y)=>{if(k==='title'||k==='zone')return d*String(x[k]).localeCompare(String(y[k]));return d*((x[k]??-1e15)-(y[k]??-1e15))});
 const qn=['qc0','qc1','qc2','qc3','qc4','qc5'];
 const dlink=(id,n,q)=>`<a class="qa${q}" data-tt="${id}" href="https://www.wowhead.com/forever/item=${id}" target="_blank" rel="noopener">${esc(n)}</a>`;
 const tb=$('farmT').querySelector('tbody');
 tb.innerHTML=rows.map(a=>{const top=a.drops.filter(x=>x.val>0).slice(0,3);const open=farmOpen.has(a.i);
  return `<tr class="farmrow${open?' open':''}" data-fi="${a.i}" style="cursor:pointer"><td><div class="nm"><span class="caret">${open?'▾':'▸'}</span><div><b>${esc(a.title)}</b><small>${esc(a.zone)} · around ${a.cx}, ${a.cy}${FARM_PARTIAL[a.z]?' · <span class="w">zone only partly covered</span>':''}</small></div></div></td>
  <td>${a.lmin===a.lmax?a.lmin:a.lmin+'–'+a.lmax}</td><td>${a.mobs.length}</td><td>${a.spawns}</td>
  <td class="src" style="max-width:340px">${top.map(x=>`<span class="chip${x.reag?' up':''}" data-tt="${x.id}">${esc(x.name)}${x.skin?' (skinned)':''} ${x.pct<1?x.pct.toFixed(2):x.pct.toFixed(0)}%</span>`).join(' ')||'<span class="m">nothing priced</span>'}</td>
  <td>${coin(a.vk)}</td><td>${a.kph}${+S.fkph>0?'':' <small class="m">auto</small>'}${a.skinOn?` <small class="m" title="${a.kph0} kills an hour without stopping to skin">skinning</small>`:''}</td><td><b>${coin(a.steady)}</b></td><td>${coin(a.gph)}</td></tr>`
  +(open?`<tr class="det"><td colspan="9"><div class="farmdet">
   ${areaMap(a)}
   <div><h4>Mobs here</h4><table class="mini"><thead><tr><th>Mob</th><th>Level</th><th>Spawns</th></tr></thead><tbody>${a.mobs.map(m=>`<tr><td><a href="https://www.wowhead.com/forever/npc=${m.id}" target="_blank" rel="noopener">${esc(m.name)}</a></td><td>${m.min===m.max?m.min:m.min+'–'+m.max}</td><td>${m.n}</td></tr>`).join('')}</tbody></table>
    <p class="m" style="font-size:12px">Click a mob for its full loot table and map on Wowhead.</p></div>
   <div><h4>Notable drops</h4><table class="mini"><thead><tr><th>Item</th><th title="Chance per kill, averaged over the mobs here by how many spawn">Drop / kill</th><th title="Expected number per hour at the kills/hour shown">Per hour</th><th>Price</th><th title="Price after the AH cut × drop chance × stack, counting only as many as you could sell">Value / kill</th><th title="Sold per day on your AH">Sold / day</th></tr></thead>
    <tbody>${a.drops.map(x=>`<tr><td><div class="nm">${icon(x.id,1)}<div>${dlink(x.id,x.name,x.q)}${x.skin?`<small class="m">Skinned${a.sf<0.999?` · ${Math.round(a.sf*100)}% of the mobs here are skinnable`:''}</small>`:''}${x.reag&&!x.skin?`<small class="m">Crafting reagent${usedBy(x.id)?' · '+esc(usedBy(x.id).replace('Used in ','used in ')):''}</small>`:''}</div></div></td><td>${x.pct<1?x.pct.toFixed(2):x.pct.toFixed(1)}%${x.st>1?` <small class="m">×${x.st}</small>`:''}</td><td>${(x.per*a.kph)<1?(x.per*a.kph).toFixed(1):Math.round(x.per*a.kph)}</td><td>${x.price==null?'<span class="m">not listed</span>':coin(x.price)+spikeText(x.id,FA[x.id])}</td><td>${x.val?coin(x.val):'<span class="m">–</span>'}${x.over?'<small class="w" style="display:block" title="More drop than your share of a day\'s sales; the rest is counted at its vendor price">more than sells</small>':''}</td><td>${x.spd!=null?Math.round(x.spd).toLocaleString('en-GB')+soldMark(x.id):'–'}</td></tr>`).join('')||'<tr><td colspan="6" class="m">No notable drops recorded.</td></tr>'}</tbody></table>${bareNote(a)}</div>
  </div></td></tr>`:'')}).join('')||'<tr><td colspan="9" class="more">No areas match.</td></tr>';
 const {idx,name:sortedBy}=sortMark($('farmT'),k,d,'tbody tr.farmrow');
 farmIcons();
 $('hintFarm').innerHTML=`${rows.length} areas · sorted by <b>${esc(sortedBy)}</b> (${d<0?'highest':'lowest'} first)`;
}
{const zs=$('farmZ');zs.innerHTML='<option value="">All zones</option>'+Object.entries(FARMZ).sort((a,b)=>a[1].localeCompare(b[1])).map(([z,n])=>`<option value="${z}">${esc(n)}${FARM_PARTIAL[z]?' (partial)':''}</option>`).join('');zs.value=S.farmZ||'';
 zs.addEventListener('change',()=>{S.farmZ=zs.value;save();renderFarm()});
 const fq=$('farmQ');fq.value=S.farmQ||'';fq.addEventListener('input',()=>{S.farmQ=fq.value;save();renderFarm()});
 const fs=$('farmSkin');fs.checked=!!S.farmSkin;fs.addEventListener('change',()=>{S.farmSkin=fs.checked;save();renderFarm()});
 const sks=$('skinSec');sks.value=S.skinSec??'';sks.addEventListener('input',()=>{S.skinSec=sks.value;save();renderFarm()});
 const fr=$('farmReag');fr.checked=!!S.farmReag;fr.addEventListener('change',()=>{S.farmReag=fr.checked;save();renderFarm()});
 const kp=$('fkph');kp.value=S.fkph||'';kp.addEventListener('input',()=>{S.fkph=kp.value;save();renderFarm()});
 $('farmT').querySelector('thead').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;const s=S.farmSort||{k:'steady',d:-1};S.farmSort={k,d:s.k===k?-s.d:(k==='title'||k==='zone'||k==='lmin'?1:-1)};save();renderFarm()});
 $('farmT').querySelector('tbody').addEventListener('click',e=>{if(e.target.closest('a'))return;const tr=e.target.closest('tr.farmrow');if(!tr)return;const i=+tr.dataset.fi;farmOpen.has(i)?farmOpen.delete(i):farmOpen.add(i);renderFarm()});}

