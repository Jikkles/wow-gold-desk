// ---------- My sales: what TSM's ledger says you sold, spent and kept ----------
// Only there with TSM connected. Days are the reader's own, not UTC, and end at TSM's last save: later days aren't known, not empty.
// A ledger row is [day, kind, item id or type of cost, units, copper, times]. Kinds: s sold, b bought (a auction house, v vendor, t trade),
// x other costs, i other income, c cancelled, e expired. TSM's sale prices already have the auction house's cut taken off.
const DAY=864e5,STAT_SPANS=[7,14,30],STAT_SRC={flip:'Buying and reselling',found:'Farmed, looted or found'};
let statSpan='7',statView='days',statSort={sold:{k:'profit',d:-1},spent:{k:'c',d:-1},unsold:{k:'dep',d:-1},vs:{k:'mag',d:-1}};
const statEnd=()=>localDay(TSM.at);
const statDay=(t,o={weekday:'short',day:'numeric',month:'short'})=>new Date(t).toLocaleDateString('en-GB',{...o,timeZone:'UTC'});
const gold0=c=>c==null?'–':`${c<0?'−':''}${Math.abs(c)<995000?+(Math.abs(c)/1e4).toFixed(1):Math.round(Math.abs(c)/1e4).toLocaleString('en-GB')}g`;
const statSum=rows=>{let inn=0,out=0,n=0;for(const [,k,,,c,t] of rows){if(k[0]==='s'||k==='i')inn+=c;else out+=c;if(k==='sa')n+=t}return{inn,out,n,net:inn-out}};
function statRange(h){const end=statEnd(),first=h.led.reduce((m,r)=>Math.min(m,r[0]),end);if(statSpan==='all')return[first,end];
 if(statSpan[0]==='d'){const d=statSpan==='d0'?end:statSpan==='d1'?end-DAY:+statSpan.slice(1);return[d,d]}return[Math.max(first,end-(statSpan-1)*DAY),end]}

// ---------- projections ----------
// Your gold itself is what's carried forward, not sales less purchases: what TSM records doesn't add up to the change in
// your gold (it leaves out deposits, training and quest gold, for a start). Only full days count. The range is where 8 in 10 outcomes would land if days keep varying as much as they have.
function statProject(h,span){const last=statEnd()-DAY,days=Object.keys(h.gold).map(Number),n=days.length?Math.min(span,Math.round((last-Math.min(...days))/DAY)):0;if(n<3)return null;
 const ch=Array.from({length:n},(_,i)=>h.gold[last-i*DAY]-h.gold[last-(i+1)*DAY]),rate=ch.reduce((a,b)=>a+b,0)/n,sd=Math.sqrt(ch.reduce((a,b)=>a+(b-rate)**2,0)/(n-1));
 const s=statSum(h.led.filter(r=>r[0]<=last&&r[0]>last-n*DAY)),inn=s.inn/n,out=s.out/n;
 return{n,rate,inn,out,other:rate-(inn-out),at:d=>{const mid=h.money+rate*d,off=1.28*sd*Math.sqrt(d+d*d/n);return{mid:Math.max(0,mid),lo:Math.max(0,mid-off),hi:Math.max(0,mid+off)}}}}

// ---------- what a sale really made ----------
// Goes through the ledger in order. What you buy goes in a pile, and each sale takes from it, oldest first: the item itself if you'd bought
// some, else the materials for it if you know a recipe. Prices move a lot in a month, so once a pile runs out a material costs what the
// auction house asked that day, not what you once paid (or what it took to make, if that was cheaper). Anything you neither bought nor can
// make was farmed or found, and cost nothing. So was anything that also drops or is skinned, unless making it was cheaper than buying it.
function marketOn(id,day){const h=HALL[id],off=h?HDAYS.length-h.length:0;let v=null;if(h){const i=Math.max(0,Math.round((day-HDAYS[off])/DAY));for(let j=Math.min(i,h.length-1);j>=0&&v==null;j--)if(h[j]&&h[j][1]>0)v=h[j][1]}
 v=v??ahOf(id);const sold=vend(id);return v==null?sold:sold==null?v:Math.min(v,sold)}
let statMemo={};
function statCosts(h){const at=[h,h.led.length,FA,HALL,S.mc,disc(),Object.values(REC).flat().length];if(statMemo.at&&at.every((x,i)=>x===statMemo.at[i]))return statMemo.by;
 const makes={},pile={},by=new Map(),yld=(p,x)=>(x.qty||1)*(PROFS[p].mc&&!NO_MC.has(x.recipe)?1+Math.max(0,+S.mc||0)/100:1);
 for(const p in REC)for(const x of REC[p])if(x.product&&h.recipes[x.spell]){const c=x.reagents.reduce((t,[r,q])=>t+(priceOf(r)??1e9)*q,0)/yld(p,x);if(!makes[x.product]||c<makes[x.product].c)makes[x.product]={p,x,c}}
 // what one costs to make at that day's prices, without touching the piles
 const making=(id,day,seen=[])=>{const m=makes[id];if(!m||seen.includes(id))return Infinity;return m.x.reagents.reduce((t,[r,n])=>t+n*Math.min(marketOn(r,day)??Infinity,making(r,day,[...seen,id])),0)/yld(m.p,m.x)};
 const cheap=(id,day,seen)=>making(id,day,seen)<(marketOn(id,day)??Infinity)*.95,farmed=new Set([...Object.keys(SKIN_ITEMS),...FARM.flatMap(a=>a.drops.map(d=>d.id)),...FISHI.map(f=>f[0])].map(Number));
 const take=(id,q)=>{let got=0,c=0;const l=pile[id]||[];while(l.length&&got<q-1e-9){const n=Math.min(l[0][0],q-got);got+=n;c+=n*l[0][1];if((l[0][0]-=n)<1e-9)l.shift()}return[got,c]};
 const craft=(id,q,day,seen)=>{const {p,x}=makes[id];let c=0;for(const [r,n] of x.reagents){const u=need(r,n*q/yld(p,x),day,[...seen,id]);c=c==null||u==null?null:c+u}return c};
 const need=(id,q,day,seen)=>{const [got,c]=take(id,q),left=q-got;if(left<1e-9)return c;if(cheap(id,day,seen)){const u=craft(id,left,day,seen);return u==null?null:c+u}const u=marketOn(id,day);return u==null?null:c+u*left};
 // a day's purchases come before its sales
 for(const r of [...h.led].sort((a,b)=>a[0]-b[0]||(a[1][0]==='b'?0:1)-(b[1][0]==='b'?0:1))){const [day,k,id,q,c]=r;if(k[0]==='b')(pile[id]=pile[id]||[]).push([q,c/q]);if(k[0]!=='s')continue;
  const [got,cost]=take(id,q),left=q-got,parts=[];if(got)parts.push({src:'flip',q:got,c:cost});if(left>1e-9)parts.push(makes[id]&&(!farmed.has(+id)||cheap(id,day,[]))?{src:makes[id].p,q:left,c:craft(id,left,day,[])}:{src:'found',q:left,c:0});by.set(r,parts)}
 statMemo={at,by};return by}
