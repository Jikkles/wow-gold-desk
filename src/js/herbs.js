// ---------- herbs, and the cheapest way to level Alchemy ----------
const herbNames=ids=>{const n=ids.map(i=>HERBS.find(h=>h[0]===i)[1]);return n.length>4?`${n.slice(0,3).join(', ')} and ${n.length-3} more`:n.join(n.length===2?' or ':', ')};
// where to pick an item: its best zone, or the herbs it comes with
function herbWhere(id){const h=HERBS.find(x=>x[0]===id),x=HERBX.find(x=>x[0]===id);return h?{name:h[1],text:HERBZ[h[3]],skill:h[2]}:x?{name:x[1],text:'with '+herbNames(x[4]),skill:x[2]}:null}
function herbRows(need){const cut=Math.max(0,+S.cut||0)/100;
 return [...HERBS,...HERBX.map(([id,name,skill,how,from])=>[id,name,skill,null,[],how,from])].map(([id,name,skill,z,pts,how,from])=>{const price=farmPrice(id),a7=avg7All(id),sold=soldDay(id),net=price==null?null:Math.max(0,price*(1-cut)-depLoss(id));
  return{id,name,skill,z,how,from,zone:z?HERBZ[z]:'With '+herbNames(from),pts,spots:z?pts.length:null,price,pct:price&&a7?(price-a7)/a7:null,sold,day:net==null?null:net*sold*shareOf(),need:need[id]||0}})}
