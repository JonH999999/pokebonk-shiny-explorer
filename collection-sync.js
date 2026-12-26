(function(){
'use strict';
const core=window.PBSyncCore;
const $=id=>document.getElementById(id);
const t=(zh,en,es)=>document.documentElement.lang==='es'?es:document.documentElement.lang.startsWith('en')?en:zh;
const esFamilies=n=>n===1?'1 familia':n+' familias';
const esClassic=n=>n===1?'1 clásico':n+' clásicos';
const esNormal=n=>n===1?'1 variocolor':n+' variocolores';
const key=k=>'pb-exclude-owned-'+k;
const cols=['normal','classic'],order=(a,b)=>a-b;
const sort=seq=>[...new Set(seq)].sort(order);
const local=location.protocol==='file:';
const loopback=location.hostname==='127.0.0.1'||location.hostname==='localhost'||location.hostname==='[::1]';
const target=core.getTargetUrl();
const directQR=!local&&!loopback;
const shortcut=/Mac|iPad|iPhone/.test(navigator.platform)?'⌘ V':'Ctrl + V';
const icons={
 paste:'<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1" fill="currentColor"/><path d="M9 13l2 2 4-4"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M5 16H4a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2h10a1 1 0 0 1 1 1v1"/>',
 phone:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
 grip:'<path stroke-width="3" stroke-linecap="round" d="M8 5h.01M16 5h.01M8 12h.01M16 12h.01M8 19h.01M16 19h.01"/>',
 down:'<path d="m6 9 6 6 6-6"/>'
};
const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
let adapter,screen,undoState=null,notice,epoch=0;
const families=a=>sort(a.map(n=>adapter.species[n]?.family||n));
function present(){
 const x=adapter.get();
 return {normal:sort(x.normal),classic:sort(x.classic),
   recent:{normal:[...x.recent.normal],classic:[...x.recent.classic]}};
}
function importOrder(parsed,before,next){
 const result={};
 for(const kind of cols){
   const list=parsed.recent?.[kind];
   if(list){
     // The game records the first catch of each form. A Classic family has one unlock.
     result[kind]=[...new Set(list.map(id=>kind==='classic'?adapter.species[id].family:id))];
   }else{
     // Older codes contain only membership. Keep confirmed history for an unchanged list.
     result[kind]=JSON.stringify(before[kind])===JSON.stringify(next[kind])?before.recent[kind]:[];
   }
 }
 return result;
}
function showNotice(message,canUndo=false){
 notice.hidden=false;
 notice.innerHTML='<span role="status"></span>'+(canUndo?`<button id="syncUndo">${t('撤销本次导入','Undo import','Deshacer')}</button>`:'')+`<button type="button" aria-label="${t('关闭','Close','Cerrar')}" id="syncDismiss">×</button>`;
 notice.firstChild.textContent=message;
 if(canUndo)$('syncUndo').onclick=undo;
 $('syncDismiss').onclick=()=>{notice.hidden=true};
}
function invalid(message){
 const error=message||t('没读到收藏。请重新复制完整短码，原收藏已保留。','Copy the entire code and try again. Your collection is unchanged.','Copia el código completo e inténtalo de nuevo. Tu colección sigue intacta.');
 if(screen.open)$('syncMsg').textContent=error;else showNotice(error,!!undoState);
}
function write(to,hunt){
 const entries=cols.map(k=>[key(k),JSON.stringify(to[k])]);
 entries.push([adapter.historyKey,JSON.stringify(to.recent)]);
 if(hunt!==undefined)entries.push([PBLegend.storageKey,hunt]);
 const previous=entries.map(([k])=>[k,localStorage.getItem(k)]);
 function set(k,v){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}
 let i=0;
 try{for(const [k,v] of entries){set(k,v);i++}}
 catch(e){for(const [k,v] of previous.slice(0,i))set(k,v);throw e}
 adapter.replace(to);
 if(hunt!==undefined)PBLegend.reload();
 if(screen.open)refresh();
}
function undo(){
 if(!undoState)return;
 try{
  write(undoState.data,undoState.hunt);
  undoState=null;
  if(screen.open)screen.close();
  showNotice(t('已恢复导入前的收藏','Previous collection restored','Se ha restaurado tu colección anterior.'));
 }catch{invalid(t('浏览器无法保存，请检查本地存储权限。','Allow browser storage to restore this collection.','Permite el almacenamiento local para restaurar tu colección.'))}
}
function ingest(raw,hash=false){
 try{
  if(typeof raw!=='string'||raw.length>4000000)throw Error('size');
  if(hash&&!codePattern.test(raw))throw Error('code');
  const parsed=core.parseInputText(raw);
  const before=present(),rawClassic=parsed.classic??before.classic;
  const next={normal:parsed.normal??before.normal,classic:parsed.classic===null?before.classic:families(rawClassic)};
  next.recent=importOrder(parsed,before,next);
  const count=families(rawClassic).length;
  let hunt,oldHunt;
  // v1 transfers the two lists only. Retire stale counters on account changes.
  if(parsed.normal!==null){
    oldHunt=localStorage.getItem(PBLegend.storageKey);
    if(!hash&&raw.includes('"hunt"')){
      try{hunt=JSON.stringify(PBLegend.parseReport(raw))}catch{}
    }
    if(hunt===undefined&&oldHunt!==null&&JSON.stringify(next.normal)!==JSON.stringify(before.normal))hunt=null;
  }
  write(next,hunt);
  undoState={data:before,hunt:hunt===undefined?undefined:oldHunt};
  epoch++;
  if(screen.open)screen.close();
  const classic=rawClassic.length===count?t(`经典异色 ${count} 个家族`,`${count} Classic families`,`Clásicos · ${esFamilies(count)}`):
    t(`经典异色 ${rawClassic.length} 条，匹配 ${count} 个家族`,`${rawClassic.length} Classics → ${count} families`,`${esClassic(rawClassic.length)} → ${esFamilies(count)}`);
  showNotice(t(`普通异色 ${next.normal.length} 只`,`${next.normal.length} Shinies`,esNormal(next.normal.length))+' · '+classic+
    (hunt?t(' · 已更新保底',' · Counters updated',' · Contadores actualizados'):hunt===null?t(' · 旧保底已移除',' · Old counters cleared',' · Contadores anteriores eliminados'):''),true);
 }catch(e){invalid(e.name==='QuotaExceededError'||e.name==='SecurityError'?t('浏览器无法保存。请允许本地存储。','Please allow local storage.','Permite el almacenamiento local del navegador.'):undefined)}
}
const codePattern=/^(?:v1\.[\w-]{0,66}\.[\w-]{0,66}|v2\.[\w-]{0,66}\.[\w-]{0,66}\.[\w-]{2,774}\.[\w-]{2,774})$/;
function fromHash(){
 const m=location.hash.match(/^#sync=(.*)$/);
 const plugin=location.hash==='#plugin-sync'&&adapter.pluginSync;
 if(!m&&!plugin)return;
 try{history.replaceState(history.state,'',location.pathname+location.search)}
 catch{try{history.replaceState(history.state,'',location.href.split('#')[0])}catch{location.hash=''}}
 if(plugin)return adapter.pluginSync();
 ingest(m[1],true);
}
function refresh(){
 if(!screen.open)return;
 const data=present(),code=core.encodeSyncCode(data.normal,data.classic,data.recent);
 $('syncLink').value=code;
 $('syncSizes').textContent=t(`普通 ${data.normal.length} 只 · 经典 ${families(data.classic).length} 个家族`,`${data.normal.length} Shinies · ${families(data.classic).length} Classic families`,`${esNormal(data.normal.length)} · Clásicos (${esFamilies(families(data.classic).length)})`);
 const empty=!data.normal.length&&!data.classic.length;
 $('syncActions').hidden=empty;
 if(empty)toggleMobile(false);
 else if(!$('syncTransfer').hidden)drawQR();
}
function drawQR(){
 const code=$('syncLink').value,canvas=$('syncQR');
 // Fit the offline QR without ever dropping a collection ID. Copy always includes the full history.
 const prefix=directQR?target+'#sync=':'';
 const hint=$('syncScanHint');
 hint.dataset.full??=hint.textContent;
 hint.textContent=hint.dataset.full;
 try{
   let payload=code;
   if(new TextEncoder().encode(prefix+code).length>367){
     const data=present(),recent={normal:data.recent.normal.slice(-24),classic:data.recent.classic.slice(-24)};
     payload=core.encodeSyncCode(data.normal,data.classic,recent);
     hint.textContent=t('扫码同步完整收藏和每类最近 24 条顺序。复制短码可带上全部顺序。','QR transfers both collections and the latest 24 entries per list. Copy the code for the full order.','El QR incluye ambas colecciones y las últimas 24 capturas de cada lista. Copia el código para conservar todo el orden.');
   }
   core.QR.drawToCanvas(canvas,prefix+payload,520);canvas.hidden=false
 }
 catch{canvas.hidden=true;$('syncScanHint').textContent=t('二维码生成失败，请直接复制短码。','Could not generate the QR. Copy the code instead.','No se pudo generar el QR. Copia el código.')}
}
function toggleMobile(visible){
 $('syncMobile').setAttribute('aria-expanded',String(visible));
 const transfer=$('syncTransfer');
 transfer.hidden=!visible;
 if(!visible)return;
 drawQR();
 if(transfer.getBoundingClientRect().bottom>screen.getBoundingClientRect().bottom)
   transfer.scrollIntoView({block:'nearest'});
}
async function copyCode(){
 const box=$('syncLink'),label=$('copySyncLabel'),text=box.value;
 try{
  await navigator.clipboard.writeText(text);
  if(!label.isConnected||box.value!==text)return;
  label.textContent=t('已复制','Copied','Copiado');
  setTimeout(()=>{label.textContent=t('复制短码','Copy code','Copiar código')},1600);
 }catch{
  if(!box.isConnected||!screen.open)return;
  toggleMobile(true);
  box.focus();box.select();box.setSelectionRange(0,box.value.length);
  $('syncScanHint').textContent=t('已选中短码，请长按复制，或用键盘复制。','Code selected. Long-press or use your keyboard to copy.','Código seleccionado. Mantén pulsado para copiarlo o usa el teclado.');
 }
}
// Accept an explicit paste anywhere in this dialog. Elsewhere only exact collection codes
// are shortcuts. Never intercept typing in search, notes or the Legendary progress dialog.
function onPaste(e){
 if(e.defaultPrevented||!e.clipboardData)return;
 if(!screen.open){
  if(e.target.isContentEditable||e.target.closest?.('input,textarea,select,[role="textbox"]')||
    document.querySelector('dialog[open],#modalBG.open'))return;
 }
 const raw=e.clipboardData.getData('text/plain').trim();
 if(!screen.open&&!codePattern.test(raw.replace(/^(?:https?:\/\/[^\s#]+)?#sync=/,'')))return;
 if(!raw)return;
 e.preventDefault();
 if(screen.open)submitText(raw);
 else ingest(raw);
}
function buttonState(){
 const typed=$('syncPaste').value.trim().length>0;
 $('syncApplyLabel').textContent=typed?t('同步收藏','Sync collection','Sincronizar'):t('粘贴并同步','Paste and sync','Pegar y sincronizar');
}
function submitText(raw){
 epoch++;
 $('syncPaste').value='';
 $('syncApply').disabled=false;
 buttonState();
 ingest(raw);
}
async function pasteFromClipboard(){
 const box=$('syncPaste'),btn=$('syncApply');
 if(box.value.trim())return submitText(box.value);
 const request=++epoch;
 btn.disabled=true;
 const current=()=>request===epoch&&screen.open&&box.isConnected;
 try{
  const value=await navigator.clipboard.readText();
  if(!current())return;
  if(value.trim())submitText(value);
  else invalid(t('剪贴板为空。请先在游戏页复制短码。','Your clipboard is empty. Copy a code from the game first.','El portapapeles está vacío. Copia primero el código en el juego.'));
 }catch{
  if(!current())return;
  invalid(t(`请在框内长按粘贴，电脑可按 ${shortcut}。`,`Long-press the field to paste, or press ${shortcut}.`,`Mantén pulsado el campo para pegar o usa ${shortcut}.`));
  box.focus();
 }finally{btn.disabled=false}
}
function open(){
 if(screen.open)return;
 screen.innerHTML=`<div class="pbs-shell">
 <div class="pbs-head"><h2 id="syncTitle">${t('一键同步收藏','Sync collection','Sincronizar colección')}</h2><button type="button" id="syncClose" aria-label="${t('关闭','Close','Cerrar')}" autofocus>×</button></div>
 <section class="pbs-main">
   <a id="syncBookmark" draggable="true">${icon('grip')}<span aria-hidden="true">★</span>${t('同步 PokéBonk 异色','Sync PokéBonk Shinies','Sincronizar PokéBonk')}</a>
   <div class="pbs-steps"><b>${t('首次拖到书签栏','Drag to your bookmarks bar','Arrastra el botón a la barra de marcadores.')}</b>
   ${t('登录游戏后，点这枚书签。','Then click it in the signed-in game.','Inicia sesión en el juego y pulsa ese marcador.')}</div>
 </section>
 <div class="pbs-desktop-tip">${local?t('在游戏页复制短码，回到图鉴按','Copy the code in the game, then return and press','Copia el código en el juego, vuelve a la guía y pulsa'):t('书签会自动打开图鉴。已复制短码可直接按','The bookmark opens this guide. Already copied a code? Press','El marcador abre la guía. Si ya copiaste el código, pulsa')} <kbd>${shortcut}</kbd></div>
 <div class="pbs-mobile-tip">${t('在电脑图鉴点「复制短码」，发到手机后复制。','Tap “Copy code” in the desktop guide, send it to your phone and copy it.','En la guía del ordenador, pulsa «Copiar código». Envíalo al móvil y cópialo allí.')}</div>
 ${adapter.pluginURL?`<section class="pbs-plugin">
   <div><b>${adapter.t('pluginReady')}</b><a href="${adapter.pluginURL()}">${window.ICONS.download}${adapter.t('pluginGet')}</a></div>
   <p>${adapter.t('pluginSync')}</p>
 </section>`:''}
 <textarea id="syncPaste" rows="2" autocomplete="off" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="${t('在这里粘贴收藏短码，粘贴后自动同步','Paste your collection code here to sync instantly','Pega aquí el código para sincronizar tu colección')}" aria-label="${t('粘贴收藏短码','Paste collection code','Pegar código de colección')}" aria-describedby="syncMsg"></textarea>
 <button type="button" id="syncApply">${icon('paste')}<span id="syncApplyLabel"></span></button>
 <div id="syncMsg" role="status"></div>
 <section class="pbs-share">
  <div class="pbs-totals"><b>${t('本机收藏','On this device','En este dispositivo')}</b><span id="syncSizes"></span></div>
  <div id="syncActions">
   <button type="button" id="copySyncLink">${icon('copy')}<span id="copySyncLabel" aria-live="polite">${t('复制短码','Copy code','Copiar código')}</span></button>
   <button type="button" id="syncMobile" aria-expanded="false" aria-controls="syncTransfer">${icon('phone')}<span class="pbs-desktop">${t('同步到手机','Send to phone','Enviar al móvil')}</span><span class="pbs-mobile">${t('显示二维码','Show QR','Mostrar QR')}</span>${icon('down')}</button>
  </div>
  <div id="syncTransfer" hidden>
   <canvas id="syncQR" aria-label="${t('本机生成的收藏二维码','Offline collection QR code','QR de tu colección generado sin conexión')}"></canvas>
   <div class="pbs-transfer-body">
    <b>${t('用另一台设备扫码','Scan on another device','Escanea el QR con otro dispositivo')}</b>
    <p id="syncScanHint">${directQR?t('扫码打开图鉴，自动同步这两份收藏。','Scan to open the guide and sync both lists.','Escanea el QR para abrir la guía y sincronizar ambas listas.'):t('扫码复制短码，在手机图鉴点「粘贴并同步」。','Scan and copy this code, then tap “Paste and sync” in the mobile guide.','Escanea el QR, copia el código y pulsa «Pegar y sincronizar» en el móvil.')}</p>
    <input id="syncLink" aria-label="${t('本机收藏短码','Collection code','Código de colección')}" readonly spellcheck="false">
   </div>
  </div>
 </section></div>`;
 const link=$('syncBookmark');
 link.setAttribute('href',core.buildBookmarkletCode(target,document.documentElement.lang));
 link.onclick=e=>{
  e.preventDefault();
  $('syncMsg').textContent=t('按住星标按钮拖到浏览器书签栏，再到已登录的游戏页点书签。','Drag the star button to the bookmarks bar, then click the bookmark in the game.','Arrastra el botón con la estrella a la barra de marcadores. Inicia sesión en el juego y pulsa el marcador.');
 };
 $('copySyncLink').onclick=copyCode;
 $('syncMobile').onclick=()=>toggleMobile($('syncTransfer').hidden);
 $('syncLink').onclick=e=>e.currentTarget.select();
 $('syncClose').onclick=()=>screen.close();
 $('syncApply').onclick=pasteFromClipboard;
 const box=$('syncPaste');
 box.oninput=e=>{
   epoch++;$('syncApply').disabled=false;
   $('syncMsg').textContent='';
   if(e.inputType==='insertFromPaste'&&box.value.trim())return submitText(box.value);
   buttonState();
 };
 box.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&box.value.trim()){e.preventDefault();submitText(box.value)}
 };
 buttonState();
 screen.showModal();screen.scrollTop=0;refresh();
}
function init(opts){
 adapter=opts;
 screen=document.createElement('dialog');screen.id='syncDialog';screen.setAttribute('aria-labelledby','syncTitle');
 notice=document.createElement('div');notice.id='syncNotice';notice.hidden=true;
 document.body.append(screen,notice);
 screen.addEventListener('click',e=>{if(e.target===screen)screen.close()});
 screen.addEventListener('close',()=>{epoch++;if(!screen.open)screen.replaceChildren()});
 $('syncOpen').onclick=open;
 document.addEventListener('paste',onPaste);
 window.addEventListener('hashchange',fromHash);
 window.addEventListener('storage',e=>{
  if(e.key===null||e.key===adapter.historyKey||cols.some(k=>key(k)===e.key)){
   epoch++;if(screen.open)$('syncApply').disabled=false;
   adapter.read();undoState=null;notice.hidden=true;refresh();
  }
  if(e.key===null||e.key===PBLegend.storageKey)PBLegend.reload();
 });
 fromHash();
}
window.PBSync={init,refresh,open};
})();
