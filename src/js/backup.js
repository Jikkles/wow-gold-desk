// ---------- backup: settings, stars, crosses and shopping list as a file ----------
const backupText=()=>JSON.stringify({app:'jikkygolddesk',saved:new Date(Date.now()).toISOString(),settings:S});
// only what a desk could have written itself gets in
function readBackup(text){let b;try{b=JSON.parse(text)}catch(e){throw new Error('that file isn\'t a Gold Desk backup')}
 const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);if(!isObj(b)||b.app!=='jikkygolddesk'||!isObj(b.settings))throw new Error('that file isn\'t a Gold Desk backup');
 const s={...b.settings},prof=k=>Object.hasOwn(PROFS,k),nums=o=>Object.fromEntries(Object.entries(isObj(o)?o:{}).filter(([k,v])=>/^[\w:]+$/.test(k)&&isFinite(v)&&+v>0).map(([k,v])=>[k,+v]));
 for(const k in s)if(DEF[k]!=null&&typeof s[k]!==typeof DEF[k]&&(typeof DEF[k]==='object'||typeof DEF[k]==='boolean'||typeof s[k]==='object'))delete s[k];
 s.have=Array.isArray(s.have)?s.have.filter(prof):null;
 s.gather=Array.isArray(s.gather)?s.gather.filter(t=>Object.hasOwn(GATHER,t)):null;
 for(const k of ['stars','cross','know'])s[k]=Object.fromEntries(Object.entries(isObj(s[k])?s[k]:{}).filter(([p,a])=>prof(p)&&Array.isArray(a)).map(([p,a])=>[p,a.map(Number).filter(Number.isFinite)]));
 for(const k of ['plan','list','own','got'])s[k]=nums(s[k]);
 for(const k of Object.keys(s.plan))if(!prof(k.split(':')[0]))delete s.plan[k];
 return s}
$('bkSave').addEventListener('click',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([backupText()],{type:'application/json'}));a.download=`gold-desk-backup-${new Date(Date.now()).toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Backup saved to your downloads')});
$('bkLoad').addEventListener('click',()=>$('bkFile').click());
$('bkFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
 try{const s=readBackup(await f.text());if(!confirm('Replace this browser\'s settings, stars and shopping list with the backup?'))return;localStorage.setItem('jikkygolddesk',JSON.stringify(s));location.reload()}catch(x){toast('Couldn\'t restore: '+x.message)}});
