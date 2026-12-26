// ---------- the cheapest way to level a profession ----------
if(!S.lv||typeof S.lv!=='object')S.lv=S.lvFrom||S.lvTo?{alchemy:{from:S.lvFrom,to:S.lvTo}}:{};
const lvProf=()=>PROFS[S.lvProf]?S.lvProf:(S.have||[]).find(p=>PROFS[p])||'alchemy';
// Chance of a skill point: certain while orange, then about 75% yellow, 25% green, none once grey
const lvChance=(x,s)=>s<x.yellow?1:s<(x.yellow+x.grey)/2?.75:s<x.grey?.25:0;
function levelPlan(prof){const o=S.lv[prof]||{},from=Math.min(299,Math.max(1,Math.round(+o.from)||1)),to=Math.min(300,Math.max(from+1,Math.round(+o.to)||300)),cut=Math.max(0,+S.cut||0)/100,list=[...REC[prof],...(RECX[prof]||[])],raw=new Map(list.map(x=>[x.recipe,x])),taught=LEARN[prof],mk=makeCosts(prof);
 // a trainer recipe counts even if you haven't learned it: you can on the way. Crossing out any other leaves it out
 const all=calc(prof,list).filter(r=>(r.trainer||!r.cross)&&r.cost!=null&&r.cdh==null).map(r=>{const x=raw.get(r.rid);if(x.yellow==null||x.grey==null)return null;
  const learn=x.skill??taught[x.recipe]??x.yellow,low=(P[r.product]||{}).minp||r.sell,back=r.solid&&low?Math.max(0,Math.min(low,r.sell)*(1-cut)-r.dep)*r.qty:0;
  const net=r.cost-(S.lvSell?back:0),at=s=>{const c=s<learn?0:lvChance(x,s);return c?(net>0?net/c:net):Infinity},trainer=r.trainer;
  return{r,x,learn,back,at,trainer,known:trainer||r.learnt,buy:trainer||r.learnt?0:r.patAH?r.patAH.p:null}}).filter(Boolean);
 // start with what trainers teach and recipes you have, then add recipes from the AH while each saves more than it costs
 const N=to-from,best=Array(N).fill(1e9),use=all.filter(c=>c.known);let extra=all.filter(c=>!c.known&&c.buy!=null);
 const fold=c=>{for(let i=0;i<N;i++)best[i]=Math.min(best[i],c.at(from+i))};use.forEach(fold);
 for(;;){let top=null,gain=0;for(const c of extra){let g=-c.buy;for(let i=0;i<N;i++)g+=Math.max(0,best[i]-c.at(from+i));if(g>gain){gain=g;top=c}}if(!top)break;use.push(top);fold(top);extra=extra.filter(c=>c!==top)}
 const steps=[];let cur=null;
 for(let i=0;i<N;i++){const s=from+i;let pick=use.reduce((a,c)=>c.at(s)<(a?a.at(s):Infinity)?c:a,null);
  if(cur&&cur.c&&pick&&cur.c.at(s)<=pick.at(s)+Math.abs(pick.at(s))*.1)pick=cur.c; // stay on a recipe unless switching saves 10%
  if(!cur||cur.c!==pick)steps.push(cur={c:pick,from:s,to:s,n:0});cur.to=s+1;if(pick)cur.n+=1/lvChance(pick.x,s)}
 // what earlier steps made (bolts, leather, rods) goes into later ones, so it isn't bought or sold
 let cost=0,back=0;const needs={},made={},bought=new Set();
 for(const st of steps){if(!st.c)continue;const {r,x}=st.c;st.n=Math.ceil(st.n-1e-9);st.cost=0;
  for(const [id,q] of x.reagents){let n=q*st.n;for(const m of made[id]||[]){const u=Math.min(n,m.left);m.left-=u;n-=u}if(n){needs[id]=(needs[id]||0)+n;st.cost+=n*mk.get(id)}}
  if(r.product)(made[r.product]=made[r.product]||[]).push(st.out={left:r.qty*st.n});
  cost+=st.cost;if(!st.c.known)bought.add(st.c)}
 for(const st of steps)if(st.c)back+=st.back=st.out?st.c.back*st.out.left/st.c.r.qty:0;
 const shop=expandMats(prof,needs),bulk=Object.entries(shop.buy).reduce((t,[id,q])=>t+(srcOf(id)==='vendor'?0:bulkExtra(+id,q,priceOf(+id,prof))),0);
 return{from,to,steps,cost:cost+bulk,bulk,back,recipes:[...bought].reduce((t,c)=>t+c.buy,0),mats:shop.buy,make:shop.make}}
const RANKS='You need the next rank from a trainer before 75, 150 and 225: Journeyman (level 10, 5s), Expert (level 20, 50s) and Artisan (level 35, 5g).',
 RANKS2='You need the next rank before 75, 150 and 225. In Classic, Journeyman came from a trainer, Expert from a book and Artisan from a quest, so ask a trainer in game.';
