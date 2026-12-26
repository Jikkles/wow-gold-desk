// ---------- TradeSkillMaster (optional) ----------
// Someone who uses TSM can point the desk at its saved file, for the recipes they know, what they own and the share of sales they really
// win. The file is read in this browser and never sent anywhere. With none connected, every function here steps aside.
// TSM: {at: when TSM saved it, region, houses: {'pvp|alliance': {chars, recipes: spell ids, stock, listed, sold: {id: {day: units}}, left,
// money: copper now, gold: {day: copper at its end}, led: the ledger, see stats.js,
// when: {weekday (0 Sunday) * 24 + hour: [auctions sold, copper]}}}}
let TSM=null,tsmFile=null,tsmLocked=false,tsmVol={key:null,items:{}};
// a copy kept by an older desk is missing what was added since, so it's read again
const TSM_DAYS=30,TSM_ITEMS=60,TSM_V=3;
const tsmOn=k=>(S.tsm||{})[k]!==false;
// a Lua table written by the game, as nested objects
function luaTable(text,name){const m=new RegExp(`^${name}\\s*=\\s*`,'m').exec(text);if(!m)return null;let i=m.index+m[0].length;
 const bad=()=>{throw new Error('the file looks cut short. Try again in a moment')};
 const gap=()=>{for(;;){while(i<text.length&&text.charCodeAt(i)<=32)i++;if(!text.startsWith('--',i))return;i=text.indexOf('\n',i);if(i<0)i=text.length}};
 const str=()=>{let j=++i;for(;text[j]!=='"';j++){if(j>=text.length)bad();if(text[j]==='\\')j++}const s=text.slice(i,j);i=j+1;return s.includes('\\')?s.replace(/\\([\s\S])/g,(_,c)=>c==='n'?'\n':c==='r'?'\r':c):s};
 const val=()=>{gap();if(text[i]==='"')return str();
  if(text[i]==='{'){i++;const o=Object.create(null);for(let n=1;;){gap();if(i>=text.length)bad();if(text[i]==='}'){i++;return o}
   let k;if(text[i]==='['){i++;k=val();gap();if(text[i++]!==']')bad();gap();if(text[i++]!=='=')bad()}else k=n++;
   o[k]=val();gap();if(text[i]===','||text[i]===';')i++}}
  const w=/[^\s,;\]{}]+/y;w.lastIndex=i;const t=w.exec(text);if(!t)bad();i+=t[0].length;return t[0]==='true'?true:t[0]==='false'?false:t[0]==='nil'?null:isNaN(t[0])?t[0]:+t[0]};
 return val()}
