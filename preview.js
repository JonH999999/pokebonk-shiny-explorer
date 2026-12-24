'use strict';
const $=id=>document.getElementById(id), html=document.documentElement, icon=n=>ICONS[n]||'';
const db=DEX, mons=Object.values(db.species), maps=['all',...Object.keys(db.maps)];
const state={language:html.lang.split('-')[0],sort:'dex',reverse:false,map:'all',floor:0,classic:false,mapRegion:'all',expanded:false,missing:false,family:false,price:'all',type:'all',region:'all',quick:false,q:'',limit:24,mine:false};
const languageIndex={zh:0,en:1,es:2};
const statKeys=['hp','atk','def','spa','spd','spe'];
const radarAxes=['hp','atk','def','spe','spd','spa'];
const smallScreen=matchMedia('(max-width:768px)');
function t(key, value='') {
 const entry=window.PB_TEXT[key];
 if(!entry)throw new Error('Missing translation '+key);
 return entry[languageIndex[state.language]].replaceAll('{n}',String(value));
}
const familyMode=()=>state.family||state.classic;
const title=p=>state.language==='zh'?p.name:p.en;
const mapName=m=>m==='all'?t('allMaps'):({zh:db.maps,en:db.mapEN,es:db.mapES})[state.language][m];
const idNo=id=>'#'+String(id).padStart(3,'0');
const fl=n=>n?t('floorLabel',n):t('allFloors');
const priceText=n=>n?t('shards',n):t('noTrade');

