// ---------- flips: buy on Blackwater, sell on your own faction's AH ----------
// Umbral's item classes, by Blizzard's numbers. NC: ones that don't stack, so their sales are estimates
const ICLS={0:'Consumable',1:'Container',2:'Weapon',4:'Armor',5:'Reagent',6:'Projectile',7:'Trade Goods',9:'Recipe',11:'Quiver',12:'Quest',13:'Key',15:'Miscellaneous'},NC=new Set([1,2,4,9,11,13]);
// How many are listed near the lowest price. Umbral doesn't say, but half of them cost no more than the median, and the market value is
// the average of the cheapest 15%. Against real counts (5,937 items, 26 Dec 2026) this was well over for 0.2%, and otherwise right or low
const nearLow=({minp,mkt,med,qty})=>med<=minp*1.05?Math.max(1,Math.floor(qty*.5)):mkt<=minp*1.025?Math.max(1,Math.floor(qty*.15)):1;
async function loadFlips(){const none=t=>{$('flipT').querySelector('tbody').innerHTML=`<tr><td colspan="12" class="more">${t}</td></tr>`};
 if(S.faction==='neutral')return none('Flips need your faction\'s auction house: pick Alliance or Horde in Settings.');
 if(!meta.bwHouse)return none('Flips need Umbral Market, which isn\'t answering. '+triedAgain());
 $('hintF').textContent='Loading Blackwater listings…';
 try{const m=await bwItems(),g=k=>m.fields.indexOf(k),got={};
  for(const r of m.rows){const v=k=>r[g(k)];if(v('bkey')||!(v('minp')>0))continue;
   got[r[0]]={name:v('name'),q:v('q'),icon:v('icon')?`https://wow.zamimg.com/images/wow/icons/medium/${v('icon')}.jpg`:'',cls:ICLS[v('cls')]||'',nc:NC.has(v('cls')),ask:v('minp'),near:nearLow({minp:v('minp'),mkt:v('mkt'),med:v('med'),qty:v('qty')}),listed:v('qty'),median:v('med')}}
  TB=got;flipTs=Date.now();meta.flipOff=null}
 catch(e){meta.flipOff=e.message||'no answer';$('hintF').textContent=(flipTs?'Umbral Market isn\'t answering, so these flips are from the last time it did. ':'Flips need Umbral Market, which isn\'t answering. ')+triedAgain();if(S.tab==='home')renderHome();return}
 const cats=[...new Set(Object.values(TB).map(x=>x.cls).filter(Boolean))].sort();const fc=$('fcat');const cur=S.fcat||'';fc.innerHTML='<option value="">All</option>'+cats.map(c=>`<option>${esc(c)}</option>`).join('');fc.value=cur;
 renderFlips();if(S.tab==='home')renderHome();if(visitOk)markFlips()}
