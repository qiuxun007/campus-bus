/**
 * 司机端 H5 同构预览页逻辑（与 driver-app/ 中 uni-app x 页面保持同一套交互流程与后端接口）
 * 功能：登录 → 任务列表 → 扫码认定 → 开始任务 → 地图跟踪与偏离告警 → 手写签名 → 完成 → AI 查询
 */
(function () {
  const $ = (s) => document.querySelector(s);
  // 部署到 GitHub Pages 时页面与后端不同源，由 config.js 注入后端地址（如 https://xxx/api）；本地默认同源 /api
  const API = (window.CB_API_BASE || '/api').replace(/\/+$/, '');
  const store = {
    get token() { return localStorage.getItem('dp_token') || ''; },
    get user() { try { return JSON.parse(localStorage.getItem('dp_user') || 'null'); } catch (e) { return null; } },
    save(token, user) { localStorage.setItem('dp_token', token); localStorage.setItem('dp_user', JSON.stringify(user)); },
    clear() { localStorage.removeItem('dp_token'); localStorage.removeItem('dp_user'); },
  };

  const state = {
    tasks: [],
    stats: {},
    filter: '',
    current: null, // 当前任务（详情）
    map: null,
    layers: null,
    routeLine: null,
    trackLine: null,
    trackPts: [],
    marker: null,
    reportIdx: 0,
    startedAt: 0,
    elapsedTimer: null,
    filterTaskId: null,
  };

  /* ---------------- 通用 ---------------- */
  async function api(path, opt) {
    opt = opt || {};
    const res = await fetch(API + path, {
      method: opt.method || 'GET',
      headers: { 'Content-Type': 'application/json', ...(store.token ? { Authorization: 'Bearer ' + store.token } : {}) },
      body: opt.body ? JSON.stringify(opt.body) : undefined,
    });
    let json = null;
    try { json = await res.json(); } catch (e) { /* ignore */ }
    if (!json || json.code !== 0) {
      const err = new Error((json && json.message) || '请求失败，请检查网络');
      err.status = res.status;
      throw err;
    }
    return json.data;
  }

  let toastTimer = null;
  function toast(msg, type) {
    const el = $('#toast');
    el.textContent = msg;
    el.className = 'toast show' + (type === 'error' ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'toast'; }, 2400);
  }

  const LIGHT_SCREENS = ['login', 'tasks', 'me', 'scan'];
  const TAB_SCREENS = ['tasks', 'ai', 'me'];

  function show(name) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    const target = $('#screen-' + name);
    if (target) target.classList.add('active');
    $('#tabbar').classList.toggle('hide', !TAB_SCREENS.includes(name));
    $('#statusbar').classList.toggle('light', LIGHT_SCREENS.includes(name));
    document.querySelectorAll('.tabbar .tb-item').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === name);
    });
    if (name === 'track') setTimeout(() => state.map && state.map.invalidateSize(), 60);
    if (name === 'ai') setTimeout(scrollAi, 60);
  }

  const STATUS_TEXT = { pending: '待分派', assigned: '已分派', verified: '已认定', running: '执行中', completed: '已完成', cancelled: '已取消' };
  const fmtTime = (iso) => { const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()); };
  const fmtDate = (iso) => { const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return (d.getMonth() + 1) + '-' + p(d.getDate()); };

  /* ---------------- 登录 ---------------- */
  $('#loginLogo').innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10M4 17h16M4 11h16M7.5 17a1.8 1.8 0 1 0 3.6 0M12.9 17a1.8 1.8 0 1 0 3.6 0M8 7h8v2H8z"/></svg>';

  async function doLogin() {
    const username = $('#loginUser').value.trim();
    const password = $('#loginPwd').value;
    if (!username || !password) return toast('请输入手机号和密码', 'error');
    try {
      const res = await api('/auth/login', { method: 'POST', body: { username, password, role: 'driver' } });
      store.save(res.token, res.user);
      applyUser();
      await loadTasks();
      show('tasks');
    } catch (e) {
      toast(e.message, 'error');
    }
  }
  $('#btnLogin').addEventListener('click', doLogin);

  function applyUser() {
    const u = store.user;
    if (!u) return;
    $('#heroHello').textContent = u.name + '，您好';
    $('#heroSub').textContent = '校车司机 · 工号 ' + (u.employeeNo || '—');
    $('#heroAvatar').textContent = u.name.slice(0, 1);
    $('#meAvatar').textContent = u.name.slice(0, 1);
    $('#meName').textContent = u.name;
    $('#meEmp').textContent = '工号 ' + (u.employeeNo || '—');
    $('#mePhone').textContent = u.username;
  }

  /* ---------------- 任务列表 ---------------- */
  async function loadTasks() {
    const res = await api('/driver/tasks?pageSize=50');
    state.tasks = res.list;
    state.stats = res.stats || {};
    $('#statToday').textContent = state.stats.todayTotal ?? 0;
    $('#statTodo').textContent = state.stats.todo ?? 0;
    $('#statRun').textContent = state.stats.running ?? 0;
    $('#statDone').textContent = state.stats.completed ?? 0;
    $('#meDone').textContent = (state.stats.completed ?? 0) + ' 趟';
    renderTasks();
  }

  function renderTasks() {
    const box = $('#taskList');
    const todayStrFn = (iso) => new Date(iso).toDateString();
    const today = new Date().toDateString();
    let list = state.tasks.slice();
    if (state.filter === 'assigned') list = list.filter((t) => ['assigned', 'verified', 'running'].includes(t.status));
    if (state.filter === 'completed') list = list.filter((t) => t.status === 'completed');
    if (!list.length) {
      box.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:13px;padding:40px 0">暂无可展示的接送任务</div>';
      return;
    }
    box.innerHTML = list.map((t) => {
      const isToday = todayStrFn(t.start_time) === today;
      const active = ['assigned', 'verified', 'running'].includes(t.status);
      let actions = '';
      let hint = isToday ? '今日任务' : (new Date(t.start_time) > new Date() ? fmtDate(t.start_time) + ' 执行' : '历史任务');
      if (t.status === 'assigned') {
        actions = '<button class="btn btn-primary" data-act="scan" data-id="' + t.id + '">扫码认定</button>';
        hint = isToday ? '请扫描校车二维码认定' : hint + ' · 可提前认定';
      } else if (t.status === 'verified') {
        actions = '<button class="btn btn-primary" data-act="start" data-id="' + t.id + '">开始任务</button>';
        hint = '已认定，等待开始执行';
      } else if (t.status === 'running') {
        actions = '<button class="btn btn-primary" data-act="track" data-id="' + t.id + '">继续跟踪</button>';
        hint = '任务执行中';
      } else if (t.status === 'completed') {
        actions = '<button class="btn btn-ghost" data-act="view" data-id="' + t.id + '">查看签名</button>';
        hint = '';
      }
      return (
        '<div class="task-card ' + (active ? 'current' : '') + '">' +
          '<div class="tc-head"><span class="tc-title">' + t.title + '</span><span class="badge ' + t.status + '">' + t.status_text + '</span></div>' +
          '<div class="tc-no">' + t.task_no + ' · ' + t.direction + '</div>' +
          '<div class="tc-rows">' +
            '<div class="tc-row"><i></i><span>' + fmtDate(t.start_time) + ' ' + fmtTime(t.start_time) + ' - ' + fmtTime(t.end_time) + '</span></div>' +
            '<div class="tc-row"><i class="route-dot" style="background:' + t.route_color + '"></i><span>' + t.route_name + '</span></div>' +
            '<div class="tc-row"><i></i><span>' + t.plate_no + ' · ' + t.bus_model.split(' ')[0] + '</span></div>' +
            '<div class="tc-row"><i></i><span>' + (t.direction === '返程' ? '返程接驳' : '通勤接送') + (t.deviation_count ? ' · 偏离 ' + t.deviation_count + ' 次' : '') + '</span></div>' +
          '</div>' +
          '<div class="tc-foot">' +
            (t.signature ? '<span class="tc-signed">✓ 已手写签名</span>' : '<span class="tc-hint">' + (hint || '查看任务凭证') + '</span>') +
            '<div class="tc-actions">' + actions + '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  $('#taskTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab');
    if (!btn) return;
    document.querySelectorAll('#taskTabs .tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.filter = btn.dataset.filter;
    renderTasks();
  });

  $('#taskList').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    if (btn.dataset.act === 'scan') {
      state.pending = task;
      openScan();
    } else if (btn.dataset.act === 'start') {
      try {
        const detail = await api('/driver/tasks/' + id + '/start', { method: 'POST', body: {} });
        toast('任务已开始，请按路线行驶');
        await loadTasks();
        openTrack(detail);
      } catch (err) { toast(err.message, 'error'); }
    } else if (btn.dataset.act === 'track') {
      try {
        const detail = await api('/driver/tasks/' + id);
        openTrack(detail);
      } catch (err) { toast(err.message, 'error'); }
    } else if (btn.dataset.act === 'view') {
      try {
        const detail = await api('/driver/tasks/' + id);
        openDone(detail, false);
      } catch (err) { toast(err.message, 'error'); }
    }
  });

  /* ---------------- 扫码认定 ---------------- */
  const BUS_SECRET = { '鄂A·H2101': 'HUST01', '鄂A·H2102': 'HUST02', '鄂A·H2105': 'HUST03', '鄂A·H2108': 'HUST04' };

  function openScan() {
    $('#scanResult').classList.remove('show');
    $('#scanResult').innerHTML = '';
    $('#btnScan').disabled = false;
    show('scan');
  }

  $('#btnScan').addEventListener('click', async () => {
    const task = state.pending;
    if (!task) return;
    const qrContent = 'BUS|' + task.plate_no + '|' + (BUS_SECRET[task.plate_no] || '');
    const btn = $('#btnScan');
    btn.disabled = true;
    btn.textContent = '识别中…';
    await new Promise((r) => setTimeout(r, 600));
    try {
      const detail = await api('/driver/tasks/verify', { method: 'POST', body: { qrContent } });
      state.current = detail;
      renderScanResult(detail);
      await loadTasks();
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = '扫描校车二维码';
    }
  });

  function renderScanResult(d) {
    const box = $('#scanResult');
    box.innerHTML =
      '<div class="sr-check"><div class="ok-icon"></div><div><div class="sr-title">任务认定成功</div><div class="sr-sub">校车二维码校验通过 · ' + d.plate_no + '</div></div></div>' +
      '<div class="sr-card">' +
        '<div class="row"><span>任务名称</span><b>' + d.title + '</b></div>' +
        '<div class="row"><span>任务编号</span><b>' + d.task_no + '</b></div>' +
        '<div class="row"><span>运行路线</span><b>' + d.route_name + '</b></div>' +
        '<div class="row"><span>计划时间</span><b>' + fmtDate(d.start_time) + ' ' + fmtTime(d.start_time) + ' - ' + fmtTime(d.end_time) + '</b></div>' +
      '</div>' +
      '<div class="sr-actions"><button class="btn btn-ghost" id="btnScanBack">返回</button><button class="btn btn-primary" id="btnStartNow">开始执行任务</button></div>';
    box.classList.add('show');
    $('#btnStartNow').addEventListener('click', async () => {
      try {
        const detail = await api('/driver/tasks/' + d.id + '/start', { method: 'POST', body: {} });
        toast('任务已开始，正在进入路线跟踪');
        await loadTasks();
        openTrack(detail);
      } catch (err) { toast(err.message, 'error'); }
    });
    $('#btnScanBack').addEventListener('click', () => show('tasks'));
  }

  /* ---------------- 地图跟踪 ---------------- */
  function initMapIfNeeded() {
    if (state.map) return;
    const map = L.map('driverMap', { zoomControl: false, attributionControl: true, preferCanvas: true }).setView([30.5145, 114.4215], 15);
    L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {
      subdomains: '1234', maxZoom: 18, minZoom: 3, attribution: '© 高德地图',
    }).addTo(map);
    state.map = map;
    state.layers = {
      route: L.layerGroup().addTo(map),
      track: L.layerGroup().addTo(map),
      markers: L.layerGroup().addTo(map),
    };
  }

  function drawRoute(waypoints, color) {
    state.layers.route.clearLayers();
    const pts = waypoints.map((p) => [p.lat, p.lng]);
    L.polyline(pts, { color: '#fff', weight: 9, opacity: 0.9, lineJoin: 'round' }).addTo(state.layers.route);
    L.polyline(pts, { color: color || '#2563eb', weight: 5, opacity: 0.95, lineJoin: 'round' }).addTo(state.layers.route);
  }

  function drawTrack() {
    state.layers.track.clearLayers();
    const pts = state.trackPts;
    if (!pts.length) return;
    if (pts.length > 1) {
      L.polyline(pts.map((p) => [p.lat, p.lng]), { color: '#fff', weight: 8, opacity: 0.85 }).addTo(state.layers.track);
      L.polyline(pts.map((p) => [p.lat, p.lng]), { color: '#f59e0b', weight: 4 }).addTo(state.layers.track);
    }
    pts.forEach((p) => {
      if (p.deviation) {
        L.circleMarker([p.lat, p.lng], { radius: 5, color: '#fff', weight: 2, fillColor: '#ef4444', fillOpacity: 1 }).addTo(state.layers.track);
      }
    });
  }

  function drawMarker(p, label) {
    if (state.marker) state.layers.markers.removeLayer(state.marker);
    const icon = L.divIcon({
      className: '',
      html: '<div class="bus-pin">车</div>',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
    });
    state.marker = L.marker([p.lat, p.lng], { icon, zIndexOffset: 700 }).addTo(state.layers.markers);
    if (label) state.marker.bindTooltip(label, { direction: 'top', offset: [0, -14] });
  }

  async function openTrack(detail) {
    state.current = detail;
    state.trackPts = (detail.points || []).map((p) => ({ lng: p.lng, lat: p.lat, deviation: !!p.deviation }));
    state.reportIdx = 0;
    state.startedAt = detail.started_at ? new Date(detail.started_at).getTime() : Date.now();
    $('#trackTitle').textContent = detail.title;
    $('#trackMeta').textContent = detail.plate_no + ' · ' + detail.route_name + ' · ' + detail.task_no;
    $('#trackCount').textContent = state.trackPts.length;
    const last = state.trackPts[state.trackPts.length - 1];
    $('#trackMax').textContent = (detail.points || []).reduce((m, p) => Math.max(m, p.distance || 0), 0).toFixed(0) + ' 米';
    updateTrackStatus(last ? last.distance || 0 : 0, false, '');
    show('track');
    setTimeout(() => {
      initMapIfNeeded();
      state.map.invalidateSize();
      drawRoute(detail.waypoints, detail.route_color);
      drawTrack();
      if (last) drawMarker(last);
      fitTrack(detail);
      startElapsed();
    }, 80);
  }

  function fitTrack(detail) {
    const pts = detail.waypoints.map((p) => [p.lat, p.lng]);
    state.trackPts.forEach((p) => pts.push([p.lat, p.lng]));
    if (pts.length) state.map.fitBounds(L.latLngBounds(pts).pad(0.18), { animate: false, maxZoom: 16 });
  }

  function updateTrackStatus(distance, deviation, alarmMsg) {
    const box = $('#trackStatus');
    const alarm = $('#trackAlarm');
    const threshold = state.current ? state.current.deviation_threshold : 120;
    if (deviation) {
      box.classList.add('warn');
      box.querySelector('span:nth-child(2)').textContent = '路线偏离报警';
      $('#trackDist').textContent = '距路线 ' + Math.round(distance) + ' 米';
      $('#alarmText').textContent = alarmMsg || ('您已偏离规划路线约 ' + Math.round(distance) + ' 米（阈值 ' + threshold + ' 米），请立即驶回规划路线！');
      alarm.classList.add('show');
    } else {
      box.classList.remove('warn');
      box.querySelector('span:nth-child(2)').textContent = '路线正常';
      $('#trackDist').textContent = '距路线 ' + Math.round(distance) + ' 米';
      alarm.classList.remove('show');
    }
  }

  function startElapsed() {
    clearInterval(state.elapsedTimer);
    const tick = () => {
      const diff = Math.max(0, Date.now() - state.startedAt);
      const m = Math.floor(diff / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      $('#trackElapsed').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    };
    tick();
    state.elapsedTimer = setInterval(tick, 1000);
  }

  /* 沿路线折线插值：按累计距离取第 t（0~1）处的坐标 */
  function pointAlong(waypoints, t) {
    const segs = [];
    let total = 0;
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i], b = waypoints[i + 1];
      const dx = (b.lng - a.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180);
      const dy = (b.lat - a.lat) * 110540;
      const len = Math.hypot(dx, dy);
      segs.push({ a, b, len });
      total += len;
    }
    let remain = Math.max(0, Math.min(1, t)) * total;
    for (const s of segs) {
      if (remain <= s.len || s === segs[segs.length - 1]) {
        const k = s.len === 0 ? 0 : Math.min(1, remain / s.len);
        return { lng: s.a.lng + (s.b.lng - s.a.lng) * k, lat: s.a.lat + (s.b.lat - s.a.lat) * k };
      }
      remain -= s.len;
    }
    const last = waypoints[waypoints.length - 1];
    return { lng: last.lng, lat: last.lat };
  }

  const TOTAL_STEPS = 22;
  $('#btnReport').addEventListener('click', async () => {
    const task = state.current;
    if (!task) return;
    const idx = Math.min(TOTAL_STEPS - 1, state.reportIdx);
    const t = idx / (TOTAL_STEPS - 1);
    const pos = pointAlong(task.waypoints, t);
    // 第 8~10 个定位点模拟车辆驶离规划路线约 210 米
    const off = idx >= 8 && idx <= 10 ? 0.0036 : 0;
    const point = { lng: Number(pos.lng.toFixed(6)), lat: Number((pos.lat + off).toFixed(6)), speed: 24 + (idx % 4), accuracy: 8, recordedAt: new Date().toISOString() };
    try {
      const res = await api('/driver/tasks/' + task.id + '/points', { method: 'POST', body: { points: [point] } });
      state.reportIdx++;
      state.trackPts.push({ lng: point.lng, lat: point.lat, deviation: !!res.deviation });
      drawTrack();
      drawMarker(point);
      $('#trackCount').textContent = state.trackPts.length;
      const maxDist = Math.max(Number($('#trackMax').textContent.replace(/[^\d.]/g, '')) || 0, res.distance);
      $('#trackMax').textContent = Math.round(maxDist) + ' 米';
      updateTrackStatus(res.distance, res.deviation, res.alarm ? '系统已记录路线偏离告警：' + res.alarm.message + '，请立即驶回规划路线！' : '');
      if (res.alarm) toast('已触发路线偏离报警', 'error');
      state.map.panTo([point.lat, point.lng], { animate: true });
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  /* ---------------- 手写签名（鼠标 / 触摸均可书写） ---------------- */
  const canvas = $('#signPad');
  const ctx = canvas.getContext('2d');
  let drawing = false;
  let hasStroke = false;
  let lastX = 0;
  let lastY = 0;
  let lastMidX = 0;
  let lastMidY = 0;

  function clearSign() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasStroke = false;
    drawing = false;
    $('#signPlaceholder').classList.remove('hide');
  }

  function pos(e) {
    const rect = canvas.getBoundingClientRect();
    const p = e.touches ? e.touches[0] : e;
    return { x: ((p.clientX - rect.left) / rect.width) * canvas.width, y: ((p.clientY - rect.top) / rect.height) * canvas.height };
  }

  function strokeStart(e) {
    if (drawing) return;
    drawing = true;
    hasStroke = true;
    $('#signPlaceholder').classList.add('hide');
    const p = pos(e);
    lastX = p.x;
    lastY = p.y;
    lastMidX = p.x;
    lastMidY = p.y;
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1e3a8a';
    if (e.pointerId !== undefined && canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 忽略捕获失败 */ }
    }
    e.preventDefault();
  }

  function strokeMove(e) {
    if (!drawing) return;
    const p = pos(e);
    const dx = p.x - lastX;
    const dy = p.y - lastY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.6) return;
    const midX = (lastX + p.x) / 2;
    const midY = (lastY + p.y) / 2;
    // 用相邻两点的中点做二次贝塞尔平滑，笔速越快笔画越细
    ctx.lineWidth = Math.min(6.4, Math.max(2.2, 6.8 - dist * 0.22));
    ctx.beginPath();
    ctx.moveTo(lastMidX, lastMidY);
    ctx.quadraticCurveTo(lastX, lastY, midX, midY);
    ctx.stroke();
    lastMidX = midX;
    lastMidY = midY;
    lastX = p.x;
    lastY = p.y;
    e.preventDefault();
  }

  function strokeEnd(e) {
    drawing = false;
    if (e && e.pointerId !== undefined && canvas.releasePointerCapture) {
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* 忽略释放失败 */ }
    }
  }

  if (window.PointerEvent) {
    canvas.addEventListener('pointerdown', strokeStart);
    canvas.addEventListener('pointermove', strokeMove);
    canvas.addEventListener('pointerup', strokeEnd);
    canvas.addEventListener('pointercancel', strokeEnd);
  } else {
    canvas.addEventListener('mousedown', strokeStart);
    canvas.addEventListener('mousemove', strokeMove);
    canvas.addEventListener('mouseup', strokeEnd);
    canvas.addEventListener('mouseleave', strokeEnd);
    canvas.addEventListener('touchstart', strokeStart, { passive: false });
    canvas.addEventListener('touchmove', strokeMove, { passive: false });
    canvas.addEventListener('touchend', strokeEnd);
    canvas.addEventListener('touchcancel', strokeEnd);
  }

  $('#btnSignClear').addEventListener('click', () => { clearSign(); toast('已清除，请重新签名'); });

  $('#btnFinish').addEventListener('click', () => {
    const task = state.current;
    if (!task) return;
    clearInterval(state.elapsedTimer);
    $('#signTask').innerHTML = '<b>' + task.title + '</b><br>' + task.task_no + ' · ' + task.plate_no + ' · ' + task.route_name + '<br>请确认行程无异常后签名结束任务';
    clearSign();
    show('sign');
  });

  $('#btnSignSubmit').addEventListener('click', async () => {
    const task = state.current;
    if (!task) return;
    if (!hasStroke) return toast('请先手写签名', 'error');
    try {
      const signature = canvas.toDataURL('image/png');
      const detail = await api('/driver/tasks/' + task.id + '/finish', { method: 'POST', body: { signature } });
      toast('签名已提交，任务完成');
      await loadTasks();
      openDone(detail, true);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  function openDone(detail, justNow) {
    $('#doneSub').textContent = justNow ? '手写签名已保存，本次接送任务顺利结束' : '任务已完成，以下为司机签名凭证';
    const sign = detail.signature
      ? '<img src="' + detail.signature + '" alt="手写签名" />'
      : '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:12px 0">暂无签名</div>';
    $('#doneCard').innerHTML =
      '<div class="row"><span>任务名称</span><b>' + detail.title + '</b></div>' +
      '<div class="row"><span>任务编号</span><b>' + detail.task_no + '</b></div>' +
      '<div class="row"><span>接送校车</span><b>' + detail.plate_no + '</b></div>' +
      '<div class="row"><span>运行路线</span><b>' + detail.route_name + '</b></div>' +
      '<div class="row"><span>结束时间</span><b>' + fmtDate(detail.finished_at) + ' ' + fmtTime(detail.finished_at) + '</b></div>' +
      sign;
    show('done');
  }

  $('#btnDoneBack').addEventListener('click', () => { show('tasks'); loadTasks().catch(() => {}); });

  /* ---------------- AI 助手 ---------------- */
  function addAiMessage(role, content, traceName) {
    const box = $('#aiMessages');
    const div = document.createElement('div');
    div.className = 'msg ' + role;
    div.innerHTML =
      '<div class="avatar">' + (role === 'user' ? '我' : 'AI') + '</div>' +
      '<div class="bubble">' + escapeHtml(content) + (traceName ? '<div class="trace">⚙ 调用工具 ' + traceName + '</div>' : '') + '</div>';
    box.appendChild(div);
    scrollAi();
  }
  function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function scrollAi() { const box = $('#aiBody'); box.scrollTop = box.scrollHeight; }

  async function askAi(text) {
    const q = (text || '').trim();
    if (!q) return;
    $('#aiInput').value = '';
    addAiMessage('user', q);
    const loadingId = 'l' + Date.now();
    const box = $('#aiMessages');
    const loading = document.createElement('div');
    loading.className = 'msg';
    loading.id = loadingId;
    loading.innerHTML = '<div class="avatar">AI</div><div class="bubble" style="color:#94a3b8">正在查询任务数据库…</div>';
    box.appendChild(loading);
    scrollAi();
    try {
      const res = await api('/agent/chat', { method: 'POST', body: { question: q } });
      loading.remove();
      const trace = res.toolTrace && res.toolTrace.length ? res.toolTrace[res.toolTrace.length - 1].name : '';
      addAiMessage('agent', res.answer, trace);
    } catch (err) {
      loading.remove();
      addAiMessage('agent', '查询失败：' + err.message);
    }
  }

  $('#aiSend').addEventListener('click', () => askAi($('#aiInput').value));
  $('#aiInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') askAi($('#aiInput').value); });
  $('#aiChips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) askAi(chip.textContent);
  });

  /* ---------------- Tabbar / 返回 / 退出 ---------------- */
  $('#tabbar').addEventListener('click', (e) => {
    const item = e.target.closest('.tb-item');
    if (!item) return;
    if (item.dataset.tab === 'ai') resetAiIfNeeded();
    show(item.dataset.tab);
  });

  let aiInited = false;
  function resetAiIfNeeded() {
    if (aiInited) return;
    aiInited = true;
    addAiMessage('agent', '您好，' + (store.user ? store.user.name : '师傅') + '，我是校车任务助手。我可以查询您本人的接送任务安排、完成情况和路线偏离记录。');
  }

  document.querySelectorAll('.nav-back').forEach((btn) => {
    btn.addEventListener('click', () => show(btn.dataset.back || 'tasks'));
  });

  $('#btnLogout').addEventListener('click', () => {
    store.clear();
    clearInterval(state.elapsedTimer);
    show('login');
  });

  /* ---------------- 启动 ---------------- */
  (function initClock() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const el = document.querySelector('.sb-time');
    if (el) el.textContent = p(d.getHours()) + ':' + p(d.getMinutes());
  })();

  (async function boot() {
    if (store.token && store.user) {
      try {
        applyUser();
        await loadTasks();
        show('tasks');
      } catch (e) {
        store.clear();
        show('login');
      }
    } else {
      show('login');
    }
    // 供自动化截图脚本调用
    window.__driver = { show, loadTasks, openTrack, openScan, askAi, state, clearSign, renderScanResult };
  })();
})();
