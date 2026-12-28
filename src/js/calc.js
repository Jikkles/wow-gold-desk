// ---------- maths ----------
// list: other recipes to work out, such as enchants that make no item
function calc(prof,list=REC[prof]){
 const mc=PROFS[prof].mc?Math.max(0,+S.mc||0)/100:0,cut=Math.max(0,+S.cut||0)/100;
 const mk=makeCosts(prof);
 return list.map(x=>{
  let cost=0,buyCost=0,costAvg=0,miss=false,noBuy=false;const parts=x.reagents.map(([r,q])=>{const buy=priceOf(r,prof),u=mk.get(r),made=!!mk.how[r];if(u==null)miss=true;if(buy==null)noBuy=true;cost+=(u||0)*q;buyCost+=(buy||0)*q;const isV=(prof==='leatherworking'&&S.ownSalt&&r===REFINED)||srcOf(r)==='vendor';const a=isV?buy:(avg7(r)??buy);costAvg+=(a||0)*q;return{r,q,u,isV,buy,made}});
  let bwCost=0,bwMiss=false;for(const [r,q] of x.reagents){const u=bwBuy(r,prof);if(u==null)bwMiss=true;bwCost+=(u||0)*q}
  const qty=x.qty||1,nomc=NO_MC.has(x.recipe),rmc=nomc?0:mc,yld=qty*(1+rmc),sell=sellAt(x.product),mkt=ahOf(x.product),a=avg7(x.product);
  const dep=depLoss(x.product),net=sell==null?null:sell*(1-cut)-dep;
  const p0=net==null||miss?null:net*qty-cost,p1=net==null||miss?null:net*yld-cost;
  const margin=p1==null||cost<=0?null:p1/cost;const sl=salesOf(x.product);const spd=sell==null?null:sl.v;
  const salt=prof==='leatherworking'&&S.ownSalt&&x.reagents.some(z=>z[0]===REFINED);
  const cdh=salt?SALT_CD_H:CDH[x.recipe];const lim=cdh!=null;const cd=lim&&cdh>=12;
  const capDay=lim?Math.min(24/cdh,Math.max(1,+S.cap||500)):Math.max(1,+S.cap||500);
  const stk=prof==='cooking'?null:stackOf(x.product),mine=spd>0?spd*shareOf(x.product):null,made=stk?stk:100*yld;
  const lst=P[x.product]?P[x.product].qty:null,busy=lst>=20&&spd>=20;
  const outWhy=lim?null:(margin!=null&&margin>3&&!busy)?'Margin over 300% on something few people buy or list: probably mispriced':(mkt!=null&&a&&Math.abs((mkt-a)/a)>=.6)?'Sell price is 60%+ off its 7-day average':(sell!=null&&lst!=null&&lst<3)?'Fewer than 3 listed: price is unreliable':null;
  const pats=(x.taught_by||[]).map(id=>({id,p:ahOf(id)}));const patAH=pats.filter(z=>z.p).sort((m,n)=>m.p-n.p)[0];
  // materials to buy for one craft, all the way down; vendor ones never run short
  const raw=miss?[]:rawMats(prof,x.reagents),dearer=n=>raw.reduce((t,m)=>t+bulkExtra(m.id,m.q*n,m.u),0);
  // crafts a day your share of sales would take, then how many of those are worth buying the materials for
  const wants=sold=>Math.min(sold*shareOf(x.product),capDay*yld)/yld;
  const perDay=(price,sold)=>{if(price==null||miss||!(sold>0))return null;const p=(price*(1-cut)-dep)*yld-cost,n=bestCount(p,wants(sold),raw);return{n,inc:p*n-(p>0?dearer(n):0)}};
  const low=(P[x.product]||{}).minp-1,hot=sl.from==='week'?soldIn(lastDay(x.product)):null,certain=sl.sure!=null?Math.min(sl.sure,spd):spd;
  const day=perDay(sell,spd),inc=day?day.inc:null,makes=day?day.n:null,incLow=(low>0&&low<sell)||certain<spd?perDay(low>0?Math.min(low,sell):sell,certain)?.inc??null:inc,incHi=hot>spd&&inc>0?perDay(sell,hot).inc:inc;
  // the material whose listings near today's price run out first, if that's before your share of sales does
  const want=day?wants(spd):null;let supply=null;
  if(want)for(const m of raw){const b=buyable(m.id);if(b==null)continue;const n=Math.floor(b/m.q);if(n<Math.floor(want)&&(!supply||n<supply.crafts))supply={crafts:n,id:m.id,have:b,need:Math.ceil(m.q*want)}}
  const batch=stk?stk/yld:100,ex=dearer(batch);
  const bwOk=!(bwMiss||miss||!S.useBW||S.faction==='neutral');
  return{yld,nomc,dep,bwCost:bwOk?bwCost:null,bwSave:bwOk?cost-bwCost:null,rid:x.recipe,name:x.name,product:x.product,qty,skill:x.skill,parts,miss,cost:miss?null:cost,subSave:miss||noBuy?0:buyCost-cost,nMade:parts.filter(p=>p.made).length,matSig:noBuy||!costAvg?null:(buyCost-costAvg)/costAvg,
   sell,sellSig:a&&mkt?(mkt-a)/a:null,spd,est:sl.est,sl,p0,p1,margin,stk,stkUnk:STK_UNK.has(x.product),c100:miss||cd?null:cost*batch+ex,p100:p1==null||cd?null:p1*batch-ex,p100n:p0==null||cd?null:p0*batch-ex,days:cd?null:(mine?made/mine:null),inc,incLow,incHi,supply,raw,want,makes,solid:spd>=2&&lst>=3,mine:lim&&mine?Math.min(mine,capDay*yld):mine,cd,cdh,salt,xm:prof==='alchemy'&&/^Transmute:/.test(x.name),out:!!outWhy,outWhy,
   verdict:outWhy?'out':p1==null?'none':p1<0?'skip':margin<.2?'thin':'cook',trainer:fromTrainer(prof,x),pattern:!!(x.taught_by||[]).length,patAH,
   star:starred(prof,x.recipe),cross:crossed(prof,x.recipe),learnt:learnt(prof,x.recipe),tsm:tsmKnows(prof,x.recipe),known:!crossed(prof,x.recipe)&&(startsMine(prof,x)||learnt(prof,x.recipe)),oven:OVEN.has(x.recipe)}
 })}

