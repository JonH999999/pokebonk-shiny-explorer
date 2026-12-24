(function(){
'use strict';
function create(id,title){
 const dialog=document.createElement('dialog');
 dialog.id=id;
 dialog.className='pb-guide';
 dialog.setAttribute('aria-labelledby',id+'Title');
 dialog.innerHTML='<div class="pbg-top"><h2></h2><button autofocus type="button" id="shinyPosterClose" class="pbg-close">×</button></div><div class="pbg-body"></div>';
 const heading=dialog.querySelector('h2');
 heading.id=id+'Title';heading.textContent=title;
 dialog.querySelector('.pbg-close').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 return dialog;
}
function poster(images){
 const root=document.documentElement;
 const words={
   zh:['一图流教程','点图可放大。普通异色按形态收集，经典异色按家族共享。神兽保底换图也能攒。','放大查看','缩小查看','保存海报','关闭','切换海报语言','新手刷闪攻略，含各层概率、碎片兑换和神兽保底。攻略作者：Jon H'],
   en:['Visual guide','Tap to zoom. Regular Shinies count by form, Classic Shinies by family. Legendary and Mythical progress carries across maps.','Zoom in','Zoom out','Save poster','Close','Poster language','Shiny hunting guide by Jon H. Odds per floor, shard trades and the first Shiny guarantee for Legendaries and Mythicals.'],
   es:['Guía visual','Toca para ampliar. La garantía de legendarios y singulares se conserva al cambiar de mapa.','Ampliar','Reducir','Guardar guía','Cerrar','Idioma de la guía','Guía de Jon H con las probabilidades por piso, el canje de fragmentos y la garantía del primer variocolor legendario o singular.']
 };
 const initial=/^es/i.test(root.lang)?'es':/^en/i.test(root.lang)?'en':'zh';
 const dialog=create('shinyPosterDialog',words[initial][0]);
 const title=dialog.querySelector('h2'),close=dialog.querySelector('.pbg-close');
 const choose=document.createElement('select');
 choose.id='posterLanguage';
 choose.innerHTML='<option value="zh" lang="zh-CN">中文</option><option value="en" lang="en">English</option><option value="es" lang="es">Español</option>';
 close.before(choose);
 dialog.querySelector('.pbg-body').innerHTML='<p class="guide-hint"></p><div class="pbg-view"><img id="shinyPosterPicture" width="1080" height="1440" alt=""></div><div class="pbg-tools"><button id="shinyPosterZoom" type="button" aria-controls="shinyPosterPicture" aria-pressed="false"></button><a class="pbg-save" id="shinyPosterSave"></a></div>';
 const hint=dialog.querySelector('.guide-hint'), picture=dialog.querySelector('#shinyPosterPicture');
 const frame=dialog.querySelector('.pbg-view'),button=dialog.querySelector('#shinyPosterZoom'),save=dialog.querySelector('#shinyPosterSave');
 let labels;
 function select(lang){
   const path={zh:images.poster,en:images.posterEN,es:images.posterES}[lang];
   labels=words[lang];dialog.lang=lang==='zh'?'zh-CN':lang;
   title.textContent=labels[0];hint.textContent=labels[1];choose.value=lang;
   choose.setAttribute('aria-label',labels[6]);close.setAttribute('aria-label',labels[5]);
   frame.classList.remove('pbg-zoomed');frame.scrollLeft=frame.scrollTop=0;
   picture.alt=labels[7];picture.src=path;
   button.setAttribute('aria-pressed','false');button.textContent=labels[2];
   save.textContent=labels[4];save.download='pokebonk-shiny-guide-'+lang+'.webp';save.href=path;
 }
 function zoom(event){
   const x=event.target===picture?event.offsetX/picture.clientWidth:.5;
   const y=event.target===picture?event.offsetY/picture.clientHeight:.5;
   const full=frame.classList.toggle('pbg-zoomed');
   button.setAttribute('aria-pressed',String(full));button.textContent=full?labels[3]:labels[2];
   frame.scrollLeft=full?x*picture.clientWidth-frame.clientWidth/2:0;
   frame.scrollTop=full?y*picture.clientHeight-frame.clientHeight/2:0;
 }
 picture.onclick=button.onclick=zoom;choose.onchange=()=>select(choose.value);
 select(initial);dialog.showModal();
}
window.PBGuide=Object.freeze({open(page){
 if(page==='poster'&&!document.querySelector('#shinyPosterDialog[open]'))poster(window.PBGuideImages);
}});
})();
