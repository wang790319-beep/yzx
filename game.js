/* ============================================================
   叶子贤的电脑 —— 网页解密游戏
   按《大纲.docx》实现：锁屏(luck) → 桌面(微信/抖音/相册/备忘录/搜索引擎/短信)
   → 微信线索 → 搜索"运气这个东西真的存在吗" → 改系统时间(<2026-07-01)看微信"大师"
   → 改回时间 → 灵异论坛(blazi/102369) → 搜"你的运气好吗"(倒放音频)
   /"运"(借运帖) /"尣"(文言文→查看源代码→氶尣) /"氶尣"(符咒墙藏字)
   → 我的买卖 → 商城 → "我是谁"(尣) → 摄像头 → 仪式 → 结局A/B
   ============================================================ */
'use strict';

/* ================= 工具 ================= */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pad2 = n => (n < 10 ? '0' : '') + n;

/* Zalgo 效果：用 CSS 多层阴影实现（组合字符在中文字体下会渲染成方框，不可用） */
const ZALGO_SHADOW_COLORS = ['#c00', '#7a0d0d', '#a33030', '#4d0505', '#901010'];
function zalgoShadows(text, intensity = 4) {
  const shadows = [];
  const n = 4 + randInt(0, intensity * 2);
  for (let i = 0; i < n; i++) {
    const x = randInt(-3, 3);
    const y = randInt(-2, 2);
    const c = ZALGO_SHADOW_COLORS[randInt(0, ZALGO_SHADOW_COLORS.length - 1)];
    const blur = Math.random() < 0.3 ? ' 1px' : '';
    shadows.push(`${x}px ${y}px${blur} ${c}`);
  }
  return shadows.join(', ');
}
function applyZalgo(el, text, intensity = 4) {
  el.textContent = text;
  let s = zalgoShadows(text, intensity);
  if (el.classList.contains('zl')) s += ', 0 0 22px rgba(200,0,0,.9)';
  el.style.textShadow = s;
  return el;
}

function toast(text, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* 密码可见开关：绑定到密码输入框旁的 👁 按钮 */
function bindPassEye(input, btn) {
  if (!input || !btn) return;
  const update = () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? '🙈' : '👁';
    btn.title = show ? '隐藏密码' : '显示密码';
  };
  btn.addEventListener('mousedown', e => e.preventDefault()); // 不抢输入框焦点
  btn.addEventListener('click', update);
  btn.textContent = '👁'; // 初始：隐藏态，点击可显示
  btn.title = '显示密码';
}

/* ================= 时间机制 ================= */
const JULY1_2026 = new Date(2026, 6, 1, 0, 0, 0); // 2026-07-01 00:00
const S = {
  timeSim: null, // null=真实系统时间；测试脚本专用模拟时间，游戏内无入口
  wxUnread: { yueyue: 99, father: 0, mother: 12, duck: 4, sec: 0, mystery: 1 },
  wxActive: 'yueyue',
  flags: {
    secretReceived: false,
    securityNotice: false,
    memoUnlocked: false,
    forumLoggedIn: false,
    albumTries: 0,
    shopSeq: 0,
    shopRevealed: false,
    foRead: false, // 是否已找到佛文（氶尣帖）——隐藏商城触发条件之一
    masterSeen: false, // 是否经历过时间机关（微信"大师"模式）——论坛在此之前不开放
  },
  browStack: [],
  browCur: { view: 'home', param: null },
  wins: {},
};

function now() { return S.timeSim ? new Date(S.timeSim.getTime()) : new Date(); }
function isPast() { return now().getTime() < JULY1_2026.getTime(); }