function statSold(h,rows){const cost=statCosts(h),by={};for(const r of rows){const [,k,id,q,c,t]=r;if(k[0]!=='s')continue;const x=by[id]=by[id]||{id:+id,q:0,c:0,n:0,vend:0,src:{}};x.q+=q;x.c+=c;x.n+=t;if(k==='sv')x.vend+=q;
  for(const p of cost.get(r)){const s=x.src[p.src]=x.src[p.src]||{q:0,c:0};s.q+=p.q;s.c=p.c==null||s.c==null?null:s.c+p.c}}
 return Object.values(by).map(({src,...x})=>{const parts=Object.entries(src).map(([s,p])=>({src:s,part:p.q/x.q,c:p.c==null?null:p.c/p.q})),known=parts.every(p=>p.c!=null);return{...x,each:x.c/x.q,parts,profit:known?x.c-parts.reduce((t,p)=>t+p.part*p.c*x.q,0):null,name:statName(x.id)}})}
const statSrc=s=>STAT_SRC[s]||PROFS[s].label;
function statSources(sold){const by={};for(const x of sold)for(const p of x.parts)if(p.c!=null)by[p.src]=(by[p.src]||0)+p.part*(x.c-p.c*x.q);return Object.entries(by).map(([s,v])=>({s,v})).sort((a,b)=>b.v-a.v)}
// an item nobody lists right now has no name in the price feeds
const statName=id=>{const n=nameOf(id);if(n!=='#'+id)return n;return(nameIndex().find(x=>x.id===+id)||{}).n||TSMN[id]||'Item '+id};
function statSpent(rows){const by={};for(const [,k,id,q,c,t] of rows){if(k[0]!=='b'&&k!=='x')continue;const x=by[id]=by[id]||{id,item:k[0]==='b',q:0,c:0,n:0,v:0,t:0};x.q+=q;x.c+=c;x.n+=t;if(k==='bv')x.v+=q;if(k==='bt')x.t+=q}
 return Object.values(by).map(x=>({...x,each:x.item?x.c/x.q:null,name:x.item?statName(x.id):x.id}))}
// ---------- what didn't sell ----------
// Units, not auctions, since TSM adds stacks together. A deposit comes back when an auction sells and is lost when it's cancelled or expires
function statUnsold(rows){const by={},rate=DEP[S.listH];for(const [,k,id,q] of rows){if(!['sa','c','e'].includes(k))continue;const x=by[id]=by[id]||{id:+id,sa:0,c:0,e:0};x[k]+=q}
 return Object.values(by).map(x=>{const lost=x.c+x.e;return{...x,name:statName(x.id),lost,rate:x.sa/(x.sa+lost),dep:rate?lost*rate*Math.min(vendorPays(x.id),askOf(x.id)||Infinity):null}})}
// names of those, from Wowhead, kept in this browser
let TSMN={},statNaming=false;try{TSMN=JSON.parse(localStorage.getItem('jikkynames')||'{}')}catch(e){}
async function statNames(ids){ids=[...new Set(ids)].filter(id=>statName(id)==='Item '+id&&TSMN[id]===undefined).slice(0,60);if(statNaming||!ids.length||!meta.ts)return;statNaming=true;let next=0;
 await Promise.all(Array.from({length:4},async()=>{while(next<ids.length){const id=ids[next++];try{const w=await getJSON(`https://nether.wowhead.com/forever/tooltip/item/${id}`);TSMN[id]=w.name||'';if(w.icon&&!ICO[id])ICO[id]=w.icon}catch(e){TSMN[id]=''}}}));
 // one that couldn't be fetched is only skipped until the next visit
 try{localStorage.setItem('jikkynames',JSON.stringify(Object.fromEntries(Object.entries(TSMN).filter(x=>x[1]))))}catch(e){}statNaming=false;if(S.tab==='stats')renderStats()}

