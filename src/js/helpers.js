// ---------- helpers ----------
function coin(c){if(c==null||!isFinite(c))return '<span class="m">–</span>';const neg=c<0;c=Math.round(Math.abs(c));const g=Math.floor(c/10000),s=Math.floor(c%10000/100),cc=c%100;let o=[];if(g)o.push(`<span class="gc">${g.toLocaleString('en-GB')}g</span>`);if(s||g)o.push(`<span class="sc">${s}s</span>`);if(g<100)o.push(`<span class="cc">${cc}c</span>`);return `<span class="coin${neg?' b':''}">${neg?'−':''}${o.join(' ')}</span>`}
const plain=c=>coin(c).replace(/<[^>]+>/g,'');
const pct=v=>v==null||!isFinite(v)?'<span class="m">–</span>':`<span class="${v<=-.1?'g':v>=.1?'w':'m'}">${v>0?'+':''}${(v*100).toFixed(0)}%</span>`;
const nameOf=id=>(P[id]&&P[id].n)||(FA[id]&&FA[id].n)||(TB[id]&&TB[id].name)||(TKI[id]&&TKI[id].name)||('#'+id);
let ICO={};try{ICO=JSON.parse(localStorage.getItem('jikkyicons')||'{}')}catch(e){}
function icon(id,sm){const c='ico'+(sm?' sm':'');if(ICO[id]&&!(P[id]&&P[id].icon)&&!(FA[id]&&FA[id].icon))return `<img data-tt="${id}" class="${c} iq${qOf(id)}" src="https://wow.zamimg.com/images/wow/icons/medium/${esc(ICO[id])}.jpg" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;const ic=(P[id]&&P[id].icon)||(FA[id]&&FA[id].icon);if(!ic&&TB[id]&&TB[id].icon)return `<img data-tt="${id}" class="${c} iq${qOf(id)}" src="${esc(TB[id].icon)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;if(ic)return `<img data-tt="${id}" class="${c} iq${qOf(id)}" src="https://wow.zamimg.com/images/wow/icons/medium/${esc(ic)}.jpg" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;if(TKI[id]&&TKI[id].icon)return `<img data-tt="${id}" class="${c} iq${qOf(id)}" src="${esc(TKI[id].icon)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;return `<span data-tt="${id}" class="${c}"></span>`}
const QS={POOR:0,COMMON:1,UNCOMMON:2,RARE:3,EPIC:4,LEGENDARY:5};
function qOf(id){for(const src of [P,FA,PB]){const x=src[id];if(x&&x.q!=null&&!isNaN(+x.q))return +x.q}const t=TB[id]||TKI[id];if(t&&t.q!=null)return isNaN(+t.q)?(QS[String(t.q).toUpperCase()]??1):+t.q;return 1}
const link=(id,n)=>`<a class="qa${qOf(id)}" data-tt="${id}" href="https://umbralmarket.com/forever/item/${id}" target="_blank" rel="noopener">${esc(n)}</a>`;
// each discount comes off what the last one left, so two of 10% make 19%, not 20%. Classic's PvP rank discount isn't in WoW Forever
function disc(hon=S.hon){return 1-(hon?.9:1)*(1-(+S.bart||0)/100)}
const discPct=()=>Math.round(disc()*1000)/10+'%';
function baseVendor(id){return VOVR[id]!=null?VOVR[id]:(TKV[id]!=null?TKV[id]:null)}
// the game rounds a discounted price up to a whole copper, on what it sells at once: 5 of some things
const FIVES=new Set([159,1179,2678,3371,3372,8925,18256,17194,8766]);
function vend(id,hon=S.hon){const b=baseVendor(id),n=FIVES.has(+id)?5:1;return b==null?null:Math.ceil(b*n*(1-disc(hon))-1e-6)/n}
function ahOf(id){const p=P[id];if(p&&p[S.basis]>0)return p[S.basis];if(p&&p.minp>0)return p.minp;const t=T[id];return t&&t.ask>0?t.ask:null}
// What you'd list one at: 1c under the lowest. A few strays that would sell within a couple of hours are ignored, and you'd go
// 1c under the next price instead (never over the market value). near and next are only known when both feeds saw the same listings.
function listAt(id,p=P[id]||FA[id]||{}){const low=p.minp>0?p.minp:(TA[id]||T[id]||{}).ask;if(!(low>0))return ahOf(id);
 const stray=p.near!=null&&p.next>low&&p.near<=Math.max(2,avgSold(id)*.1);return Math.max(1,stray?Math.max(low,Math.min(p.next-1,p.mkt>0?p.mkt:Infinity)):low-1)}
// The middle price of the last 7 full days, so a day or two of odd prices doesn't move it. k: 0 lowest, 1 market value, 2 median
function weekMid(id,k=1){const v=(HALL[id]||[]).slice(-8,-1).filter(Boolean).map(x=>x[k]).filter(x=>x>0).sort((a,b)=>a-b);return v.length<4?null:v[v.length>>1]}
const ODD=1.5;// this many times the usual price, or that far under it, is an odd one
// What to count on getting for one. When the cheap listings sell out the lowest price can double for an hour, then drop back before
// yours sells, so a price that far over the usual counts as the usual. Flips and Vendors have their own limits and use listAt
function sellAt(id,p){const v=listAt(id,p),u=weekMid(id);return u&&v>=u*ODD?Math.round(u):v}
function spikeText(id,p){const v=listAt(id,p);return v>sellAt(id,p)?`<small class="w" style="display:block" title="The lowest listing is far above this item's usual price, so it may not last. The usual price over the last 7 days is used instead">listed ${plain(v)}</small>`:''}
function bwOf(id){if(!S.useBW||S.faction==='neutral')return null;const p=PB[id];if(p&&p[S.basis]>0)return p[S.basis];if(p&&p.minp>0)return p.minp;return null}
function srcOf(id){const v=vend(id);if(v==null)return 'ah';const a=ahOf(id);return a!=null&&a<v?'ahcheap':'vendor'}
function bwBuy(id,prof){if(prof==='leatherworking'&&S.ownSalt&&id===REFINED)return priceOf(id,prof);const v=vend(id),b=bwOf(id),a=ahOf(id);const c=[v,b].filter(x=>x!=null);if(!c.length)return a;return Math.min(...c)}
function bwTag(id){const a=ahOf(id),b=bwOf(id);if(a==null||b==null||srcOf(id)==='vendor')return '';const d=(b-a)/a;return Math.abs(d)<.05?'':`<span class="bwm">· BW ${d>0?'+':''}${Math.round(d*100)}%</span>`}
function bwCmp(id){const a=ahOf(id),b=bwOf(id);if(a==null||b==null)return '';const d=(b-a)/a;if(Math.abs(d)<.05)return '<span class="badge norm">same as '+houseName()+'</span>';return `<span class="badge ${d<0?'bwb':'wait'}" title="Compared with the ${houseName()} AH price">${Math.abs(Math.round(d*100))}% ${d<0?'cheaper':'dearer'} than ${houseName()}</span>`}
const houseName=()=>S.faction==='horde'?'Horde':'Alliance';
function priceOf(id,prof){if(prof==='leatherworking'&&S.ownSalt&&id===REFINED){const d=ahOf(DEEPROCK);if(d!=null)return d}const v=vend(id),a=ahOf(id);if(v!=null)return a!=null&&a<v?a:v;return a}
function avg7(id){const h=H[id];if(!h)return null;const k=S.basis==='minp'?0:S.basis==='med'?2:1;const prev=h.slice(-8,-1).filter(Boolean).map(x=>x[k]).filter(x=>x>0);return prev.length?prev.reduce((a,b)=>a+b,0)/prev.length:null}
function sig(id){const p=ahOf(id),a=avg7(id);return p&&a?(p-a)/a:null}
// Units sold a day at your own auction house: its average over 7 full days if this browser has one (see sales.js), else the last 24 hours.
// all: everything tk.gg counts as sold. sure: only what it could confirm, which misses many real sales. TSM's figure averages every
// house in the region and runs far lower, so it's only used if picked, or when tk.gg has nothing
const lastDay=id=>{const t=T[id]||TA[id]||{};return{all:t.vol??null,sure:t.sure??null}};
const soldIn=x=>S.sales==='sure'&&x.sure>0?x.sure:x.all;
function salesOf(id){const tsm=(P[id]||FA[id]||{}).spd??null,day=lastDay(id),w=S.sales==='day'?null:WK[id];
 if(S.sales==='tsm'&&tsm!=null)return{v:tsm,est:false,from:'region',sure:null};
 const x=w||day,v=soldIn(x);if(v==null&&AHS[id])return{v:AHS[id],est:false,from:'ahl',sure:null};if(v==null)return{v:tsm,est:tsm!=null,from:'region',sure:null};
 return{v,est:v>0&&!(x.sure>0),from:w?'week':'day',sure:x.sure>0?x.sure:null}}
const avgSold=id=>salesOf(id).v??0;
// beside a sales figure that's the region's average because there's none for your own house
const REGION_AVG='<small class="w" style="display:block" title="No sales data for your auction house, so this is the average of every auction house in the region. It usually runs far too low">region avg</small>';
// and one worked out from AHledger's table (see ahlSales)
const AHL_EST='<small class="m" style="display:block" title="Estimated from AHledger\'s figures for your auction house over 7 days. Usually within twice the real number">AHledger est.</small>';
const soldMark=id=>S.sales!=='tsm'&&salesOf(id).from==='ahl'?AHL_EST:regionMark(id);
const regionMark=id=>{const s=salesOf(id);return S.sales!=='tsm'&&s.v!=null&&s.from==='region'?REGION_AVG:''};
// when a feed that's down is tried again
const triedAgain=()=>S.auto?'It\'s checked again every 2 minutes.':'Press Refresh prices to try again.';
// Selling what you farm: your AH only buys so many a day, so each hour gets your share of a day's sales spread over the hours you farm. Any more goes to a vendor.
const hoursDay=()=>+S.gatherH>0?+S.gatherH:2;
// Your share of an item's sales. The fuller the market, the fewer auctions sell: on real data (1,598 items, 26 Dec 2026) the part that
// sells before expiring was about 26% with a day of stock listed, 13% with 2.4 days, 9% with 3.7 and 4% with 7.7
const FULL_DAYS=1,CROWD=.85;
const stockDays=id=>{const q=(P[id]||FA[id]||{}).qty??(TA[id]||{}).listed,v=avgSold(id);return q>0&&v>0?q/v:null};
const crowding=id=>{const d=stockDays(id);return d>FULL_DAYS?(FULL_DAYS/d)**CROWD:1};
// (with TSM connected, what you've really won stands in for the guess: see tsm.js)
const shareOf=id=>{const guess=Math.min(100,Math.max(1,+S.share||20))/100*(id==null?1:crowding(id));return id==null?guess:realShare(id,guess)};
const soldDay=id=>avgSold(id);
const vendorPays=id=>VS[id]??((TA[id]||{}).sell||0);
// deposits you'd expect to lose for each one sold: 5/20/60% of the vendor price each time a listing expires
const DEP={2:.05,8:.2,24:.6};
function depLoss(id){const rate=DEP[S.listH],t=TA[id];if(!rate||!t||!t.exp)return 0;const v=Math.min(vendorPays(id),askOf(id)||Infinity);return rate*v*(t.vol>0?Math.min(3,t.exp/t.vol):3)}
function sellHour(id,ph,net,floor){const c=Math.min(ph,soldDay(id)*shareOf(id)/hoursDay());return c*net+(ph-c)*Math.min(net,floor??vendorPays(id))}
// how many you could buy at about the price shown: units within 5% of the lowest, or the share of listings that price is an average of
function buyable(id,bw){const near=((bw?TB:TA)[id]||{}).near??null,q=((bw?PB:P)[id]||(bw?{}:FA[id])||{}).qty??null;if(near==null&&q==null)return null;
 return Math.max(near||0,q==null||S.basis==='minp'?0:Math.floor(q*(S.basis==='med'?.5:.15)))}
// What buying n costs on top of n at today's price u: past the cheap listings the price climbs, reaching the median by halfway
// through what's listed. Something a vendor also sells never costs more than the vendor.
function bulkExtra(id,n,u,bw){const b=buyable(id,bw);if(b==null||!(u>0)||n<=b)return 0;const s=((bw?PB:P)[id]||(bw?TB:FA)[id]||{}),q=s.qty??s.listed??0,med=s.med??s.median??0;
 const over=n-b,x=(Math.max(med,u*1.1)-u)/Math.max(q/2-b,b,1)*over*over/2,v=bw?null:vend(id);return v==null?x:Math.min(x,Math.max(0,v-u)*over)}
// most you could buy at any price today; no limit for what a vendor sells
const listedOf=id=>vend(id)!=null?Infinity:(P[id]||FA[id]||{}).qty??Infinity;
// marks the sorted column (for the eye and for screen readers), makes headings reachable by keyboard, and returns the column's place
function sortMark(T_,k,d,rows='tbody tr'){const ths=[...T_.querySelectorAll('thead th')];let idx=-1;ths.forEach((th,i)=>{const on=!!k&&th.dataset.k===k;th.classList.toggle('sorted',on);th.classList.toggle('asc',on&&d>0);if(th.dataset.k){th.tabIndex=0;th.setAttribute('aria-sort',on?(d>0?'ascending':'descending'):'none')}if(on)idx=i});
 if(idx>=0)T_.querySelectorAll(rows).forEach(tr=>{const c=tr.children[idx];if(c)c.classList.add('sc')});return{idx,name:idx>=0?ths[idx].textContent.trim():''}}
document.addEventListener('keydown',e=>{const th=e.target.closest&&e.target.closest('th[data-k]');if(!th||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();const T_=th.closest('table'),k=th.dataset.k;th.click();const now=T_.querySelector(`th[data-k="${k}"]`);if(now)now.focus()});
const starred=(prof,rid)=>(S.stars[prof]||[]).includes(rid);
const crossed=(prof,rid)=>(S.cross[prof]||[]).includes(rid);
// Trainer recipes are yours unless crossed out; any other counts once you say so, or star it. Having no pattern in the feed isn't enough to
// be a trainer's: quest, reputation and specialist recipes have none either. Ones yellow by 20 are what a new crafter starts with.
const fromTrainer=(prof,x)=>!(x.taught_by||[]).length&&(LEARN[prof][x.recipe]!=null||x.yellow!=null&&x.yellow<=20);
// recipes that start as yours: the ones TSM has seen you know, or a trainer's where it hasn't looked
const startsMine=(prof,x)=>tsmKnows(prof,x.recipe)??fromTrainer(prof,x);
const learnt=(prof,rid)=>starred(prof,rid)||(S.know[prof]||[]).includes(rid);
function setHave(prof,rid,has){const without=k=>{S[k][prof]=(S[k][prof]||[]).filter(x=>x!==rid)};const x=REC[prof].find(x=>x.recipe===rid),t=!!x&&startsMine(prof,x);without('know');without('cross');if(!has){without('stars');if(t)S.cross[prof].push(rid)}else if(!t)S.know[prof].push(rid);save()}
function toggle(key,prof,rid){const a=S[key][prof]||[];S[key][prof]=a.includes(rid)?a.filter(x=>x!==rid):[...a,rid];save()}
function sigBadge(id){const s=sig(id);return s==null?'<span class="badge norm">No history</span>':s<=-.1?'<span class="badge buy">Good time to buy</span>':s>=.1?'<span class="badge wait">Pricey, wait</span>':'<span class="badge norm">Normal</span>'}
function vbadge(id,prof){if(prof==='leatherworking'&&S.ownSalt&&id===REFINED)return '<span class="badge vend">Your salt</span>';const s=srcOf(id);if(s==='vendor')return `<span class="badge vend" title="Vendor ${plain(baseVendor(id))} minus your ${discPct()} discount">Vendor −${discPct()}</span>`;if(s==='ahcheap')return `<span class="badge buy" title="Cheaper on the AH than your discounted vendor price of ${plain(vend(id))}">AH beats vendor</span>`;return sigBadge(id)}
function madeChip(id){return `<span class="chip mk" data-tt="${id}">⚒ ${esc(nameOf(id))}</span>`}
function chip(id){const s=sig(id);const c=s==null?'n':s<=-.1?'up':s>=.1?'dn':'n';const t=s==null?'no history':(s>0?'+':'')+Math.round(s*100)+'%';return `<span class="chip ${c}" data-tt="${id}">${c==='up'?'▼':c==='dn'?'▲':'●'} ${esc(nameOf(id))} ${t}${bwTag(id)}</span>`}
function stIcon(rid){const o=OVEN.has(rid);return `<span class="stn ${o?'oven':'fire'}" title="${o?'Needs an Iron Oven at your camp':'Cooks at any Cooking Fire'}"><img src="https://wow.zamimg.com/images/wow/icons/small/${o?'achievement_cooking_masteroftheoven':'spell_fire_fire'}.jpg" alt="" onerror="this.remove()">${o?'Iron Oven':'Any fire'}</span>`}