/* ================= 进度持久化（刷新不从头开始） ================= */
const SAVE_KEY = 'yexz_save_v1';
function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      unlocked: true,
      flags: S.flags,
      wxUnread: S.wxUnread,
      wxActive: S.wxActive,
    }));
  } catch (e) { /* 忽略 */ }
}
function loadGame() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!d) return false;
    Object.assign(S.flags, d.flags || {});
    Object.assign(S.wxUnread, d.wxUnread || {});
    if (d.wxActive) S.wxActive = d.wxActive;
    return !!d.unlocked;
  } catch (e) { return false; }
}
function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 忽略 */ }
}
function fmtClock(d) { return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
function fmtFull(d) {
  return d.getFullYear() + '/' + pad2(d.getMonth() + 1) + '/' + pad2(d.getDate()) + ' ' + fmtClock(d);
}
function fmtDateLong(d) {
  const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 星期' + wd;
}

let clockTimer = null;
let lastPastState = null;
function startClock() {
  if (clockTimer) clearInterval(clockTimer);
  const tick = () => {
    const d = now();
    const tc = $('#task-clock');
    if (tc) tc.textContent = fmtFull(d);
    const lc = $('#lock-clock');
    if (lc && !$('#screen-lock').classList.contains('hidden')) lc.textContent = fmtClock(d);
    const ld = $('#lock-date');
    if (ld && !$('#screen-lock').classList.contains('hidden')) ld.textContent = fmtDateLong(d);
    // 监听真实系统时间变化（测试用的 S.timeSim 不参与）：跨过 2026-07-01 时自动关闭窗口
    const p = new Date().getTime() < JULY1_2026.getTime();
    if (lastPastState !== null && lastPastState !== p) {
      closeAllWins();
    }
    lastPastState = p;
  };
  tick();
  clockTimer = setInterval(tick, 1000);
}

/* ================= 屏幕切换 ================= */
function showScreen(name) {
  $$('.screen').forEach(s => s.classList.add('hidden'));
  $('#screen-' + name).classList.remove('hidden');
  if (name === 'desktop') startClock();
}

/* ================= 窗口管理 ================= */
function openWin(id, title, bodyHtml, opts = {}) {
  if (S.wins[id]) S.wins[id].el.remove();
  const el = document.createElement('div');
  el.className = 'window focused';
  // 自适应视口：窗口尺寸和位置钳制在屏幕内，保证标题栏和内容都可见
  const vw = window.innerWidth, vh = window.innerHeight;
  const w = Math.min(opts.w || 600, vw - 40);
  const h = Math.min(opts.h || 440, vh - 64);
  let x = opts.x != null ? opts.x : randInt(90, 260) + Object.keys(S.wins).length * 24;
  let y = opts.y != null ? opts.y : randInt(40, 140);
  x = Math.max(8, Math.min(x, vw - w - 8));
  y = Math.max(8, Math.min(y, vh - h - 56));
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  el.style.width = w + 'px';
  el.style.height = h + 'px';
  el.innerHTML = `
    <div class="win-titlebar">
      <span class="wt-title">${title}</span>
      <div class="win-btns">
        <span class="win-min" title="最小化">—</span>
        <span class="win-close" title="关闭">✕</span>
      </div>
    </div>
    <div class="win-body">${bodyHtml}</div>`;
  $('#windows-layer').appendChild(el);
  S.wins[id] = { el, minimized: false, title };
  focusWin(id);

  el.addEventListener('mousedown', () => focusWin(id));
  const tb = el.querySelector('.win-titlebar');
  tb.addEventListener('mousedown', e => {
    if (e.target.classList.contains('win-close') || e.target.classList.contains('win-min')) return;
    e.preventDefault();
    const rect = el.getBoundingClientRect();
    const ox = e.clientX - rect.left, oy = e.clientY - rect.top;
    const mv = ev => {
      // 拖动也钳制在屏幕内（标题栏始终可抓回）
      el.style.left = Math.max(0, Math.min(ev.clientX - ox, window.innerWidth - 80)) + 'px';
      el.style.top = Math.max(0, Math.min(ev.clientY - oy, window.innerHeight - 80)) + 'px';
    };
    const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); };
    document.addEventListener('mousemove', mv);
    document.addEventListener('mouseup', up);
  });
  el.querySelector('.win-close').addEventListener('click', () => closeWin(id));
  el.querySelector('.win-min').addEventListener('click', () => {
    S.wins[id].minimized = true;
    el.classList.add('hidden');
    updateTaskbar();
  });
  updateTaskbar();
  return el;
}
function focusWin(id) {
  Object.values(S.wins).forEach(w => w.el.classList.remove('focused'));
  const w = S.wins[id];
  if (w) w.el.classList.add('focused');
  updateTaskbar();
}
function closeWin(id) {
  if (S.wins[id]) S.wins[id].el.remove();
  delete S.wins[id];
  updateTaskbar();
}
function closeAllWins() {
  Object.keys(S.wins).forEach(id => closeWin(id));
}
function updateTaskbar() {
  const tb = $('#task-buttons');
  if (!tb) return;
  tb.innerHTML = '';
  Object.entries(S.wins).forEach(([id, w]) => {
    const b = document.createElement('div');
    b.className = 'task-btn' + (!w.minimized && w.el.classList.contains('focused') ? ' active' : '');
    b.textContent = w.title;
    b.addEventListener('click', () => {
      if (w.minimized) { w.minimized = false; w.el.classList.remove('hidden'); focusWin(id); }
      else if (w.el.classList.contains('focused')) { w.minimized = true; w.el.classList.add('hidden'); updateTaskbar(); }
      else focusWin(id);
    });
    tb.appendChild(b);
  });
}

/* ================= 弹窗 ================= */
function modal({ title, body, foot = [], dark = false, onClose }) {
  const mask = document.createElement('div');
  mask.className = 'modal-mask';
  const btns = foot.map(b =>
    `<button class="${b.cls || ''}">${b.label}</button>`).join('');
  mask.innerHTML = `
    <div class="modal${dark ? ' dark' : ''}">
      <div class="modal-head">${title}</div>
      <div class="modal-body">${body}</div>
      <div class="modal-foot">${btns}</div>
    </div>`;
  document.body.appendChild(mask);
  const m = mask.querySelector('.modal');
  foot.forEach((b, i) => {
    mask.querySelectorAll('.modal-foot button')[i].addEventListener('click', e => {
      const res = b.onClick ? b.onClick(e, m, mask) : undefined;
      if (res !== false) mask.remove();
      if (onClose && res !== false) onClose();
    });
  });
  // 回车提交：点最后一个按钮
  const inputs = m.querySelectorAll('input');
  if (inputs.length) {
    const btns = mask.querySelectorAll('.modal-foot button');
    const lastBtn = btns[btns.length - 1];
    inputs.forEach(inp => inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); if (lastBtn) lastBtn.click(); }
    }));
    inputs[0].focus();
  }
  return { mask, m };
}

