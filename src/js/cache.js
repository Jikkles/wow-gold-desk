// ---------- cache: big files that hardly change are kept in the browser (IndexedDB) ----------
const idb=(()=>{let p;return()=>p=p||new Promise((ok,no)=>{const r=indexedDB.open('jikkygolddesk',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})})();
const idbDo=async(mode,f)=>{const db=await idb();return new Promise((ok,no)=>{const r=f(db.transaction('files',mode).objectStore('files'));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})};
// the kept copy if it's younger than maxAge, else get() a new one; an old copy still beats none if get() fails
// (stamp: a copy made under a different stamp, such as yesterday's date, counts as too old)
async function kept(key,maxAge,get,stamp=''){let old=null;try{old=await idbDo('readonly',s=>s.get(key))}catch(e){}
 if(old&&old.stamp===stamp&&Date.now()-old.t<maxAge&&Date.now()>=old.t)return old.v;
 let v;try{v=await get()}catch(e){if(old)return old.v;throw e}
 try{await idbDo('readwrite',s=>s.put({t:Date.now(),stamp,v},key))}catch(e){}
 return v}
const HOUR=36e5;
