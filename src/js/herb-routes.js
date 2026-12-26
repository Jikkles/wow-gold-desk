// ---------- herb routes: a loop through each zone's spawn points, worked out from where herbs grow and what they sell for ----------
// Distances use the map's shape (772 x 515), so 1 = 1% of its height
const MAPW=772/515,hrDist=(a,b)=>Math.hypot((a[0]-b[0])*MAPW,a[1]-b[1]);
const loopLen=s=>s.reduce((t,p,i)=>t+hrDist(p,s[(i+1)%s.length]),0);
// how far a point is from a stretch of the route
function offLine(p,a,b){const dx=(b[0]-a[0])*MAPW,dy=b[1]-a[1],px=(p[0]-a[0])*MAPW,py=p[1]-a[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,(px*dx+py*dy)/l)):0;return Math.hypot(px-t*dx,py-t*dy)}
const NEAR=3; // close enough to see on the minimap as you pass
// pts: [x, y, worth]. Returns the stops in order; the last leads back to the first
function herbLoop(pts){
 // 1. group spawn points into stops, richest spot first
 const stops=[],sum=a=>a.reduce((t,p)=>t+p[2],0),by=pts.map(p=>pts.flatMap((q,i)=>hrDist(p,q)<=NEAR?[i]:[])),w=by.map(g=>g.reduce((t,i)=>t+pts[i][2],0)),used=pts.map(()=>false);
 for(let left=pts.length;left;){let top=-1;for(let i=0;i<pts.length;i++)if(!used[i]&&(top<0||w[i]>w[top]+1e-6))top=i;
  const g=by[top].filter(i=>!used[i]),n=g.length;stops.push([g.reduce((t,i)=>t+pts[i][0],0)/n,g.reduce((t,i)=>t+pts[i][1],0)/n,g.reduce((t,i)=>t+pts[i][2],0)]);
  for(const i of g){used[i]=true;left--;for(const j of by[i])w[j]-=pts[i][2]}}
 if(stops.length<4)return stops;
 // 2. shortest loop: always go to the nearest stop, then uncross it
 let tour=[stops[0]],rest=stops.slice(1);while(rest.length){const at=tour.at(-1);let b=0;rest.forEach((s,i)=>{if(hrDist(at,s)<hrDist(at,rest[b]))b=i});tour.push(rest.splice(b,1)[0])}
 const uncross=()=>{for(let again=true,k=0;again&&k<60;k++){again=false;const n=tour.length;for(let i=0;i<n-1;i++)for(let j=i+2;j<n;j++){if(!i&&j===n-1)continue;const a=tour[i],b=tour[i+1],c=tour[j],d=tour[(j+1)%n];if(hrDist(a,c)+hrDist(b,d)<hrDist(a,b)+hrDist(c,d)-1e-9){for(let x=i+1,y=j;x<y;x++,y--)[tour[x],tour[y]]=[tour[y],tour[x]];again=true}}}};
 uncross();
 // 3. shorten the lap: leave out the stops that add most running for what they're worth, but keep 75% of the zone's herbs by worth (a few at the edge of a stop are missed, so at least 70% are really passed)
 const all=sum(stops);let have=all,len=loopLen(tour);
 while(tour.length>4){let best=null;tour.forEach((s,i)=>{const n=tour.length,a=tour[(i+n-1)%n],b=tour[(i+1)%n],cut=hrDist(a,s)+hrDist(s,b)-hrDist(a,b);if(have-s[2]<all*.75)return;const r=(have-s[2])/(len-cut);if(!best||r>best.r)best={i,r,cut,w:s[2]}});if(!best)break;tour.splice(best.i,1);have-=best.w;len-=best.cut}
 uncross();
 const s=tour.reduce((b,p,i)=>p[2]>tour[b][2]?i:b,0);return[...tour.slice(s),...tour.slice(0,s)]}
