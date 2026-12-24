// Core extracted from 网页图鉴-无插件导入实测页.html. v2 adds capture order to v1's ID lists.
// Integration changes: stricter input and origin checks, offline fallback, QR format coordinates.
(() => {
  'use strict';
  const MAX_DEX = 386;
  const BYTE_LEN = Math.ceil(MAX_DEX / 8);
  function sanitizeIds(arr, keepOrder = false) {
    if (!Array.isArray(arr)) throw new Error('清单格式有误');
    const seen = new Set();
    for (let i = 0; i < arr.length; i++) {
      if (!/^[0-9]+$/.test(String(arr[i])) || !['number','string'].includes(typeof arr[i])) throw new Error('编号格式错误');
      const n = Number(arr[i]);
      if (!Number.isSafeInteger(n) || n < 1 || n > MAX_DEX) throw new Error('编号超出图鉴范围');
      if (Number.isInteger(n) && n >= 1 && n <= MAX_DEX) seen.add(n);
    }
    return keepOrder ? [...seen] : [...seen].sort((a, b) => a - b);
  }

  function bytesToBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(str) {
    if (typeof str !== 'string') throw new Error('短码格式无效');
    if (str.length > Math.ceil(BYTE_LEN * 8 / 6)) throw new Error('短码超长');
    if (str === '') return new Uint8Array(0);
    if (!/^[A-Za-z0-9_-]+$/.test(str)) throw new Error('短码含非法字符');
    let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    if (bin.length > BYTE_LEN) throw new Error('短码长度超出范围');
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function encodeIds(ids) {
    const clean = sanitizeIds(ids);
    const bytes = new Uint8Array(BYTE_LEN);
    for (const id of clean) {
      const idx = id - 1;
      bytes[idx >> 3] |= (1 << (idx & 7));
    }
    let last = bytes.length - 1;
    while (last >= 0 && bytes[last] === 0) last--;
    return bytesToBase64Url(bytes.subarray(0, last + 1));
  }

  function decodeIds(b64url) {
    const bytes = base64UrlToBytes(b64url);
    const out = [];
    for (let bi = 0; bi < bytes.length; bi++) {
      const v = bytes[bi];
      if (!v) continue;
      for (let bit = 0; bit < 8; bit++) {
        if (v & (1 << bit)) {
          const id = bi * 8 + bit + 1;
          if (id > MAX_DEX) throw new Error('无效的图鉴编号');
          out.push(id);
        }
      }
    }
    if (encodeIds(out) !== b64url) throw new Error('短码不完整');
    return out;
  }

  // Oldest first. Two URL-safe characters per integer, including the leading count.
  // A QR code may contain only the most recent subset of either list.
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function orderedSubset(order, owned) {
    if (!Array.isArray(order) || order.length > owned.length) throw new Error('顺序长度有误');
    const left = new Set(owned.map(Number));
    for (const id of order) if (!left.delete(id)) throw new Error('顺序编号重复或不在收藏中');
    return order;
  }

  function encodeOrder(ids) {
    const pair = n => alphabet[n >> 6] + alphabet[n & 63];
    return pair(ids.length) + ids.map(pair).join('');
  }

  function decodeOrder(str, owned) {
    const pair = i => alphabet.indexOf(str[i]) * 64 + alphabet.indexOf(str[i + 1]);
    const count = pair(0);
    if (count > MAX_DEX || str.length !== 2 + count * 2) throw new Error('顺序短码不完整');
    return orderedSubset(Array.from({length:count}, (_,i) => pair(2 + i * 2)), owned);
  }

  function encodeSyncCode(normal, classic, recent) {
    const bits = encodeIds(normal) + '.' + encodeIds(classic);
    if (!recent) return 'v1.' + bits;
    const a = orderedSubset(recent.normal ?? [], normal);
    const b = orderedSubset(recent.classic ?? [], classic);
    if (!a.length && !b.length) return 'v1.' + bits;
    return 'v2.' + bits + '.' + encodeOrder(a) + '.' + encodeOrder(b);
  }

  function parseGame(data, sourceLabel) {
    const ordered = a => a === undefined ? null : sanitizeIds(a, true);
    const recent = {normal:ordered(data.shinies), classic:ordered(data.classics)};
    const sorted = a => a && [...a].sort((x,y) => x-y);
    return {normal:sorted(recent.normal), classic:sorted(recent.classic), recent, sourceLabel};
  }

  // =========================================================================
  // 2. 通用文本解析器：支持 4 种格式（完整/精简 profile JSON、图鉴导出 JSON、同步链接/短码）
  // =========================================================================
  function extractJsonCandidate(text) {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    return JSON.parse(text.slice(start, end + 1));
  }

  function parseInputText(rawText) {
    const text = String(rawText || '').trim();
    if (!text) throw new Error('请先粘贴内容');

    // 格式 A：同步链接或短码
    const m = !text.includes('{') && text.match(/(?:^|#sync=|\s)(v[12])\.([A-Za-z0-9_-]{0,66})\.([A-Za-z0-9_-]{0,66})(?:\.([A-Za-z0-9_-]{2,774})\.([A-Za-z0-9_-]{2,774}))?(?=$|\s)/);
    if (m) {
      if ((m[1] === 'v2') !== (m[4] !== undefined)) throw new Error('短码格式无效');
      const normal = decodeIds(m[2]), classic = decodeIds(m[3]);
      const result = {normal, classic, sourceLabel:'同步链接 / 短码'};
      if (m[1] === 'v2') result.recent = {normal:decodeOrder(m[4], normal), classic:decodeOrder(m[5], classic)};
      return result;
    }

    // 格式 B/C/D：JSON 对象
    let obj;
    try {
      obj = JSON.parse(text);
    } catch {
      obj = extractJsonCandidate(text);
    }
    if (!obj || typeof obj !== 'object') {
      throw new Error('无法识别内容格式，请粘贴游戏 profile 返回数据、图鉴 JSON 或同步短码');
    }

    if (obj.profile && typeof obj.profile === 'object' && (Array.isArray(obj.profile.shinies) || Array.isArray(obj.profile.classics))) {
      return parseGame(obj.profile, '游戏完整 /profile 响应');
    }
    if (Array.isArray(obj.shinies) || Array.isArray(obj.classics)) {
      return parseGame(obj, '精简 {shinies, classics} 数据');
    }
    if (Array.isArray(obj.normal) || Array.isArray(obj.classic)) {
      return {
        normal: obj.normal === undefined ? null : sanitizeIds(obj.normal),
        classic: obj.classic === undefined ? null : sanitizeIds(obj.classic),
        sourceLabel: '图鉴备份 {normal, classic} 数据'
      };
    }
    throw new Error('已解析 JSON，但未找到 shinies/classics 或 normal/classic 字段');
  }

  // =========================================================================
  // 3. 动态书签生成器（在游戏页执行，零插件、防弹窗拦截、零凭证外传）
  // =========================================================================
  function getTargetUrl() {
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      return location.origin + location.pathname;
    }
    return 'file:local';
  }

  function buildBookmarkletCode(targetUrl, lang='zh-CN') {
    // Only the selected locale's fixed labels travel with the saved bookmark.
    const labels = [
      ['请在游戏主页点击','Use this bookmark on the game home page.','Pulsa el marcador en la página de inicio del juego.'],
      ['请先登录游戏','Sign in to the game first.','Inicia sesión en el juego.'],
      ['同步中…','Syncing…','Sincronizando…'],
      ['普闪','Shiny','Variocolor'],
      ['经闪','Classic','Clásicos'],
      ['打开图鉴','Open guide','Abrir guía'],
      ['复制短码','Copy code','Copiar código'],
      ['关闭','Close','Cerrar'],
      ['已复制，回图鉴粘贴','Copied. Paste in the guide.','Copiado. Pégalo en la guía.'],
      ['缺少 profile','Missing game data','Faltan datos del juego'],
      ['复制后回图鉴按 Ctrl+V','Copy and paste in the guide.','Copia el código y pégalo en la guía.'],
      ['弹窗被拦','Pop-up blocked','Ventana emergente bloqueada'],
      ['同步失败','Sync failed','Error al sincronizar'],
      ['短码','Code','Código'],
    ];
    const column = lang==='es'?2:lang.startsWith('en')?1:0;
      const body=function(T){
      if(location.origin!=='https://pokebonk.com'||self!==top){alert('@label0@');return;}
      var rd=function(k){try{return JSON.parse(localStorage.getItem(k)||'null');}catch(e){return null;}};
      var tok=(rd('pb.session')||{}).token||(rd('pb.guest')||{}).token;
      if(!tok){alert('@label1@');return;}
      var dev=rd('pb.device'),isF=/^file:/i.test(T),w=null;
      if(!isF){try{w=window.open('about:blank','_blank');if(w)w.opener=null;if(w)w.document.body.textContent='@label2@';}catch(e){w=null;}}
      var h={Authorization:'Bearer '+tok};
      if(typeof dev==='string' && /^[\w-]{16,64}$/.test(dev))h['X-Device']=dev;
      var alphabet='@digits@',order='@order@';
      var enc=function(a){var b=new Uint8Array(49),i=0,n,k,e=48,o='',ids=[];for(;i<a.length;i++){n=+a[i];if(n>=1 && n<=386 && n===(n|0)){k=n-1;if(!(b[k>>3] & (1<<(k & 7))))ids.push(n);b[k>>3]|=1<<(k & 7);}}while(e>=0 &&!b[e])e--;for(i=0;i<=e;i++)o+=String.fromCharCode(b[i]);return [btoa(o).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),order(ids)];};
      var show=function(dest,code,nc,cc,tip){
      var old=document.getElementById('pb-sync-card-demo');if(old)old.remove();
      var box=document.createElement('div');box.id='pb-sync-card-demo';
      box.style.cssText='position:fixed;top:16px;right:16px;z-index:2147483647;background:white;color:black;border:1px solid silver;border-radius:12px;padding:16px;font:14px/2 sans-serif';
      box.innerHTML='<div>@label3@ <b>'+nc+'</b> / @label4@ <b>'+cc+'</b><br>'+tip+'</div>'+(isF?'':'<a href="'+dest+'" target="_blank" rel="noopener noreferrer" style="display:block;color:blue">@label5@</a>')+'<button id="pbsc">@label6@</button><button id="pbsx">@label7@</button>';
      document.body.appendChild(box);
      document.getElementById('pbsx').onclick=function(){box.remove();};
      document.getElementById('pbsc').onclick=function(){var bt=this;(navigator.clipboard?navigator.clipboard.writeText(code):Promise.reject()).then(function(){bt.textContent='@label8@';},function(){prompt('@label13@',code);});};
      };
      fetch('https://api.pokebonk.com/profile',{headers:h,redirect:'error',cache:'no-store'}).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(function(d){
      var p=d && d.profile;if(!p||!Array.isArray(p.shinies)||!Array.isArray(p.classics))throw Error('@label9@');
      var sh=p.shinies,cl=p.classics,a=enc(sh),b=enc(cl),code=a[0]||b[0]?['v2',a[0],b[0],a[1],b[1]].join('.'):'v1..',dest=T+'#sync='+code;
      if(w &&!w.closed){try{w.location.href=dest;return;}catch(e){}}
      show(dest,code,sh.length,cl.length,isF?'@label10@':'@label11@');
      }).catch(function(err){if(w &&!w.closed)try{w.close();}catch(e){}alert('@label12@ '+err.message);});
      };
    const compact = body.toString().replace('@digits@',alphabet).replace("'@order@'",encodeOrder.toString()).replace(/\r?\n\s*/g, '')
      .replace(/@label(\d+)@/g, (_,i)=>labels[i][column]);
    return 'javascript:(' + compact + ')(' + JSON.stringify(targetUrl) + ')';
  }

  // =========================================================================
  // 4. 纯 JS 离线 QR 二维码编码器（ISO/IEC 18004, Byte 模式, 容错 L, 版本 1..12）
  // =========================================================================
  const QR = (() => {
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    for (let i = 0, x = 1; i < 255; i++) {
      EXP[i] = x;
      EXP[i + 255] = x;
      LOG[x] = i;
      x = (x << 1) ^ (x & 128 ? 0x11d : 0);
    }
    const gfMul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

    function polyMul(p, q) {
      const r = new Uint8Array(p.length + q.length - 1);
      for (let i = 0; i < p.length; i++) {
        for (let j = 0; j < q.length; j++) r[i + j] ^= gfMul(p[i], q[j]);
      }
      return r;
    }

    function rsGenPoly(ecLen) {
      let g = new Uint8Array([1]);
      for (let i = 0; i < ecLen; i++) g = polyMul(g, new Uint8Array([1, EXP[i]]));
      return g;
    }

    function rsEncode(data, ecLen) {
      const gen = rsGenPoly(ecLen);
      const res = new Uint8Array(data.length + ecLen);
      res.set(data);
      for (let i = 0; i < data.length; i++) {
        const coef = res[i];
        if (!coef) continue;
        for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], coef);
      }
      return res.slice(data.length);
    }

    // EC Level L：版本 1..12 参数表 [totalData, ecPerBlock, [[count, dataPerBlock], ...]]
    const VER_L = [
      null,
      [19,  7,  [[1, 19]]],
      [34,  10, [[1, 34]]],
      [55,  15, [[1, 55]]],
      [80,  20, [[1, 80]]],
      [108, 26, [[1, 108]]],
      [136, 18, [[2, 68]]],
      [156, 20, [[2, 78]]],
      [194, 24, [[2, 97]]],
      [232, 30, [[2, 116]]],
      [274, 18, [[2, 68], [2, 69]]],
      [324, 20, [[4, 81]]],
      [370, 24, [[2, 92], [2, 93]]]
    ];

    const ALIGN = [
      null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
      [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58]
    ];

    function bchFormat(mask) {
      const data = (1 << 3) | mask; // EC Level L = 01
      let d = data << 10;
      const g = 0x537;
      for (let i = 4; i >= 0; i--) {
        if ((d >>> (i + 10)) & 1) d ^= g << i;
      }
      return ((data << 10) | d) ^ 0x5412;
    }

    function bchVersion(ver) {
      let d = ver << 12;
      const g = 0x1f25;
      for (let i = 5; i >= 0; i--) {
        if ((d >>> (i + 12)) & 1) d ^= g << i;
      }
      return (ver << 12) | d;
    }

    function makeCodewords(text) {
      const bytes = new TextEncoder().encode(text);
      let ver = 0;
      for (let v = 1; v < VER_L.length; v++) {
        const capBytes = VER_L[v][0] - (v <= 9 ? 2 : 3);
        if (bytes.length <= capBytes) { ver = v; break; }
      }
      if (!ver) throw new Error('文本过长，超出离线二维码支持容量');

      const [totalData, ecPerBlock, groups] = VER_L[ver];
      const bits = [];
      const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
      push(0b0100, 4); // Byte mode
      push(bytes.length, ver <= 9 ? 8 : 16);
      for (const b of bytes) push(b, 8);
      const maxBits = totalData * 8;
      for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
      while (bits.length % 8) bits.push(0);
      const data = new Uint8Array(totalData);
      for (let i = 0; i < bits.length; i += 8) {
        let v = 0;
        for (let b = 0; b < 8; b++) v = (v << 1) | bits[i + b];
        data[i >> 3] = v;
      }
      const pads = [0xec, 0x11];
      for (let i = bits.length >> 3, p = 0; i < totalData; i++, p ^= 1) data[i] = pads[p];

      // Split into blocks + compute RS
      const blocks = [];
      const ecs = [];
      let off = 0;
      for (const [cnt, sz] of groups) {
        for (let c = 0; c < cnt; c++) {
          const blk = data.slice(off, off + sz);
          off += sz;
          blocks.push(blk);
          ecs.push(rsEncode(blk, ecPerBlock));
        }
      }
      const finalBytes = [];
      const maxD = Math.max(...blocks.map(b => b.length));
      for (let i = 0; i < maxD; i++) {
        for (const b of blocks) if (i < b.length) finalBytes.push(b[i]);
      }
      for (let i = 0; i < ecPerBlock; i++) {
        for (const e of ecs) finalBytes.push(e[i]);
      }
      return { ver, finalBytes };
    }

    function buildBase(ver) {
      const n = 21 + 4 * (ver - 1);
      const mod = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
      const fix = Array.from({ length: n }, () => new Uint8Array(n));
      const set = (r, c, v) => {
        if (r < 0 || c < 0 || r >= n || c >= n) return;
        mod[r][c] = v ? 1 : 0;
        fix[r][c] = 1;
      };
      const finder = (r0, c0) => {
        for (let r = -1; r <= 7; r++) {
          for (let c = -1; c <= 7; c++) {
            const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
            const dark = inside && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
            set(r0 + r, c0 + c, dark);
          }
        }
      };
      finder(0, 0);
      finder(0, n - 7);
      finder(n - 7, 0);

      // Alignment patterns
      const pts = ALIGN[ver];
      for (const r0 of pts) {
        for (const c0 of pts) {
          if (fix[r0][c0]) continue;
          for (let r = -2; r <= 2; r++) {
            for (let c = -2; c <= 2; c++) {
              set(r0 + r, c0 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
            }
          }
        }
      }

      // Timing patterns
      for (let i = 8; i < n - 8; i++) {
        if (!fix[6][i]) set(6, i, (i & 1) === 0);
        if (!fix[i][6]) set(i, 6, (i & 1) === 0);
      }

      // Dark module & reserve format info
      set(n - 8, 8, 1);
      for (let i = 0; i < 9; i++) {
        if (!fix[8][i]) set(8, i, 0);
        if (!fix[i][8]) set(i, 8, 0);
      }
      for (let i = 0; i < 8; i++) {
        if (!fix[8][n - 1 - i]) set(8, n - 1 - i, 0);
        if (!fix[n - 1 - i][8]) set(n - 1 - i, 8, 0);
      }

      // Version info (ver >= 7)
      if (ver >= 7) {
        const vbits = bchVersion(ver);
        for (let i = 0; i < 18; i++) {
          const bit = (vbits >>> i) & 1;
          const a = Math.floor(i / 3), b = (i % 3) + n - 11;
          set(a, b, bit);
          set(b, a, bit);
        }
      }
      return { n, mod, fix };
    }

    function applyFormat(mod, n, mask) {
      const f = bchFormat(mask);
      const bit = i => (f >>> i) & 1;
      for (let i = 0; i <= 5; i++) mod[i][8] = bit(i);
      mod[7][8] = bit(6);
      mod[8][8] = bit(7);
      mod[8][7] = bit(8);
      for (let i = 9; i < 15; i++) mod[8][14 - i] = bit(i);
      for (let i = 0; i < 8; i++) mod[8][n - 1 - i] = bit(i);
      for (let i = 8; i < 15; i++) mod[n - 15 + i][8] = bit(i);
      mod[n - 8][8] = 1;
    }

    const maskFn = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (_, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    function penalty(mod, n) {
      let score = 0;
      const runLine = (get) => {
        for (let i = 0; i < n; i++) {
          let prev = get(i, 0), run = 1;
          for (let j = 1; j < n; j++) {
            const v = get(i, j);
            if (v === prev) { run++; }
            else { if (run >= 5) score += 3 + (run - 5); prev = v; run = 1; }
          }
          if (run >= 5) score += 3 + (run - 5);
        }
      };
      runLine((r, c) => mod[r][c]);
      runLine((c, r) => mod[r][c]);
      for (let r = 0; r < n - 1; r++) {
        for (let c = 0; c < n - 1; c++) {
          const s = mod[r][c] + mod[r][c + 1] + mod[r + 1][c] + mod[r + 1][c + 1];
          if (s === 0 || s === 4) score += 3;
        }
      }
      const pat1 = [1,0,1,1,1,0,1,0,0,0,0], pat2 = [0,0,0,0,1,0,1,1,1,0,1];
      const checkPat = (get) => {
        for (let i = 0; i < n; i++) {
          for (let j = 0; j <= n - 11; j++) {
            let m1 = true, m2 = true;
            for (let k = 0; k < 11; k++) {
              const v = get(i, j + k);
              if (v !== pat1[k]) m1 = false;
              if (v !== pat2[k]) m2 = false;
              if (!m1 && !m2) break;
            }
            if (m1) score += 40;
            if (m2) score += 40;
          }
        }
      };
      checkPat((r, c) => mod[r][c]);
      checkPat((c, r) => mod[r][c]);
      let dark = 0;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) dark += mod[r][c];
      const pct = (dark * 100) / (n * n);
      score += Math.floor(Math.abs(pct - 50) / 5) * 10;
      return score;
    }

    function encode(text) {
      const { ver, finalBytes } = makeCodewords(text);
      const { n, mod: base, fix } = buildBase(ver);
      const dataBits = [];
      for (const b of finalBytes) {
        for (let i = 7; i >= 0; i--) dataBits.push((b >>> i) & 1);
      }
      // Place data zigzag
      let bi = 0, up = true;
      for (let col = n - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        for (let i = 0; i < n; i++) {
          const r = up ? n - 1 - i : i;
          for (let dx = 0; dx < 2; dx++) {
            const c = col - dx;
            if (!fix[r][c]) base[r][c] = bi < dataBits.length ? dataBits[bi++] : 0;
          }
        }
        up = !up;
      }
      let best = null, bestScore = Infinity;
      for (let m = 0; m < 8; m++) {
        const grid = base.map((row, r) => row.map((v, c) => (fix[r][c] ? v : (v ^ (maskFn[m](r, c) ? 1 : 0)))));
        applyFormat(grid, n, m);
        const s = penalty(grid, n);
        if (s < bestScore) { bestScore = s; best = grid; }
      }
      return { ver, size: n, modules: best };
    }

    function drawToCanvas(canvas, text, targetPx) {
      const qr = encode(text);
      const quiet = 4;
      const total = qr.size + quiet * 2;
      const scale = Math.max(2, Math.floor((targetPx || 176) / total));
      const px = total * scale;
      canvas.width = px;
      canvas.height = px;
      canvas.style.width = Math.min(200, px) + 'px';
      canvas.style.height = Math.min(200, px) + 'px';
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = '#0f172a';
      for (let r = 0; r < qr.size; r++) {
        for (let c = 0; c < qr.size; c++) {
          if (qr.modules[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
      return qr;
    }

    return { encode, drawToCanvas };
  })();

  window.PBSyncCore=Object.freeze({parseInputText,encodeSyncCode,buildBookmarkletCode,getTargetUrl,QR});
})();
