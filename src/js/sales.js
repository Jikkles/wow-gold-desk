// ---------- sales: what your auction house sold a day over the last 7 full days ----------
// One small request an item, so each is asked for once a day, best sellers first, and kept in this browser. Until it arrives the last
// 24 hours stand in (see salesOf). WK: item -> {all, sure, day it was worked out}
const SALES_AT_ONCE=4,SALES_MAX=250;
const salesKey=()=>meta.house?`sales:${S.region}:${meta.house}`:null;
// rows: one a day, with the hours tk.gg was watching. A day missing after the item first appeared sold nothing
function weekSales(daily,today=utcDay(Date.now())){const f=daily.f,g=k=>f.indexOf(k),rows=daily.rows||[];if(!rows.length)return null;
 const first=Math.min(...rows.map(r=>r[g('d')])),by=new Map(rows.map(r=>[r[g('d')],r]));let all=0,sure=0,hours=0;
 for(let i=1;i<=7;i++){const d=today-i*864e5,r=by.get(d);if(d<first)continue;if(!r){hours+=24;continue}
  all+=r[g('vol')]||0;sure+=Math.min(r[g('sure')]||0,r[g('vol')]||0);hours+=r[g('hours')]??24}
 return hours>=24?{all:all/hours*24,sure:sure/hours*24,day:today}:null}
// anything over 2 days old is no better than the last 24 hours
async function keptSales(){const key=salesKey();if(!key||Object.keys(WK).length)return;
 try{const old=await idbDo('readonly',s=>s.get(key));if(!old||key!==salesKey())return;const today=utcDay(Date.now());for(const id in old)if(today-old[id].day<=2*864e5)WK[id]=old[id]}catch(e){}}
// what the open tab shows
function salesIds(){const t=S.tab,made=ps=>ps.flatMap(p=>REC[p].map(x=>x.product));
 return PROFS[t]?made([t]):t==='home'?[...made(myProfs()),...Object.keys(tsmStock()).map(Number)]:t==='herb'?[...HERBS,...HERBX].map(r=>r[0]):t==='mine'?oreRows().map(r=>r.id):t==='skin'?Object.keys(SKIN_ITEMS).map(Number)
  :t==='fish'?FISHI.map(x=>x[0]):t==='farm'?FARM.flatMap(a=>a.drops.map(d=>d.id)):t==='vend'&&S.vview!=='sell'?vendorBuys().filter(r=>r.unit>0).map(r=>r.id)
  :t==='flips'?flipRows().filter(r=>r.unit>0&&!r.flag).sort((a,b)=>b.psug-a.psug).slice(0,100).map(r=>r.id):[]}
let salesBusy=false,salesAgain=false;
async function loadSales(){if(salesBusy){salesAgain=true;return}const key=salesKey();if(!key||S.sales==='day'||S.sales==='tsm')return;
 const today=utcDay(Date.now()),ids=[...new Set(salesIds())].filter(id=>TA[id]&&(WK[id]||{}).day!==today).sort((a,b)=>(TA[b].vol||0)-(TA[a].vol||0)).slice(0,SALES_MAX);if(!ids.length)return;
 salesBusy=true;let next=0,failed=0,got=0;const base=`${TK}/api/m/${S.region}-2-${meta.house}/item/`;
 const one=async()=>{while(next<ids.length&&failed<5&&key===salesKey()){const id=ids[next++];
  try{const m=await getJSON(base+id+'?hours=1');if(key!==salesKey())return;const w=m.daily?weekSales(m.daily,today):null;if(w){WK[id]=w;got++}failed=0;if(got===40)renderAll()}catch(e){failed++}}};
 await Promise.all(Array.from({length:SALES_AT_ONCE},one));salesBusy=false;
 if(got&&key===salesKey()){try{await idbDo('readwrite',s=>s.put({...WK},key))}catch(e){}renderAll()}
 if(salesAgain){salesAgain=false;loadSales()}}