const colors={fire:'#e06439',grass:'#419b63',water:'#3c86cb',poison:'#a257af',flying:'#8685d9',normal:'#9c8d7e',bug:'#8a9e39',electric:'#c99617',ground:'#ba8635',fairy:'#d55a9b',fighting:'#c15f48',psychic:'#e6587b',rock:'#a1854c',ghost:'#725aaf',ice:'#289aab',dragon:'#625bc9',dark:'#796975',steel:'#6a8ca6'};
const groups=Object.fromEntries(db.roster.map(p=>[p.id,mons.filter(x=>x.family===p.id)]));
// Marks use the stable atlas keys. Hunt progress is stored separately.
const markKey=kind=>'pb-exclude-owned-'+kind;
function readMarks(kind){
 try{
   const a=JSON.parse(localStorage.getItem(markKey(kind)));
   return new Set(Array.isArray(a)?a.map(Number).filter(i=>Number.isInteger(i)&&db.species[i]).map(i=>kind==='classic'?db.species[i].family:i):[]);
 }catch{return new Set()}
}
let normal=readMarks('normal'),classic=readMarks('classic');
const historyKey='pb-capture-order';
function readOrder(){
 let saved;
 try{saved=JSON.parse(localStorage.getItem(historyKey))}catch{}
 const keep=(seq,marks)=>new Set(Array.isArray(seq)?seq.filter(id=>marks.has(id)):[]);
 return {normal:keep(saved?.normal,normal),classic:keep(saved?.classic,classic)};
}
let captureOrder=readOrder(),positions;
function updatePositions(){
 const index=order=>new Map([...order].map((id,i)=>[id,i+1]));
 positions={normal:index(captureOrder.normal),classic:index(captureOrder.classic)};
}
updatePositions();
let sessionOnly=false;
const owned=p=>state.classic?classic.has(p.family):normal.has(p.id);
const group=p=>familyMode()?groups[p.family]:[p];
const done=p=>group(p).every(owned);
const targets=()=>familyMode()?db.roster.map(p=>db.species[p.id]):mons;
const palette={3:.486,249:.36,145:.995,12:335/360,74:45/360,75:30/360,81:40/360,82:40/360,86:35/360,87:35/360,95:95/360,101:280/360,104:110/360,105:110/360,111:22/360,112:22/360,150:145/360,201:207/360,377:24/360,379:151/360};
// Keep optional art out of the first load. Local file previews also support script tags.
const optionalArt=new Map();
function loadArt(file){
 if(!optionalArt.has(file)){
   const node=document.createElement('script');
   optionalArt.set(file,new Promise((resolve,reject)=>{
     node.onload=resolve;
     node.onerror=()=>{optionalArt.delete(file);node.remove();reject(new Error(file))};
     node.src=file;document.head.append(node);
   }));
 }
 return optionalArt.get(file);
}
function requestClassicArt(){
 const file='classic-frames.js';
 if(optionalArt.has(file))return;
 loadArt(file).then(()=>{
   document.querySelectorAll('[data-classic-art]').forEach(el=>{
     el.outerHTML=sprite(+el.dataset.classicArt,state.classic);
   });
 }).catch(()=>{
   document.querySelectorAll('[data-classic-art]').forEach(el=>{
     el.textContent=idNo(el.dataset.classicArt);el.title=t('artRetry');
   });
 });
}
async function showGuide(page){
 const control=sheet.querySelector('[data-action="'+page+'"]');
 if(!control||control.disabled)return;
 control.disabled=true;control.setAttribute('aria-busy','true');
 try{
   await loadArt('guide-images.js');
   if(control.isConnected&&sheet.open){sheet.close();PBGuide.open(page)}
 }catch{control.textContent=t('artRetry')}
 finally{control.disabled=false;control.removeAttribute('aria-busy')}
}
const typeArt=key=>window.PB_SPRITES?.[key]||'types/'+key+'.png';
function sprite(id,shiny=false,frame=null){
 const classicArt=shiny&&state.classic;
 if(classicArt&&!window.PB_CLASSIC){
   requestClassicArt();
   return `<span class="sprite missingArt" data-classic-art="${id}">${idNo(id)}</span>`;
 }
 const image=frame||(classicArt?window.PB_CLASSIC[id]:db.species[id].art);
 if(!image)return `<span class="sprite missingArt">${idNo(id)}</span>`;
 const {x,y,w,h,fw=68,fh=56}=image;
 const shift=Math.round(360*(palette[id]??(.22+(id*.618034%1)*.56)));
 return `<span class="sprite${classicArt?' classicArt':''}"><img alt="" decoding="async" src="${image.src||window.PB_SPRITES?.[id]||'art/'+id+'.png'}" style="width:${100*fw/Math.max(w,h)}%;left:50%;top:50%;transform:translate(${-(x+w/2)*100/fw}%,${-(y+h/2)*100/fh}%);${shiny&&!classicArt?'filter:hue-rotate('+shift+'deg)':''}"></span>`;
}
const typeName=key=>state.language==='es'?typeNamesES[key]:state.language==='zh'?typeNames[key]:key[0].toUpperCase()+key.slice(1);
const regionName=n=>n==='all'?t('allRegions'):t('region'+n);
function typeTags(p){
 return p.types.map(key=>`<span class="type" style="--t:${colors[key]}"><img src="${typeArt(key)}" alt="">${typeName(key)}</span>`).join('');
}
const regions={
 '1':['forest','desert','coast','glacier','canela','cave'],
 '2':['encina','iris','furia','plateado','mumu','remolino'],
 '3':['arborada','arrecipolis']
};
const mapRegionOf=m=>Object.keys(regions).find(k=>regions[k].includes(m))||'all';
const zoneMatches=m=>state.mapRegion==='all'||mapRegionOf(m)===state.mapRegion;
const areaName=()=>state.map==='all'&&state.mapRegion!=='all'?t('regionMaps',regionName(state.mapRegion)):mapName(state.map);
const routeSets={};
function routes(isClassic=state.classic){
 const key=String(isClassic);
 if(routeSets[key])return routeSets[key];
 const out=Object.fromEntries(mons.map(p=>[p.id,[]]));
 for(const m of maps.slice(1))for(const f of [1,2,3]){
   const pool=db.current[m][f];
   for(const id of new Set([...pool.regular,...(isClassic?[]:pool.configuredSpecial)])){
     if(isClassic&&PB_LEGENDS[id])continue;
     out[id].push({id,m,f});
   }
 }
 return routeSets[key]=out;
}
function available(p,m=state.map,f=state.floor,region=state.mapRegion,isClassic=state.classic){
 const matches=key=>m==='all'?(region==='all'||mapRegionOf(key)===region):key===m;
 if(m==='all'&&!f&&region==='all')return true;
 const shrine=PB_LEGENDS[p.id]?.map;
 if(!isClassic&&shrine&&(!f||f===4)&&matches(shrine))return true;
 return routes(isClassic)[p.id].some(r=>(!f||r.f===f)&&matches(r.m));
}
const priceOK=p=>state.classic||state.price==='all'||String(p.price??'none')===state.price;
const match=p=>{
 const q=state.q.trim().replace(/^#/,'').toLowerCase();
 if(!q)return true;
 if(/^\d+$/.test(q))return group(p).some(s=>s.id===+q);
 return groups[p.family].some(s=>s.name.includes(q)||s.en.toLowerCase().includes(q));
};
// Apply every constraint to the same form before grouping families.
const fits=(s,m=state.map,f=state.floor,region=state.mapRegion)=>
 (state.type==='all'||s.types.includes(state.type)) &&
 (state.region==='all'||s.gen===Number(state.region)) &&
 priceOK(s)&&available(s,m,f,region)&&(!state.missing||!owned(s))&&(!state.mine||owned(s));
const abilitySort=()=>state.sort!=='dex'&&state.sort!=='recent';
function rankValue(p){
 if(state.sort==='recent'){
   if(!owned(p))return -1;
   return (state.classic?positions.classic.get(p.family):positions.normal.get(p.id))||0;
 }
 return state.sort==='bst'?p.bst:p.stats[state.sort];
}
// Reversing the list must not change a family's representative or promote missing catches.
function compareForms(a,b,reverse=state.reverse){
 if(state.sort==='dex')return reverse?b.id-a.id:a.id-b.id;
 const left=rankValue(a),right=rankValue(b);
 const flip=reverse&&(state.sort!=='recent'||(left>0&&right>0));
 return (flip?left-right:right-left)||a.id-b.id;
}
function showForm(p,m=state.map,f=state.floor){
 if(!familyMode())return p;
 const eligible=group(p).filter(s=>fits(s,m,f));
 if(state.sort!=='dex')return eligible.sort((a,b)=>compareForms(a,b,false))[0]||p;
 const q=state.q.trim().replace(/^#/,'').toLowerCase();
 return (q&&eligible.find(s=>s.id===+q||s.name===q||s.en.toLowerCase()===q))||eligible[0]||p;
}
function selected(m=state.map,f=state.floor){
 const rows=targets().filter(p=>match(p)&&group(p).some(s=>fits(s,m,f)));
 if(!familyMode())return rows.sort(compareForms);
 return rows.map(p=>({root:p,form:showForm(p,m,f)}))
   .sort((a,b)=>compareForms(a.form,b.form)).map(row=>row.root);
}
const navItems=()=>[['home','sparkles',t('shinyDex')],['route','route',t('routes')],['info','book-open',t('guide')]];
const navHTML=()=>navItems().map(([a,i,label])=>`<button data-action="${a}" class="${a==='home'?'active':''}">${icon(i)}${label}</button>`).join('');
const darkDevice=matchMedia('(prefers-color-scheme: dark)');
const monitor='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M12 17v3M8 20.5h8"/></svg>';
function themeButtons(){
 const box=$('theme');
 box.setAttribute('aria-label',t('theme'));
 themeIndicator();
 box.innerHTML=['light','dark','system'].map((key,i)=>`<button type="button" data-theme-choice="${key}" title="${t(key)}" aria-label="${t(key)}" aria-pressed="${html.dataset.preference===key}">${[icon('sun'),icon('moon'),monitor][i]}</button>`).join('');
}
function themeIndicator(){
 const trigger=$('themeToggle'),mode=html.dataset.preference;
 trigger.innerHTML=mode==='system'?monitor:icon(mode==='light'?'sun':'moon');
 trigger.setAttribute('aria-label',t('theme')+' · '+t(mode));
 trigger.setAttribute('aria-expanded','false');
}
$('themeToggle').onclick=()=>{
 const trigger=$('themeToggle');
 trigger.setAttribute('aria-expanded',trigger.getAttribute('aria-expanded')!=='true');
};
document.addEventListener('click',e=>{
 if(!e.target.closest('#themeToggle,#theme'))$('themeToggle').setAttribute('aria-expanded','false');
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('themeToggle').getAttribute('aria-expanded')==='true'){
  $('themeToggle').setAttribute('aria-expanded','false');$('themeToggle').focus();
 }
});
function applyTheme(mode){
 html.dataset.preference=mode;
 html.dataset.theme=mode==='system'?(darkDevice.matches?'dark':'light'):mode;
 for(const b of $('theme').children)b.setAttribute('aria-pressed',b.dataset.themeChoice===mode);
 themeIndicator();
}
darkDevice.addEventListener('change',()=>{if(html.dataset.preference==='system')applyTheme('system')});
window.addEventListener('storage',e=>{if(e.key==='pb-theme'||!e.key)applyTheme(['light','dark','system'].includes(e.newValue)?e.newValue:'system')});
function header(){
 html.lang=state.language==='zh'?'zh-CN':state.language;document.title='PokéBonk · '+t('shinyAtlas');
 $('nav').innerHTML=navHTML();
 $('syncOpen').querySelector('span').textContent=t('syncLabel');
 themeButtons();
 $('lang').value=state.language;$('lang').ariaLabel=t('language');
 $('languageLabel').innerHTML=icon('globe')+({zh:'中文',en:'EN',es:'ES'})[state.language]+icon('chevron-down');
 $('season').innerHTML=`<span>${icon('sparkles')} ${t('season',db.season)}</span><i></i>${db.version}`;
 $('landscape-title').innerHTML=t('atlasHeading');
 $('byline').innerHTML=`<span>${t('sourceName')} <b>CNPO</b></span><span>${t('author')} <b>Jon H</b></span>`;
 $('foot').textContent=t('designPreviewSampleCollectionResets');
}
function progress(){
 const n=state.classic?classic.size:normal.size, max=state.classic?db.roster.length:mons.length;
 const pc=(n*100/max).toFixed(1);
 $('progress').innerHTML=`<div><strong>${t('collected')}</strong><span class="demo">${t(sessionOnly?'temporary':'demo')}</span><b>${n} <small>/ ${max}</small></b><span class="pct">${state.language==='es'?pc.replace('.',','):pc}%</span></div><div class="track"><i style="width:${pc}%"></i></div>`;
}
function setArt(){
 const scene=[25,133,197].map((id,i)=>`<div class="actor a${i}">${sprite(id)}</div>`).join('');
 const stars=[[58,29,17],[68,44,12],[75,17,23],[82,32,14],[91,48,18],[63,52,9],[51,63,16],[86,19,10],[40,38,10],[74,58,13]];
 $('cast').innerHTML=scene+stars.map(([x,y,size],i)=>`<span class="landscape-marker" style="--marker-x:${x}%;--marker-y:${y}%;--size:${size}px;--motion-delay:${360+i*110}ms">✦</span>`).join('');
}
function mapArt(m){
 // Keep artwork aligned even when the game changes the order.
 const tiles=['all','forest','desert','coast','glacier','canela','cave','encina','iris','furia','plateado','mumu','remolino','arborada','arrecipolis'];
 const n=tiles.indexOf(m);
 if(n<0)return '<span aria-hidden="true" class="scenery" style="background-image:url(maps/'+m+'.png);background-size:cover;background-position:center"></span>';
 return `<span aria-hidden="true" class="scenery" style="--col:${n%3};--row:${Math.floor(n/3)}"></span>`;
}
function mapButtons(){
 return maps.filter(m=>m==='all'||zoneMatches(m)).map(m=>`<button class="mapBtn ${m===state.map?'picked':''}" data-map="${m}" aria-pressed="${m===state.map}">${mapArt(m)}<b>${m==='all'&&state.mapRegion!=='all'?t('regionMaps',regionName(state.mapRegion)):mapName(m)}</b>${m===state.map?'<i>'+icon('check')+'</i>':''}</button>`).join('');
}
function atlas(){
 const zones=['all','1','2','3'].map((r,i)=>`<button type="button" data-zone="${r}" aria-pressed="${r===state.mapRegion}">${i?sprite([0,151,250,384][i]):icon('globe')}${regionName(r)}</button>`).join('');
 $('place').innerHTML=`<h2>${icon('map')}${t('exploreMaps')}</h2><div class="mapRegions" role="group" aria-label="${t('mapRegion')}">${zones}</div>
  <div class="pager"><button data-action="allmaps" aria-expanded="${state.expanded}" aria-controls="maps">${t(state.expanded?'collapse':'viewAll')}${icon('chevron-down')}</button>
  <button class="circle" aria-label="${t('previous')}" data-action="prev">${icon('chevron-left')}</button><button class="circle" aria-label="${t('next')}" data-action="next">${icon('chevron-right')}</button></div>`;
 const rail=$('maps'),left=rail.scrollLeft;
 rail.innerHTML=mapButtons();
 rail.classList.toggle('expanded',state.expanded);
 rail.scrollLeft=state.expanded?0:left;
 updatePager();
}
function updatePager(){
 $('place').classList.toggle('noScroll',state.expanded||$('maps').scrollWidth<=$('maps').clientWidth+1);
}
if(window.ResizeObserver)new ResizeObserver(updatePager).observe($('maps'));
function options(arr,cur){
 return arr.map(([k,v])=>`<option value="${k}" ${String(cur)===String(k)?'selected':''}>${v}</option>`).join('');
}
const toggle=(key,label)=>`<button class="switch ${state[key]?'on':''}" data-toggle="${key}" role="switch" aria-checked="${state[key]}"><i></i>${label}</button>`;
function activeFilters(){
 const chips=[];
 if(state.sort!=='dex'||state.reverse)chips.push(['sort',sortLabel(state.sort)+' · '+sortOrder()]);
 if(state.type!=='all')chips.push(['type',typeName(state.type)]);
 if(state.region!=='all')chips.push(['region',regionName(state.region)]);
 if(!state.classic&&state.price!=='all')chips.push(['price',priceText(Number(state.price)||null)]);
 if(!state.classic&&state.family)chips.push(['family',t('byFamily')]);
 return chips.length?`<div class="chips">${chips.map(([key,name])=>`<button data-clear="${key}" aria-label="${t('clearOne')} ${name}">${key==='type'?`<img alt="" src="${typeArt(state.type)}">`:''}${name}${icon('x')}</button>`).join('')}</div>`:'';
}
const sortLabel=key=>t(key==='dex'?'dexOrder':key);
function sortOrder(){
 if(state.sort==='recent')return t(state.reverse?'oldest':'newest');
 return t((state.sort==='dex')!==state.reverse?'lowFirst':'highFirst');
}
function sortControl(){
 const selected=state.sort!=='dex'||state.reverse;
 const label=t('sort')+' · '+sortLabel(state.sort)+' · '+sortOrder();
 return `<div class="sortPicker">
   <button type="button" class="sortBox${selected?' on':''}" id="sort" title="${label}" aria-label="${label}" aria-expanded="false" aria-controls="sortMenu">
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M3 12h12M3 18h6"/></svg>
    <span>${t('sort')}</span>
   </button>
   <div id="sortMenu" role="group" aria-label="${t('sort')}" hidden>
    ${['dex','recent','bst',...statKeys].map(key=>`<button type="button" data-sort-key="${key}" aria-pressed="${state.sort===key}">${sortLabel(key)}</button>`).join('')}
   </div>
 </div>`;
}
function closeSort(refocus=false){
 const menu=$('sortMenu');
 if(!menu||menu.hidden)return;
 menu.hidden=true;
 $('sort').setAttribute('aria-expanded','false');
 if(refocus)$('sort').focus({preventScroll:true});
}
function positionSort(){
 const menu=$('sortMenu');
 if(!menu||menu.hidden)return;
 const bounds=$('sort').getBoundingClientRect(),above=bounds.top-document.querySelector('header').getBoundingClientRect().bottom-16,below=innerHeight-bounds.bottom-16;
 const up=below<menu.scrollHeight+2&&above>below;
 menu.classList.toggle('up',up);
 menu.style.maxHeight=Math.max(120,up?above:below)+'px';
 menu.style.right=Math.min(0,bounds.right-menu.offsetWidth-8)+'px';
}
function toggleSort(){
 const menu=$('sortMenu');
 if(!menu.hidden){closeSort(true);return}
 $('sort').setAttribute('aria-expanded','true');
 menu.hidden=false;
 positionSort();
 const option=menu.querySelector('[aria-pressed=true]');
 option.focus({preventScroll:true});
 menu.scrollTop=option.offsetTop-(menu.clientHeight-option.offsetHeight)/2;
}
window.addEventListener('resize',positionSort);
document.addEventListener('focusin',e=>{if(!e.target.closest('.sortPicker'))closeSort()});
document.addEventListener('keydown',e=>{
 if(!$('sortMenu')||$('sortMenu').hidden)return;
 if(e.key==='Escape'){closeSort(true);return}
 if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
 e.preventDefault();
 const buttons=[...$('sortMenu').children],i=buttons.indexOf(document.activeElement);
 const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
 buttons[next].focus();
});
function sortHint(){
 if(state.sort!=='recent')return familyMode()&&abilitySort()?t('formRank'):'';
 if(state.missing)return t('recentMissing');
 const known=state.classic?positions.classic.size:positions.normal.size;
 return known<(state.classic?classic:normal).size?t('oldOrder'):'';
}
function toolbar(){
 $('catalog').classList.toggle('classicMode',state.classic);
 const stages=floorChoices();
 const chips=activeFilters();
 $('cards').classList.toggle('marking',state.quick);
 $('toolbar').innerHTML=`<div class="bar">
    <div class="tabs"><button data-variant="normal" class="${!state.classic?'on':''}">${icon('sparkles')}${t('shiny')}</button><button data-variant="classic" class="${state.classic?'on':''}">${icon('star')}${t('classic')}</button><button id="quickMark" aria-pressed="${state.quick}" data-action="quick">${icon('circle-check')}${state.quick?t('finishMark'):t('quickMark')}</button></div>
    <label class="search">${icon('search')}<input id="q" type="search" autocomplete="off" aria-label="${t('search')}" placeholder="${t('searchNameOrNumber')}"></label>
    <label class="select">${icon('layers')}<select id="floor" aria-label="${t('floor')}">${options(stages,state.floor)}</select>${icon('chevron-down')}</label>
    <button data-action="filters" aria-label="${t('filters')}" class="filterBtn ${chips?'on':''}">${icon('sliders-horizontal')}<span>${t('filters')}</span></button>
    ${sortControl()}
   </div>${chips}${sortHint()?`<p class="sortNote">${sortHint()}</p>`:''}${state.quick?`<p class="quickHint">${t('markHint')}</p>`:''}<div class="line"><h3 id="count" aria-live="polite"></h3><div class="toggles">${toggle('mine',t('ownedOnly'))}${toggle('missing',t('missingOnly'))}</div></div>`;
 $('count').before(legendLaunch());
 $('q').value=state.q;
 $('q').oninput=e=>{state.q=e.target.value;state.limit=24;cards()};
 $('floor').onchange=e=>{state.floor=+e.target.value;state.limit=24;cards()};
 $('sort').onclick=toggleSort;
}
function floorChoices(){
 return (state.classic?[0,1,2,3]:[0,1,2,3,4]).map(v=>[v,v===4?t('sanctuary'):fl(v)]);
}
function legendLaunch(){
 const b=document.createElement('button');
 b.className='legendLaunch';
 b.setAttribute('data-pbh-open','list');
 b.innerHTML=icon('star')+t('legendLink');
 b.title=t('legendTip');
 return b;
}
function locationLabel(p){
 if(PB_LEGENDS[p.id]){
   const m=PB_LEGENDS[p.id].map;
   return state.classic?t('noClassicLegend'):m?mapName(m)+' '+t('floorShort',4):t('leagueMeet');
 }
 const hits=group(p).filter(s=>fits(s)).flatMap(s=>routes()[s.id]).filter(r=>(state.map==='all'?zoneMatches(r.m):r.m===state.map)&&(!state.floor||r.f===state.floor));
 if(!hits.length)return t('noWildRoute');
 const places=[...new Set(hits.map(r=>r.m))], first=places[0];
 const floors=[...new Set(hits.filter(r=>r.m===first).map(r=>r.f))].sort().join('·');
 return mapName(first)+' '+t('floorShort',floors)+(places.length>1?' +'+(places.length-1):'');
}
function card(p,i){
 const complete=done(p),gs=group(p);
 const form=showForm(p),matching=gs.filter(s=>fits(s));
 const rates=[...new Set(matching.map(s=>s.price).filter(Boolean))].sort((a,b)=>a-b);
 const cost=rates.length?t('shards',rates.join('/')):priceText(null);
 const status=state.classic||gs.length===1?(complete?t('unmark'):t('markCollected')):t('viewFamily');
 const label=title(form)+(familyMode()&&gs.length>1?t('familySuffix'):'');
 return `<article class="specimen ${complete?'collected':''}" style="--t:${colors[form.types[0]]};--delay:${Math.min(i,8)*19}ms">
  <button class="card" data-id="${p.id}" data-form="${form.id}" data-collected="${complete}" title="${label}" aria-label="${idNo(form.id)} ${label} ${complete?t('collectedAlt'):''} ${abilitySort()?t(state.sort)+' '+rankValue(form):''}">
    <span class="number">${idNo(form.id)}</span>
    ${complete?'<img class="ownedBall" src="poke-ball.png" aria-hidden="true" alt="">':''}
    <span class="picture"><i class="glints">✦</i>${sprite(form.id,true)}</span>
    <span class="details"><b>${label}</b><span class="tags">${typeTags(form)}</span></span>
    ${abilitySort()?`<span class="rankValue"><span>${t(state.sort==='bst'?'total':state.sort)}</span> <b>${rankValue(form)}</b></span>`:''}
    <span class="where">${icon('map-pin')}${locationLabel(p)}</span>
    <span class="cost">${state.classic?icon('layers')+t('familyShared'):rates.length?'<img alt="" src="comet-shard.png">'+cost:cost}</span>
  </button>
  ${complete?`<button class="mark" data-mark="${p.id}" title="${status}" aria-label="${label} · ${status}"></button>`:''}
 </article>`;
}
// Keep the grid scrollable without replacing previously read cards on each batch.
const nextBatch = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries=>{
 if (entries.some(entry=>entry.isIntersecting) && $('more').firstElementChild) appendCards();
},{rootMargin:'480px 0px'}) : null;
function showMore(total){
 nextBatch?.disconnect();
 $('more').innerHTML=total>state.limit?`<button data-action="more">${t('loadMore')} · ${state.limit} / ${total}${icon('chevron-down')}</button>`:'';
 if(state.limit<total)nextBatch?.observe($('more'));
}
function appendCards(){
 const list=selected(), start=state.limit;
 state.limit+=48;
 $('cards').insertAdjacentHTML('beforeend',list.slice(start,state.limit).map(card).join(''));
 showMore(list.length);
}
function cards(){
 const list=selected();
 state.limit=Math.max(48,state.limit);
 $('count').innerHTML=`<span>${areaName()}</span><b>${list.length} ${familyMode()?t('families'):t('species')}</b>`;
 $('cards').innerHTML=list.slice(0,state.limit).map(card).join('')||`<div class="empty">${icon('search')}${t('noMatches')}<button data-action="reset">${t('resetFilters')}</button></div>`;
 showMore(list.length);
}
function render(){
 header();progress();atlas();toolbar();cards();
}