/* ================= 眼睛（瞳孔跟随鼠标） ================= */
function eyeSVG(key) {
  const uid = key || 'a';
  return `<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid meet">
    <defs>
      <radialGradient id="irisG-${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#2c0303"/>
        <stop offset="55%" stop-color="#6e100a"/>
        <stop offset="100%" stop-color="#240202"/>
      </radialGradient>
    </defs>
    <path d="M18 120 Q200 8 382 120 Q200 232 18 120 Z" fill="#0a0a0a" stroke="#1c1c1c" stroke-width="3"/>
    <g stroke="#1f0505" stroke-width="2" opacity=".9">
      <path d="M60 60 Q130 118 90 190" fill="none"/>
      <path d="M340 60 Q270 118 310 190" fill="none"/>
      <path d="M110 40 Q200 100 120 190" fill="none"/>
      <path d="M290 40 Q200 100 280 190" fill="none"/>
    </g>
    <ellipse cx="200" cy="120" rx="95" ry="70" fill="url(#irisG-${uid})" stroke="#0c0c0c" stroke-width="4"/>
    <g stroke="#330404" stroke-width="1.5" opacity=".85">
      <path d="M150 90 L210 112 M160 150 L212 128 M250 90 L210 110 M245 150 L210 130 M200 55 L200 88" fill="none"/>
    </g>
    <g id="pupil-${uid}">
      <circle cx="200" cy="120" r="30" fill="#000"/>
      <circle cx="211" cy="111" r="8" fill="#3d0a0a"/>
    </g>
  </svg>`;
}
function attachEyeFollow(scope, pupilId) {
  const pupil = scope.querySelector('#' + pupilId);
  if (!pupil) return;
  const onMove = e => {
    const r = scope.getBoundingClientRect();
    if (!r.width) return;
    const dx = (e.clientX - r.left) / r.width - 0.5;
    const dy = (e.clientY - r.top) / r.height - 0.5;
    pupil.setAttribute('transform', `translate(${(dx * 46).toFixed(1)}, ${(dy * 32).toFixed(1)})`);
  };
  scope.addEventListener('mousemove', onMove);
}

/* ================= 桌面图标 ================= */
const APPS = [
  { id: 'wechat', name: '微信', bg: '#07c160', ico: '💬', open: appWechat },
  { id: 'douyin', name: '抖音', bg: '#181818', ico: '🎵', open: appDouyin },
  { id: 'album', name: '相册', bg: '#4a6cf7', ico: '🖼', open: appAlbum },
  { id: 'memo', name: '备忘录', bg: '#f7b500', ico: '📝', open: appMemo },
  { id: 'browser', name: '搜索引擎', bg: '#1a6fd6', ico: '🌐', open: appBrowser },
  { id: 'sms', name: '短信通知', bg: '#28a745', ico: '📩', open: appSMS },
  { id: 'trash', name: '回收站', bg: '#5a5a5a', ico: '🗑', open: appTrash },
];
function buildDesktop() {
  const icons = $('#desktop-icons');
  icons.innerHTML = '';
  APPS.forEach(a => {
    const d = document.createElement('div');
    d.className = 'desktop-icon';
    d.innerHTML = `<div class="ic" style="background:${a.bg}">${a.ico}</div><div class="lb">${a.name}</div>`;
    d.addEventListener('click', () => a.open());
    icons.appendChild(d);
  });
  $('.task-start').addEventListener('click', () => toast('开始菜单：这里什么都没有。'));
}

/* ================= 锁屏（Windows 两段式） ================= */
function initLock() {
  const pass = $('#lock-pass');
  const lockEl = $('#screen-lock');
  const activate = () => {
    if (lockEl.classList.contains('live')) return;
    lockEl.classList.add('live');
    setTimeout(() => pass.focus(), 260);
  };
  lockEl.addEventListener('click', activate);
  window.addEventListener('keydown', function lockKey() {
    if ($('#screen-lock').classList.contains('hidden')) return;
    activate();
  });
  const showHint = () => {
    modal({
      title: '密码提示',
      body: `<div class="hint-line">6676r68s</div>
             <div class="blackbox">太极初分两仪开，<br>阴阳交错自往来。<br>符文转轮半周去，<br>数符守位不离台。<br>两两成爻归十六，<br>四字悬机隐玉胎。<br>倒转乾坤退三候，<br>玄门一叩见真才。</div>`,
      foot: [{ label: '知道了', cls: 'btn-ok' }]
    });
  };
  const submit = () => {
    const v = pass.value.trim();
    if (v === 'luck') {
      showScreen('desktop');
      saveGame();
      return;
    }
    showHint();
    const wrap = $('.lock-input-wrap');
    wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
    $('#lock-err').textContent = '密码不正确，请重试。';
    $('#lock-err').classList.remove('hidden');
    pass.value = '';
    pass.focus();
  };
  $('#lock-submit').addEventListener('click', submit);
  pass.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  $('#lock-forgot').addEventListener('click', () => {
    showHint();
    pass.focus();
  });
  bindPassEye(pass, $('#lock-eye'));
}

