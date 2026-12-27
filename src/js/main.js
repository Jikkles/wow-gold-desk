// Professions you haven't picked wait behind More; the one you're looking at always shows
let moreProfs=false,moreGather=false;
// a gathering profession counts as not yours only once you've picked some professions without it
const noGather=t=>!!S.gather&&!!(S.gather.length||(S.have||[]).length)&&!S.gather.includes(t);
function moreTabs(id,tabs,rest,open){for(const t in tabs)document.querySelector(`nav.tabs [data-t="${t}"]`).hidden=rest.includes(t)&&!open&&S.tab!==t;
 const b=$(id);b.hidden=!rest.length;b.textContent=open?'Fewer':'More ▾';b.title=open?'Show only your professions':'Professions you don\'t have: '+rest.map(t=>tabs[t]).join(', ');b.setAttribute('aria-expanded',String(open))}
function showProfs(){const have=S.have||[];
 moreTabs('moreProf',Object.fromEntries(Object.entries(PROFS).map(([k,v])=>[k,v.label])),Object.keys(PROFS).filter(p=>have.length&&!have.includes(p)),moreProfs);
 moreTabs('moreGather',GATHER,Object.keys(GATHER).filter(noGather),moreGather)}
// My sales is only for someone with TSM connected (its link still works, and says how)
function showStats(){$('statTab').hidden=!TSM&&S.tab!=='stats'}
function showTab(){showProfs();showStats();document.querySelectorAll('nav.tabs [data-t]').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===S.tab));document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.id==='t-'+S.tab));const b=document.querySelector('nav.tabs [aria-selected=true]'),n=b&&b.closest('nav');if(n&&n.scrollWidth>n.clientWidth)n.scrollLeft=b.offsetLeft-n.offsetLeft-40}
{const fs=[['fret','input','value'],['fdays','input','value'],['fq','input','value'],['fcat','change','value'],['fsell','change','value'],['fmin','input','value'],['fspd','input','value'],['fout','change','checked']];
 if(S.fsell==null)S.fsell='under';if(S.fdays==null)S.fdays=2;if(S.fret==null)S.fret=5;if(S.frisk2==null)S.frisk2='0';if(!S.f3){S.sortF2={k:'unit',d:-1};S.f3=1}if(S.fspd==null)S.fspd=5;if(!S.c4){if(S.stars&&S.stars.cooking&&!S.stars.cooking.includes(8623))S.stars.cooking.push(8623);S.c4=1}if(S.fout==null)S.fout=true;
 for(const [k,ev,pr] of fs){const el=$(k);el[pr]=S[k]??(pr==='checked'?false:'');el.addEventListener(ev,()=>{S[k]=el[pr];save();renderFlips()})}
 $('fview').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;S.fview=b.dataset.v;save();renderFlips()});
 $('rchips').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(!b)return;S.frisk2=b.dataset.r;save();renderFlips()});
 $('flipT').querySelector('thead').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;const s=S.sortF2||{k:'run',d:-1};S.sortF2={k,d:s.k===k?-s.d:(k==='name'||k==='cat'||k==='buy'||k==='risk'?1:-1)};save();renderFlips()});}
$('matT').querySelector('thead').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;S.sortM={k,d:S.sortM.k===k?-S.sortM.d:1};save();renderMats()});
$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(window.__shopText||'');$('copied').textContent='Copied.'}catch(e){$('copied').textContent='Copy blocked by the browser.'}});
$('profTabs').innerHTML=Object.entries(PROFS).map(([k,v])=>`<button role="tab" data-t="${k}"><img class="tabico" src="https://wow.zamimg.com/images/wow/icons/medium/${v.ico}.jpg" alt="" onerror="this.remove()">${v.label}</button>`).join('')+'<button id="moreProf" aria-expanded="false"></button>';
$('moreProf').addEventListener('click',()=>{moreProfs=!moreProfs;showProfs()});
$('moreGather').addEventListener('click',()=>{moreGather=!moreGather;showProfs()});
$('profSecs').outerHTML=Object.keys(PROFS).map(k=>`<section class="tab" id="t-${k}"></section>`).join('');
for(const p in PROFS)buildTab(p);
addTips();
$('fmore').open=!!S.fmore;$('fmore').addEventListener('toggle',()=>{S.fmore=$('fmore').open;save();showTips()});
document.querySelectorAll('th[data-k]').forEach(th=>{th.tabIndex=0});
// Every tab has its own link (#flips), so it can be bookmarked and the back button works
const isTab=t=>!!t&&!!document.getElementById('t-'+t);
function goTab(t,q){if(!isTab(t))return;S.tab=t;
 if(q!=null){const el=$(PROFS[t]?'q-'+t:{flips:'fq',vend:'vq',farm:'farmQ',fish:'fishQ',herb:'herbQ',mine:'mineQ',skin:'skinQ'}[t]);if(el){el.value=q;el.dispatchEvent(new Event('input'))}}
 save();showTab();if(location.hash.slice(1)!==t)history.pushState(null,'','#'+t);renderTab();if(q!=null)scrollTo(0,0);
 if((t==='flips'||t==='home')&&!flipTs&&meta.bwHouse)loadFlips();if(t==='vend'&&S.vview==='sell'&&meta.ts)checkVendorSells(60);if(t==='home'&&meta.ts)checkVendorSells(12)}
document.querySelectorAll('nav.tabs [data-t]').forEach(b=>b.addEventListener('click',()=>goTab(b.dataset.t)));
addEventListener('popstate',()=>{const t=location.hash.slice(1);if(isTab(t)&&t!==S.tab)goTab(t)});
if(isTab(location.hash.slice(1)))S.tab=location.hash.slice(1);else if(!isTab(S.tab))S.tab='home';
if(!location.hash)history.replaceState(null,'','#'+S.tab);
syncSettings();showTab();(S.setup?Promise.resolve():askSetup()).then(tsmStart).then(load).then(connectLive);
