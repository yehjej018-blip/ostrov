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

  // ---------- Остров (рисунки-скетчи) ----------
  // Координаты в системе сцены 560 x 660: остров нарисован с отступом 180 сверху (место под маяк и шар).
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
  const MEM_SPOTS = [[0.48, 0.5], [0.12, 0.95], [0.98, 0.98], [0.3, 0.3], [0.8, 0.46], [0.72, 0.99]];
  const pct = (x, total) => (x / total * 100).toFixed(2) + '%';

  function isFresh(item, days) {
    const got = ITEMS.filter((i) => i.day <= days);
    const last = got[got.length - 1];
    return (last && last.id === item.id) || days - item.day < 30;
  }

  function renderIsland() {
    const days = daysTogether();
    const has = (id) => ITEMS.find((i) => i.id === id).day <= days;
    const st = $('#island');
    const parts = [`<img class="base bw" src="img/island.webp" alt="" style="left:0;top:${pct(OFF, ST_H)};width:100%">`];
    const draw = [];
    ITEMS.forEach((it) => {
      if (!has(it.id) || it.id === 'floor2' || it.id === 'balloon') return;
      const pl = PLACE[it.id];
      const [x, y] = P(...pl.at);
      let src = it.id, label = it.name, day = it.day, fresh = isFresh(it, days);
      if (it.id === 'house' && has('floor2')) { src = 'house2'; const f2 = ITEMS.find((i) => i.id === 'floor2'); label = 'домик со вторым этажом'; day = f2.day; fresh = isFresh(f2, days); }
      draw.push({ y: y + (pl.dy || 0), html: `<img class="obj ${fresh ? 'color' : 'bw'}" data-item="${esc(label)}" data-day="${day}" src="img/${src}.webp" alt="${esc(label)}" style="left:${pct(x, ST_W)};top:${pct(y + (pl.dy || 0), ST_H)};width:${pct(pl.w, ST_W)}">` });
    });
    S.memories.slice(-MEM_SPOTS.length).forEach((m, i) => {
      const [x, y] = P(...MEM_SPOTS[i]);
      const inner = m.photo
        ? `<span class="polaroid"><img src="${m.photo}" alt=""><b>${esc(m.title)}</b></span>`
        : `<span class="board"><img src="img/sign.webp" alt=""><b>${esc(m.emoji || '')} ${esc(m.title)}</b></span>`;
      draw.push({ y, html: `<button class="mem color" data-mem="${m.id}" style="left:${pct(x, ST_W)};top:${pct(y, ST_H)}">${inner}</button>` });
    });
    draw.sort((a, b) => a.y - b.y).forEach((d) => parts.push(d.html));
    if (has('balloon')) parts.push(`<img class="obj float ${isFresh(ITEMS.find((i) => i.id === 'balloon'), days) ? 'color' : 'bw'}" data-item="воздушный шар" data-day="1000" src="img/balloon.webp" alt="" style="left:84%;top:30%;width:${pct(80, ST_W)}">`);
    st.innerHTML = parts.join('');
    st.querySelectorAll('[data-item]').forEach((el) => el.addEventListener('click', () => {
      el.classList.add('peek'); setTimeout(() => el.classList.remove('peek'), 2200);
      toast(el.dataset.item + ', с ' + el.dataset.day + '-го дня');
    }));
    st.querySelectorAll('[data-mem]').forEach((el) => el.addEventListener('click', () => openMemory(el.dataset.mem)));
    const wrap = $('#island-wrap');
    wrap.classList.toggle('is-night', night());
    wrap.dataset.season = season();
    $('#snow').hidden = season() !== 'winter';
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
    const row = (m, done, i) => `<button class="mile glass ${done ? "done" : i === 0 ? "soon" : ""}" data-mile="${esc(m.id)}"><span class="mi">${icon[m.kind]}</span><span class="mt"><b>${esc(m.title)}</b><span class="muted small">${done ? dateRu(m.at) : untilText(m.at) + ', ' + dateRu(m.at)}${m.item ? ' · на острове: ' + esc(m.item) : ''}</span></span><span class="mc">${done ? '✓' : ''}</span></button>`;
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
    return src ? `<img class="cel-pic color" src="img/${src}.webp" alt="">` : '<div class="cel-emoji">✦</div>';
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

  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !window.__NOW__) {
    navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
    // новая версия встала: перезагружаем один раз, чтобы сразу показать её
    const hadCtrl = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl && !reloaded) { reloaded = true; location.reload(); } });
  }
})();