/* ================= 微信 ================= */
const WX_MSGS = {
  yueyue: [
    { who: 'other', text: '宝宝我想你了', day: '6月24日', t: '21:14' },
    { who: 'me', text: '哈哈哈我也想你了宝宝', day: '6月24日', t: '21:15' },
    { who: 'other', text: '宝宝你怎么这么可爱呀', day: '6月24日', t: '21:15' },
    { who: 'me', text: '宝宝我想亲亲你', day: '6月24日', t: '21:16' },
    { who: 'other', text: '宝宝我也要亲亲', day: '6月24日', t: '21:16' },
    { who: 'other', text: '宝宝，我今天练球好累哦', day: '6月26日', t: '20:02' },
    { who: 'me', text: '宝贝辛苦啦，亲亲', day: '6月26日', t: '20:03' },
    { who: 'me', text: '对了宝宝，我想换个新球杆，还差点钱', day: '6月26日', t: '20:05' },
    { who: 'other', text: '差多少呀，我转你', day: '6月26日', t: '20:06' },
    { who: 'me', text: '两千就好', day: '6月26日', t: '20:06' },
    { who: 'other', text: '好，我转你啦，你收一下～', day: '6月26日', t: '20:09' },
    { who: 'me', text: '宝宝最好了，最爱你了', day: '6月26日', t: '20:10' },
    { who: 'me', text: '宝宝，我还想要个新耳机', day: '6月28日', t: '15:33' },
    { who: 'other', text: '又想要礼物啦？', day: '6月28日', t: '15:34' },
    { who: 'me', text: '想要宝宝送的～', day: '6月28日', t: '15:34' },
    { who: 'other', text: '好好好，给你买', day: '6月28日', t: '15:36' },
    { who: 'other', text: '宝宝早上好', day: '7月1日', t: '07:58' },
    { who: 'other', text: '今天天气好好呀，我下课啦', day: '7月1日', t: '09:20' },
    { who: 'other', text: '中午吃什么呀，宝宝推荐一下', day: '7月1日', t: '11:05' },
    { who: 'other', text: '宝宝我睡个午觉，想你了', day: '7月1日', t: '13:40' },
    { who: 'other', text: '宝宝你在干嘛呀，怎么不理我', day: '7月1日', t: '16:30' },
    { who: 'other', text: '叶子贤，你怎么了？', day: '7月1日', t: '20:00' },
    { who: 'other', text: '你怎么一天不理我', day: '7月1日', t: '20:02' },
    { who: 'other', text: '？', day: '7月2日', t: '00:12' },
    { who: 'other', text: '早安', day: '7月2日', t: '08:00' },
    { who: 'other', text: '我去上课啦', day: '7月2日', t: '09:12' },
    { who: 'other', text: '食堂的饭好难吃', day: '7月2日', t: '12:30' },
    { who: 'other', text: '下午去练球，你还没起吗', day: '7月2日', t: '14:22' },
    { who: 'other', text: '叶子贤你人呢', day: '7月2日', t: '16:00' },
    { who: 'other', text: '你想分手了是不是', day: '7月2日', t: '16:01' },
  ],
  father: [
    { who: 'other', type: 'transfer', amt: 150, day: '1月11日', t: '10:24' },
    { who: 'other', type: 'transfer', amt: 200, day: '2月1日', t: '09:11' },
    { who: 'other', type: 'transfer', amt: 120, day: '2月22日', t: '19:47' },
    { who: 'other', type: 'transfer', amt: 180, day: '3月15日', t: '11:03' },
    { who: 'other', type: 'transfer', amt: 150, day: '4月5日', t: '08:52' },
    { who: 'other', type: 'transfer', amt: 200, day: '4月26日', t: '20:31' },
    { who: 'other', type: 'transfer', amt: 120, day: '5月17日', t: '10:14' },
    { who: 'other', type: 'transfer', amt: 180, day: '6月7日', t: '09:26' },
    { who: 'other', type: 'transfer', amt: 200, day: '6月28日', t: '21:02' },
  ],
  mother: [
    { who: 'other', text: '天气冷了，多穿点', day: '1月9日', t: '07:41' },
    { who: 'other', text: '钱还够花吗？不够跟妈说', day: '2月4日', t: '18:22' },
    { who: 'other', text: '早点回家，别老在外面晃', day: '3月1日', t: '20:15' },
    { who: 'other', text: '老师又给妈打电话了，你是不是又翘课了', day: '3月20日', t: '15:48' },
    { who: 'other', text: '少抽点烟，对身体不好', day: '4月12日', t: '19:03' },
    { who: 'other', text: '周末回家吃饭，妈给你炖排骨', day: '5月9日', t: '17:36' },
    { who: 'other', text: '叶子贤你去哪了', day: '7月3日', t: '21:44' },
    { who: 'other', text: '你人呢', day: '7月3日', t: '21:45' },
    { who: 'other', text: '电话怎么不接', day: '7月3日', t: '22:10' },
    { who: 'other', text: '看到消息回个话', day: '7月3日', t: '23:02' },
    { who: 'other', text: '你老师说你几天没去学校了，到底怎么回事', day: '7月3日', t: '23:41' },
    { who: 'other', type: 'call', text: '语音通话 未接通', day: '7月4日', t: '08:15' },
    { who: 'other', text: '儿子，回个电话', day: '7月4日', t: '08:16' },
    { who: 'other', text: '我和你爸很担心你', day: '7月4日', t: '12:40' },
    { who: 'other', type: 'call', text: '语音通话 未接通', day: '7月4日', t: '19:22' },
    { who: 'other', text: '看到消息赶紧回家', day: '7月4日', t: '19:23' },
    { who: 'other', text: '儿子你在哪啊，妈害怕', day: '7月4日', t: '23:59' },
    { who: 'other', text: '你女朋友都来找我们了，你到底去哪了', day: '7月5日', t: '09:31' },
    { who: 'other', text: '回个话啊儿子', day: '7月5日', t: '14:07' },
    { who: 'other', text: '你快回来，爸妈在家等你', day: '7月5日', t: '19:52' },
    { who: 'other', type: 'call', text: '语音通话 未接通', day: '7月5日', t: '21:03' },
  ],
  duck: [
    { who: 'other', text: '贤哥，上次那500什么时候还啊', day: '6月10日', t: '16:20' },
    { who: 'me', text: '快了快了，最近手头紧', day: '6月10日', t: '16:22' },
    { who: 'other', text: '你都第几次手头紧了……', day: '6月10日', t: '16:23' },
    { who: 'me', text: '数学又考了8分，球也没打好，能不紧吗', day: '6月10日', t: '16:25' },
    { who: 'other', text: '8分你还好意思说', day: '6月10日', t: '16:26' },
    { who: 'me', text: '月底一定还', day: '6月10日', t: '16:27' },
    { who: 'other', text: '行吧行吧，说好了啊', day: '6月10日', t: '16:28' },
    { who: 'other', text: '贤哥今天又翘课啊？', day: '7月1日', t: '16:20' },
    { who: 'me', text: '今天晚上出来喝酒，记得给我立人设，你懂的。', day: '7月1日', t: '16:21' },
    { who: 'other', text: '收到，晚上见', day: '7月1日', t: '16:21' },
    { who: 'other', text: '兄弟，你人呢', day: '7月1日', t: '23:02' },
    { who: 'other', text: '人都喊来了你放我鸽子啊？', day: '7月1日', t: '23:05' },
    { who: 'other', text: '没意思，回家了', day: '7月1日', t: '23:12' },
    { who: 'other', text: '下次这种事别喊我帮忙了', day: '7月1日', t: '23:13' },
  ],
};

