// ---------- price charts: market value by day, from the same history the 7-day averages use ----------
let HDAYS=[];// midnight (UTC) of each kept day; an item's days line up with the end of it
const utcDay=t=>Math.floor(t/864e5)*864e5;
// one entry a day, oldest first, v null where nothing was listed. Today's is the price the desk is using now
function priceDays(id){const h=HALL[id],off=h?HDAYS.length-h.length:0,out=h?h.map((x,i)=>({t:HDAYS[i+off],v:x&&x[1]>0?x[1]:null,n:x?x[3]:0})).filter(p=>p.t):[];
 const now=FA[id]||{},today=utcDay(Date.now());if(!out.length||!(now.mkt>0))return out;
 const last=out[out.length-1],p={t:today,v:now.mkt,n:now.qty??0};if(last.t>=today)out[out.length-1]=p;else out.push(p);return out}
// how today compares with the other days
function priceNote(ds){const last=ds[ds.length-1],prev=ds.slice(0,-1).filter(p=>p.v).map(p=>p.v);if(!last||prev.length<5)return null;
 const lo=Math.min(...prev),hi=Math.max(...prev),avg=prev.reduce((a,b)=>a+b,0)/prev.length,n=Math.round((last.t-ds[0].t)/864e5)+1,d=last.v?(last.v-avg)/avg:null;
 const text=last.t<utcDay(Date.now())||d==null?'None listed right now':last.v<lo?`Cheapest in ${n} days`:last.v>hi?`Dearest in ${n} days`:Math.abs(d)<.05?`About its ${n}-day average`:`${Math.abs(Math.round(d*100))}% ${d<0?'under':'over'} its ${n}-day average`;
 return{lo,hi,avg,n,d,text}}
const dayText=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
function priceChart(id){const ds=priceDays(id),note=priceNote(ds);if(!note)return '<p class="m pcnone">Not enough price history for a chart yet.</p>';
 const vs=ds.filter(p=>p.v).map(p=>p.v),lo=Math.min(...vs),hi=Math.max(...vs),y=v=>hi===lo?50:4+92*(hi-v)/(hi-lo),x=i=>i/(ds.length-1)*100;
 let d='',gap=true;ds.forEach((p,i)=>{if(!p.v){gap=true;return}d+=`${gap?'M':'L'}${x(i).toFixed(2)},${y(p.v).toFixed(2)}${gap?'h0':''}`;gap=false});
 const tone=note.d<=-.1?'g':note.d>=.1?'w':'m';
 return `<div class="pchart"><p><b class="${tone}">${note.text}</b> <span class="m">· dashed line: average, ${plain(note.avg)}</span></p>
 <div class="pcgrid"><div class="pcy" aria-hidden="true">${hi===lo?`<span></span><span>${plain(hi)}</span><span></span>`:`<span>${plain(hi)}</span><span>${plain(lo)}</span>`}</div>
 <div class="pcbox" data-chart="${id}" tabindex="0" role="img" aria-label="Market value over ${note.n} days: lowest ${plain(lo)}, highest ${plain(hi)}, average ${plain(note.avg)}. ${note.text}. Arrow keys read each day."><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="pcavg" d="M0,${y(note.avg).toFixed(2)}H100"/><path class="pcline" d="${d}"/></svg><i class="pcx" hidden></i><i class="pcdot" hidden></i><span class="pctip" role="status" hidden></span></div>
 <div class="pcdays" aria-hidden="true"><span>${dayText(ds[0].t)}</span><span>today</span></div></div></div>`}
// pointing at a day, or stepping to it with the arrow keys, shows its price
function chartAt(box,i){const ds=priceDays(+box.dataset.chart);if(ds.length<2)return;i=Math.max(0,Math.min(ds.length-1,i));box.dataset.at=i;
 const p=ds[i],vs=ds.filter(q=>q.v).map(q=>q.v),lo=Math.min(...vs),hi=Math.max(...vs),x=i/(ds.length-1)*100,[line,dot,tip]=['.pcx','.pcdot','.pctip'].map(q=>box.querySelector(q));
 line.hidden=tip.hidden=false;line.style.left=dot.style.left=x+'%';dot.hidden=!p.v;if(p.v)dot.style.top=(hi===lo?50:4+92*(hi-p.v)/(hi-lo))+'%';
 tip.innerHTML=`${i===ds.length-1&&p.t>=utcDay(Date.now())?'Today':dayText(p.t)}: <b>${p.v?plain(p.v):'none listed'}</b>${p.v&&p.n?` <span class="m">${p.n.toLocaleString('en-GB')} listed</span>`:''}`;
 tip.style.left=`clamp(0px, calc(${x}% - ${tip.offsetWidth/2}px), calc(100% - ${tip.offsetWidth}px))`}
function chartOff(box){delete box.dataset.at;box.querySelectorAll('i,.pctip').forEach(e=>{e.hidden=true})}
for(const ev of ['pointermove','pointerdown'])document.addEventListener(ev,e=>{const box=e.target.closest&&e.target.closest('.pcbox');document.querySelectorAll('.pcbox[data-at]').forEach(b=>{if(b!==box&&b!==document.activeElement)chartOff(b)});
 if(box){const r=box.getBoundingClientRect(),n=priceDays(+box.dataset.chart).length;chartAt(box,Math.round((e.clientX-r.left)/r.width*(n-1)))}});
document.addEventListener('focusin',e=>{if(e.target.matches('.pcbox:focus-visible'))chartAt(e.target,1e9)});
document.addEventListener('focusout',e=>{if(e.target.matches('.pcbox'))chartOff(e.target)});
document.addEventListener('keydown',e=>{const box=e.target.closest&&e.target.closest('.pcbox'),step={ArrowLeft:-1,ArrowRight:1}[e.key];if(!box||!step)return;e.preventDefault();chartAt(box,(box.dataset.at==null?1e9:+box.dataset.at)+step)});
