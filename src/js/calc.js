// ---------- maths ----------
// list: other recipes to work out, such as enchants that make no item
function calc(prof,list=REC[prof]){
 const mc=PROFS[prof].mc?Math.max(0,+S.mc||0)/100:0,cut=Math.max(0,+S.cut||0)/100,share=Math.max(1,+S.share||20)/100;
 const mk=makeCosts(prof);
 return list.map(x=>{
  let cost=0,buyCost=0,costAvg=0,miss=false,noBuy=false;const parts=x.reagents.map(([r,q])=>{const buy=priceOf(r,prof),u=mk.get(r),made=!!mk.how[r];if(u==null)miss=true;if(buy==null)noBuy=true;cost+=(u||0)*q;buyCost+=(buy||0)*q;const isV=(prof==='leatherworking'&&S.ownSalt&&r===REFINED)||srcOf(r)==='vendor';const a=isV?buy:(avg7(r)??buy);costAvg+=(a||0)*q;return{r,q,u,isV,buy,made}});
  let bwCost=0,bwMiss=false;for(const [r,q] of x.reagents){const u=bwBuy(r,prof);if(u==null)bwMiss=true;bwCost+=(u||0)*q}
  const qty=x.qty||1,nomc=NO_MC.has(x.recipe),rmc=nomc?0:mc,yld=qty*(1+rmc),sell=ahOf(x.product),a=avg7(x.product);
  const dep=depLoss(x.product),net=sell==null?null:sell*(1-cut)-dep;
  const p0=net==null||miss?null:net*qty-cost,p1=net==null||miss?null:net*yld-cost;
  const margin=p1==null||cost<=0?null:p1/cost;const sl=salesOf(x.product);const spd=sell==null?null:sl.v;
  const salt=prof==='leatherworking'&&S.ownSalt&&x.reagents.some(z=>z[0]===REFINED);
  const cdh=salt?SALT_CD_H:CDH[x.recipe];const lim=cdh!=null;const cd=lim&&cdh>=12;
  const capDay=lim?Math.min(24/cdh,Math.max(1,+S.cap||500)):Math.max(1,+S.cap||500);
  const stk=prof==='cooking'?null:stackOf(x.product),mine=spd>0?spd*share:null,made=stk?stk:100*yld,per=p1==null?null:p1/yld;
  const lst=P[x.product]?P[x.product].qty:null,busy=lst>=20&&spd>=20;
  const outWhy=lim?null:(margin!=null&&margin>3&&!busy)?'Margin over 300% on something few people buy or list: probably mispriced':(sell!=null&&a&&Math.abs((sell-a)/a)>=.6)?'Sell price is 60%+ off its 7-day average':(sell!=null&&lst!=null&&lst<3)?'Fewer than 3 listed: price is unreliable':null;
  const pats=(x.taught_by||[]).map(id=>({id,p:ahOf(id)}));const patAH=pats.filter(z=>z.p).sort((m,n)=>m.p-n.p)[0];
  // profit a day for a given price and rate of sale
  const perDay=(price,sold)=>price==null||miss||!(sold>0)?null:Math.min(sold*share,capDay*yld)*((price*(1-cut)-dep)-cost/yld);
  const low=(P[x.product]||{}).minp,t=T[x.product]||{},hot=S.sales==='sure'?(t.sure>0?t.sure:t.vol):null;
  const inc=perDay(sell,spd),incLow=low>0&&low<sell?perDay(low,spd):inc,incHi=hot>spd&&inc>0?perDay(sell,hot):inc;
  // materials: how many crafts a day the listings near today's price would cover
  const crafts=mine==null?null:Math.min(mine,capDay*yld)/yld;let supply=null;
  if(crafts)for(const p of parts){if(p.isV||p.made)continue;const b=buyable(p.r);if(b==null)continue;const n=Math.floor(b/p.q);if(n<Math.floor(crafts)&&(!supply||n<supply.crafts))supply={crafts:n,id:p.r,have:b,need:Math.ceil(p.q*crafts)}}
  const bwOk=!(bwMiss||miss||!S.useBW||S.faction==='neutral');
  return{yld,nomc,dep,bwCost:bwOk?bwCost:null,bwSave:bwOk?cost-bwCost:null,rid:x.recipe,name:x.name,product:x.product,qty,skill:x.skill,parts,miss,cost:miss?null:cost,subSave:miss||noBuy?0:buyCost-cost,nMade:parts.filter(p=>p.made).length,matSig:noBuy||!costAvg?null:(buyCost-costAvg)/costAvg,
   sell,sellSig:a&&sell?(sell-a)/a:null,spd,est:sl.est,p0,p1,margin,stk,stkUnk:STK_UNK.has(x.product),c100:miss||cd?null:(stk?cost/yld*stk:cost*100),p100:p1==null||cd?null:(stk?per*stk:p1*100),days:cd?null:(mine?made/mine:null),inc,incLow,incHi,supply,solid:spd>=2&&lst>=3,mine:lim&&mine?Math.min(mine,capDay*yld):mine,cd,cdh,salt,xm:prof==='alchemy'&&/^Transmute:/.test(x.name),out:!!outWhy,outWhy,
   verdict:outWhy?'out':p1==null?'none':p1<0?'skip':margin<.2?'thin':'cook',trainer:!(x.taught_by||[]).length,patAH,
   star:starred(prof,x.recipe),cross:crossed(prof,x.recipe),oven:OVEN.has(x.recipe)}
 })}

