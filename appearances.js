'use strict';
// Transformation previews never participate in collection, filters, or base-stat calculations.
const PBLooks=(()=>{
 const opt=id=>window.PB_BATTLE_FORMS[id];
 const artOf=f=>window.PB_FORM_ART?.[f.target]?.find(a=>a.key===f.key);
 const species=id=>title(db.species[id]);
 const kind=f=>f.key.startsWith('dmax-')?'dmax':f.key.startsWith('gmax-')?'gmax':
   [382,383].includes(f.target)?'primal':'mega';
 const label=f=>{
   const variant=f.key.match(/[xyz]$/);
   return t(kind(f))+(variant?' '+variant[0].toUpperCase():'');
 };
 function formSprite(f,thumb=false){
   if(kind(f)==='dmax'||f.key==='gmax-99')return sprite(f.target,true);
   const art=artOf(f);
   if(!art)return '<span class="sprite artWait"></span>';
   const frame=thumb?(art.avatar||art):(state.classic&&art.classic?art.classic:art);
   return sprite(f.target,false,frame);
 }
 function showOptions(id){
   const forms=opt(id);
   const choices=[{key:'base',target:id},...forms];
   return `<div class="battlePicker" data-battle-id="${id}" role="group" aria-label="${t('battleForms')}">${choices.map(f=>{
     const base=f.key==='base';
     const duplicate=!base&&forms.some(other=>f!==other&&label(other)===label(f));
     const text=base?t('baseLook'):label(f)+(duplicate?' · '+species(f.target):'');
     const name=base?text:[label(f),species(f.target),f.branch?t('johtoReq',species(f.branch)):''].filter(Boolean).join(' · ');
     return `<button type="button" data-battle-key="${f.key}" aria-label="${name}" title="${name}" aria-pressed="${base}"${f.branch?' data-branch="'+f.branch+'"':''}>
        <span class="battleThumb">${base?sprite(id,true):formSprite(f,true)}</span>
        <span>${text}${f.branch?`<small>${t('branchTag')}</small>`:''}</span>
     </button>`;
   }).join('')}</div>`;
 }
 function header(p,legendBtn=''){
   return `<div class="battleHead">
     <div class="identity${legendBtn?' legendHero':''}" style="--t:${colors[p.types[0]]}">
       <div class="battlePortrait">${sprite(p.id,true)}</div>
       <div class="battleInfo"><div class="baseInfo"><div class="tags">${typeTags(p)}</div><p>${regionName(p.gen)} · ${legendBtn?t('legendType'):groups[p.family].map(title).join(' · ')}</p></div>
         <div class="battleInfoText" aria-live="polite" hidden></div>${legendBtn}
       </div>
     </div>
     ${showOptions(p.id)}
     <div class="battleNotes" hidden></div>
   </div>`;
 }
 function display(root,choice){
   const picker=root.querySelector('.battlePicker'),id=+picker.dataset.battleId;
   const form=opt(id).find(f=>f.key===choice);
   const info=root.querySelector('.battleInfoText'),notes=root.querySelector('.battleNotes');
   for(const b of picker.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.battleKey===choice);
   root.querySelector('.baseInfo').hidden=!!form;
   info.hidden=notes.hidden=!form;
   const portrait=root.querySelector('.battlePortrait');
   portrait.dataset.kind=form?kind(form):'base';
   portrait.classList.toggle('isAvatar',!!(form&&artOf(form)?.portrait));
   portrait.innerHTML=form?formSprite(form):sprite(id,true);
   if(!form){info.replaceChildren();notes.replaceChildren();return}
   const art=artOf(form);
   const needs=!!form.branch,giant=kind(form)==='dmax';
   info.innerHTML=`<strong>${species(form.target)} · ${label(form)}</strong>
     <span>${t('friendshipGate')}</span>
     ${needs?`<span class="branchReq">${t('johtoReq',species(form.branch))}</span>`:''}`;
   const caption=giant?t('maxModel'):form.key==='gmax-99'?t('maxFallback'):art?.portrait?t('portraitOnly'):'';
   notes.textContent=[caption,t('baseStatsOf',species(id))].filter(Boolean).join(' ');
 }
 async function images(root){
   const picker=root.querySelector('.battlePicker'),forms=opt(+picker.dataset.battleId);
   if(window.PB_FORM_ART||!forms.some(f=>kind(f)!=='dmax'&&f.key!=='gmax-99'))return;
   try{
     await loadArt('form-art.js');
     if(!root.isConnected)return;
     for(const f of forms){
       const b=picker.querySelector('[data-battle-key="'+f.key+'"]');
       b.querySelector('.battleThumb').innerHTML=formSprite(f,true);
     }
     const selected=picker.querySelector('[aria-pressed=true]').dataset.battleKey;
     if(selected!=='base')display(root,selected);
   }catch{
     if(!root.isConnected)return;
     const button=document.createElement('button');
     button.className='artRetry';button.textContent=t('artRetry');
     button.onclick=()=>{button.remove();images(root)};
     root.append(button);
   }
 }
 function attach(p){
   const root=sheet.querySelector('.battleHead');
   if(!root)return;
   root.querySelector('.battlePicker').onclick=e=>{
      const b=e.target.closest('[data-battle-key]');
      if(b)display(root,b.dataset.battleKey);
   };
   images(root);
   const section=sheet.querySelector('.skinList');
   section.ontoggle=()=>{if(section.open)showSkins(section,p.id)};
   if(section.open)showSkins(section,p.id);
 }
 function change(p){
   const old=sheet.querySelector('.battleHead');
   const section=sheet.querySelector('.skinList');
   if(!old||!section)return;
   const open=section.open;
   old.outerHTML=header(p,old.querySelector('.legendMark')?.outerHTML);
   section.outerHTML=skins(p);
   sheet.querySelector('.skinList').open=open;
   attach(p);
 }
 function skins(p){
   return `<details class="skinList" data-skins="${p.id}">
     <summary>${icon('palette')}<strong>${t('skinTitle')}</strong><span>${species(p.id)}</span>${icon('chevron-down')}</summary>
     <div class="skinContent" aria-live="polite"></div>
   </details>`;
 }
 const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 function skinGroups(id){
   const {owners,members}=window.PB_SKINS;
   const owner=owners[id],all=members[owner],locale=languageIndex[state.language];
   const row=(name,desc,n)=>`<li data-skin="${n}"><b>${escapeText(name)}</b><span>${escapeText(desc)}</span></li>`;
   function group(label,list,tip=''){
     if(!list.length)return '';
     return `<section><h4>${t(label)}</h4>${tip?`<p>${t(tip)}</p>`:''}<ul>${list.join('')}</ul></section>`;
   }
   const entries=numbers=>all.filter(s=>numbers.includes(s.n)).map(s=>row(s.name[locale],s.desc[locale],s.n));
   return `<div class="skinOwner" data-owner="${owner}">${sprite(owner)}<span>${t('skinOwner',species(owner))}</span></div>
     ${group('skinChallenge',entries([1,2,5,6,7]),'claimSkin')}
     ${group('skinStore',entries([8,9,10]))}
     ${group('skinWheel',entries([3,4]),'wheelTip')}
     ${group('skinEvents',[row(t('frost'),t('frostRule'),'fr'),row(t('spectral'),t('spectralRule'),'spectral')],'limitedTip')}`;
 }
 async function showSkins(section,id){
   const body=section.querySelector('.skinContent');
   if(body.hasAttribute('aria-busy')||body.querySelector('.skinOwner'))return;
   body.setAttribute('aria-busy','true');
   body.textContent=t('skinLoading');
   try{
     if(!window.PB_SKINS)await loadArt('skin-data.js');
     if(section.isConnected)body.innerHTML=skinGroups(id);
   }catch{
     const retry=document.createElement('button');
     retry.textContent=t('skinRetry');retry.onclick=()=>showSkins(section,id);
     body.replaceChildren(retry);
   }finally{body.removeAttribute('aria-busy')}
 }
 return {header,skins,attach,change};
})();