// ---------- a line by day, with a reading for each point ----------
// pts: {t, v, tip}, and for days still to come fut, lo and hi. from: where the scale starts. mark: a level to draw across
const LINES={};
function lineChart(key,pts,{from=0,mark=null,label,height=170,money=gold0}={}){const t0=pts[0].t,t1=pts[pts.length-1].t,vs=pts.flatMap(p=>[p.v,p.lo??p.v,p.hi??p.v]),peak=Math.max(...vs),show=mark!=null&&mark<=peak*1.6,top=Math.max(from+1,peak,show?mark:0)*1.03;
 const x=p=>((p.t-t0)/((t1-t0)||1)*100).toFixed(2),y=v=>(100-(v-from)/(top-from)*100).toFixed(2),path=ps=>ps.map((p,i)=>`${i?'L':'M'}${x(p)},${y(p.v)}`).join(''),past=pts.filter(p=>!p.fut),fut=pts.filter(p=>p.fut),join=fut.length?[past[past.length-1],...fut]:[];
 const split=join.length?+x(join[0]):null;LINES[key]=pts.map(p=>({...p,top:y(p.v)}));
 return `<div class="pcgrid"><div class="pcy" aria-hidden="true"><span>${money(top/1.03)}</span><span>${money(from)}</span></div>
 <div class="lcbox" data-line="${key}" style="height:${height}px" tabindex="0" role="img" aria-label="${esc(label)} Arrow keys read each day."><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${join.length?`<path class="lcband" d="M${join.map(p=>`${x(p)},${y(p.hi??p.v)}`).join('L')}L${[...join].reverse().map(p=>`${x(p)},${y(p.lo??p.v)}`).join('L')}Z"/><path class="pcline lcfut" d="${path(join)}"/>`:''}${show?`<path class="lcmark" d="M0,${y(mark)}H100"/>`:''}<path class="pcline" d="${path(past)}"/></svg>${show?`<span class="lcgoal" style="top:${y(mark)}%">goal ${money(mark)}</span>`:''}<i class="pcx" hidden></i><i class="pcdot" hidden></i><span class="pctip" role="status" hidden></span></div>
 <div class="pcdays lcdays" aria-hidden="true"><span>${dayText(t0)}</span>${split>15&&split<85?`<span style="position:absolute;left:${split}%;transform:translateX(-50%)">${dayText(join[0].t)}</span>`:''}<span>${dayText(t1)}</span></div></div>`}
function lineAt(box,i){const pts=LINES[box.dataset.line];if(!pts)return;i=Math.max(0,Math.min(pts.length-1,i));box.dataset.at=i;const p=pts[i],x=(p.t-pts[0].t)/((pts[pts.length-1].t-pts[0].t)||1)*100,[line,dot,tip]=['.pcx','.pcdot','.pctip'].map(q=>box.querySelector(q));
 line.hidden=tip.hidden=dot.hidden=false;line.style.left=dot.style.left=x+'%';dot.style.top=p.top+'%';tip.innerHTML=p.tip;tip.style.left=`clamp(0px, calc(${x}% - ${tip.offsetWidth/2}px), calc(100% - ${tip.offsetWidth}px))`}
const lineOff=box=>{delete box.dataset.at;box.querySelectorAll('i,.pctip').forEach(e=>{e.hidden=true})};
for(const ev of ['pointermove','pointerdown'])document.addEventListener(ev,e=>{const box=e.target.closest&&e.target.closest('.lcbox');document.querySelectorAll('.lcbox[data-at]').forEach(b=>{if(b!==box&&b!==document.activeElement)lineOff(b)});if(!box)return;
 const r=box.getBoundingClientRect(),pts=LINES[box.dataset.line]||[],t=pts[0].t+(e.clientX-r.left)/r.width*(pts[pts.length-1].t-pts[0].t);let best=0;pts.forEach((p,i)=>{if(Math.abs(p.t-t)<Math.abs(pts[best].t-t))best=i});lineAt(box,best)});
document.addEventListener('focusin',e=>{if(e.target.matches('.lcbox:focus-visible'))lineAt(e.target,LINES[e.target.dataset.line].findLastIndex(p=>!p.fut))});
document.addEventListener('focusout',e=>{if(e.target.matches('.lcbox'))lineOff(e.target)});
document.addEventListener('keydown',e=>{const box=e.target.closest&&e.target.closest('.lcbox'),step={ArrowLeft:-1,ArrowRight:1}[e.key];if(!box||!step)return;e.preventDefault();lineAt(box,(+box.dataset.at||0)+step)});

// ---------- your gold by day, where it's heading, and a goal ----------
const GOAL_DAYS=730;
// the first day the projection gets there, and the first its lucky end does
function statGoal(p,money,goal){if(money>=goal)return{done:true};const hit=k=>{for(let d=1;d<=GOAL_DAYS;d++)if(p.at(d)[k]>=goal)return d;return null};return{day:hit('mid'),soon:hit('hi')}}
function renderGoal(h,p){const end=statEnd(),goal=+S.goal>0?+S.goal*1e4:null,days=Object.keys(h.gold).map(Number).sort((a,b)=>a-b),pts=days.map(t=>({t,v:h.gold[t],tip:`${statDay(t)}: <b>${gold0(h.gold[t])}</b>`}));
 if(p)for(let d=1;d<=30;d++){const x=p.at(d);pts.push({t:end+d*DAY,v:x.mid,lo:x.lo,hi:x.hi,fut:true,tip:`${statDay(end+d*DAY)}: <b>about ${gold0(x.mid)}</b> <span class="m">${gold0(x.lo)} to ${gold0(x.hi)}</span>`})}
 $('statGold').innerHTML=days.length<3?'':`<div class="stchart">${lineChart('gold',pts,{mark:goal,label:`Your gold by day, now ${gold0(h.money)}${p?`, and about ${gold0(p.at(30).mid)} in 30 days`:''}.`})}<p class="stkey" style="margin:8px 0 0"><span><i class="in"></i>Your gold</span>${p?'<span><i class="lcdash"></i>If you keep this up, with the likely range shaded</span>':''}</p></div>`;
 const when=d=>statDay(end+d*DAY,{day:'numeric',month:'short',year:'numeric'}),g=goal&&p?statGoal(p,h.money,goal):null;
 $('goalWhen').innerHTML=!goal?'':!g?'Needs a few more days of gold to work out.':g.done?'<b class="g">You\'re there.</b>':g.day?`At this rate, around <b>${when(g.day)}</b>${g.soon<g.day?`, or ${when(g.soon)} if things go well`:''}.`:p.rate<=0?`Not at this rate, because your gold isn't growing${g.soon?`. If things go well, ${when(g.soon)}`:''}.`:'More than two years away at this rate.'}

