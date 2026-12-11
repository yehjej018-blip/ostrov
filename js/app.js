/* Наш остров. Всё хранится в localStorage на телефоне, без сервера. */
(function () {
  const { DAY, ITEMS, IDEAS, QUESTIONS, milestones, comparisons, plural, fmt, addMonths } = window.OSTROV_DATA;
  const icons = window.OSTROV_ICONS; const ic = icons.icon;
  const KEY = 'ostrov-v1';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Хранилище ----------
  function blank() {
    return { v: 1, a: { name: '', avatar: '' }, b: { name: '', avatar: '' }, start: null, memories: [], letters: [], answers: {}, seen: [] };
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v) return Object.assign(blank(), s); } catch (e) {}
    return blank();
  }
  let S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Память телефона забита, фото не влезло'); }
  }
  const now = () => (window.__NOW__ ? window.__NOW__ : Date.now());
  const uid = () => Math.random().toString(36).slice(2, 9);
  const name = (w) => S[w].name || (w === 'a' ? 'Я' : 'Она');

  function toast(t) {
    const el = $('#toast'); el.textContent = t; el.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => (el.hidden = true), 2200);
  }
  function dateRu(ms, withYear = true) {
    return new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: withYear ? 'numeric' : undefined });
  }
  function dayKey(ms) { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parseStart(date, time) { const [y, m, d] = date.split('-').map(Number); const [h, mi] = (time || '00:00').split(':').map(Number); return new Date(y, m - 1, d, h || 0, mi || 0).getTime(); }
  function daysTogether() { return Math.floor((now() - S.start) / DAY); }
  function untilText(ms) {
    const d = Math.ceil((ms - now()) / DAY);
    if (d <= 0) return 'сегодня';
    if (d === 1) return 'завтра';
    return 'через ' + fmt(d) + ' ' + plural(d, 'день', 'дня', 'дней');
  }

  // ---------- Аватарки ----------
  let avatarTarget = null;
  function pickAvatar(w) { avatarTarget = w; $('#avatar-file').value = ''; $('#avatar-file').click(); }
  function resizeImage(file, size, cb) {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const k = Math.min(1, size / Math.max(img.width, img.height));
        const square = size <= 300;
        if (square) {
          const m = Math.min(img.width, img.height);
          c.width = c.height = size;
          c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size);
        } else {
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        }
        cb(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  }
  $('#avatar-file').addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f || !avatarTarget) return;
    resizeImage(f, 240, (url) => { S[avatarTarget].avatar = url; save(); paintAvatars(); });
  });
  function paintAvatars() {
    $$('[data-av], [data-avatar-pick]').forEach((el) => {
      const w = el.dataset.av || el.dataset.avatarPick;
      const url = S[w].avatar;
      if (url) { el.style.backgroundImage = 'url(' + url + ')'; el.classList.add('has'); el.innerHTML = ''; }
      else { el.style.backgroundImage = ''; el.classList.remove('has'); el.innerHTML = '<span>' + esc((S[w].name || (el.dataset.avatarPick && !el.dataset.av ? '+' : '?'))[0].toUpperCase()) + '</span>'; }
    });
  }
  $$('[data-avatar-pick]').forEach((b) => b.addEventListener('click', () => pickAvatar(b.dataset.avatarPick)));

  // ---------- Онбординг ----------
  function showOnboarding() {
    $('#onboarding').hidden = false; $('#app').hidden = true;
    $('#ob-date').max = dayKey(now());
    paintAvatars();
  }
  $('#ob-start').addEventListener('click', () => {
    const d = $('#ob-date').value;
    if (!d) { toast('Выбери дату, с которой вы вместе'); return; }
    S.a.name = $('#ob-name-a').value.trim();
    S.b.name = $('#ob-name-b').value.trim();
    S.start = parseStart(d, $('#ob-time').value);
    // старые вехи считаем уже увиденными, праздновать будем только новые
    S.seen = milestones(S.start).filter((m) => m.at <= now()).map((m) => m.id);
    save(); boot();
  });

  // ---------- Остров (рисунки-скетчи) ----------
  // Координаты в системе сцены 560 x 660: остров нарисован с отступом 180 сверху (место под маяк, шар, облака).
  const ST_W = 560, ST_H = 660, OFF = 180;
  const T0 = [270, 8], RU = [285, 122], RV = [-265, 117]; // углы ромба на картинке острова
  const P = (u, v) => [T0[0] + u * RU[0] + v * RV[0], OFF + T0[1] + u * RU[1] + v * RV[1]];
  function season() { const m = new Date(now()).getMonth(); return m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn'; }
  function night() { const h = new Date(now()).getHours(); return h >= 18 || h < 7; }

  // где стоит каждый предмет (u, v на ромбе) и какой он ширины в сцене
  const PLACE = {
    sprout: { at: [0.95, 0.55], w: 34 }, flowers: { at: [0.22, 0.88], w: 46 }, bench: { at: [0.3, 0.6], w: 74 },
    lamp: { at: [0.1, 0.42], w: 34 }, house: { at: [0.22, 0.22], w: 158 }, tree: { at: [0.66, 0.12], w: 88 },
    pond: { at: [0.72, 0.68], w: 138, dy: 26 }, lighthouse: { at: [0.92, 0.3], w: 50 }, swing: { at: [0.55, 0.98], w: 84 },
  };
  // мелкие детали, которые всегда на острове (чб), часть появляется с днями
  const DECOR = [
    { src: 'stones', at: [0.04, 0.2], w: 40, day: 0 },
    { src: 'mushrooms', at: [0.5, 0.72], w: 34, day: 14 },
    { src: 'stones', at: [0.84, 0.97], w: 30, day: 0 },
    { src: 'mushrooms', at: [0.9, 0.08], w: 28, day: 40 },
    { src: 'mailbox', at: [0.42, 0.3], w: 26, day: 100, id: 'mailbox' },
    { src: 'cat', at: [0.36, 0.52], w: 40, day: 60, id: 'cat' },
  ];
  const MEM_SPOTS = [[0.62, 0.5], [0.12, 0.95], [0.98, 0.98], [0.3, 0.3], [0.8, 0.46], [0.72, 0.99]];
  const pct = (x, total) => (x / total * 100).toFixed(2) + '%';
  const at = (x, y, w) => `left:${pct(x, ST_W)};top:${pct(y, ST_H)};width:${pct(w, ST_W)}`;
  function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
  function memPos(m, i) {
    if (m.pos) return m.pos;
    const sp = MEM_SPOTS[i] || [0.15 + (hash(m.id) % 70) / 100, 0.15 + (hash(m.id + 'v') % 70) / 100];
    const [x, y] = P(...sp); return { x, y };
  }

  function isFresh(item, days) {
    const got = ITEMS.filter((i) => i.day <= days);
    const last = got[got.length - 1];
    return (last && last.id === item.id) || days - item.day < 30;
  }

  let firstRender = true;
  function renderIsland() {
    const days = daysTogether();
    const has = (id) => ITEMS.find((i) => i.id === id).day <= days;
    const st = $('#island');
    const sea = season(), isNight = night();
    const parts = [`<img class="base bw" src="img/island.webp" alt="" style="left:0;top:${pct(OFF, ST_H)};width:100%">`];
    // небо: облака, птицы, луна ночью
    parts.push(`<img class="sky cloud c1 bw" src="img/cloud.webp" alt="" style="${at(90, 70, 120)}">`, `<img class="sky cloud c2 bw" src="img/cloud.webp" alt="" style="${at(420, 40, 90)}">`);
    if (isNight) parts.push(`<img class="sky moon color" src="img/moon.webp" alt="" style="${at(470, 120, 54)}">`);
    else parts.push(`<img class="sky bird b1 bw" src="img/bird.webp" alt="" style="${at(-40, 120, 34)}">`, `<img class="sky bird b2 bw" src="img/bird.webp" alt="" style="${at(-40, 90, 24)}">`);
    const draw = [];
    ITEMS.forEach((it) => {
      if (!has(it.id) || it.id === 'floor2' || it.id === 'balloon') return;
      const pl = PLACE[it.id];
      const [x, y0] = P(...pl.at); const y = y0 + (pl.dy || 0);
      let src = it.id, label = it.name, day = it.day, fresh = isFresh(it, days);
      if (it.id === 'house' && has('floor2')) { src = 'house2'; const f2 = ITEMS.find((i) => i.id === 'floor2'); label = 'домик со вторым этажом'; day = f2.day; fresh = isFresh(f2, days); }
      draw.push({ y, html: `<img class="obj o-${it.id} ${fresh ? 'color' : 'bw'}" data-item="${esc(label)}" data-day="${day}" data-x="${x}" data-y="${y}" data-w="${pl.w}" src="img/${src}.webp" alt="${esc(label)}" style="${at(x, y, pl.w)}">` });
      if (it.id === 'house') {
        const h = pl.w * (src === 'house2' ? 391 : 324) / 360;
        const cx = x - pl.w / 2 + (src === 'house2' ? 0.77 : 0.755) * pl.w, cy = y - h + (src === 'house2' ? 0.115 : 0.02) * h;
        draw.push({ y: y + 1, html: `<span class="smoke" style="${at(cx, cy, 18)}"><i></i><i></i><i></i></span>` });
        if (isNight) draw.push({ y: y + 1, html: `<span class="glow" style="${at(x, y - h * 0.3, pl.w * 1.3)}"></span>` });
      }
      if (it.id === 'lamp' && isNight) draw.push({ y: y + 1, html: `<span class="glow lampglow" style="${at(x, y - 100, 70)}"></span>` });
      if (it.id === 'flowers' && sea !== 'winter') draw.push({ y: y - 30, html: `<img class="bfly color" src="img/butterfly.webp" alt="" style="${at(x + 10, y - 40, 26)}">` });
    });
    DECOR.forEach((d) => {
      if (days < d.day) return;
      const [x, y] = P(...d.at);
      const flag = d.id === 'mailbox' && S.letters.some((l) => l.openAt > now());
      draw.push({ y, html: `<img class="obj deco ${d.id ? 'd-' + d.id : ''} ${flag ? 'color' : 'bw'}" ${d.id ? `data-deco="${d.id}"` : ''} src="img/${d.src}.webp" alt="" style="${at(x, y, d.w)}">` });
    });
    S.memories.forEach((m, i) => {
      const p = memPos(m, i);
      const inner = m.photo
        ? `<span class="polaroid" style="--r:${(hash(m.id) % 9) - 4}deg"><img src="${m.photo}" alt="" draggable="false"><b>${esc(m.title)}</b></span>`
        : `<span class="board"><img src="img/sign.webp" alt="" draggable="false"><b>${esc(m.title)}</b></span>`;
      draw.push({ y: p.y, html: `<button class="mem color" data-mem="${m.id}" style="left:${pct(p.x, ST_W)};top:${pct(p.y, ST_H)}">${inner}</button>` });
    });
    draw.sort((a, b) => a.y - b.y).forEach((d) => parts.push(d.html));
    if (has('balloon')) parts.push(`<img class="obj float ${isFresh(ITEMS.find((i) => i.id === 'balloon'), days) ? 'color' : 'bw'}" data-item="воздушный шар" data-day="1000" src="img/balloon.webp" alt="" style="left:84%;top:30%;width:${pct(80, ST_W)}">`);
    if (isNight) for (let i = 0; i < 10; i++) { const [x, y] = P(Math.random(), Math.random()); parts.push(`<span class="firefly" style="left:${pct(x, ST_W)};top:${pct(y - 30 - Math.random() * 40, ST_H)};animation-delay:${-Math.random() * 4}s"></span>`); }
    st.innerHTML = parts.join('');
    st.classList.toggle('intro', firstRender); firstRender = false;
    st.querySelectorAll('.obj, .mem, .deco').forEach((el, i) => el.style.setProperty('--d', (i * 0.07).toFixed(2) + 's'));
    const wrap = $('#island-wrap');
    wrap.classList.toggle('is-night', isNight);
    wrap.dataset.season = sea;
    $('#snow').hidden = sea !== 'winter';
  }

  // Нажатия по острову: предметы, кот, почтовый ящик (через делегирование, чтобы работало с зумом и перетаскиванием)
  function onIslandTap(target) {
    const mem = target.closest('[data-mem]');
    if (mem) { openMemory(mem.dataset.mem); return; }
    const deco = target.closest('[data-deco]');
    if (deco) {
      wiggle(deco);
      if (deco.dataset.deco === 'cat') { toast('мур-мур'); burst(deco, 3); }
      if (deco.dataset.deco === 'mailbox') { const n = S.letters.filter((l) => l.openAt > now()).length; toast(n ? 'В капсуле ' + fmt(n) + ' ' + plural(n, 'письмо', 'письма', 'писем') : 'Писем пока нет'); }
      return;
    }
    const el = target.closest('[data-item]');
    if (!el) return;
    wiggle(el);
    el.classList.add('peek'); setTimeout(() => el.classList.remove('peek'), 2400);
    toast(el.dataset.item + ', с ' + el.dataset.day + '-го дня');
    if (el.classList.contains('o-house') && Z.s < 1.5) zoomToStage(+el.dataset.x, +el.dataset.y - (+el.dataset.w) * 0.45, 2.6);
  }
  function wiggle(el) { el.classList.remove('wig'); void el.offsetWidth; el.classList.add('wig'); }

  // ---------- Зум и перетаскивание ----------
  const Z = { s: 1, x: 0, y: 0 };
  function stageBox() { const w = $('#island-wrap'); return { w: w.clientWidth, h: $('#island').offsetHeight }; }
  function clampZ() {
    const { w, h } = stageBox();
    Z.s = Math.max(1, Math.min(4, Z.s));
    Z.x = Math.min(0, Math.max(w - w * Z.s, Z.x));
    Z.y = Math.min(0, Math.max(h - h * Z.s, Z.y));
  }
  function applyZ(anim) {
    clampZ();
    const st = $('#island');
    st.classList.toggle('anim', !!anim);
    st.style.transform = `translate(${Z.x}px, ${Z.y}px) scale(${Z.s})`;
    $('#island-wrap').classList.toggle('zoomed', Z.s > 1.02);
  }
  function zoomAt(px, py, s, anim) { // px, py: точка в координатах рамки
    const k = s / Z.s; Z.x = px - (px - Z.x) * k; Z.y = py - (py - Z.y) * k; Z.s = s; applyZ(anim);
  }
  function zoomToStage(sx, sy, s) { // sx, sy: точка в координатах сцены 560x660
    const { w, h } = stageBox();
    Z.s = s; Z.x = w / 2 - (sx / ST_W) * w * s; Z.y = h / 2 - (sy / ST_H) * h * s; applyZ(true);
  }
  function resetZoom() { Z.s = 1; Z.x = 0; Z.y = 0; applyZ(true); }

  (function gestures() {
    const wrap = $('#island-wrap');
    const pts = new Map();
    let mode = null, start = null, moved = false, drag = null, lastTap = 0, lastTapXY = null, downTarget = null;
    const local = (e) => { const r = wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    ['gesturestart', 'gesturechange'].forEach((t) => wrap.addEventListener(t, (e) => e.preventDefault()));
    wrap.addEventListener('pointerdown', (e) => {
      if (!S.hint) { S.hint = 1; save(); $('#island-hint').classList.add('gone'); }
      if (e.target.closest('#zoom-out')) return;
      pts.set(e.pointerId, local(e));
      if (pts.size === 1) downTarget = e.target;
      wrap.setPointerCapture && wrap.setPointerCapture(e.pointerId);
      moved = false;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        mode = 'pinch'; drag = null;
        start = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: Z.s, x: Z.x, y: Z.y, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      } else {
        const memEl = e.target.closest('.mem');
        start = { p: local(e), x: Z.x, y: Z.y, t: Date.now() };
        if (memEl) { mode = 'mem'; const m = S.memories.find((x) => x.id === memEl.dataset.mem); drag = { el: memEl, m, i: S.memories.indexOf(m), p0: memPos(m, S.memories.indexOf(m)) }; }
        else mode = Z.s > 1.02 ? 'pan' : 'tap';
      }
    });
    wrap.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, local(e));
      if (mode === 'pinch' && pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const s = Math.max(1, Math.min(4, start.s * d / start.d));
        Z.s = start.s; Z.x = start.x + (c[0] - start.c[0]); Z.y = start.y + (c[1] - start.c[1]);
        zoomAt(c[0], c[1], s); moved = true; e.preventDefault(); return;
      }
      const p = local(e); const dx = p[0] - start.p[0], dy = p[1] - start.p[1];
      if (!moved && Math.hypot(dx, dy) < 7) return;
      moved = true;
      if (mode === 'mem' && drag) {
        const { w, h } = stageBox();
        const nx = Math.max(10, Math.min(ST_W - 10, drag.p0.x + dx / Z.s / w * ST_W));
        const ny = Math.max(OFF + 40, Math.min(ST_H - 10, drag.p0.y + dy / Z.s / h * ST_H));
        drag.el.style.left = pct(nx, ST_W); drag.el.style.top = pct(ny, ST_H);
        drag.el.classList.add('dragging'); drag.np = { x: nx, y: ny }; e.preventDefault();
      } else if (mode === 'pan') { Z.x = start.x + dx; Z.y = start.y + dy; applyZ(false); e.preventDefault(); }
    }, { passive: false });
    const end = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (mode === 'pinch') { if (pts.size === 0) { mode = null; if (Z.s < 1.08) resetZoom(); } else { const p = [...pts.values()][0]; start = { p, x: Z.x, y: Z.y }; mode = Z.s > 1.02 ? 'pan' : 'tap'; } return; }
      if (drag && drag.np) {
        drag.m.pos = drag.np; save(); drag.el.classList.remove('dragging'); toast('Переставил'); drag = null; mode = null; setTimeout(renderIsland, 0); return;
      }
      drag = null;
      if (!moved && e.type === 'pointerup') {
        const p = local(e), t = Date.now();
        if (t - lastTap < 320 && lastTapXY && Math.hypot(p[0] - lastTapXY[0], p[1] - lastTapXY[1]) < 30) {
          lastTap = 0; if (Z.s > 1.02) resetZoom(); else zoomAt(p[0], p[1], 2.4, true); return;
        }
        lastTap = t; lastTapXY = p;
        onIslandTap(downTarget || e.target);
      }
      mode = null;
    };
    wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
    $('#zoom-out').addEventListener('click', resetZoom);
  })();

  function makeSnow() {
    const el = $('#snow'); if (el.childElementCount) return;
    for (let i = 0; i < 26; i++) {
      const f = document.createElement('i');
      f.style.left = Math.random() * 100 + '%';
      f.style.animationDelay = -Math.random() * 10 + 's';
      f.style.animationDuration = 7 + Math.random() * 6 + 's';
      f.style.width = f.style.height = (8 + Math.random() * 10).toFixed(0) + 'px';
      f.innerHTML = ic('snow');
      el.appendChild(f);
    }
  }

  // Летящие сердечки (тап по сердцу, коту, праздник)
  function burst(fromEl, n = 9) {
    const r = fromEl.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const h = document.createElement('span');
      h.className = 'fly-heart'; h.innerHTML = icons.I.heart();
      h.style.left = r.left + r.width / 2 + 'px'; h.style.top = r.top + r.height / 2 + 'px';
      h.style.setProperty('--dx', (Math.random() * 160 - 80).toFixed(0) + 'px');
      h.style.setProperty('--dy', (-120 - Math.random() * 160).toFixed(0) + 'px');
      h.style.setProperty('--rot', (Math.random() * 60 - 30).toFixed(0) + 'deg');
      h.style.animationDelay = (i * 0.05).toFixed(2) + 's';
      h.style.fontSize = (16 + Math.random() * 18).toFixed(0) + 'px';
      document.body.appendChild(h); setTimeout(() => h.remove(), 1800);
    }
  }

  // ---------- Главная ----------
  function renderHead() {
    const d = daysTogether();
    const suf = ' ' + plural(d, 'день', 'дня', 'дней') + ' вместе';
    if (!renderHead.done) { renderHead.done = true; countUp($('#days-big'), d, suf); } else $('#days-big').textContent = fmt(d) + suf;
    $('#love-n').innerHTML = S.love ? ic('heart') + ' ' + fmt(S.love) : '';
    $('#names').textContent = name('a') + ' и ' + name('b');
    $('#since').textContent = 'с ' + dateRu(S.start);
  }
  function nextMile() { return milestones(S.start).find((m) => m.at > now()); }
  function prevMileAt() { const p = milestones(S.start).filter((m) => m.at <= now()); return p.length ? p[p.length - 1].at : S.start; }
  function renderNext() {
    const m = nextMile(); if (!m) { $('#next-card').innerHTML = ''; return; }
    const from = prevMileAt();
    const pct = Math.max(2, Math.min(100, ((now() - from) / (m.at - from)) * 100));
    const nextItem = ITEMS.find((i) => i.day > daysTogether());
    $('#next-card').innerHTML = `<div class="muted">Следующая веха</div><div class="next-title">${esc(m.title)}</div><div class="muted">${untilText(m.at)}, ${dateRu(m.at, false)}</div><div class="bar"><i style="width:${pct}%"></i></div>${nextItem ? `<div class="muted small">На острове появится ${esc(nextItem.name)} на ${fmt(nextItem.day)}-й день</div>` : ''}`;
  }
  function renderMemories() {
    if (!S.memories.length) { $('#memories').innerHTML = '<p class="muted center small">Добавь первое воспоминание: каток, первое свидание, смешной вечер. Оно встанет табличкой на остров.</p>'; return; }
    $('#memories').innerHTML = '<h3 class="sub-title">Воспоминания</h3>' + S.memories.slice().reverse().map((m) => `<button class="mem-row glass" data-open-mem="${m.id}">${m.photo ? `<img src="${m.photo}" alt="">` : `<span class="emo">${memIcon(m)}</span>`}<span><b>${esc(m.title)}</b><br><span class="muted small">${m.date ? dateRu(m.date) : ''}</span></span></button>`).join('');
    $$('[data-open-mem]').forEach((b) => b.addEventListener('click', () => openMemory(b.dataset.openMem)));
  }

  function memIcon(m) { return ic(m.icon || 'heart'); }

  // ---------- Диалоги ----------
  const dlg = $('#dlg');
  function openDialog(html, onReady) {
    dlg.innerHTML = html;
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeDialog));
    onReady && onReady(dlg);
  }
  function closeDialog() { if (dlg.open && dlg.close) dlg.close(); dlg.removeAttribute('open'); }

  let memPhoto = '';
  $('#add-memory').addEventListener('click', () => {
    memPhoto = '';
    openDialog(`<h3>Воспоминание на остров</h3>
      <label class="field">Что было<input id="m-title" maxlength="28" placeholder="каток, первый снег..."></label>
      <label class="field">Когда<input id="m-date" type="date" value="${dayKey(now())}"></label>
      <div class="field">Значок, если без фото</div>
      <div class="icon-pick">${icons.MEM_ICONS.map((n, i) => `<label><input type="radio" name="mi" value="${n}" ${i ? '' : 'checked'}>${ic(n)}</label>`).join('')}</div>
      <button class="btn btn-ic" id="m-photo">${ic('camera')} Добавить фото</button>
      <img id="m-prev" class="m-prev" hidden alt="">
      <div class="dlg-actions"><button class="btn" data-close>Отмена</button><button class="btn primary" id="m-save">На остров</button></div>`, () => {
      $('#m-photo').addEventListener('click', () => { $('#memory-file').value = ''; $('#memory-file').click(); });
      $('#m-save').addEventListener('click', () => {
        const title = $('#m-title').value.trim(); if (!title) { toast('Напиши, что было'); return; }
        const dv = $('#m-date').value;
        S.memories.push({ id: uid(), title, date: dv ? parseStart(dv, '12:00') : now(), icon: (document.querySelector('input[name=mi]:checked') || {}).value || 'heart', photo: memPhoto });
        save(); closeDialog(); renderAll(); toast(memPhoto ? 'Фотка на острове, её можно двигать' : 'Табличка на острове, её можно двигать');
      });
    });
  });
  $('#memory-file').addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    resizeImage(f, 900, (url) => { memPhoto = url; const p = $('#m-prev'); if (p) { p.src = url; p.hidden = false; } });
  });
  function openMemory(id) {
    const m = S.memories.find((x) => x.id === id); if (!m) return;
    openDialog(`${m.photo ? `<img class="m-big" src="${m.photo}" alt="">` : `<div class="emo-big">${memIcon(m)}</div>`}
      <h3>${esc(m.title)}</h3><p class="muted">${m.date ? dateRu(m.date) : ''}, ${fmt(Math.floor((m.date - S.start) / DAY))}-й день вместе</p>
      ${m.pos ? '<button class="btn small-btn link-btn" id="m-repos">Вернуть на место</button>' : ''}
      <div class="dlg-actions"><button class="btn danger" id="m-del">Убрать</button><button class="btn primary" data-close>Закрыть</button></div>`, () => {
      const rp = $('#m-repos'); if (rp) rp.addEventListener('click', () => { delete m.pos; save(); closeDialog(); renderIsland(); });
      $('#m-del').addEventListener('click', () => { if (!confirm('Убрать воспоминание с острова?')) return; S.memories = S.memories.filter((x) => x.id !== id); save(); closeDialog(); renderAll(); });
    });
  }

  // ---------- Вехи ----------
  function renderCounters() {
    const ms = now() - S.start;
    $('#counters').innerHTML = [
      [fmt(ms / DAY), plural(Math.floor(ms / DAY), 'день', 'дня', 'дней')],
      [fmt(ms / (7 * DAY)), plural(Math.floor(ms / (7 * DAY)), 'неделя', 'недели', 'недель')],
      [fmt(ms / 3600000), plural(Math.floor(ms / 3600000), 'час', 'часа', 'часов')],
      [fmt(ms / 60000), plural(Math.floor(ms / 60000), 'минута', 'минуты', 'минут')],
    ].map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('');
  }
  function renderMiles() {
    renderCounters();
    const all = milestones(S.start);
    const icon = { days: ic('calendar'), fun: ic('dice'), year: ic('cake'), weird: ic('ufo'), first: ic('snow') };
    const future = all.filter((m) => m.at > now()).slice(0, 14);
    const past = all.filter((m) => m.at <= now()).reverse();
    const row = (m, done, i) => `<button class="mile glass ${done ? "done" : i === 0 ? "soon" : ""}" data-mile="${esc(m.id)}"><span class="mi">${icon[m.kind]}</span><span class="mt"><b>${esc(m.title)}</b><span class="muted small">${done ? dateRu(m.at) : untilText(m.at) + ', ' + dateRu(m.at)}${m.item ? ' · на острове: ' + esc(m.item) : ''}</span></span><span class="mc">${done ? ic('check') : ''}</span></button>`;
    $('#miles-list').innerHTML = '<h3 class="sub-title">Впереди</h3>' + future.map((m, i) => row(m, false, i)).join('') + (past.length ? '<h3 class="sub-title">Уже были</h3>' + past.map((m) => row(m, true)).join('') : '');
    $$('[data-mile]').forEach((b) => b.addEventListener('click', () => {
      const m = all.find((x) => x.id === b.dataset.mile);
      if (m.at <= now()) celebrate(m); else toast(m.title + ': ' + untilText(m.at));
    }));
  }

  // ---------- Праздник ----------
  function celebrate(m) {
    const el = $('#celebrate');
    const elapsed = m.at - S.start;
    const idea = IDEAS[Math.floor(m.at / DAY) % IDEAS.length];
    const conf = Array.from({ length: 36 }, () => `<i style="left:${Math.random() * 100}%;animation-delay:${-Math.random() * 3}s;background:${['#ff8fb1', '#c49bff', '#ffd36b', '#8fd3ff'][Math.floor(Math.random() * 4)]}"></i>`).join('');
    el.innerHTML = `<div class="confetti">${conf}</div><div class="cel-inner">
      ${celPic(m)}
      ${m.item ? `<div class="chip">Новое на острове: ${esc(m.item)}</div>` : ''}
      <div class="cel-title">${esc(m.title)}</div>
      <div class="muted">${dateRu(m.at)}</div>
      ${m.sub ? `<div class="muted small">${esc(m.sub)}</div>` : ''}
      <div class="glass cel-list">${comparisons(elapsed).map((c) => `<div>${esc(c)}</div>`).join('')}</div>
      <div class="glass cel-idea">Идея на сегодня: ${esc(idea)}</div>
      <button class="btn primary" id="cel-share">Поделиться</button>
      <button class="btn" id="cel-close">Круто</button></div>`;
    el.hidden = false;
    setTimeout(() => { const t = el.querySelector('.cel-title'); t && burst(t, 14); }, 350);
    $('#cel-close').addEventListener('click', () => (el.hidden = true));
    $('#cel-share').addEventListener('click', () => {
      const text = `${name('a')} и ${name('b')}: ${m.title} вместе! ${comparisons(elapsed)[1]} 💗`;
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Текст скопирован'));
    });
  }
  function celPic(m) {
    const it = m.item && ITEMS.find((i) => i.name === m.item);
    const src = it ? (it.id === 'floor2' ? 'house2' : it.id) : null;
    return src ? `<img class="cel-pic color" src="img/${src}.webp" alt="">` : `<div class="cel-emoji">${ic('sparkle')}</div>`;
  }
  function checkNewMiles() {
    const fresh = milestones(S.start).filter((m) => m.at <= now() && !S.seen.includes(m.id));
    if (!fresh.length) return;
    S.seen.push(...fresh.map((m) => m.id)); save();
    celebrate(fresh[fresh.length - 1]);
  }

  // ---------- Капсула ----------
  function nextAnniversary() {
    let y = 1; while (addMonths(S.start, 12 * y) <= now()) y++;
    return addMonths(S.start, 12 * y);
  }
  function renderCapsule() {
    const sealed = S.letters.filter((l) => l.openAt > now());
    const soon = sealed.length ? Math.min(...sealed.map((l) => l.openAt)) : nextAnniversary();
    $('#capsule-head').innerHTML = `<div class="chip">Откроется ${new Date(soon).toLocaleDateString('ru-RU')}</div><div class="muted">${untilText(soon)}</div><div class="muted small">${sealed.length ? fmt(sealed.length) + ' ' + plural(sealed.length, 'письмо', 'письма', 'писем') + ' внутри' : 'Пока пусто. Напишите друг другу, прочитаете в годовщину.'}</div>`;
    $('#letters').innerHTML = S.letters.slice().sort((a, b) => a.openAt - b.openAt).map((l) => {
      const open = l.openAt <= now();
      return `<button class="letter glass ${open ? 'open' : ''}" data-letter="${l.id}"><span><b>От: ${esc(name(l.from))}</b><br><span class="muted small">${open ? 'открыто ' + dateRu(l.openAt) : 'запечатано ' + dateRu(l.sealedAt, false) + ', откроется ' + dateRu(l.openAt)}</span></span><span class="l-ic">${open ? ic('letter') : ic('lock')}</span></button>`;
    }).join('');
    $$('[data-letter]').forEach((b) => b.addEventListener('click', () => {
      const l = S.letters.find((x) => x.id === b.dataset.letter);
      if (l.openAt > now()) { toast('Откроется ' + untilText(l.openAt)); return; }
      openDialog(`<h3>От: ${esc(name(l.from))}</h3><p class="muted small">написано ${dateRu(l.sealedAt)}</p><div class="letter-text">${esc(l.text).replace(/\n/g, '<br>')}</div><div class="dlg-actions"><button class="btn primary" data-close>Закрыть</button></div>`);
    }));
    renderQuestion();
  }
  $('#write-letter').addEventListener('click', () => {
    openDialog(`<h3>Письмо в будущее</h3>
      <div class="seg"><label><input type="radio" name="lf" value="a" checked> от ${esc(name('a'))}</label><label><input type="radio" name="lf" value="b"> от ${esc(name('b'))}</label></div>
      <textarea id="l-text" rows="7" placeholder="Что ты хочешь сказать через год?"></textarea>
      <label class="field">Открыть<input id="l-open" type="date" value="${dayKey(nextAnniversary())}" min="${dayKey(now() + DAY)}"></label>
      <p class="muted small">После запечатывания прочитать не получится до этой даты. Даже автору.</p>
      <div class="dlg-actions"><button class="btn" data-close>Отмена</button><button class="btn primary" id="l-save">Запечатать</button></div>`, () => {
      $('#l-save').addEventListener('click', () => {
        const text = $('#l-text').value.trim(); if (!text) { toast('Письмо пустое'); return; }
        const d = $('#l-open').value; if (!d) return;
        S.letters.push({ id: uid(), from: document.querySelector('input[name=lf]:checked').value, text, sealedAt: now(), openAt: parseStart(d, '00:00') });
        save(); closeDialog(); renderCapsule(); toast('Запечатано до ' + dateRu(parseStart(d, '00:00')));
      });
    });
  });

  // Вопрос дня: оба отвечают на одном телефоне, ответы видны, когда ответили оба
  function renderQuestion() {
    const k = dayKey(now());
    const q = QUESTIONS[daysTogether() % QUESTIONS.length];
    const ans = S.answers[k] || {};
    const both = ans.a && ans.b;
    const cell = (w) => `<div class="qa"><div class="avatar sm" data-av="${w}"></div><div class="qa-b">${both ? esc(ans[w]) : ans[w] ? `<span class="muted">${ic('check')} ответ есть, ждём второго</span>` : `<button class="btn small-btn" data-answer="${w}">Ответить за ${esc(name(w))}</button>`}</div></div>`;
    $('#qday').innerHTML = `<div class="q">${esc(q)}</div>${cell('a')}${cell('b')}${both ? '' : '<p class="muted small">Ответы откроются, когда ответите оба</p>'}`;
    paintAvatars();
    $$('[data-answer]').forEach((b) => b.addEventListener('click', () => {
      const w = b.dataset.answer;
      openDialog(`<h3>${esc(q)}</h3><p class="muted small">Отвечает ${esc(name(w))}. Второй не подглядывает</p><textarea id="q-text" rows="4"></textarea><div class="dlg-actions"><button class="btn" data-close>Отмена</button><button class="btn primary" id="q-save">Ответить</button></div>`, () => {
        $('#q-save').addEventListener('click', () => {
          const t = $('#q-text').value.trim(); if (!t) return;
          S.answers[k] = Object.assign({}, S.answers[k], { [w]: t }); save(); closeDialog(); renderQuestion();
        });
      });
    }));
  }

  // ---------- Мы ----------
  function renderUs() {
    $('#us-name-a').value = S.a.name; $('#us-name-b').value = S.b.name;
    const d = new Date(S.start);
    $('#us-date').value = dayKey(S.start); $('#us-time').value = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  $('#us-save').addEventListener('click', () => {
    S.a.name = $('#us-name-a').value.trim(); S.b.name = $('#us-name-b').value.trim();
    if ($('#us-date').value) S.start = parseStart($('#us-date').value, $('#us-time').value);
    S.seen = milestones(S.start).filter((m) => m.at <= now()).map((m) => m.id);
    save(); renderAll(); toast('Сохранено');
  });
  // ---------- Вкладки ----------
  $$('.tabbar button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  function showTab(t) {
    $$('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
    ['island', 'miles', 'capsule', 'us'].forEach((x) => ($('#tab-' + x).hidden = x !== t));
    if (t === 'miles') renderMiles();
    if (t === 'capsule') renderCapsule();
    if (t === 'us') renderUs();
    window.scrollTo(0, 0);
  }

  // Сердечко в шапке: тап отправляет сердечки и считает их
  $('#love').addEventListener('click', (e) => {
    S.love = (S.love || 0) + 1; save(); burst(e.currentTarget, 10);
    const n = S.love; $('#love-n').innerHTML = ic('heart') + ' ' + fmt(n);
    if (n === 1 || n % 50 === 0) toast(fmt(n) + ' ' + plural(n, 'сердечко', 'сердечка', 'сердечек') + ' на острове');
  });

  // Счётчик дней накручивается при открытии
  function countUp(el, to, suffix) {
    if (window.__NOW__ || to < 2) { el.textContent = fmt(to) + suffix; return; }
    const t0 = performance.now(), dur = 1100;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur); const v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = fmt(v) + suffix; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  $$('[data-ic]').forEach((el) => (el.innerHTML = ic(el.dataset.ic)));

  function renderAll() { renderHead(); renderIsland(); renderNext(); renderMemories(); paintAvatars(); }
  function boot() {
    if (!S.start) { showOnboarding(); return; }
    $('#onboarding').hidden = true; $('#app').hidden = false;
    makeSnow(); if (S.hint) $('#island-hint').hidden = true; renderAll(); showTab('island'); checkNewMiles();
  }
  boot();
  setInterval(() => { if (S.start && !$('#tab-island').hidden) { renderHead(); renderNext(); } }, 60000);

  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !window.__NOW__) {
    navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
    // новая версия встала: перезагружаем один раз, чтобы сразу показать её
    const hadCtrl = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl && !reloaded) { reloaded = true; location.reload(); } });
  }
})();
