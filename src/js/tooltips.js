// ---------- tooltips ----------
const TT={},ttEl=$('tt');let ttId=null,ttTimer=null;
function ttPlace(e){const r=ttEl.getBoundingClientRect();let x=e.clientX+16,y=e.clientY+16;if(x+r.width>innerWidth-8)x=e.clientX-r.width-16;if(y+r.height>innerHeight-8)y=Math.max(8,innerHeight-r.height-8);ttEl.style.left=x+'px';ttEl.style.top=y+'px'}
function cleanWH(html){const doc=new DOMParser().parseFromString('<div>'+html+'</div>','text/html');const keep=new Set(['B','BR','SPAN','TABLE','TBODY','TR','TD','DIV','SMALL','I']);
 const walk=n=>{[...n.childNodes].forEach(c=>{if(c.nodeType===8){c.remove();return}if(c.nodeType!==1)return;if(!keep.has(c.tagName)){if(c.tagName==='A'){const s=doc.createElement('span');s.className=c.className;while(c.firstChild)s.appendChild(c.firstChild);c.replaceWith(s);walk(s);return}c.remove();return}
  [...c.attributes].forEach(a=>{if(a.name!=='class')c.removeAttribute(a.name)});if(/whtt-extra|whtt-ilvl/.test(c.className))c.remove();else walk(c)})};
 const root=doc.body.firstChild;walk(root);return root.innerHTML}
function ttRender(id){const d=TT[id];if(d&&d.wh){const a=ahOf(id),v=vend(id),bw=bwOf(id),avg=avg7(id),s=salesOf(id).v;
 const px=[a!=null?`${houseName()} AH: ${coin(a)}${avg?` (7-day avg ${coin(avg)})`:''}`:'',bw!=null?`Blackwater AH: ${coin(bw)}`:'',v!=null?`Vendor: ${coin(v)} after your discount`:'',s!=null?`Sold / day ${regionMark(id)?'(region avg, runs low)':soldMark(id)?'here, estimated':'here'}: ${Math.round(s).toLocaleString('en-GB')}`:''].filter(Boolean).map(t=>`<div class="px">${t}</div>`).join('');
 ttEl.innerHTML=`<div class="whtt">${d.wh}</div>${px?'<hr>'+px:''}`;return}
 if(!d){ttEl.innerHTML=`<div class="tn">${esc(nameOf(id))}</div><div class="px">Loading…</div>`;return}
 if(d.err){ttEl.innerHTML=`<div class="tn">${esc(nameOf(id))}</div><div class="px">Tooltip unavailable</div>`;return}
 const cls={g:'lg',b:'lb',y:'ly',r:'lr',gr:'lgr'};
 const lines=(d.lines||[]).map(l=>l.k==='money'?`<div class="l">${esc(l.t)} ${coin(l.m)}</div>`:`<div class="l ${cls[l.c]||''}">${esc(l.t)}</div>`).join('');
 const a=ahOf(id),v=vend(id),bw=bwOf(id),avg=avg7(id),s=salesOf(id).v;
 const px=[a!=null?`${houseName()} AH: ${coin(a)}${avg?` (7-day avg ${coin(avg)})`:''}`:'',bw!=null?`Blackwater AH: ${coin(bw)}`:'',v!=null?`Vendor: ${coin(v)} after your discount`:'',s!=null?`Sold / day ${regionMark(id)?'(region avg, runs low)':soldMark(id)?'here, estimated':'here'}: ${Math.round(s).toLocaleString('en-GB')}`:''].filter(Boolean).map(t=>`<div class="px">${t}</div>`).join('');
 ttEl.innerHTML=`<div class="tn qc${d.q??1}">${esc(d.name||nameOf(id))}</div>${lines}${px?'<hr>'+px:''}`}
document.addEventListener('mouseover',e=>{const el=e.target.closest('[data-tt]');if(!el){if(ttId!=null){ttEl.style.display='none';ttId=null}return}const id=+el.dataset.tt;if(id===ttId)return;ttId=id;clearTimeout(ttTimer);
 ttTimer=setTimeout(async()=>{if(ttId!==id)return;ttRender(id);ttEl.style.display='block';ttPlace(e);if(!TT[id]){try{const w=await getJSON(`https://nether.wowhead.com/forever/tooltip/item/${id}`);if(!w.tooltip)throw 0;TT[id]={wh:cleanWH(w.tooltip)}}catch(x){try{TT[id]=await getJSON(`${API}/item/${id}/tooltip`)}catch(y){TT[id]={err:1}}}if(ttId===id){ttRender(id);ttPlace(e)}}},120)});
document.addEventListener('mousemove',e=>{if(ttEl.style.display==='block')ttPlace(e)});
document.addEventListener('scroll',()=>{ttEl.style.display='none';ttId=null},true);

