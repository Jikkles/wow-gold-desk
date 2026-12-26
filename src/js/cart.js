// ---------- shopping list: anything you add with 🛒, on any tab ----------
// Crafts go in S.plan ('cooking:123' -> crafts). Single items go in S.list ('id:where' -> how many), where = auto, ah, bw or vendor.
const cartBtn=(what,title)=>`<button class="ib cart" data-cart="${what}" title="${title}" aria-label="${title}">🛒</button>`;
let toastTimer=null,cartUndo=null;
function toast(text,undo){const t=$('toast');cartUndo=undo||null;t.innerHTML=`<span>${esc(text)}</span>${undo?'<button data-undo>Undo</button>':''}`;t.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),6000)}
$('toast').addEventListener('click',e=>{if(!e.target.closest('[data-undo]')||!cartUndo)return;Object.assign(S,cartUndo);save();$('toast').classList.remove('on');renderAll()});
const cartState=()=>({plan:{...S.plan},list:{...S.list},own:{...S.own},got:{...S.got}});
if(!S.own)S.own={};if(!S.got)S.got={};
function cartAdd(what){const undo=cartState(),[kind,a,b,c]=what.split(':');let n,name;
 if(kind==='craft'){const k=a+':'+b;n=+c;S.plan[k]=(+S.plan[k]||0)+n;const x=REC[a].find(r=>r.recipe===+b);name=`${n} craft${n===1?'':'s'} of ${x?x.name:'recipe'}`}
 else{const k=a+':'+c;n=Math.max(1,Math.round(+b));S.list[k]=(S.list[k]||0)+n;name=`${n.toLocaleString('en-GB')} × ${nameOf(+a)}`}
 save();renderShop();toast('Added '+name+' to your shopping list',undo)}
// before the row's own click, so adding doesn't also open the row
document.addEventListener('click',e=>{const b=e.target.closest('[data-cart]');if(!b)return;e.preventDefault();e.stopPropagation();cartAdd(b.dataset.cart)},true);
// one batch of a recipe: a stack, or 20 where stacks don't apply; one at a time for gear and cooldowns
const batchOf=r=>r.cd||r.salt?1:r.stk?Math.max(1,Math.ceil(r.stk/r.yld)):20;
const planRows=()=>Object.keys(PROFS).flatMap(prof=>calc(prof).filter(r=>(r.star&&!r.cross)||+S.plan[prof+':'+r.rid]>0).map(r=>({...r,prof})));
const bwAny=id=>bwOf(id)??((TB[id]||{}).ask||null),ahAny=id=>ahOf(id)??askOf(id);
// what to buy (and where), and what to make first
function shopPlan(rows){const buy={},make={};const add=(id,q,where,craft)=>{const k=id+':'+where,x=buy[k]=buy[k]||{id:+id,q:0,forCraft:0,where};x.q+=q;if(craft)x.forCraft+=q};
 // what TSM says you own covers crafts only: a flip or an item you added by hand is something to buy more of. A number you type covers both
 const own={...tsmStock(),...S.own};const byProf={};for(const r of rows){const n=+S.plan[r.prof+':'+r.rid]||0;if(!n)continue;const m=byProf[r.prof]=byProf[r.prof]||{};for(const p of r.parts)m[p.r]=(m[p.r]||0)+p.q*n}
 const auto=(id,prof)=>{if(prof==='leatherworking'&&S.ownSalt&&id===REFINED)return 'salt';if(srcOf(id)==='vendor')return 'vendor';const a=ahAny(id),b=bwAny(id);return S.shopBW&&b!=null&&(a==null||b<a*.95)?'bw':'ah'};
 for(const prof in byProf){const e=expandMats(prof,byProf[prof],own);for(const id in e.buy)add(id,e.buy[id],auto(+id,prof),1);for(const m of e.make){const k=m.prof+':'+m.rid;(make[k]=make[k]||{...m,crafts:0,n:0}).crafts+=m.crafts;make[k].n+=m.n}}
 for(const k in S.list){const [id,w]=k.split(':');add(id,S.list[k],w==='auto'?auto(+id):w)}
 const list=Object.values(buy).map(x=>({...x,u:x.where==='salt'?ahOf(DEEPROCK):x.where==='vendor'?vend(x.id):x.where==='bw'?bwAny(x.id):ahAny(x.id)}));
 // less what you already have; a tick covers the amount needed when you ticked it, so adding more brings the item back
 for(const x of list){x.tsm=S.own[x.id]==null?Math.floor(Math.min(x.forCraft,own[x.id]||0)):0;const h=S.own[x.id]==null?x.tsm:Math.min(x.q,own[x.id]||0);if(own[x.id])own[x.id]-=h;x.got=S.got[x.id+':'+x.where]>=x.q-1e-9;x.left=x.got?0:Math.max(0,x.q-h);const b=x.where==='ah'?buyable(x.id):x.where==='bw'?buyable(x.id,1):null;x.few=b!=null&&x.left>b?b:null;
  const more=n=>b==null||x.u==null?0:bulkExtra(x.id,n,x.u,x.where==='bw');x.extra=more(x.left);x.craftExtra=more(x.forCraft);x.cost=x.u==null?null:x.u*x.left+x.extra}
 return{list,make:Object.values(make)}}