const sheet=$('sheet');
// The shared URL must never include a player's query string, filters or collection code.
const publicAtlas='https://jonh999999.github.io/pokebonk-shiny-explorer/';
const creditDialog=$('creditWelcome');
function showCredit(){
 if(creditDialog.open)return;
 const line=t('author')+' Jon H · '+t('sourceName')+' CNPO';
 const shareText='PokéBonk · '+t('shinyAtlas')+'\n'+line+'\n'+publicAtlas;
 creditDialog.innerHTML=`<div class="welcomeArt" aria-hidden="true">
     <img class="welcomeField" src="${document.querySelector('.field').currentSrc||document.querySelector('.field').src}" alt="">
     ${[1,4,7].map(id=>sprite(id)).join('')}
   </div>
   <button type="button" class="circle" id="creditClose" aria-label="${t('close')}">${icon('x')}</button>
   <div class="welcomeText">
     <h2 id="creditHeading" tabindex="-1" autofocus>${t('creditTitle')}</h2>
     <p id="creditIntro">${t('creditIntro')}</p>
     <p id="creditShare">${t('creditShare')}</p>
     <div class="creditBox"><strong>${line}</strong>
       <button type="button" id="creditCopy" aria-live="polite">${icon('library')}${t('creditCopy')}</button>
       <textarea readonly hidden aria-label="${t('creditCopy')}"></textarea>
     </div>
     <button type="button" id="creditAccept">${t(sheet.open?'close':'creditEnter')}</button>
   </div>`;
 const close=()=>creditDialog.close();
 $('creditClose').onclick=close;
 $('creditAccept').onclick=close;
 $('creditCopy').onclick=async e=>{
   const b=e.currentTarget;
   try{
     await navigator.clipboard.writeText(shareText);
     b.innerHTML=icon('check')+t('creditCopied');
   }catch{
     const box=b.nextElementSibling;
     b.textContent=t('creditSelect');box.value=shareText;box.hidden=false;box.focus();box.select();
   }
 };
 creditDialog.showModal();
 creditDialog.scrollTop=0;
}
creditDialog.addEventListener('click',e=>{if(e.target===creditDialog)creditDialog.close()});
creditDialog.addEventListener('close',()=>{try{localStorage.setItem('pb-credit-seen','1')}catch{}});
function firstWelcome(){
 try{if(localStorage.getItem('pb-credit-seen')==='1')return}catch{}
 if(!document.querySelector('dialog[open]')&&$('syncNotice').hidden)showCredit();
}

