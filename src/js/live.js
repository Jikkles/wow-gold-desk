// ---------- live ----------
let ws=null,wsTry=0,nextAt=null,lateTimer=null;
function liveText(s){const t=nextAt?new Date(nextAt).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):null;$('live').innerHTML=s==='on'?`<span class="dot ok"></span>Live${t?` · next update about <b>${t}</b>`:''}`:s==='new'?'<span class="dot load"></span><b>New scan, refreshing…</b>':'<span class="dot err"></span>Live link down, retrying'}
function houseKey(){return meta.house?`${S.region}-2-${meta.house}`:null}
function connectLive(){try{ws=new WebSocket('wss://auctionhouse.tk.gg/api/live')}catch(e){return retryLive()}
 ws.onopen=()=>{wsTry=0;const k=houseKey();if(k)ws.send(JSON.stringify({type:'sub',key:k}));liveText('on')};
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}if(m.type==='status'){if(m.nextAt)nextAt=m.nextAt;liveText('on')}else if(m.type==='snapshot'){const k=houseKey();if(!k||m.key===k||JSON.stringify(m).includes('"'+k+'"')){liveText('new');load().then(()=>liveText('on'));clearTimeout(lateTimer);lateTimer=setTimeout(load,4*60000)}}};
 ws.onclose=retryLive;ws.onerror=()=>{try{ws.close()}catch(x){}}}
function retryLive(){liveText('off');wsTry++;setTimeout(connectLive,Math.min(60000,2000*2**Math.min(wsTry,5)))}
setInterval(()=>{if(ws&&ws.readyState===1)ws.send('ping')},50000);

// ---------- controls ----------
['region','ruleset','faction','basis','sales'].forEach(k=>{$(k).value=S[k];$(k).addEventListener('change',e=>{S[k]=e.target.value;save();if(k==='basis'||k==='sales'){renderAll()}else load()})});
['mc','cut','share','cap'].forEach(k=>{$(k).value=S[k];$(k).addEventListener('input',e=>{S[k]=e.target.value;save();renderAll()})});
['hon','ownSalt','useBW','sub'].forEach(k=>{$(k).checked=!!S[k];$(k).addEventListener('change',e=>{S[k]=e.target.checked;save();k==='useBW'&&S.useBW&&!Object.keys(PB).length?load():renderAll()})});
['bart','listH'].forEach(k=>{$(k).value=S[k];$(k).addEventListener('change',e=>{S[k]=k==='bart'?+e.target.value:e.target.value;save();renderAll()})});
$('refresh').addEventListener('click',load);
const EVERY=2*60000;let next=0,checking=false,lastCheck=null;const auto=$('auto');if(S.autoV2==null){S.auto=true;S.autoV2=1;save()}auto.checked=!!S.auto;auto.addEventListener('change',()=>{S.auto=auto.checked;next=Date.now()+EVERY;save()});
async function checkFeeds(){if(checking)return;checking=true;let newer=[];
 try{const hs=await getJSON(`${API}/houses?region=${S.region}`);const set=hs.sets.find(s=>s.ruleset===S.ruleset&&!s.empty);const t=set&&set.scanned&&set.scanned[S.faction]*1000;if(t&&(meta.flipOff||noRecipes().length||meta.umHouse&&t>meta.umHouse+30000))newer.push('Umbral')}catch(e){}
 try{const m=await getJSON(`${TK}/api/markets`);const k=houseKey();const x=k&&m.houses.find(y=>y.key===k);if(x&&x.snapshot&&(meta.tkOff||!Object.keys(TKI).length||meta.tkTs&&x.snapshot>meta.tkTs+30000))newer.push('tk.gg')}catch(e){}
 if(S.faction!=='neutral'){try{const txt=await ahlTable(1,{cache:'no-cache'});const ts=(+txt.slice(0,200).split('\n')[0].split('|')[2])*1000;if(ts&&(!meta.ahlTs||ts>meta.ahlTs+30000))newer.push('AHledger')}catch(e){}}
 lastCheck=Date.now();checking=false;
 if(newer.length){$('cd').textContent='New scan from '+newer.join(', ')+'.';await load()}}
setInterval(()=>{if(!S.auto){$('cd').textContent='';return}if(!next)next=Date.now()+EVERY;const s=Math.max(0,Math.round((next-Date.now())/1000));if(!checking)$('cd').textContent=`Next check in ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}${lastCheck?' · last '+new Date(lastCheck).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):''}.`;if(s<=0){next=Date.now()+EVERY;checkFeeds()}},1000);