// a box being typed in is never redrawn under you: the redraw waits until you leave it
const typing=el=>el.contains(document.activeElement)&&document.activeElement.type==='number';
function renderShop(){
 const rows=planRows(),{list,make}=shopPlan(rows);
 if(!typing($('shopPick'))){const pick=r=>`<label>${icon(r.product,1)}<span>${esc(r.name)} <small class="m">${PROFS[r.prof].label}</small></span><input type="number" min="0" step="1" data-plan="${r.prof}:${r.rid}" value="${S.plan[r.prof+':'+r.rid]||0}" aria-label="Crafts of ${esc(r.name)}"> crafts</label>`,on=r=>+S.plan[r.prof+':'+r.rid]>0,yes=rows.filter(on),no=rows.filter(r=>!on(r));
  $('shopPlanned').innerHTML=yes.map(pick).join('')||'<p class="m">No crafts planned. Pick from your ★ recipes below, or press 🛒 on any recipe, flip, material or vendor item.</p>';
  $('shopRest').innerHTML=no.map(pick).join('')||'<p class="m">Star ★ a recipe to see it here.</p>';$('shopRestN').textContent=no.length}
 let profit=0,made=0,missing=0;rows.forEach(r=>{const n=+S.plan[r.prof+':'+r.rid]||0;if(!n)return;if(r.p1!=null)profit+=r.p1*n;else missing++;made+=n*r.yld});profit-=list.reduce((s,x)=>s+x.craftExtra,0);
 const total=list.reduce((s,x)=>s+(x.cost||0),0),noPrice=list.filter(x=>x.u==null&&x.left).length,todo=list.filter(x=>x.left>0),qn=n=>n.toLocaleString('en-GB',{maximumFractionDigits:1});
 const G={vendor:'From vendors',ah:houseName()+' auction house',bw:'Blackwater auction house',salt:'Your Salt Shaker (needs Deeprock Salt)'};
 if(!typing($('shopT')))$('shopT').querySelector('tbody').innerHTML=Object.keys(G).map(w=>{const g=list.filter(x=>x.where===w).sort((a,b)=>(b.u||0)*b.q-(a.u||0)*a.q);if(!g.length)return '';
  return `<tr class="grpr"><td colspan="5">${G[w]}</td><td>${coin(g.reduce((s,x)=>s+(x.cost||0),0))}</td><td colspan="2"></td></tr>`+g.map(x=>{const a=ahAny(x.id),b=bwAny(x.id),other=w==='ah'?b:w==='bw'?a:null,mine=Object.keys(S.list).filter(k=>k.startsWith(x.id+':'));
   return `<tr${x.left?'':' class="done"'}><td><div class="nm"><input type="checkbox" data-got="${x.id}:${w}" data-q="${x.q}"${x.got?' checked':''} title="Got it" aria-label="Got ${esc(nameOf(x.id))}">${icon(x.id,1)}<div>${link(x.id,nameOf(x.id))}${mine.length?` <button class="ib x" data-unlist="${x.id}" title="Take off the ones you added by hand" aria-label="Remove ${esc(nameOf(x.id))}">✕</button>`:''}</div></div></td><td>${qn(x.q)}</td><td><input type="number" min="0" data-own="${x.id}" value="${S.own[x.id]??''}" placeholder="${x.tsm}"${x.tsm?' title="From TSM: what your characters hold. Type a number to use that instead"':''} aria-label="${esc(nameOf(x.id))} you already have"></td><td><b>${qn(x.left)}</b>${x.few!=null?`<small class="w" style="display:block" title="Past that you'll pay more">~${qn(x.few)} near this price</small>`:''}</td><td>${coin(x.u)}</td><td>${coin(x.cost)}${x.extra>=1?`<small class="w" style="display:block" title="About what the dearer listings add once the cheap ones run out">${plain(x.extra)} of it past the cheap ones</small>`:''}</td><td>${other==null||x.u==null?'<span class="m">–</span>':`${w==='ah'?'Blackwater':houseName()} ${coin(other)}<span class="bwv">${other<x.u?'saves '+plain((x.u-other)*x.left):'+'+plain((other-x.u)*x.left)}</span>`}</td><td>${w==='vendor'||w==='salt'?'<span class="badge vend">Any time</span>':sigBadge(x.id)}</td></tr>`}).join('')}).join('')||'<tr><td colspan="8" class="more">Nothing to buy yet. Set some crafts above, or press 🛒 on any tab.</td></tr>';
 $('shopMake').innerHTML=make.length?`<h3>Make these first</h3><ol>${make.map(m=>`<li>${icon(m.id,1)} <b>${esc(nameOf(m.id))}</b> × ${Math.ceil(m.n)} <span class="m">${m.crafts} craft${m.crafts===1?'':'s'}, ${PROFS[m.prof].label}</span></li>`).join('')}</ol>`:'';
 const card=(l,v)=>`<div class="card"><div class="lbl">${l}</div><span></span><div class="v">${v}</div></div>`;
 $('shopCards').innerHTML=card('Total to spend'+(noPrice?` (${noPrice} item${noPrice===1?' has':'s have'} no price)`:''),coin(total))+card('Items made',Math.round(made).toLocaleString('en-GB'))+card('Expected crafting profit after AH fees'+(missing?` (${missing} not priced)`:''),`<span class="${profit>=0?'g':'b'}">${coin(profit)}</span>`);
 window.__shopText=Object.keys(G).map(w=>{const g=todo.filter(x=>x.where===w);return g.length?G[w]+'\n'+g.map(x=>`${Math.ceil(x.left-1e-9)}x ${nameOf(x.id)}`).join('\n'):''}).filter(Boolean).concat(make.length?['Make first\n'+make.map(m=>`${Math.ceil(m.n)}x ${nameOf(m.id)}`).join('\n')]:[]).join('\n\n');
 const c=$('cartN');c.textContent=todo.length||'';c.hidden=!todo.length}
