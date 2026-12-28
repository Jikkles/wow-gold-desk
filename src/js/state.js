const STK={};for(const k in STK_RAW)for(const id of STK_RAW[k])STK[id]=+k;
// not in either client build: stack size unknown, costed as 1
const STK_UNK=new Set([215127,215168,274048,280309]);
const stackOf=id=>STK[id]||1;
const REFINED=15409,DEEPROCK=8150,SALT_CD_H=71;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DEF={region:'eu',ruleset:'pvp',faction:'alliance',basis:'mkt',sales:'avg',share:20,cap:500,cut:5,listH:24,mc:50,ownSalt:false,useBW:true,hon:true,bart:10,auto:false,tab:'home',
 sub:true,have:null,stars:{},cross:{},know:{},plan:{},view:{cooking:'all',leatherworking:'all',alchemy:'all'},sellable:{cooking:true,leatherworking:true,alchemy:true},q:{cooking:'',leatherworking:'',alchemy:''},
 sort:{cooking:{k:'p100',d:-1},leatherworking:{k:'p0',d:-1},alchemy:{k:'p0',d:-1}},sortM:{k:'pct',d:1}};
// gathering professions, by their tab. S.gather is null until the setup screen has asked
const GATHER={skin:'Skinning',herb:'Herbalism',mine:'Mining',fish:'Fishing'};
const FRESH=(()=>{try{return !localStorage.getItem('jikkygolddesk')}catch(e){return false}})();
let S;try{S=Object.assign(JSON.parse(JSON.stringify(DEF)),JSON.parse(localStorage.getItem('jikkygolddesk')||'{}'))}catch(e){S=JSON.parse(JSON.stringify(DEF))}
for(const k of ['view','sellable','q','sort'])S[k]=Object.assign({},DEF[k],S[k]||{});
for(const p in PROFS){if(S.view[p]==null)S.view[p]='all';if(S.sellable[p]==null)S.sellable[p]=true;if(S.q[p]==null)S.q[p]='';if(!S.sort[p])S.sort[p]=p==='cooking'?{k:'p100',d:-1}:{k:'p0',d:-1}}
if(!S.v3){for(const p in PROFS)if(p!=='cooking')S.sort[p]={k:'p0',d:-1};S.v3=1}
if(!S.v4){S.hideOven=false;S.stat='';S.v4=1}
// one-time changes to saved settings (each runs once, so changing them back sticks)
// a first visit starts plain and asks; a desk from before the setup screen keeps everything it had
if(FRESH)Object.assign(S,{hon:false,bart:0,mc:0,toured:0});
else if(!S.setup){S.setup=1;S.jik=1;if(!S.have)S.have=['cooking','first_aid','leatherworking'];if(S.farmSkin==null)S.farmSkin=true}
if(S.toured==null)S.toured=1; // 0 = new here, so the Dashboard offers the tour
if(!S.list)S.list={};
if(!S.v5){S.hideOut=Object.fromEntries(Object.keys(PROFS).map(p=>[p,true]));for(const p in PROFS)if(S.sort[p].k===(p==='cooking'?'p100':'p0')&&S.sort[p].d===-1)S.sort[p]={k:'inc',d:-1};if(!S.farmSort||S.farmSort.k==='gph')S.farmSort={k:'steady',d:-1};S.v5=1}
if(!S.v7){for(const p in PROFS)S.sort[p]={k:'p100',d:-1};S.v7=1}
// sales are now this house's own 7-day average; "sure" used to mean the lower of yesterday and TSM, and "house" is now "day"
if(!S.v8){S.sales={sure:'avg',house:'day'}[S.sales]||S.sales;S.v8=1}
if(!S.v2){for(const p in S.view)if(S.view[p]==='mine')S.view[p]='all';S.v2=1}
// sorting without Master Chef is by 100 crafts now, like the column
if(S.sort.cooking.k==='p0')S.sort.cooking={...S.sort.cooking,k:'p100n'};
const save=()=>{try{localStorage.setItem('jikkygolddesk',JSON.stringify(S))}catch(e){}};
let WK={},AHS={},HALL={},FA={},TA={},TB={},flipTs=0,REC=Object.fromEntries(Object.keys(PROFS).map(p=>[p,[]])),RECX={},PB={},P={},H={},T={},TKI={},TKV={},meta={},open=new Set();