// Keep a stable snapshot of the complete filtered list, including cards not rendered yet.
let browse=null,touchOrigin=null;
function entryHeading(p,order){
 const ids=order||selected().map(row=>row.id);
 let index=ids.indexOf(familyMode()?p.family:p.id);
 if(index===-1)index=ids.indexOf(p.id);
 browse=index<0||ids.length<2?null:{ids,index};
 if(!browse)return;
 const buttons=[-1,1].map(n=>{
   const text=t(n<0?'dexPrevious':'dexNext');
   return `<button type="button" class="dexStep" data-dex-step="${n}" title="${text}" aria-label="${text}">${icon(n<0?'chevron-left':'chevron-right')}</button>`;
 }).join('');
 sheet.querySelector('h2').setAttribute('aria-live','polite');
 sheet.querySelector('#close').insertAdjacentHTML('beforebegin',`<div class="dexSteps">${buttons}</div>`);
}
function stepEntry(n,focus=false){
 if(!browse||!sheet.open||!sheet.querySelector('.dexSteps'))return;
 const {ids,index}=browse;
 const next=ids[(index+n+ids.length)%ids.length];
 detail(db.species[next],ids);
 if(focus)sheet.querySelector('[data-dex-step="'+n+'"]')?.focus({preventScroll:true});
}
sheet.addEventListener('keydown',e=>{
 if(!browse||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.target.closest('input,select,textarea,[contenteditable]'))return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();stepEntry(e.key==='ArrowLeft'?-1:1,true);
 }
});
sheet.addEventListener('touchstart',e=>{
 touchOrigin=null;
 if(!browse||e.touches.length!==1||e.target===sheet||e.target.closest('input,textarea,select,a,[contenteditable]'))return;
 const {clientX:x,clientY:y}=e.touches[0];
 touchOrigin={x,y,top:sheet.scrollTop};
},{passive:true});
sheet.addEventListener('touchmove',e=>{
 if(!touchOrigin)return;
 const point=e.touches[0];
 if(e.touches.length!==1||Math.abs(point.clientY-touchOrigin.y)>Math.max(12,Math.abs(point.clientX-touchOrigin.x)))touchOrigin=null;
},{passive:true});
sheet.addEventListener('touchcancel',()=>{touchOrigin=null},{passive:true});
sheet.addEventListener('touchend',e=>{
 const start=touchOrigin;touchOrigin=null;
 if(!start||e.touches.length||!e.changedTouches.length||Math.abs(start.top-sheet.scrollTop)>6)return;
 const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;
 if(Math.abs(dx)<Math.max(42,sheet.clientWidth*.13,Math.abs(dy)*1.65))return;
 if(e.cancelable)e.preventDefault();
 stepEntry(dx<0?1:-1);
},{passive:false});

