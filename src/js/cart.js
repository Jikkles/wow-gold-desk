// ---------- shopping list: anything you add with 🛒, on any tab ----------
// Crafts go in S.plan ('cooking:123' -> crafts). Single items go in S.list ('id:where' -> how many), where = auto, ah, bw or vendor.
const cartBtn=(what,title)=>`<button class="ib cart" data-cart="${what}" title="${title}" aria-label="${title}">🛒</button>`;
let toastTimer=null,cartUndo=null;
function toast(text,undo){const t=$('toast');cartUndo=undo||null;t.innerHTML=`<span>${esc(text)}</span>${undo?'<button data-undo>Undo</button>':''}`;t.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),6000)}
$('toast').addEventListener('click',e=>{if(!e.target.closest('[data-undo]')||!cartUndo)return;S.plan=cartUndo.plan;S.list=cartUndo.list;save();$('toast').classList.remove('on');renderShop()});
const cartState=()=>({plan:{...S.plan},list:{...S.list}});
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
function shopPlan(rows){const buy={},make={};const add=(id,q,where)=>{const k=id+':'+where;(buy[k]=buy[k]||{id:+id,q:0,where}).q+=q};
 const byProf={};for(const r of rows){const n=+S.plan[r.prof+':'+r.rid]||0;if(!n)continue;const m=byProf[r.prof]=byProf[r.prof]||{};for(const p of r.parts)m[p.r]=(m[p.r]||0)+p.q*n}
 const auto=(id,prof)=>{if(prof==='leatherworking'&&S.ownSalt&&id===REFINED)return 'salt';if(srcOf(id)==='vendor')return 'vendor';const a=ahAny(id),b=bwAny(id);return S.shopBW&&b!=null&&(a==null||b<a*.95)?'bw':'ah'};
 for(const prof in byProf){const e=expandMats(prof,byProf[prof]);for(const id in e.buy)add(id,e.buy[id],auto(+id,prof));for(const m of e.make){const k=m.prof+':'+m.rid;(make[k]=make[k]||{...m,crafts:0,n:0}).crafts+=m.crafts;make[k].n+=m.n}}
 for(const k in S.list){const [id,w]=k.split(':');add(id,S.list[k],w==='auto'?auto(+id):w)}
 const list=Object.values(buy).map(x=>({...x,u:x.where==='salt'?ahOf(DEEPROCK):x.where==='vendor'?vend(x.id):x.where==='bw'?bwAny(x.id):ahAny(x.id)}));
 return{list,make:Object.values(make)}}
function renderShop(){
 const rows=planRows(),{list,make}=shopPlan(rows);
 $('shopPick').innerHTML=rows.map(r=>`<label>${icon(r.product,1)}<span>${esc(r.name)} <small class="m">${PROFS[r.prof].label}</small></span><input type="number" min="0" step="1" data-plan="${r.prof}:${r.rid}" value="${S.plan[r.prof+':'+r.rid]||0}" aria-label="Crafts of ${esc(r.name)}"> crafts</label>`).join('')||'<p class="m">Star ★ a recipe, or press 🛒 on any recipe, flip, material or vendor item.</p>';
 let profit=0,made=0,missing=0;rows.forEach(r=>{const n=+S.plan[r.prof+':'+r.rid]||0;if(!n)return;if(r.p1!=null)profit+=r.p1*n;else missing++;made+=n*r.yld});
 const total=list.reduce((s,x)=>s+(x.u||0)*x.q,0),noPrice=list.filter(x=>x.u==null).length;
 const G={vendor:'From vendors',ah:houseName()+' auction house',bw:'Blackwater auction house',salt:'Your Salt Shaker (needs Deeprock Salt)'};
 $('shopT').querySelector('tbody').innerHTML=Object.keys(G).map(w=>{const g=list.filter(x=>x.where===w).sort((a,b)=>(b.u||0)*b.q-(a.u||0)*a.q);if(!g.length)return '';
  return `<tr class="grpr"><td colspan="3">${G[w]}</td><td>${coin(g.reduce((s,x)=>s+(x.u||0)*x.q,0))}</td><td colspan="2"></td></tr>`+g.map(x=>{const a=ahAny(x.id),b=bwAny(x.id),other=w==='ah'?b:w==='bw'?a:null,mine=Object.keys(S.list).filter(k=>k.startsWith(x.id+':'));
   return `<tr><td><div class="nm">${icon(x.id,1)}<div>${link(x.id,nameOf(x.id))}${mine.length?` <button class="ib x" data-unlist="${x.id}" title="Take off the ones you added by hand" aria-label="Remove ${esc(nameOf(x.id))}">✕</button>`:''}</div></div></td><td>${x.q.toLocaleString('en-GB',{maximumFractionDigits:1})}</td><td>${coin(x.u)}</td><td>${coin(x.u==null?null:x.u*x.q)}</td><td>${other==null||x.u==null?'<span class="m">–</span>':`${w==='ah'?'Blackwater':houseName()} ${coin(other)}<span class="bwv">${other<x.u?'saves '+plain((x.u-other)*x.q):'+'+plain((other-x.u)*x.q)}</span>`}</td><td>${w==='vendor'||w==='salt'?'<span class="badge vend">Any time</span>':sigBadge(x.id)}</td></tr>`}).join('')}).join('')||'<tr><td colspan="6" class="more">Nothing to buy yet. Set some crafts above, or press 🛒 on any tab.</td></tr>';
 $('shopMake').innerHTML=make.length?`<h3>Make these first</h3><ol>${make.map(m=>`<li>${icon(m.id,1)} <b>${esc(nameOf(m.id))}</b> × ${Math.ceil(m.n)} <span class="m">${m.crafts} craft${m.crafts===1?'':'s'}, ${PROFS[m.prof].label}</span></li>`).join('')}</ol>`:'';
 const card=(l,v)=>`<div class="card"><div class="lbl">${l}</div><span></span><div class="v">${v}</div></div>`;
 $('shopCards').innerHTML=card('Total to spend'+(noPrice?` (${noPrice} item${noPrice===1?' has':'s have'} no price)`:''),coin(total))+card('Items made',Math.round(made).toLocaleString('en-GB'))+card('Expected crafting profit after AH fees'+(missing?` (${missing} not priced)`:''),`<span class="${profit>=0?'g':'b'}">${coin(profit)}</span>`);
 window.__shopText=Object.keys(G).map(w=>{const g=list.filter(x=>x.where===w);return g.length?G[w]+'\n'+g.map(x=>`${Math.ceil(x.q-1e-9)}x ${nameOf(x.id)}`).join('\n'):''}).filter(Boolean).concat(make.length?['Make first\n'+make.map(m=>`${Math.ceil(m.n)}x ${nameOf(m.id)}`).join('\n')]:[]).join('\n\n');
 const c=$('cartN');c.textContent=list.length||'';c.hidden=!list.length}
$('shopT').addEventListener('click',e=>{const b=e.target.closest('[data-unlist]');if(!b)return;const undo=cartState();for(const k in S.list)if(k.startsWith(b.dataset.unlist+':'))delete S.list[k];save();renderShop();toast('Removed '+nameOf(+b.dataset.unlist),undo)});
$('shopClear').addEventListener('click',()=>{const undo=cartState();S.plan={};S.list={};save();renderShop();toast('Shopping list cleared',undo)});
$('shopBW').checked=!!S.shopBW;$('shopBW').addEventListener('change',e=>{S.shopBW=e.target.checked;save();renderShop()});
