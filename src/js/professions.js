// ---------- profession tabs ----------
const few=n=>n<10?+n.toFixed(1):Math.round(n).toLocaleString('en-GB');
// "3g to 12g", when the cautious and hopeful figures are far enough apart to matter
const rangeOf=r=>r.inc==null||!(r.incHi-r.incLow>Math.max(100,Math.abs(r.inc)*.1))?'':r.inc-r.incLow<Math.abs(r.inc)*.02?`up to ${short(r.incHi)}`:`${short(r.incLow)} to ${short(r.incHi)}`;
const short=c=>{const a=Math.abs(c),s=c<0?'−':'';return s+(a>=1e5?Math.round(a/1e4)+'g':a>=1e4?(a/1e4).toFixed(1)+'g':a>=100?Math.round(a/100)+'s':Math.round(a)+'c')};
const rangeText=r=>rangeOf(r)?`<small class="m" style="display:block" title="Low: you sell at the lowest listing, and only the sales tk.gg could confirm were real. High: the last 24 hours' sales repeat.">${rangeOf(r)}</small>`:'';
const supplyText=r=>r.supply?`<small class="w" style="display:block;white-space:normal" title="You'd need ${r.supply.need.toLocaleString('en-GB')} ${esc(nameOf(r.supply.id))} a day; about ${r.supply.have.toLocaleString('en-GB')} are listed near this price. The dearer ones after that are counted in the profit">mats for ~${r.supply.crafts}</small>`:'';
// everything the table can be sorted by; the ones without a column are in the row you click open
const sortKeys=prof=>{const mc=PROFS[prof].mc,n=prof==='cooking'?'100 crafts':'a stack';return{p100:mc?'Profit / 100 with Master Chef':'Profit / stack',p100n:mc?'Profit / 100 without Master Chef':0,inc:'Profit / day',p1:mc?'Profit / craft':0,p0:mc?0:'Profit / craft',margin:'Margin',sell:'Sells for',spd:'Sold / day',cost:'Mats / craft',verdict:'Verdict',name:'Name',
 c100:'Cost of '+n,days:'Days to sell '+n,sellSig:'Price vs 7 days',matSig:'Mats vs 7 days',bwSave:'Saving on Blackwater mats',learn:'Cost to learn'}};
