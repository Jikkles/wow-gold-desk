// ---------- first visit, and the settings summary ----------
const SETS=[['region','value'],['ruleset','value'],['faction','value'],['basis','value'],['sales','value'],['mc','value'],['cut','value'],['listH','value'],['share','value'],['cap','value'],['bart','value'],['hon','checked'],['ownSalt','checked'],['useBW','checked'],['sub','checked']];
function syncSettings(){for(const [k,p] of SETS)$(k)[p]=p==='checked'?!!S[k]:S[k];$('farmSkin').checked=!!S.farmSkin;barText()}
function profText(){const h=(S.have||[]).map(p=>PROFS[p].label),g=(S.gather||[]).map(t=>GATHER[t]);return h.length||g.length?[...(h.length?h:['All crafts']),...g].join(' + '):'All professions'}
function barText(){const t=id=>$(id).selectedOptions[0].textContent;
 $('barSum').textContent=[t('region'),t('ruleset'),t('faction'),profText(),tsmShares()?'your real share':`${+S.share||20}% share`,disc()?`${discPct()} vendor discount`:''].filter(Boolean).join(' · ')}
function showBar(){$('opts').hidden=!S.barOpen;$('barBtn').setAttribute('aria-expanded',String(!!S.barOpen))}
$('barBtn').addEventListener('click',()=>{S.barOpen=!S.barOpen;save();showBar()});
function askSetup(){return new Promise(done=>{const d=$('setupDlg'),was=[S.region,S.ruleset,S.faction].join();
 for(const k of ['region','ruleset','faction']){const s=$('su-'+k);s.innerHTML=$(k).innerHTML;s.value=S[k];if(k==='faction')s.querySelector('[value=neutral]').remove();if(!s.value)s.value='alliance'}
 $('su-profs').innerHTML=Object.entries(PROFS).map(([k,v])=>`<label><input type="checkbox" value="${k}"${(S.have||[]).includes(k)?' checked':''}> ${v.label}</label>`).join('')
  +Object.entries(GATHER).map(([k,v])=>`<label><input type="checkbox" id="su-g-${k}"${(S.gather?S.gather.includes(k):k==='skin'&&S.farmSkin)?' checked':''}> ${v}</label>`).join('');
 $('su-bart').innerHTML=$('bart').innerHTML;$('su-bart').value=S.bart;$('su-hon').checked=!!S.hon;$('su-mc').value=S.mc;
 // Master Chef only matters to a cook, or to someone who hasn't said
 const mc=()=>{const on=[...$('su-profs').querySelectorAll('[value]:checked')].map(x=>x.value).filter(p=>PROFS[p]);$('su-mcL').hidden=!!on.length&&!on.includes('cooking')};mc();$('su-profs').onchange=mc;
 $('su-form').onsubmit=()=>{S.hon=$('su-hon').checked;S.bart=+$('su-bart').value;S.mc=+$('su-mc').value||0;for(const k of ['region','ruleset','faction'])S[k]=$('su-'+k).value;S.have=[...$('su-profs').querySelectorAll('[value]:checked')].map(x=>x.value).filter(p=>PROFS[p]);S.gather=Object.keys(GATHER).filter(k=>$('su-g-'+k).checked);S.farmSkin=S.gather.includes('skin')};
 d.onclose=()=>{S.setup=1;save();syncSettings();showProfs();done(was!==[S.region,S.ruleset,S.faction].join())};
 d.showModal()})}
$('setupBtn').addEventListener('click',()=>askSetup().then(moved=>moved?load():renderAll()));
showBar();
