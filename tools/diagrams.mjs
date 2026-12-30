/**
 * 生成实验报告所需的架构图 / 功能模块图 / 状态机图 / ER 图 / 偏离判定示意图
 * 做法：用模板字符串拼装 SVG → 写入 HTML → 用本机 Edge 以 2 倍像素密度截图输出 PNG
 * 运行：node tools/diagrams.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'figures');
const TMP = path.join(ROOT, 'tools', '_diagram_tmp');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const T = (x, y, s, o = {}) => {
  const { size = 13, fill = '#0f172a', weight = 400, anchor = 'start', ls = 0 } = o;
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${ls}" font-family="'Microsoft YaHei','PingFang SC',sans-serif">${esc(s)}</text>`;
};
const R = (x, y, w, h, o = {}) => {
  const { fill = '#ffffff', stroke = '#cbd5e1', rx = 14, sw = 1.5, dash = '', opacity = 1 } = o;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${opacity}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
};
const L = (x1, y1, x2, y2, o = {}) => {
  const { stroke = '#475569', sw = 2, marker = true, dash = '', opacity = 1, mid = 'arw' } = o;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" opacity="${opacity}"${dash ? ` stroke-dasharray="${dash}"` : ''}${marker ? ` marker-end="url(#${mid})"` : ''}/>`;
};
const PATH = (d, o = {}) => {
  const { stroke = '#475569', sw = 2, marker = true, dash = '', fill = 'none', opacity = 1, mid = 'arw' } = o;
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${opacity}"${dash ? ` stroke-dasharray="${dash}"` : ''}${marker ? ` marker-end="url(#${mid})"` : ''} stroke-linecap="round" stroke-linejoin="round"/>`;
};
const C = (cx, cy, r, o = {}) => {
  const { fill = '#2563eb', stroke = '#ffffff', sw = 2, opacity = 1 } = o;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${opacity}"/>`;
};
const DEFS = `
<defs>
  <marker id="arw" markerWidth="9" markerHeight="9" refX="7.5" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#475569"/></marker>
  <marker id="arw-blue" markerWidth="9" markerHeight="9" refX="7.5" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#2563eb"/></marker>
  <marker id="arw-amber" markerWidth="9" markerHeight="9" refX="7.5" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#b45309"/></marker>
  <marker id="arw-green" markerWidth="9" markerHeight="9" refX="7.5" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#059669"/></marker>
  <marker id="dot" markerWidth="8" markerHeight="8" refX="4" refY="4"><circle cx="4" cy="4" r="3" fill="#fff"/></marker>
</defs>`;

/* ============================ 图 1-1 总体架构 ============================ */
function figArchitecture() {
  const W = 1240, H = 760;
  const pill = (x, y, w, h, label, fill, color, fs = 11.5) =>
    R(x, y, w, h, { fill, stroke: 'none', rx: 8 }) + T(x + w / 2, y + h / 2 + 4, label, { size: fs, fill: color, anchor: 'middle', weight: 500 });
  const card = (x, y, title, d1, d2) =>
    R(x, y, 360, 84, { rx: 12, stroke: '#e2e8f0' }) +
    T(x + 16, y + 27, title, { size: 14, weight: 700, fill: '#1e3a8a' }) +
    T(x + 16, y + 49, d1, { size: 11.5, fill: '#475569' }) +
    T(x + 16, y + 67, d2, { size: 11.5, fill: '#475569' });
  const tableChip = (x, y, label) =>
    R(x, y, 164, 30, { fill: '#ffffff', stroke: '#cbd5e1', rx: 8 }) + T(x + 82, y + 19.5, label, { size: 12, anchor: 'middle', fill: '#334155' });

  let s = '';
  // 展示层
  s += R(24, 20, 1192, 190, { fill: '#eff6ff', stroke: '#bfdbfe', rx: 20 });
  s += T(46, 48, '展示层 · 前端应用', { size: 15, weight: 700, fill: '#1d4ed8' });
  s += R(48, 62, 548, 132, { rx: 14, stroke: '#bfdbfe' });
  s += T(68, 90, '后台管理端（PC）', { size: 16, weight: 700 });
  s += T(68, 112, 'Vue3 · TypeScript · TailwindCSS · Pinia · Vue Router', { size: 12, fill: '#475569' });
  ['运行总览', '任务管理', '校车管理', '司机管理', '路线管理', '告警中心', '智能问答'].forEach((t, i) => {
    s += pill(68 + i * 70, 126, 62, 26, t, '#dbeafe', '#1e40af');
  });
  s += T(68, 176, '地图 Leaflet + 高德瓦片 · 图表 ECharts · 路由守卫按角色鉴权', { size: 11.5, fill: '#64748b' });

  s += R(644, 62, 548, 132, { rx: 14, stroke: '#bfdbfe' });
  s += T(664, 90, '司机移动端（uni-app x）', { size: 16, weight: 700 });
  s += T(664, 112, 'uni-app x · TypeScript · uvue 页面 · 原生能力插件', { size: 12, fill: '#475569' });
  ['登录', '任务列表', '扫码认定', '路线跟踪', '手写签名', 'AI 助手', '个人中心'].forEach((t, i) => {
    s += pill(664 + i * 70, 126, 62, 26, t, '#e0e7ff', '#3730a3');
  });
  s += T(664, 176, 'uni.scanCode 扫码 · uni.getLocation 定位 · map 组件 · Canvas 签名板', { size: 11.5, fill: '#64748b' });

  // 展示层 → 应用层
  s += L(620, 214, 620, 262);
  s += T(634, 244, 'HTTPS · RESTful JSON · JWT Bearer', { size: 12, fill: '#475569' });

  // 应用层
  s += R(24, 266, 1192, 290, { fill: '#f8fafc', stroke: '#cbd5e1', rx: 20 });
  s += T(46, 296, '应用层 · Node.js 22 + TypeScript 后端服务（Express）', { size: 15, weight: 700 });
  s += T(1196, 296, '入口 src/index.ts → app.ts · 统一响应与全局错误处理', { size: 11.5, fill: '#94a3b8', anchor: 'end' });
  s += card(48, 314, '身份认证与鉴权', 'JWT 签发与校验 · bcrypt 密码哈希', 'auth / requireRole 按管理员、司机限制接口访问');
  s += card(448, 314, '基础资料管理', '校车 · 司机 · 路线 CRUD 与唯一性校验', 'qrcode 生成校车张贴二维码 · 在岗状态管理');
  s += card(848, 314, '任务管理', '创建任务 · 时间冲突校验 · 分派/改派', '取消 · 删除 · 六状态状态机流转');
  s += card(48, 414, '轨迹与偏离告警', '轨迹点落库 · 点到折线最短距离计算', '连续偏离判定 · 告警去重 · 人工处理');
  s += card(448, 414, '智能查询 Agent', 'Function Calling 工具循环 · 4 个数据库工具', '司机数据隔离 · 无密钥时本地意图解析降级');
  s += card(848, 414, '统计分析', '仪表盘指标 · 近 7 日任务趋势', '状态分布 · 司机排行 · 线路使用情况');
  s += T(46, 540, '分层结构：routes（路由）→ services（业务服务）→ db（node:sqlite 预编译访问）→ utils（地理计算 / 鉴权 / 响应）', { size: 11.5, fill: '#64748b' });

  // 应用层 → 数据层
  s += L(400, 556, 400, 600);
  s += T(414, 584, 'SQL 预编译语句 · 事务', { size: 12, fill: '#475569' });

  // 数据层
  s += R(24, 604, 760, 132, { fill: '#f1f5f9', stroke: '#cbd5e1', rx: 20 });
  s += T(46, 632, '数据层 · SQLite 单文件数据库 campus-bus.db', { size: 14, weight: 700, fill: '#0f172a' });
  ['admins 管理员', 'drivers 司机', 'buses 校车', 'routes 路线'].forEach((t, i) => (s += tableChip(48 + i * 178, 648, t)));
  ['tasks 任务', 'track_points 轨迹', 'alarms 告警', 'agent_logs 对话'].forEach((t, i) => (s += tableChip(48 + i * 178, 688, t)));

  // 外部服务
  s += R(828, 604, 388, 132, { fill: '#fffbeb', stroke: '#fcd34d', rx: 20 });
  s += T(850, 632, '外部服务', { size: 14, weight: 700, fill: '#92400e' });
  s += T(850, 656, '大模型：DeepSeek / OpenAI 兼容协议', { size: 12, fill: '#78350f' });
  s += T(850, 675, 'POST /chat/completions · tools 工具调用', { size: 11.5, fill: '#a16207' });
  s += L(850, 689, 1192, 689, { stroke: '#fde68a', sw: 1, marker: false });
  s += T(850, 710, '地图瓦片：webrd0x.is.autonavi.com', { size: 12, fill: '#78350f' });
  s += T(850, 728, 'Leaflet 按 z/x/y 加载 · GCJ-02 坐标', { size: 11.5, fill: '#a16207' });
  s += PATH('M 1028,498 C 1028,540 1100,560 1100,600', { stroke: '#b45309', mid: 'arw-amber', dash: '6 5' });
  s += T(1112, 566, 'HTTPS', { size: 11.5, fill: '#b45309', weight: 600 });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}<rect width="${W}" height="${H}" fill="#ffffff"/>${s}</svg>`;
}

/* ============================ 图 1-2 功能模块图 ============================ */
function figModules() {
  const W = 1240, H = 470;
  let s = '';
  s += R(440, 22, 360, 56, { fill: '#1d4ed8', stroke: 'none', rx: 28 });
  s += T(620, 56, '校车接送任务管理系统', { size: 17, weight: 700, fill: '#fff', anchor: 'middle', ls: 0.5 });

  s += R(110, 122, 440, 46, { fill: '#dbeafe', stroke: '#93c5fd', rx: 23 });
  s += T(330, 151, '后台管理端（PC · Vue3）', { size: 14.5, weight: 700, fill: '#1e3a8a', anchor: 'middle' });
  s += R(690, 122, 440, 46, { fill: '#e0e7ff', stroke: '#a5b4fc', rx: 23 });
  s += T(910, 151, '司机移动端（uni-app x）', { size: 14.5, weight: 700, fill: '#3730a3', anchor: 'middle' });

  // 连线：根 → 两端
  s += PATH('M 620,78 L 620,102 L 330,102 L 330,118', { marker: false });
  s += PATH('M 330,110 L 330,118', {});
  s += PATH('M 620,90 L 910,90 L 910,118', {});
  s += PATH('M 620,78 L 620,90', { marker: false });

  const mods = [
    // 后台
    [70, 190, '校车管理', '车辆档案 · 二维码打印', '运行状态维护'],
    [250, 190, '司机管理', '档案维护 · 在岗/请假', '重置登录密码'],
    [430, 190, '路线管理', '地图点选绘制路线', '偏离阈值与颜色'],
    [70, 272, '任务管理', '创建 · 冲突校验 · 分派', '取消 · 删除 · 状态跟踪'],
    [250, 272, '告警中心', '路线偏离告警列表', '处理/撤销 · 查看轨迹'],
    [430, 272, '智能问答', '自然语言查询任务', 'Agent 工具调用过程'],
    // 司机
    [650, 190, '登录认证', '手机号/工号 + 密码', 'JWT 本地持久化'],
    [830, 190, '任务列表', '今日统计 · 状态筛选', '下拉刷新 · 按状态操作'],
    [1010, 190, '扫码认定', 'uni.scanCode 扫校车码', '匹配当日任务并认定'],
    [650, 272, '路线跟踪', 'map 折线 + 定位标记', '定位上报 · 偏离告警'],
    [830, 272, '手写签名', 'Canvas 手指绘制', '导出 Base64 提交完成'],
    [1010, 272, 'AI 助手', '仅查询本人接送任务', '展示工具调用轨迹'],
  ];
  for (const [x, y, title, l1, l2] of mods) {
    s += R(x, y, 160, 68, { rx: 12, stroke: '#e2e8f0' });
    s += T(x + 80, y + 23, title, { size: 13.5, weight: 700, fill: '#1e293b', anchor: 'middle' });
    s += T(x + 80, y + 42, l1, { size: 10.8, fill: '#64748b', anchor: 'middle' });
    s += T(x + 80, y + 57, l2, { size: 10.8, fill: '#64748b', anchor: 'middle' });
  }
  // 分支连接线
  s += PATH('M 330,168 L 330,180 L 150,180 L 150,186', { stroke: '#93c5fd', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 330,168 L 330,186', { stroke: '#93c5fd', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 330,180 L 510,180 L 510,186', { stroke: '#93c5fd', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 150,258 L 150,268', { stroke: '#93c5fd', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 330,258 L 330,268', { stroke: '#93c5fd', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 510,258 L 510,268', { stroke: '#93c5fd', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 150,180 L 510,180', { stroke: '#93c5fd', sw: 1.6, marker: false });

  s += PATH('M 910,168 L 910,186', { stroke: '#a5b4fc', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 910,180 L 730,180 L 730,186', { stroke: '#a5b4fc', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 910,180 L 1090,180 L 1090,186', { stroke: '#a5b4fc', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 730,258 L 730,268', { stroke: '#a5b4fc', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 910,258 L 910,268', { stroke: '#a5b4fc', sw: 1.6, mid: 'arw-blue' });
  s += PATH('M 1090,258 L 1090,268', { stroke: '#a5b4fc', sw: 1.6, mid: 'arw-blue' });

  s += R(70, 372, 1100, 46, { fill: '#f8fafc', stroke: '#e2e8f0', rx: 14 });
  s += T(620, 400, '两端共享同一后端 REST API 与 SQLite 数据库；管理员与司机均须通过 JWT 身份认证，按角色执行受限操作', { size: 12.5, fill: '#475569', anchor: 'middle' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}<rect width="${W}" height="${H}" fill="#ffffff"/>${s}</svg>`;
}

