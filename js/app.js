/* Наш остров. Всё хранится в localStorage на телефоне, без сервера. */
(function () {
  const { DAY, ITEMS, IDEAS, QUESTIONS, milestones, comparisons, plural, fmt, addMonths } = window.OSTROV_DATA;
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

  // ---------- Остров (SVG) ----------
  const P = (u, v) => [200 + (u - v) * 165, 120 + (u + v) * 82]; // изометрия
  function season() { const m = new Date(now()).getMonth(); return m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn'; }
  function night() { const h = new Date(now()).getHours(); return h >= 18 || h < 7; }

  const SVGI = {
    sprout: ([x, y]) => `<g><path d="M${x} ${y} q-2 -14 0 -20" stroke="#5fae5a" stroke-width="3" fill="none"/><ellipse cx="${x - 6}" cy="${y - 18}" rx="7" ry="4" fill="#7cd36b" transform="rotate(-25 ${x - 6} ${y - 18})"/><ellipse cx="${x + 6}" cy="${y - 20}" rx="7" ry="4" fill="#8be07a" transform="rotate(25 ${x + 6} ${y - 20})"/></g>`,
    flowers: ([x, y], w) => [[-14, 0], [0, 6], [12, -2], [-4, -8]].map(([dx, dy], i) => `<g><line x1="${x + dx}" y1="${y + dy}" x2="${x + dx}" y2="${y + dy - 10}" stroke="#5a9" stroke-width="2"/><circle cx="${x + dx}" cy="${y + dy - 12}" r="4" fill="${w ? '#e8eefc' : ['#ff8fb1', '#ffd36b', '#c49bff', '#ff9e6b'][i]}"/></g>`).join(''),
    bench: ([x, y]) => `<g><rect x="${x - 22}" y="${y - 16}" width="44" height="5" rx="2" fill="#a0673e"/><rect x="${x - 22}" y="${y - 28}" width="44" height="6" rx="2" fill="#b77846"/><rect x="${x - 19}" y="${y - 12}" width="4" height="12" fill="#6b4226"/><rect x="${x + 15}" y="${y - 12}" width="4" height="12" fill="#6b4226"/></g>`,
    lamp: ([x, y], w, n) => `<g><rect x="${x - 2}" y="${y - 52}" width="4" height="52" fill="#3a3550"/><rect x="${x - 8}" y="${y - 66}" width="16" height="16" rx="3" fill="${n ? '#ffd36b' : '#f3e7c0'}" stroke="#3a3550" stroke-width="2"/>${n ? `<circle cx="${x}" cy="${y - 58}" r="26" fill="url(#glow)"/>` : ''}</g>`,
    house: ([x, y], w, n, two) => {
      const wall = '#d39662', wall2 = '#b07343', roof = w ? '#f4f7ff' : '#d4635a', roofSide = w ? '#dbe3fa' : '#b24e46', win = n ? '#ffd36b' : '#cfeaff';
      const h = two ? 88 : 54;
      const Lw = (t, hh) => [x - 44 * t, y - 22 * t - hh];
      const Rw = (t, hh) => [x + 40 * t, y - 20 * t - hh];
      const q = (...pts) => pts.map((p) => p.join(',')).join(' ');
      const G = [x - 22, y - 11 - h - 34];
      const winL = (t1, t2, h1, h2) => `<polygon points="${q(Lw(t1, h1), Lw(t2, h1), Lw(t2, h2), Lw(t1, h2))}" fill="${win}" stroke="#7a4a2a" stroke-width="1.5"/>`;
      const winR = (t1, t2, h1, h2) => `<polygon points="${q(Rw(t1, h1), Rw(t2, h1), Rw(t2, h2), Rw(t1, h2))}" fill="${win}" stroke="#6b4226" stroke-width="1.5"/>`;
      return `<g transform="translate(${x} ${y}) scale(.82) translate(${-x} ${-y})">
        <polygon points="${q(Lw(1, 0), [x, y], [x, y - h], Lw(1, h), G)}" fill="${wall}"/>
        <polygon points="${q([x, y], Rw(1, 0), Rw(1, h), [x, y - h])}" fill="${wall2}"/>
        <polygon points="${q([x + 4, y - h + 2], [G[0] + 1, G[1] - 1], [G[0] + 45, G[1] - 23], Rw(1.1, h - 2))}" fill="${roof}"/>
        <polyline points="${q(Lw(1.04, h - 2), [G[0] + 1, G[1] - 1], [x + 4, y - h + 2])}" fill="none" stroke="${roofSide}" stroke-width="4" stroke-linejoin="round"/>
        <polygon points="${q(Lw(0.36, 0), Lw(0.64, 0), Lw(0.64, 28), Lw(0.36, 28))}" fill="#6b4226"/>
        ${winR(0.25, 0.55, 20, 36)} ${winR(0.65, 0.9, 20, 36)}
        ${two ? winL(0.15, 0.4, 56, 70) + winL(0.6, 0.85, 56, 70) + winR(0.25, 0.55, 54, 70) + winR(0.65, 0.9, 54, 70) + `<polygon points="${q([x, y - 50], Rw(1, 50), Rw(1, 46), [x, y - 46])}" fill="#8a5530"/>` : ''}
        <rect x="${x + 16}" y="${y - h - 44}" width="9" height="18" fill="#7a5a48"/>
      </g>`;
    },
    tree: ([x, y], w, n) => {
      const g = w ? ['#2f6d4f', '#eef3ff'] : ['#2f7d4f', '#3d9a62'];
      const lights = w || new Date(now()).getMonth() === 11 ? [[-10, -30], [8, -40], [-6, -54], [10, -22], [0, -66], [-14, -18]].map(([dx, dy], i) => `<circle cx="${x + dx}" cy="${y + dy}" r="2.4" fill="${['#ffd36b', '#ff8fb1', '#8fd3ff'][i % 3]}"/>`).join('') : '';
      return `<g><rect x="${x - 3}" y="${y - 10}" width="6" height="12" fill="#6b4226"/>
        <polygon points="${x - 24},${y - 10} ${x + 24},${y - 10} ${x},${y - 46}" fill="${g[0]}"/>
        <polygon points="${x - 19},${y - 32} ${x + 19},${y - 32} ${x},${y - 64}" fill="${g[0]}"/>
        <polygon points="${x - 13},${y - 52} ${x + 13},${y - 52} ${x},${y - 80}" fill="${g[0]}"/>
        ${w ? `<polygon points="${x - 9},${y - 58} ${x + 9},${y - 58} ${x},${y - 80}" fill="${g[1]}"/><polygon points="${x - 14},${y - 38} ${x + 14},${y - 38} ${x},${y - 56}" fill="${g[1]}" opacity=".85"/>` : ''}
        ${lights}</g>`;
    },
    pond: ([x, y], w) => `<g><ellipse cx="${x}" cy="${y}" rx="40" ry="18" fill="${w ? '#cfe6ff' : '#5fb6e8'}" stroke="${w ? '#fff' : '#3f8fc4'}" stroke-width="3"/>${w ? `<path d="M${x - 20} ${y - 2} q10 -6 20 0 t20 0" stroke="#fff" stroke-width="1.5" fill="none" opacity=".8"/>` : `<ellipse cx="${x - 12}" cy="${y - 3}" rx="8" ry="3" fill="#bfe9ff" opacity=".6"/>`}</g>`,
    lighthouse: ([x, y], w, n) => `<g><polygon points="${x - 12},${y} ${x + 12},${y} ${x + 7},${y - 70} ${x - 7},${y - 70}" fill="#f4f4f8"/><rect x="${x - 10}" y="${y - 30}" width="20" height="8" fill="#d4635a"/><rect x="${x - 8}" y="${y - 56}" width="16" height="8" fill="#d4635a"/><rect x="${x - 9}" y="${y - 82}" width="18" height="12" fill="${n ? '#ffd36b' : '#bfe3ff'}"/><polygon points="${x - 11},${y - 82} ${x + 11},${y - 82} ${x},${y - 94}" fill="#d4635a"/>${n ? `<polygon points="${x},${y - 76} ${x + 90},${y - 96} ${x + 90},${y - 56}" fill="#ffd36b" opacity=".18"/>` : ''}</g>`,
    swing: ([x, y]) => `<g><line x1="${x - 18}" y1="${y}" x2="${x - 12}" y2="${y - 46}" stroke="#6b4226" stroke-width="4"/><line x1="${x + 18}" y1="${y}" x2="${x + 12}" y2="${y - 46}" stroke="#6b4226" stroke-width="4"/><line x1="${x - 14}" y1="${y - 46}" x2="${x + 14}" y2="${y - 46}" stroke="#6b4226" stroke-width="4"/><line x1="${x - 6}" y1="${y - 46}" x2="${x - 6}" y2="${y - 16}" stroke="#ddd" stroke-width="1.5"/><line x1="${x + 6}" y1="${y - 46}" x2="${x + 6}" y2="${y - 16}" stroke="#ddd" stroke-width="1.5"/><rect x="${x - 9}" y="${y - 17}" width="18" height="4" fill="#b77846"/></g>`,
    balloon: () => `<g class="float"><path d="M330 70 q0 -40 -28 -40 q-28 0 -28 40 q0 22 28 34 q28 -12 28 -34" fill="#ff8fb1"/><path d="M302 30 q-10 30 0 74 M302 30 q10 30 0 74" stroke="#ffd36b" stroke-width="3" fill="none"/><rect x="295" y="110" width="14" height="10" rx="2" fill="#a0673e"/><line x1="292" y1="98" x2="296" y2="110" stroke="#a0673e"/><line x1="312" y1="98" x2="308" y2="110" stroke="#a0673e"/></g>`,
  };
  const SPOTS = { sprout: [0.95, 0.5], flowers: [0.25, 0.9], bench: [0.3, 0.6], lamp: [0.08, 0.45], house: [0.28, 0.22], tree: [0.62, 0.1], pond: [0.72, 0.66], lighthouse: [0.92, 0.25], swing: [0.6, 0.98], balloon: [0, 0] };
  const MEM_SPOTS = [[0.62, 0.4], [0.2, 0.78], [0.97, 0.8], [0.8, 0.96], [0.12, 0.98], [0.86, 0.44]];

  function renderIsland() {
    const days = daysTogether();
    const w = season() === 'winter', n = night();
    const top = w ? ['#f3f6ff', '#dfe7fb'] : season() === 'autumn' ? ['#c9b36a', '#a9944f'] : ['#8fd37a', '#6fb85e'];
    const has = (id) => ITEMS.find((i) => i.id === id).day <= days;
    const parts = [];
    parts.push(`<defs><radialGradient id="glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".55"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
      <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5d55"/><stop offset="1" stop-color="#3b2c36"/></linearGradient></defs>`);
    const [L, T, R, B] = [P(0, 1), P(0, 0), P(1, 0), P(1, 1)];
    parts.push(`<polygon points="${L} ${B} ${R} 300,300 200,372 100,300" fill="url(#rock)"/>`);
    parts.push(`<polygon points="${L} ${B} ${B[0]},${B[1] + 16} ${L[0]},${L[1] + 16}" fill="${w ? '#c9d3ee' : '#8a6a4a'}"/>`);
    parts.push(`<polygon points="${B} ${R} ${R[0]},${R[1] + 16} ${B[0]},${B[1] + 16}" fill="${w ? '#b3bfe0' : '#6f553c'}"/>`);
    parts.push(`<polygon points="${L} ${T} ${R} ${B}" fill="${top[0]}"/>`);
    parts.push(`<path d="M${P(0.1, 0.5)} Q${P(0.45, 0.55)} ${P(0.5, 0.95)}" stroke="${top[1]}" stroke-width="10" fill="none" stroke-linecap="round" opacity=".8"/>`);

    // предметы, отсортированные по глубине
    const draw = [];
    ITEMS.forEach((it) => {
      if (it.id === 'floor2' || it.id === 'balloon' || !has(it.id)) return;
      const p = P(...SPOTS[it.id]);
      draw.push({ y: p[1], svg: SVGI[it.id](p, w, n, it.id === 'house' && has('floor2')), id: it.id });
    });
    S.memories.slice(-MEM_SPOTS.length).forEach((m, i) => {
      const p = P(...MEM_SPOTS[i]);
      draw.push({ y: p[1], svg: `<g class="mem" data-mem="${m.id}"><rect x="${p[0] - 2}" y="${p[1] - 26}" width="4" height="26" fill="#6b4226"/><rect x="${p[0] - 14}" y="${p[1] - 40}" width="28" height="20" rx="3" fill="#fff8ec" stroke="#a0673e" stroke-width="2"/>${m.photo ? `<clipPath id="c${m.id}"><rect x="${p[0] - 11}" y="${p[1] - 37}" width="22" height="14" rx="2"/></clipPath><image href="${m.photo}" x="${p[0] - 11}" y="${p[1] - 37}" width="22" height="14" preserveAspectRatio="xMidYMid slice" clip-path="url(#c${m.id})"/>` : `<text x="${p[0]}" y="${p[1] - 26}" font-size="11" text-anchor="middle">${esc(m.emoji || '💗')}</text>`}</g>` });
    });
    draw.sort((a, b) => a.y - b.y).forEach((d) => parts.push(d.svg));
    if (has('balloon')) parts.push(SVGI.balloon());
    if (n) parts.push('<g fill="#fff">' + [[40, 30], [120, 16], [260, 24], [360, 40], [80, 70], [340, 110]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" opacity=".8"/>`).join('') + '</g>');
    $('#island').innerHTML = parts.join('');

    // подписи над воспоминаниями (HTML поверх SVG)
    $$('.mem-tag').forEach((t) => t.remove());
    const wrap = $('#island-wrap');
    S.memories.slice(-MEM_SPOTS.length).forEach((m, i) => {
      const p = P(...MEM_SPOTS[i]);
      const tag = document.createElement('button');
      tag.className = 'mem-tag'; tag.dataset.mem = m.id;
      tag.style.left = (p[0] / 400 * 100) + '%'; tag.style.top = ((p[1] - 48) / 380 * 100) + '%';
      tag.textContent = m.title;
      tag.addEventListener('click', () => openMemory(m.id));
      wrap.appendChild(tag);
    });
    wrap.classList.toggle('is-night', n);
    wrap.dataset.season = season();
    $('#snow').hidden = !w;
  }

  function makeSnow() {
    const el = $('#snow'); if (el.childElementCount) return;
    for (let i = 0; i < 28; i++) {
      const f = document.createElement('i');
      f.style.left = Math.random() * 100 + '%';
      f.style.animationDelay = -Math.random() * 10 + 's';
      f.style.animationDuration = 6 + Math.random() * 6 + 's';
      f.style.opacity = 0.4 + Math.random() * 0.6;
      el.appendChild(f);
    }
  }

  // ---------- Главная ----------
  function renderHead() {
    const d = daysTogether();
    $('#days-big').textContent = fmt(d) + ' ' + plural(d, 'день', 'дня', 'дней') + ' вместе';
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
    $('#memories').innerHTML = '<h3 class="sub-title">Воспоминания</h3>' + S.memories.slice().reverse().map((m) => `<button class="mem-row glass" data-open-mem="${m.id}">${m.photo ? `<img src="${m.photo}" alt="">` : `<span class="emo">${esc(m.emoji || '💗')}</span>`}<span><b>${esc(m.title)}</b><br><span class="muted small">${m.date ? dateRu(m.date) : ''}</span></span></button>`).join('');
    $$('[data-open-mem]').forEach((b) => b.addEventListener('click', () => openMemory(b.dataset.openMem)));
  }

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
      <label class="field">Эмодзи, если без фото<input id="m-emoji" maxlength="4" value="💗"></label>
      <button class="btn" id="m-photo">📷 Добавить фото</button>
      <img id="m-prev" class="m-prev" hidden alt="">
      <div class="dlg-actions"><button class="btn" data-close>Отмена</button><button class="btn primary" id="m-save">На остров</button></div>`, () => {
      $('#m-photo').addEventListener('click', () => { $('#memory-file').value = ''; $('#memory-file').click(); });
      $('#m-save').addEventListener('click', () => {
        const title = $('#m-title').value.trim(); if (!title) { toast('Напиши, что было'); return; }
        const dv = $('#m-date').value;
        S.memories.push({ id: uid(), title, date: dv ? parseStart(dv, '12:00') : now(), emoji: $('#m-emoji').value.trim() || '💗', photo: memPhoto });
        save(); closeDialog(); renderAll(); toast('Табличка на острове');
      });
    });
  });
  $('#memory-file').addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    resizeImage(f, 900, (url) => { memPhoto = url; const p = $('#m-prev'); if (p) { p.src = url; p.hidden = false; } });
  });
  function openMemory(id) {
    const m = S.memories.find((x) => x.id === id); if (!m) return;
    openDialog(`${m.photo ? `<img class="m-big" src="${m.photo}" alt="">` : `<div class="emo-big">${esc(m.emoji || '💗')}</div>`}
      <h3>${esc(m.title)}</h3><p class="muted">${m.date ? dateRu(m.date) : ''}, ${fmt(Math.floor((m.date - S.start) / DAY))}-й день вместе</p>
      <div class="dlg-actions"><button class="btn danger" id="m-del">Убрать</button><button class="btn primary" data-close>Закрыть</button></div>`, () => {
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
    const icon = { days: '📅', fun: '🎲', year: '🎂', weird: '🛸', first: '❄️' };
    const future = all.filter((m) => m.at > now()).slice(0, 14);
    const past = all.filter((m) => m.at <= now()).reverse();
    const row = (m, done) => `<button class="mile glass ${done ? 'done' : ''}" data-mile="${esc(m.id)}"><span class="mi">${icon[m.kind]}</span><span class="mt"><b>${esc(m.title)}</b><span class="muted small">${done ? dateRu(m.at) : untilText(m.at) + ', ' + dateRu(m.at)}${m.item ? ' · на острове: ' + esc(m.item) : ''}</span></span><span class="mc">${done ? '✓' : ''}</span></button>`;
    $('#miles-list').innerHTML = '<h3 class="sub-title">Впереди</h3>' + future.map((m) => row(m, false)).join('') + (past.length ? '<h3 class="sub-title">Уже были</h3>' + past.map((m) => row(m, true)).join('') : '');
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
      <div class="cel-emoji">${m.item ? '🎁' : '✨'}</div>
      ${m.item ? `<div class="chip">Новое на острове: ${esc(m.item)}</div>` : ''}
      <div class="cel-title">${esc(m.title)}</div>
      <div class="muted">${dateRu(m.at)}</div>
      ${m.sub ? `<div class="muted small">${esc(m.sub)}</div>` : ''}
      <div class="glass cel-list">${comparisons(elapsed).map((c) => `<div>${esc(c)}</div>`).join('')}</div>
      <div class="glass cel-idea">Идея на сегодня: ${esc(idea)}</div>
      <button class="btn primary" id="cel-share">Поделиться</button>
      <button class="btn" id="cel-close">Круто</button></div>`;
    el.hidden = false;
    $('#cel-close').addEventListener('click', () => (el.hidden = true));
    $('#cel-share').addEventListener('click', () => {
      const text = `${name('a')} и ${name('b')}: ${m.title} вместе! ${comparisons(elapsed)[1]} 💗`;
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Текст скопирован'));
    });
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
      return `<button class="letter glass ${open ? 'open' : ''}" data-letter="${l.id}"><span><b>Письмо от ${esc(name(l.from))}</b><br><span class="muted small">${open ? 'открыто ' + dateRu(l.openAt) : 'запечатано ' + dateRu(l.sealedAt, false) + ', откроется ' + dateRu(l.openAt)}</span></span><span>${open ? '💌' : '🔒'}</span></button>`;
    }).join('');
    $$('[data-letter]').forEach((b) => b.addEventListener('click', () => {
      const l = S.letters.find((x) => x.id === b.dataset.letter);
      if (l.openAt > now()) { toast('Откроется ' + untilText(l.openAt)); return; }
      openDialog(`<h3>Письмо от ${esc(name(l.from))}</h3><p class="muted small">написано ${dateRu(l.sealedAt)}</p><div class="letter-text">${esc(l.text).replace(/\n/g, '<br>')}</div><div class="dlg-actions"><button class="btn primary" data-close>Закрыть</button></div>`);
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
        save(); closeDialog(); renderCapsule(); toast('Запечатано 🔒');
      });
    });
  });

  // Вопрос дня: оба отвечают на одном телефоне, ответы видны, когда ответили оба
  function renderQuestion() {
    const k = dayKey(now());
    const q = QUESTIONS[daysTogether() % QUESTIONS.length];
    const ans = S.answers[k] || {};
    const both = ans.a && ans.b;
    const cell = (w) => `<div class="qa"><div class="avatar sm" data-av="${w}"></div><div class="qa-b">${both ? esc(ans[w]) : ans[w] ? '<span class="muted">ответил(а) ✓, ждём второго</span>' : `<button class="btn small-btn" data-answer="${w}">Ответить за ${esc(name(w))}</button>`}</div></div>`;
    $('#qday').innerHTML = `<div class="q">${esc(q)}</div>${cell('a')}${cell('b')}${both ? '' : '<p class="muted small">Ответы откроются, когда ответите оба</p>'}`;
    paintAvatars();
    $$('[data-answer]').forEach((b) => b.addEventListener('click', () => {
      const w = b.dataset.answer;
      openDialog(`<h3>${esc(q)}</h3><p class="muted small">Отвечает ${esc(name(w))}. Второй не подглядывает 👀</p><textarea id="q-text" rows="4"></textarea><div class="dlg-actions"><button class="btn" data-close>Отмена</button><button class="btn primary" id="q-save">Ответить</button></div>`, () => {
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
  $('#export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'nash-ostrov-' + dayKey(now()) + '.json'; a.click();
  });
  $('#import').addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then((t) => { const d = JSON.parse(t); if (!d.v || !d.start) throw 0; S = Object.assign(blank(), d); save(); boot(); toast('Копия загружена'); }).catch(() => toast('Это не файл острова'));
  });
  $('#reset').addEventListener('click', () => {
    if (!confirm('Удалить остров, письма и воспоминания на этом телефоне?')) return;
    localStorage.removeItem(KEY); S = blank(); boot();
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

  function renderAll() { renderHead(); renderIsland(); renderNext(); renderMemories(); paintAvatars(); }
  function boot() {
    if (!S.start) { showOnboarding(); return; }
    $('#onboarding').hidden = true; $('#app').hidden = false;
    makeSnow(); renderAll(); showTab('island'); checkNewMiles();
  }
  boot();
  setInterval(() => { if (S.start && !$('#tab-island').hidden) { renderHead(); renderNext(); } }, 60000);

  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !window.__NOW__) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