const onLoop=(p,s)=>s.some((a,i)=>offLine(p,a,s[(i+1)%s.length])<=NEAR);
const _loops=new Map();
// Herbs from one node, on average: 2 on Wowhead Forever (Nov 2026), doubled by the 17 Dec 2026 hotfix, which left out herbs tied to one zone.
// Blizzard didn't list those, so the two only found in Hyjal, and Icecap, stay at 2. A Black Lotus is one
const HERB1={248821:2,248823:2,13467:2,13468:1},herbYield=id=>HERB1[id]??4;
// hs: rows from herbRows. Worth is what's left after the cut; herbs with no price only count a little
function herbRoute(hs){const key=hs.map(h=>h.id+':'+Math.round(herbNet(h.id)||0)).join();if(_loops.has(key))return _loops.get(key);
 const stops=herbLoop(hs.flatMap(h=>h.pts.map(p=>[p[0],p[1],Math.max(1,herbNet(h.id)||0)*herbYield(h.id)]))),r={stops,on:hs.map(h=>h.pts.filter(p=>onLoop(p,stops)).length)};
 if(_loops.size>200)_loops.clear();_loops.set(key,r);return r}
const HCOL=['#ffd100','#5ad1ff','#ff8ad8','#8dff8a','#ffa65a','#c9a6ff','#ff6b6b','#c4d0e0'];
function herbMap(hs,z,route,zone=HERBZ[z],what='herb'){const s=route.stops,pl=[...s,s[0]].map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' '),line=(c,w,x='')=>`<polyline points="${pl}" fill="none" stroke="${c}" style="stroke-width:${w}px" vector-effect="non-scaling-stroke" stroke-linejoin="round"${x}/>`;
 return `<div class="mapbox"><img src="https://wow.zamimg.com/images/wow/classicplus/maps/enus/zoom/${z}.jpg" alt="Map of ${esc(zone)} with a ${what} route" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('nomap')">${hs.map((h,i)=>h.pts.map(p=>`<i class="hdot${h.rare?' ring':''}" style="left:${p[0]}%;top:${p[1]}%;${h.rare?'color':'background'}:${HCOL[i%HCOL.length]}"></i>`).join('')).join('')}${s.length>2?`<svg class="route" viewBox="0 0 100 100" preserveAspectRatio="none">${line('#000',6,' stroke-opacity=".6"')}${line('#fff',2.5,' stroke-dasharray="8 5"')}</svg><b class="ctr" style="left:${s[0][0]}%;top:${s[0][1]}%;border-color:#4ade80" title="Start"></b>`:''}</div>`}
// the colour a herb or vein has on the map
const herbDot=(h,i)=>`<b class="hkey" style="color:${HCOL[i%HCOL.length]}">${h.rare?'◎':'●'}</b> `;
const herbKey=hs=>hs.map((h,i)=>herbDot(h,i)+esc(h.name)).join(' · ')+' · <b style="color:#4ade80">○</b> start';
const LOTUS=13468; // rarely up, so its route is never ranked as if you could pick one after another
const KELP=3820; // grows on the sea bed, so it gets a route of its own
function zoneRoutes(rows){const by={};for(const r of rows)if(r.z){const k=r.z+(r.id===KELP?'k':'');(by[k]=by[k]||[]).push(r)}const hr=Math.max(0,+S.herbNodes||0);
 return Object.entries(by).map(([key,hs])=>{const route=herbRoute(hs),n=route.on.reduce((a,b)=>a+b,0),got=route.on.reduce((t,c,i)=>t+c*herbYield(hs[i].id),0),total=hs.reduce((t,h)=>t+h.pts.length,0),mix=hs.map((h,i)=>({h,on:route.on[i],share:got?route.on[i]*herbYield(h.id)/got:0})),priced=mix.some(m=>herbNet(m.h.id)!=null);
  const rare=hs.every(h=>h.id===LOTUS);
  return{key,rare,per:n?got/n:0,z:hs[0].z,name:HERBZ[hs[0].z]+(key.endsWith('k')?' coast':''),hs,route,mix,n,total,skill:Math.max(...hs.map(h=>h.skill)),worth:priced?mix.reduce((t,m)=>t+m.share*(herbNet(m.h.id)||0),0):null,
   gph:priced&&hr&&!rare?mix.reduce((t,m)=>t+(herbNet(m.h.id)!=null?sellHour(m.h.id,hr*(n?got/n:0)*m.share,herbNet(m.h.id)):0),0):null}})}
