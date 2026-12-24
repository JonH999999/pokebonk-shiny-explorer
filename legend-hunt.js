(function(){
'use strict';
// One shared view for the standalone atlas and both preview themes. All local, no network access.
const dex=window.PB_LEGENDS, ids=Object.keys(dex).map(Number);
const config={}, key="pb-legend-hunt-v1", own=(a,k)=>Object.prototype.hasOwnProperty.call(a,k);
const regionNames=[['关都','Kanto'],['城都','Johto'],['丰缘','Hoenn']];
const stage=n=>n<152?0:n<252?1:2;
const firstRate=m=>m>=45?100:3+2.5*Math.max(0,m-12);
const spanish=()=>document.documentElement.lang==='es';
const translate=en=>(zh,english,es)=>spanish()?es:en?english:zh;
const pct=n=>spanish()?n.toLocaleString('es-ES',{maximumFractionDigits:3})+' %':`${+n.toFixed(3)}%`;
const named=(id,en)=>dex[id][spanish()?'nameES':en?'nameEN':'name'];
const locationOf=(id,en)=>dex[id][spanish()?'placeES':en?'placeEN':'place'];
const valid=m=>Number.isSafeInteger(m)&&m>=0&&m<=1000000;
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const language=()=>document.documentElement.lang.startsWith('en');
const star='<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="m12 1 3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/></svg>';
const chevron='<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="m7 4 6 6-6 6"/></svg>';
function takeRecord(v){
 if(!obj(v)||!obj(v.m)||!(v.have===null||Array.isArray(v.have)&&v.have.every(i=>ids.includes(i))))return null;
 const m={};
 for(const id of ids)if(own(v.m,id)&&valid(v.m[id]))m[id]=v.m[id];
 if(!Object.keys(m).length)return null;
 return {m,have:v.have===null?null:ids.filter(i=>v.have.includes(i))};
}
function restore(){
 try{return takeRecord(JSON.parse(localStorage.getItem(key)))}catch{return null}
}
let record=restore(),draft=null,dialog,tab='list',isEn=false,warning='';
function parseReport(text){
 if(!text||text.length>4000000)throw Error('size');
 const json=JSON.parse(text.trim().replace(/^\uFEFF/,''));
 const raw=json?.profile??json;
 if(!obj(raw)||!obj(raw.hunt))throw Error('hunt');
 const m={};
 for(const id of ids){
   if(!own(raw.hunt,id))continue;
   const item=raw.hunt[id];
   if(!obj(item)||!valid(item.m))throw Error('shape');
   m[id]=item.m;
 }
 if(!Object.keys(m).length)throw Error('hunt');
 let have=null;
 if(own(raw,'shinies')){
   if(!Array.isArray(raw.shinies)||!raw.shinies.every(i=>Number.isSafeInteger(i)&&i>0))throw Error('shape');
   have=ids.filter(i=>raw.shinies.includes(i));
 }
 return {m,have}; // Never persist the profile, name, seed, request headers, or unrelated collection IDs.
}
function stat(id,en){
 const s=record, m=s?.m[id], l=translate(en);
 if(s?.have?.includes(id))return {label:l('已拥有','Already owned','Ya lo tienes'),rate:pct(3/s.have.length),kind:'repeat'};
 if(!valid(m))return {label:l('暂无记录','No record','Sin datos'),kind:'none'};
 if(!s.have)return {label:l('收藏状态未知','Ownership unknown','Colección desconocida'),kind:'unknown',m};
 return {label:l('累计未中','Recorded misses','Fallos acumulados'),kind:'first',m,rate:pct(firstRate(m))};
}
const meter=m=>`<div class="pbh-meter" aria-hidden="true"><i style="width:${Math.min(m,45)*100/45}%"></i><span></span></div>`;
function progress(id,en){
 const l=translate(en), v=stat(id,en), n=record?.have?.length;
 let text='',label='',bar='';
 if(v.kind==='first'){
   label=`${v.label} <b>${v.m}</b> / 45`;
   bar=meter(v.m);
   text=v.m>=45?l('已达保底。下次符合条件的判定必为异色，还要遇到并捕获它。','Guaranteed Shiny on the next eligible check. You still need to find and catch it.','Ya tienes la garantía. En la próxima comprobación válida saldrá variocolor. Aún tendrás que encontrarlo y capturarlo.'):
   l('按当前未中记录计算。游戏可能已留住一次命中，单靠次数无法确认。','Based on misses. The count alone cannot tell if a successful roll is already waiting.','Probabilidad según los intentos fallidos. El contador no indica si el juego ya te ha reservado un encuentro variocolor.');
 }else if(v.kind==='repeat'){
   label=l('已拥有 · 重复判定率','Owned · Repeat rate','Ya lo tienes · Probabilidad de repetir');
   text=l(`已集齐其中 ${n} 种，重复率为 3% ÷ ${n}，不再累计首只保底。`,`You own ${n} distinct species. Repeat rate is 3% ÷ ${n}, without the first-copy guarantee.`,`Tienes ${n} de estas especies. La probabilidad de repetir es del 3 % ÷ ${n}. La garantía solo se aplica al primero de cada especie.`);
 }else if(v.kind==='unknown'){
   label=l(`未中记录 ${v.m} 次`,`Miss counter ${v.m}`,`Intentos fallidos · ${v.m}`);
   text=l('缺少普通异色名单，暂时不能判断该用首只还是重复概率。','Shiny list missing. First-copy and repeat odds cannot be distinguished.','Falta tu lista de variocolor. No podemos saber si sería el primero o uno repetido.');
 }else{
   label=record?l('这只暂无计数','No count for this Pokémon','Sin datos para este Pokémon'):l('我的保底进度','My progress','Mi progreso');
   text=record?l('这份记录没有它的有效计数，暂时无法估算。','This import has no valid counter for this species.','El registro no contiene un contador válido para esta especie.'):l('导入后可查看这只的未中次数和对应概率。','Import a record to see this species’ counter and odds.','Importa tus datos para consultar los intentos fallidos y la probabilidad de esta especie.');
 }
 return `<div class="pbh-progress"><div class="pbh-flex"><span>${label}</span>${v.rate?`<strong>${v.rate}</strong>`:''}</div>${bar}<div class="pbh-hint">${text}</div>
 <div class="pbh-flex pbh-links"><button type="button" data-pbh-open="import">${record?l('管理进度','Manage data','Gestionar datos'):l('导入我的进度','Import progress','Importar progreso')}${chevron}</button><button type="button" data-pbh-open="list">${l('全部 21 只','All 21','Ver los 21')}${chevron}</button></div></div>`;
}
function lesson(en,compact=false){
 const l=translate(en);
 const qa=[
  [l('换地图也能攒吗？','Do I have to stay on one map?','¿Puedo cambiar de mapa?'),l('能。刷青翠森林时，闪电鸟和烈空坐也能一起攒。每只单独记，抓到其中一只不会清掉其他神兽的进度。','Switch freely. A Viridian Forest run can advance both Zapdos and Rayquaza. Catching one leaves the other counters intact.','Sí. En el Bosque Verde puedes avanzar a la vez con Zapdos y Rayquaza. Cada uno lleva su propio contador. Capturar uno no reinicia los demás.')],
  [l('这次没抓住，机会还在吗？','What if it gets away?','¿Qué pasa si se me escapa?'),l('还没收集的异色如果已判中，漏抓后机会会保留到后续对局。同一局里每只最多用一次机会，别指望再碰到它还能闪。','A successful first-copy roll is held for a later run if you miss the catch. Each species can use its roll only once per run.','Si todavía no tienes ese variocolor y no lo capturas, el juego te guarda la oportunidad para otra partida. Cada especie solo puede aprovecharla una vez por partida.')],
  [l('已经有了，为什么很少再碰到？','Why are duplicates rare?','¿Por qué cuesta tanto que vuelva a salir?'),l('已拥有的神兽不再攒首只保底。每只重复判定率为 3% ÷ 已有的不同神兽异色数。比如有 6 种，每只就是 0.5%。','Owned species no longer build pity. Divide 3% by the number of distinct Shinies you own from this list. With six, each has a 0.5% repeat rate.','Cuando ya lo tienes, la garantía deja de acumularse. Divide el 3 % entre las especies de esta lista que ya tienes en variocolor. Si tienes seis, la probabilidad de repetir cada una es del 0,5 %.')]
 ];
 return `<div class="pbh-lesson">
 <div class="pbh-kicker">${star}${l('首只普通异色','First Shiny of each species','El primer variocolor de cada especie')}</div>
 <div class="pbh-intro">${l('初始 3%，累计未中超过 12 次后，每多一次加 2.5 个百分点。累计 45 次未中，下一次符合条件的判定必出异色。','Starts at 3%. Each miss beyond 12 adds 2.5 percentage points. At 45 misses, the next eligible check is guaranteed Shiny.','Empiezas con un 3 %. A partir del intento fallido número 13, cada fallo suma 2,5 puntos porcentuales. Tras 45 fallos, la siguiente comprobación válida garantiza un variocolor.')}</div>
 <div class="pbh-note">${l('保底只管遇到时闪不闪，不保证第 45 局就能遇到或抓到它。','The guarantee affects color. It does not schedule an encounter or a catch on run 45.','La garantía solo determina el color. No asegura que lo encuentres ni que lo captures en la partida 45.')}</div>
 <div class="pbh-award"><b>${l('什么样的对局才算？','Which runs count?','¿Qué partidas cuentan?')}</b><span>${l('单人经典模式，局内满 5 分钟，至少通过 1 层，结算时计入排名。无需打通整张地图。','Play solo Classic for at least 5 minutes, clear at least one floor and finish with a ranked result. No full clear required.','Juega en modo Clásico en solitario durante al menos 5 minutos, supera un piso y termina con un resultado que cuente para la clasificación. No hace falta completar el mapa.')}</span></div>
 ${compact?'':`<div class="pbh-trial"><div class="pbh-flex"><label for="pbh-range">${l('拖动试算','Try a count','Simular')} · <span data-pbh-value>13</span> ${l('次未中','misses','fallos')}</label><output for="pbh-range">${pct(firstRate(13))}</output></div>
 <input id="pbh-range" type="range" min="0" max="45" step="1" value="13">
 <div class="pbh-flex pbh-ticks">${[0,12,30,45].map(m=>`<span>${m} · ${pct(firstRate(m))}</span>`).join('')}</div></div>`}
 <div class="pbh-questions">${qa.map(([q,a])=>`<div><b>${q}</b><span>${a}</span></div>`).join('')}</div>
 ${compact?`<button class="pbh-link" data-pbh-open="guide">${l('试算未中次数与概率','Try the odds calculator','Calcular la probabilidad')}${chevron}</button>`:''}</div>`;
}
function detail(id,{en=false,classic=false,afterRoute=''}={}){
 id=Number(id);
 const p=dex[id]; if(!p)return '';
 const l=translate(en), place=locationOf(id,en);
 const route=id===150?l('第 2、3 层还可能触发超梦首领战。需满足招募条件，或已入盟且异色判定命中。本局已打过这场就不会再触发。','An extra Mewtwo boss fight can appear on floors 2 or 3 if it is recruitable or already in your League with a Shiny roll waiting. Once per run.','Mewtwo también puede aparecer como jefe en el piso 2 o 3 si cumples los requisitos para reclutarlo o si ya está en tu Liga y le toca salir variocolor. Solo puede ocurrir una vez por partida.'):
 l('未入盟时，完成下方条件就有机会在冒险中遇到它。已入盟后，异色判定命中时可再出现。特殊遭遇不限地图，多只候选时不一定轮到它。','Complete the requirements below to enter the encounter pool. After recruitment it can return on a successful Shiny check. Other candidates may appear instead, on any map.','Cumple los requisitos de abajo para que pueda aparecer durante la aventura. Si ya está en tu Liga, puede volver cuando le toque salir variocolor. Estos encuentros pueden darse en cualquier mapa. Si hay varios candidatos, puede salir otro.');
 return `<section class="pbh pbh-entry" data-pbh-entry="${id}" lang="${l('zh-CN','en','es')}">
 ${classic?`<div class="pbh-note">${l('传说和幻之不进入经典异色野生池。以下是普通异色的获取方式，保底也仅限普通异色。','Legendary and Mythical Pokémon are outside the Classic wild pool. These routes and odds apply to regular Shinies only.','Los Pokémon legendarios y singulares no aparecen como variocolor clásicos en estado salvaje. Las rutas y la garantía que ves aquí solo se aplican al variocolor normal.')}</div>`:''}
 <div class="pbh-title"><span>${l('怎么遇到','Where to find it','Dónde encontrarlo')}</span><button class="pbh-link" data-pbh-open="list">${l('神兽图鉴','Legendary Dex','Legendarios')}${chevron}</button></div>
 ${place?`<div class="pbh-place">${config.scenery?.(p.map)||star}<div><b>${place}</b><small>${l('第 4 层圣域 · 固定首领','Floor 4 sanctuary · Fixed boss','Santuario del piso 4 · Jefe fijo')}</small></div></div>`:''}
 <div class="pbh-path"><b>${id===150?l('额外首领战','Extra boss','Jefe adicional'):place?l('特殊遭遇','Special encounter','Encuentro especial'):l('联盟特殊遭遇 · 无固定圣域','League encounter · No fixed sanctuary','Encuentro de la Liga · Sin santuario fijo')}</b>${route}</div>
 <div class="pbh-ball">${config.ball||star}<span>${place?l('遇到异色首领，打倒后先靠近投球再进传送门。','Defeat the Shiny boss, then throw a ball before taking the portal.','Derrota al jefe variocolor, acércate y lanza una Poké Ball antes de entrar en el portal.'):l('先削弱，再靠近投球。','Weaken it, get close and throw a ball.','Debilítalo, acércate y lanza una Poké Ball.')} ${l('入盟不等于收下异色。','Recruitment alone does not register the Shiny.','Reclutarlo en la Liga no cuenta como captura del variocolor.')}</span></div>
 ${afterRoute}
 <div class="pbh-title">${l('本体招募条件','League recruitment','Requisitos para entrar en tu Liga')}</div>
 <ol class="pbh-goals">${p[l('zh','en','es')].map((goal,i)=>`<li><span>${i+1}</span>${goal}</li>`).join('')}</ol>
 ${place?`<div class="pbh-hint">${l('这些条件用于招募本体，不是挑战圣域的门槛。','These requirements are for recruitment, not for reaching the sanctuary.','Estos requisitos sirven para reclutar al Pokémon. Puedes ir al santuario sin cumplirlos.')}</div>`:''}
 <div class="pbh-title">${l('普通异色保底','Shiny guarantee','Garantía de variocolor normal')}</div>
 <div data-pbh-stat="${id}">${progress(id,en)}</div>
 ${lesson(en,true)}
 </section>`;
}
function roster(en){
 const l=translate(en);
 return `<div class="pbh-caption">${l('点一只查路线和招募条件。13 只有固定圣域，另 8 只靠特殊遭遇。','Tap a Pokémon for routes and recruitment. 13 have a fixed sanctuary, 8 rely on special encounters.','Elige un Pokémon para ver dónde encontrarlo y cómo reclutarlo. Hay 13 con santuario fijo y otros 8 que solo aparecen en encuentros especiales.')}</div>`+
 regionNames.map((r,i)=>`<div class="pbh-group">${r[Number(en||spanish())]} <span>${ids.filter(id=>stage(id)===i).length}</span></div><div class="pbh-grid">${ids.filter(id=>stage(id)===i).map(id=>{
  const v=stat(id,en), m=locationOf(id,en);
  const status=v.kind==='first'?`${v.m}/45 · ${v.rate}`:v.kind==='repeat'?l('已拥有','Owned','Ya lo tienes'):v.label;
  return `<button class="pbh-pick" data-pbh-pick="${id}">${config.sprite?.(id)||`<i>#${id}</i>`}<span><b>${named(id,en)}</b><small>${m?l('4 层 · ','F4 · ','P4 · ')+m:l('联盟特殊遭遇','League encounter','Encuentro de la Liga')}</small>${record?`<small class="pbh-result">${status}</small>`:''}</span>${chevron}</button>`;
 }).join('')}</div>`).join('');
}
function importView(){
 const l=translate(isEn);

 return `<div class="pbh-import">
 ${record?`<div class="pbh-progress"><b>${l('当前记录','Current data','Datos actuales')}</b><div>${summary(record)}</div>
 <div class="pbh-flex pbh-links"><button data-pbh-open="list">${l('查看逐只进度','See all counters','Ver contadores')}${chevron}</button><button id="pbh-reset">${l('清除记录','Clear data','Borrar datos')}</button></div></div>`:''}
 <div class="pbh-title">${l('导入神兽进度','Import progress','Importar progreso de legendarios')}</div>
 <div>${l('只在当前浏览器解析。确认后仅保留神兽未中次数与已拥有的神兽编号，不上传，不改手动收藏。换账号或更新时，重新导入即可。','Processed in this browser only. Save just the counters and owned IDs for these 21 species. No uploads or changes to manual marks. Reimport to update or switch accounts.','Los datos se procesan en este navegador. Al confirmar, solo se guardan los intentos fallidos y los números de los legendarios que ya tienes en variocolor. Nada se sube a internet ni se cambian tus marcas. Vuelve a importar para actualizar o cambiar de cuenta.')}</div>
 <details><summary>${l('在电脑上怎么找到记录？','Where do I find the data on desktop?','¿Dónde encuentro los datos en el ordenador?')}</summary>
 <ol><li>${l('登录游戏，停在大厅。按 F12 打开 Network（网络），选 Fetch/XHR，筛选 profile 后刷新游戏。','Sign in and stay in the lobby. Press F12, open Network, choose Fetch/XHR, filter for profile and reload the game.','Inicia sesión y quédate en el menú principal. Pulsa F12, abre Red (Network), selecciona Fetch/XHR, filtra por profile y recarga el juego.')}</li>
 <li>${l('右键成功加载的 profile，选择 Copy → Copy response（复制响应）。只粘贴在本地导入框，不要发给别人。','Right-click the successful profile entry and select Copy → Copy response. Paste only into this local importer. Never share the response.','Haz clic derecho en la entrada profile que se haya cargado correctamente y elige Copiar → Copiar respuesta. Pega los datos solo en este cuadro. No compartas la respuesta.')}</li>
 <li>${l('只需要 hunt 和 shinies 两项。不要复制请求头、登录凭证或网络日志。','Only hunt and shinies are used. Never copy headers, credentials or a network log.','Solo se usan hunt y shinies. No copies cabeceras, credenciales ni registros de red.')}</li></ol></details>
 <textarea id="pbh-text" autocomplete="off" spellcheck="false" autocorrect="off" autocapitalize="off" aria-label="${l('粘贴进度','Paste progress','Pega tu progreso')}" placeholder="${l('粘贴含保底计数的游戏记录，收藏短码不含进度','Paste game data with counters. Collection codes have no counters.','Pega los datos del juego con los contadores. El código de colección no los incluye.')}"></textarea>
 <div class="pbh-flex pbh-inputs"><button id="pbh-parse">${l('粘贴并检查','Paste and check','Pegar y comprobar')}</button></div>
 <div id="pbh-verdict" role="status" aria-live="polite">${warning}</div>
 <div class="pbh-hint">${l('只认游戏记录。没有计数就显示未知，不根据勾选或游玩局数猜进度。显示的是未中次数对应的概率，无法据此预知哪局会出闪。','Missing counters stay unknown. Manual marks and games played are not used. Odds reflect the recorded count, not a prediction.','Si falta un contador, queda sin datos. No se estima a partir de tus marcas ni de las partidas jugadas. La probabilidad se basa en los fallos registrados y no predice cuándo saldrá variocolor.')}</div></div>`;
}
function draw(which,focus){
 if(!dialog){
  dialog=document.createElement('dialog');
  dialog.className='pbh pbh-dialog';dialog.setAttribute('aria-labelledby','pbh-heading');
  document.body.append(dialog);
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{draft=null;dialog.replaceChildren()});
  dialog.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation()});
 }
 isEn=language();const l=translate(isEn);
 const panes={list:l('全部 21 只','All 21','Ver los 21'),guide:l('保底机制','Guarantee','Garantía'),import:l('我的进度','My progress','Mi progreso')};
 tab=own(panes,which)?which:'list';
 draft=null;
 dialog.innerHTML=`<div class="pbh-shell"><div class="pbh-top"><div class="pbh-flex"><h2 id="pbh-heading">${star}${l('神兽刷闪指南','Legendary Shiny guide','Legendarios variocolor')}</h2><button id="pbh-x" aria-label="${l('关闭','Close','Cerrar')}">×</button></div>
 <div class="pbh-tabs">${Object.entries(panes).map(([k,v])=>`<button aria-pressed="${tab===k&&!focus}" data-pbh-open="${k}">${v}</button>`).join('')}</div></div>
 <div class="pbh-body">${focus?`<div class="pbh-title">#${focus} ${named(focus,isEn)}</div>`+detail(focus,{en:isEn}):tab==='list'?roster(isEn):tab==='guide'?lesson(isEn):importView()}</div></div>`;
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
 dialog.querySelector('#pbh-x').onclick=()=>dialog.close();
 if(tab==='guide'){
  const slider=dialog.querySelector('#pbh-range');
  slider.oninput=()=>{
   dialog.querySelector('[data-pbh-value]').textContent=slider.value;
   dialog.querySelector('output').textContent=pct(firstRate(+slider.value));
  };
 }
 if(tab!=='import')return;
 const text=dialog.querySelector('#pbh-text'),verdict=dialog.querySelector('#pbh-verdict');
 let revision=0;
 function resetDraft(){revision++;draft=null;verdict.replaceChildren()}
 function check(str){
   text.value='';resetDraft();
   try{
    const proposal=parseReport(str);
    draft=proposal;
    verdict.innerHTML=`<div class="pbh-progress"><b>${l('核对后保存','Review before saving','Revisa los datos antes de guardar')}</b><div>${summary(proposal)}</div><div class="pbh-hint">${l('确认后替换之前导入的神兽进度。','Saving replaces the previous import.','Al guardar se sustituirá el progreso de legendarios que importaste antes.')}</div><button id="pbh-save">${l('确认保存','Save progress','Guardar progreso')}</button></div>`;
    verdict.querySelector('#pbh-save').onclick=()=>{if(draft===proposal)save(proposal)};
   }catch(e){
    verdict.textContent=e.message==='hunt'?l('未找到有效的神兽计数。请检查是否包含 hunt，原记录未改动。','No usable hunt counters found. Your saved data is unchanged.','No se encontraron contadores válidos. Comprueba que los datos incluyan hunt. Tus datos guardados siguen intactos.'):l('无法读取。请检查记录格式和计数，使用 4 MB 以内的 JSON。原记录未改动。','Invalid format or counters. Paste data under 4 MB. Saved data is unchanged.','Comprueba el formato y los contadores. Pega datos JSON de hasta 4 MB. Tus datos guardados siguen intactos.');
   }
 }
 text.oninput=resetDraft;
 text.onpaste=e=>{if(e.clipboardData){e.preventDefault();check(e.clipboardData.getData('text/plain'))}};
 dialog.querySelector('#pbh-parse').onclick=async()=>{
  if(text.value.trim())return check(text.value);
  resetDraft();
  const id=revision;
  try{
   const data=await navigator.clipboard.readText();
   if(id===revision&&text.isConnected&&dialog.open)check(data);
  }catch{
   if(id!==revision||!text.isConnected||!dialog.open)return;
   verdict.textContent=l('请在框内手动粘贴游戏记录。','Paste the game data into the field.','Pega los datos del juego en el cuadro.');
   text.focus();
  }
 };
 const reset=dialog.querySelector('#pbh-reset');
 if(reset)reset.onclick=()=>{if(confirm(l('仅清除本机神兽进度？手动收藏会保留。','Clear local counters? Manual marks will stay.','¿Borrar el progreso de legendarios de este dispositivo? Se conservarán las marcas manuales.')))save(null)};
}
function summary(s){
 const count=Object.keys(s.m).length;
 const l=translate(isEn);
 return l(`${count} 只带计数`,`Counters for ${count} species`,`Contadores · ${count}`)+
   ' · '+(s.have?l(`已拥有 ${s.have.length} 种`,`Owned ${s.have.length}`,`En tu colección · ${s.have.length}`):l('缺少普通异色名单','Shiny list missing','Falta la lista de variocolor'));
}
function save(data){
 record=data;warning='';
 try{if(record)localStorage.setItem(key,JSON.stringify(record));else localStorage.removeItem(key)}
 catch{warning=translate(isEn)('浏览器未允许本地存储，本次改动只对当前页面有效。','Local storage unavailable. Changes apply to this page only.','El navegador no permite guardar los datos. Los cambios solo se aplican a esta página.')}
 document.querySelectorAll('[data-pbh-stat]').forEach(el=>{el.innerHTML=progress(+el.dataset.pbhStat,language())});
 window.dispatchEvent(new Event('pbh-change'));
 draw(record&&!warning?'list':'import');
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-pbh-open],[data-pbh-pick]');if(!btn)return;
 e.preventDefault();
 const id=+btn.dataset.pbhPick;
 if(id&&dex[id]){
   if(config.onPick){dialog.close();config.onPick(id)}
   else draw('list',id);
 }else draw(btn.dataset.pbhOpen);
});
function reload(){
 record=restore();
 document.querySelectorAll('[data-pbh-stat]').forEach(el=>{el.innerHTML=progress(+el.dataset.pbhStat,language())});
 if(dialog?.open)draw(tab);
}
window.PBLegend=Object.freeze({detail,configure:opts=>Object.assign(config,opts),open:draw,parseReport,storageKey:key,reload});
})();