const tsmId=s=>+(/^i:(\d+)/.exec(s)||[])[1]||0;
// midnight of the reader's own day, written as if it were UTC, so days can be counted in even steps
const localDay=t=>{const d=new Date(t);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())};
// only what the desk uses is kept, and no names of who bought what
function readTsm(text,at,region){const db=luaTable(text,'TradeSkillMasterDB');if(!db)throw new Error('that isn\'t TSM\'s file. Pick TradeSkillMaster.lua, in SavedVariables');
 const houses={},who={},logs=[],led=new Map(),house=(realm,side)=>houses[realm.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')+'|'+side.toLowerCase()]??={chars:[],recipes:{},stock:{},listed:{},sold:{},left:{},money:0,gold:{},led:[],when:{}};
 const keys=Object.keys(db).map(k=>/^([sfr])@(.+)@internalData@(\w+)$/.exec(k)).filter(Boolean);
 for(const [k,scope,at_,what] of keys){const v=db[k];
  if(scope==='s'){const c=/^(.+) - (Alliance|Horde) - (.+)$/.exec(at_);if(!c)continue;const h=house(c[3],c[2]);who[c[1]+'|'+c[3]]=h;if(!h.chars.includes(c[1]))h.chars.push(c[1]);
   if(what==='money'&&v>0)h.money+=v;if(what==='goldLog'&&typeof v==='string')logs.push([h,v]);
   const to=/^(bag|bank|mail)Quantity$/.test(what)?h.stock:what==='auctionQuantity'?h.listed:null;if(to&&v)for(const s in v){const id=tsmId(s);if(id&&v[s]>0)to[id]=(to[id]||0)+v[s]}}
  else if(scope==='f'&&what==='crafts'){const c=/^(Alliance|Horde) - (.+)$/.exec(at_);if(!c||!v)continue;const h=house(c[2],c[1]);
   for(const s in v){const id=+(/^c:(\d+)/.exec(s)||[])[1];if(id&&Object.keys(v[s].players||{}).length)h.recipes[id]=1}}}
 const from=at-(TSM_DAYS+1)*864e5;
 for(const [k,scope,realm,what] of keys){if(scope!=='r'||!/^csv(Sales|Cancelled|Expired)$/.test(what)||typeof db[k]!=='string')continue;
  const [head,...rows]=db[k].split('\n'),f=head.split(','),g=n=>f.indexOf(n),I=g('itemString'),Q=g('quantity'),W=g('player'),T_=g('time'),A=g('source');
  for(const row of rows){const r=row.split(','),t=r[T_]*1000,id=tsmId(r[I]||''),h=who[r[W]+'|'+realm];if(!h||!id||!(t>from)||(what==='csvSales'&&r[A]!=='Auction'))continue;
   const to=h[what==='csvSales'?'sold':'left'],d=utcDay(t);(to[id]=to[id]||{})[d]=(to[id][d]||0)+(+r[Q]||0)}}
 // the whole ledger, a line a day for each item. Gold moved between characters isn't earned or spent
 for(const [k,scope,realm,what] of keys){const io={csvSales:'s',csvBuys:'b',csvExpense:'x',csvIncome:'i',csvCancelled:'c',csvExpired:'e'}[what];if(scope!=='r'||!io||typeof db[k]!=='string')continue;
  const [head,...rows]=db[k].split('\n'),f=head.split(','),g=n=>f.indexOf(n),I=g('itemString'),Q=g('quantity'),C=g(I<0?'amount':'price'),W=g('player'),T_=g('time'),A=g('source'),Y=g('type');
  for(const row of rows){const r=row.split(','),t=r[T_]*1000,h=who[r[W]+'|'+realm],id=I<0?r[Y]:tsmId(r[I]||''),q=I<0?1:+r[Q],c=C<0?0:q*r[C];if(!h||!id||!(t>0)||!(q>0)||!(c>=0)||id==='Money Transfer')continue;
   if(io==='s'&&r[A]==='Auction'){const w=new Date(t),s=w.getDay()*24+w.getHours(),x=h.when[s]=h.when[s]||[0,0];x[0]++;x[1]+=c}
   const kind=I<0||C<0?io:io+({Vendor:'v',Trade:'t'}[r[A]]||'a'),d=localDay(t),key=[r[W],realm,d,kind,id].join('|'),e=led.get(key);if(e){e[3]+=q;e[4]+=c;e[5]++}else{const n=[d,kind,id,q,c,1];led.set(key,n);h.led.push(n)}}}
 // each character's log only has a line when their gold changed, so the last one stands until the next
 for(const [h,log] of logs){const by={};for(const l of log.split('\n').slice(1)){const [m,c]=l.split(',').map(Number);if(m>0&&c>=0)by[localDay(m*60000)]=c}
  const ds=Object.keys(by).map(Number).sort((a,b)=>a-b);let c=0;for(let d=ds[0];d<=localDay(at);d+=864e5){c=by[d]??c;h.gold[d]=(h.gold[d]||0)+c}}
 for(const h of Object.values(houses))if(Object.keys(h.gold).length)h.gold[localDay(at)]=h.money;
 if(!Object.keys(houses).length)throw new Error('TSM hasn\'t saved any characters in that file yet');
 return{v:TSM_V,at,region,houses}}
// what TSM knows for the auction house picked above, if that part is switched on
function tsmHere(part){if(!TSM||TSM.region!==S.region||(part&&!tsmOn(part)))return null;return TSM.houses[S.ruleset+'|'+S.faction]||null}

// ---------- recipes ----------
// true or false once TSM has seen this profession's window, else null: then trainer recipes are assumed, as without TSM.
// Matched on spell ids, so the game's language doesn't matter
const tsmRec=new WeakMap();
function tsmKnows(prof,rid){const h=tsmHere('recipes');if(!h||!REC[prof].length)return null;let by=tsmRec.get(h);if(!by)tsmRec.set(h,by={});
 if(by[prof]===undefined){const s=[...REC[prof],...(RECX[prof]||[])].filter(x=>h.recipes[x.spell]).map(x=>x.recipe);by[prof]=s.length?new Set(s):null}
 return by[prof]?by[prof].has(rid):null}

// ---------- what you own ----------
const tsmStock=()=>(tsmHere('stock')||{}).stock||{};
const tsmMade=id=>{const h=tsmHere('stock');return h?(h.stock[id]||0)+(h.listed[id]||0):0};

// ---------- your real share ----------
// Only days you sold an item and still had some left (cancelled or expired) count. Selling all of a small batch says nothing about how
// many you could sell, and counting it would talk you into making fewer and fewer.
const tsmSpare=(h,id)=>Object.keys(h.sold[id]||{}).filter(d=>(h.left[id]||{})[d]>0);
function tsmShares(){const h=tsmHere('share');if(!h||tsmVol.key!==salesKey())return null;if(tsmVol.for===h&&tsmVol.got)return tsmVol.got;
 const items={},all=[];for(const id in tsmVol.items){let mine=0,sold=0,n=0;for(const d of tsmSpare(h,id)){const v=tsmVol.items[id][d];if(!(v>0))continue;const m=Math.min(h.sold[id][d],v);mine+=m;sold+=v;n++;all.push(m/v)}if(n>=3)items[id]=mine/sold}
 all.sort((a,b)=>a-b);tsmVol.for=h;return tsmVol.got={items,usual:all.length>=10?all[Math.floor(all.length/2)]:null}}
// an item you've sold often enough uses its own; the rest never count on more than you usually win
function realShare(id,guess){const r=tsmShares();return !r?guess:r.items[id]??(r.usual==null?guess:Math.min(guess,r.usual))}
// what the auction house sold of each on those days, from tk.gg: asked for once a day
let tsmBusy=false;
async function loadTsmShare(){const h=tsmHere('share'),key=salesKey();if(!h||!key||tsmBusy)return;tsmBusy=true;const today=utcDay(Date.now());
 try{const ids=Object.keys(h.sold).map(id=>[id,tsmSpare(h,id).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,TSM_ITEMS).map(x=>x[0]);
  let old=null;try{old=await idbDo('readonly',s=>s.get('tsmshare:'+key))}catch(e){}
  const items=old&&old.day===today?{...old.items}:{},want=ids.filter(id=>!items[id]);let next=0,failed=0;
  await Promise.all(Array.from({length:SALES_AT_ONCE},async()=>{while(next<want.length&&failed<5&&key===salesKey()){const id=want[next++];
   try{const m=await getJSON(`${TK}/api/m/${S.region}-2-${meta.house}/item/${id}?hours=1`),f=m.daily?m.daily.f:[],g=k=>f.indexOf(k),o={};
    // a day tk.gg watched for under half can't be compared
    for(const r of (m.daily||{}).rows||[]){const hrs=r[g('hours')]??24;if(hrs>=12&&r[g('d')]<today)o[r[g('d')]]=(r[g('vol')]||0)*24/hrs}items[id]=o}catch(e){failed++}}}));
  if(key!==salesKey())return;tsmVol={key,items};
  if(want.length)try{await idbDo('readwrite',s=>s.put({day:today,items},'tsmshare:'+key))}catch(e){}
  renderAll();tsmText()}finally{tsmBusy=false;if(key!==salesKey()||h!==tsmHere('share'))loadTsmShare()}}

// ---------- connecting the file ----------
const tsmPut=(k,v)=>idbDo('readwrite',s=>v==null?s.delete(k):s.put(v,k)).catch(()=>{});
async function tsmTake(file){const got=readTsm(await file.text(),file.lastModified,TSM?TSM.region:S.region);TSM=got;await tsmPut('tsm',got);tsmText();renderAll();loadTsmShare();keepWorth();if(visitOk)markVisit()}
// looks for a newer save. Browsers may want a click first (ask), so without one the last copy is used and a button offers it
async function tsmCheck(ask){if(!tsmFile)return;
 try{let p=await tsmFile.queryPermission({mode:'read'});if(p!=='granted'&&ask)p=await tsmFile.requestPermission({mode:'read'});tsmLocked=p!=='granted';
  if(!tsmLocked){const f=await tsmFile.getFile();if(!TSM||f.lastModified!==TSM.at||TSM.v!==TSM_V)await tsmTake(f);else if(ask)toast('TSM hasn\'t saved anything new. It saves when you log out or type /reload')}}
 catch(e){if(ask)toast('Couldn\'t read TSM\'s file: '+e.message)}
 tsmText()}
async function tsmStart(){try{TSM=await idbDo('readonly',s=>s.get('tsm'))||null;tsmFile=await idbDo('readonly',s=>s.get('tsmfile'))||null}catch(e){}tsmText();await tsmCheck()}
async function tsmPicked(file,handle){try{const was=TSM;TSM=null;try{await tsmTake(file)}catch(e){TSM=was;throw e}
  tsmFile=handle||null;tsmLocked=false;await tsmPut('tsmfile',tsmFile);$('tsmErr').textContent=''}catch(e){$('tsmErr').textContent='Couldn\'t use it: '+e.message+'.'}tsmText()}
async function tsmOff(){TSM=tsmFile=null;tsmLocked=false;tsmVol={key:null,items:{}};await tsmPut('tsm');await tsmPut('tsmfile');await tsmPut('tsmworth');WORTH=null;tsmText();renderAll();toast('TSM disconnected. The desk is back to its own estimates')}
function tsmWhen(){const d=new Date(TSM.at),o={hour:'2-digit',minute:'2-digit'};return Date.now()-TSM.at<864e5?d.toLocaleTimeString('en-GB',o):d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})}
function tsmText(){showStats();const h=tsmHere(),r=tsmShares(),n=o=>Object.keys(o).length.toLocaleString('en-GB'),p=x=>+(x*100).toFixed(1)+'%';
 $('tsmBtn').textContent=TSM?'Connected, saved '+tsmWhen():'Connect…';$('tsmAgain').hidden=!(TSM&&tsmFile&&tsmLocked);
 $('tsmOnce').hidden=!window.showOpenFilePicker;$('tsmOn').hidden=!TSM;$('tsmPick').textContent=TSM?'Choose a different file…':'Choose TradeSkillMaster.lua…';$('tsmPick').classList.toggle('primary',!TSM);if(!TSM)return;
 $('tsmRead').hidden=!tsmFile;for(const k of ['recipes','stock','share'])$('tsm-'+k).checked=tsmOn(k);
 $('tsmState').innerHTML=!h?`<span class="w">Nothing in this file is for the auction house picked in Settings, so it isn't being used. It has: ${esc(Object.keys(TSM.houses).map(k=>k.replace('|',' ')).join(', '))} (${esc(TSM.region.toUpperCase())}).</span>`
  :`Saved <b>${tsmWhen()}</b>, with ${h.chars.length} character${h.chars.length===1?'':'s'} here: ${esc(h.chars.join(', '))}.`;
 $('tsmN-recipes').textContent=h?`${n(h.recipes)} recipes`:'';$('tsmN-stock').textContent=h?`${n(h.stock)} different items`:'';
 $('tsmN-share').textContent=!h||!tsmOn('share')?'':!r||(r.usual==null&&!Object.keys(r.items).length)?'not enough sales yet, so Settings\' share is used':`${r.usual==null?'':`usually ${p(r.usual)}, `}${n(r.items)} item${n(r.items)==='1'?'':'s'} measured`}
