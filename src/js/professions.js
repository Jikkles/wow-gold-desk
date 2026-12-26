// ---------- profession tabs ----------
const few=n=>n<10?+n.toFixed(1):Math.round(n).toLocaleString('en-GB');
// "3g to 12g", when the cautious and hopeful figures are far enough apart to matter
const rangeOf=r=>r.inc==null||!(r.incHi-r.incLow>Math.max(100,Math.abs(r.inc)*.1))?'':r.inc-r.incLow<Math.abs(r.inc)*.02?`up to ${short(r.incHi)}`:`${short(r.incLow)} to ${short(r.incHi)}`;
const short=c=>{const a=Math.abs(c),s=c<0?'−':'';return s+(a>=1e5?Math.round(a/1e4)+'g':a>=1e4?(a/1e4).toFixed(1)+'g':a>=100?Math.round(a/100)+'s':Math.round(a)+'c')};
const rangeText=r=>rangeOf(r)?`<small class="m" style="display:block" title="Low: you sell at the lowest listing. High: yesterday's sales repeat.">${rangeOf(r)}</small>`:'';
const supplyText=r=>r.supply?`<small class="w" style="display:block;white-space:normal" title="You'd need ${r.supply.need.toLocaleString('en-GB')} ${esc(nameOf(r.supply.id))} a day; about ${r.supply.have.toLocaleString('en-GB')} are listed near this price">mats for ~${r.supply.crafts}</small>`:'';
function buildTab(prof){
 const mc=PROFS[prof].mc;
 $('t-'+prof).innerHTML=`<div class="cards" id="cards-${prof}"></div>
 <div class="filters">
  <input type="search" id="q-${prof}" placeholder="Search recipes or materials" aria-label="Search ${PROFS[prof].label} recipes">
  <label>Show <select id="view-${prof}"><option value="all">All recipes (crossed out ones faded)</option><option value="mine">Only recipes I have</option><option value="star">★ Starred only</option><option value="crossed">Crossed out only</option></select></label>
  ${prof==='cooking'?`<label>Buff <select id="stat-cooking"><option value="">All foods</option><option value="top">Top-tier buffs only</option>${Object.entries(STATS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>`:''}
  <label><input type="checkbox" id="sell-${prof}"> Only items that sell on the AH</label>
  <label><input type="checkbox" id="out-${prof}"> Hide outliers</label>
  ${prof==='alchemy'?'<label title="Transmutes share one cooldown, so only one can be done at a time"><input type="checkbox" id="xm-alchemy"> Show transmutes</label>':''}
  ${prof==='cooking'?'<label title="For when your Iron Oven is on cooldown: hides recipes that need it and leaves them out of the cards"><input type="checkbox" id="oven-cooking"> Hide Iron Oven recipes</label>':''}
  <span class="sorthint" id="hint-${prof}"></span>
 </div>
 <div class="tw"><table id="tbl-${prof}"><thead><tr>
  <th data-k="name">Recipe</th><th data-k="inc" title="Profit per day at your share of daily sales. Underneath: from selling at the lowest listing, up to yesterday's sales repeating">Profit / day</th><th data-k="sell">Sells for</th><th data-k="sellSig">vs 7 days</th><th data-k="spd" title="Units sold per day">Sold / day</th>
  <th data-k="cost">Mats / craft</th><th data-k="bwSave" title="Mats per craft if bought on Blackwater instead. Sorts by the saving: first click = biggest saving first, second click = biggest extra cost first">Mats via Blackwater</th><th data-k="matSig">Mats vs 7 days</th><th data-k="p0">Profit / craft</th>${mc?'<th data-k="p1">Profit / craft + MC</th>':''}
  <th data-k="margin">Margin</th>${prof==='cooking'?`<th data-k="c100">Cost of 100</th><th data-k="p100">Profit 100${mc?' + MC':''}</th><th data-k="days" title="Days to sell 100 crafts' worth at your share of sales">Days to sell</th>`:`<th data-k="c100" title="Mats for one full stack of the item (20 for most goods, 5 or 10 for some potions, 1 for gear)">Cost / stack</th><th data-k="p100" title="Profit on one full stack of the item">Profit / stack</th><th data-k="days" title="Days to sell one stack at your share of sales">Days to sell</th>`}
  <th data-k="learn">Learn from</th><th data-k="verdict">Verdict</th>
 </tr></thead><tbody></tbody></table></div>
 <p class="note">✕ crosses out a recipe you don't have, ★ stars one you make regularly, 🛒 adds a batch to your shopping list. Chips under a recipe are its auction house materials: <b class="g">▼ green</b> = 10%+ under its 7-day average (good time to buy), <b class="w">▲ amber</b> = 10%+ over, <b class="mkc">⚒</b> = cheaper to make yourself. Click a row for each material's price.${mc?' "+ MC" adds Master Chef bonus dishes (never on making the Iron Oven, Cookie\'s Feast, Journeyman Campfire or Expert Campfire).':''}</p>`;
 const q=$('q-'+prof),v=$('view-'+prof),sl=$('sell-'+prof);q.value=S.q[prof]||'';v.value=S.view[prof];sl.checked=S.sellable[prof]!==false;
 q.addEventListener('input',()=>{S.q[prof]=q.value;save();renderProf(prof)});
 v.addEventListener('change',()=>{S.view[prof]=v.value;save();renderProf(prof)});
 sl.addEventListener('change',()=>{S.sellable[prof]=sl.checked;save();renderProf(prof)});
 const ho=$('out-'+prof);ho.checked=!!(S.hideOut||{})[prof];ho.addEventListener('change',()=>{S.hideOut=Object.assign({},S.hideOut,{[prof]:ho.checked});save();renderProf(prof)});
 if(prof==='alchemy'){const xm=$('xm-alchemy');xm.checked=!!S.showXm;xm.addEventListener('change',()=>{S.showXm=xm.checked;save();renderProf(prof)})}
 if(prof==='cooking'){const ov=$('oven-cooking');ov.checked=!!S.hideOven;ov.addEventListener('change',()=>{S.hideOven=ov.checked;save();renderProf(prof)});const st=$('stat-cooking');st.value=S.stat||'';st.addEventListener('change',()=>{S.stat=st.value;save();renderProf(prof)})}
 const tbl=$('tbl-'+prof);
 tbl.querySelector('thead').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;const s=S.sort[prof];S.sort[prof]={k,d:s.k===k?-s.d:(['name','days','cost','c100','matSig','learn'].includes(k)?1:-1)};save();renderProf(prof)});
 tbl.querySelector('tbody').addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b){toggle(b.dataset.act,prof,+b.dataset.rid);renderAll();return}if(e.target.closest('a'))return;const tr=e.target.closest('tr[data-rid]');if(!tr)return;const k=prof+tr.dataset.rid;open.has(k)?open.delete(k):open.add(k);renderProf(prof)});
}
function renderProf(prof){
 const mc=PROFS[prof].mc,all=calc(prof),view=S.view[prof],q=(S.q[prof]||'').toLowerCase().trim();
 const keep=r=>prof==='cooking'&&r.star&&!r.cross;
 let rows=all.filter(r=>keep(r)||(view==='all'?true:view==='crossed'?r.cross:view==='star'?r.star&&!r.cross:!r.cross));
 if(S.sellable[prof]!==false)rows=rows.filter(r=>keep(r)||r.sell!=null);
 if((S.hideOut||{})[prof])rows=rows.filter(r=>keep(r)||!r.out);
 if(prof==='cooking'&&S.hideOven)rows=rows.filter(r=>!r.oven);
 if(prof==='alchemy'&&!S.showXm)rows=rows.filter(r=>!r.xm);
 if(prof==='cooking'&&S.stat)rows=rows.filter(r=>keep(r)||COOK[r.name]&&(S.stat==='top'||COOK[r.name][1]===S.stat));
 if(q)rows=rows.filter(r=>(r.name+' '+r.parts.map(p=>nameOf(p.r)).join(' ')).toLowerCase().includes(q));
 const vs={cook:3,thin:2,skip:1,none:0,out:-1},{k,d}=S.sort[prof];
 const val=r=>k==='verdict'?vs[r.verdict]:k==='learn'?(r.trainer?0:r.patAH?r.patAH.p:1e12):r[k];
 rows.sort((a,b)=>{if(k==='name')return d*a.name.localeCompare(b.name);let x=val(a),y=val(b);x=x??(d>0?1e15:-1e15);y=y??(d>0?1e15:-1e15);return d*(x-y)});
 const total=rows.length,LIM=200;rows=rows.slice(0,LIM);
 const V={cook:'<span class="badge cook">Make</span>',thin:'<span class="badge thin">Thin</span>',skip:'<span class="badge skip">Skip</span>',none:'<span class="m">No price</span>',out:'<span class="badge wait">⚠ Outlier</span>'};
 const cols=mc?16:15;
 const tb=$('tbl-'+prof).querySelector('tbody');
 tb.innerHTML=rows.map(r=>{const q2=P[r.product]?P[r.product].q:(TKI[r.product]?({UNCOMMON:2,RARE:3,EPIC:4}[TKI[r.product].q]||1):1);const sub=[(prof==='cooking'&&COOK[r.name]?COOK[r.name][0]:BUFF[r.product])||(r.skill?'Skill '+r.skill:''),r.qty>1?'makes '+r.qty:''].filter(Boolean).join(' · ');
  return `<tr data-rid="${r.rid}" class="${r.cross?'crossed':''}${r.out?' outlier':''}" ${r.out?`title="Ignored as an outlier: ${esc(r.outWhy)}"`:''} style="cursor:pointer">
  <td><div class="nm">${icon(r.product)}<div class="q${q2}">${link(r.product,r.name)} <button class="ib${r.star?' on':''}" data-act="stars" data-rid="${r.rid}" title="${r.star?'Unstar':'Star: I make this regularly'}" aria-pressed="${r.star}">★</button><button class="ib x" data-act="cross" data-rid="${r.rid}" title="${r.cross?'I have this recipe again':'Cross out: I don\'t have this recipe'}">${r.cross?'↺':'✕'}</button>${cartBtn(`craft:${prof}:${r.rid}:${batchOf(r)}`,`Add ${batchOf(r)} craft${batchOf(r)===1?'':'s'} to your shopping list`)}
   <small>${esc(sub)}${r.cdh!=null?` · <span class="w">${r.salt?'1 per 3 days (Salt Shaker)':(r.cd?'1 per '+fmtH(r.cdh):fmtH(r.cdh)+' cooldown')+(r.xm?' · shared with all transmutes':'')}</span>`:''}${r.out?` · <span class="w">⚠ ${esc(r.outWhy)}</span>`:''}${prof==='cooking'?' '+stIcon(r.rid):''}</small><div class="chips">${r.parts.filter(p=>p.made||!p.isV).map(p=>p.made?madeChip(p.r):chip(p.r)).join('')}</div></div></div></td>
  <td><b>${coin(r.inc)}</b>${rangeText(r)}${r.mine?`<small class="m" style="display:block">~${few(r.mine)} sold</small>`:''}${supplyText(r)}</td>
  <td>${coin(r.sell)}</td><td>${pct(r.sellSig)}</td><td>${r.spd!=null?Math.round(r.spd).toLocaleString('en-GB')+(r.est?' <small class="m">est.</small>':''):'–'}</td>
  <td>${coin(r.cost)}${r.nMade?`<small class="mkt" title="Making ${r.nMade} of the materials yourself instead of buying">⚒ ${r.subSave>0?'saves '+plain(r.subSave):'crafted'}</small>`:''}</td><td>${r.bwSave==null?'<span class="m">–</span>':`${coin(r.bwCost)}<span class="bwv" style="color:${r.bwSave>=1?'var(--good)':r.bwSave<=-1?'var(--warn)':'var(--mute)'}">${Math.abs(r.bwSave)<1?'same':(r.bwSave>0?'saves ':'costs ')+plain(Math.abs(r.bwSave))+(r.cost?' ('+Math.round(Math.abs(r.bwSave)/r.cost*100)+'%)':'')}</span>`}</td><td>${r.matSig==null?'<span class="m">–</span>':r.matSig<=-.1?`<span class="badge buy">Buy now ${Math.round(r.matSig*100)}%</span>`:r.matSig>=.1?`<span class="badge wait">Pricey +${Math.round(r.matSig*100)}%</span>`:`<span class="badge norm">Normal ${r.matSig>0?'+':''}${Math.round(r.matSig*100)}%</span>`}</td>
  <td>${coin(r.p0)}</td>${mc?`<td><b>${coin(r.p1)}</b></td>`:''}<td>${r.margin==null?'–':`<span class="${r.margin>=.2?'g':r.margin>=0?'w':'b'}">${(r.margin*100).toFixed(0)}%</span>`}</td>
  <td>${r.cd?'<span class="m">–</span>':coin(r.c100)}${r.stk&&!r.cd?`<small class="m" style="display:block" title="${r.stkUnk?'Stack size not found in the game data, so costed as 1':'Max stack size in game'}">stack of ${r.stk}${r.stkUnk?' ?':''}</small>`:''}</td><td>${r.cd?`<span class="m" title="${r.salt?'Salt Shaker':'Cooldown'} limits this">${coin(r.p1)} per craft</span>`:`<b>${coin(r.p100)}</b>`}</td><td>${r.cd?`<span class="w">1 craft / ${fmtH(r.cdh)}</span>`:r.days==null?'–':`<span class="${r.days>3?'w':'m'}">${r.days<1?'<1':r.days.toFixed(1)}</span>`}</td>
  <td class="src">${r.trainer?'Trainer':r.patAH?`Pattern on AH ${coin(r.patAH.p)}`:'Recipe item'}</td><td>${V[r.verdict]}</td></tr>
  ${open.has(prof+r.rid)?`<tr class="det"><td colspan="${cols}"><div class="reags">${r.parts.map(p=>`<span>${icon(p.r,1)} ${p.q}× ${link(p.r,nameOf(p.r))} <span class="m">${p.isV||p.made?'':houseName()}</span> ${p.made?`${coin(p.u)} <span class="badge mk">⚒ Craft it</span> <span class="m">${makeText(p.r,prof)}${p.buy!=null?` · ${plain(p.buy)} to buy`:' · none for sale'}</span>`:`${coin(p.u)} ${vbadge(p.r,prof)}`}${bwOf(p.r)!=null&&!p.isV&&!p.made?` <span class="m">· Blackwater</span> ${coin(bwOf(p.r))} ${bwCmp(p.r)}`:''}</span>`).join('')}${r.dep>=1?`<span class="m" title="See Deposits under How it works">Expected lost deposits: ${plain(r.dep)} each</span>`:''}${mc?`<span class="m">${r.nomc?'Master Chef never procs on this, makes '+r.qty+' per craft':'Makes '+r.yld.toFixed(2)+' per craft on average'}</span>`:''}</div></td></tr>`:''}`}).join('')+(total>LIM?`<tr><td colspan="${cols}" class="more">Showing the top ${LIM} of ${total}. Search or change the sort to see others.</td></tr>`:'')+(total?'':`<tr><td colspan="${cols}" class="more">Nothing matches. Try "All recipes" in Show, or untick "Only items that sell".</td></tr>`);
 // sorted column marker
 const {idx,name:sortedBy}=sortMark($('tbl-'+prof),k,d,'tbody tr[data-rid]');
 $('hint-'+prof).innerHTML=idx>=0?`Sorted by <b>${esc(sortedBy)}</b> (${k==='bwSave'?(d<0?'biggest Blackwater saving first':'biggest Blackwater extra cost first'):(d<0?'highest':'lowest')+' first'})`:'';
 // cards: recipes you have, that sell
 const ok=all.filter(r=>!r.cross&&!r.out&&r.sell!=null&&!(prof==='cooking'&&S.hideOven&&r.oven)&&!r.xm);
 const byInc=ok.filter(r=>r.inc>0&&(r.solid||r.star)).sort((a,b)=>b.inc-a.inc),by100=ok.filter(r=>r.p100>0&&r.days!=null&&r.days<=7).sort((a,b)=>b.p100-a.p100),gem=byInc.filter(r=>!r.star&&r.solid)[0];
 const card=(l,r,v,s)=>r?`<div class="card"><div class="lbl">${l}</div>${icon(r.product)}<div><div class="v">${v}</div><div class="s">${esc(r.name)}${s?' · '+s:''}</div></div></div>`:`<div class="card"><div class="lbl">${l}</div><span></span><div class="s">Nothing yet</div></div>`;
 const perDay=r=>r?coin(r.inc)+'<small class="m" style="font-size:13px;font-weight:500"> / day</small>':'';
 const matIds=[...new Set(ok.filter(r=>r.star).flatMap(r=>r.parts.filter(p=>!p.isV&&!p.made).map(p=>p.r)))].map(id=>({id,s:sig(id)})).filter(x=>x.s!=null).sort((a,b)=>a.s-b.s);
 $('cards-'+prof).innerHTML=card('★ Recommended steady earner (profit per day)',byInc[0],perDay(byInc[0]),byInc[0]?`${rangeOf(byInc[0])?rangeOf(byInc[0])+' · ':''}sell ~${few(byInc[0].mine)} a day · ${coin(byInc[0].p1/byInc[0].yld)} profit each`:'')
  +card(prof==='cooking'?'Best 100 crafts that sell within a week':'Best stack that sells within a week',by100[0],by100[0]?coin(by100[0].p100):'',by100[0]?`${by100[0].stk?'stack of '+by100[0].stk+' · ':''}costs ${coin(by100[0].c100)} · ${by100[0].days==null?'':by100[0].days<1?'sells in under a day':'~'+by100[0].days.toFixed(1)+' days to sell'}`:'')
  +card('💎 Hidden gem: best earner you haven\'t starred',gem,perDay(gem),gem?`${gem.trainer?'from a trainer':gem.patAH?'pattern on AH '+coin(gem.patAH.p):'needs its recipe item'} · ${(gem.margin*100).toFixed(0)}% margin`:'')
  +(matIds[0]?`<div class="card"><div class="lbl">Cheapest ★ material vs its 7-day average</div>${icon(matIds[0].id)}<div><div class="v ${matIds[0].s<=-.1?'g':''}">${(matIds[0].s*100).toFixed(0)}%</div><div class="s">${esc(nameOf(matIds[0].id))} · ${coin(ahOf(matIds[0].id))}</div></div></div>`:'');
}

