/* Read-only encounter index, adapted from v35. Collection eligibility is separate. */
(() => {
  'use strict';
  const labels = {
    all:['全部来源','All sources','Todos los orígenes'], regular:['普通敌人','Regular enemies','Enemigos comunes'],
    resident:['常驻居民','Residents','Residentes'], late:['后期敌人','Late waves','Oleadas finales'],
    special:['特殊物种','Special spawns','Especiales'], totem:['霸主','Totems','Dominantes'],
    summoner:['召唤者','Summoners','Invocadores'], guardian:['守护者','Guardians','Guardianes'],
    alpha:['普通 Alpha 候选','Possible Alphas','Posibles Alfa'], rift:['本局裂隙 Alpha','Rift Alpha','Alfa de la grieta']
  };
  let index, current;
  const groupBy = (list, key) => {
    const out = new Map();
    for (const item of list) {
      const k = key(item);
      if (!out.has(k)) out.set(k, []);
      out.get(k).push(item);
    }
    return out;
  };
  function sources() {
    if (index) return index;
    const rows = [];
    for (const map of Object.keys(DEX.maps)) {
      const cfg = DEX.configs[map];
      for (const stage of [1,2,3]) {
        const pool = DEX.current[map][stage];
        const add = (ids, kind) => {
          for (const id of ids) rows.push({id,map,stage,kind});
        };
        // Actual floor of a special spawn, not the map-wide Shiny roll.
        for (const kind of ['regular','late','resident','special','alpha']) add(pool[kind], kind);
        for (const kind of ['totem','summoner','guardian']) add(cfg[kind+'s'][stage-1], kind);
      }
    }
    return index = rows;
  }
  function open() {
    if (current?.open) return;
    const lang = document.documentElement.lang;
    const tr = (z,e,s) => lang==='es' ? s : lang.startsWith('en') ? e : z;
    const label = k => tr(...labels[k]);
    const dialog = current = document.createElement('dialog');
    const el = s => dialog.querySelector(s);
    const allMaps = ['all',...Object.keys(DEX.maps)];
    const species = DEX.species;
    let map = state.map, stage = [1,2,3].includes(+state.floor) ? +state.floor : 0;
    let kind = 'all', layout = 'species';
    dialog.className = 'pb-sources';
    dialog.setAttribute('aria-labelledby','pbs-title');
    dialog.innerHTML = `
      <div class="pbs-top">
        <div class="pbs-title"><h2 id="pbs-title">${icon('map-pin')}${tr('按出没来源','Encounter sources','Encuentros por origen')}</h2>
          <button type="button" autofocus class="circle" aria-label="${t('close')}">${icon('x')}</button></div>
        <div class="pbs-filters">
          <input type="search" autocomplete="off" placeholder="${t('searchNameOrNumber')}" aria-label="${t('search')}">
          <select class="pbs-kind" aria-label="${tr('出没来源','Source','Origen del encuentro')}">${options(Object.keys(labels).map(k=>[k,label(k)]),kind)}</select>
          <select class="pbs-map" aria-label="${t('spawnMap')}"></select>
          <select class="pbs-floor" aria-label="${t('floor')}">${options([0,1,2,3].map(f=>[f,fl(f)]),stage)}</select>
        </div>
        <div class="pbs-switch">
          <button data-source-layout="species">${tr('按宝可梦','Pokémon','Por Pokémon')}</button>
          <button data-source-layout="map">${tr('按地图和楼层','Maps & floors','Mapas y pisos')}</button>
        </div>
      </div>
      <div class="pbs-body">
        <p class="pbs-note"></p>
        <p class="pbs-count" role="status"></p>
        <div class="pbs-list"></div>
      </div>`;
    const input = el('input'), list = el('.pbs-list');
    input.value = state.q || '';
    const count = n => n+tr(' 种',' Pokémon',' Pokémon');
    const location = row => mapName(row.map)+' · '+fl(row.stage);
    const bySpecies = rows => [...groupBy(rows,r=>r.id)].sort(([a],[b])=>a-b);
    const tags = rows => [...new Set(rows.map(r=>r.kind))]
      .map(k=>`<span>${label(k)}</span>`).join('');
    function entries(items) {
      return items.map(([id,rows])=>`<details class="pbs-mon">
        <summary><span class="pbs-id">${sprite(id)}<span><small>${idNo(id)}</small><b>${title(species[id])}</b></span></span>
          <span class="pbs-tags">${tags(rows)}</span>${icon('chevron-down')}</summary>
        </details>`).join('');
    }
    function populate(box,items) {
      box.innerHTML = entries(items);
      [...box.children].forEach((node,i)=>{
        node.ontoggle = () => {
          if (!node.open || node.childElementCount>1) return;
          const [id,rows] = items[i];
          const rowHTML = (place,group) => `<div class="pbs-place"><span>${place}</span><span class="pbs-tags">${tags(group)}</span></div>`;
          for (const [place,group] of groupBy(rows,location)) {
            node.insertAdjacentHTML('beforeend',rowHTML(place,group));
          }
          const shown = new Set(rows);
          const other = sources().filter(r=>r.id===id && !shown.has(r) && (kind==='alpha')===(r.kind==='alpha'));
          if (other.length) {
            const places = [...groupBy(other,location)].map(([place,group])=>rowHTML(place,group)).join('');
            node.insertAdjacentHTML('beforeend',`<details class="pbs-other"><summary>${tr('其他地图、楼层和来源','Other maps, floors & sources','Otros mapas, pisos y orígenes')}${icon('chevron-down')}</summary>${places}</details>`);
          }
        };
      });
    }
    function draw() {
      const q = input.value.trim().replace(/^#/,'').trim().toLowerCase();
      const families = new Set(Object.values(species).filter(p=>
        p.name.includes(q) || p.en.toLowerCase().includes(q)).map(p=>p.family));
      const numeric = /^\d+$/.test(q);
      const selected = [], counts = new Map(allMaps.map(m=>[m,new Set()]));
      for (const r of sources()) {
        if (stage && r.stage !== stage) continue;
        if (kind === 'all' ? r.kind === 'alpha' : r.kind !== kind) continue;
        if (q && (numeric ? r.id !== +q : !families.has(species[r.id].family))) continue;
        counts.get(r.map).add(r.id);
        counts.get('all').add(r.id);
        if (map === 'all' || map === r.map) selected.push(r);
      }
      el('.pbs-map').innerHTML = options(allMaps.map(m=>[m,mapName(m)+' ('+counts.get(m).size+')']),map);
      for (const b of dialog.querySelectorAll('[data-source-layout]')) {
        b.setAttribute('aria-pressed',String(layout === b.dataset.sourceLayout));
      }
      const notes = {
        rift:tr('裂隙 Alpha 由当局游戏决定，请在游戏里查看。','Check the current run in the game for its Rift Alpha.','El juego elige al Alfa de la grieta en cada partida. Comprueba cuál te ha tocado en el juego.'),
        alpha:tr('根据敌人和进化关系推算，实际的 Alpha 取决于本局刷出的敌人。','These are estimates based on enemies and their evolutions. Actual Alphas depend on your run.','La lista se estima a partir de los enemigos y sus evoluciones. Los Alfa dependen de los enemigos que aparezcan en la partida.'),
        special:tr('这里查特殊怪实际出现的楼层。普通异色则按整张地图的特殊名单抽取。','These are the actual spawn floors. Shiny rolls use the map-wide special list instead.','Aquí se indican los pisos en los que aparecen los Pokémon especiales. Para los variocolor se usa la lista de especiales de todo el mapa.')
      };
      el('.pbs-note').textContent = notes[kind] || tr('能遇到敌人，不代表能刷到它的异色。此处只查出没，不改收藏。Alpha 候选请单独筛选。','Encounters do not imply Shiny eligibility. This view leaves your collection unchanged. Select Alphas separately.','No todos los Pokémon que ves aquí pueden salir variocolor. Esta vista no cambia tu colección. Usa el filtro de Alfa para ver los posibles candidatos.');
      el('.pbs-count').textContent = kind==='rift' ? '' : count(counts.get(map).size)+' · '+selected.length+tr(' 条出没记录',' encounter records',selected.length===1?' encuentro':' encuentros');
      list.replaceChildren();
      if (!selected.length) {
        if(kind!=='rift') list.textContent=tr('没有匹配的出没记录，试试其他地图或楼层。','No matches. Try a different map or floor.','No hay coincidencias. Prueba con otro mapa o piso.');
      } else if (layout==='species') {
        populate(list,bySpecies(selected));
      } else {
        for (const [place,rows] of groupBy(selected,location)) {
          const items=bySpecies(rows), node=document.createElement('details');
          node.className='pbs-group';
          node.innerHTML=`<summary>${place}<span>${count(items.length)}</span>${icon('chevron-down')}</summary><div></div>`;
          node.ontoggle=()=>{
            const box=node.lastElementChild;
            if (node.open && !box.childElementCount) populate(box,items);
          };
          list.append(node);
        }
        if (list.childElementCount===1) list.firstElementChild.open=true;
      }
      dialog.scrollTop=0;
    }
    el('.circle').onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
    dialog.onclose=()=>dialog.remove();
    input.oninput=draw;
    el('.pbs-map').onchange=e=>{map=e.target.value;draw()};
    el('.pbs-floor').onchange=e=>{stage=+e.target.value;draw()};
    el('.pbs-kind').onchange=e=>{kind=e.target.value;draw()};
    for(const b of dialog.querySelectorAll('[data-source-layout]')){
      b.onclick=()=>{layout=b.dataset.sourceLayout;draw()};
    }
    draw();
    document.body.append(dialog);
    dialog.showModal();
  }
  window.PBSources=Object.freeze({open});
})();