// the column says which bonus its numbers include
const mcHead=()=>+S.mc>0?`Profit / 100 + ${+S.mc}% MC`:'Profit / 100, no MC';
const sortDir=k=>['name','days','cost','c100','matSig','learn'].includes(k)?1:-1;
function buildTab(prof){
 const mc=PROFS[prof].mc;
 $('t-'+prof).innerHTML=`<div class="cards" id="cards-${prof}"></div>
 <div class="filters">
  <input type="search" id="q-${prof}" placeholder="Search recipes or materials" aria-label="Search ${PROFS[prof].label} recipes">
  <label>Show <select id="view-${prof}"><option value="all">All recipes (crossed out ones faded)</option><option value="mine">Only recipes I have</option><option value="need">Recipes I don't have yet</option><option value="star">★ Starred only</option><option value="crossed">Crossed out only</option></select></label>
  ${prof==='cooking'?`<label>Buff <select id="stat-cooking"><option value="">All foods</option><option value="top">Top-tier buffs only</option>${Object.entries(STATS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>`:''}
  <label><input type="checkbox" id="sell-${prof}"> Only items that sell on the AH</label>
  <label><input type="checkbox" id="out-${prof}"> Hide outliers</label>
  ${prof==='alchemy'?'<label title="Transmutes share one cooldown, so only one can be done at a time"><input type="checkbox" id="xm-alchemy"> Show transmutes</label>':''}
  ${prof==='cooking'?'<label title="For when your Iron Oven is on cooldown: hides recipes that need it and leaves them out of the cards"><input type="checkbox" id="oven-cooking"> Hide Iron Oven recipes</label>':''}
  <label>Sort by <select id="sort-${prof}">${Object.entries(sortKeys(prof)).filter(([,l])=>l).map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label>
  <span class="sorthint" id="hint-${prof}"></span>
 </div>
 <div class="tw"><table id="tbl-${prof}"><thead><tr>
  <th data-k="name">Recipe</th><th data-k="p100" title="${mc?'Profit on 100 crafts, with the Master Chef bonus in Settings. Underneath: without it':'Profit on one full stack; one item for gear and other things that don\'t stack'}. Recipes on a long cooldown have none">${mc?mcHead():'Profit / stack'}</th><th data-k="inc" title="Profit per day at your share of daily sales. Underneath: from selling at the lowest listing with only confirmed sales, up to the last 24 hours' sales repeating">Profit / day</th><th data-k="sell" title="What you'd list it at: 1c under the lowest listing, ignoring a stray cheap one">Sells for</th><th data-k="spd" title="Units your auction house sells a day, not auctions: 5 stacks of 100 count as 500. Averaged over the last 7 full days">Sold / day</th>
  <th data-k="cost">Mats / craft</th><th data-k="${mc?'p1':'p0'}"${mc?' title="With your Master Chef bonus"':''}>Profit / craft</th><th data-k="margin">Margin</th><th data-k="verdict">Verdict</th>
 </tr></thead><tbody></tbody></table></div>
 <p class="note">✕ crosses out a recipe you don't have, ★ stars one you make regularly, <b>I have this recipe</b> marks one you've learned (trainer recipes start marked), 🛒 adds a batch to your shopping list. Chips under a recipe are its auction house materials: <b class="g">▼ green</b> = 10%+ under its 7-day average (good time to buy), <b class="w">▲ amber</b> = 10%+ over, <b class="mkc">⚒</b> = cheaper to make yourself. Click a row for each material's price, days to sell, 7-day trends and where to learn it.${mc?' Profit / craft includes Master Chef bonus dishes (never on making the Iron Oven, Cookie\'s Feast, Journeyman Campfire or Expert Campfire).':''}</p>`;
 const q=$('q-'+prof),v=$('view-'+prof),sl=$('sell-'+prof);q.value=S.q[prof]||'';v.value=S.view[prof];sl.checked=S.sellable[prof]!==false;
 q.addEventListener('input',()=>{S.q[prof]=q.value;save();renderProf(prof)});
 v.addEventListener('change',()=>{S.view[prof]=v.value;save();renderProf(prof)});
 sl.addEventListener('change',()=>{S.sellable[prof]=sl.checked;save();renderProf(prof)});
 const ho=$('out-'+prof);ho.checked=!!(S.hideOut||{})[prof];ho.addEventListener('change',()=>{S.hideOut=Object.assign({},S.hideOut,{[prof]:ho.checked});save();renderProf(prof)});
 if(prof==='alchemy'){const xm=$('xm-alchemy');xm.checked=!!S.showXm;xm.addEventListener('change',()=>{S.showXm=xm.checked;save();renderProf(prof)})}
 if(prof==='cooking'){const ov=$('oven-cooking');ov.checked=!!S.hideOven;ov.addEventListener('change',()=>{S.hideOven=ov.checked;save();renderProf(prof)});const st=$('stat-cooking');st.value=S.stat||'';st.addEventListener('change',()=>{S.stat=st.value;save();renderProf(prof)})}
 const tbl=$('tbl-'+prof);
 tbl.querySelector('thead').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;const s=S.sort[prof];S.sort[prof]={k,d:s.k===k?-s.d:sortDir(k)};save();renderProf(prof)});
 $('sort-'+prof).addEventListener('change',e=>{S.sort[prof]={k:e.target.value,d:sortDir(e.target.value)};save();renderProf(prof)});
 tbl.querySelector('tbody').addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b){const rid=+b.dataset.rid,act=b.dataset.act;if(act==='know')setHave(prof,rid,b.getAttribute('aria-pressed')!=='true');else{toggle(act,prof,rid);if(act==='cross'&&crossed(prof,rid))S.know[prof]=(S.know[prof]||[]).filter(x=>x!==rid);save()}
  renderAll();const again=tbl.querySelector(`[data-act="${act}"][data-rid="${rid}"]`);if(again)again.focus({preventScroll:true});return}if(e.target.closest('a'))return;const tr=e.target.closest('tr[data-rid]');if(!tr)return;const k=prof+tr.dataset.rid;open.has(k)?open.delete(k):open.add(k);renderProf(prof)});
}
// where a sales figure isn't a full week's, and how much of it is certain
function soldText(s){if(s.v==null||S.sales==='tsm')return '';const n=x=>Math.round(x).toLocaleString('en-GB');
 return s.from==='ahl'?AHL_EST:s.from==='region'?REGION_AVG
  :(S.sales==='avg'&&s.sure>0&&s.sure<s.v*.95?`<small class="m" style="display:block" title="Sales tk.gg is certain of. The rest left the auction house looking like sales, but a few could be cancelled auctions">${n(s.sure)} confirmed</small>`:'')+(s.from==='day'&&S.sales!=='day'?'<small class="m" style="display:block" title="Its 7-day average hasn\'t loaded, or it\'s too new to have one">last 24h</small>':'')}