const herbOpen=new Set();
function renderHerb(){const view=S.herbView||'routes';document.querySelectorAll('#herbView button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===view));
 $('herbRoutes').hidden=view!=='routes';$('herbLevel').hidden=view!=='level';view==='level'?renderLevel():renderRoutes()}
function renderRoutes(){const q=(S.herbQ||'').toLowerCase().trim(),max=+S.herbSkill>0?+S.herbSkill:300,{k,d}=S.herbSort||{k:'price',d:-1};
 const rows=herbRows(levelPlan().mats).filter(r=>r.skill<=max&&(!q||(r.name+' '+r.zone).toLowerCase().includes(q))).sort((a,b)=>k==='name'||k==='zone'?d*a[k].localeCompare(b[k]):d*((a[k]??-1e15)-(b[k]??-1e15)));
 $('herbT').querySelector('tbody').innerHTML=rows.map(r=>{const o=herbOpen.has(r.id);
  return `<tr class="farmrow" data-h="${r.id}" style="cursor:pointer"><td><div class="nm"><span class="caret">${o?'▾':'▸'}</span>${icon(r.id)}<div>${link(r.id,r.name)}</div></div></td><td><b>${coin(r.price)}</b></td><td>${pct(r.pct)}</td><td>${r.skill}</td><td class="src">${esc(r.zone)}${r.how?`<small class="m" style="display:block">${esc(r.how)}</small>`:''}</td><td>${r.spots??'<span class="m">–</span>'}</td><td>${few(r.sold)}</td><td>${coin(r.day)}</td><td>${r.need?few(r.need):'<span class="m">–</span>'}</td></tr>`
  +(o?`<tr class="det"><td colspan="9">${r.from?`<p style="margin:4px 0">${esc(r.name)} has no nodes of its own. You get it as a bonus (${esc(r.how)}) when you pick:</p><div class="chips">${r.from.map(i=>HERBS.find(h=>h[0]===i)).map(h=>`<span class="chip" data-tt="${h[0]}">${esc(h[1])} · ${esc(HERBZ[h[3]])} · skill ${h[2]}</span>`).join('')}</div>`:`<div class="farmmap" style="max-width:620px"><div class="mapbox"><img src="https://wow.zamimg.com/images/wow/classicplus/maps/enus/zoom/${r.z}.jpg" alt="Map of ${esc(r.zone)}" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('nomap')">${r.pts.map(p=>`<i style="left:${p[0]}%;top:${p[1]}%"></i>`).join('')}</div><p class="m" style="font-size:12px;margin:4px 0 0">Every spawn point recorded for ${esc(r.name)} in ${esc(r.zone)}, the zone with the most. Only some are up at once.</p></div>`}</td></tr>`:'')}).join('')||'<tr><td colspan="9" class="more">No herbs match.</td></tr>';
 const m=sortMark($('herbT'),k,d,'tbody tr.farmrow');$('hintHerb').innerHTML=`${rows.length} herbs · sorted by <b>${esc(m.name)}</b> (${d<0?'highest':'lowest'} first)`}

// Chance of a skill point: certain while orange, then about 75% yellow, 25% green, none once grey
const lvChance=(x,s)=>s<x.yellow?1:s<(x.yellow+x.grey)/2?.75:s<x.grey?.25:0;
function levelPlan(){const from=Math.min(299,Math.max(1,Math.round(+S.lvFrom)||1)),to=Math.min(300,Math.max(from+1,Math.round(+S.lvTo)||300)),cut=Math.max(0,+S.cut||0)/100,raw=new Map(REC.alchemy.map(x=>[x.recipe,x]));
 const all=calc('alchemy').filter(r=>!r.cross&&r.cost!=null&&r.cdh==null).map(r=>{const x=raw.get(r.rid);if(x.yellow==null||x.grey==null)return null;
  const learn=x.skill??ALCH_LEARN[x.name]??x.yellow,low=(P[r.product]||{}).minp||r.sell,back=r.solid&&low?Math.max(0,Math.min(low,r.sell)*(1-cut)-r.dep)*r.qty:0;
  const net=r.cost-(S.lvSell?back:0),at=s=>{const c=s<learn?0:lvChance(x,s);return c?(net>0?net/c:net):Infinity};
  return{r,x,learn,back,at,known:r.trainer||r.star,buy:r.trainer||r.star?0:r.patAH?r.patAH.p:null}}).filter(Boolean);
 // start with what trainers teach and ★ recipes, then add recipes from the AH while each saves more than it costs
 const N=to-from,best=Array(N).fill(1e9),use=all.filter(c=>c.known);let extra=all.filter(c=>!c.known&&c.buy!=null);
 const fold=c=>{for(let i=0;i<N;i++)best[i]=Math.min(best[i],c.at(from+i))};use.forEach(fold);
 for(;;){let top=null,gain=0;for(const c of extra){let g=-c.buy;for(let i=0;i<N;i++)g+=Math.max(0,best[i]-c.at(from+i));if(g>gain){gain=g;top=c}}if(!top)break;use.push(top);fold(top);extra=extra.filter(c=>c!==top)}
 const steps=[];let cur=null;
 for(let i=0;i<N;i++){const s=from+i;let pick=use.reduce((a,c)=>c.at(s)<(a?a.at(s):Infinity)?c:a,null);
  if(cur&&cur.c&&pick&&cur.c.at(s)<=pick.at(s)+Math.abs(pick.at(s))*.1)pick=cur.c; // stay on a recipe unless switching saves 10%
  if(!cur||cur.c!==pick)steps.push(cur={c:pick,from:s,to:s,n:0});cur.to=s+1;if(pick)cur.n+=1/lvChance(pick.x,s)}
 let cost=0,back=0;const needs={},bought=new Set();
 for(const st of steps){if(!st.c)continue;st.n=Math.ceil(st.n-1e-9);st.cost=st.c.r.cost*st.n;st.back=st.c.back*st.n;cost+=st.cost;back+=st.back;if(!st.c.known)bought.add(st.c);for(const [id,q] of st.c.x.reagents)needs[id]=(needs[id]||0)+q*st.n}
 return{from,to,steps,cost,back,recipes:[...bought].reduce((t,c)=>t+c.buy,0),mats:expandMats('alchemy',needs).buy}}
function renderLevel(){const L=levelPlan(),card=(l,v,s)=>`<div class="card"><div class="lbl">${l}</div><span></span><div><div class="v">${v}</div><div class="s">${s}</div></div></div>`;
 const gaps=L.steps.some(s=>!s.c);
 $('lvCards').innerHTML=card(`Materials, ${L.from} to ${L.to}`,coin(L.cost),gaps?'not counting the gaps below':'if you buy everything')+card('Recipes to buy',coin(L.recipes),'from your auction house')+card('What you make sells for',coin(L.back),'at the lowest listing, for ones that sell');
 $('lvT').querySelector('tbody').innerHTML=L.steps.map(s=>s.c?`<tr><td><b>${s.from} to ${s.to}</b></td><td style="text-align:left"><div class="nm">${icon(s.c.r.product)}<div>${link(s.c.r.product,s.c.r.name)}<small>${s.c.x.reagents.map(([id,q])=>`${q}× ${esc(nameOf(id))}`).join(' + ')}</small></div></div></td><td>${s.n}</td><td class="src">${s.c.r.trainer?'Trainer':s.c.known?'★ You have it':`On the AH, ${plain(s.c.buy)}`}</td><td>${coin(s.cost)}</td><td>${coin(s.cost/(s.to-s.from))}</td><td>${s.back?coin(s.back):'<span class="m">–</span>'}</td></tr>`
  :`<tr><td><b>${s.from} to ${s.to}</b></td><td colspan="6" class="more" style="text-align:left">No recipe with a known price and starting skill. Ask your trainer what's orange here.</td></tr>`).join('');
 const mats=Object.entries(L.mats).map(([id,q])=>({id:+id,q,u:priceOf(+id,'alchemy')})).sort((a,b)=>(b.u||0)*b.q-(a.u||0)*a.q);
 $('lvMats').innerHTML=mats.map(m=>{const h=herbWhere(m.id);return `<span class="chip" data-tt="${m.id}">${Math.ceil(m.q-1e-9)}× ${esc(nameOf(m.id))} ${m.u==null?'':coin(m.u*m.q)}${h?` · ${esc(h.text)}`:''}</span>`}).join('')}
{$('herbView').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.herbView=b.dataset.v;save();renderHerb()});
 for(const [id,k] of [['herbQ','herbQ'],['herbSkill','herbSkill'],['lvFrom','lvFrom'],['lvTo','lvTo']]){$(id).value=S[k]??(k==='lvFrom'?1:k==='lvTo'?300:'');$(id).addEventListener('input',e=>{S[k]=e.target.value;save();renderHerb()})}
 $('lvSell').checked=!!S.lvSell;$('lvSell').addEventListener('change',e=>{S.lvSell=e.target.checked;save();renderHerb()});
 $('herbT').querySelector('thead').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;const s=S.herbSort||{k:'price',d:-1};S.herbSort={k,d:s.k===k?-s.d:['name','zone','skill'].includes(k)?1:-1};save();renderHerb()});
 $('herbT').querySelector('tbody').addEventListener('click',e=>{if(e.target.closest('a'))return;const tr=e.target.closest('[data-h]');if(!tr)return;const id=+tr.dataset.h;herbOpen.has(id)?herbOpen.delete(id):herbOpen.add(id);renderHerb()});
 $('lvAdd').addEventListener('click',()=>{const undo=cartState(),L=levelPlan();for(const s of L.steps)if(s.c){const k='alchemy:'+s.c.r.rid;S.plan[k]=(+S.plan[k]||0)+s.n}save();renderShop();toast(`Added the crafts from ${L.from} to ${L.to} to your shopping list`,undo)})}