function wxContacts() {
  if (isPast()) {
    return [{ id: 'master', name: '大师', av: '师', bg: '#222', unread: 1, preview: '万事顺利，当时间回到现实……', time: '6月26日' }];
  }
  const list = [
    { id: 'yueyue', name: 'Aaaaaaa悦悦老婆💗', av: '悦', bg: '#f06292', pinned: true, preview: '你想分手了是不是', time: '7月2日' },
    { id: 'father', name: '父亲', av: '父', bg: '#4a90d9', preview: '[转账]', time: '6月28日' },
    { id: 'mother', name: '母后', av: '母', bg: '#e05c4a', preview: '回个话啊儿子', time: '7月5日' },
    { id: 'duck', name: '鸭子', av: '鸭', bg: '#8bc34a', preview: '下次这种事别喊我帮忙了', time: '7月1日' },
    {
      id: 'sec', name: '微信安全助手', av: '安', bg: '#576b95', preview:
        S.flags.securityNotice ? '您2026年7月1日前的消息出现异常' : '请保管好您的账号与密码', time: '今天'
    },
  ];
  if (S.flags.secretReceived) {
    list.push({ id: 'mystery', name: '', av: '?', bg: '#333', preview: '浣犵殑杩愭皵濂藉悧', time: '刚刚' });
  }
  return list;
}

function wxMsgHtml(m) {
  if (m.type === 'transfer') {
    return `<div class="wx-row"><div class="wx-transfer">
      <div class="tf-ico">¥</div>
      <div><div class="tf-amt">转账 ¥${m.amt.toFixed(2)}</div><div class="tf-st">已收款</div></div>
    </div></div>`;
  }
  if (m.type === 'call') {
    return `<div class="wx-row"><div class="wx-call"><span class="ci">📞</span>${m.text}</div></div>`;
  }
  return `<div class="wx-row ${m.who === 'me' ? 'me' : ''}"><div class="wx-bubble">${m.text}<span class="bt">${m.t}</span></div></div>`;
}

