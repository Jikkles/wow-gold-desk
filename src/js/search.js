// ---------- item search and the item panel ----------
let _names=null,_namesFor=null;
function nameIndex(){if(_names&&_namesFor===FA)return _names;const m=new Map();
 for(const src of [TKI,FA])for(const id in src){const n=src[id].name||src[id].n;if(n&&!/^Item \d+$/.test(n))m.set(+id,n)}for(const p in REC)for(const x of REC[p])m.set(x.product,x.name);
 for(const a of FARM)for(const d of a.drops)if(!m.has(d.id))m.set(d.id,d.name);for(const f of FISHI)if(!m.has(f[0]))m.set(f[0],f[1]);
 _namesFor=FA;return _names=[...m].map(([id,n])=>({id,n,l:n.toLowerCase()}))}
function findItems(q){q=q.toLowerCase().trim();if(q.length<2)return[];const rank=x=>x.l===q?0:x.l.startsWith(q)?1:x.l.includes(' '+q)?2:3;
 return nameIndex().filter(x=>x.l.includes(q)).sort((a,b)=>rank(a)-rank(b)||soldDay(b.id)-soldDay(a.id)||a.l.localeCompare(b.l)).slice(0,10)}
let _farmBy=null;
const soldCell=id=>Math.round(soldDay(id)).toLocaleString('en-GB')+soldMark(id);
// its 7-day average has arrived while the panel is open
function soldInPanel(id){const e=$('ipSold');if(e&&+e.dataset.id===+id)e.innerHTML=soldCell(id)}
function itemPanel(id){
 const go=(t,q,text)=>`<button class="lk" data-go="${t}" data-q="${esc(q)}">${text}</button>`,ask=askOf(id),a7=avg7All(id),bw=(TB[id]||{}).ask??bwOf(id),v=vend(id),pays=VS[id]??null;
 const made=[],used=[];for(const p in REC)for(const x of REC[p]){if(x.product===id)made.push([p,x]);if(x.reagents.some(r=>r[0]===id))used.push([p,x])}
 const farms=farmCalc().flatMap(a=>{const d=a.drops.find(z=>z.id===id&&!z.skin);return d?[{a,d}]:[]}).sort((x,y)=>y.d.ph-x.d.ph).slice(0,4),fish=fishCalc().I[id],skins=skinWhere(id);
 const line=(l,v)=>v==null||v===''?'':`<tr><th>${l}</th><td>${v}</td></tr>`,sec=(t,r)=>r.length?`<h4>${t}</h4><ul>${r.map(x=>`<li>${x}</li>`).join('')}</ul>`:'';
 $('itemBody').innerHTML=`<div class="nm">${icon(id)}<div><h3>${esc(nameOf(id)==='#'+id?(nameIndex().find(x=>x.id===id)||{}).n||'Item '+id:nameOf(id))}</h3><small><a href="https://umbralmarket.com/forever/item/${id}" target="_blank" rel="noopener">Umbral</a> · <a href="https://www.wowhead.com/forever/item=${id}" target="_blank" rel="noopener">Wowhead</a></small></div></div>
 <table class="facts">${line(houseName()+' AH, lowest',ask?coin(ask):'<span class="m">not listed</span>')}${line('7-day average',a7?coin(a7):null)}${line('Blackwater, lowest',bw?coin(bw):null)}${line('Vendor sells it for',v!=null?coin(v)+' <small class="m">after your discount</small>':null)}${line('Vendor pays',pays?coin(pays):null)}${line('Sold a day',ask?`<span id="ipSold" data-id="${id}">${soldCell(id)}</span>`:null)}</table>
 <p>${cartBtn(`item:${id}:20:auto`,'Add 20 to your shopping list')} Add 20 to your shopping list</p>
 ${whereToBuy(id)}
 ${itemSalesHtml(id)}
 ${HALL[id]?`<h4>Price by day</h4>${priceChart(id)}`:''}
 ${sec('Made with',made.slice(0,4).map(([p,x])=>{const r=calc(p).find(z=>z.rid===x.recipe);return `${go(p,x.name,PROFS[p].label)}${r&&r.p1!=null?` · ${coin(r.p1)} profit a craft`:''}`}))}
 ${sec('Used in',used.slice(0,8).map(([p,x])=>`${go(p,x.name,esc(x.name))} <span class="m">${PROFS[p].label}</span>`).concat(used.length>8?[`<span class="m">and ${used.length-8} more</span>`]:[]))}
 ${sec('Farm it',farms.map(({a,d})=>`${go('farm',a.title+' '+a.zone,esc(a.title))} <span class="m">${esc(a.zone)} · about ${d.ph<1?d.ph.toFixed(2):Math.round(d.ph)} an hour</span>`))}
 ${sec('Skin it',skins.map(({a,d})=>`${go('skin',nameOf(id),esc(a.title))} <span class="m">${esc(a.zone)} · about ${perHour(d.ph)} an hour</span>`))}
 ${sec('Pick it',[herbWhere(id)].filter(Boolean).map(h=>`${go('herb',h.name,esc(h.text))} <span class="m">Herbalism ${h.skill}</span>`))}
 ${sec('Mine it',[oreWhere(id)].filter(Boolean).map(h=>`${go('mine',h.name,esc(h.text))} <span class="m">Mining ${h.skill}</span>`))}
 ${sec('Fish it',fish&&fish.areas?fish.areas.slice(0,3).map(x=>`${go('fish',x.a.name,esc(x.a.name))} <span class="m">about ${x.ph<1?x.ph.toFixed(2):Math.round(x.ph)} an hour</span>`):[])}`;
 if(!$('itemDlg').open)$('itemDlg').showModal();openSales(id)}
{const f=$('find'),box=$('findList');let sel=0,hits=[];
 const draw=()=>{box.innerHTML=hits.map((x,i)=>`<li role="option" id="fo${i}" aria-selected="${i===sel}" data-id="${x.id}">${icon(x.id,1)}<span>${esc(x.n)}</span><span class="m">${askOf(x.id)?coin(askOf(x.id)):''}</span></li>`).join('')||(f.value.trim().length>1?'<li class="m">No items match.</li>':'');box.hidden=!box.innerHTML;f.setAttribute('aria-expanded',String(!box.hidden));hits.length?f.setAttribute('aria-activedescendant','fo'+sel):f.removeAttribute('aria-activedescendant')};
 const pick=id=>{f.value='';hits=[];draw();itemPanel(id)};
 f.addEventListener('input',()=>{sel=0;hits=findItems(f.value);draw()});
 f.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!hits.length)return;e.preventDefault();sel=(sel+(e.key==='ArrowDown'?1:hits.length-1))%hits.length;draw()}else if(e.key==='Enter'&&hits[sel]){e.preventDefault();pick(hits[sel].id)}else if(e.key==='Escape'){f.value='';hits=[];draw();f.blur()}});
 f.addEventListener('blur',()=>setTimeout(()=>{box.hidden=true},150));
 box.addEventListener('mousedown',e=>{const li=e.target.closest('[data-id]');if(li){e.preventDefault();pick(+li.dataset.id)}});
 document.addEventListener('keydown',e=>{if(e.key==='/'&&!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();f.focus()}});
 $('itemDlg').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){$('itemDlg').close();if(b.dataset.go==='fish')S.fishView='area';if(b.dataset.go==='herb'){S.herbTab='herbs';S.herbSkill=$('herbSkill').value=300}if(b.dataset.go==='skin'){S.skinTab='skins';S.skinSkill=$('skinSkill').value=300}if(b.dataset.go==='mine'){S.mineTab='ores';S.mineSkill=$('mineSkill').value=300}goTab(b.dataset.go,b.dataset.q)}else if(e.target===$('itemDlg')||e.target.closest('[data-close]'))$('itemDlg').close()})}