// ---------- gold plus goods ----------
// What you own at what you'd get for it after the cut, never over the usual price. Only as many as WORTH_DAYS of your share of sales
// would clear count at that; the rest, and anything nobody buys, counts at what a vendor pays. One odd listing can't make you rich.
const WORTH_DAYS=30;
function statWorth(h){const cut=1-Math.max(0,+S.cut||0)/100,out={stock:0,listed:0,top:[]};
 for(const id of new Set([...Object.keys(h.stock),...Object.keys(h.listed)])){const a=h.stock[id]||0,b=h.listed[id]||0,n=a+b,ask=askOf(+id),pays=Math.min(vendorPays(id),ask||Infinity),sell=ask?Math.min(sellAt(id,FA[id]),weekMid(id)||Infinity)*cut:0;
  const good=sell>pays?Math.min(n,soldDay(id)*shareOf(id)*WORTH_DAYS):0,v=good*sell+(n-good)*pays;if(!(v>0))continue;out.stock+=v*a/n;out.listed+=v*b/n;out.top.push({id:+id,n,v})}
 out.top.sort((a,b)=>b.v-a.v);return out}
// TSM only knows what you own now, so each day's worth is noted as the desk sees it. {auction house: {day: [gold, goods]}}
let WORTH=null,worthQ=Promise.resolve();
const worthKey=()=>[TSM.region,S.ruleset,S.faction].join('|');
function keepWorth(){return worthQ=worthQ.then(async()=>{const h=tsmHere('stock');if(!h||TSM.v!==TSM_V||!meta.ts)return;const w=statWorth(h),day=statEnd(),key=worthKey(),money=h.money;
 WORTH=await idbDo('readonly',s=>s.get('tsmworth'))||{};const log=WORTH[key]=WORTH[key]||{};
 // a day that's over keeps what it was worth then
 if(!log[day]||day===localDay(Date.now())){log[day]=[money,Math.round(w.stock+w.listed)];for(const d in log)if(+d<day-400*DAY)delete log[d];await idbDo('readwrite',s=>s.put(WORTH,'tsmworth'))}
 if(S.tab==='stats')renderStats()}).catch(()=>{})}
function renderWorth(h,card){const show=!!tsmHere('stock')&&!!meta.ts;$('statWorth').hidden=!show;if(!show)return;
 const w=statWorth(h),end=statEnd(),all=h.money+w.stock+w.listed,log=(WORTH||{})[worthKey()]||{},days=Object.keys(log).map(Number).filter(d=>d<end).sort((a,b)=>a-b),was=days.filter(d=>d<=end-7*DAY).pop()??days[0];
 const ch=was==null?null:{all:all-log[was][0]-log[was][1],gold:h.money-log[was][0],goods:w.stock+w.listed-log[was][1]},step=v=>`${v<0?'down':'up'} ${gold0(Math.abs(v))}`;
 $('worthCards').innerHTML=card('Altogether',gold0(all),ch?`${step(ch.all)} since ${statDay(was)}`:'from tomorrow, this says how it\'s changed')+card('Gold',gold0(h.money),ch?step(ch.gold):'&nbsp;')+card('In bags, bank and mail',gold0(w.stock),ch?`goods ${step(ch.goods)}, with what's on auction`:'after the auction house cut')+card('On auction',gold0(w.listed),'after the auction house cut');
 $('worthTop').innerHTML=w.top.length?'Most of the goods: '+w.top.slice(0,5).map(x=>`<button class="lk" data-item="${x.id}">${esc(statName(x.id))}</button> ${gold0(x.v)}`).join(', ')+'.':''}

// ---------- your own history of an item, for its panel ----------
const LATELY=14;
function itemSales(id){const h=tsmHere();if(!h||TSM.v!==TSM_V)return null;const all=h.led.filter(r=>+r[2]===id&&r[1]==='sa');if(!all.length)return null;
 const sum=rs=>rs.reduce((t,r)=>({q:t.q+r[3],c:t.c+r[4]}),{q:0,c:0}),by={};for(const r of all){const x=by[r[0]]=by[r[0]]||{t:r[0],q:0,c:0};x.q+=r[3];x.c+=r[4]}
 const cut=1-Math.max(0,+S.cut||0)/100,sell=askOf(id)?sellAt(id,FA[id])*cut:null,parts=statSold(h,all)[0].parts,paid=parts.every(p=>p.c!=null)?parts.reduce((t,p)=>t+p.part*p.c,0):null;
 // what one costs to make today, by the cheapest recipe you know
 let make=null;for(const p in REC){const own=REC[p].filter(x=>x.product===id&&h.recipes[x.spell]);for(const r of own.length?calc(p,own):[])if(r.cost!=null&&(make==null||r.cost/r.yld<make))make=r.cost/r.yld}
 const t=sum(all),l=sum(all.filter(r=>r[0]>statEnd()-LATELY*DAY)),each=t.c/t.q;
 return{q:t.q,each,late:l.q?{q:l.q,each:l.c/l.q}:null,sell,was:paid==null?null:each-paid,now:make==null||sell==null?null:sell-make,days:Object.values(by).sort((a,b)=>a.t-b.t).map(x=>({t:x.t,v:x.c/x.q,q:x.q}))}}