// a warning where more is listed than sells in a couple of days
function crowdText(id){const d=stockDays(id),c=crowding(id);return c>.55?'':`<small class="w" style="display:block" title="${Math.round(d)} days of sales are already listed, so many auctions won't sell. Your share is counted as ${+(shareOf(id)*100).toFixed(1)}% instead of ${+S.share||20}%">${Math.round(d)} days listed</small>`}
// what the table leaves out, in the row you click open
function recFacts(prof,r){const f=(l,v,t='')=>v==null?'':`<div${t?` title="${esc(t)}"`:''}><small>${l}</small>${v}</div>`,cook=prof==='cooking',n=cook?'100 crafts':r.stk>1?'a stack of '+r.stk:'one',unk=r.stkUnk?'Stack size not found in the game data, so costed as 1':'',q=P[r.product]&&P[r.product].qty;
 const mats=r.matSig==null?null:r.matSig<=-.1?`<span class="badge buy">Buy now ${Math.round(r.matSig*100)}%</span>`:r.matSig>=.1?`<span class="badge wait">Pricey +${Math.round(r.matSig*100)}%</span>`:`<span class="badge norm">Normal ${r.matSig>0?'+':''}${Math.round(r.matSig*100)}%</span>`;
 return `<div class="dfacts">${f('Price vs 7 days',r.sellSig==null?null:pct(r.sellSig))}${f('Mats vs 7 days',mats)}
  ${f('Mats via Blackwater',r.bwSave==null?null:`${coin(r.bwCost)} <span class="${r.bwSave>=1?'g':r.bwSave<=-1?'w':'m'}">${Math.abs(r.bwSave)<1?'same':(r.bwSave>0?'saves ':'costs ')+plain(Math.abs(r.bwSave))}</span>`)}
  ${PROFS[prof].mc&&!r.nomc&&+S.mc>0?f('Profit without Master Chef',coin(r.p0)):''}
  ${r.cd?f(r.salt?'Salt Shaker':'Cooldown','1 craft / '+fmtH(r.cdh)):f('Cost of '+n,r.c100==null?null:coin(r.c100),unk)+f('Days to sell '+n,r.days==null?null:`<span class="${r.days>3?'w':''}">${r.days<1?'under 1':r.days.toFixed(1)}</span>`)}
  ${f('Listed now',q==null?null:q.toLocaleString('en-GB'))}${f('Learn from',r.trainer?'Trainer':r.patAH?`Pattern on AH ${coin(r.patAH.p)}`:r.pattern?'Recipe item':'Quest, reputation or other')}</div>`}
// one material per line; its cells line up with the lines above and below
function matRow(p,prof){const odd=p.isV||p.made?null:oddPrice(p.r),bw=bwOf(p.r)!=null&&!p.isV&&!p.made;
 return `<span class="mat"><span>${icon(p.r,1)} <span class="mq">${p.q}×</span> ${link(p.r,nameOf(p.r))}</span><span class="m">${p.isV||p.made?'':houseName()}</span><span class="mp">${coin(p.u)}</span><span>${p.made?'<span class="badge mk">⚒ Craft it</span>':vbadge(p.r,prof)}</span>${p.made?`<span class="m mnote">${makeText(p.r,prof)}${p.buy!=null?` · ${plain(p.buy)} to buy`:' · none for sale'}</span>`:bw?`<span class="m">Blackwater</span><span class="mp">${coin(bwOf(p.r))}</span><span>${bwCmp(p.r)}</span>`:''}${odd?`<span class="w" style="grid-column:2/5" title="Far from its price over the last 7 days, so it may not last. The cost here uses today's price">${houseName()} usually ${plain(odd)}</span>`:''}</span>`}