function modal(heading,body){
 browse=null;touchOrigin=null;
 sheet.firstElementChild.innerHTML=`<div class="modalHead"><h2>${heading}</h2><button class="circle" id="close" aria-label="${t('close')}" data-action="close">${icon('x')}</button></div>${body}`;
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;
}
function evolutionNotes(form){
 const info=PB_EVOLUTION[form.id];
 if(!info)return '';
 return `${info.challenge?`<div class="pb-branch"><b>${t('branchGoal')}</b>${info.challenge[languageIndex[state.language]]}</div>`:''}<div class="pb-levels">${info[state.language]}</div>`;
}
function recruitment(p){
 const member=db.species[p.family],name=title(member),record=PB_RECRUIT[member.id];
 const goals=record[state.language];
 const choices=familyMode()?groups[member.id].filter(x=>PB_EVOLUTION[x.id]):[];
 const q=state.q.trim().replace(/^#/,'').toLowerCase();
 const chosen=choices.find(x=>x.id===+q||x.name===q||x.en.toLowerCase()===q)
   ||(PB_EVOLUTION[p.id]?p:choices.find(x=>!PB_EVOLUTION[x.id].challenge&&PB_EVOLUTION[x.id].steps.length>1)||choices[0]);
 const tabs=choices.length>1?`<div class="pb-evo-choices" role="group" aria-label="${t('evolutionRoute')}">${choices.map(x=>
   `<button type="button" data-evolution="${x.id}" aria-pressed="${x===chosen}">${title(x)}</button>`).join('')}</div>`:'';
 return `<section class="pbh pb-recruit" data-recruit="${member.id}">
  <div class="pbh-title"><span>${t('recruitTitle')}</span><span class="pb-member">${sprite(member.id)}${name}</span></div>
  ${record.starter?`<div class="pb-starter">${t('chooseStarter',name)}</div>`:''}
  <ol class="pbh-goals">${goals.map((line,i)=>`<li><span>${i+1}</span><div>${line}</div></li>`).join('')}</ol>
  <div class="pbh-hint">${t('finishRecruit',name)}</div>
  ${chosen?`<div class="pb-evolution"><b>${t('evolutionRoute')}</b>${tabs}<div class="pb-evo-body" aria-live="polite">${evolutionNotes(chosen)}</div></div>`:''}
 </section>`;
}
const radarLimit=150,radarRadius=94;
function statRadar(stats){
 // All six axes and all species share the same unit, including the part outside the frame.
 const axis=(i,r)=>{
   const a=i*Math.PI/3;
   return [(100+r*Math.sin(a)).toFixed(2),(100-r*Math.cos(a)).toFixed(2)];
 };
 const points=radarAxes.map((k,i)=>axis(i,radarRadius*stats[k]/radarLimit));
 const shape=points.map(p=>p.join(',')).join(' ');
 const ring=r=>radarAxes.map((_,i)=>axis(i,radarRadius*r).join(',')).join(' ');
 const outside=radarAxes.some(k=>stats[k]>radarLimit);
 return `<svg class="radar" viewBox="0 0 200 200" aria-hidden="true">
   <defs>
     <linearGradient id="radarInk" x1="0%" y1="0%" x2="90%" y2="90%">
       <stop offset="0%" stop-color="#3de1ac" stop-opacity=".72"/>
       <stop offset="100%" stop-color="#00a5bb" stop-opacity=".32"/>
     </linearGradient>
     ${outside?`<clipPath id="radarInside"><polygon points="${ring(1)}"/></clipPath>
       <clipPath id="radarOutside"><path clip-rule="evenodd" d="M-100 -100H300V300H-100Z M${ring(1)}Z"/></clipPath>`:''}
   </defs>
   ${[1,2/3,1/3].map(r=>`<polygon class="ring" points="${ring(r)}"/>`).join('')}
   ${radarAxes.slice(0,3).map((_,i)=>`<path d="M${axis(i,radarRadius)} L${axis(i+3,radarRadius)}"/>`).join('')}
   <polygon class="shape" fill="url(#radarInk)" points="${shape}"${outside?' clip-path="url(#radarInside)"':''}/>
   ${outside?`<polygon class="shape over" points="${shape}" clip-path="url(#radarOutside)"/>`:''}
   ${points.map(([x,y],i)=>`<circle${stats[radarAxes[i]]>radarLimit?' class="over"':''} cx="${x}" cy="${y}" r="4.1"/>`).join('')}
 </svg>`;
}
function statPanel(p,expanded=false){
 const family=group(p),hasForms=family.length>1;
 // Reserve only the extra vertical space needed by HP and Speed. The hexagon stays the same size.
 const extra=k=>Math.max(0,p.stats[k]/radarLimit-1)*radarRadius/200;
 const rows=radarAxes.map(key=>{
   const value=p.stats[key],vertical=key==='hp'||key==='spe';
   const offset=vertical?100*extra(key):radarRadius*value/(4*radarLimit);
   return `<div class="statRow${value>radarLimit?' over':''}${!vertical&&value>165?' far':''}" data-stat="${key}" data-value="${value}" style="--offset:${offset.toFixed(3)}%">
     <dt>${t(key)}</dt><dd>${value}</dd>
   </div>`;
 }).join('');
 return `<details class="baseStats" data-stats="${p.id}"${expanded?' open':''}>
   <summary class="statsHeading"><strong>${t('statTitle')}</strong><small>0–${radarLimit}</small>
     <span class="statsTotal">${t('total')} <b data-bst="${p.bst}">${p.bst}</b></span>${icon('chevron-down')}
   </summary>
   ${hasForms?`<div class="statForms" role="group" aria-label="${t('statForm')}">${family.map(form=>`<button data-stats-form="${form.id}" aria-pressed="${form.id===p.id}">${title(form)}</button>`).join('')}</div>`:''}
   <div class="radarPanel" data-limit="${radarLimit}"><div class="radarField" style="--above:${extra('hp')};--below:${extra('spe')}">${statRadar(p.stats)}<dl class="statGrid">${rows}</dl></div></div>
 </details>`;
}
function detail(p,order){
 const entry=p;
 p=showForm(p);
 if(PB_LEGENDS[p.id]){
   const own=owned(p);
   const markButton=`<button class="legendMark" data-own="${p.id}" data-root="${p.id}" aria-pressed="${own}">${icon(own?'circle-check':'bookmark')}${own?t('collectedAlt'):t('markCollected')}</button>`;
   modal(idNo(p.id)+'　'+title(p),`${PBLooks.header(p,markButton)}${PBLegend.detail(p.id,{en:state.language==='en',classic:state.classic,afterRoute:statPanel(p)+PBLooks.skins(p)})}
    <p class="muted">${t('legendNoTrade')} ${state.classic?t('classicArtSource'):t('spriteColorsAreIllustrative')}</p>`);
   PBLooks.attach(p);entryHeading(entry,order);
   return;
 }
 const gs=group(p),rows=gs.filter(s=>fits(s,'all',0,'all')).flatMap(s=>routes()[s.id]);
 const places=maps.slice(1).filter(m=>rows.some(r=>r.m===m));
 const rowsHTML=places.map(m=>{
   const hits=rows.filter(r=>r.m===m);
   const levels=[...new Set(hits.map(r=>r.f))].sort();
   if(gs.length>1){
     const forms=gs.filter(s=>hits.some(r=>r.id===s.id)).map(s=>{
       const floors=hits.filter(r=>r.id===s.id).map(r=>`<small>${t('floorShort',r.f)}</small>`).join('');
       return `<span>${title(s)} ${floors}</span>`;
     }).join('');
     return `<button class="placeRow familyRow" data-map="${m}">${mapArt(m)}<b>${mapName(m)}</b><span class="placeForms">${forms}</span></button>`;
   }
   return `<button class="placeRow" data-map="${m}">${mapArt(m)}<b>${mapName(m)}</b><span>${levels.map(f=>`<small>${t('floorShort',f)}</small>`).join('')}</span></button>`;
 }).join('');
 const ownBtns=(state.classic?[p]:gs).map(s=>`<button class="ownBtn ${owned(s)?'yes':''}" data-own="${s.id}" data-root="${p.id}">${icon('check')}${gs.length>1&&!state.classic?title(s)+' · ':''}${owned(s)?t('collectedAlt'):t('markCollected')}${state.classic?'':' · '+priceText(s.price)}</button>`).join('');
 const classicFamily=state.classic&&gs.length>1?`<div class="familyArt">${gs.map(s=>`<div>${sprite(s.id,true)}<span>${title(s)}</span></div>`).join('')}</div>`:'';
 modal(idNo(p.id)+'　'+title(p)+(gs.length>1?t('familySuffix'):''),`${PBLooks.header(p)}
   <div class="encounterTop"><h3>${t('locations')}</h3>${gs.length===1||state.classic?ownBtns:''}</div>
   ${rowsHTML||'<p>'+t('noWildRouteForThis')+'</p>'}
   ${gs.length>1&&!state.classic?`<div class="ownBtns">${ownBtns}</div>`:''}
   <p class="muted">${state.classic?t('classicRecordsAreSharedBy'):t('onlySeenUncollectedNonLegendaryNonMythical')}</p>
   ${classicFamily}${statPanel(p)}${PBLooks.skins(p)}
   ${recruitment(p)}
   <p class="muted">${state.classic?t('classicArtSource'):t('spriteColorsAreIllustrative')}</p>`);
 PBLooks.attach(p);entryHeading(entry,order);
}
// Preview either collection in the dialog. Only selecting a map changes the main grid.
function hints(isClassic=state.classic){
 const grouped=isClassic||state.family,marks=isClassic?classic:normal;
 const results=maps.slice(1).map(m=>{
   const missing=new Set();
   for(const s of mons){
     if(marks.has(isClassic?s.family:s.id)||!available(s,m,0,'all',isClassic))continue;
     missing.add(grouped?s.family:s.id);
   }
   return {m,n:missing.size};
 }).sort((a,b)=>b.n-a.n);
 const mode=isClassic?'classic':'normal';
 modal(t('shinyRoutes'),`<div class="routeTabs" role="group" aria-label="${t('shinyRoutes')}">
   <button data-hunt="normal" aria-pressed="${!isClassic}">${icon('sparkles')}${t('shiny')}</button>
   <button data-hunt="classic" aria-pressed="${isClassic}">${icon('star')}${t('classic')}</button>
 </div>
 <section class="routeIntro ${mode}">
   <b>${t('routeTitle',results.length)} · ${t(grouped?'routeByFamily':'routeByForm')}</b>
   <p>${t(!marks.size?'routeEmpty':isClassic?'classicLead':'routeLead')}</p>
   <p class="muted">${t(isClassic?'classicScope':'routeScope')}</p>
   ${isClassic?`<details><summary>${t('classicHow')}</summary>
     <p>${t('classicChance')}</p><p>${t('classicCatch')}</p></details>`:''}
 </section><div class="routeList" data-mode="${mode}">${results.map(({m,n})=>`<button class="placeRow huntRoute" data-route="${m}">
 ${mapArt(m)}<b><em>${regionName(mapRegionOf(m))}</em>${mapName(m)}</b>
 <span>${n?t(grouped?'familyCount':'routeCount',n):t('routeDone')}${icon('chevron-right')}</span></button>`).join('')}</div>
 <p class="muted">${t('routeHelp')}</p>`);
}
function filters(){
 const price=[['all',t('anyCost')],...[...new Set(mons.map(p=>p.price).filter(Boolean))].sort((a,b)=>a-b).map(n=>[n,priceText(n)]),['none',priceText(null)]];
 const regions=['all',...new Set(mons.map(s=>String(s.gen)))];
 const choice=(key,value,label)=>`<label class="pick"><input type="radio" name="${key}" value="${value}" ${state[key]===value?'checked':''}><span>${label}</span></label>`;
 modal(t('filtersAlt'),`<div class="filters">
  <fieldset><legend>${t('dexRegion')}</legend><div class="regionChoices">${regions.map(n=>choice('region',n,regionName(n))).join('')}</div></fieldset>
  <fieldset><legend>${t('pokemonType')} <small>${t('bothTypes')}</small></legend>
   <div class="typeChoices">${choice('type','all',t('anyType'))}${Object.keys(typeNames).map(k=>choice('type',k,`<img alt="" src="${typeArt(k)}">${typeName(k)}`)).join('')}</div>
  </fieldset>
  <div class="filterPair">
    <label>${t('spawnMap')}<select id="f-map">${options(maps.filter(m=>m==='all'||zoneMatches(m)).map(m=>[m,m==='all'&&state.mapRegion!=='all'?t('regionMaps',regionName(state.mapRegion)):mapName(m)]),state.map)}</select></label>
    <label>${t('floor')}<select id="f-floor">${options(floorChoices(),state.floor)}</select></label>
  </div>
  ${state.classic?'<p>'+t('classicsAreTrackedByFamily')+'</p>':`<div class="filterPair"><label>${t('groupBy')}<select id="f-group">${options([[0,t('speciesAlt')],[1,t('byFamily')]],+state.family)}</select></label><label>${t('tradeCost')}<select id="f-price">${options(price,state.price)}</select></label></div>`}
  <div class="filterActions"><button data-action="reset">${t('reset')}</button><button data-action="apply">${t('apply')}</button></div></div>`);
}
const reset=()=>Object.assign(state,{map:'all',floor:0,price:'all',sort:'dex',reverse:false,type:'all',region:'all',quick:false,family:false,mapRegion:'all',missing:false,q:'',mine:false,limit:24});
function scrollMaps(){
 if(state.expanded)return;
 const el=$('maps').querySelector('.picked');
 if(el&&$('maps').scrollWidth>$('maps').clientWidth)$('maps').scrollTo({left:el.offsetLeft-$('maps').clientWidth/2+el.offsetWidth/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
function change(fn){
 if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.startViewTransition(fn);
 else fn();
}
function mark(id){
 const p=db.species[id],set=state.classic?classic:normal,key=state.classic?p.family:p.id;
 const kind=state.classic?'classic':'normal';
 if(set.has(key)){set.delete(key);captureOrder[kind].delete(key)}
 else{set.add(key);captureOrder[kind].add(key)}
 updatePositions();
 try{
   localStorage.setItem(markKey(kind),JSON.stringify([...set]));
   localStorage.setItem(historyKey,JSON.stringify({normal:[...captureOrder.normal],classic:[...captureOrder.classic]}));
 }catch{sessionOnly=true}
 PBSync.refresh();
 const oldBar=$('progress').querySelector('.track i'), start=oldBar?.style.width;
 progress();
 if(start&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const bar=$('progress').querySelector('.track i');
   bar.style.animation='none';
   bar.animate([{width:start},{width:bar.style.width}],{duration:260,easing:'ease-out'});
 }
 if(state.sort==='recent'){toolbar();cards();return}
 if(state.mine||state.missing){cards();return}
 const root=familyMode()?p.family:id;
 const markButton=document.querySelector('.card[data-id="'+root+'"]');
 if(markButton){
   const temp=document.createElement('template');
   temp.innerHTML=card(db.species[root],0);
   const replacement=temp.content.firstElementChild;
   replacement.style.animation='none';
   markButton.closest('.specimen').replaceWith(replacement);
   if(!sheet.open)replacement.querySelector('.card').focus({preventScroll:true});
 }
}
const actions={
 close(){sheet.close()},
 credits:showCredit,
 poster(){showGuide('poster')},
 sources(){sheet.close();PBSources.open()},
 home(){sheet.close();reset();render();scrollMaps();scrollTo({top:0,behavior:'smooth'})},
 allmaps(){
   state.expanded=!state.expanded;
   atlas();scrollMaps();
   document.querySelector('[data-action=allmaps]').focus({preventScroll:true});
 },
 info(){modal(t('quickGuide'),`<div class="info"><button class="infoLink posterLink" data-action="poster">${icon('book-open')}${t('poster')}${icon('chevron-right')}</button><h3>${t('findALocation')}</h3>
   <p>${t('chooseAMapAndFloor')}</p>
   <p>${t('sortGuide')}</p>
   <p>${t('dexGuide')}</p>
   <p class="muted">${t('recruitGuide')}</p>
   <button class="legendLaunch guideLegend" data-pbh-open="guide">${icon('star')}${t('legendTip')}${icon('chevron-right')}</button>
   <button class="infoLink" data-action="sources">${icon('layers')}${t('sourceView')}${icon('chevron-right')}</button>
   <h3>${t('routeGuide')}</h3>
   <p>${t('routeIntro')}</p>
   <button class="infoLink" data-action="route">${icon('route')}${t('shinyRoutes')}${icon('chevron-right')}</button>
   <h3>${t('trackProgress')}</h3>
   <p>${t('tapGuide')} ${t('quickStatus')}</p>
   <p class="muted">${t('recentInfo')}</p>
   <h3>${t('syncing')}</h3>
   <p>${t('syncInstructions')}</p>
   <p class="muted">${t('thisPreviewUsesATemporary')}</p>
   <button class="infoLink creditLink" data-action="credits">${icon('library')}${t('creditInfo')}${icon('chevron-right')}</button></div>`)},
 route:hints,filters,
 quick(){state.quick=!state.quick;toolbar();cards()},
 apply(){
   state.type=sheet.querySelector('[name=type]:checked').value;
   state.region=sheet.querySelector('[name=region]:checked').value;
   state.floor=+$('f-floor').value;state.map=$('f-map').value;
   if(!state.classic){state.family=!!+$('f-group').value;state.price=$('f-price').value}
   state.limit=24;sheet.close();atlas();scrollMaps();toolbar();cards();
 },
 reset(){sheet.close();reset();render();scrollMaps()},
 more:appendCards,
 prev(){ $('maps').scrollBy({left:-$('maps').clientWidth*.85,behavior:'smooth'}) },
 next(){ $('maps').scrollBy({left:$('maps').clientWidth*.85,behavior:'smooth'}) }
};
sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.close()});
$('lang').onchange=()=>change(()=>{
 state.language=$('lang').value;
 try{localStorage.setItem('pb-language',state.language)}catch{}
 const page=new URL(location.href);
 if(page.searchParams.has('lang')){
   page.searchParams.delete('lang');
   try{history.replaceState(history.state,'',page.href)}catch{}
 }
 render();scrollMaps();
});
smallScreen.addEventListener('change',()=>{state.quick=false;toolbar();cards()});
document.addEventListener('click',ev=>{
 if(!ev.target.closest('.sortPicker'))closeSort();
 const b=ev.target.closest('button'); if(!b)return;
 const d=b.dataset;
 if(d.sortKey){
   state.reverse=d.sortKey===state.sort?!state.reverse:false;
   state.sort=d.sortKey;state.limit=24;toolbar();cards();$('sort').focus({preventScroll:true});return;
 }
 if(d.themeChoice){
   applyTheme(d.themeChoice);
   try{localStorage.setItem('pb-theme',d.themeChoice)}catch{}
   return;
 }
 if(d.zone){
   state.mapRegion=d.zone;state.map='all';state.limit=24;
   atlas();$('maps').scrollLeft=0;toolbar();cards();
   $('place').querySelector('[data-zone="'+d.zone+'"]').focus({preventScroll:true});
   return;
 }
 if(d.action&&Object.hasOwn(actions,d.action))return actions[d.action]();
 if(d.evolution){
   const panel=b.closest('.pb-evolution');
   for(const item of panel.querySelectorAll('[data-evolution]'))item.setAttribute('aria-pressed',item===b);
   panel.querySelector('.pb-evo-body').innerHTML=evolutionNotes(db.species[d.evolution]);
   return;
 }
 if(d.dexStep){stepEntry(Number(d.dexStep),true);return}
 if(d.statsForm){
   const form=db.species[d.statsForm];
   b.closest('.baseStats').outerHTML=statPanel(form,true);
   PBLooks.change(form);
   sheet.querySelector('[data-stats-form][aria-pressed=true]').focus({preventScroll:true});
   return;
 }
 if(d.clear){if(d.clear==='sort')state.reverse=false;state[d.clear]=d.clear==='family'?false:d.clear==='sort'?'dex':'all';state.limit=24;toolbar();cards();return}
 if(d.own){const order=browse?.ids;mark(+d.own);detail(db.species[d.root],order);return}
 if(d.mark){
   const p=db.species[d.mark];
   if(!state.classic&&group(p).length>1)detail(p);
   else mark(p.id);
   return;
 }
 if(d.id){
   const p=db.species[d.id];
   if(state.quick&&(state.classic||group(p).length===1))mark(p.id);
   else detail(p);
   return;
 }
 if(d.toggle==='mine'||d.toggle==='missing'){
   const enabled=!state[d.toggle];
   state.mine=d.toggle==='mine'&&enabled;
   state.missing=d.toggle==='missing'&&enabled;
   state.limit=24;header();toolbar();cards();
   $('toolbar').querySelector('[data-toggle="'+d.toggle+'"]').focus({preventScroll:true});
   return;
 }
 if(d.hunt){
   if(b.getAttribute('aria-pressed')==='true')return;
   hints(d.hunt==='classic');
   sheet.querySelector('[data-hunt][aria-pressed=true]').focus({preventScroll:true});
   return;
 }
 if(d.variant){state.classic=d.variant==='classic';if(state.classic&&state.floor===4)state.floor=0;state.limit=24;progress();toolbar();cards();return}
 if(d.map||d.route){
   sheet.close();
   if(d.route){
     state.classic=b.closest('.routeList').dataset.mode==='classic';
     const family=state.family;
     const missing=targets().some(p=>group(p).some(s=>!owned(s)&&available(s,d.route,0)));
     reset();Object.assign(state,{missing,mine:!missing,family});header();progress();
   }
   state.map=d.map||d.route;
   if(state.map!=='all'&&!zoneMatches(state.map))state.mapRegion=mapRegionOf(state.map);
   state.limit=24;atlas();toolbar();cards();scrollMaps();
   if(d.route)$('atlas').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
});
PBLegend.configure({
 sprite:id=>sprite(id),scenery:mapArt,ball:'<img src="poke-ball.png" alt="">',
 onPick:id=>{detail(db.species[id],Object.keys(PB_LEGENDS).map(Number));sheet.scrollTop=0}
});
setArt();render();
const hasSyncFragment=location.hash.startsWith('#sync=');
PBSync.init({species:db.species,historyKey,get:()=>({normal,classic,recent:captureOrder}),
 replace(data){
   normal=new Set(data.normal);classic=new Set(data.classic);
   captureOrder=data.recent?{normal:new Set(data.recent.normal),classic:new Set(data.recent.classic)}:readOrder();
   updatePositions();
   render();
   if(sheet.open)sheet.close();
 },
 read(){this.replace({normal:readMarks('normal'),classic:readMarks('classic')})}
});
const query=new URLSearchParams(location.search),legend=Number(query.get('legend'));
if(query.has('sync')&&!query.get('sync')&&$('syncNotice').hidden)PBSync.open();
else if(query.get('view')==='routes')hints(query.get('variant')==='classic');
else if(db.species[Number(query.get('dex'))])detail(db.species[Number(query.get('dex'))]);
else if(PB_LEGENDS[legend])detail(db.species[legend]);
else if(query.has('legends'))PBLegend.open(query.get('legends'));
else if(!hasSyncFragment&&!query.has('sync'))firstWelcome();