function itemSalesHtml(id){const s=itemSales(id);if(!s)return'';const num=n=>n.toLocaleString('en-GB'),line=(l,v)=>`<tr><th>${l}</th><td>${v}</td></tr>`,lo=Math.min(...s.days.map(d=>d.v));
 const drop=s.now!=null&&s.was>0&&s.now<s.was*.75,note=s.now==null||s.was==null?'':s.now<=0?'<p class="w">At today\'s prices, making it to sell loses money.</p>':drop?`<p class="w">You'd make ${Math.round((1-s.now/s.was)*100)}% less on each today than you have on average.</p>`:s.was>0&&s.now>s.was*1.25?`<p class="g">You'd make ${Math.round((s.now/s.was-1)*100)}% more on each today than you have on average.</p>`:'';
 return `<h4>Your sales of it</h4><table class="facts">${line('Sold so far',`${num(s.q)} at ${coin(s.each)} each`)}${s.late&&s.late.q<s.q?line(`Last ${LATELY} days`,`${num(s.late.q)} at ${coin(s.late.each)} each`):''}${s.sell==null?'':line('You\'d get today',coin(s.sell)+' each')}${s.was==null?'':line('Profit each, on average',coin(s.was))}${s.now==null?'':line('Profit each, today',coin(s.now))}</table>${note}`
  +(s.days.length<3?'':lineChart('item',s.days.map(d=>({t:d.t,v:d.v,tip:`${statDay(d.t)}: <b>${plain(d.v)}</b> each <span class="m">${num(d.q)} sold</span>`})),{from:lo*.9,height:110,money:plain,label:`What you got for each by day, from ${plain(s.days[0].v)} to ${plain(s.days[s.days.length-1].v)}.`}))+'<p class="m" style="font-size:12px;margin:6px 0 0">From TSM, after the auction house cut. Profit is an estimate.</p>'}

// ---------- better or worse than before ----------
// 7 or 30 full days against the ones before them, or a single day against the day before. Today only counts when it's the day picked
function statCompare(h){const end=statEnd(),one=statSpan[0]==='d',n=one?1:+statSpan;if(!n)return{why:'Pick 7 days, 30 days or a single day above to compare it with the time before.'};
 const to=one?statRange(h)[1]:end-DAY,now=[to-(n-1)*DAY,to],was=[now[0]-n*DAY,now[0]-DAY],first=h.led.reduce((m,r)=>Math.min(m,r[0]),end);
 if(was[0]<first)return{why:`There isn't enough history yet: this needs TSM data from ${statDay(was[0])}, and yours starts on ${statDay(first)}.`};
 const part=([a,b])=>{const rows=h.led.filter(r=>r[0]>=a&&r[0]<=b),sold=statSold(h,rows);return{sum:statSum(rows),sold,src:statSources(sold),made:sold.reduce((t,x)=>t+(x.profit||0),0)}},A=part(was),B=part(now);
 const join=(a,b,key,mk)=>[...new Set([...a,...b].map(x=>x[key]))].map(k=>mk(k,a.find(x=>x[key]===k),b.find(x=>x[key]===k)));
 const items=join(A.sold,B.sold,'id',(id,a,b)=>{const pa=a?a.profit:0,pb=b?b.profit:0;return pa==null||pb==null?null:{id,name:statName(id),was:pa,now:pb,ch:pb-pa,mag:Math.abs(pb-pa),qa:a?a.q:0,qb:b?b.q:0}}).filter(Boolean);
 return{now,was,n,A,B,items,src:join(A.src,B.src,'s',(s,a,b)=>({name:statSrc(s),was:a?a.v:0,now:b?b.v:0,ch:(b?b.v:0)-(a?a.v:0)})).sort((x,y)=>Math.abs(y.ch)-Math.abs(x.ch))}}

// ---------- when auctions sell ----------
// Everything TSM has, since a week alone says little. Weekdays are averaged over how many of each there have been
const WHEN_MIN=100,WEEK=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
function statWhen(h){const n=Object.values(h.when).reduce((t,x)=>t+x[0],0),end=statEnd(),first=h.led.reduce((m,r)=>r[1]==='sa'?Math.min(m,r[0]):m,end),had=Array(7).fill(0);for(let d=first;d<=end;d+=DAY)had[new Date(d).getUTCDay()]++;
 const sum=f=>Object.entries(h.when).reduce((t,[k,x])=>f(Math.floor(k/24),k%24)?[t[0]+x[0],t[1]+x[1]]:t,[0,0]);
 const days=WEEK.map((l,i)=>{const w=(i+1)%7,s=sum(d=>d===w),k=had[w]||1;return{l,n:s[0]/k,c:s[1]/k}}),hours=Array.from({length:24},(_,i)=>{const s=sum((d,x)=>x===i);return{h:i,n:s[0],c:s[1]}});
 let top=0,best=-1;for(let i=0;i<24;i++){const v=hours[i].n+hours[(i+1)%24].n+hours[(i+2)%24].n;if(v>best){best=v;top=i}}
 return{n,first,days,hours,top,share:n?best/n:0,day:[...days].sort((a,b)=>b.n-a.n)[0]}}
const clock=i=>String(i%24).padStart(2,'0')+':00';
const oneBars=(cols,label)=>{const top=Math.max(...cols.map(c=>c.v),1e-9);return `<div class="stchart"><p class="stkey"><b>${label}</b></p><div class="stbars">${cols.map((c,i)=>`<button aria-label="${c.name}: ${c.tip.replace(/<br>/g,', ')}"><i class="in" style="height:${(c.v/top*100).toFixed(2)}%"></i><span class="sttip${i<cols.length/2?'':' r'}"><b>${c.name}</b><br>${c.tip}</span></button>`).join('')}</div><div class="stlabs" aria-hidden="true">${cols.map(c=>`<span>${c.l}</span>`).join('')}</div></div>`};
function whenHtml(h){const w=statWhen(h);if(w.n<WHEN_MIN)return`<p class="stlead">This needs at least ${WHEN_MIN} auctions sold to mean anything. TSM has ${w.n} so far.</p>`;const f1=v=>+v.toFixed(1);
 return`<p class="stlead">Your auctions sell most on <b>${w.day.l}s</b>, and between <b>${clock(w.top)} and ${clock(w.top+3)}</b>, when ${Math.round(w.share*100)}% of them sold. From all ${w.n.toLocaleString('en-GB')} since ${dayText(w.first)}, whichever days are picked above.</p>`
  +oneBars(w.days.map(d=>({l:d.l.slice(0,3),name:d.l,v:d.n,tip:`${f1(d.n)} sold on average<br>${gold0(d.c)} on average`})),'Auctions sold on an average day')+oneBars(w.hours.map(x=>({l:x.h%6?'':clock(x.h),name:`${clock(x.h)} to ${clock(x.h+1)}`,v:x.n,tip:`${x.n} sold<br>${Math.round(x.n/w.n*100)}% of them`})),'Auctions sold by hour')
  +'<p class="note">This is when they sold while you had things listed, so it also reflects when you usually post. If you never list on a Tuesday, nothing sells on one. TSM times a sale by when the gold reached your mailbox, which can be a little after it sold.</p>'}

