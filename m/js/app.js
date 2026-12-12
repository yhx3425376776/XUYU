/* =========================================================
   序屿 · 手机版
   单文件应用：数据层（localStorage）→ 渲染 → 交互
   ========================================================= */
(function () {
  'use strict';

  /* ============ 工具 ============ */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayYmd = () => ymd(new Date());
  const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const WEEK_CN = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  function parseYmd(s) {
    if (!s) return null;
    const [y, m, d] = s.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  }
  function addDays(s, n) {
    const d = parseYmd(s);
    if (!d) return s;
    d.setDate(d.getDate() + n);
    return ymd(d);
  }
  function diffDays(a, b) {
    const da = parseYmd(a), db = parseYmd(b);
    if (!da || !db) return 0;
    return Math.round((db - da) / 86400000);
  }
  function dueLabel(due) {
    if (!due) return '';
    const d = diffDays(todayYmd(), due);
    if (d === 0) return '今天';
    if (d === 1) return '明天';
    if (d === 2) return '后天';
    if (d === -1) return '昨天';
    if (d < -1) return `逾期 ${-d} 天`;
    if (d < 7) return `${d} 天后`;
    const dt = parseYmd(due);
    return `${dt.getMonth() + 1}月${dt.getDate()}日`;
  }

  /* ============ 数据层 ============ */
  const KEY = 'xuyu.mobile.v1';

  const blank = () => ({
    version: 1,
    theme: 'auto',
    tasks: [],
    events: [],
    resume: {
      name: '', title: '', intro: '', contact: '',
      education: '', work: '', skills: ''
    },
    portfolios: [],
    ai: { provider: 'deepseek', model: '', keys: {}, temperature: 0.7, history: [] }
  });

  let db = blank();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const j = JSON.parse(raw);
      db = Object.assign(blank(), j);
      db.resume = Object.assign(blank().resume, j.resume || {});
      db.tasks = Array.isArray(j.tasks) ? j.tasks : [];
      db.events = Array.isArray(j.events) ? j.events : [];
      db.portfolios = Array.isArray(j.portfolios) ? j.portfolios : [];
      db.ai = Object.assign({ provider: 'deepseek', model: '', keys: {}, temperature: 0.7, history: [] }, j.ai || {});
      if (!db.theme) db.theme = 'auto';
    } catch (e) {
      console.warn('数据读取失败，使用空数据', e);
      db = blank();
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch (e) {
      toast('保存失败：浏览器空间不足');
    }
  }

  /* ============ 主题 ============ */
  const mq = window.matchMedia('(prefers-color-scheme: light)');
  function applyTheme() {
    const t = db.theme;
    const resolved = t === 'auto' ? (mq.matches ? 'light' : 'dark') : t;
    document.documentElement.setAttribute('data-theme', resolved);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'light' ? '#f2f3f7' : '#08080f');
    $$('#theme-seg button').forEach((b) => b.classList.toggle('is-on', b.dataset.themeSet === t));
  }
  mq.addEventListener('change', () => { if (db.theme === 'auto') applyTheme(); });

  /* ============ Toast ============ */
  function toast(msg, action) {
    const root = $('#toast-root');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${esc(msg)}</span>`;
    if (action && action.label) {
      const btn = document.createElement('button');
      btn.textContent = action.label;
      btn.onclick = () => { action.onClick && action.onClick(); dismiss(); };
      el.appendChild(btn);
    }
    root.appendChild(el);
    const dismiss = () => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 320);
    };
    setTimeout(dismiss, action ? 4200 : 2200);
    return dismiss;
  }

  function haptic(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms || 8); } catch (e) {} }
  }

  /* ============ 底部弹层 ============ */
  let sheetEl = null, maskEl = null;

  function openSheet(html, onMount) {
    closeSheet(true);
    maskEl = document.createElement('div');
    maskEl.className = 'sheet-mask';
    maskEl.addEventListener('click', () => closeSheet());

    sheetEl = document.createElement('div');
    sheetEl.className = 'sheet';
    sheetEl.innerHTML = `<div class="sheet-grip"></div>${html}`;
    document.body.appendChild(maskEl);
    document.body.appendChild(sheetEl);

    requestAnimationFrame(() => {
      maskEl.classList.add('on');
      sheetEl.classList.add('on');
    });
    document.body.style.overflow = 'hidden';

    sheetEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) closeSheet();
    });
    if (onMount) onMount(sheetEl);
    const first = sheetEl.querySelector('input, textarea');
    if (first && window.innerWidth > 500) setTimeout(() => first.focus(), 320);
  }

  function closeSheet(instant) {
    if (!sheetEl) return;
    document.body.style.overflow = '';
    if (instant) {
      sheetEl.remove(); maskEl && maskEl.remove();
      sheetEl = null; maskEl = null;
      return;
    }
    sheetEl.classList.remove('on');
    maskEl && maskEl.classList.remove('on');
    const s = sheetEl, m = maskEl;
    sheetEl = null; maskEl = null;
    setTimeout(() => { s.remove(); m && m.remove(); }, 420);
  }

  function confirmSheet(title, text, okLabel, onOk, danger) {
    openSheet(`
      <h3>${esc(title)}</h3>
      <p style="font-size:13.5px;color:var(--muted);line-height:1.75;margin-top:-6px">${esc(text)}</p>
      <div class="sheet-actions">
        <button class="btn btn-ghost" data-close>取消</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="cfm-ok">${esc(okLabel)}</button>
      </div>
    `, (root) => {
      $('#cfm-ok', root).onclick = () => { closeSheet(); onOk && onOk(); };
    });
  }

  /* ============ 路由 ============ */
  let tab = 'today';
  const renderers = {};

  function go(next) {
    if (next === tab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    tab = next;
    $$('.view').forEach((v) => v.classList.toggle('is-active', v.id === 'view-' + next));
    $$('#tabbar .tab').forEach((t) => t.classList.toggle('is-on', t.dataset.tab === next));
    window.scrollTo(0, 0);
    const fab = $('#fab');
    fab.classList.toggle('hide', next === 'me' || next === 'works');
    (renderers[next] || (() => {}))();
  }

  /* ============ 渲染：今天 ============ */
  function todayEvents() {
    const t = todayYmd();
    return db.events.filter((e) => e.date === t).sort((a, b) => (a.start || '99:99').localeCompare(b.start || '99:99'));
  }
  function todayTasks() {
    const t = todayYmd();
    return db.tasks.filter((x) => !x.done && (!x.due || x.due <= t))
      .sort((a, b) => {
        const ad = a.due || '9999', bd = b.due || '9999';
        if (ad !== bd) return ad.localeCompare(bd);
        return (b.prio || 0) - (a.prio || 0);
      });
  }

  function renderToday() {
    const now = new Date();
    $('#today-week').textContent = WEEK_CN[now.getDay()];
    $('#today-day').textContent = now.getDate();
    $('#today-month').textContent = (now.getMonth() + 1) + '月';

    const evs = todayEvents();
    const tks = todayTasks();
    const hour = now.getHours();
    const greet = hour < 6 ? '夜深了' : hour < 11 ? '早上好' : hour < 13 ? '中午好' : hour < 18 ? '下午好' : '晚上好';
    const total = tks.length + evs.filter((e) => !isPast(e)).length;
    $('#today-greet').textContent = total === 0 ? `${greet}，今天没有安排，留点空白也好` : `${greet}，今天还有 ${total} 件事`;

    const doneWeek = db.tasks.filter((x) => x.done && x.doneAt && diffDays(x.doneAt.slice(0, 10), todayYmd()) < 7).length;
    const overdue = db.tasks.filter((x) => !x.done && x.due && x.due < todayYmd()).length;

    $('#stat-row').innerHTML = `
      <div class="stat"><b>${tks.length}</b><span>待办</span></div>
      <div class="stat accent"><b>${evs.length}</b><span>日程</span></div>
      <div class="stat teal"><b>${doneWeek}</b><span>本周完成</span></div>
      ${overdue ? `<div class="stat"><b style="color:#ff8a8a">${overdue}</b><span>逾期</span></div>` : ''}
    `;

    // 下一件事
    const next = evs.find((e) => !isPast(e));
    const nextCard = $('#next-card');
    if (next) {
      const mins = minutesUntil(next);
      nextCard.hidden = false;
      nextCard.innerHTML = `
        <p class="next-label">接下来</p>
        <div class="next-title">${esc(next.title)}</div>
        <div class="next-meta">
          <span>${esc(next.start || '')}${next.end ? ' – ' + esc(next.end) : ''}</span>
          ${next.place ? '<i class="dot"></i><span>' + esc(next.place) + '</span>' : ''}
          ${mins != null ? '<i class="dot"></i><span>' + mins + '</span>' : ''}
        </div>`;
    } else {
      nextCard.hidden = true;
      nextCard.innerHTML = '';
    }

    // 今日日程
    const evBox = $('#today-events');
    evBox.innerHTML = evs.length
      ? evs.map((e) => eventRow(e, true)).join('')
      : `<div class="empty-row">今天还没有日程，点右下角 ＋ 添加</div>`;

    // 今日待办
    const tkBox = $('#today-tasks');
    tkBox.innerHTML = tks.length
      ? tks.map((t) => taskRow(t)).join('')
      : `<div class="empty-row">今天的待办清空了</div>`;

    // 全局空状态
    const isEmpty = db.tasks.length === 0 && db.events.length === 0;
    $('#today-empty').hidden = !isEmpty;
  }

  function isPast(ev) {
    if (!ev.end && !ev.start) return false;
    const t = todayYmd();
    const now = new Date();
    const endStr = ev.end || ev.start;
    if (!endStr) return false;
    const [h, m] = endStr.split(':').map(Number);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h || 0, m || 0);
    return end < now && ev.date === t;
  }

  function minutesUntil(ev) {
    if (!ev.start) return null;
    const [h, m] = ev.start.split(':').map(Number);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h || 0, m || 0);
    const diff = Math.round((start - now) / 60000);
    if (diff <= 0) return '进行中';
    if (diff < 60) return `${diff} 分钟后`;
    const hh = Math.floor(diff / 60), mm = diff % 60;
    return mm ? `${hh} 小时 ${mm} 分钟后` : `${hh} 小时后`;
  }

  function eventRow(ev, showNow) {
    const cls = [showNow && isPast(ev) ? 'past' : '', showNow && !isPast(ev) && isNow(ev) ? 'now' : ''].join(' ');
    return `
      <div class="ev ${cls}" data-ev="${ev.id}">
        <div class="ev-time"><b>${esc((ev.start || '--:--'))}</b><small>${ev.end ? '– ' + esc(ev.end) : ''}</small></div>
        <div class="ev-body">
          <div class="ev-title">${esc(ev.title)}</div>
          ${ev.place || ev.note ? `<div class="ev-note">${esc(ev.place || ev.note)}</div>` : ''}
        </div>
      </div>`;
  }

  function isNow(ev) {
    if (!ev.start) return false;
    const [h, m] = ev.start.split(':').map(Number);
    const [, em] = (ev.end || '').split(':').map(Number);
    const now = new Date();
    const start = new Date(); start.setHours(h || 0, m || 0, 0, 0);
    const end = new Date(); end.setHours(em || (h || 0) + 1, em ? 0 : 0, 0, 0);
    return now >= start && now <= end;
  }

  function taskRow(t) {
    const chips = [];
    if (t.prio === 1) chips.push('<span class="chip p1">重要</span>');
    if (t.prio === 2) chips.push('<span class="chip p2">紧急</span>');
    if (t.due) {
      const over = !t.done && t.due < todayYmd();
      const isT = t.due === todayYmd();
      chips.push(`<span class="chip ${over ? 'overdue' : isT ? 'today' : ''}">${esc(dueLabel(t.due))}</span>`);
    }
    return `
      <div class="task ${t.done ? 'done' : ''}" data-task="${t.id}">
        <button class="check" aria-label="勾选">
          <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 9.5 17 19 7"/></svg>
        </button>
        <div class="task-body">
          <div class="task-title">${esc(t.title)}</div>
          ${chips.length ? `<div class="task-meta">${chips.join('')}</div>` : ''}
        </div>
      </div>`;
  }

  /* ============ 渲染：日程 ============ */
  let calYear = 0, calMonth = 0, selDate = '';

  function renderSchedule() {
    if (!selDate) selDate = todayYmd();
    const base = parseYmd(selDate) || new Date();
    if (!calYear) { calYear = base.getFullYear(); calMonth = base.getMonth(); }
    drawCalendar();
    drawDayBlock();
  }

  function drawCalendar() {
    $('#cal-title').textContent = `${calYear}年${calMonth + 1}月`;
    const first = new Date(calYear, calMonth, 1);
    let startIdx = (first.getDay() + 6) % 7; // 周一为第一列
    const grid = [];
    const startDate = new Date(calYear, calMonth, 1 - startIdx);
    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      grid.push(d);
    }
    const today = todayYmd();
    const counts = {};
    db.events.forEach((e) => { counts[e.date] = (counts[e.date] || 0) + 1; });

    $('#cal-grid').innerHTML = grid.map((d) => {
      const k = ymd(d);
      const inMonth = d.getMonth() === calMonth;
      const cls = [
        'cal-cell',
        inMonth ? '' : 'dim',
        k === today ? 'today' : '',
        k === selDate ? 'sel' : ''
      ].join(' ');
      const n = counts[k] || 0;
      return `<button class="${cls}" data-date="${k}">
        <span>${d.getDate()}</span>
        <span class="cal-dots">${n ? '<i></i>' + (n > 1 ? '<i></i>' : '') : ''}</span>
      </button>`;
    }).join('');
  }

  function drawDayBlock() {
    const d = parseYmd(selDate) || new Date();
    const list = db.events.filter((e) => e.date === selDate)
      .sort((a, b) => (a.start || '99:99').localeCompare(b.start || '99:99'));
    const rel = diffDays(todayYmd(), selDate);
    const relText = rel === 0 ? '今天' : rel === 1 ? '明天' : rel === -1 ? '昨天' : '';
    $('#day-title').textContent = `${d.getMonth() + 1}月${d.getDate()}日`;
    $('#day-sub').textContent = `${WEEK_CN[d.getDay()]}${relText ? ' · ' + relText : ''} · ${list.length ? list.length + ' 个日程' : '暂无安排'}`;
    $('#day-events').innerHTML = list.length
      ? list.map((e) => eventRow(e, selDate === todayYmd())).join('')
      : `<div class="empty-row">这一天还空着</div>`;
  }

  /* ============ 渲染：清单 ============ */
  let taskFilter = 'open';

  function renderTasks() {
    const all = db.tasks.slice();
    const open = all.filter((t) => !t.done);
    const done = all.filter((t) => t.done);
    const rate = all.length ? Math.round((done.length / all.length) * 100) : 0;

    $('#task-summary').innerHTML = all.length
      ? `<span>还剩 ${open.length} 件</span><div class="bar"><i style="width:${rate}%"></i></div><span>${rate}%</span>`
      : `<span>还没有待办</span>`;

    let list = taskFilter === 'open' ? open : taskFilter === 'done' ? done : all;
    const box = $('#task-groups');

    if (!list.length) {
      box.innerHTML = `<div class="empty-row">${taskFilter === 'done' ? '还没有完成的事项' : '这里空着，点右下角 ＋ 记一件'}</div>`;
      return;
    }

    const groups = new Map();
    const t = todayYmd();
    list.forEach((x) => {
      let key;
      if (x.done) key = '已完成';
      else if (!x.due) key = '无日期';
      else if (x.due < t) key = '已逾期';
      else if (x.due === t) key = '今天';
      else if (x.due === addDays(t, 1)) key = '明天';
      else key = '以后';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(x);
    });

    const order = ['已逾期', '今天', '明天', '以后', '无日期', '已完成'];
    box.innerHTML = order.filter((k) => groups.has(k)).map((k) => {
      const items = groups.get(k).sort((a, b) => (b.prio || 0) - (a.prio || 0));
      return `<div>
        <div class="group-label">${k} · ${items.length}</div>
        <div class="task-list">${items.map((x) => taskRow(x)).join('')}</div>
      </div>`;
    }).join('');
  }

  /* ============ 渲染：我的 ============ */
  function renderMe() {
    const r = db.resume;
    const initial = (r.name || '序').trim().slice(0, 1);
    $('#profile-card').innerHTML = `
      <div class="avatar">${esc(initial)}</div>
      <div class="profile-body">
        <div class="profile-name">${esc(r.name || '未填写姓名')}</div>
        <div class="profile-title">${esc(r.title || r.intro || '点「编辑」完善你的简历')}</div>
      </div>`;

    const has = r.name || r.intro || r.education || r.work || r.skills;
    $('#resume-preview').innerHTML = has ? `
      ${r.name ? `<div class="rp-name">${esc(r.name)}${r.title ? ' · ' + esc(r.title) : ''}</div>` : ''}
      ${r.intro ? `<div>${esc(r.intro)}</div>` : ''}
      ${r.education ? `<div class="rp-sec"><b>教育</b><br>${esc(r.education)}</div>` : ''}
      ${r.work ? `<div class="rp-sec"><b>经历</b><br>${esc(r.work)}</div>` : ''}
      ${r.skills ? `<div class="rp-sec"><b>技能</b><br>${esc(r.skills)}</div>` : ''}
      ${r.contact ? `<div class="rp-sec"><b>联系</b><br>${esc(r.contact)}</div>` : ''}
    ` : `<span class="rp-empty">还没有内容。点右上「编辑」填写姓名、经历与技能。</span>`;

    applyTheme();
  }

  /* ============ 编辑弹层 ============ */
  function editTask(id) {
    const t = id ? db.tasks.find((x) => x.id === id) : null;
    const cur = t || { title: '', prio: 0, due: todayYmd(), note: '' };
    const dueOpts = [
      { v: todayYmd(), l: '今天' },
      { v: addDays(todayYmd(), 1), l: '明天' },
      { v: addDays(todayYmd(), 2), l: '后天' },
      { v: '', l: '不设日期' }
    ];
    openSheet(`
      <h3>${t ? '编辑待办' : '新建待办'}</h3>
      <div class="field">
        <label>要做什么</label>
        <input class="input" id="f-title" placeholder="例如：把作品集整理完" value="${esc(cur.title)}">
      </div>
      <div class="field">
        <label>优先级</label>
        <div class="prio-row" id="f-prio">
          <button class="prio ${cur.prio === 0 ? 'is-on' : ''}" data-p="0">普通</button>
          <button class="prio ${cur.prio === 1 ? 'is-on' : ''}" data-p="1">重要</button>
          <button class="prio ${cur.prio === 2 ? 'is-on' : ''}" data-p="2">紧急</button>
        </div>
      </div>
      <div class="field">
        <label>什么时候</label>
        <div class="date-pills" id="f-due">
          ${dueOpts.map((o) => `<button data-d="${o.v}" class="${cur.due === o.v ? 'is-on' : ''}">${o.l}</button>`).join('')}
          <button data-d="custom" class="${cur.due && !dueOpts.some((o) => o.v === cur.due) ? 'is-on' : ''}">选日期</button>
        </div>
        <input type="date" id="f-due-custom" class="input" style="margin-top:10px;display:${cur.due && !dueOpts.some((o) => o.v === cur.due) ? 'block' : 'none'}" value="${esc(cur.due || '')}">
      </div>
      <div class="field">
        <label>备注（可选）</label>
        <textarea class="textarea" id="f-note" placeholder="补充一点细节">${esc(cur.note || '')}</textarea>
      </div>
      <div class="sheet-actions">
        ${t ? '<button class="btn btn-ghost" id="f-del" style="flex:0 0 48px">删</button>' : '<button class="btn btn-ghost" data-close>取消</button>'}
        <button class="btn btn-primary" id="f-save">保存</button>
      </div>
    `, (root) => {
      let prio = cur.prio || 0;
      let due = cur.due || '';

      $$('#f-prio .prio', root).forEach((b) => b.addEventListener('click', () => {
        prio = Number(b.dataset.p);
        $$('#f-prio .prio', root).forEach((x) => x.classList.toggle('is-on', x === b));
      }));

      $$('#f-due button', root).forEach((b) => b.addEventListener('click', () => {
        const v = b.dataset.d;
        $$('#f-due button', root).forEach((x) => x.classList.toggle('is-on', x === b));
        const custom = $('#f-due-custom', root);
        if (v === 'custom') {
          custom.style.display = 'block';
          custom.focus();
          due = custom.value || todayYmd();
        } else {
          custom.style.display = 'none';
          due = v;
        }
      }));
      $('#f-due-custom', root).addEventListener('change', (e) => { due = e.target.value; });

      if (t) {
        $('#f-del', root).onclick = () => {
          closeSheet();
          db.tasks = db.tasks.filter((x) => x.id !== t.id);
          save(); renderAll();
          toast('已删除');
        };
      }

      $('#f-save', root).onclick = () => {
        const title = $('#f-title', root).value.trim();
        if (!title) { toast('先写一句要做什么'); return; }
        const note = $('#f-note', root).value.trim();
        if (t) {
          Object.assign(t, { title, prio, due, note });
        } else {
          db.tasks.unshift({ id: uid(), title, prio, due, note, done: false, createdAt: new Date().toISOString() });
        }
        save(); closeSheet(); renderAll();
        toast(t ? '已更新' : '已添加');
      };
    });
  }

  function editEvent(id, date) {
    const e = id ? db.events.find((x) => x.id === id) : null;
    const cur = e || { title: '', date: date || selDate || todayYmd(), start: '', end: '', place: '', note: '' };
    openSheet(`
      <h3>${e ? '编辑日程' : '新建日程'}</h3>
      <div class="field">
        <label>日程标题</label>
        <input class="input" id="e-title" placeholder="例如：项目评审" value="${esc(cur.title)}">
      </div>
      <div class="field">
        <label>日期</label>
        <input type="date" class="input" id="e-date" value="${esc(cur.date)}">
      </div>
      <div class="field row-2">
        <div><label>开始</label><input type="time" class="input" id="e-start" value="${esc(cur.start || '')}"></div>
        <div><label>结束</label><input type="time" class="input" id="e-end" value="${esc(cur.end || '')}"></div>
      </div>
      <div class="field">
        <label>地点（可选）</label>
        <input class="input" id="e-place" placeholder="线上 / 三楼会议室" value="${esc(cur.place || '')}">
      </div>
      <div class="sheet-actions">
        ${e ? '<button class="btn btn-ghost" id="e-del" style="flex:0 0 48px">删</button>' : '<button class="btn btn-ghost" data-close>取消</button>'}
        <button class="btn btn-primary" id="e-save">保存</button>
      </div>
    `, (root) => {
      if (e) {
        $('#e-del', root).onclick = () => {
          closeSheet();
          db.events = db.events.filter((x) => x.id !== e.id);
          save(); renderAll(); toast('已删除');
        };
      }
      $('#e-save', root).onclick = () => {
        const title = $('#e-title', root).value.trim();
        if (!title) { toast('写个标题'); return; }
        const data = {
          title,
          date: $('#e-date', root).value || todayYmd(),
          start: $('#e-start', root).value,
          end: $('#e-end', root).value,
          place: $('#e-place', root).value.trim(),
          note: ''
        };
        if (e) Object.assign(e, data);
        else db.events.push(Object.assign({ id: uid() }, data));
        selDate = data.date;
        calYear = parseYmd(selDate).getFullYear();
        calMonth = parseYmd(selDate).getMonth();
        save(); closeSheet(); renderAll();
        toast(e ? '已更新' : '已添加');
        if (tab !== 'schedule') go('schedule'); else renderSchedule();
      };
    });
  }

  function editResume() {
    const r = db.resume;
    openSheet(`
      <h3>编辑简历</h3>
      <div class="field row-2">
        <div><label>姓名</label><input class="input" id="r-name" value="${esc(r.name)}" placeholder="张三"></div>
        <div><label>职位 / 身份</label><input class="input" id="r-title" value="${esc(r.title)}" placeholder="前端开发"></div>
      </div>
      <div class="field">
        <label>一句话介绍</label>
        <input class="input" id="r-intro" value="${esc(r.intro)}" placeholder="三年经验，做数据可视化">
      </div>
      <div class="field">
        <label>教育经历</label>
        <textarea class="textarea" id="r-edu" placeholder="2020–2024 某某大学 · 计算机科学">${esc(r.education)}</textarea>
      </div>
      <div class="field">
        <label>工作 / 项目经历</label>
        <textarea class="textarea" id="r-work" placeholder="2024 至今 某公司 · 负责 X 项目，做了 Y">${esc(r.work)}</textarea>
      </div>
      <div class="field">
        <label>技能</label>
        <textarea class="textarea" id="r-skills" placeholder="JavaScript、TypeScript、React、Figma" style="min-height:64px">${esc(r.skills)}</textarea>
      </div>
      <div class="field">
        <label>联系方式</label>
        <input class="input" id="r-contact" value="${esc(r.contact)}" placeholder="邮箱 / 手机 / 主页">
      </div>
      <div class="sheet-actions">
        <button class="btn btn-ghost" data-close>取消</button>
        <button class="btn btn-primary" id="r-save">保存</button>
      </div>
    `, (root) => {
      $('#r-save', root).onclick = () => {
        db.resume = {
          name: $('#r-name', root).value.trim(),
          title: $('#r-title', root).value.trim(),
          intro: $('#r-intro', root).value.trim(),
          education: $('#r-edu', root).value.trim(),
          work: $('#r-work', root).value.trim(),
          skills: $('#r-skills', root).value.trim(),
          contact: $('#r-contact', root).value.trim()
        };
        save(); closeSheet(); renderMe();
        toast('简历已保存');
      };
    });
  }

  /* ============ 导入导出 ============ */
  function exportData() {
    const data = JSON.stringify(db, null, 2);
    const name = `序屿备份-${todayYmd()}.json`;
    try {
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 800);
      toast('已导出，检查手机「下载」目录');
    } catch (e) {
      openSheet(`
        <h3>复制备份内容</h3>
        <p style="font-size:13px;color:var(--muted);margin:-8px 0 14px">当前浏览器不支持直接下载，长按下面内容全选复制即可。</p>
        <textarea class="textarea" style="min-height:200px;font-size:12px" readonly>${esc(data)}</textarea>
        <div class="sheet-actions"><button class="btn btn-primary btn-block" data-close>好</button></div>
      `);
    }
  }

  function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const f = input.files && input.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const j = JSON.parse(String(reader.result));
          if (!j || typeof j !== 'object') throw new Error('格式不对');
          confirmSheet('导入数据？', '会覆盖当前的全部待办、日程和简历。', '覆盖导入', () => {
            db = Object.assign(blank(), j);
            db.resume = Object.assign(blank().resume, j.resume || {});
            db.tasks = Array.isArray(j.tasks) ? j.tasks : [];
            db.events = Array.isArray(j.events) ? j.events : [];
            save(); applyTheme(); renderAll();
            toast(`已导入 ${db.tasks.length} 条待办、${db.events.length} 条日程`);
          }, true);
        } catch (e) {
          toast('文件不是有效的序屿备份');
        }
      };
      reader.readAsText(f);
    };
    input.click();
  }

  /* ============ 示例数据 ============ */
  function seed() {
    const t = todayYmd();
    db.tasks = [
      { id: uid(), title: '把作品集最后一页排完', prio: 1, due: t, note: '', done: false, createdAt: new Date().toISOString() },
      { id: uid(), title: '回复导师的邮件', prio: 0, due: t, note: '', done: false, createdAt: new Date().toISOString() },
      { id: uid(), title: '买一袋咖啡豆', prio: 0, due: addDays(t, 1), note: '', done: false, createdAt: new Date().toISOString() },
      { id: uid(), title: '整理上周的会议记录', prio: 0, due: addDays(t, -2), note: '', done: false, createdAt: new Date().toISOString() },
      { id: uid(), title: '续费云服务器', prio: 2, due: '', note: '', done: false, createdAt: new Date().toISOString() },
      { id: uid(), title: '写完需求文档初稿', prio: 0, due: t, note: '', done: true, createdAt: new Date().toISOString(), doneAt: new Date().toISOString() }
    ];
    db.events = [
      { id: uid(), title: '项目评审', date: t, start: '10:00', end: '11:00', place: '三楼会议室', note: '' },
      { id: uid(), title: '和设计对稿', date: t, start: '14:30', end: '15:00', place: '线上', note: '' },
      { id: uid(), title: '晚饭 · 楼下小馆', date: t, start: '18:30', end: '19:30', place: '', note: '' },
      { id: uid(), title: '周会', date: addDays(t, 1), start: '09:30', end: '10:00', place: '大会议室', note: '' },
      { id: uid(), title: '体检', date: addDays(t, 3), start: '08:00', end: '10:00', place: '市一医院', note: '' }
    ];
    db.resume = {
      name: '张三',
      title: '产品设计师',
      intro: '做界面，也做点前端；喜欢把复杂的东西收进一张干净的表格里。',
      education: '2019–2023 某某大学 · 视觉传达设计',
      work: '2023 至今 · 某科技公司\n负责日程工具的产品设计与前端实现，主导 3 个版本迭代。',
      skills: 'Figma、HTML/CSS、JavaScript、动效设计',
      contact: 'zhangsan@example.com'
    };
    save();
    renderAll();
    toast('已载入示例数据，随时可清空');
  }

  /* ============ 事件绑定 ============ */
  function bindGlobal() {
    $$('#tabbar .tab').forEach((b) => b.addEventListener('click', () => { haptic(); go(b.dataset.tab); }));

    document.addEventListener('click', (e) => {
      const goBtn = e.target.closest('[data-go]');
      if (goBtn) { go(goBtn.dataset.go); return; }

      const newBtn = e.target.closest('[data-new]');
      if (newBtn) {
        if (newBtn.dataset.new === 'task') editTask();
        else editEvent(null, selDate);
        return;
      }

      // 勾选待办
      const taskEl = e.target.closest('[data-task]');
      if (taskEl) {
        toggleTask(taskEl.dataset.task);
        return;
      }

      // 点日程 → 编辑
      const evEl = e.target.closest('[data-ev]');
      if (evEl) {
        editEvent(evEl.dataset.ev);
        return;
      }

      // 日历选择
      const calCell = e.target.closest('[data-date]');
      if (calCell) {
        selDate = calCell.dataset.date;
        const d = parseYmd(selDate);
        if (d.getMonth() !== calMonth || d.getFullYear() !== calYear) {
          calYear = d.getFullYear(); calMonth = d.getMonth();
        }
        drawCalendar(); drawDayBlock();
        haptic(6);
        return;
      }
    });

    $('#cal-prev').addEventListener('click', () => {
      calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; }
      drawCalendar(); haptic(6);
    });
    $('#cal-next').addEventListener('click', () => {
      calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; }
      drawCalendar(); haptic(6);
    });
    $('#cal-title').addEventListener('click', () => {
      const t = new Date();
      calYear = t.getFullYear(); calMonth = t.getMonth(); selDate = todayYmd();
      drawCalendar(); drawDayBlock();
    });
    $('#btn-today-jump').addEventListener('click', () => {
      const t = new Date();
      calYear = t.getFullYear(); calMonth = t.getMonth(); selDate = todayYmd();
      drawCalendar(); drawDayBlock(); toast('已回到今天');
    });

    $$('#task-filter .seg-item').forEach((b) => b.addEventListener('click', () => {
      taskFilter = b.dataset.filter;
      $$('#task-filter .seg-item').forEach((x) => x.classList.toggle('is-on', x === b));
      renderTasks(); haptic(6);
    }));

    $('#fab').addEventListener('click', () => {
      haptic(10);
      if (tab === 'schedule') editEvent(null, selDate);
      else editTask();
    });

    $('#btn-theme-quick').addEventListener('click', () => {
      db.theme = db.theme === 'dark' ? 'light' : db.theme === 'light' ? 'auto' : 'dark';
      save(); applyTheme();
      toast(db.theme === 'auto' ? '跟随系统' : db.theme === 'dark' ? '深色外观' : '浅色外观');
      haptic();
    });

    $$('#theme-seg button').forEach((b) => b.addEventListener('click', () => {
      db.theme = b.dataset.themeSet;
      save(); applyTheme(); haptic();
    }));

    $('#btn-resume-edit').addEventListener('click', editResume);
    $('#profile-card').addEventListener('click', editResume);
    $('#btn-export').addEventListener('click', exportData);
    $('#btn-import').addEventListener('click', importData);
    $('#btn-clear').addEventListener('click', () => {
      confirmSheet('清空全部数据？', '所有待办、日程和简历都会被删除，且无法恢复。建议先导出备份。', '全部清空', () => {
        db = blank(); save(); applyTheme(); renderAll();
        toast('已清空');
      }, true);
    });

    $('#btn-seed').addEventListener('click', () => {
      confirmSheet('载入示例数据？', '会用一份演示用的待办、日程和简历覆盖当前内容。', '载入', seed, false);
    });

    // 长按：删除/编辑快捷
    let pressTimer = null, pressEl = null, moved = false;
    document.addEventListener('touchstart', (e) => {
      const row = e.target.closest('[data-task]');
      if (!row) return;
      pressEl = row; moved = false;
      pressTimer = setTimeout(() => {
        if (!moved && pressEl) {
          haptic(14);
          const id = pressEl.dataset.task;
          const t = db.tasks.find((x) => x.id === id);
          if (!t) return;
          openSheet(`
            <h3>${esc(t.title)}</h3>
            <div class="sheet-actions">
              <button class="btn btn-ghost" data-close>取消</button>
              <button class="btn btn-primary" id="qs-edit">编辑</button>
            </div>
            <div class="sheet-actions" style="margin-top:10px">
              <button class="btn btn-ghost btn-block" id="qs-del" style="color:#ff8a8a">删除这条</button>
            </div>
          `, (root) => {
            $('#qs-edit', root).onclick = () => { closeSheet(); setTimeout(() => editTask(id), 260); };
            $('#qs-del', root).onclick = () => {
              closeSheet();
              db.tasks = db.tasks.filter((x) => x.id !== id);
              save(); renderAll(); toast('已删除');
            };
          });
        }
      }, 520);
    }, { passive: true });
    document.addEventListener('touchmove', () => {
      moved = true;
      clearTimeout(pressTimer);
    }, { passive: true });
    document.addEventListener('touchend', () => clearTimeout(pressTimer), { passive: true });
  }

  function toggleTask(id) {
    const t = db.tasks.find((x) => x.id === id);
    if (!t) return;
    t.done = !t.done;
    t.doneAt = t.done ? new Date().toISOString() : null;
    haptic(t.done ? 12 : 6);
    save();
    renderAll();
    if (t.done) {
      toast('完成了', {
        label: '撤销',
        onClick: () => { t.done = false; t.doneAt = null; save(); renderAll(); }
      });
    }
  }

  /* =========================================================
     v1.1：图片仓库 / 作品集 / 生成网站 / AI 对话
     ========================================================= */

  /* ---------- 图片仓库（IndexedDB，存压缩后的 blob） ---------- */
  const Media = (function () {
    let dbp = null;
    function open() {
      if (dbp) return Promise.resolve(dbp);
      return new Promise((resolve, reject) => {
        const req = indexedDB.open('xuyu-media', 1);
        req.onupgradeneeded = () => {
          const d = req.result;
          if (!d.objectStoreNames.contains('img')) d.createObjectStore('img');
        };
        req.onsuccess = () => { dbp = req.result; resolve(dbp); };
        req.onerror = () => reject(req.error);
      });
    }
    function tx(mode) {
      return open().then((d) => d.transaction('img', mode).objectStore('img'));
    }
    return {
      put(id, blob) {
        return tx('readwrite').then((s) => new Promise((res, rej) => {
          const r = s.put(blob, id);
          r.onsuccess = () => res(true);
          r.onerror = () => rej(r.error);
        }));
      },
      get(id) {
        return tx('readonly').then((s) => new Promise((res) => {
          const r = s.get(id);
          r.onsuccess = () => res(r.result || null);
          r.onerror = () => res(null);
        }));
      },
      del(id) {
        return tx('readwrite').then((s) => new Promise((res) => {
          const r = s.delete(id);
          r.onsuccess = () => res(true);
          r.onerror = () => res(false);
        }));
      }
    };
  })();

  const thumbCache = new Map();
  function thumbUrl(id) {
    if (thumbCache.has(id)) return Promise.resolve(thumbCache.get(id));
    return Media.get(id).then((blob) => {
      if (!blob) return '';
      const url = URL.createObjectURL(blob);
      thumbCache.set(id, url);
      return url;
    });
  }
  function blobToDataUrl(blob) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  /** 压缩图片：最长边 1400，webp 0.82 */
  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 1400;
        let { width: w, height: h } = img;
        if (Math.max(w, h) > max) {
          const k = max / Math.max(w, h);
          w = Math.round(w * k); h = Math.round(h * k);
        }
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        cv.toBlob((blob) => {
          if (blob) resolve({ blob, w, h });
          else reject(new Error('压缩失败'));
        }, 'image/webp', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')); };
      img.src = url;
    });
  }

  /* ---------- 作品集数据 ---------- */
  function getPortfolio(id) { return db.portfolios.find((p) => p.id === id) || null; }
  function getProject(pf, id) { return pf && pf.projects ? pf.projects.find((x) => x.id === id) : null; }

  const worksState = { level: 'list', pfId: null, pjId: null };

  function renderWorks() {
    const body = $('#works-body');
    const titleEl = $('#works-title');
    const backBtn = $('#works-back');
    const siteBtn = $('#works-site');

    if (worksState.level === 'list') {
      titleEl.textContent = '作品集';
      backBtn.hidden = true;
      siteBtn.hidden = true;
      const n = db.portfolios.length;
      const total = db.portfolios.reduce((s, p) => s + ((p.projects || []).length), 0);
      body.innerHTML = `
        <div class="works-hero">
          <h2>把做过的东西，收成一本</h2>
          <p>${n ? `${n} 个作品集 · ${total} 个项目` : '新建作品集，把项目和图放进来；放好后可以一键生成一个能直接打开的展示网页。'}</p>
        </div>
        <div class="pf-list">
          ${db.portfolios.map((pf) => `
            <button class="pf-card" data-pf="${pf.id}">
              <span class="pf-icon">${esc((pf.name || '未命名').slice(0, 1))}</span>
              <span class="pf-main">
                <span class="pf-name">${esc(pf.name || '未命名作品集')}</span>
                <span class="pf-sub">${(pf.projects || []).length} 个项目${pf.desc ? ' · ' + esc(pf.desc) : ''}</span>
              </span>
              <svg class="pf-go" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>
            </button>`).join('')}
        </div>
        <button class="add-row" data-pf-new>＋ 新建作品集</button>
      `;
      return;
    }

    const pf = getPortfolio(worksState.pfId);
    if (!pf) { worksState.level = 'list'; renderWorks(); return; }

    if (worksState.level === 'pf') {
      titleEl.textContent = pf.name || '作品集';
      backBtn.hidden = false;
      siteBtn.hidden = false;
      const projects = pf.projects || [];
      body.innerHTML = `
        <div class="works-hero">
          <h2>${esc(pf.name || '未命名作品集')}</h2>
          <p>${projects.length ? `${projects.length} 个项目${pf.desc ? ' · ' + esc(pf.desc) : ''}` : '还没有项目。加一个项目，填标题、写介绍、放几张图。'}</p>
        </div>
        <div class="pj-list">
          ${projects.map((pj) => `
            <div class="pj-card" data-pj="${pj.id}">
              <div class="pj-top">
                <span class="pj-title">${esc(pj.title || '未命名项目')}</span>
                <span class="pj-count">${(pj.images || []).length} 图</span>
              </div>
              ${pj.text ? `<div class="pj-text">${esc(pj.text)}</div>` : ''}
              <div class="thumb-row" data-thumbs="${pj.id}"></div>
            </div>`).join('')}
        </div>
        <button class="add-row" data-pj-new>＋ 新建项目</button>
        <button class="add-row" data-make-site style="border-style:solid;color:var(--brand-2)">生成作品展示网页</button>
      `;
      hydrateThumbs(body);
      return;
    }

    // 项目详情
    const pj = getProject(pf, worksState.pjId);
    if (!pj) { worksState.level = 'pf'; renderWorks(); return; }
    titleEl.textContent = pj.title || '项目';
    backBtn.hidden = false;
    siteBtn.hidden = true;
    body.innerHTML = `
      <div class="works-hero">
        <h2>${esc(pj.title || '未命名项目')}</h2>
        <p>${pj.text ? esc(pj.text) : '还没有介绍文字'}</p>
      </div>
      <div class="media-grid" data-media="${pj.id}">
        <button class="media-add" data-img-add aria-label="添加图片">＋</button>
      </div>
      <button class="add-row" data-pj-edit>编辑文字 / 删除项目</button>
    `;
    hydrateMedia(body, pj);
  }

  function hydrateThumbs(root) {
    $$('[data-thumbs]', root).forEach((row) => {
      const pjId = row.dataset.thumbs;
      const pf = getPortfolio(worksState.pfId);
      const pj = getProject(pf, pjId);
      if (!pj) return;
      const imgs = (pj.images || []).slice(0, 4);
      Promise.all(imgs.map((im) => thumbUrl(im.id))).then((urls) => {
        row.innerHTML = urls.filter(Boolean).map((u) => `<img src="${u}" alt="">`).join('');
      });
    });
  }

  function hydrateMedia(root, pj) {
    const grid = $('[data-media]', root);
    if (!grid) return;
    const imgs = pj.images || [];
    Promise.all(imgs.map((im) => thumbUrl(im.id))).then((urls) => {
      const html = imgs.map((im, i) => urls[i]
        ? `<div class="media-item"><img src="${urls[i]}" alt=""><button class="media-del" data-img-del="${im.id}">×</button></div>`
        : '').join('');
      grid.insertAdjacentHTML('afterbegin', html);
    });
  }

  /* ---------- 作品集编辑弹层 ---------- */
  function editPortfolio(id) {
    const pf = id ? getPortfolio(id) : null;
    const cur = pf || { name: '', desc: '' };
    openSheet(`
      <h3>${pf ? '编辑作品集' : '新建作品集'}</h3>
      <div class="field">
        <label>名称</label>
        <input class="input" id="pf-name" placeholder="例如：交互设计 / 视觉作品" value="${esc(cur.name)}">
      </div>
      <div class="field">
        <label>一句话说明（可选）</label>
        <input class="input" id="pf-desc" placeholder="2024–2026 的作品" value="${esc(cur.desc || '')}">
      </div>
      <div class="sheet-actions">
        ${pf ? '<button class="btn btn-ghost" id="pf-del" style="flex:0 0 48px">删</button>' : '<button class="btn btn-ghost" data-close>取消</button>'}
        <button class="btn btn-primary" id="pf-save">保存</button>
      </div>
    `, (root) => {
      if (pf) {
        $('#pf-del', root).onclick = () => {
          closeSheet();
          confirmSheet('删除这个作品集？', '里面的项目和图片会一起删除，不可恢复。', '删除', () => {
            (pf.projects || []).forEach((pj) => (pj.images || []).forEach((im) => Media.del(im.id)));
            db.portfolios = db.portfolios.filter((x) => x.id !== pf.id);
            save(); worksState.level = 'list'; renderWorks();
            toast('已删除');
          }, true);
        };
      }
      $('#pf-save', root).onclick = () => {
        const name = $('#pf-name', root).value.trim();
        if (!name) { toast('给作品集起个名字'); return; }
        const desc = $('#pf-desc', root).value.trim();
        if (pf) Object.assign(pf, { name, desc });
        else db.portfolios.unshift({ id: uid(), name, desc, projects: [], createdAt: new Date().toISOString() });
        save(); closeSheet(); renderWorks();
        toast('已保存');
      };
    });
  }

  function editProject(pfId, pjId) {
    const pf = getPortfolio(pfId);
    if (!pf) return;
    pf.projects = pf.projects || [];
    const pj = pjId ? getProject(pf, pjId) : null;
    const cur = pj || { title: '', text: '' };
    openSheet(`
      <h3>${pj ? '编辑项目' : '新建项目'}</h3>
      <div class="field">
        <label>项目标题</label>
        <input class="input" id="pj-title" placeholder="例如：序屿 — 本地日程工具" value="${esc(cur.title)}">
      </div>
      <div class="field">
        <label>介绍</label>
        <textarea class="textarea" id="pj-text" placeholder="做了什么、解决了什么问题、结果如何">${esc(cur.text)}</textarea>
      </div>
      <div class="sheet-actions">
        ${pj ? '<button class="btn btn-ghost" id="pj-del" style="flex:0 0 48px">删</button>' : '<button class="btn btn-ghost" data-close>取消</button>'}
        <button class="btn btn-primary" id="pj-save">保存</button>
      </div>
    `, (root) => {
      if (pj) {
        $('#pj-del', root).onclick = () => {
          closeSheet();
          (pj.images || []).forEach((im) => Media.del(im.id));
          pf.projects = pf.projects.filter((x) => x.id !== pj.id);
          save(); worksState.level = 'pf'; renderWorks();
          toast('已删除项目');
        };
      }
      $('#pj-save', root).onclick = () => {
        const title = $('#pj-title', root).value.trim();
        if (!title) { toast('写个标题'); return; }
        const text = $('#pj-text', root).value.trim();
        if (pj) Object.assign(pj, { title, text });
        else {
          const np = { id: uid(), title, text, images: [], createdAt: new Date().toISOString() };
          pf.projects.unshift(np);
          worksState.pjId = np.id;
          worksState.level = 'pj';
        }
        save(); closeSheet(); renderWorks();
        toast('已保存');
      };
    });
  }

  /* ---------- 选图 ---------- */
  function pickImages(pfId, pjId) {
    const pf = getPortfolio(pfId);
    const pj = getProject(pf, pjId);
    if (!pj) return;
    pj.images = pj.images || [];

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.onchange = async () => {
      const files = Array.from(input.files || []);
      if (!files.length) return;
      if (pj.images.length + files.length > 12) {
        toast('一个项目最多 12 张图');
        return;
      }
      toast('处理图片中…');
      let ok = 0;
      for (const f of files) {
        try {
          const { blob, w, h } = await compressImage(f);
          const id = uid();
          await Media.put(id, blob);
          pj.images.push({ id, w, h, name: f.name || '图片' });
          ok++;
        } catch (e) {
          console.warn(e);
        }
      }
      save();
      renderWorks();
      toast(ok ? `已添加 ${ok} 张` : '图片处理失败');
    };
    input.click();
  }

  /* ---------- 生成展示网站 ---------- */
  async function generateSite(pfId) {
    const pf = getPortfolio(pfId);
    if (!pf) return;
    if (!(pf.projects || []).length) { toast('先加一个项目'); return; }

    toast('生成中…');
    const projects = [];
    for (const pj of pf.projects) {
      const imgs = [];
      for (const im of (pj.images || [])) {
        const blob = await Media.get(im.id);
        if (blob) imgs.push(await blobToDataUrl(blob));
      }
      projects.push({ title: pj.title || '', text: pj.text || '', images: imgs });
    }

    const html = buildSiteHtml(pf, projects, db.resume);
    const frame = $('#site-frame');
    frame.srcdoc = html;
    $('#site-meta').textContent = `${projects.length} 个项目 · ${Math.round(html.length / 1024)} KB`;
    $('#site-page').hidden = false;
    lastSiteHtml = html;
    lastSiteName = (pf.name || '作品集').replace(/[\\/:*?"<>|]/g, '_');
  }

  let lastSiteHtml = '';
  let lastSiteName = '作品集';

  function buildSiteHtml(pf, projects, r) {
    const name = (r.name || '我的作品').trim();
    const intro = (r.intro || pf.desc || '').trim();
    const contact = [r.contact, r.title].filter(Boolean).join(' · ');

    const cards = projects.map((p, i) => {
      const cover = p.images[0];
      const more = p.images.slice(1).map((src) => `<img src="${src}" alt="">`).join('');
      return `
      <article class="card${cover ? '' : ' noimg'}" data-i="${i}">
        ${cover ? `<div class="cover"><img src="${cover}" alt="">` + (more ? `<div class="more" hidden>${more}</div>` : '') + `</div>` : ''}
        <div class="body">
          <h3>${esc(p.title)}</h3>
          ${p.text ? `<p>${esc(p.text)}</p>` : ''}
          <span class="num">${String(i + 1).padStart(2, '0')}</span>
        </div>
      </article>`;
    }).join('');

    return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(name)} · ${esc(pf.name || '作品集')}</title>
<style>
:root{--bg:#08080f;--fg:#f3f4f8;--mut:rgba(243,244,248,.58);--line:rgba(255,255,255,.1);--ac:#8b6dff;--ac2:#2ee6c5}
*{margin:0;padding:0;box-sizing:border-box}
body{background:var(--bg);color:var(--fg);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",system-ui,sans-serif;line-height:1.65;-webkit-font-smoothing:antialiased;overflow-x:hidden}
.backdrop{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden}
.backdrop::before{content:"";position:absolute;width:74vw;height:74vw;left:-16vw;top:-26vw;border-radius:50%;background:radial-gradient(circle,rgba(122,92,255,.34),transparent 66%);filter:blur(50px)}
.backdrop::after{content:"";position:absolute;width:56vw;height:56vw;right:-20vw;top:6vw;border-radius:50%;background:radial-gradient(circle,rgba(46,230,197,.18),transparent 68%);filter:blur(60px)}
.wrap{position:relative;z-index:1;max-width:1080px;margin:0 auto;padding:0 24px}
header{padding:clamp(64px,11vh,130px) 0 clamp(34px,5vh,60px)}
h1{font-size:clamp(40px,8vw,84px);font-weight:600;letter-spacing:-.03em;line-height:1.05}
.tag{margin-top:18px;font-size:clamp(14px,2vw,17px);color:var(--mut);max-width:38em}
.meta{margin-top:26px;display:flex;gap:10px;flex-wrap:wrap;font-size:13px;color:var(--mut)}
.meta span{padding:6px 14px;border:1px solid var(--line);border-radius:999px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:22px;padding-bottom:80px;align-items:start}
.card{border:1px solid var(--line);border-radius:20px;overflow:hidden;background:rgba(255,255,255,.035);transition:transform .35s cubic-bezier(.22,1,.36,1),border-color .35s}
.card:hover{transform:translateY(-4px);border-color:rgba(167,139,250,.45)}
.cover{aspect-ratio:16/10;overflow:hidden;background:#12121c}
.cover img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .6s cubic-bezier(.22,1,.36,1)}
.card:hover .cover img{transform:scale(1.05)}
.card.noimg{background:linear-gradient(160deg,rgba(139,109,255,.16),rgba(46,230,197,.06) 75%);position:relative;padding-top:4px}
.card.noimg::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,rgba(139,109,255,.9),rgba(46,230,197,.7))}
.card.noimg .body{padding:26px 22px 30px}
.card.noimg .body h3{font-size:18px}
.body{padding:18px 20px 22px;position:relative}
.body h3{font-size:17px;font-weight:600;letter-spacing:-.01em}
.body p{margin-top:8px;font-size:13.5px;color:var(--mut);display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.num{position:absolute;right:18px;top:16px;font-size:11px;letter-spacing:.18em;color:rgba(243,244,248,.22)}
footer{border-top:1px solid var(--line);padding:30px 0 46px;font-size:12px;color:rgba(243,244,248,.34);display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
footer b{color:rgba(243,244,248,.62);font-weight:600}
.lb{position:fixed;inset:0;background:rgba(4,4,8,.94);display:none;place-items:center;padding:20px;z-index:9}
.lb.on{display:grid}
.lb img{max-width:100%;max-height:88vh;border-radius:12px}
.lb .close{position:absolute;top:16px;right:18px;color:#fff;font-size:26px;background:none;border:0;cursor:pointer}
@media(max-width:520px){.grid{grid-template-columns:1fr}}
</style></head>
<body>
<div class="backdrop" aria-hidden="true"></div>
<div class="wrap">
  <header>
    <h1>${esc(name)}</h1>
    ${intro ? `<p class="tag">${esc(intro)}</p>` : ''}
    <div class="meta">
      <span>${esc(pf.name || '作品集')}</span>
      ${projects.length ? `<span>${projects.length} 个项目</span>` : ''}
      ${contact ? `<span>${esc(contact)}</span>` : ''}
    </div>
  </header>
  <main class="grid">${cards}</main>
  <footer><span>由 <b>序屿</b> 生成 · 单文件离线可用</span><span>${esc(new Date().toLocaleDateString('zh-CN'))}</span></footer>
</div>
<div class="lb" id="lb"><button class="close" aria-label="close">×</button><img alt=""></div>
<script>
(function(){
  var lb=document.getElementById('lb'),im=lb.querySelector('img');
  lb.addEventListener('click',function(e){if(e.target===lb||e.target.className==='close'){lb.classList.remove('on')}});
  document.querySelectorAll('.cover img,.more img').forEach(function(img){
    img.style.cursor='zoom-in';
    img.addEventListener('click',function(){im.src=img.src;lb.classList.add('on')});
  });
})();
</script>
</body></html>`;
  }

  function downloadSite() {
    if (!lastSiteHtml) { toast('还没有生成'); return; }
    try {
      const blob = new Blob([lastSiteHtml], { type: 'text/html;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = lastSiteName + '-作品集.html';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 1000);
      toast('已保存，去「下载」目录看看');
    } catch (e) {
      toast('当前浏览器不支持下载，试试复制代码');
    }
  }

  async function shareSite() {
    if (!lastSiteHtml) return;
    try {
      const file = new File([lastSiteHtml], lastSiteName + '-作品集.html', { type: 'text/html' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: lastSiteName + ' 作品集' });
        return;
      }
    } catch (e) { /* 用户取消或环境不支持 */ }
    copyText(lastSiteHtml, '网页代码已复制，粘贴到 .html 文件即可打开');
  }

  function copyText(text, okMsg) {
    const done = () => toast(okMsg || '已复制');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallback());
    } else fallback();
    function fallback() {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败，请长按选择'); }
      ta.remove();
    }
  }

  /* ---------- AI 对话 ---------- */
  const AI_PROVIDERS = {
    deepseek: {
      label: 'DeepSeek',
      base: 'https://api.deepseek.com/chat/completions',
      models: ['deepseek-chat', 'deepseek-reasoner'],
      keyUrl: 'https://platform.deepseek.com/api_keys'
    },
    qwen: {
      label: '通义千问',
      base: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      models: ['qwen-max', 'qwen-plus', 'qwen-turbo'],
      keyUrl: 'https://bailian.console.aliyun.com/?tab=api-key'
    },
    glm: {
      label: '智谱 GLM',
      base: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
      models: ['glm-4-flash', 'glm-4-plus', 'glm-4-air'],
      keyUrl: 'https://open.bigmodel.cn/usercenter/apikeys'
    },
    moonshot: {
      label: 'Kimi',
      base: 'https://api.moonshot.cn/v1/chat/completions',
      models: ['moonshot-v1-8k', 'moonshot-v1-32k'],
      keyUrl: 'https://platform.moonshot.cn/console/api-keys'
    },
    doubao: {
      label: '豆包',
      base: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
      models: ['doubao-1-5-pro-32k-250115', 'doubao-1-5-lite-32k-250115'],
      keyUrl: 'https://console.volcengine.com/ark'
    }
  };

  let aiAbort = null;
  let aiBusy = false;

  function aiState() {
    if (!db.ai) db.ai = { provider: 'deepseek', model: '', keys: {}, temperature: 0.7, history: [] };
    if (!db.ai.keys) db.ai.keys = {};
    if (!Array.isArray(db.ai.history)) db.ai.history = [];
    return db.ai;
  }
  function aiCurrentModel() {
    const st = aiState();
    return st.model || (AI_PROVIDERS[st.provider] || AI_PROVIDERS.deepseek).models[0];
  }
  function aiKey() {
    const st = aiState();
    return (st.keys[st.provider] || '').trim();
  }

  function openAI() {
    $('#ai-page').hidden = false;
    const st = aiState();
    $('#ai-model-label').textContent = (AI_PROVIDERS[st.provider] || {}).label + ' · ' + aiCurrentModel() + (aiKey() ? '' : ' · 未配置 Key');
    renderAIMsgs();
    setTimeout(() => $('#ai-input').focus(), 120);
  }
  function closeAI() {
    $('#ai-page').hidden = true;
    if (aiAbort) { try { aiAbort.abort(); } catch (e) {} aiAbort = null; }
  }

  function renderAIMsgs() {
    const box = $('#ai-msgs');
    const st = aiState();
    if (!st.history.length) {
      box.innerHTML = `
        <div class="ai-empty">
          <b>序屿 AI</b>
          用你自己的 API Key，直接对话。<br>
          先在右上角「设置」里填 Key，再问点什么。
        </div>`;
      return;
    }
    box.innerHTML = st.history.map((m) => msgHtml(m)).join('');
    box.scrollTop = box.scrollHeight;
  }

  function msgHtml(m) {
    const isUser = m.role === 'user';
    return `
      <div class="msg ${isUser ? 'user' : 'bot'}">
        <div class="msg-avatar">${isUser ? '我' : '序'}</div>
        <div class="bubble ${m.error ? 'err' : ''}">${esc(m.content)}</div>
      </div>`;
  }

  function pushMsg(role, content, error) {
    const st = aiState();
    st.history.push({ role, content, error: !!error, at: Date.now() });
    if (st.history.length > 40) st.history = st.history.slice(-40);
    save();
  }

  function appendTyping() {
    const box = $('#ai-msgs');
    const el = document.createElement('div');
    el.className = 'msg bot';
    el.innerHTML = `<div class="msg-avatar">序</div><div class="bubble typing"></div>`;
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
    return el.querySelector('.bubble');
  }

  async function sendAI(text) {
    if (aiBusy) return;
    const st = aiState();
    const key = aiKey();
    if (!key) { aiConfigSheet(); toast('先填 API Key'); return; }

    if (!st.history.length) $('#ai-msgs').innerHTML = '';
    pushMsg('user', text);
    $('#ai-msgs').insertAdjacentHTML('beforeend', msgHtml({ role: 'user', content: text }));
    scrollAIToEnd();

    const bubble = appendTyping();
    aiBusy = true;
    const sendBtn = $('#ai-send');
    sendBtn.classList.add('stop');
    sendBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="2.5"/></svg>';

    aiAbort = new AbortController();
    const provider = AI_PROVIDERS[st.provider] || AI_PROVIDERS.deepseek;
    const baseUrl = (st.bases && st.bases[st.provider]) || provider.base;
    const model = aiCurrentModel();
    const messages = st.history
      .filter((m) => !m.error)
      .slice(-16)
      .map((m) => ({ role: m.role, content: m.content }));

    let answer = '';
    try {
      let res = null;
      let usedProxy = true;
      try {
        res = await fetch('api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ base: baseUrl, apiKey: key, model, messages, temperature: st.temperature, stream: true }),
          signal: aiAbort.signal
        });
        if (res.status === 404 || res.status === 405) usedProxy = false;
      } catch (e) {
        usedProxy = false;
      }

      if (!usedProxy) {
        // 没有本机代理（例如部署到静态托管）→ 浏览器直连模型接口
        res = await fetch(baseUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
          body: JSON.stringify({ model, messages, temperature: st.temperature, stream: true }),
          signal: aiAbort.signal
        });
      }

      if (!res.ok) {
        let detail = '';
        try {
          const j = await res.json();
          detail = (j.error && (j.error.message || j.error)) || j.message || '';
        } catch (e) {}
        throw new Error(`HTTP ${res.status}${detail ? ' · ' + detail : ''}`);
      }

      const ctype = res.headers.get('content-type') || '';
      if (ctype.includes('application/json')) {
        const j = await res.json();
        answer = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
        bubble.textContent = answer;
      } else {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split('\n');
          buf = lines.pop() || '';
          for (const line of lines) {
            const s = line.trim();
            if (!s.startsWith('data:')) continue;
            const data = s.slice(5).trim();
            if (data === '[DONE]') continue;
            try {
              const j = JSON.parse(data);
              const delta = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
              if (delta) {
                answer += delta;
                bubble.textContent = answer;
                scrollAIToEnd();
              }
            } catch (e) { /* 忽略心跳等非 JSON 行 */ }
          }
        }
      }

      bubble.classList.remove('typing');
      if (!answer) throw new Error('模型没有返回内容');
      pushMsg('assistant', answer);
    } catch (err) {
      bubble.classList.remove('typing');
      let msg = String(err && err.message || err);
      if (err && err.name === 'AbortError') {
        msg = '已停止';
        bubble.classList.add('err');
        bubble.textContent = answer ? answer + '\n（已停止）' : '已停止';
        if (answer) pushMsg('assistant', answer);
      } else {
        if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
          msg = '连不上模型接口。用电脑跑 serve.js 后从局域网地址打开（会走本机代理），或检查网络/代理。';
        }
        bubble.classList.add('err');
        bubble.textContent = msg;
        pushMsg('assistant', msg, true);
      }
    } finally {
      aiBusy = false;
      aiAbort = null;
      sendBtn.classList.remove('stop');
      sendBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M12.5 5.5 19 12l-6.5 6.5"/></svg>';
      scrollAIToEnd();
    }
  }

  function scrollAIToEnd() {
    const box = $('#ai-msgs');
    requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
  }

  function aiConfigSheet() {
    const st = aiState();
    const p = AI_PROVIDERS[st.provider] || AI_PROVIDERS.deepseek;
    openSheet(`
      <h3>AI 设置</h3>
      <div class="field">
        <label>服务商</label>
        <div class="date-pills" id="ai-prov">
          ${Object.keys(AI_PROVIDERS).map((k) => `<button data-p="${k}" class="${k === st.provider ? 'is-on' : ''}">${AI_PROVIDERS[k].label}</button>`).join('')}
        </div>
      </div>
      <div class="field">
        <label>模型</label>
        <div class="date-pills" id="ai-model">
          ${p.models.map((m) => `<button data-m="${m}" class="${m === aiCurrentModel() ? 'is-on' : ''}">${m}</button>`).join('')}
          <button data-m="__custom" class="${p.models.indexOf(aiCurrentModel()) < 0 ? 'is-on' : ''}">自定义</button>
        </div>
        <input class="input" id="ai-model-custom" style="margin-top:10px;display:${p.models.indexOf(aiCurrentModel()) < 0 ? 'block' : 'none'}" value="${esc(aiCurrentModel())}" placeholder="模型 ID，如 ep-xxxx">
      </div>
      <div class="field">
        <label>API Key（只存在本机）</label>
        <input class="input" id="ai-key" type="password" value="${esc(st.keys[st.provider] || '')}" placeholder="sk-...">
        <p style="margin-top:8px;font-size:11.5px;color:var(--faint);line-height:1.7">
          在 ${p.label} 控制台创建 Key 后粘贴到这里；留空即不使用。<br>
          <a href="${p.keyUrl}" target="_blank" rel="noreferrer" style="color:var(--brand-2)">去获取 Key →</a>
        </p>
      </div>
      <div class="field">
        <label>接口地址（可选，留空用官方默认）</label>
        <input class="input" id="ai-base" value="${esc((st.bases && st.bases[st.provider]) || '')}" placeholder="${p.base}">
        <p style="margin-top:8px;font-size:11.5px;color:var(--faint);line-height:1.7">
          部署在公网、没有本机代理时，可填自建代理地址（浏览器直连多数服务商会被跨域拦）。
        </p>
      </div>
      <div class="sheet-actions">
        <button class="btn btn-ghost" data-close>取消</button>
        <button class="btn btn-primary" id="ai-save">保存</button>
      </div>
    `, (root) => {
      let provider = st.provider;
      let model = aiCurrentModel();

      const redrawModels = () => {
        const pp = AI_PROVIDERS[provider];
        $('#ai-model', root).innerHTML = pp.models.map((m) => `<button data-m="${m}" class="${m === model ? 'is-on' : ''}">${m}</button>`).join('')
          + `<button data-m="__custom" class="${pp.models.indexOf(model) < 0 ? 'is-on' : ''}">自定义</button>`;
        $('#ai-key', root).value = st.keys[provider] || '';
        bindModels();
      };
      const bindModels = () => {
        $$('#ai-model button', root).forEach((b) => b.addEventListener('click', () => {
          const m = b.dataset.m;
          $$('#ai-model button', root).forEach((x) => x.classList.toggle('is-on', x === b));
          const custom = $('#ai-model-custom', root);
          if (m === '__custom') {
            custom.style.display = 'block';
            custom.focus();
            model = custom.value.trim() || '';
          } else {
            custom.style.display = 'none';
            model = m;
          }
        }));
      };

      $$('#ai-prov button', root).forEach((b) => b.addEventListener('click', () => {
        provider = b.dataset.p;
        model = AI_PROVIDERS[provider].models[0];
        $$('#ai-prov button', root).forEach((x) => x.classList.toggle('is-on', x === b));
        redrawModels();
      }));

      bindModels();
      $('#ai-model-custom', root).addEventListener('input', (e) => { model = e.target.value.trim(); });

      $('#ai-save', root).onclick = () => {
        const keyVal = $('#ai-key', root).value.trim();
        const baseVal = $('#ai-base', root).value.trim();
        st.provider = provider;
        st.model = model;
        st.keys[provider] = keyVal;
        if (!st.bases) st.bases = {};
        if (baseVal) st.bases[provider] = baseVal; else delete st.bases[provider];
        save(); closeSheet();
        $('#ai-model-label').textContent = AI_PROVIDERS[provider].label + ' · ' + aiCurrentModel() + (keyVal ? '' : ' · 未配置 Key');
        toast('已保存');
      };
    });
  }

  /* ---------- 绑定 ---------- */
  function bindExtra() {
    // 作品集
    $('#works-body').addEventListener('click', (e) => {
      const pfNew = e.target.closest('[data-pf-new]');
      if (pfNew) { editPortfolio(); return; }
      const pfCard = e.target.closest('[data-pf]');
      if (pfCard) {
        worksState.level = 'pf';
        worksState.pfId = pfCard.dataset.pf;
        worksState.pjId = null;
        renderWorks();
        return;
      }
      const pjNew = e.target.closest('[data-pj-new]');
      if (pjNew) { editProject(worksState.pfId); return; }
      const makeSite = e.target.closest('[data-make-site]');
      if (makeSite) { generateSite(worksState.pfId); return; }
      const pjCard = e.target.closest('[data-pj]');
      if (pjCard) {
        worksState.level = 'pj';
        worksState.pjId = pjCard.dataset.pj;
        renderWorks();
        return;
      }
      const pjEdit = e.target.closest('[data-pj-edit]');
      if (pjEdit) { editProject(worksState.pfId, worksState.pjId); return; }
      const imgAdd = e.target.closest('[data-img-add]');
      if (imgAdd) { pickImages(worksState.pfId, worksState.pjId); return; }
      const imgDel = e.target.closest('[data-img-del]');
      if (imgDel) {
        const id = imgDel.dataset.imgDel;
        const pf = getPortfolio(worksState.pfId);
        const pj = getProject(pf, worksState.pjId);
        if (!pj) return;
        confirmSheet('删除这张图？', '只从项目里移除，不影响其他地方。', '删除', () => {
          pj.images = (pj.images || []).filter((x) => x.id !== id);
          Media.del(id);
          const u = thumbCache.get(id);
          if (u) { URL.revokeObjectURL(u); thumbCache.delete(id); }
          save(); renderWorks();
        }, true);
        return;
      }
    });

    $('#works-back').addEventListener('click', () => {
      if (worksState.level === 'pj') { worksState.level = 'pf'; worksState.pjId = null; }
      else { worksState.level = 'list'; worksState.pfId = null; }
      renderWorks();
    });

    $('#works-site').addEventListener('click', () => generateSite(worksState.pfId));

    // 生成网站浮层
    $('#site-close').addEventListener('click', () => { $('#site-page').hidden = true; });
    $('#site-download').addEventListener('click', downloadSite);
    $('#site-copy').addEventListener('click', () => copyText(lastSiteHtml, '网页代码已复制'));
    $('#site-share').addEventListener('click', shareSite);

    // AI 入口
    $('#btn-ai').addEventListener('click', openAI);
    $('#btn-ai-me').addEventListener('click', openAI);
    $('#ai-close').addEventListener('click', closeAI);
    $('#ai-config').addEventListener('click', aiConfigSheet);

    const input = $('#ai-input');
    const autoGrow = () => {
      input.style.height = 'auto';
      input.style.height = Math.min(132, input.scrollHeight) + 'px';
    };
    input.addEventListener('input', autoGrow);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submit();
      }
    });
    function submit() {
      const v = input.value.trim();
      if (!v) return;
      if (aiBusy) { toast('还在回答，先等一下'); return; }
      input.value = '';
      autoGrow();
      sendAI(v);
    }
    $('#ai-send').addEventListener('click', () => {
      if (aiBusy && aiAbort) { aiAbort.abort(); return; }
      submit();
    });
  }


  /* =========================================================
     视口兜底：部分手机浏览器（桌面模式、或忽略 viewport meta）
     会以 ~980px 的宽度排版，整页被缩小、字很小。
     这里识别「手机 + 宽视口」并用 zoom 把布局拉回手机宽度。
     ========================================================= */
  function fixViewportScale() {
    const de = document.documentElement;
    const ua = navigator.userAgent || '';
    const isPhone =
      /Android|iPhone|iPod|Windows Phone|HarmonyOS|Mobile/i.test(ua) &&
      !/iPad|Tablet|Macintosh.*Mac OS X 10_15/i.test(ua);

    if (!isPhone) { de.style.zoom = ''; return; }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sw = Math.round(Math.min(window.screen.width || 0, window.screen.availWidth || 0)) || 0;

    // 视口已经很窄（meta 生效）→ 不用处理
    if (vw <= 620) { de.style.zoom = ''; return; }

    const portrait = vw < vh;
    const target = portrait
      ? Math.min(480, sw || 420)
      : Math.min(880, Math.max(sw || 420, 620));

    const zoom = vw / target;
    if (zoom > 1.04 && zoom < 3.6) {
      de.style.zoom = zoom.toFixed(3);
      if (!sessionStorage.getItem('xuyu.zoomHint')) {
        sessionStorage.setItem('xuyu.zoomHint', '1');
        setTimeout(() => toast('已按手机屏幕自动放大显示', { label: '知道了', onClick() {} }), 900);
      }
    } else {
      de.style.zoom = '';
    }
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fixViewportScale, 260);
  });
  window.addEventListener('orientationchange', () => {
    setTimeout(fixViewportScale, 300);
  });

  function renderAll() {
    renderToday();
    renderSchedule();
    renderTasks();
    renderWorks();
    renderMe();
  }

  function boot() {
    load();
    applyTheme();
    fixViewportScale();
    bindGlobal();
    bindExtra();
    renderers.works = renderWorks;
    renderAll();
    go('today');

    // 每分钟刷新「接下来 / 进行中」
    setInterval(() => { if (tab === 'today') renderToday(); }, 60000);

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