const hrOpen=new Set();
function renderHerbRoutes(rows,q){const s=S.hrSort||{k:'worth',d:-1},{k,d}=s,rs=zoneRoutes(rows).filter(r=>!q||(r.name+' '+r.hs.map(h=>h.name).join(' ')).toLowerCase().includes(q)).sort((a,b)=>k==='name'?d*a.name.localeCompare(b.name):(k==='worth'?a.rare-b.rare:0)||d*((a[k]??-1e15)-(b[k]??-1e15)));
 $('hrT').querySelector('tbody').innerHTML=rs.map(r=>{const o=hrOpen.has(r.key);
  return `<tr class="farmrow" data-hr="${r.key}" style="cursor:pointer"><td><div class="nm"><span class="caret">${o?'▾':'▸'}</span><div><b>${esc(r.name)}</b><small>${r.hs.map(h=>`${esc(h.name)} (${h.skill})`).join(', ')}</small></div></div></td><td><b>${coin(r.worth)}</b>${r.rare?'<small class="w" style="display:block">rarely up</small>':''}</td><td>${r.gph==null?'<span class="m">–</span>':coin(r.gph)}</td><td>${r.skill}</td><td>${r.n} <span class="m">of ${r.total}</span></td></tr>`
  +(o?`<tr class="det"><td colspan="5"><div class="farmdet hroute"><div class="farmmap">${herbMap(r.hs,r.z,r.route)}<p class="m" style="font-size:12px;margin:4px 0 0">${herbKey(r.hs)}</p></div><div><h4>On this route</h4><table class="mini"><thead><tr><th>Herb</th><th>Skill</th><th>Spawn points passed</th><th>Price</th></tr></thead><tbody>${r.mix.map((m,i)=>`<tr><td><div class="nm">${herbDot(m.h,i)}${icon(m.h.id,1)}<div>${link(m.h.id,m.h.name)}</div></div></td><td>${m.h.skill}</td><td>${m.on} <span class="m">of ${m.h.pts.length}</span></td><td>${coin(m.h.price)}</td></tr>`).join('')}</tbody></table><p class="m" style="font-size:12px">A loop, so go either way round and keep going. Lines are straight: go around hills${r.key.endsWith('k')?' and come up for air':', water and enemy towns'}.${r.rare?' Black Lotus is rarely up and others will be looking for it, so check these spots while you do something else in the zone.':''}</p></div></div></td></tr>`:'')}).join('')||'<tr><td colspan="5" class="more">No routes match.</td></tr>';
 const m=sortMark($('hrT'),k,d,'tbody tr.farmrow');$('hintHerb').innerHTML=`${rs.length} routes · sorted by <b>${esc(m.name)}</b> (${d<0?'highest':'lowest'} first)`}
{$('herbView').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.herbTab=b.dataset.v;save();renderHerb()});
 $('herbNodes').value=S.herbNodes??'';$('herbNodes').addEventListener('input',e=>{S.herbNodes=e.target.value;save();renderHerb()});
 $('hrT').querySelector('thead').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;const s=S.hrSort||{k:'worth',d:-1};S.hrSort={k,d:s.k===k?-s.d:['name','skill'].includes(k)?1:-1};save();renderHerb()});
 $('hrT').querySelector('tbody').addEventListener('click',e=>{if(e.target.closest('a'))return;const tr=e.target.closest('[data-hr]');if(!tr)return;const k=tr.dataset.hr;hrOpen.has(k)?hrOpen.delete(k):hrOpen.add(k);renderHerb()})}