// ---------- sold since your last visit, for the Dashboard ----------
// What TSM has recorded in all, kept with each visit's prices (see changes.js). The difference is what's new, whenever it sold
function soldTotals(){const h=tsmHere();if(!h||TSM.v!==TSM_V)return null;const by={};for(const [,k,id,q,c,n] of h.led)if(k==='sa'){const x=by[id]=by[id]||[0,0,0];x[0]+=q;x[1]+=c;x[2]+=n}return by}
function soldSince(){const now=soldTotals(),was=SINCE&&SINCE.s;if(!now||!was)return null;const rows=Object.entries(now).map(([id,x])=>{const o=was[id]||[0,0,0];return{id:+id,q:x[0]-o[0],c:x[1]-o[1],n:x[2]-o[2]}}).filter(r=>r.q>0&&r.c>0).sort((a,b)=>b.c-a.c);
 return rows.length?{rows,c:rows.reduce((t,r)=>t+r.c,0),n:rows.reduce((t,r)=>t+r.n,0)}:null}
function soldPanel(){const s=soldSince();if(!s)return'';const more=s.rows.slice(5);
 return`<section class="hp" id="soldSince"><h3><button data-go="stats">Sold since your last visit ›</button></h3><p>${s.n.toLocaleString('en-GB')} auction${s.n===1?'':'s'} brought in ${gold0(s.c)}, new in TSM since ${visitTime(SINCE.t)}.</p>${s.rows.slice(0,5).map(r=>`<div class="hr1"><button class="hrow" data-item="${r.id}">${icon(r.id)}<span class="hn"><b>${esc(statName(r.id))}</b><small>${r.q.toLocaleString('en-GB')} sold</small></span><span class="hv"><b>${coin(r.c)}</b><small>${plain(r.c/r.q)} each</small></span></button><span class="nocart"></span></div>`).join('')}${more.length?`<p class="more">and ${more.length} more item${more.length===1?'':'s'}, ${gold0(more.reduce((t,r)=>t+r.c,0))}</p>`:''}</section>`}

// ---------- drawing it ----------
function statBars(h,from,to){const n=Math.round((to-from)/DAY)+1,step=n>45?7:1,cols=[];
 for(let t=to-(step-1)*DAY;t>from-step*DAY;t-=step*DAY)cols.unshift({t:Math.max(t,from),e:t+(step-1)*DAY,...statSum(h.led.filter(r=>r[0]>=Math.max(t,from)&&r[0]<=t+(step-1)*DAY))});
 const top=Math.max(1,...cols.flatMap(c=>[c.inn,c.out])),pc=v=>(v/top*100).toFixed(2),when=c=>step>1&&c.e>c.t?`${dayText(c.t)} – ${dayText(c.e)}`:statDay(c.t);
 return `<div class="stchart"><p class="stkey"><span><i class="in"></i>Money in</span><span><i class="out"></i>Money out</span><span class="m">${step>1?'by week':'click a day to see just that day'}</span></p>
 <div class="stgrid"><div class="pcy" aria-hidden="true"><span>${gold0(top)}</span><span>0</span></div><div class="stbars">${cols.map((c,i)=>`<button ${step>1?'':`data-day="${c.t}"`} aria-label="${when(c)}: ${gold0(c.inn)} in, ${gold0(c.out)} out"><i class="in" style="height:${pc(c.inn)}%"></i><i class="out" style="height:${pc(c.out)}%"></i><span class="sttip${i<cols.length/2?'':' r'}"><b>${when(c)}</b><br>In ${gold0(c.inn)}<br>Out ${gold0(c.out)}<br>${c.net<0?'Down':'Up'} ${gold0(Math.abs(c.net))}</span></button>`).join('')}</div>
 <div class="pcdays" aria-hidden="true"><span>${dayText(from)}</span><span>${dayText(to)}</span></div></div></div>`}
function statTable(id,cols,rows,sort,none){const T_=$(id),val=(r,k)=>r[k]??-Infinity;if(sort)rows.sort((a,b)=>sort.k==='name'?sort.d*a.name.localeCompare(b.name):sort.d*(val(a,sort.k)<val(b,sort.k)?-1:val(a,sort.k)>val(b,sort.k)?1:0));
 T_.querySelector('thead').innerHTML='<tr>'+cols.map(([k,l,,tip])=>`<th${k?` data-k="${k}"`:''}${tip?` title="${tip}"`:''}>${l}</th>`).join('')+'</tr>';
 T_.querySelector('tbody').innerHTML=rows.map(r=>'<tr>'+cols.map(c=>`<td>${c[2](r)}</td>`).join('')+'</tr>').join('')||`<tr><td colspan="${cols.length}" class="m">${none}</td></tr>`;if(sort&&rows.length)sortMark(T_,sort.k,sort.d)}