let _reag=null,_reagN=-1;function reagSet(){const n=Object.values(REC).reduce((s,a)=>s+a.length,0);if(_reag&&_reagN===n)return _reag;_reag=new Set();for(const p in REC)for(const x of REC[p])for(const [r] of x.reagents)_reag.add(r);_reagN=n;return _reag}
let _teach=null,_teachN=-1;function teachMap(){const n=Object.values(REC).reduce((s,a)=>s+a.length,0);if(_teach&&_teachN===n)return _teach;_teach={};for(const p in REC)for(const x of REC[p])for(const t of (x.taught_by||[]))_teach[t]={prof:p,name:x.name,rid:x.recipe};_teachN=n;return _teach}
function isRecipe(r){return r.cat==='Recipe'||!!teachMap()[r.id]||/^(Pattern|Plans|Schematic|Formula|Recipe|Manual|Blueprint):/.test(r.name)}
function teaches(id){const t=teachMap()[id];if(!t)return '';return `Teaches ${PROFS[t.prof].label}: ${t.name}${(learnt(t.prof,t.rid)||tsmKnows(t.prof,t.rid))&&!crossed(t.prof,t.rid)?' · you have this':''}${crossed(t.prof,t.rid)?' · you\'ve crossed this out (don\'t have it)':''}`}
function usedBy(id){const ps=[];for(const p in REC)if(REC[p].some(x=>x.reagents.some(z=>z[0]===id)))ps.push(PROFS[p].label);return ps.length?'Used in '+ps.join(', '):''}
function avg7All(id){const x=HALL[id];if(!x)return null;const prev=x.slice(-8,-1).filter(Boolean).map(v=>v[1]).filter(v=>v>0);return prev.length?prev.reduce((a,b)=>a+b,0)/prev.length:null}
function flipRows(){const cut=Math.max(0,+S.cut||0)/100,days=Math.max(.5,+S.fdays||2),out=[];
 for(const id in TB){const b=TB[id],a=FA[id];if(!a||!b.ask)continue;
  const ta=TA[id]||{};const a7=avg7All(+id)||ta.median||a.med||null;
  const raw=S.fsell==='mkt'?a.mkt:(a.minp?listAt(id,a):null);if(!raw||raw<=0)continue;
  const capped=a7&&raw>a7*1.25;const sell=capped?Math.round(a7*1.25):raw;
  const unit=sell*(1-cut)-depLoss(+id)-b.ask,roi=unit/b.ask;
  const avg=avgSold(+id),week=WK[id]&&WK[id].all,day=lastDay(id).all;
  const near=b.near||b.listed||1;const mineDay=avg*shareOf(id);const sugg=Math.max(0,Math.floor(Math.min(near,mineDay*days)));
  const outl=roi>3?'Return over 300%: check both prices':(a.qty!=null&&a.qty<3)?`Fewer than 3 on ${houseName()}: price unreliable`:(a7&&raw>a7*1.5)?`Price spike: ${houseName()} is ${Math.round((raw-a7)/a7*100)}% above its 7-day average and likely to drop`:null;
  const why=[];if(roi<.15)why.push('thin margin (under 15%)');if(a7&&Math.abs(raw-a7)/a7>.25)why.push(`${houseName()} price is ${Math.round((raw-a7)/a7*100)}% vs its 7-day average${capped?' (profit worked out at 7-day avg +25%)':''}`);if(avg<10)why.push('under 10 sold a day on '+houseName());if(near<5)why.push('only '+near+' near the Blackwater price');if(b.nc)why.push('gear: sales are estimates');if(week>0&&day!=null&&(day/week>3||day/week<1/3))why.push('sales in the last 24 hours are far from the 7-day average');if(mineDay<1)why.push('you\'d sell under 1 a day');
  const risk=why.length===0?0:why.length===1?1:2;
  out.push({raw,capped,id:+id,name:(a.n&&!/^Item \d+$/.test(a.n)?a.n:null)||(b.name&&!/^Item \d+$/.test(b.name)?b.name:null)||nameOf(+id),cat:b.cls||'',buy:b.ask,near,sell,a7,unit,roi,avg,mineDay,sugg,p20:unit*20,psug:unit*sugg,risk,why,flag:outl})}
 return out}