$('tsmBtn').addEventListener('click',()=>{$('tsmErr').textContent='';tsmText();$('tsmDlg').showModal()});
$('tsmPick').addEventListener('click',async()=>{if(!window.showOpenFilePicker)return $('tsmInput').click();
 let h;try{[h]=await showOpenFilePicker({id:'tsm',types:[{description:'TSM saved data',accept:{'text/plain':['.lua']}}]})}catch(e){$('tsmErr').textContent='No file picked. If your browser said it can\'t open it, use "Load it once" instead.';return}
 let f;try{f=await h.getFile()}catch(e){$('tsmErr').textContent='Your browser wouldn\'t open it. Use "Load it once" instead.';return}await tsmPicked(f,h)});
$('tsmDlg').addEventListener('click',e=>{if(e.target===$('tsmDlg')||e.target.closest('[data-close]'))$('tsmDlg').close()});
$('tsmOnce').addEventListener('click',()=>$('tsmInput').click());
$('tsmInput').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)return tsmPicked(f)});
$('tsmRead').addEventListener('click',()=>tsmCheck(true));$('tsmAgain').addEventListener('click',()=>tsmCheck(true));$('tsmDrop').addEventListener('click',tsmOff);
for(const k of ['recipes','stock','share'])$('tsm-'+k).addEventListener('change',e=>{S.tsm={...S.tsm,[k]:e.target.checked};save();renderAll();tsmText();if(k==='share')loadTsmShare()});
// back from the game after a /reload: pick up what it saved
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')tsmCheck()});
// and every 10 minutes, for a desk left open on a second screen
setInterval(()=>tsmCheck(),10*60000);