function renderStats(){const h=tsmHere(),has=!!h&&TSM.v===TSM_V;$('statNone').hidden=has;$('statAll').hidden=!has;
 if(!has){$('statWhy').textContent=!TSM?'This tab shows what you sold, spent and made each day, read from the TradeSkillMaster addon. It\'s optional, and nothing in the file is uploaded.':h?'The desk needs to read TSM\'s file once more to fill this in.':'Nothing in your TSM file is for the auction house picked in Settings.';
  $('statLink').textContent=TSM?'TradeSkillMaster settings':'Connect TradeSkillMaster';return}
 const end=statEnd(),isNow=end===localDay(Date.now()),num=n=>n.toLocaleString('en-GB'),card=(l,v,s)=>`<div class="card stc"><div class="lbl">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
 // projections
 const span=STAT_SPANS.includes(+S.statBase)?+S.statBase:14,p=statProject(h,span);$('statBase').value=span;
 $('statProj').innerHTML=card(`Now${isNow?'':', '+statDay(end)}`,gold0(h.money),h.chars.length>1?`across ${h.chars.length} characters`:'on your character')
  +(p?[[7,'In a week'],[14,'In 2 weeks'],[30,'In 30 days']].map(([d,l])=>{const x=p.at(d);return card(`${l} · ${statDay(end+d*DAY)}`,gold0(x.mid),`likely ${gold0(x.lo)} to ${gold0(x.hi)}<br>selling about ${gold0(p.inn*d)}`)}).join(''):'');
 $('statHow').innerHTML=!p?'Projections need at least 3 full days of TSM\'s gold log.':`On an average day over ${p.n<span?'the':'the last'} ${p.n} full days${p.n<span?' TSM has':''}, you took in <b>${gold0(p.inn)}</b> and spent <b>${gold0(p.out)}</b>${Math.abs(p.other)>=1000?`. Another <b>${gold0(Math.abs(p.other))}</b> a day ${p.other<0?'left your gold without TSM recording why. Lost auction deposits are probably part of it':'came in without TSM recording why. Quests and looted gold are probably part of it'}`:''}. Overall, your gold went <b class="${p.rate<0?'w':'g'}">${p.rate<0?'down':'up'} ${gold0(Math.abs(p.rate))} a day</b>.`;
 renderGoal(h,p);renderWorth(h,card);
 // the days picked
 const [from,to]=statRange(h),one=from===to,rows=h.led.filter(r=>r[0]>=from&&r[0]<=to),s=statSum(rows),days=Math.round((to-from)/DAY)+1,sold=statSold(h,rows),spent=statSpent(rows),src=statSources(sold);
 const label=t=>t===end&&isNow?'Today':t===end-DAY&&isNow?'Yesterday':statDay(t),on=one&&statSpan[0]==='d'?(to===end?'d0':to===end-DAY?'d1':''):statSpan;
 $('statSpan').querySelectorAll('[data-s]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.s===on));if(b.dataset.s==='d0')b.textContent=label(end);if(b.dataset.s==='d1')b.textContent=label(end-DAY)});
 const first=h.led.reduce((m,r)=>Math.min(m,r[0]),end),single=statSpan[0]==='d';$('statPrev').hidden=$('statNext').hidden=!single;$('statPrev').disabled=from<=first;$('statNext').disabled=to>=end;
 $('statWhen').textContent=single?statDay(from,{weekday:'long',day:'numeric',month:'long'}):`${dayText(from)} to ${dayText(to)}`;
 const known=sold.filter(x=>x.profit!=null),made=known.reduce((t,x)=>t+x.profit,0),best=[...known].sort((a,b)=>b.profit-a.profit)[0],a=v=>one?'':` · ${gold0(v/days)} a day`;
 $('statCards').innerHTML=card('Money in',gold0(s.inn),`${num(s.n)} auction${s.n===1?'':'s'} sold${a(s.inn)}`)+card('Money out',gold0(s.out),`${spent.length?'most on '+esc([...spent].sort((x,y)=>y.c-x.c)[0].name):'nothing spent'}${a(s.out)}`)
  +card('In minus out',`<span class="${s.net<0?'w':'g'}">${s.net>0?'+':''}${gold0(s.net)}</span>`,'only what TSM records')+card('Profit on what you sold, estimated',`<span class="${made<0?'w':'g'}">${gold0(made)}</span>`,best&&best.profit>0?`most from ${esc(best.name)}, ${gold0(best.profit)}`:'nothing sold');
 document.querySelectorAll('#statView button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===statView));for(const v of ['days','sold','spent','unsold','vs','when'])$('stat-'+v).hidden=v!==statView;
 if(statView==='days'){$('statChart').innerHTML=one?'':statBars(h,from,to);const list=[];for(let t=to;t>=from;t-=DAY)list.push({t,...statSum(rows.filter(r=>r[0]===t)),gold:h.gold[t]});
  statTable('statDayT',[['','Day',r=>`<button class="lk" data-day="${r.t}">${label(r.t)}</button>`],['','Auctions sold',r=>num(r.n)],['','Money in',r=>gold0(r.inn)],['','Money out',r=>gold0(r.out)],['','In minus out',r=>`<span class="${r.net<0?'w':r.net>0?'g':'m'}">${r.net>0?'+':''}${gold0(r.net)}</span>`],['','Gold at the end',r=>gold0(r.gold)]],list,null,'Nothing here.')}
 const item=r=>`<div class="nm">${icon(r.id,1)}<button class="lk" data-item="${+r.id}">${esc(r.name)}</button></div>`;
 if(statView==='sold'){const top=Math.max(1,...src.map(x=>Math.abs(x.v)));$('statSrc').innerHTML=src.length?`<h3>Where the profit came from</h3>${src.map(x=>`<div class="stsrc"><span>${esc(statSrc(x.s))}</span><span class="sttrack"><i class="${x.v<0?'neg':''}" style="width:${(Math.abs(x.v)/top*100).toFixed(1)}%"></i></span><b class="${x.v<0?'w':''}">${gold0(x.v)}</b></div>`).join('')}`:'';
  statTable('statSoldT',[['name','Item',item],['q','Units sold',r=>num(r.q)+(r.vend?`<small class="m" style="display:block">${r.vend===r.q?'all':num(r.vend)} to a vendor</small>`:'')],['n','Sales',r=>num(r.n)],['c','Money in',r=>coin(r.c),'After the auction house cut'],['each','Each',r=>coin(r.each)],['profit','Profit, estimated',r=>r.profit==null?'<span class="m" title="A material has no price">–</span>':coin(r.profit),'Money in, less what the units cost you to buy or make'],['','How you got it',r=>`<span class="m">${r.parts.map(p=>esc(statSrc(p.src))).join(', ')}</span>`]],sold,statSort.sold,'Nothing sold.')}
 if(statView==='spent')statTable('statSpentT',[['name','What on',r=>r.item?item(r):`<div class="nm"><span class="ico sm"></span><b>${esc(r.name)}</b></div>`],['q','Units bought',r=>r.item?num(r.q):'<span class="m">–</span>'],['c','Spent',r=>coin(r.c)],['each','Each',r=>coin(r.each)],['','From',r=>!r.item?'':`<span class="m">${[r.q>r.v+r.t?'auction house':'',r.v?'vendor':'',r.t?'trade':''].filter(Boolean).join(', ')}</span>`]],spent,statSort.spent,'Nothing spent.');
 if(statView==='vs'){const v=statCompare(h),days=([a,b])=>a===b?statDay(a):`${dayText(a)} to ${dayText(b)}`,ch=(x,money=coin)=>`<span class="${x<0?'w':x>0?'g':'m'}">${x>0?'+':''}${money(x)}</span>`;$('statVsP').textContent=v.why||`${days(v.now)}, against ${days(v.was)}.`;$('statVs').hidden=!!v.why;
  if(!v.why){const c=(l,a,b,good=1)=>card(l,gold0(b),`<span class="${(b-a)*good<0?'w':b===a?'':'g'}">${b===a?'the same as':`${gold0(Math.abs(b-a))} ${b<a?'less':'more'} than`} before</span> · was ${gold0(a)}`);
   $('statVsCards').innerHTML=c('Money in',v.A.sum.inn,v.B.sum.inn)+c('Money out',v.A.sum.out,v.B.sum.out,0)+c('Profit on what you sold, estimated',v.A.made,v.B.made);
   const cols=[['was','Profit before',r=>coin(r.was)],['now','Profit now',r=>coin(r.now)],['ch','Change',r=>ch(r.ch)]],flat=l=>l.map(([,...c])=>['',...c]);
   statTable('statVsSrcT',[['','Where it came from',r=>esc(r.name)],...flat(cols)],v.src,null,'Nothing sold.');
   statTable('statVsT',[['name','Item',item],['qa','Sold before',r=>num(r.qa)],['qb','Sold now',r=>num(r.qb)],...cols],v.items,statSort.vs,'Nothing sold.')}}
 if(statView==='when')$('stat-when').innerHTML=whenHtml(h);
 if(statView==='unsold'){const all=statUnsold(rows),u=all.reduce((t,x)=>({sa:t.sa+x.sa,lost:t.lost+x.lost,dep:t.dep+(x.dep||0)}),{sa:0,lost:0,dep:0}),list=all.filter(x=>x.lost);
  $('statUnsoldP').innerHTML=!list.length?'':`Of every 100 units listed, <b>${Math.round(u.sa/(u.sa+u.lost)*100)}</b> sold and the rest were cancelled or expired. ${DEP[S.listH]?`That lost about <b>${gold0(u.dep)}</b> in deposits, if you listed for ${S.listH} hours (<b>List for</b>, in Settings).`:'Pick how long you <b>List for</b> in Settings to see what that cost in deposits.'}`;
  const share=r=>`<span class="${r.rate<.1?'w':''}">${r.rate>0&&r.rate<.01?'under 1':Math.round(r.rate*100)}%</span>`;
  statTable('statUnsoldT',[['name','Item',item],['sa','Units sold',r=>num(r.sa)],['c','Cancelled',r=>num(r.c)],['e','Expired',r=>num(r.e)],['rate','Sold, of units listed',share,'Relisting the same units counts them again'],['dep','Deposits lost, estimated',r=>coin(r.dep)]],list,statSort.unsold,'Nothing was cancelled or expired.')}
 statNames([...sold.map(x=>x.id),...spent.filter(x=>x.item).map(x=>x.id),...(statView==='unsold'?statUnsold(rows).map(x=>x.id):[])])}
$('statBase').innerHTML=STAT_SPANS.map(n=>`<option value="${n}">last ${n} days</option>`).join('');
$('statBase').addEventListener('change',e=>{S.statBase=+e.target.value;save();renderStats()});
$('goal').value=+S.goal>0?S.goal:'';$('goal').addEventListener('input',e=>{S.goal=+e.target.value>0?+e.target.value:null;save();const h=tsmHere();if(h)renderGoal(h,statProject(h,+$('statBase').value))});
$('statLink').addEventListener('click',()=>$('tsmBtn').click());
$('statSpan').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b){statSpan=b.dataset.s;renderStats()}});
for(const [id,d] of [['statPrev',-1],['statNext',1]])$(id).addEventListener('click',()=>{statSpan='d'+(statRange(tsmHere())[0]+d*DAY);renderStats()});
$('statView').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b){statView=b.dataset.v;renderStats()}});
$('statAll').addEventListener('click',e=>{const d=e.target.closest('[data-day]'),i=e.target.closest('[data-item]'),th=e.target.closest('th[data-k]');
 if(d){statSpan='d'+d.dataset.day;if(e.target.closest('table'))statView='sold';renderStats();$('statSpan').scrollIntoView({block:'nearest'})}else if(i)itemPanel(+i.dataset.item);
 else if(th){const v=statView,k=th.dataset.k,o=statSort[v];statSort[v]={k,d:o.k===k?-o.d:k==='name'?1:-1};renderStats()}});