const LVNOTE={cooking:RANKS2,first_aid:RANKS2,enchanting:RANKS+' Enchants need the right runed rod in your bags. Rods aren\'t counted unless the route makes one.',engineering:RANKS+' Some recipes need a tool such as an Arclight Spanner, which isn\'t counted.'};
const matNeeds=m=>Object.entries(m).map(([id,q])=>[+id,Math.ceil(q-1e-9)]);
function renderLevel(){const prof=lvProf(),L=levelPlan(prof),o=S.lv[prof]||{},card=(l,v,s)=>`<div class="card"><div class="lbl">${l}</div><span></span><div><div class="v">${v}</div><div class="s">${s}</div></div></div>`;
 document.querySelectorAll('#lvPick button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===prof));
 for(const [id,v] of [['lvFrom',o.from??1],['lvTo',o.to??300]])if(document.activeElement!==$(id))$(id).value=v;
 const gaps=L.steps.some(s=>!s.c),name=x=>x.product?link(x.product,x.name):`<a href="https://www.wowhead.com/forever/spell=${x.spell}" target="_blank" rel="noopener">${esc(x.name)}</a>`;
 $('lvCards').innerHTML=card(`Materials, ${L.from} to ${L.to}`,coin(L.cost),(gaps?'not counting the gaps below':'if you buy everything')+(L.bulk>=100?`, with ${plain(L.bulk)} for running past the cheap listings`:''))+card('Recipes to buy',coin(L.recipes),'from your auction house')+card('What you make sells for',coin(L.back),'at the lowest listing, for ones that sell');
 $('lvT').querySelector('tbody').innerHTML=L.steps.map(s=>s.c?`<tr><td><b>${s.from} to ${s.to}</b></td><td style="text-align:left"><div class="nm">${s.c.x.product?icon(s.c.x.product):`<img class="ico" src="https://wow.zamimg.com/images/wow/icons/medium/${PROFS[prof].ico}.jpg" alt="" onerror="this.style.visibility='hidden'">`}<div>${name(s.c.x)}<small>${s.c.x.reagents.map(([id,q])=>`${q}× ${esc(nameOf(id))}`).join(' + ')}</small></div></div></td><td>${s.n}</td><td class="src">${s.c.trainer?'Trainer':s.c.known?'You have it':`On the AH, ${plain(s.c.buy)}`}</td><td>${coin(s.cost)}</td><td>${coin(s.cost/(s.to-s.from))}</td><td>${s.back?coin(s.back):'<span class="m">–</span>'}</td></tr>`
  :`<tr><td><b>${s.from} to ${s.to}</b></td><td colspan="6" class="more" style="text-align:left">No recipe with a known price and starting skill. Ask your trainer what's orange here, or look for recipes from vendors and quests.</td></tr>`).join('');
 const mats=matNeeds(L.mats).map(([id,q])=>({id,q,u:priceOf(id,prof)})).map(m=>({...m,all:m.u==null?null:m.u*m.q+(srcOf(m.id)==='vendor'?0:bulkExtra(m.id,m.q,m.u))})).sort((a,b)=>(b.u||0)*b.q-(a.u||0)*a.q);
 $('lvMats').innerHTML=mats.map(m=>{const h=herbWhere(m.id)||oreWhere(m.id),b=srcOf(m.id)==='vendor'?null:buyable(m.id);return `<span class="chip" data-tt="${m.id}">${m.q.toLocaleString('en-GB')}× ${esc(nameOf(m.id))} ${m.u==null?'':coin(m.all)}${srcOf(m.id)==='vendor'?' · vendor':h?` · ${esc(h.text)}`:''}${b!=null&&b<m.q?` <span class="w" title="Past that you'll pay more">· ~${b.toLocaleString('en-GB')} near this price</span>`:''}</span>`}).join('');
 $('lvMake').innerHTML=L.make.length?`<h3>Make these along the way</h3><div class="chips">${L.make.map(m=>`<span class="chip mk" data-tt="${m.id}">⚒ ${Math.ceil(m.n-1e-9)}× ${esc(nameOf(m.id))} · ${PROFS[m.prof].label}</span>`).join('')}</div>`:'';
 $('lvRank').textContent=LVNOTE[prof]||RANKS}
{$('lvPick').innerHTML=Object.entries(PROFS).map(([k,v])=>`<button role="tab" data-v="${k}">${v.label}</button>`).join('');
 $('lvPick').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.lvProf=b.dataset.v;save();renderLevel()});
 for(const [id,k] of [['lvFrom','from'],['lvTo','to']])$(id).addEventListener('input',e=>{const p=lvProf();S.lv[p]={...S.lv[p],[k]:e.target.value};save();renderLevel()});
 $('lvSell').checked=!!S.lvSell;$('lvSell').addEventListener('change',e=>{S.lvSell=e.target.checked;save();renderLevel()});
 $('lvAdd').addEventListener('click',()=>{const undo=cartState(),p=lvProf(),L=levelPlan(p);for(const [id,q] of matNeeds(L.mats)){const k=id+':auto';S.list[k]=(S.list[k]||0)+q}save();renderShop();toast(`Added the materials for ${PROFS[p].label} ${L.from} to ${L.to} to your shopping list`,undo)})}
