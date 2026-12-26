(() => {
  'use strict';
  const $=id=>document.getElementById(id),root=document.documentElement;
  const {releases,sizes}=window.PBReleaseNotes;
  const version=releases[0].version,query=new URLSearchParams(location.search);
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const save=(k,value)=>{try{localStorage.setItem(k,value)}catch{}};
  const supported=s=>['en','es','zh'].includes(s);
  const preferred=(navigator.languages?.[0]||navigator.language||'en').split(/[-_]/)[0].toLowerCase();
  let lang=[query.get('lang'),read('pb-language'),preferred,'en'].find(supported);
  const media=matchMedia('(prefers-color-scheme: dark)'),themes=['system','light','dark'];
  let mode=themes.includes(read('pb-theme'))?read('pb-theme'):'system';
  let device=/android|iphone|ipad|mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>0&&(navigator.platform==='MacIntel'||innerWidth<=600))?'mobile':'desktop';
  const t=(zh,en,es)=>({zh,en,es})[lang],set=(id,...words)=>$(id).textContent=t(...words);
  const paths={desktop:'M3 4h18v13H3z M12 17v4 M7 21h10',mobile:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2z M11 18h2',tm:'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18'};
  const icon=name=>window.ICONS[name]||'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2"><path d="'+paths[name]+'"/></svg>';
  function line(id,key,label,end=false){
    const el=$(id);el.innerHTML=icon(key);
    if(end)el.prepend(label);else el.append(label);
  }
  function applyTheme(){
    root.dataset.theme=mode==='system'?(media.matches?'dark':'light'):mode;
    const title=[t('随系统','System','Sistema'),t('白天','Light','Claro'),t('黑夜','Dark','Oscuro')][themes.indexOf(mode)];
    $('theme').innerHTML=icon(mode==='system'?'desktop':mode==='light'?'sun':'moon');
    $('theme').title=t('切换主题 · ','Switch theme · ','Cambiar tema · ')+title;
    $('theme').setAttribute('aria-label',$('theme').title);
  }
  const rootUrl='./index.html?lang=';
  function updateDevice(){
    const mobile=device==='mobile',tm=device==='tm';
    document.querySelectorAll('#platforms button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.device===device)));
    const file='PokeBonk-Pocket'+(tm?'.user.js':'-Chrome-Edge.zip');
    $('get').href='./downloads/'+file+(tm?'':'?v='+version);
    if(tm)$('get').removeAttribute('download');else $('get').download=file;
    line('get','download',tm?t('安装篡改猴版','Install userscript','Instalar script'):t('下载扩展包','Download ZIP','Descargar ZIP'));
    const size=document.createElement('small');size.textContent=(sizes[file]/1048576).toFixed(2)+' MB';$('get').append(size);
    $('compat').textContent=tm?t('需先安装篡改猴。请勿与扩展版同时启用。','Requires Tampermonkey. Enable only one edition.','Requiere Tampermonkey. Activa solo una versión.'):
      mobile?t('适用于能导入扩展 ZIP 的安卓浏览器。iPhone 无法直接安装此包。','For Android browsers with ZIP import. This ZIP cannot be installed on iPhone.','Para Android con importación ZIP. No se instala directamente en iPhone.'):
        t('适用于电脑 Chrome 和 Edge。下载后解压安装。','For Chrome and Edge on desktop. Extract the ZIP before installing.','Para Chrome y Edge de escritorio. Descomprime el ZIP primero.');
    const how=tm?[
      t('在支持的浏览器里安装并启用篡改猴。','Install and enable Tampermonkey in your browser.','Instala y activa Tampermonkey en tu navegador.'),
      t('点「安装篡改猴版」，核对作者 Jon H，确认安装。','Select Install userscript, check that the author is Jon H and confirm.','Pulsa Instalar script. Comprueba que el autor sea Jon H y confirma.')
    ]:mobile?[
      t('在安卓浏览器的扩展管理里，确认有「从 ZIP 导入」或同类选项。','In your Android browser, look for ZIP import in the extensions menu.','Busca la opción de importar un ZIP en las extensiones de tu navegador Android.'),
      t('选择下载的 ZIP 导入。若浏览器只支持用户脚本，请改选篡改猴版。','Import the ZIP file. If only userscripts are supported, use the Tampermonkey edition.','Importa el ZIP. Si solo admite scripts, elige la versión de Tampermonkey.')
    ]:[
      t('把扩展包解压到固定文件夹，打开后应能看到 manifest.json。','Unzip into a permanent folder. You should see manifest.json inside.','Descomprime en una carpeta fija. Dentro verás manifest.json.'),
      t('打开扩展管理，启用「开发者模式」，点「加载已解压的扩展程序」，选择该文件夹。','In Extensions, turn on Developer mode, select Load unpacked and choose that folder.','En Extensiones activa el modo de desarrollador, pulsa Cargar descomprimida y elige esa carpeta.')
    ];
    how.push(t('回到游戏大厅，打开右上角的红色图鉴并确认使用。若已登录但未同步，点「我在大厅，刷新一次」。','In the lobby, open the red icon and confirm. If you are signed in but waiting for data, refresh the lobby once.','En la sala, abre el icono rojo y acepta. Si ya iniciaste sesión y faltan datos, recarga una vez la sala.'));
    $('list').replaceChildren(...how.map(x=>{const li=document.createElement('li');li.textContent=x;return li}));
    $('upgradeHelp').textContent=tm?t('在篡改猴中开启自动更新，或手动检查更新。旧版如果仍显示「随身图鉴」，只保留一个版本启用。','Allow automatic updates in Tampermonkey or check manually. If Pocket Dex is still listed, keep just one copy enabled.','Activa las actualizaciones en Tampermonkey o busca cambios manualmente. Si aparece la versión antigua, activa solo una.'):
      mobile?t('重新下载最新版，在扩展管理中导入并确认替换。请在本局结束后刷新游戏。','Download the latest ZIP and reimport it. Refresh the game after your run.','Descarga e importa el ZIP actualizado. Recarga el juego al terminar la partida.'):
      t('在助手的「设置 → 版本更新」中点「一键覆盖安装」，选择原目录并确认。也可用本页的 ZIP 解压覆盖原文件夹，再回大厅刷新。','Choose Update in place in Setup → Updates and confirm the original folder. You can also extract this ZIP over the original files. Refresh in the lobby.','En Ajustes → Actualizaciones, pulsa Actualizar en carpeta y elige la carpeta original. También puedes sobrescribirla con el nuevo ZIP. Recarga en la sala.');
  }
  function render(){
    root.lang=lang==='zh'?'zh-CN':lang;$('lang').value=lang;applyTheme();
    const title=set('name','收集助手','Collection Helper','Asistente de colección');
    document.title='PokéBonk · '+title;
    document.querySelectorAll('.home').forEach(a=>a.href=rootUrl+lang);
    line('back','chevron-left',t('返回图鉴','Atlas','Atlas'));
    line('kind','sparkles',t('免费浏览器插件','Free extension','Extensión gratuita'));
    $('version').textContent='v'+version;
    set('pitch','在游戏里查还缺哪些异色、去哪张地图刷。也能追踪招募目标，查看本局战斗数据。','See which Shinies you’re missing and where to catch them. Track recruitment goals and live battle stats in the game.','Consulta qué variocolores te faltan y dónde encontrarlos. Sigue tus objetivos de reclutamiento y las estadísticas de combate.');
    line('how','chevron-down',t('安装说明','Install guide','Cómo instalar'),true);
    line('previewText','search',t('界面预览','Preview','Vista previa'));
    $('shot').src='downloads/assistant-'+lang+'.png';
    $('shot').alt=$('large').alt=t('收集助手示例数据','Collection Helper demo','Ejemplo del asistente');
    $('close').innerHTML=icon('x');$('close').setAttribute('aria-label',t('关闭','Close','Cerrar'));
    $('platforms').replaceChildren();
    $('platforms').setAttribute('aria-label',t('安装方式','Choose a platform','Elige una plataforma'));
    for(const [k,label] of [['desktop',t('电脑','Desktop','PC')],['mobile',t('手机','Mobile','Móvil')],['tm',t('篡改猴','Tampermonkey','Tampermonkey')]]){
      const b=document.createElement('button');b.innerHTML=icon(k);b.append(label);b.dataset.device=k;
      b.onclick=()=>{device=k;updateDevice()};$('platforms').append(b);
    }
    $('syncIcon').innerHTML=icon('bookmark');
    set('syncTitle','把游戏收藏带回网页图鉴','Bring your collection to the atlas','Lleva tu colección al atlas');
    set('syncSteps','游戏中打开「收集助手 → 设置 → 网页收藏码」，复制收藏码后回到图鉴粘贴。','In the game, open Collection Helper → Setup → Web collection code. Copy the code and paste it in the atlas.','En el juego, abre Asistente de colección → Ajustes → Código para la web. Copia el código y pégalo en el atlas.');
    line('sync','arrow-right',t('去粘贴收藏码','Paste in atlas','Pegar en el atlas'),true);
    $('sync').href=rootUrl+lang+'#plugin-sync';
    line('instructions','book-open',t('怎么安装','Installation','Instalación'));
    line('upgradeTitle','layers',t('已有旧版？','Already installed?','¿Ya lo tienes?'));
    set('testTitle','Firefox / Android 测试包','Firefox / Android test build','Prueba de Firefox / Android');
    set('testBody','这是未签名的开发测试包，普通版 Firefox 无法直接安装。','Unsigned development ZIP. Standard Firefox cannot install it directly.','Archivo de prueba sin firmar. Firefox estándar no lo instala directamente.');
    line('ff','download',t('下载未签名包','Download unsigned ZIP','Descargar sin firma'));$('ff').href='downloads/PokeBonk-Pocket-Firefox-Android-unsigned.zip?v='+version;
    line('newTitle','sparkles',t('更新记录','Release notes','Novedades'));
    $('updates').replaceChildren();
    for(const [i,item] of releases.entries()){
      const details=document.createElement('details'),label=document.createElement('summary'),ul=document.createElement('ul');
      label.textContent='v'+item.version;
      if(i===0){const n=document.createElement('small');n.textContent=t('最新版','Latest','Última');label.append(n);details.open=true}
      for(const text of item[lang]){const li=document.createElement('li');li.textContent=text;ul.append(li)}
      details.append(label,ul);$('updates').append(details);
    }
    line('verify','circle-check',t('下载文件校验值 · SHA-256','Download SHA-256 checksums','Descargar sumas SHA-256'));
    set('notice','作者 Jon H 免费制作的非官方工具。仅在本机读取游戏已载入的资料，不代替玩家操作。请自行了解游戏规则与使用风险，谨防倒卖。','A free, unofficial tool by Jon H. It reads data already loaded on your device and never plays for you. Check game rules and risks before use. Do not pay for it.','Herramienta gratuita no oficial de Jon H. Lee datos ya cargados en tu dispositivo y no juega por ti. Revisa las normas y riesgos. No pagues por ella.');
    updateDevice();
  }
  $('globe').insertAdjacentHTML('afterbegin',icon('globe'));
  $('lang').onchange=e=>{lang=e.target.value;save('pb-language',lang);history.replaceState(null,'','?lang='+lang);render()};
  $('theme').onclick=()=>{mode=themes[(themes.indexOf(mode)+1)%themes.length];save('pb-theme',mode);applyTheme()};
  media.addEventListener('change',applyTheme);
  $('preview').onclick=()=>{$('large').src=$('shot').src;$('zoom').showModal()};
  $('zoom').onclick=e=>{if(e.target===$('zoom'))$('zoom').close()};
  render();
})();