function appWechat() {
  const master = isPast();
  if (master && !S.flags.masterSeen) {
    S.flags.masterSeen = true; // 经历过时间机关，之后论坛才开放
    saveGame();
  }
  // 保留左侧列表滚动位置（切换聊天时列表不跳回顶部）
  const oldList = S.wins['wechat'] ? S.wins['wechat'].el.querySelector('#wx-list') : null;
  const keepScroll = oldList ? oldList.scrollTop : 0;
  const contacts = wxContacts();
  const active = contacts.some(c => c.id === S.wxActive) ? S.wxActive : (master ? 'master' : 'yueyue');

  const listHtml = contacts.map(c => `
    <div class="wx-contact ${c.id === active ? 'active' : ''}" data-id="${c.id}">
      <div class="av" style="background:${c.bg}">${c.av}</div>
      <div class="meta">
        <div class="nm">${c.name || '&nbsp;'}${c.pinned ? '<span class="pin-tag">置顶</span>' : ''}</div>
        <div class="pr">${c.preview}</div>
      </div>
      <div class="side">
        <div class="rt">${c.time}</div>
        ${(S.wxUnread[c.id] || 0) > 0 ? `<div class="wx-badge">${S.wxUnread[c.id] >= 99 ? '99+' : S.wxUnread[c.id]}</div>` : ''}
      </div>
    </div>`).join('');

  let chatHtml = '';
  if (master) {
    chatHtml = `<div class="eye-bg">${eyeSVG('c')}</div>
      <div class="wx-msgs">
        <div class="wx-time">2026年6月26日</div>
        <div class="wx-row"><div class="wx-bubble">万事顺利，当时间回到现实，无论孽缘功德都一笔勾销。<span class="bt">2026年6月26日</span></div></div>
      </div>`;
  } else if (active === 'sec') {
    chatHtml = `<div class="wx-msgs">
      <div class="wx-time">今天</div>
      <div class="wx-row"><div class="wx-bubble">【微信安全助手】欢迎使用微信，请保管好您的账号与密码。</div></div>
      ${S.flags.securityNotice ? `
      <div class="wx-row"><div class="wx-bubble" style="background:#fff2f0">【微信安全助手】检测到您<b style="color:#d03050">2026年7月1日前</b>的消息出现异常，请注意账号安全。</div></div>` : ''}
    </div>`;
  } else if (active === 'mystery') {
    chatHtml = `<div class="wx-msgs">
      <div class="wx-time">刚刚</div>
      <div class="wx-row"><div class="wx-bubble">浣犵殑杩愭皵濂藉悧<span class="bt">--:--</span></div></div>
    </div>`;
  } else {
    const msgs = WX_MSGS[active] || [];
    let prevDay = '';
    chatHtml = '<div class="wx-msgs">' + msgs.map(m => {
      let divider = '';
      if (m.day !== prevDay) { divider = `<div class="wx-time">${m.day}</div>`; prevDay = m.day; }
      return divider + wxMsgHtml(m);
    }).join('') + '</div>';
  }

  const chatName = master ? '大师' : contacts.find(c => c.id === active).name;
  const body = `
    <div class="wx-wrap ${master ? 'wx-master' : ''}" id="wx-root">
      <div class="wx-list" id="wx-list">
        ${master ? `<div class="eye-bg">${eyeSVG('l')}</div>` : ''}
        <div class="wx-search"><input placeholder="搜索" readonly></div>
        ${listHtml}
      </div>
      <div class="wx-chat" id="wx-chat">
        <div class="wx-chat-head">${chatName}</div>
        ${chatHtml}
      </div>
    </div>`;
  const win = openWin('wechat', '微信', body, { w: 800, h: 580, x: 130, y: 60 });

  const root = win.querySelector('#wx-root');
  const list = win.querySelector('#wx-list');
  list.querySelectorAll('.wx-contact').forEach(c => {
    c.addEventListener('click', () => {
      S.wxActive = c.dataset.id;
      S.wxUnread[c.dataset.id] = 0;
      saveGame();
      appWechat();
    });
  });
  if (master) attachEyeFollow(win.querySelector('#wx-chat'), 'pupil-c');
  attachEyeFollow(list, 'pupil-l');
  // 恢复列表滚动位置；聊天区默认滚到最底部（看最新消息）
  list.scrollTop = keepScroll;
  const msgs = win.querySelector('#wx-chat .wx-msgs');
  if (msgs) msgs.scrollTop = msgs.scrollHeight;
}

/* ================= 浏览器 =================
   所有网页都是真实独立页面（pages/*.html）。
   点击"搜索引擎"图标 = 真实顶层导航到 pages/home.html；
   玩家用浏览器后退键回到游戏，进度经 localStorage 恢复。
   ================= */
/* ================= 浏览器 =================
   所有网页都是真实独立页面（pages/*.html）。
   点击"搜索引擎"图标 = 真实顶层导航到 pages/home.html；
   玩家用浏览器后退键回到游戏，进度经 localStorage 恢复。 */
function appBrowser() {
  location.href = 'pages/home.html';
}

