// ---------- the guided tour: the shortest way from opening the desk to a list of what to buy ----------
// tab = where the step happens, bar = needs Settings open, at = what to outline. What each tab is for is in help.js, not here.
const tourProf=()=>myProfs()[0],tourGather=()=>(S.gather||[]).find(t=>GATHER[t])||'farm',tourSay=x=>typeof x==='function'?x():x,seen=el=>el&&el.offsetParent?el:null;
const TOUR=[
 {h:'Start with Today\'s plan',tab:'home',at:()=>$('plan')||$('t-home'),
  p:'These are the crafts that earn the most today. Type what you can spend into <b>Spend up to</b> and the plan fits it. Then press <b>Add to shopping list</b>.'},
 {h:'Buy what\'s on your shopping list',tab:'shop',at:()=>$('shopPick'),
  p:'Your crafts go here. The table below adds up the materials and groups them by where to buy them. The 🛒 button on any other tab adds to this list too.'},
 {h:()=>`See what pays in ${PROFS[tourProf()].label}`,tab:tourProf,at:()=>$('cards-'+tourProf()),
  p:'Every craft has a tab like this. The cards are the quick answer. In the table, a green <b>Make</b> means a good profit, and <b>Profit / day</b> counts how many you can really sell. Click a row for the detail.'},
 {h:'Tell the desk which recipes you have',tab:tourProf,at:()=>$('tbl-'+tourProf()).closest('.tw'),
  p:'Trainer recipes start marked. Press <b>I have this recipe</b> on others you\'ve learned, and <b>✕</b> on any you haven\'t. You only do this once, and it\'s what makes the recommendations right.'},
 {h:'No materials? Go and farm',tab:tourGather,at:()=>$('t-'+tourGather()).querySelector('.filters'),
  p:'The <b>Gather</b> tabs show where to go and what it\'s worth on your auction house. Click any row for a map.'},
 {h:'Look up anything',at:()=>$('find').parentNode,
  p:'Something dropped and you wonder if it\'s worth selling? Type its name here to see its price, what it\'s used in and where to get more.'},
 {h:'Set how much you can sell',bar:1,at:()=>$('share').closest('.opt'),
  p:'Every "a day" figure depends on <b>Your share</b>. The usual 20% is a fair start, and you can lower it if your auctions often expire. The rest of Settings can wait.'},
 {h:'Stuck? Every tab explains itself',tab:'home',at:()=>seen(document.querySelector('#t-home>.tip'))||seen($('helpBtn'))||document.querySelector('nav.tabs [data-t="how"]'),
  p:'Open <b>How to use this tab</b> at the top of any tab. The <b>Help</b> tab explains the words the desk uses, and has this tour. One last thing: check a price in game before you spend a lot.'},
];
let tourAt=-1,tourBar=false;
$('tourLen').textContent=`${TOUR.length} short steps, about two minutes.`;
function tourMark(el){document.querySelectorAll('.tourhl').forEach(x=>x.classList.remove('tourhl'));if(el)el.classList.add('tourhl')}
// Scroll only when the step is off screen or under the panel, and again if late prices move it, until the reader scrolls or clicks
const tourPlace=()=>{const el=document.querySelector('.tourhl');if(!el)return;scrollTo(0,0);const r=el.getBoundingClientRect();if(r.top+Math.min(r.height,220)>$('tour').getBoundingClientRect().top-12)scrollTo(0,r.top-80)};
const tourWatch=new ResizeObserver(tourPlace);
for(const ev of ['wheel','touchmove','pointerdown','keydown'])addEventListener(ev,()=>tourWatch.disconnect(),{passive:true,capture:true});
// new prices redraw the Dashboard, and the outline with it
new MutationObserver(()=>{if(tourAt>=0&&S.tab==='home'&&TOUR[tourAt].tab==='home')tourMark(TOUR[tourAt].at())}).observe($('homeP'),{childList:true});
function tourGo(i){if(tourAt<0)tourBar=!!S.barOpen;tourAt=i;const s=TOUR[i];S.toured=1;
 S.barOpen=!!s.bar||tourBar;showBar();if(s.tab)goTab(tourSay(s.tab));save();showTips();
 $('tourN').textContent=`Step ${i+1} of ${TOUR.length}`;$('tourH').textContent=tourSay(s.h);$('tourP').innerHTML=s.p;$('tourBack').disabled=!i;$('tourNext').textContent=i===TOUR.length-1?'Finish':'Next';
 $('tour').hidden=false;document.body.classList.add('touring');const el=s.at();tourMark(el);tourPlace();tourWatch.disconnect();tourWatch.observe(document.querySelector('.wrap'));$('tourNext').focus({preventScroll:true})}
function tourEnd(){tourWatch.disconnect();tourAt=-1;S.barOpen=tourBar;save();showBar();tourMark();$('tour').hidden=true;document.body.classList.remove('touring')}
$('tourNext').addEventListener('click',()=>{if(tourAt<TOUR.length-1)return tourGo(tourAt+1);tourEnd();goTab('home');scrollTo(0,0)});
$('tourBack').addEventListener('click',()=>tourGo(Math.max(0,tourAt-1)));
$('tourX').addEventListener('click',tourEnd);
$('tourStart').addEventListener('click',()=>tourGo(0));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tourAt>=0&&!document.querySelector('dialog[open]')&&!e.target.matches('input,select'))tourEnd()});
