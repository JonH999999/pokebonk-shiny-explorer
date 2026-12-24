'use strict';
const $=id=>document.getElementById(id), html=document.documentElement, icon=n=>ICONS[n]||'';
const db=DEX, mons=Object.values(db.species), maps=['all',...Object.keys(db.maps)];
const state={en:new URLSearchParams(location.search).get('lang')==='en', map:'all',floor:0,classic:false,mapRegion:'all',expanded:false,missing:false,family:false,price:'all',type:'all',region:'all',quick:false,q:'',limit:24,mine:false};
const smallScreen=matchMedia('(max-width:768px)');
const compact=()=>smallScreen.matches;
function t(key, value='') {
 const entry=window.PB_TEXT[key];
 if(!entry)throw new Error('Missing translation '+key);
 return entry[state.en?1:0].replaceAll('{n}',String(value));
}
const familyMode=()=>state.family||state.classic;
const title=p=>state.en?p.en:p.name, mapName=m=>m==='all'?t('allMaps'):(state.en?db.mapEN:db.maps)[m];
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
let sessionOnly=false;
const owned=p=>state.classic?classic.has(p.family):normal.has(p.id);
const group=p=>familyMode()?groups[p.family]:[p];
const done=p=>group(p).every(owned);
const targets=()=>familyMode()?db.roster.map(p=>db.species[p.id]):mons;
const palette={3:.486,249:.36,145:.995,12:335/360,74:45/360,75:30/360,81:40/360,82:40/360,86:35/360,87:35/360,95:95/360,101:280/360,104:110/360,105:110/360,111:22/360,112:22/360,150:145/360,201:207/360,377:24/360,379:151/360};
function sprite(id,shiny=false){
 const classicArt=shiny&&state.classic;
 const image=classicArt?PB_CLASSIC[id]:db.species[id].art;
 if(!image)return `<span class="sprite missingArt">${idNo(id)}</span>`;
 const {x,y,w,h,fw=68,fh=56}=image;
 const shift=Math.round(360*(palette[id]??(.22+(id*.618034%1)*.56)));
 return `<span class="sprite${classicArt?' classicArt':''}"><img alt="" src="${image.src||'art/'+id+'.png'}" style="width:${100*fw/Math.max(w,h)}%;left:50%;top:50%;transform:translate(${-(x+w/2)*100/fw}%,${-(y+h/2)*100/fh}%);${shiny&&!classicArt?'filter:hue-rotate('+shift+'deg)':''}"></span>`;
}
const typeName=key=>state.en ? key[0].toUpperCase()+key.slice(1) : typeNames[key];
const regionName=n=>n==='all'?t('allRegions'):t('region'+n);
function typeTags(p){
 return p.types.map(key=>`<span class="type" style="--t:${colors[key]}"><img src="types/${key}.png" alt="">${typeName(key)}</span>`).join('');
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
function routes(){
 const key=String(state.classic);
 if(routeSets[key])return routeSets[key];
 const out=Object.fromEntries(mons.map(p=>[p.id,[]]));
 for(const m of maps.slice(1))for(const f of [1,2,3]){
   const pool=db.current[m][f];
   for(const id of new Set([...pool.regular,...(state.classic?[]:pool.configuredSpecial)])){
     out[id].push({id,m,f});
   }
 }
 return routeSets[key]=out;
}
function available(p,m=state.map,f=state.floor,region=state.mapRegion){
 const matches=key=>m==='all'?(region==='all'||mapRegionOf(key)===region):key===m;
 if(m==='all'&&!f&&region==='all')return true;
 const shrine=PB_LEGENDS[p.id]?.map;
 if(!state.classic&&shrine&&(!f||f===4)&&matches(shrine))return true;
 return routes()[p.id].some(r=>(!f||r.f===f)&&matches(r.m));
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
const selected=(m=state.map,f=state.floor)=>targets().filter(p=>match(p)&&group(p).some(s=>fits(s,m,f)));
const showForm=p=>group(p).find(s=>fits(s))||p;
const navItems=()=>[['home','sparkles',t('shinyDex')],['route','route',t('routes')],['mine','bookmark',t('collection')],['info','book-open',t('guide')]];
const navHTML=()=>navItems().map(([a,i,label])=>`<button data-action="${a}" class="${(state.mine?a==='mine':a==='home')?'active':''}">${icon(i)}${label}</button>`).join('');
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
window.addEventListener('storage',e=>{if(e.key==='pb-theme'||!e.key)applyTheme(['light','dark','system'].includes(e.newValue)?e.newValue:'light')});
function header(){
 html.lang=t('en');document.title='PokéBonk · '+t('shinyAtlas');
 $('nav').innerHTML=navHTML();
 $('syncOpen').querySelector('span').textContent=state.en?'Sync collection':'一键同步收藏';
 $('menu').innerHTML=icon('menu');$('menu').ariaLabel=t('menu');
 themeButtons();
 $('lang').innerHTML=icon('globe')+t('chinese');$('lang').ariaLabel=t('chineseAlt');
 $('season').innerHTML=`<span>${icon('sparkles')} ${t('season',db.season)}</span><i></i>${db.version}`;
 $('landscape-title').innerHTML=state.mine?t('myCollection'):t('atlasHeading');
 $('foot').innerHTML=`<b>PokéBonk · Jon</b><button data-action="poster">${icon('book-open')}${t('poster')}</button><button data-action="support">${icon('heart')}${t('support')}</button><span>${t('designPreviewSampleCollectionResets')}</span>`;
}
function progress(){
 const n=state.classic?classic.size:normal.size, max=state.classic?db.roster.length:mons.length;
 const pc=(n*100/max).toFixed(1);
 $('progress').innerHTML=`<div><strong>${t('collected')}</strong><span class="demo">${t(sessionOnly?'temporary':'demo')}</span><b>${n} <small>/ ${max}</small></b><span class="pct">${pc}%</span></div><div class="track"><i style="width:${pc}%"></i></div>`;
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
  <div class="pager"><button data-action="allmaps" aria-expanded="${state.expanded}" aria-controls="maps">${t(state.expanded?'collapse':'viewAll')}${icon('grid-2x2')}</button>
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
 if(state.type!=='all')chips.push(['type',typeName(state.type)]);
 if(state.region!=='all')chips.push(['region',regionName(state.region)]);
 if(!state.classic&&state.price!=='all')chips.push(['price',priceText(Number(state.price)||null)]);
 if(!state.classic&&state.family)chips.push(['family',t('byFamily')]);
 return chips.length?`<div class="chips">${chips.map(([key,name])=>`<button data-clear="${key}" aria-label="${t('clearOne')} ${name}">${key==='type'?`<img alt="" src="types/${state.type}.png">`:''}${name}${icon('x')}</button>`).join('')}</div>`:'';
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
   </div>${chips}${state.quick?`<p class="quickHint">${t('markHint')}</p>`:''}<div class="line"><h3 id="count" aria-live="polite"></h3><div class="toggles">${toggle('mine',t('ownedOnly'))}${toggle('missing',t('missingOnly'))}</div></div>`;
 $('count').before(legendLaunch());
 $('q').value=state.q;
 $('q').oninput=e=>{state.q=e.target.value;state.limit=24;cards()};
 $('floor').onchange=e=>{state.floor=+e.target.value;state.limit=24;cards()};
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
 const complete=done(p),gs=group(p),n=gs.filter(owned).length;
 const form=showForm(p),matching=gs.filter(s=>fits(s));
 const rates=[...new Set(matching.map(s=>s.price).filter(Boolean))].sort((a,b)=>a-b);
 const cost=rates.length?t('shards',rates.join('/')):priceText(null);
 const status=state.classic||gs.length===1?(complete?t('unmark'):t('markCollected')):t('viewFamily');
 const label=title(form)+(familyMode()&&gs.length>1?t('familySuffix'):'');
 return `<article class="specimen ${complete?'collected':''}" style="--t:${colors[form.types[0]]};--delay:${Math.min(i,8)*19}ms">
  <button class="card" data-id="${p.id}" data-collected="${complete}" title="${label}" aria-label="${idNo(form.id)} ${label} ${complete?t('collectedAlt'):''}">
    <span class="number">${idNo(form.id)}</span>
    <span class="miniStatus">${!state.classic&&gs.length>1?n+'/'+gs.length:icon('check')}</span>
    <span class="picture"><i class="glints">✦</i>${sprite(form.id,true)}</span>
    <span class="details"><b>${label}</b><span class="tags">${typeTags(form)}</span></span>
    <span class="where">${icon('map-pin')}${locationLabel(p)}</span>
    <span class="cost">${state.classic?icon('layers')+t('familyShared'):rates.length?'<img alt="" src="comet-shard.png">'+cost:cost}</span>
  </button>
  <button class="mark" data-mark="${p.id}" title="${status}" aria-label="${status}" aria-pressed="${complete}">${!state.classic&&gs.length>1?n+'/'+gs.length:icon('check')}</button>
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
function modal(heading,body){
 sheet.firstElementChild.innerHTML=`<div class="modalHead"><h2>${heading}</h2><button class="circle" id="close" aria-label="${t('close')}" data-action="close">${icon('x')}</button></div>${body}`;
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;
}
function detail(p){
 p=showForm(p);
 if(PB_LEGENDS[p.id]){
   const own=owned(p);
   modal(idNo(p.id)+'　'+title(p),`<div class="identity legendHero" style="--t:${colors[p.types[0]]}">${sprite(p.id,true)}<div>
      <div class="tags">${typeTags(p)}</div><p>${regionName(p.gen)} · ${t('legendType')}</p>
      <button class="legendMark" data-own="${p.id}" data-root="${p.id}" aria-pressed="${own}">${icon(own?'circle-check':'bookmark')}${own?t('collectedAlt'):t('markCollected')}</button>
    </div></div>${PBLegend.detail(p.id,{en:state.en,classic:state.classic})}
    <p class="muted">${t('legendNoTrade')} ${state.classic?t('classicArtSource'):t('spriteColorsAreIllustrative')}</p>`);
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
 modal(idNo(p.id)+'　'+title(p)+(gs.length>1?t('familySuffix'):''),`<div class="identity" style="--t:${colors[p.types[0]]}">${sprite(p.id,true)}<div><div class="tags">${typeTags(p)}</div><p>${regionName(p.gen)} · ${groups[p.family].map(title).join(' · ')}</p></div></div>
   ${classicFamily}<div class="ownBtns">${ownBtns}</div><p class="muted">${state.classic?t('classicRecordsAreSharedBy'):t('onlySeenUncollectedNonLegendaryNonMythical')}</p>
   <h3>${t('locations')}</h3>
   ${rowsHTML||'<p>'+t('noWildRouteForThis')+'</p>'}
   <p class="muted">${state.classic?t('classicArtSource'):t('spriteColorsAreIllustrative')}</p>`);
}
function hints(){
 const results=maps.slice(1).map(m=>({
   m,n:targets().filter(p=>group(p).some(s=>!owned(s)&&available(s,m,0))).length
 })).sort((a,b)=>b.n-a.n);
 const empty=!(state.classic?classic:normal).size;
 modal(t('shinyRoutes'),`<section class="routeIntro">
 <b>${state.classic?t('classic'):t('shiny')} · ${t('routeTitle',results.length)}</b>
 <p>${t(empty?'routeEmpty':'routeLead')}</p><p class="muted">${t('routeHelp')} ${state.classic?'':t('routeScope')}</p>
 </section><div class="routeList">${results.map(({m,n})=>`<button class="placeRow huntRoute" data-route="${m}">
 ${mapArt(m)}<b><em>${regionName(mapRegionOf(m))}</em>${mapName(m)}</b>
 <span>${n?t(familyMode()?'familyCount':'routeCount',n):t('routeDone')}${icon('chevron-right')}</span></button>`).join('')}</div>`);
}
function filters(){
 const price=[['all',t('anyCost')],...[...new Set(mons.map(p=>p.price).filter(Boolean))].sort((a,b)=>a-b).map(n=>[n,priceText(n)]),['none',priceText(null)]];
 const regions=['all',...new Set(mons.map(s=>String(s.gen)))];
 const choice=(key,value,label)=>`<label class="pick"><input type="radio" name="${key}" value="${value}" ${state[key]===value?'checked':''}><span>${label}</span></label>`;
 modal(t('filtersAlt'),`<div class="filters">
  <fieldset><legend>${t('dexRegion')}</legend><div class="regionChoices">${regions.map(n=>choice('region',n,regionName(n))).join('')}</div></fieldset>
  <fieldset><legend>${t('pokemonType')} <small>${t('bothTypes')}</small></legend>
   <div class="typeChoices">${choice('type','all',t('anyType'))}${Object.keys(typeNames).map(k=>choice('type',k,`<img alt="" src="types/${k}.png">${typeName(k)}`)).join('')}</div>
  </fieldset>
  <div class="filterPair">
    <label>${t('spawnMap')}<select id="f-map">${options(maps.filter(m=>m==='all'||zoneMatches(m)).map(m=>[m,m==='all'&&state.mapRegion!=='all'?t('regionMaps',regionName(state.mapRegion)):mapName(m)]),state.map)}</select></label>
    <label>${t('floor')}<select id="f-floor">${options(floorChoices(),state.floor)}</select></label>
  </div>
  ${state.classic?'<p>'+t('classicsAreTrackedByFamily')+'</p>':`<div class="filterPair"><label>${t('groupBy')}<select id="f-group">${options([[0,t('speciesAlt')],[1,t('byFamily')]],+state.family)}</select></label><label>${t('tradeCost')}<select id="f-price">${options(price,state.price)}</select></label></div>`}
  <div class="filterActions"><button data-action="reset">${t('reset')}</button><button data-action="apply">${t('apply')}</button></div></div>`);
}
const reset=()=>Object.assign(state,{map:'all',floor:0,price:'all',type:'all',region:'all',quick:false,family:false,mapRegion:'all',missing:false,q:'',mine:false,limit:24});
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
 if(set.has(key))set.delete(key);else set.add(key);
 try{localStorage.setItem(markKey(state.classic?'classic':'normal'),JSON.stringify([...set]))}catch{sessionOnly=true}
 PBSync.refresh();
 const oldBar=$('progress').querySelector('.track i'), start=oldBar?.style.width;
 progress();
 if(start&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const bar=$('progress').querySelector('.track i');
   bar.style.animation='none';
   bar.animate([{width:start},{width:bar.style.width}],{duration:260,easing:'ease-out'});
 }
 if(state.mine||state.missing){cards();return}
 const root=familyMode()?p.family:id;
 const markButton=document.querySelector('[data-mark="'+root+'"]');
 if(markButton){
   const temp=document.createElement('template');
   temp.innerHTML=card(db.species[root],0);
   const replacement=temp.content.firstElementChild;
   replacement.style.animation='none';
   markButton.closest('.specimen').replaceWith(replacement);
   if(!sheet.open)replacement.querySelector('.mark').focus({preventScroll:true});
 }
}
const actions={
 close(){sheet.close()},
 menu(){modal(t('menu'),`<div class="menuList">${navHTML()}<button data-action="sources">${icon('layers')}${t('sourceView')}</button><button data-action="poster">${icon('book-open')}${t('poster')}</button><button data-action="support">${icon('heart')}${t('support')}</button></div>`)},
 poster(){sheet.close();PBGuide.open('poster')},
 support(){sheet.close();PBGuide.open('support')},
 sources(){sheet.close();PBSources.open()},
 home(){sheet.close();reset();render();scrollMaps();scrollTo({top:0,behavior:'smooth'})},
 mine(){sheet.close();reset();state.mine=true;render();scrollMaps();scrollTo({top:0,behavior:'smooth'})},
 allmaps(){
   state.expanded=!state.expanded;
   atlas();scrollMaps();
   document.querySelector('[data-action=allmaps]').focus({preventScroll:true});
 },
 info(){modal(t('quickGuide'),`<div class="info"><h3>${t('findALocation')}</h3>
   <p>${t('chooseAMapAndFloor')}</p>
   <button class="legendLaunch guideLegend" data-pbh-open="guide">${icon('star')}${t('legendTip')}${icon('chevron-right')}</button>
   <button class="infoLink" data-action="sources">${icon('layers')}${t('sourceView')}${icon('chevron-right')}</button>
   <h3>${t('routeGuide')}</h3>
   <p>${t('routeIntro')}</p>
   <button class="infoLink" data-action="route">${icon('route')}${t('shinyRoutes')}${icon('chevron-right')}</button>
   <h3>${t('trackProgress')}</h3>
   <p>${t('tapGuide')} ${t('quickStatus')}</p>
   <h3>${t('syncing')}</h3>
   <p>${t('syncInstructions')}</p>
   <p class="muted">${t('thisPreviewUsesATemporary')}</p>
   <button class="infoLink" data-action="poster">${icon('book-open')}${t('poster')}${icon('chevron-right')}</button>
   <button class="infoLink" data-action="support">${icon('heart')}${t('support')}${icon('chevron-right')}</button></div>`)},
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
$('lang').onclick=()=>change(()=>{state.en=!state.en;render();scrollMaps()});
smallScreen.addEventListener('change',()=>{state.quick=false;toolbar();cards()});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button'); if(!b)return;
 const d=b.dataset;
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
 if(d.clear){state[d.clear]=d.clear==='family'?false:'all';state.limit=24;toolbar();cards();return}
 if(d.own){mark(+d.own);detail(db.species[d.root]);return}
 if(d.mark){
   const p=db.species[d.mark];
   if(!state.classic&&group(p).length>1)detail(p);
   else mark(p.id);
   return;
 }
 if(d.id){
   const p=db.species[d.id];
   if(compact()&&state.quick&&(state.classic||group(p).length===1))mark(p.id);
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
 if(d.variant){state.classic=d.variant==='classic';if(state.classic&&state.floor===4)state.floor=0;state.limit=24;progress();toolbar();cards();return}
 if(d.map||d.route){
   sheet.close();
   if(d.route){
     const family=state.family;
     const missing=targets().some(p=>group(p).some(s=>!owned(s)&&available(s,d.route,0)));
     reset();Object.assign(state,{missing,mine:!missing,family});header();
   }
   state.map=d.map||d.route;
   if(state.map!=='all'&&!zoneMatches(state.map))state.mapRegion=mapRegionOf(state.map);
   state.limit=24;atlas();toolbar();cards();scrollMaps();
   if(d.route)$('atlas').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
});
PBLegend.configure({
 sprite:id=>sprite(id),scenery:mapArt,ball:'<img src="poke-ball.png" alt="">',
 onPick:id=>{detail(db.species[id]);sheet.scrollTop=0}
});
setArt();render();
PBSync.init({species:db.species,get:()=>({normal,classic}),
 replace(data){
   normal=new Set(data.normal);classic=new Set(data.classic);
   render();
   if(sheet.open)sheet.close();
 },
 read(){this.replace({normal:readMarks('normal'),classic:readMarks('classic')})}
});
const query=new URLSearchParams(location.search),legend=Number(query.get('legend'));
if(query.has('sync')&&!query.get('sync')&&$('syncNotice').hidden)PBSync.open();
else if(query.get('view')==='routes')hints();
else if(PB_LEGENDS[legend])detail(db.species[legend]);
else if(query.has('legends'))PBLegend.open(query.get('legends'));
