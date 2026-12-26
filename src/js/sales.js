// ---------- sales: what your auction house sells a day ----------
// The last 24 hours come with the house's prices (see load.js). Averages over 7 days needed a request to tk.gg for every item; it
// stopped sharing that history on 26 Dec 2026, so none are made now. Ones this browser already has are used until they're 2 days old.
// WK: item -> {all, sure, day it was worked out}
const salesKey=()=>meta.house?`sales:${S.region}:${meta.house}`:null;
async function keptSales(){const key=salesKey();if(!key||Object.keys(WK).length)return;
 try{const old=await idbDo('readonly',s=>s.get(key));if(!old||key!==salesKey())return;const today=utcDay(Date.now());for(const id in old)if(today-old[id].day<=2*864e5)WK[id]=old[id]}catch(e){}}
