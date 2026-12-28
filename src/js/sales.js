// ---------- sales: what your auction house sells a day ----------
// The last 24 hours come with the house's prices (see load.js). The average of the last 7 full days takes one small request to tk.gg an
// item, so it's only asked for the items on screen, once a day each, and kept in this browser. Until it's here the last 24 hours stand in.
// WK: item -> {all, sure, day it was worked out, days: {day: sold}}
const SALES_AT_ONCE=2,SALES_ROWS=100,SALES_REST=10*60000;// at most this many rows a day; what you open is always asked for
const salesKey=()=>meta.house?`sales:${S.region}:${meta.house}`:null;
// rows: one a day, with the hours tk.gg was watching. A day missing after the item first appeared sold nothing
function weekSales(daily,today=utcDay(Date.now())){const f=daily.f,g=k=>f.indexOf(k),rows=daily.rows||[];if(!rows.length)return null;
 const first=Math.min(...rows.map(r=>r[g('d')])),by=new Map(rows.map(r=>[r[g('d')],r])),days={};let all=0,sure=0,hours=0;
 for(let i=1;i<=7;i++){const d=today-i*864e5,r=by.get(d);if(d<first)continue;if(!r){hours+=24;continue}
  all+=r[g('vol')]||0;sure+=Math.min(r[g('sure')]||0,r[g('vol')]||0);hours+=r[g('hours')]??24}
 // for your real share (see tsm.js): a day watched for under half can't be compared
 for(const r of rows){const d=r[g('d')],h=r[g('hours')]??24;if(h>=12&&d<today&&d>=today-TSM_DAYS*864e5)days[d]=(r[g('vol')]||0)*24/h}
 return hours>=24?{all:all/hours*24,sure:sure/hours*24,day:today,days}:null}
// anything over 2 days old is no better than the last 24 hours
async function mergeSales(key){try{const old=await idbDo('readonly',s=>s.get(key));if(!old||key!==salesKey())return;const today=utcDay(Date.now());for(const id in old)if(!WK[id]&&today-old[id].day<=2*864e5)WK[id]=old[id]}catch(e){}}
async function keptSales(){const key=salesKey();if(key&&!Object.keys(WK).length)await mergeSales(key)}
// the items on screen, top first. A recipe's materials don't count: what they sell doesn't matter to it
function salesSeen(){const tab=$('t-'+S.tab);if(!tab||['shop','level','how'].includes(S.tab))return[];
 return[...new Set([...tab.querySelectorAll('[data-tt],[data-item]')].filter(e=>{if(e.closest('.chips,.mat'))return false;const r=e.getBoundingClientRect();return r.height>0&&r.bottom>0&&r.top<innerHeight}).map(e=>+(e.dataset.tt||e.dataset.item)))]}
let salesBusy=false,salesAgain=false,salesTimer=null,salesWait=0,salesOpened=[],salesNone={for:null,ids:new Set()};
// once the page has been still for a moment, so scrolling past something doesn't ask for it
function lookSales(){clearTimeout(salesTimer);salesTimer=setTimeout(askSales,500)}
function openSales(id){salesOpened.push(+id);askSales()}
async function askSales(){const key=salesKey(),tab=S.tab,today=utcDay(Date.now());if(!key||meta.tkOff||document.hidden||S.sales==='day'||S.sales==='tsm'||Date.now()<salesWait)return;
 if(salesBusy){salesAgain=true;return}
 if(salesNone.for!==key+today)salesNone={for:key+today,ids:new Set()};
 const none=salesNone.ids,asked=new Set(),want=id=>TA[id]&&(WK[id]||{}).day!==today&&!none.has(id)&&!asked.has(id);
 const used=Object.values(WK).filter(w=>w.day===today).length+none.size,rows=salesSeen().filter(want).slice(0,Math.max(0,SALES_ROWS-used));
 const take=()=>{while(salesOpened.length){const id=salesOpened.shift();if(want(id))return id}while(S.tab===tab&&rows.length){const id=rows.shift();if(want(id))return id}return null};
 let failed=0,got=0;salesBusy=true;
 const one=async()=>{for(let id;failed<3&&key===salesKey()&&(id=take())!=null;){asked.add(id);
  try{const m=await getJSON(`${TK}/api/m/${S.region}-2-${meta.house}/item/${id}?hours=1`,{signal:AbortSignal.timeout(1e4)});if(key!==salesKey())return;
   const w=m.daily?weekSales(m.daily,today):null;if(w){WK[id]=w;got++;soldInPanel(id)}else none.add(id);failed=0}
  catch(e){if(/^404/.test(e.message))none.add(id);else failed++}}};
 await Promise.all(Array.from({length:SALES_AT_ONCE},one));salesBusy=false;
 if(failed>=3){salesWait=Date.now()+SALES_REST;salesOpened=[]}// not answering: leave it be for a while
 if(got&&key===salesKey()){await mergeSales(key);// another tab may have kept some since
  if(key===salesKey()){try{await idbDo('readwrite',s=>s.put({...WK},key))}catch(e){}renderAll();loadTsmShare()}}
 if(salesAgain||salesOpened.length){salesAgain=false;lookSales()}}
addEventListener('scroll',lookSales,{passive:true});addEventListener('resize',lookSales);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)lookSales()});
