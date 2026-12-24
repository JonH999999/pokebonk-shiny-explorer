(function(){
'use strict';
const images=window.PBGuideImages;
const t=(zh,en)=>document.documentElement.lang.startsWith('en')?en:zh;
let method='alipay', current;
function create(id,title){
 if(current?.open)current.close();
 const dialog=document.createElement('dialog');
 current=dialog;
 dialog.id=id;
 dialog.className='pb-guide';
 dialog.setAttribute('aria-labelledby',id+'Title');
 dialog.innerHTML=`<div class="pbg-top">
  <h2 id="${id}Title">${title}</h2>
  <button autofocus type="button" class="pbg-close" id="${id==='supportDialog'?'closeSupport':'shinyPosterClose'}" aria-label="${t('关闭','Close')}">×</button>
 </div><div class="pbg-body"></div>`;
 dialog.querySelector('.pbg-close').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 return dialog;
}
function support(){
 const dialog=create('supportDialog',t('♡ 支持作者 Jon','♡ Support Jon'));
 dialog.querySelector('.pbg-body').innerHTML=`
  <p>${t('PokéBonk 异色池图鉴免费开放查询。如果这个工具帮到了你，欢迎自愿支持持续维护。完全自愿，不影响任何功能。','The PokéBonk Shiny Atlas is free. If it helped you, you can support ongoing updates. Donations are optional and have no effect on access to any feature.')}</p>
  <div class="pbg-pay" role="group" aria-label="${t('选择支持方式','Choose a payment method')}">
   <button type="button" data-pay="alipay" id="payAlipay">${t('支付宝','Alipay')}</button>
   <button type="button" data-pay="wechat" id="payWechat">${t('微信支付','WeChat Pay')}</button>
  </div>
  <img id="supportQr" alt="">
  <p id="supportHelp" aria-live="polite"></p>
  <a id="saveSupportQr" class="pbg-save">${t('保存当前收款码','Save QR code')}</a>
  <p class="pbg-note">${t('感谢支持 ♡ · 本站与 PokéBonk 官方无关联','Thank you ♡ · This site is independent of PokéBonk.')}</p>`;
 const qr=dialog.querySelector('#supportQr'),help=dialog.querySelector('#supportHelp'),save=dialog.querySelector('#saveSupportQr');
 const buttons=dialog.querySelectorAll('[data-pay]');
 function choose(key){
  method=key;
  const ali=key==='alipay';
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.pay===key));
  qr.alt=ali?t('Jon 的支付宝收款二维码','Jon’s Alipay QR code'):t('Jon 的微信收款二维码','Jon’s WeChat Pay QR code');
  qr.src=images[key];
  help.textContent=ali?t('使用支付宝扫一扫，或保存收款码后使用支付宝识别。','Scan with Alipay, or save the code and open it in Alipay.'):t('使用微信扫一扫，或保存收款码后在微信中识别。','Scan with WeChat, or save the code and open it in WeChat.');
  save.href=images[key];
  save.download=ali?'Jon-Alipay.jpg':'Jon-WeChat.jpg';
 }
 for(const button of buttons)button.onclick=()=>choose(button.dataset.pay);
 choose(method);
 dialog.showModal();
}
function poster(){
 const dialog=create('shinyPosterDialog',t('新手刷闪攻略 · 作者 Jon','Shiny hunting guide · Jon'));
 dialog.querySelector('.pbg-body').innerHTML=`
  <p>${t('点击海报可放大，支持离线阅读。普通异色按形态分别记录，经典异色按家族共享。','Tap the Chinese poster to zoom or save it for offline use. Shinies are tracked by form, Classic Shinies by family.')}</p>
  <div class="pbg-view"><img id="shinyPosterPicture" alt="${t('PokéBonk 新手刷闪攻略海报，介绍每层概率、异色护符、地图选择、家族收集及神兽异色机制。作者 Jon','PokéBonk poster by Jon on Shiny odds by floor, charms, maps, families and Legendaries.')}"></div>
  <div class="pbg-tools">
   <button id="shinyPosterZoom" type="button" aria-controls="shinyPosterPicture" aria-pressed="false">${t('放大查看','Zoom in')}</button>
   <a class="pbg-save" id="shinyPosterSave" download="PokeBonk-Shiny-Guide-Poster-Jon.webp">${t('保存海报','Save poster')}</a>
  </div>`;
 const poster=dialog.querySelector('#shinyPosterPicture');
 const holder=dialog.querySelector('.pbg-view'),button=dialog.querySelector('#shinyPosterZoom');
 poster.src=images.poster;
 dialog.querySelector('#shinyPosterSave').href=images.poster;
 function zoom(event){
  const x=event.target===poster?event.offsetX/poster.clientWidth:.5;
  const y=event.target===poster?event.offsetY/poster.clientHeight:0;
  const full=holder.classList.toggle('pbg-zoomed');
  button.setAttribute('aria-pressed',String(full));
  button.textContent=full?t('缩小查看','Zoom out'):t('放大查看','Zoom in');
  holder.scrollLeft=full?x*poster.clientWidth-holder.clientWidth/2:0;
  holder.scrollTop=full?y*poster.clientHeight-holder.clientHeight/2:0;
 }
 poster.onclick=button.onclick=zoom;
 dialog.showModal();
}
window.PBGuide=Object.freeze({open(page){if(page==='poster')poster();if(page==='support')support()}});
})();
