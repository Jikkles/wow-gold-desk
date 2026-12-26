// ---------- vendors: buy from a vendor and list on the AH, or buy on the AH and sell to a vendor ----------
// What a vendor pays, confirmed on Wowhead. tk.gg quotes some items for a stack of 5, so its figure
// alone would show profits that aren't there. Vendor prices don't change, so each item is asked for once.
let VS={};try{VS=JSON.parse(localStorage.getItem('jikkyvendorsell')||'{}')}catch(e){}
function sellPriceIn(tip){const i=tip.indexOf('Sell Price');if(i<0)return 0;const s=tip.slice(i).split('</div>')[0];
 return [['gold',10000],['silver',100],['copper',1]].reduce((t,[k,m])=>{const x=new RegExp('money'+k+'"?[^>]*>([\\d,]+)').exec(s);return t+(x?+x[1].replace(/,/g,'')*m:0)},0)}
// asks Wowhead what a vendor pays for one item, and remembers it
async function askVendor(id){try{const w=await getJSON(`https://nether.wowhead.com/forever/tooltip/item/${id}`);if(!w.tooltip)return false;VS[id]=sellPriceIn(w.tooltip);TT[id]=TT[id]||{wh:cleanWH(w.tooltip)};
 try{localStorage.setItem('jikkyvendorsell',JSON.stringify(VS))}catch(e){}return true}catch(e){return false}}
const askOf=id=>(FA[id]&&FA[id].minp)||(TA[id]||{}).ask||null;
function vendorBuys(){const cut=Math.max(0,+S.cut||0)/100;
 return [...new Set([...Object.keys(TKV),...Object.keys(VOVR)].map(Number))].map(id=>{const buy=vend(id),ask=askOf(id);if(buy==null||!ask)return null;
  const a7=avg7All(id),sell=Math.min(listAt(id,FA[id]),a7?a7*1.25:Infinity),unit=sell*(1-cut)-depLoss(id)-buy,avg=avgSold(id),mine=avg*shareOf(id);
  return{id,name:nameOf(id),buy,sell,unit,roi:unit/buy,avg,mine,day:unit*mine,qty:(FA[id]||{}).qty??null}}).filter(Boolean)}
function vendorSells(){const out=[];for(const id in TA){const t=TA[id],ask=askOf(id),known=VS[id],pays=known??t.sell;// "near" counts listings up to 5% over the lowest, so a thinner margin could lose money on some of them
  if(!ask||!pays||pays<ask*1.05)continue;
  const near=t.near||1,unit=pays-ask,total=unit*near;if(total<50)continue;out.push({id:+id,name:nameOf(+id),buy:ask,sell:pays,unit,roi:unit/ask,near,total,ok:known!=null})}
 return out.sort((a,b)=>b.total-a.total)}
// Works down the list until the top max are all confirmed. Ones that drop out let others in, so it looks again
// after each; asking for a longer list while it runs extends it. vsMax is 0 when nothing is running.
let vsMax=0;
async function checkVendorSells(max){if(vsMax){vsMax=Math.max(vsMax,max);return}vsMax=max;const tried=new Set();
 const show=()=>{if(S.tab==='vend')renderVend();if(S.tab==='home')renderHome()};
 try{while(tried.size<200){const r=vendorSells().slice(0,vsMax).find(r=>!r.ok&&!tried.has(r.id));if(!r)break;tried.add(r.id);
  if(await askVendor(r.id))show();
  await new Promise(z=>setTimeout(z,250))}}finally{vsMax=0}
 show()}