function renderFlips(){const on=[S.fsell==='mkt',+S.fmin>0,+S.fret>0,+S.fspd>0,S.fout!==false].filter(Boolean).length;$('fmoreN').textContent=on?`(${on} on)`:'';if(!flipTs)return;const q=(S.fq||'').toLowerCase().trim(),minU=(+S.fmin||0)*100,minS=+S.fspd||0;
 const REAG=reagSet();
 document.querySelectorAll('#fview button').forEach(b=>b.setAttribute('aria-selected',(S.fview||'all')===b.dataset.v));
 const minR=(+S.fret||0)/100;
 const TEACH=teachMap();
 let base=flipRows().filter(r=>r.roi>=minR&&(S.fview!=='reag'||REAG.has(r.id))&&(S.fview!=='recipe'||isRecipe(r))&&r.unit>0&&r.unit>=minU&&r.avg>=minS&&(!S.fcat||r.cat===S.fcat)&&(!q||r.name.toLowerCase().includes(q)));
 if(S.fout!==false)base=base.filter(r=>!r.flag);
 const rk=S.frisk2||'0',cnt=[0,1,2].map(n=>base.filter(r=>!r.flag&&r.risk===n).length);
 $('rchips').innerHTML=[['all','All risks',base.length],['0','Low risk',cnt[0]],['1','Medium risk',cnt[1]],['2','High risk',cnt[2]]].map(([v,l,n])=>`<button class="rchip r-${v}" data-r="${v}" aria-pressed="${rk===v}">${l}<small>${n.toLocaleString('en-GB')}</small></button>`).join('');
 let rows=rk==='all'?base:base.filter(r=>!r.flag&&r.risk===+rk);
 const st=S.sortF2&&!['run','qty','spd','p20'].includes(S.sortF2.k)?S.sortF2:{k:'unit',d:-1},{k,d}=st;
 rows.sort((a,b)=>{if(k==='name'||k==='cat')return d*String(a[k]).localeCompare(String(b[k]));let x=a[k],y=b[k];x=x??-1e15;y=y??-1e15;return d*(x-y)});
 const total=rows.length,LIM=300;const shown=rows.slice(0,LIM);const RL=['<span class="badge cook">Low</span>','<span class="badge thin">Medium</span>','<span class="badge skip">High</span>'];
 $('flipT').querySelector('tbody').innerHTML=shown.map(r=>`<tr class="${r.flag?'outlier':''}" title="${esc(r.flag?r.flag:r.why.length?'Risk: '+r.why.join('; '):'Low risk: steady sales, decent margin, plenty near the Blackwater price')}"><td><div class="nm">${icon(r.id)}<div>${link(r.id,r.name)} ${cartBtn(`item:${r.id}:${Math.max(1,r.sugg)}:bw`,`Add ${Math.max(1,r.sugg)} from Blackwater to your shopping list`)}${S.fview==='reag'?`<small class="m">${esc(usedBy(r.id))}</small>`:S.fview==='recipe'&&teaches(r.id)?`<small class="m">${esc(teaches(r.id))}</small>`:''}</div></div></td><td class="src">${esc(r.cat)}</td><td>${coin(r.buy)}</td><td>${r.near}</td><td>${coin(r.sell)}${r.capped?`<small class="w" style="display:block" title="Lowest ${houseName()} listing is ${plain(r.raw)}, well above its 7-day average, so profit uses the average +25%">listed ${plain(r.raw)}</small>`:''}</td><td>${coin(r.a7)}</td><td><b>${coin(r.unit)}</b></td><td><span class="${r.roi>=.2?'g':'w'}">${Math.round(r.roi*100)}%</span></td><td>${Math.round(r.avg).toLocaleString('en-GB')}${soldMark(r.id)}<small class="m" style="display:block">you ~${r.mineDay<10?r.mineDay.toFixed(1):Math.round(r.mineDay)}/day</small></td><td><b>${r.sugg}</b></td><td><b>${coin(r.psug)}</b>${r.sugg?`<small class="m" style="display:block">spend ${coin(r.buy*r.sugg)}</small>`:''}</td><td>${r.flag?'<span class="badge wait">⚠ Check</span>':RL[r.risk]}${!r.flag&&r.why.length?`<small class="m" style="display:block;white-space:normal;max-width:180px;text-align:right">${esc(r.why[0])}${r.why.length>1?' +'+(r.why.length-1):''}</small>`:''}</td></tr>`).join('')+(total>LIM?`<tr><td colspan="12" class="more">Showing the top ${LIM} of ${total}. Search or filter to narrow it down.</td></tr>`:'')+(total?'':'<tr><td colspan="12" class="more">No flips match right now. Try another risk level or lower the minimums.</td></tr>');
 const {idx,name:sortedBy}=sortMark($('flipT'),k,d);
 const ageA=meta.ts?Math.round((Date.now()-meta.ts)/60000):null;$('hintF').innerHTML=idx>=0?`${total.toLocaleString('en-GB')} flips · ${houseName()} prices ${ageA!=null?ageA+' min old':''} · <b class="w">check both auction houses in game before buying</b> · sorted by <b>${esc(sortedBy)}</b> (${d<0?'highest':'lowest'} first)`:'';
 const good=base.filter(r=>!r.flag&&r.sugg>=1);const bestOf=n=>good.filter(r=>r.risk===n).sort((a,b)=>b.psug-a.psug)[0];
 const card=(l,r,cls)=>r?`<div class="card" style="border-color:${cls}"><div class="lbl">${l}</div>${icon(r.id)}<div><div class="v">${coin(r.unit)}<small class="m" style="font-size:13px;font-weight:500"> per unit</small></div><div class="s">${esc(r.name)}</div><div class="s" style="color:var(--ink);margin-top:3px">Buy <b>${r.sugg}</b> at ${coin(r.buy)} on Blackwater, sell at ${coin(r.sell)} on ${houseName()} → <b>${coin(r.psug)}</b></div>${r.why.length?`<div class="s">${esc(r.why.join('; '))}</div>`:''}</div></div>`:`<div class="card"><div class="lbl">${l}</div><span></span><div class="s">Nothing right now</div></div>`;
 $('flipCards').innerHTML=card('Best low-risk flip',bestOf(0),'#1f6b43')+card('Best medium-risk flip',bestOf(1),'#6b4f1f')+card('Best high-risk flip (a gamble)',bestOf(2),'#6b1f1f');
}