/* ============================ 图 1-3 任务状态机 ============================ */
function figStateMachine() {
  const W = 1240, H = 540;
  let s = '';
  const node = (x, title, code, fill, stroke, color) =>
    R(x, 122, 160, 60, { fill, stroke, rx: 30, sw: 2 }) +
    T(x + 80, 150, title, { size: 15.5, weight: 700, fill: color, anchor: 'middle' }) +
    T(x + 80, 168, code, { size: 11, fill: color, anchor: 'middle', ls: 0.5 });

  s += C(72, 152, 8, { fill: '#0f172a', stroke: '#0f172a' });
  s += T(72, 180, '司机创建流程', { size: 11, fill: '#64748b', anchor: 'middle' });
  s += L(80, 152, 136, 152);
  s += T(108, 140, '创建', { size: 11.5, fill: '#475569', anchor: 'middle' });

  s += node(140, '待分派', 'pending', '#e2e8f0', '#94a3b8', '#334155');
  s += node(360, '已分派', 'assigned', '#e0f2fe', '#38bdf8', '#075985');
  s += node(580, '已认定', 'verified', '#ede9fe', '#a78bfa', '#5b21b6');
  s += node(800, '执行中', 'running', '#fef3c7', '#fbbf24', '#92400e');
  s += node(1020, '已完成', 'completed', '#d1fae5', '#34d399', '#065f46');

  const arrow = (x1, x2, label) => {
    s += L(x1, 152, x2, 152);
    s += T((x1 + x2) / 2, 112, label, { size: 12.5, fill: '#334155', weight: 600, anchor: 'middle' });
  };
  arrow(300, 356, '分派司机');
  arrow(520, 576, '扫码认定');
  arrow(740, 796, '开始执行');
  arrow(960, 1016, '签名结束');

  // 已取消汇聚
  s += R(520, 300, 200, 60, { fill: '#ffe4e6', stroke: '#fda4af', rx: 30, sw: 2 });
  s += T(620, 328, '已取消', { size: 15.5, weight: 700, fill: '#9f1239', anchor: 'middle' });
  s += T(620, 346, 'cancelled', { size: 11, fill: '#9f1239', anchor: 'middle', ls: 0.5 });
  [220, 440, 660, 880].forEach((x) => s += PATH(`M ${x},182 L ${x},250`, { marker: false, stroke: '#fb7185', sw: 1.8 }));
  s += L(220, 250, 880, 250, { marker: false, stroke: '#fb7185', sw: 1.8 });
  s += L(620, 250, 620, 296, { stroke: '#fb7185', sw: 1.8, mid: 'arw' });
  s += T(916, 240, '管理员取消任务（POST /tasks/:id/cancel）', { size: 11.5, fill: '#be123c' });

  // 执行中自循环：轨迹上报
  s += PATH('M 918,122 C 918,52 1000,46 1016,84', { stroke: '#b45309', sw: 1.8, mid: 'arw-amber' });
  s += T(970, 40, '周期上报轨迹点 · 偏离判定 · 触发告警', { size: 11.5, fill: '#b45309', anchor: 'middle' });

  s += R(60, 392, 1120, 118, { fill: '#f8fafc', stroke: '#e2e8f0', rx: 14 });
  s += T(80, 420, '状态约束与接口映射', { size: 13.5, weight: 700, fill: '#1e3a8a' });
  s += T(80, 444, '创建：POST /api/tasks（指定司机直接进入“已分派”，否则为“待分派”）　分派/改派：POST /api/tasks/:id/assign', { size: 12, fill: '#475569' });
  s += T(80, 466, '司机：/api/driver/tasks/verify（扫码认定）→ /:id/start（开始执行）→ /:id/points（轨迹上报）→ /:id/finish（手写签名结束）', { size: 12, fill: '#475569' });
  s += T(80, 488, '约束：司机仅能操作分派给本人的任务；未扫码认定不可开始；未提交手写签名不可结束；已完成或已取消任务不可再次取消', { size: 12, fill: '#475569' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}<rect width="${W}" height="${H}" fill="#ffffff"/>${s}</svg>`;
}

/* ============================ 图 1-4 数据库 ER 图 ============================ */
function figER() {
  const W = 1240, H = 900;
  let s = '';
  const entity = (x, y, w, name, cn, fields) => {
    const rowH = 22, headH = 34;
    const h = headH + fields.length * rowH + 10;
    let g = R(x, y, w, h, { rx: 12, stroke: '#cbd5e1', sw: 1.5 });
    g += `<path d="M ${x + 1},${y + 12} a 11,11 0 0 1 11,-11 h ${w - 24} a 11,11 0 0 1 11,11 v 22 h -${w} z" fill="#1d4ed8"/>`;
    g += T(x + 14, y + 22, name, { size: 13.5, weight: 700, fill: '#ffffff' }) + T(x + w - 14, y + 22, cn, { size: 11.5, fill: '#dbeafe', anchor: 'end' });
    fields.forEach((f, i) => {
      const cy = y + headH + i * rowH + 2;
      const isPK = f.startsWith('PK'), isFK = f.startsWith('FK');
      const label = isPK ? f.slice(2) : isFK ? f.slice(2) : f;
      if (isPK || isFK) g += R(x + 10, cy - 1, 22, 16, { rx: 4, fill: isPK ? '#fde68a' : '#bfdbfe', stroke: 'none' });
      if (isPK || isFK) g += T(x + 21, cy + 11, isPK ? 'PK' : 'FK', { size: 9.5, weight: 700, fill: isPK ? '#92400e' : '#1e40af', anchor: 'middle' });
      const [fname, ftype] = label.split(' : ');
      g += T(x + (isPK || isFK ? 38 : 14), cy + 11, fname, { size: 11.5, fill: '#0f172a' });
      if (ftype) g += T(x + w - 12, cy + 11, ftype, { size: 10.8, fill: '#94a3b8', anchor: 'end' });
    });
    return g;
  };
  // 关系线：起点标 1，终点标 N，说明文字居中放在连线中点上方
  const rel = (x1, y1, x2, y2, label) => {
    let g = L(x1, y1, x2, y2, { marker: false, stroke: '#64748b', sw: 1.6 });
    g += T(x1 + 9, y1 - 6, '1', { size: 12, weight: 700, fill: '#475569', anchor: 'middle' });
    g += T(x2 - 12, y2 - 8, 'N', { size: 12, weight: 700, fill: '#b91c1c', anchor: 'middle' });
    if (label) g += T((x1 + x2) / 2, (y1 + y2) / 2 - 7, label, { size: 10.5, fill: '#64748b', anchor: 'middle' });
    return g;
  };

  // 左列
  s += entity(40, 30, 250, 'routes', '运行路线', [
    'PK id : INTEGER', 'name : VARCHAR(40)', 'description : TEXT', 'waypoints : TEXT(JSON)', 'deviation_threshold : INT', 'color : VARCHAR(16)', 'created_at : DATETIME',
  ]);
  s += entity(40, 270, 250, 'drivers', '司机', [
    'PK id : INTEGER', 'employee_no : VARCHAR(16)', 'name : VARCHAR(32)', 'phone : VARCHAR(11)', 'password_hash : VARCHAR(64)', 'license_no : VARCHAR(24)', 'status : VARCHAR(10)', 'created_at : DATETIME',
  ]);
  s += entity(40, 510, 250, 'buses', '校车', [
    'PK id : INTEGER', 'plate_no : VARCHAR(12)', 'model : VARCHAR(40)', 'seats : INTEGER', 'qr_code : VARCHAR(64)', 'status : VARCHAR(12)', 'remark : VARCHAR(200)', 'created_at : DATETIME',
  ]);
  // 中列
  s += entity(400, 60, 340, 'tasks', '接送任务（业务主表）', [
    'PK id : INTEGER', 'task_no : VARCHAR(16)', 'title : VARCHAR(60)', 'direction : VARCHAR(8)', 'FK bus_id : INTEGER', 'FK driver_id : INTEGER NULL', 'FK route_id : INTEGER', 'start_time : DATETIME', 'end_time : DATETIME', 'status : VARCHAR(12)', 'signature : TEXT(Base64)', 'sign_time : DATETIME', 'assigned_at : DATETIME', 'verified_at : DATETIME', 'started_at : DATETIME', 'finished_at : DATETIME', 'deviation_count : INTEGER', 'remark : VARCHAR(200)', 'created_at : DATETIME',
  ]);
  s += entity(400, 560, 340, 'admins', '管理员', [
    'PK id : INTEGER', 'username : VARCHAR(32)', 'password_hash : VARCHAR(64)', 'name : VARCHAR(32)', 'role : VARCHAR(16)', 'created_at : DATETIME',
  ]);
  // 右列
  s += entity(830, 30, 330, 'agent_logs', 'Agent 对话日志', [
    'PK id : INTEGER', 'role : VARCHAR(10)', 'user_id : INTEGER', 'question : TEXT', 'answer : TEXT', 'tool_trace : TEXT(JSON)', 'mode : VARCHAR(8)', 'created_at : DATETIME',
  ]);
  s += entity(830, 280, 330, 'track_points', '轨迹点', [
    'PK id : INTEGER', 'FK task_id : INTEGER', 'lng : REAL', 'lat : REAL', 'speed : REAL', 'accuracy : REAL', 'deviation : INTEGER', 'distance : REAL', 'recorded_at : DATETIME',
  ]);
  s += entity(830, 550, 330, 'alarms', '路线偏离告警', [
    'PK id : INTEGER', 'FK task_id : INTEGER', 'type : VARCHAR(24)', 'level : VARCHAR(12)', 'message : VARCHAR(160)', 'lng : REAL', 'lat : REAL', 'distance : REAL', 'handled : INTEGER', 'handled_at : DATETIME', 'created_at : DATETIME',
  ]);

  // 关系连线（tasks 行：bus_id=195、driver_id=217、route_id=239；track_points.task_id=349；alarms.task_id=619）
  s += rel(290, 205, 400, 239, 'route_id');
  s += rel(290, 340, 400, 217, 'driver_id');
  s += rel(290, 545, 400, 195, 'bus_id');
  s += rel(740, 390, 830, 349, 'task_id');
  s += rel(740, 480, 830, 619, 'task_id');

  s += T(40, 878, '说明：admins 表（管理员）独立存在，不参与业务外键；tasks 通过 bus_id / driver_id / route_id 关联基础资料，track_points 与 alarms 通过 task_id 级联删除；agent_logs.user_id 记录提问者身份（管理员或司机）。', { size: 11.5, fill: '#64748b' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}<rect width="${W}" height="${H}" fill="#ffffff"/>${s}</svg>`;
}

/* ============================ 图 1-5 路线偏离判定示意 ============================ */
function figDeviation() {
  const W = 1240, H = 640;
  let s = '';
  // 左：几何示意
  s += R(24, 20, 746, 600, { fill: '#f8fafc', stroke: '#e2e8f0', rx: 20 });
  s += T(48, 58, '点到路线折线的距离与偏离判定', { size: 16, weight: 700 });
  s += T(48, 82, 'd = min(点到各路段的最短距离)；超过 deviation_threshold 即视为偏离点', { size: 12, fill: '#64748b' });

  const routeD = 'M 96,430 L 250,430 L 420,310 L 600,310 L 690,380';
  s += PATH(routeD, { stroke: '#dbeafe', sw: 58, marker: false });
  s += PATH(routeD, { stroke: '#93c5fd', sw: 56, marker: false, dash: '2 8', opacity: 0.9 });
  s += PATH(routeD, { stroke: '#2563eb', sw: 5, marker: false });

  // 路线节点
  [[96, 430, '起点/终点'], [250, 430, '节点'], [420, 310, '节点'], [600, 310, '节点'], [690, 380, '终点']].forEach(([x, y, l], i) => {
    s += C(x, y, 6.5, { fill: '#2563eb' });
    s += T(x, i === 0 || i === 4 ? y + 24 : y - 14, l, { size: 11, fill: '#1d4ed8', anchor: 'middle' });
  });
  s += T(370, 262, '偏离阈值走廊（±threshold，默认 120 m）', { size: 11.5, fill: '#2563eb', anchor: 'middle' });

  // 实际轨迹（橙色虚线）
  const trackD = 'M 96,414 C 150,420 200,418 254,422 C 320,436 372,420 424,352 C 456,336 474,342 500,372';
  s += PATH(trackD, { stroke: '#f59e0b', sw: 3.5, dash: '8 6', marker: false });
  s += T(150, 396, '正常行驶（d ≤ 阈值）', { size: 11.5, fill: '#047857', anchor: 'start' });
  s += T(96, 492, '实际行驶轨迹（track_points 折线）', { size: 11.5, fill: '#b45309' });

  // 偏离点 P 与垂足
  s += C(500, 372, 16, { fill: '#ef4444', stroke: '#fecaca', sw: 2, opacity: 0.35 });
  s += C(500, 372, 8, { fill: '#ef4444' });
  s += T(518, 400, '偏离点 P', { size: 13, weight: 700, fill: '#b91c1c' });
  s += L(500, 362, 500, 324, { stroke: '#dc2626', sw: 2, dash: '5 4', marker: false });
  s += C(500, 310, 4.5, { fill: '#dc2626' });
  s += T(512, 336, 'd = 266 m > 120 m', { size: 12.5, weight: 700, fill: '#b91c1c' });
  s += T(512, 352, '判定为偏离点 deviation = 1', { size: 11, fill: '#b91c1c' });

  // 图例
  const ly = 552;
  s += L(48, ly, 88, ly, { stroke: '#2563eb', sw: 4, marker: false });
  s += T(96, ly + 4, '规划路线', { size: 11.5, fill: '#475569' });
  s += R(170, ly - 9, 34, 18, { fill: '#dbeafe', stroke: '#93c5fd', rx: 5, sw: 1 });
  s += T(212, ly + 4, '偏离走廊', { size: 11.5, fill: '#475569' });
  s += L(288, ly, 328, ly, { stroke: '#f59e0b', sw: 3, dash: '7 5', marker: false });
  s += T(336, ly + 4, '实际轨迹', { size: 11.5, fill: '#475569' });
  s += C(428, ly, 6, { fill: '#ef4444', stroke: '#fff' });
  s += T(442, ly + 4, '偏离点（distance > 阈值）', { size: 11.5, fill: '#475569' });

  // 右：判定流程
  s += R(792, 20, 424, 600, { fill: '#ffffff', stroke: '#e2e8f0', rx: 20 });
  s += T(816, 56, '后端判定流程（addTrackPoints）', { size: 14.5, weight: 700 });
  const step = (y, h, title, sub, o = {}) =>
    R(816, y, 376, h, { fill: o.fill || '#f8fafc', stroke: o.stroke || '#e2e8f0', rx: 12 }) +
    T(832, y + 24, title, { size: 12.5, weight: 600, fill: o.color || '#1e293b' }) +
    (sub ? T(832, y + 42, sub, { size: 11, fill: '#64748b' }) : '') +
    (sub && h > 56 ? T(832, y + 58, o.sub2 || '', { size: 11, fill: '#64748b' }) : '');

  s += step(76, 48, '① 接收轨迹点 { lng, lat, speed, recordedAt }', 'POST /api/driver/tasks/:id/points');
  s += L(1004, 124, 1004, 140);
  s += step(142, 56, '② 计算点到路线折线的最短距离 d', '局部平面投影 + 向量投影求垂足（utils/geo.ts）');
  s += L(1004, 198, 1004, 214);
  s += step(216, 48, '③ d > deviation_threshold ?', '阈值取自 routes.deviation_threshold', { fill: '#fffbeb', stroke: '#fcd34d', color: '#92400e' });
  s += L(1004, 264, 1004, 282);
  s += T(1018, 278, '是', { size: 11.5, fill: '#b45309', weight: 600 });
  s += step(284, 56, '④ 统计末尾连续偏离点数（含当前点）', '读取该任务最近 2 个轨迹点的 deviation 字段');
  s += L(1004, 340, 1004, 356);
  s += step(358, 58, '⑤ 连续 ≥ 2 且 3 分钟内无未处理告警', '写入 alarms（distance、坐标）', { sub2: 'tasks.deviation_count + 1，返回 alarm' });
  s += L(1004, 416, 1004, 434);
  s += step(436, 48, '⑥ 返回 deviation=true、distance、alarm', '司机端展示红色告警横幅并弹窗提示', { fill: '#fef2f2', stroke: '#fca5a5', color: '#991b1b' });
  s += PATH('M 816,240 L 800,240 L 800,468 L 812,468', { stroke: '#059669', sw: 1.8, mid: 'arw-green' });
  s += T(834, 524, '否：deviation=false，前端隐藏告警横幅', { size: 11.5, fill: '#047857' });
  s += T(816, 566, '• 每个轨迹点均落库并保存 distance，供回放与阈值调优', { size: 11.5, fill: '#64748b' });
  s += T(816, 588, '• 同一任务短时间内的重复偏离不重复生成告警，避免告警风暴', { size: 11.5, fill: '#64748b' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}<rect width="${W}" height="${H}" fill="#ffffff"/>${s}</svg>`;
}

/* ============================ 输出 ============================ */
const items = [
  ['fig1-1-architecture', figArchitecture(), 1240, 760],
  ['fig1-2-modules', figModules(), 1240, 470],
  ['fig1-3-state', figStateMachine(), 1240, 540],
  ['fig1-4-er', figER(), 1240, 900],
  ['fig1-5-deviation', figDeviation(), 1240, 640],
];

async function main() {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--lang=zh-CN'],
  });
  for (const [name, svg, w, h] of items) {
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#fff;overflow:hidden}svg{display:block}</style></head><body>${svg}</body></html>`;
    const file = path.join(TMP, `${name}.html`);
    fs.writeFileSync(file, html, 'utf8');
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 2 });
    await page.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'load' });
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: path.join(OUT, `${name}.png`), clip: { x: 0, y: 0, width: w, height: h } });
    await page.close();
    console.log('figure', name);
  }
  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
}

main().catch((e) => { console.error(e); process.exit(1); });
