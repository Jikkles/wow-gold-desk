// ---------- backup: settings, stars, crosses, shopping list and the record of what you've been worth, as a file ----------
// The rest of what TSM fills in can be read from its file again; what your goods were worth on past days can't
const backupText=worth=>JSON.stringify({app:'jikkygolddesk',saved:new Date(Date.now()).toISOString(),settings:S,...(worth?{worth}:{})});
const worthNow=()=>worthQ.then(()=>idbDo('readonly',s=>s.get('tsmworth')));
// {auction house: {day: [gold, goods]}}, dropping anything that isn't
function readWorth(text){const w=JSON.parse(text).worth,out={},isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 for(const [k,log] of Object.entries(isObj(w)?w:{}))if(/^[\w-]+\|[\w-]+\|[\w-]+$/.test(k)&&isObj(log)){const days=Object.entries(log).filter(([d,v])=>/^\d{1,15}$/.test(d)&&Array.isArray(v)&&v.length===2&&v.every(x=>Number.isFinite(x)&&x>=0));if(days.length)out[k]=Object.fromEntries(days)}
 return out}
// adds the days this browser doesn't have, and leaves the ones it does
const addWorth=got=>{const run=worthQ.then(async()=>{const all=await idbDo('readonly',s=>s.get('tsmworth'))||{};for(const k in got)all[k]={...got[k],...all[k]};await idbDo('readwrite',s=>s.put(all,'tsmworth'))});worthQ=run.catch(()=>{});return run};
// only what a desk could have written itself gets in
function readBackup(text){let b;try{b=JSON.parse(text)}catch(e){throw new Error('that file isn\'t a Gold Desk backup')}
 const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);if(!isObj(b)||b.app!=='jikkygolddesk'||!isObj(b.settings))throw new Error('that file isn\'t a Gold Desk backup');
 const s={...b.settings},prof=k=>Object.hasOwn(PROFS,k),nums=o=>Object.fromEntries(Object.entries(isObj(o)?o:{}).filter(([k,v])=>/^[\w:]+$/.test(k)&&isFinite(v)&&+v>0).map(([k,v])=>[k,+v]));
 for(const k in s)if(DEF[k]!=null&&typeof s[k]!==typeof DEF[k]&&(typeof DEF[k]==='object'||typeof DEF[k]==='boolean'||typeof s[k]==='object'))delete s[k];
 s.have=Array.isArray(s.have)?s.have.filter(prof):null;
 s.gather=Array.isArray(s.gather)?s.gather.filter(t=>Object.hasOwn(GATHER,t)):null;
 for(const k of ['stars','cross','know'])s[k]=Object.fromEntries(Object.entries(isObj(s[k])?s[k]:{}).filter(([p,a])=>prof(p)&&Array.isArray(a)).map(([p,a])=>[p,a.map(Number).filter(Number.isFinite)]));
 for(const k of ['plan','list','own','got','keep'])s[k]=nums(s[k]);
 for(const k of Object.keys(s.plan))if(!prof(k.split(':')[0]))delete s.plan[k];
 return s}
$('bkSave').addEventListener('click',async()=>{let worth=null,lost='';try{worth=await worthNow()}catch(e){if(TSM)lost=', but without your worth history: the browser wouldn\'t open it'}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([backupText(worth)],{type:'application/json'}));a.download=`gold-desk-backup-${new Date(Date.now()).toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Backup saved to your downloads'+lost)});
$('bkLoad').addEventListener('click',()=>$('bkFile').click());
$('bkFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
 try{const text=await f.text(),s=readBackup(text),w=readWorth(text);if(!confirm('Replace this browser\'s settings, stars and shopping list with the backup?'))return;
  if(Object.keys(w).length)try{await addWorth(w)}catch(x){if(!confirm('Your worth history couldn\'t be restored in this browser. Restore the rest?'))return}
  localStorage.setItem('jikkygolddesk',JSON.stringify(s));location.reload()}catch(x){toast('Couldn\'t restore: '+x.message)}});
