// ---------- craft or buy ----------
// The cheapest way to get each material: buy it, or make it (all the way down) with a profession you
// have. Cooldown recipes (your own Salt Shaker's hides included) and crossed-out ones are never used, and making it has to beat buying by 5%.
let _mk={};
const recYield=(prof,x)=>(x.qty||1)*(1+(PROFS[prof].mc&&!NO_MC.has(x.recipe)?Math.max(0,+S.mc||0)/100:0));
function makeCosts(prof){
 if(_mk[prof])return _mk[prof];
 const cost={},how={},need=reagSet(),get=id=>{if(cost[id]===undefined)cost[id]=priceOf(id,prof);return cost[id]};
 if(S.sub!==false){
  const recs=[...new Set([...(S.have||[]),prof])].flatMap(p=>REC[p].filter(x=>need.has(x.product)&&x.product!==REFINED&&CDH[x.recipe]==null&&!(S.ownSalt&&x.reagents.some(z=>z[0]===REFINED))&&!crossed(p,x.recipe)&&(tsmKnows(p,x.recipe)!==false||learnt(p,x.recipe))).map(x=>({p,x,y:recYield(p,x)})));
  for(let pass=0,again=true;again&&pass<10;pass++){again=false;
   for(const o of recs){let c=0;for(const [r,q] of o.x.reagents){const u=get(r);if(u==null){c=null;break}c+=u*q}if(c==null)continue;
    const id=o.x.product,u=c/o.y,buy=priceOf(id,prof),cur=get(id);if((buy==null||u<buy*.95)&&(cur==null||u<cur-.01)){cost[id]=u;how[id]=o;again=true}}}}
 return _mk[prof]={get,how}}
// What one craft needs bought on the AH: [{id, q, u}], with materials worth making broken down into their own
function rawMats(prof,reagents){const mk=makeCosts(prof),need=new Map();
 const walk=(id,q,deep)=>{if(prof==='leatherworking'&&S.ownSalt&&id===REFINED)return;const h=deep<10&&mk.how[id];if(h){for(const [r,n] of h.x.reagents)walk(r,n*q/h.y,deep+1);return}if(srcOf(id)!=='vendor')need.set(id,(need.get(id)||0)+q)};
 for(const [id,q] of reagents)walk(id,q,0);return[...need].map(([id,q])=>({id,q,u:priceOf(id,prof)}))}
// How many of the want crafts to make: all of them, unless buying the materials pushes their price past what the last ones earn (p each)
function bestCount(p,want,raw){if(!(p>0))return want;let hi=want;for(const m of raw)hi=Math.min(hi,listedOf(m.id)/m.q);
 const tight=raw.filter(m=>buyable(m.id)<m.q*hi);if(!tight.length)return hi;const f=n=>p*n-tight.reduce((t,m)=>t+bulkExtra(m.id,m.q*n,m.u),0);
 if(f(hi)>=f(hi*.999))return hi;let lo=0;for(let i=0;i<40;i++){const a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;f(a)<f(b)?lo=a:hi=b}return(lo+hi)/2}
// Everything to buy and make for a list of materials {id: how many}: whole crafts only, shared materials added up first.
// own: {id: how many} already made, used up before making more
function expandMats(prof,needs,own={}){
 const {how}=makeCosts(prof),need={...needs},order=[],seen=new Set(),buy={},make=[];
 const walk=id=>{if(seen.has(id))return;seen.add(id);if(how[id])for(const [r] of how[id].x.reagents)walk(r);order.unshift(id)};
 Object.keys(needs).forEach(id=>walk(+id));
 for(const id of order){let n=need[id];if(!n)continue;const h=how[id];if(!h){buy[id]=n;continue}
  const had=Math.min(n,own[id]||0);if(had){own[id]-=had;n-=had;if(n<1e-9)continue}
  const crafts=Math.ceil(n/h.y-1e-9);make.unshift({id,n,crafts,prof:h.p,rid:h.x.recipe});for(const [r,q] of h.x.reagents)need[r]=(need[r]||0)+q*crafts}
 return{buy,make}}
// "2× Thick Leather + 1× Salt" for a material worth making
function makeText(id,prof){const h=makeCosts(prof).how[id];return h?h.x.reagents.map(([r,q])=>`${q}× ${esc(nameOf(r))}${makeCosts(prof).how[r]?' ⚒':''}`).join(' + ')+(h.y>1?` makes ${+h.y.toFixed(2)}`:''):''}
