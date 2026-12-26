// ---------- sales: what your auction house sells a day ----------
// Three sources, best first: the desk's own counts, which a GitHub job works out every hour from Blizzard's data (see tools/sales.js);
// tk.gg's last 24 hours, which come with its prices (see load.js); and 7-day averages this browser kept from before 26 Dec 2026, when
// tk.gg stopped sharing the history behind them, until they're 2 days old. WK: item -> {all, sure, day it was worked out}
const salesKey=()=>meta.house?`sales:${S.region}:${meta.house}`:null;
async function keptSales(){const key=salesKey();if(!key||Object.keys(WK).length)return;
 try{const old=await idbDo('readonly',s=>s.get(key));if(!old||key!==salesKey())return;const today=utcDay(Date.now());for(const id in old)if(today-old[id].day<=2*864e5)WK[id]=old[id]}catch(e){}}
// OWN: the desk's own counts for the auction house picked, or nothing if it isn't counted. Asked for at most every 20 minutes
let OWN={key:null,at:0,v:null};
async function loadOwn(){const key=salesKey();if(!key||(OWN.key===key&&Date.now()-OWN.at<20*60000))return;
 let v=OWN.key===key?OWN.v:null;try{const got=await getJSON(`${COUNTS}/${S.region}-${meta.house}.json`);if(got.items&&got.t)v=got}catch(e){}
 if(key===salesKey())OWN={key,at:Date.now(),v}}
// what: 'day' or 'week'. An item it never saw sell sold nothing. Counts that stopped being updated aren't used for long
function ownOf(id,what){const v=OWN.key===salesKey()?OWN.v:null,day=what==='day';if(!v||v[what+'Hours']<(day?12:24)||Date.now()-v.t>(day?12:72)*HOUR)return null;
 const x=v.items[id],at=v.f.indexOf(what);return x?{all:x[at]||0,sure:x[at+1]||0}:{all:0,sure:0}}
const weekOf=id=>ownOf(id,'week')||WK[id]||null;
