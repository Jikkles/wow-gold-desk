// ---------- first visit, and the settings summary ----------
const SETS=[['region','value'],['ruleset','value'],['faction','value'],['basis','value'],['sales','value'],['mc','value'],['cut','value'],['listH','value'],['share','value'],['cap','value'],['bart','value'],['stack','value'],['hon','checked'],['pvp3','checked'],['ownSalt','checked'],['useBW','checked'],['sub','checked']];
function syncSettings(){for(const [k,p] of SETS)$(k)[p]=p==='checked'?!!S[k]:S[k];$('farmSkin').checked=!!S.farmSkin;barText()}
function barText(){const t=id=>$(id).selectedOptions[0].textContent;
 $('barSum').textContent=[t('region'),t('ruleset'),t('faction'),(S.have&&S.have.length?S.have.map(p=>PROFS[p].label).join(' + '):'All professions'),`${+S.share||20}% share`,disc()?`${Math.round(disc()*100)}% vendor discount`:''].filter(Boolean).join(' · ')}
function showBar(){$('opts').hidden=!S.barOpen;$('barBtn').setAttribute('aria-expanded',String(!!S.barOpen))}
$('barBtn').addEventListener('click',()=>{S.barOpen=!S.barOpen;save();showBar()});
function askSetup(){return new Promise(done=>{const d=$('setupDlg'),was=[S.region,S.ruleset,S.faction].join();
 for(const k of ['region','ruleset','faction']){const s=$('su-'+k);s.innerHTML=$(k).innerHTML;s.value=S[k];if(k==='faction')s.querySelector('[value=neutral]').remove();if(!s.value)s.value='alliance'}
 $('su-profs').innerHTML=Object.entries(PROFS).map(([k,v])=>`<label><input type="checkbox" value="${k}"${(S.have||[]).includes(k)?' checked':''}> ${v.label}</label>`).join('')+`<label><input type="checkbox" id="su-skin"${S.farmSkin?' checked':''}> Skinning</label>`;
 let mine=false;$('su-mine').hidden=!!S.setup; // it replaces your stars, so only on a first visit
 $('su-form').onsubmit=()=>{for(const k of ['region','ruleset','faction'])S[k]=$('su-'+k).value;S.have=[...$('su-profs').querySelectorAll('[value]:checked')].map(x=>x.value).filter(p=>PROFS[p]);S.farmSkin=$('su-skin').checked};
 $('su-mine').onclick=()=>{mine=true;Object.assign(S,{jik:1,have:['cooking','first_aid','leatherworking'],farmSkin:true,region:DEF.region,ruleset:DEF.ruleset,faction:DEF.faction,mc:DEF.mc,hon:DEF.hon,pvp3:DEF.pvp3,bart:DEF.bart,stars:{}});d.close()};
 d.onclose=()=>{S.setup=1;save();syncSettings();showProfs();if(mine)for(const p in PROFS)if(REC[p].length)initStars(p);done(was!==[S.region,S.ruleset,S.faction].join())};
 d.showModal()})}
$('setupBtn').addEventListener('click',()=>askSetup().then(moved=>moved?load():renderAll()));
showBar();