// ---------- where to buy: every vendor has the same price, so what differs is whether you're Honored there ----------
const CITIES=new Set([1519,1537,1657,1637,1638,1497]);
function whereToBuy(id){const base=baseVendor(id),who=SOLDBY[id];if(base==null||!who)return '';
 const mine=S.faction==='horde'?'H':'A',zones=side=>{const z=new Map();for(const v of who){const [name,zs,s,fac]=VNPC[v];if(s===side)for(const k of zs)z.set(k,[...(z.get(k)||[]),esc(name)+(!fac?' (no reputation)':VZONE[k].startsWith(fac)?'':` (${esc(fac)})`)])}
  return[...z].sort((a,b)=>CITIES.has(b[0])-CITIES.has(a[0])||VZONE[a[0]].localeCompare(VZONE[b[0]])).map(([k,n])=>`<li><b>${VZONE[k]}</b> <span class="m">${n.join(', ')}</span></li>`).join('')};
 const group=(title,l)=>l&&`<h4>${title}</h4><ul>${l}</ul>`;
 return `<div id="whereBuy"><h4>Where to buy it</h4><p>${S.hon?`<b>${coin(vend(id,true))}</b> from a vendor you're Honored with, <b>${coin(vend(id,false))}</b> from any other.`:`<b>${coin(vend(id))}</b> from any vendor.`} <span class="m">They all have the same price, ${plain(base)} each before discounts. Brackets show whose reputation counts, where it isn't the city's own.</span></p>
 ${S.faction==='neutral'?'':group(houseName()+' vendors',zones(mine))}${group('Neutral vendors',zones('N'))}</div>`}
function renderVend(){
 const view=S.vview||'buy',q=(S.vq||'').toLowerCase().trim(),T_=$('vendT'),buy=view==='buy';
 document.querySelectorAll('#vview button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===view));
 const cols=buy?[['name','Item'],['buy','Vendor price','After your vendor discount'],['sell','Sells for','1c under the lowest listing (a stray cheap one is ignored), or 25% over the 7-day average if that\'s lower'],['unit','Profit / unit','After the AH cut'],['roi','Return'],['avg','Avg sold / day'],['day','Profit / day','At your share of daily sales'],['qty','Listed']]
  :[['name','Item'],['buy','Lowest on the AH'],['sell','Vendor pays','Checked on Wowhead'],['unit','Profit / unit'],['roi','Return'],['near','Near that price','Units listed within 5% of the lowest price'],['total','Profit if you buy them all']];
 const sk=S.sortV&&S.sortV[view]||{k:buy?'day':'total',d:-1},all=buy?vendorBuys().filter(r=>r.unit>0||q):vendorSells(),waiting=buy?0:all.slice(0,60).filter(r=>!r.ok).length;
 const rows=all.filter(r=>(buy||r.ok)&&(!q||r.name.toLowerCase().includes(q))).sort((a,b)=>sk.k==='name'?sk.d*a.name.localeCompare(b.name):sk.d*((a[sk.k]??-1e15)-(b[sk.k]??-1e15)));
 T_.querySelector('thead').innerHTML=`<tr>${cols.map(([k,l,t])=>`<th data-k="${k}"${t?` title="${esc(t)}"`:''}>${l}</th>`).join('')}</tr>`;
 const n=v=>v==null?'–':v<10&&v%1?v.toFixed(1):Math.round(v).toLocaleString('en-GB'),cell=(k,r)=>k==='name'?`<div class="nm">${icon(r.id)}<div>${link(r.id,r.name)} ${cartBtn(`item:${r.id}:${Math.max(1,Math.round(buy?r.mine:r.near))}:${buy?'vendor':'ah'}`,`Add ${Math.max(1,Math.round(buy?r.mine:r.near))} to your shopping list`)}${buy&&SOLDBY[r.id]?`<br><button class="lk" data-where="${r.id}">Where to buy</button>`:''}</div></div>`:k==='roi'?`<span class="${r.roi>=.2?'g':r.roi>0?'w':'b'}">${Math.round(r.roi*100)}%</span>`:['avg','near','qty'].includes(k)?n(r[k])+(k==='avg'?regionMark(r.id):''):k==='day'||k==='total'||k==='unit'?`<b>${coin(r[k])}</b>`:coin(r[k]);
 T_.querySelector('tbody').innerHTML=rows.map(r=>`<tr>${cols.map(([k])=>`<td>${cell(k,r)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${cols.length}" class="more">${waiting&&vsMax?'Checking vendor prices on Wowhead…':!buy&&meta.tkOff&&!Object.keys(TA).length?'This list needs tk.gg, which isn\'t answering.':'Nothing makes a profit right now.'}</td></tr>`;
 sortMark(T_,sk.k,sk.d);
 $('hintV').textContent=waiting?(vsMax?`Checking ${waiting} more vendor price${waiting===1?'':'s'} on Wowhead…`:`${rows.length} item${rows.length===1?'':'s'} · ${waiting} more couldn't be checked on Wowhead; tried again at the next refresh`):`${rows.length} item${rows.length===1?'':'s'}`;
 $('vnote').textContent=buy?'Buy from a vendor, list on your AH. Vendor prices never move, so these are repeatable; a few vendors only carry a handful at a time. Profits are after your vendor discount and the AH cut.':'Listed on your AH for less than a vendor pays you, so there\'s no selling risk: buy it and take it to any vendor. Every vendor price shown has been confirmed on Wowhead. Listings go quickly, so check the price in game before you buy.';
}
{$('vendT').addEventListener('click',e=>{const b=e.target.closest('[data-where]');if(b)itemPanel(+b.dataset.where)});
 $('vview').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.vview=b.dataset.v;save();renderVend();if(S.vview==='sell')checkVendorSells(60)});
 $('vq').value=S.vq||'';$('vq').addEventListener('input',()=>{S.vq=$('vq').value;save();renderVend()});
 $('vendT').querySelector('thead').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;const v=S.vview||'buy',s=S.sortV&&S.sortV[v]||{k:v==='buy'?'day':'total',d:-1};S.sortV={...S.sortV,[v]:{k,d:s.k===k?-s.d:k==='name'?1:-1}};save();renderVend()})}