$('shopPick').addEventListener('input',e=>{const k=e.target.dataset.plan;if(!k)return;const n=Math.max(0,+e.target.value||0);if(n)S.plan[k]=n;else delete S.plan[k];save();renderShop()});
$('shopT').addEventListener('input',e=>{const id=e.target.dataset.own;if(!id)return;const n=Math.max(0,+e.target.value||0);if(n||(e.target.value!==''&&tsmStock()[id]))S.own[id]=n;else delete S.own[id];save();renderShop()});
$('shopT').addEventListener('change',e=>{const k=e.target.dataset.got;if(!k)return;if(e.target.checked)S.got[k]=+e.target.dataset.q;else delete S.got[k];save();renderShop();const b=$('shopT').querySelector(`[data-got="${k}"]`);if(b)b.focus()});
for(const id of ['shopPick','shopT'])$(id).addEventListener('focusout',()=>setTimeout(()=>{if(!typing($(id)))renderShop()}));
$('shopT').addEventListener('click',e=>{const b=e.target.closest('[data-unlist]');if(!b)return;const undo=cartState();for(const k in S.list)if(k.startsWith(b.dataset.unlist+':'))delete S.list[k];save();renderShop();toast('Removed '+nameOf(+b.dataset.unlist),undo)});
$('shopClear').addEventListener('click',()=>{const undo=cartState();S.plan={};S.list={};S.own={};S.got={};save();renderShop();toast('Shopping list cleared',undo)});
$('shopBW').checked=!!S.shopBW;$('shopBW').addEventListener('change',e=>{S.shopBW=e.target.checked;save();renderShop()});
