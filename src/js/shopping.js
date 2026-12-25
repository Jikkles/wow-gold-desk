// ---------- materials + shopping ----------
function starredRows(){return Object.keys(PROFS).flatMap(prof=>calc(prof).filter(r=>r.star&&!r.cross).map(r=>({...r,prof})))}
function renderMats(){
 const used={},profOf={};starredRows().forEach(r=>Object.keys(expandMats(r.prof,Object.fromEntries(r.parts.map(p=>[p.r,p.q]))).buy).forEach(id=>{(used[id]=used[id]||[]).push(r.name);profOf[id]=r.prof}));
 const rows=Object.keys(used).map(Number).map(id=>{const isV=srcOf(id)==='vendor';return{id,name:nameOf(id),price:priceOf(id,profOf[id]),avg7:isV?null:avg7(id),pct:isV?null:sig(id),bw:bwOf(id),where:(()=>{const s=srcOf(id);if(s==='vendor')return 'Vendor';const a=ahOf(id),b=bwOf(id);return b!=null&&a!=null&&b<a?'Blackwater':houseName()+' AH'})(),tk:T[id]?T[id].ask:null,qty:P[id]?P[id].qty:null,spd:salesOf(id).v,used:[...new Set(used[id])],vend:isV}});
 const {k,d}=S.sortM;rows.sort((a,b)=>{if(k==='name'||k==='used'||k==='where')return d*String(a[k]).localeCompare(String(b[k]));let x=k==='sig'?a.pct:a[k],y=k==='sig'?b.pct:b[k];x=x??1e15;y=y??1e15;return d*(x-y)});
 $('matT').querySelector('tbody').innerHTML=rows.map(r=>`<tr><td><div class="nm">${icon(r.id)}<div>${link(r.id,r.name)} ${cartBtn(`item:${r.id}:20:auto`,'Add 20 to your shopping list')}</div></div></td><td>${coin(r.price)}</td><td>${r.vend?`<span class="m">vendor ${coin(baseVendor(r.id))} before discount</span>`:coin(r.avg7)}</td><td>${r.vend?'–':pct(r.pct)}</td><td>${coin(r.bw)}</td><td>${r.where==='Blackwater'?`<b style="color:#c9a0ff">Blackwater</b><span class="bwv">saves ${plain(ahOf(r.id)-r.bw)}</span>`:esc(r.where)}</td><td>${coin(r.tk)}</td><td>${r.qty!=null?r.qty.toLocaleString('en-GB'):'–'}</td><td>${r.spd!=null?Math.round(r.spd).toLocaleString('en-GB'):'–'}</td><td style="white-space:normal;text-align:left;max-width:320px" class="m">${esc(r.used.join(', '))}</td><td>${vbadge(r.id,profOf[r.id])}</td></tr>`).join('')||'<tr><td colspan="11" class="more">Star some recipes to see their materials here.</td></tr>';
 const ths=[...$('matT').querySelectorAll('thead th')];let idx=-1;ths.forEach((th,i)=>{const on=th.dataset.k===k;th.classList.toggle('sorted',on);th.classList.toggle('asc',on&&d>0);if(on)idx=i});
 if(idx>=0)$('matT').querySelectorAll('tbody tr').forEach(tr=>{const c=tr.children[idx];if(c)c.classList.add('sc')});
 $('hintM').innerHTML=idx>=0?`Sorted by <b>${esc(ths[idx].textContent.trim())}</b> (${d<0?'highest':'lowest'} first)`:'';
}
function renderAll(){_mk={};$('discOut').textContent=Math.round(disc()*1000)/10+'% off';barText();renderTab();if(S.tab!=='mats')renderMats();if(S.tab!=='shop')renderShop()}
function renderTab(){const t=S.tab;if(PROFS[t])renderProf(t);else({home:renderHome,vend:renderVend,farm:renderFarm,fish:renderFish,mats:renderMats,shop:renderShop}[t]||(()=>{}))()}