/* 轮询存档：同步独立网页写入的进度；检测运气帖触发 → 弹提示；检测结局清档 → 回到开头 */
let savePollStarted = false;
setInterval(() => {
  try {
    if (localStorage.getItem('yexz_pending_toast')) {
      localStorage.removeItem('yexz_pending_toast');
      if (!S.flags.secretReceived) {
        S.flags.secretReceived = true;
        S.flags.securityNotice = true;
        S.wxUnread.mystery = 1;
        S.wxUnread.sec = 1;
        saveGame();
      }
      toast('微信收到一条新消息');
      if (S.wins['wechat']) appWechat();
    }
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      if (savePollStarted) { clearSave(); location.reload(); }
      return;
    }
    const d = JSON.parse(raw);
    if (!d || !d.flags) return;
    savePollStarted = true;
    let changed = false;
    ['secretReceived', 'securityNotice', 'forumLoggedIn', 'shopSeq', 'shopRevealed', 'foRead'].forEach(k => {
      if (d.flags[k] !== undefined && S.flags[k] !== d.flags[k]) { S.flags[k] = d.flags[k]; changed = true; }
    });
    if (d.wxUnread) {
      if (S.wxUnread.mystery !== (d.wxUnread.mystery || 0)) { S.wxUnread.mystery = d.wxUnread.mystery || 0; changed = true; }
      if (S.wxUnread.sec !== (d.wxUnread.sec || 0)) { S.wxUnread.sec = d.wxUnread.sec || 0; changed = true; }
    }
    if (changed) saveGame();
  } catch (e) { /* 忽略 */ }
}, 400);

/* ---- 运气帖退化逻辑（luckpost.html 内置同款；此处保留供逻辑测试） ---- */
const TYPO_MAP = { '运': '沄', '气': '汽', '是': '昰', '实': '时', '力': '刀', '一': '壹', '部': '步', '分': '份' };
function corrupt(t, n) {
  const chars = t.split('');
  for (let k = 0; k < n; k++) {
    const idx = randInt(0, chars.length - 1);
    if (TYPO_MAP[chars[idx]]) chars[idx] = TYPO_MAP[chars[idx]];
    else if (Math.random() < 0.3) chars[idx] = ' ';
  }
  return chars.join('');
}
function luckLine(i) {
  const lv = i / 29;
  if (i < 4) return { cls: '', text: '运气是实力的一部分' };
  if (i < 9) return { cls: 'weird', text: corrupt('运气是实力的一部分', 1 + (i - 4)) };
  if (i < 14) {
    let t = corrupt('运气是实力的一部分', 2 + (i - 9) * 2);
    if (Math.random() < 0.5) t = t.slice(0, randInt(4, 6)) + '…';
    return { cls: 'weird', text: t };
  }
  if (i < 20) {
    let t = corrupt('运气是实力的一部分', 3 + (i - 14));
    if (Math.random() < lv) t = t.replace('部分', '一部');
    if (Math.random() < lv * 0.7) t = t.split('').join(Math.random() < 0.25 ? ' ' : '');
    return { cls: 'morph', text: t };
  }
  if (i < 26) {
    let t = corrupt(Math.random() < lv * 1.2 ? '你真的甘心吗' : '运气是实力的一部分', 3 + (i - 20));
    if (Math.random() < 0.5) t += '…';
    return { cls: 'morph', text: t };
  }
  if (i < 29) {
    return { cls: 'zal-light', text: corrupt('你真的甘心吗', 2 + (i - 26)) };
  }
  return { cls: 'zal', text: '你真的甘心吗' };
}

/* ---- 仪式输入规范化（ritual.html 内置同款；此处保留供逻辑测试） ---- */
const RITUAL_TARGETS = ['烧八字', '放指甲', '饮鲜血', '献心脏', '入极乐'];
function normalizeRitualInput(v) {
  let s = v.trim().replace(/\s+/g, '');
  s = s.replace(/^[一二三四五壹贰叁肆伍]/, '').replace(/^第.{0,3}步/, '');
  return s;
}

/* ================= Zalgo 闪屏 ================= */
function zalgoFlash(duration = 4200) {
  if (document.querySelector('.zalgo-flash')) return;
  const overlay = $('#overlay-layer');
  const z = document.createElement('div');
  z.className = 'zalgo-flash';
  const lines = ['你不该在这里', '你的运气在哪里', '回去', '回头看看', '这里不属于你', '他在看你'];
  const render = () => {
    z.innerHTML = '';
    const n = randInt(3, 6);
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div');
      d.className = 'zl' + (i > 0 && Math.random() < 0.4 ? ' gray' : '');
      applyZalgo(d, lines[randInt(0, lines.length - 1)], randInt(3, 7));
      z.appendChild(d);
    }
  };
  render();
  const iv = setInterval(render, 160);
  overlay.appendChild(z);
  setTimeout(() => { clearInterval(iv); z.remove(); }, duration);
}

/* ================= 其他应用 ================= */
function appDouyin() {
  const win = openWin('douyin', '抖音', `
    <div class="douyin-login">
      <div class="dy-logo">🎵</div>
      <div style="font-size:18px;letter-spacing:3px">登录抖音，解锁更多精彩</div>
      <button id="dy-login">微信登录</button>
      <div class="dy-note">（抖音需要微信登录后才能使用）</div>
    </div>`, { w: 400, h: 420 });
  win.querySelector('#dy-login').addEventListener('click', () => toast('需使用微信登录后才能继续使用'));
}