function renderProf(prof){
 const mc=PROFS[prof].mc,all=calc(prof),view=S.view[prof],q=(S.q[prof]||'').toLowerCase().trim();
 const keep=r=>prof==='cooking'&&r.star&&!r.cross;
 let rows=all.filter(r=>keep(r)||(view==='all'?true:view==='crossed'?r.cross:view==='star'?r.star&&!r.cross:view==='need'?!r.known&&!r.cross:r.known));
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
 const cols=9;
 const tb=$('tbl-'+prof).querySelector('tbody');
 tb.innerHTML=rows.map(r=>{const q2=P[r.product]?P[r.product].q:(TKI[r.product]?({UNCOMMON:2,RARE:3,EPIC:4}[TKI[r.product].q]||1):1);const sub=[(prof==='cooking'&&COOK[r.name]?COOK[r.name][0]:BUFF[r.product])||(r.skill?'Skill '+r.skill:''),r.qty>1?'makes '+r.qty:''].filter(Boolean).join(' · ');
  return `<tr data-rid="${r.rid}" class="${r.cross?'crossed':''}${r.out?' outlier':''}" ${r.out?`title="Ignored as an outlier: ${esc(r.outWhy)}"`:''} style="cursor:pointer">
  <td><div class="nm"><span class="caret">${open.has(prof+r.rid)?'▾':'▸'}</span>${icon(r.product)}<div class="q${q2}">${link(r.product,r.name)} <button class="ib${r.star?' on':''}" data-act="stars" data-rid="${r.rid}" title="${r.star?'Unstar':'Star: I make this regularly'}" aria-pressed="${r.star}">★</button><button class="ib x" data-act="cross" data-rid="${r.rid}" title="${r.cross?'I have this recipe again':'Cross out: I don\'t have this recipe'}">${r.cross?'↺':'✕'}</button>${cartBtn(`craft:${prof}:${r.rid}:${batchOf(r)}`,`Add ${batchOf(r)} craft${batchOf(r)===1?'':'s'} to your shopping list`)}
   <small>${`<button class="have" data-act="know" data-rid="${r.rid}" aria-pressed="${r.known}" title="${r.known?(r.tsm?'TSM has seen that you know this':r.trainer&&r.tsm==null?'A trainer teaches this, so it starts as yours':'You have this recipe')+'. Press if you don\'t':'Press if you\'ve learned this recipe, so the desk can recommend it'}">${r.known?'✓ I have this':'I have this recipe'}</button> `}${esc(sub)}${r.cdh!=null?` · <span class="w">${r.salt?'1 per 3 days (Salt Shaker)':(r.cd?'1 per '+fmtH(r.cdh):fmtH(r.cdh)+' cooldown')+(r.xm?' · shared with all transmutes':'')}</span>`:''}${r.out?` · <span class="w" style="white-space:normal">⚠ ${esc(r.outWhy)}</span>`:''}${prof==='cooking'?' '+stIcon(r.rid):''}</small><div class="chips">${r.parts.filter(p=>p.made||!p.isV).map(p=>p.made?madeChip(p.r):chip(p.r)).join('')}</div></div></div></td>
  <td><b>${coin(r.p100)}</b>${r.stk&&r.p100!=null?`<small class="m" style="display:block"${r.stkUnk?' title="Stack size not found in the game data, so costed as 1"':''}>${r.stk>1?'stack of '+r.stk:'one item'}</small>`:''}${mc&&+S.mc>0&&r.p100n!=null?`<small class="m" style="display:block">${r.nomc?'never gets MC':plain(r.p100n)+' without MC'}</small>`:''}</td>
  <td><b>${coin(r.inc)}</b>${rangeText(r)}${r.makes?`<small class="m" style="display:block">~${few(r.makes*r.yld)} sold</small>`:''}${supplyText(r)}</td>
  <td>${coin(r.sell)}${spikeText(r.product)}</td><td>${r.spd!=null?Math.round(r.spd).toLocaleString('en-GB')+(r.est?' <small class="m">est.</small>':'')+soldText(r.sl):'–'}${crowdText(r.product)}</td>
  <td>${coin(r.cost)}${r.nMade?`<small class="mkt" title="Making ${r.nMade} of the materials yourself instead of buying">⚒ ${r.subSave>0?'saves '+plain(r.subSave):'crafted'}</small>`:''}</td>
  <td><b>${coin(r.p1)}</b></td><td>${r.margin==null?'–':`<span class="${r.margin>=.2?'g':r.margin>=0?'w':'b'}">${(r.margin*100).toFixed(0)}%</span>`}</td><td>${V[r.verdict]}</td></tr>
  ${open.has(prof+r.rid)?`<tr class="det"><td colspan="${cols}">${recFacts(prof,r)}<div class="reags">${r.parts.map(p=>matRow(p,prof)).join('')}${r.dep>=1?`<span class="m" title="See Deposits under Help">Expected lost deposits: ${plain(r.dep)} each</span>`:''}${mc?`<span class="m">${r.nomc?'Master Chef never procs on this, makes '+r.qty+' per craft':'Makes '+r.yld.toFixed(2)+' per craft on average'}</span>`:''}</div></td></tr>`:''}`}).join('')+(total>LIM?`<tr><td colspan="${cols}" class="more">Showing the top ${LIM} of ${total}. Search or change the sort to see others.</td></tr>`:'')+(total?'':`<tr><td colspan="${cols}" class="more">Nothing matches. Try "All recipes" in Show, or untick "Only items that sell".</td></tr>`);
 if(mc)$('tbl-'+prof).querySelector('th[data-k=p100]').textContent=mcHead();
 // sorted column marker
 sortMark($('tbl-'+prof),k==='p100n'?'p100':k,d,'tbody tr[data-rid]');
 $('sort-'+prof).value=k;$('hint-'+prof).textContent=(k==='name'?(d>0?'A to Z':'Z to A'):d<0?'highest first':'lowest first');
 // cards: recipes you have, that sell
 const ok=all.filter(r=>!r.cross&&!r.out&&r.sell!=null&&!(prof==='cooking'&&S.hideOven&&r.oven)&&!r.xm);
 const byInc=ok.filter(r=>r.known&&r.inc>0&&(r.solid||r.star)).sort((a,b)=>b.inc-a.inc),by100=ok.filter(r=>r.known&&r.p100>0&&r.days!=null&&r.days<=7).sort((a,b)=>b.p100-a.p100),gem=ok.filter(r=>!r.known&&r.inc>0&&r.solid).sort((a,b)=>b.inc-a.inc)[0];
 const card=(l,r,v,s)=>r?`<div class="card"><div class="lbl">${l}</div>${icon(r.product)}<div><div class="v">${v}</div><div class="s">${esc(r.name)}${s?' · '+s:''}</div></div></div>`:`<div class="card"><div class="lbl">${l}</div><span></span><div class="s">Nothing yet</div></div>`;
 const perDay=r=>r?coin(r.inc)+'<small class="m" style="font-size:13px;font-weight:500"> / day</small>':'';
 const matIds=[...new Set(ok.filter(r=>r.star).flatMap(r=>r.parts.filter(p=>!p.isV&&!p.made).map(p=>p.r)))].map(id=>({id,s:sig(id)})).filter(x=>x.s!=null).sort((a,b)=>a.s-b.s);
 $('cards-'+prof).innerHTML=card('★ Recommended steady earner (profit per day)',byInc[0],perDay(byInc[0]),byInc[0]?`${rangeOf(byInc[0])?rangeOf(byInc[0])+' · ':''}sell ~${few(byInc[0].makes*byInc[0].yld)} a day · ${coin(byInc[0].p1/byInc[0].yld)} profit each`:'')
  +card(prof==='cooking'?'Best 100 crafts that sell within a week':'Best stack that sells within a week',by100[0],by100[0]?coin(by100[0].p100):'',by100[0]?`${by100[0].stk?'stack of '+by100[0].stk+' · ':''}costs ${coin(by100[0].c100)} · ${by100[0].days==null?'':by100[0].days<1?'sells in under a day':'~'+by100[0].days.toFixed(1)+' days to sell'}`:'')
  +card('💎 Worth learning: best earner you don\'t have',gem,perDay(gem),gem?`${gem.trainer?'from a trainer':gem.patAH?'pattern on AH '+coin(gem.patAH.p):gem.pattern?'needs its recipe item':'not from a trainer'} · ${(gem.margin*100).toFixed(0)}% margin`:'')
  +(matIds[0]?`<div class="card"><div class="lbl">Cheapest ★ material vs its 7-day average</div>${icon(matIds[0].id)}<div><div class="v ${matIds[0].s<=-.1?'g':''}">${(matIds[0].s*100).toFixed(0)}%</div><div class="s">${esc(nameOf(matIds[0].id))} · ${coin(ahOf(matIds[0].id))}</div></div></div>`:'');
}

