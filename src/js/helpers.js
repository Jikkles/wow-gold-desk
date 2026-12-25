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
function disc(){const parts=[S.hon?10:0,S.pvp3?10:0,+S.bart||0].filter(x=>x>0);return S.stack==='mul'?1-parts.reduce((a,x)=>a*(1-x/100),1):Math.min(1,parts.reduce((a,x)=>a+x,0)/100)}
function baseVendor(id){return VOVR[id]!=null?VOVR[id]:(TKV[id]!=null?TKV[id]:null)}
function vend(id){const b=baseVendor(id);return b==null?null:Math.round(b*(1-disc()))}
function ahOf(id){const p=P[id];if(p&&p[S.basis]>0)return p[S.basis];if(p&&p.minp>0)return p.minp;const t=T[id];return t&&t.ask>0?t.ask:null}
function bwOf(id){if(!S.useBW||S.faction==='neutral')return null;const p=PB[id];if(p&&p[S.basis]>0)return p[S.basis];if(p&&p.minp>0)return p.minp;return null}
function srcOf(id){const v=vend(id);if(v==null)return 'ah';const a=ahOf(id);return a!=null&&a<v?'ahcheap':'vendor'}
function bwBuy(id,prof){if(prof==='leatherworking'&&S.ownSalt&&id===REFINED)return priceOf(id,prof);const v=vend(id),b=bwOf(id),a=ahOf(id);const c=[v,b].filter(x=>x!=null);if(!c.length)return a;return Math.min(...c)}
function bwTag(id){const a=ahOf(id),b=bwOf(id);if(a==null||b==null||srcOf(id)==='vendor')return '';const d=(b-a)/a;return Math.abs(d)<.05?'':`<span class="bwm">· BW ${d>0?'+':''}${Math.round(d*100)}%</span>`}
function bwCmp(id){const a=ahOf(id),b=bwOf(id);if(a==null||b==null)return '';const d=(b-a)/a;if(Math.abs(d)<.05)return '<span class="badge norm">same as '+houseName()+'</span>';return `<span class="badge ${d<0?'bwb':'wait'}" title="Compared with the ${houseName()} AH price">${Math.abs(Math.round(d*100))}% ${d<0?'cheaper':'dearer'} than ${houseName()}</span>`}
const houseName=()=>S.faction==='horde'?'Horde':'Alliance';
function priceOf(id,prof){if(prof==='leatherworking'&&S.ownSalt&&id===REFINED){const d=ahOf(DEEPROCK);if(d!=null)return d}const v=vend(id),a=ahOf(id);if(v!=null)return a!=null&&a<v?a:v;return a}
function avg7(id){const h=H[id];if(!h)return null;const k=S.basis==='minp'?0:S.basis==='med'?2:1;const prev=h.slice(-8,-1).filter(Boolean).map(x=>x[k]).filter(x=>x>0);return prev.length?prev.reduce((a,b)=>a+b,0)/prev.length:null}
function sig(id){const p=ahOf(id),a=avg7(id);return p&&a?(p-a)/a:null}
function salesOf(id){const t=T[id]||{},p=P[id]||{};if(S.sales==='tsm')return{v:p.spd??t.vol??null,est:false};if(S.sales==='house')return{v:t.vol??p.spd??null,est:false};if(t.sure>0)return{v:t.sure,est:false};if(t.vol!=null)return{v:t.vol,est:true};return{v:p.spd??null,est:true}}
// Selling what you farm: your AH only buys so many a day, so each hour gets your share of a day's sales spread over the hours you farm. Any more goes to a vendor.
const hoursDay=()=>+S.gatherH>0?+S.gatherH:2;
const shareOf=()=>Math.max(1,+S.share||20)/100;
const soldDay=id=>(FA[id]||P[id]||{}).spd??(TA[id]||{}).vol??0;
const vendorPays=id=>VS[id]??((TA[id]||{}).sell||0);
// deposits you'd expect to lose for each one sold: 5/20/60% of the vendor price each time a listing expires
const DEP={2:.05,8:.2,24:.6};
function depLoss(id){const rate=DEP[S.listH],t=TA[id];if(!rate||!t||!t.exp)return 0;const v=Math.min(vendorPays(id),askOf(id)||Infinity);return rate*v*(t.vol>0?Math.min(3,t.exp/t.vol):3)}
function sellHour(id,ph,net,floor){const c=Math.min(ph,soldDay(id)*shareOf()/hoursDay());return c*net+(ph-c)*Math.min(net,floor??vendorPays(id))}
const starred=(prof,rid)=>(S.stars[prof]||[]).includes(rid);
const crossed=(prof,rid)=>(S.cross[prof]||[]).includes(rid);
function toggle(key,prof,rid){const a=S[key][prof]||[];S[key][prof]=a.includes(rid)?a.filter(x=>x!==rid):[...a,rid];save()}
function sigBadge(id){const s=sig(id);return s==null?'<span class="badge norm">No history</span>':s<=-.1?'<span class="badge buy">Good time to buy</span>':s>=.1?'<span class="badge wait">Pricey, wait</span>':'<span class="badge norm">Normal</span>'}
function vbadge(id,prof){if(prof==='leatherworking'&&S.ownSalt&&id===REFINED)return '<span class="badge vend">Your salt</span>';const s=srcOf(id);if(s==='vendor')return `<span class="badge vend" title="Vendor ${plain(baseVendor(id))} minus your ${Math.round(disc()*100)}% discount">Vendor −${Math.round(disc()*100)}%</span>`;if(s==='ahcheap')return `<span class="badge buy" title="Cheaper on the AH than your discounted vendor price of ${plain(vend(id))}">AH beats vendor</span>`;return sigBadge(id)}
function madeChip(id){return `<span class="chip mk" data-tt="${id}">⚒ ${esc(nameOf(id))}</span>`}
function chip(id){const s=sig(id);const c=s==null?'n':s<=-.1?'up':s>=.1?'dn':'n';const t=s==null?'no history':(s>0?'+':'')+Math.round(s*100)+'%';return `<span class="chip ${c}" data-tt="${id}">${c==='up'?'▼':c==='dn'?'▲':'●'} ${esc(nameOf(id))} ${t}${bwTag(id)}</span>`}
function stIcon(rid){const o=OVEN.has(rid);return `<span class="stn ${o?'oven':'fire'}" title="${o?'Needs an Iron Oven at your camp':'Cooks at any Cooking Fire'}"><img src="https://wow.zamimg.com/images/wow/icons/small/${o?'achievement_cooking_masteroftheoven':'spell_fire_fire'}.jpg" alt="" onerror="this.remove()">${o?'Iron Oven':'Any fire'}</span>`}