function appAlbum() {
  const win = openWin('album', '相册', `
    <div class="album-form">
      <div style="font-size:16px;letter-spacing:4px">相册已加密</div>
      <div class="album-input-wrap">
        <input id="al-pass" type="password" placeholder="请输入密码" autocomplete="off">
        <button class="pass-eye" id="al-eye" type="button">👁</button>
      </div>
      <button id="al-go">解锁</button>
      <div class="album-err" id="al-err"></div>
    </div>`, { w: 420, h: 380 });
  bindPassEye(win.querySelector('#al-pass'), win.querySelector('#al-eye'));
  const input = win.querySelector('#al-pass');
  const err = win.querySelector('#al-err');
  const go = () => {
    const v = input.value.trim();
    if (!v) return;
    S.flags.albumTries++;
    saveGame();
    if (S.flags.albumTries >= 3) {
      err.textContent = '尝试次数过多，相册已锁定。';
      win.querySelector('#al-go').disabled = true;
      input.disabled = true;
      return;
    }
    err.textContent = '密码不正确，请重试。';
    input.value = '';
  };
  win.querySelector('#al-go').addEventListener('click', go);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
}

function appMemo() {
  const notes = [
    { t: '7月5日 · 悦悦生日派对', c: '晚上7点，老地方。蛋糕已订，礼物还没想好……' },
    { t: '欠鸭子 500', c: '月底前还鸭子500，别又忘了。' },
    { t: '高尔夫训练', c: '周三 14:00 训练，别迟到。' },
  ];
  const locked = S.flags.memoUnlocked
    ? `<div class="note-item" id="note-locked">
         <div class="ni-t">🔓 一个上锁的文件夹</div>
         <div>玄枢灵异论坛<br>用户名：blazi<br>密码：102369<br><br>（不要告诉任何人。）</div>
       </div>`
    : `<div class="note-item locked" id="note-locked">
         <div class="ni-t">🔒 一个上锁的文件夹</div>
         <div>（点击输入密码）</div>
       </div>`;
  const win = openWin('memo', '备忘录', `
    <div class="app-simple"><div class="as-body">
      ${notes.map(n => `<div class="note-item"><div class="ni-t">${n.t}</div><div>${n.c}</div></div>`).join('')}
      ${locked}
    </div></div>`, { w: 460, h: 480 });
  const ln = win.querySelector('#note-locked');
  if (ln && !S.flags.memoUnlocked) {
    ln.addEventListener('click', () => {
      modal({
        title: '解锁文件夹',
        body: `<div style="color:#999;font-size:13px;margin-bottom:8px">提示：一切开始之时</div>
               <div class="pass-wrap">
                 <input id="memo-pass" type="password" placeholder="请输入密码" autocomplete="off">
                 <button class="pass-eye" id="memo-eye" type="button">👁</button>
               </div>
               <div id="memo-err" style="color:#d03050;min-height:18px;margin-top:8px"></div>`,
        foot: [
          { label: '取消' },
          { label: '解锁', cls: 'btn-ok', onClick: (e, mm) => {
            if (mm.querySelector('#memo-pass').value.trim() === '20260626') {
              S.flags.memoUnlocked = true;
              toast('文件夹已解锁');
              saveGame();
              appMemo();
              return undefined;
            }
            mm.querySelector('#memo-err').textContent = '密码错误';
            mm.classList.remove('shake'); void mm.offsetWidth; mm.classList.add('shake');
            return false;
          } }
        ]
      });
      bindPassEye($('#memo-pass'), $('#memo-eye'));
    });
  }
}

function appSMS() {
  const items = [
    { n: '悦悦', t: '贤，7月5号晚上7点我的生日派对，老地方，不见不散！', d: '7月1日' },
    { n: '悦悦', t: '你怎么不回消息？电话也不接？', d: '7月3日' },
    { n: '10086', t: '【中国移动】您本月流量已用尽，如需办理加油包请回复1。', d: '7月4日' },
    { n: '顺风速递', t: '您的包裹已到达小区驿站，取件码 5-2-6138，请及时领取。', d: '7月5日' },
    { n: '海湾高尔夫', t: '【海湾高尔夫俱乐部】预约成功：7月8日 09:00 场，请提前15分钟到场。', d: '7月6日' },
  ];
  openWin('sms', '短信通知', `
    <div class="app-simple"><div class="as-body" style="padding:0">
      ${items.map(i => `<div class="sms-item">
        <div class="sm-nm">${i.n}<br><span style="color:#999;font-size:11px">${i.d}</span></div>
        <div class="sm-tx">${i.t}</div>
      </div>`).join('')}
    </div></div>`, { w: 460, h: 440 });
}

function appTrash() {
  openWin('trash', '回收站', `
    <div class="app-simple"><div class="as-body" style="text-align:center;color:#999;padding-top:60px">
      <div style="font-size:40px">🗑</div>
      <div style="margin-top:14px">回收站是空的。</div>
    </div></div>`, { w: 340, h: 280 });
}

/* ================= 初始化 ================= */
function init() {
  buildDesktop();
  initLock();
  $('#btn-start').addEventListener('click', () => showScreen('lock'));
  startClock();
  // 进度持久化：已经解锁过就直接进桌面，刷新不从头开始
  if (loadGame()) showScreen('desktop');
}
document.addEventListener('DOMContentLoaded', init);
