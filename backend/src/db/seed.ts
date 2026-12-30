/**
 * 种子数据脚本：npm run seed
 * 生成管理员、司机、校车、路线以及“昨天—今天—明天”的接送任务、行驶轨迹与偏离告警，
 * 用于系统演示与实验报告截图。
 */
import bcrypt from 'bcryptjs';
import { db } from './index';
import { distanceToPolyline, interpolateAlong, LngLat, offsetPoint, polylineLength } from '../utils/geo';
import { localDayRange, todayStr } from '../services/taskService';

const PASSWORD = '123456';

/** 生成一张“手写签名”示例图片（SVG DataURL） */
function demoSignature(name: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="160" viewBox="0 0 480 160">
  <rect width="480" height="160" fill="#ffffff"/>
  <path d="M40 108 C 62 40, 86 36, 96 84 S 118 132, 132 78 S 154 34, 168 92 S 190 124, 206 74
           S 232 44, 246 96 S 268 118, 286 78 S 310 52, 328 94 S 354 112, 376 82 S 406 68, 436 92"
        fill="none" stroke="#1e3a8a" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="40" y="146" font-size="16" fill="#94a3b8" font-family="Microsoft YaHei">${name} · 手写签名（示例）</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

function reset() {
  db.exec(`
    DELETE FROM agent_logs; DELETE FROM alarms; DELETE FROM track_points; DELETE FROM tasks;
    DELETE FROM routes; DELETE FROM buses; DELETE FROM drivers; DELETE FROM admins;
    DELETE FROM sqlite_sequence;
  `);
}

function at(dateStr: string, hhmm: string): string {
  return new Date(`${dateStr}T${hhmm}:00+08:00`).toISOString();
}

function dayOffset(days: number): string {
  return todayStr(new Date(Date.now() + days * 24 * 3600 * 1000));
}

const ROUTES = [
  {
    name: '东校区通勤专线',
    description: '南一门 → 珞喻路 → 光谷大道 → 韵苑学生公寓 → 东九教学楼',
    color: '#2563eb',
    deviationThreshold: 120,
    waypoints: [
      { lng: 114.416, lat: 30.508 },
      { lng: 114.4205, lat: 30.509 },
      { lng: 114.425, lat: 30.511 },
      { lng: 114.4285, lat: 30.5145 },
      { lng: 114.43, lat: 30.5185 },
      { lng: 114.429, lat: 30.522 },
      { lng: 114.4258, lat: 30.5238 },
      { lng: 114.4235, lat: 30.521 },
    ],
  },
  {
    name: '主校区—同济医学院通勤线',
    description: '南大门 → 珞喻路 → 武珞路 → 长江大桥 → 江汉桥 → 解放大道 → 同济医学院（跨校区教职工班车）',
    color: '#0d9488',
    deviationThreshold: 200,
    waypoints: [
      { lng: 114.418, lat: 30.5085 },
      { lng: 114.409, lat: 30.5112 },
      { lng: 114.4, lat: 30.515 },
      { lng: 114.3905, lat: 30.519 },
      { lng: 114.3805, lat: 30.523 },
      { lng: 114.3705, lat: 30.527 },
      { lng: 114.3615, lat: 30.5305 },
      { lng: 114.3505, lat: 30.535 },
      { lng: 114.337, lat: 30.54 },
      { lng: 114.322, lat: 30.5435 },
      { lng: 114.306, lat: 30.5455 },
      { lng: 114.2955, lat: 30.548 },
      { lng: 114.2905, lat: 30.5525 },
      { lng: 114.286, lat: 30.5575 },
      { lng: 114.2815, lat: 30.5685 },
      { lng: 114.2775, lat: 30.5755 },
      { lng: 114.271, lat: 30.58 },
      { lng: 114.266, lat: 30.5815 },
    ],
  },
  {
    name: '校内循环线',
    description: '南一门 → 大学生活动中心 → 图书馆 → 韵苑 → 东九楼 → 东一门 → 南一门（环线）',
    color: '#7c3aed',
    deviationThreshold: 100,
    waypoints: [
      { lng: 114.4175, lat: 30.511 },
      { lng: 114.421, lat: 30.5135 },
      { lng: 114.4245, lat: 30.516 },
      { lng: 114.4275, lat: 30.515 },
      { lng: 114.429, lat: 30.5115 },
      { lng: 114.4265, lat: 30.5088 },
      { lng: 114.4225, lat: 30.5078 },
      { lng: 114.418, lat: 30.5088 },
      { lng: 114.4175, lat: 30.511 },
    ],
  },
];

interface SeedTask {
  dayOffset: number;
  hhmmStart: string;
  hhmmEnd: string;
  title: string;
  direction: string;
  busId: number;
  driverId: number | null;
  routeId: number;
  status: string;
  remark?: string;
  /** 轨迹模拟：沿路线行驶比例 0~1；detours 为偏离区间 */
  track?: { progress: number; points: number; detours?: { from: number; to: number; meters: number }[] };
  signature?: boolean;
}

function main() {
  reset();
  const now = new Date().toISOString();
  const adminHash = bcrypt.hashSync('admin123', 10);
  db.run('INSERT INTO admins (username, password_hash, name, created_at) VALUES (?, ?, ?, ?)', 'admin', adminHash, '教务管理员', now);

  const drivers = [
    ['D2026001', '张伟', '13800001001', '420101199001011234', 'active'],
    ['D2026002', '李强', '13800001002', '420101199203152318', 'active'],
    ['D2026003', '王磊', '13800001003', '420101198807223517', 'active'],
    ['D2026004', '刘洋', '13800001004', '420101199510084512', 'active'],
    ['D2026005', '陈刚', '13800001005', '420101198612011276', 'leave'],
  ];
  const driverHash = bcrypt.hashSync(PASSWORD, 10);
  for (const d of drivers) {
    db.run(
      'INSERT INTO drivers (employee_no, name, phone, password_hash, license_no, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      d[0], d[1], d[2], driverHash, d[3], d[4], now,
    );
  }

  const buses = [
    ['鄂A·H2101', '宇通 ZK6122H 客车', 45, 'idle', '2019 年购置，负责东校区通勤'],
    ['鄂A·H2102', '金龙 XMQ6112AY 客车', 50, 'idle', '2018 年购置，负责跨校区通勤'],
    ['鄂A·H2105', '比亚迪 C6 纯电动客车', 38, 'running', '2022 年新能源车辆'],
    ['鄂A·H2108', '东风超龙 EQ6100 客车', 42, 'maintenance', '年度检验保养中'],
  ];
  buses.forEach((b, i) => {
    db.run(
      'INSERT INTO buses (plate_no, model, seats, qr_code, status, remark, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      b[0], b[1], b[2], `BUS|${b[0]}|HUST0${i + 1}`, b[3], b[4], now,
    );
  });

  for (const r of ROUTES) {
    db.run(
      'INSERT INTO routes (name, description, waypoints, deviation_threshold, color, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      r.name, r.description, JSON.stringify(r.waypoints), r.deviationThreshold, r.color, now,
    );
  }

  const routePts = ROUTES.map((r) => r.waypoints as LngLat[]);

  const seedTasks: SeedTask[] = [];
  // 过去 6 天：每天两条已完成任务，用于趋势分析与排行
  for (let d = -6; d <= -1; d++) {
    seedTasks.push({ dayOffset: d, hhmmStart: '07:00', hhmmEnd: '08:10', title: '早班通勤·南门—韵苑', direction: '去程', busId: 1, driverId: 1, routeId: 1, status: 'completed', track: { progress: 1, points: 24 }, signature: true });
    seedTasks.push({ dayOffset: d, hhmmStart: '07:15', hhmmEnd: '08:35', title: '主校区—同济医学院早班', direction: '去程', busId: 2, driverId: 2, routeId: 2, status: 'completed', track: { progress: 1, points: 24 }, signature: true });
    seedTasks.push({ dayOffset: d, hhmmStart: '13:30', hhmmEnd: '14:30', title: '校内循环接送（午间班）', direction: '返程', busId: 1, driverId: 4, routeId: 3, status: 'completed', track: { progress: 1, points: 20 }, signature: true });
  }
  // 昨天：额外一条取消任务
  seedTasks.push({ dayOffset: -1, hhmmStart: '17:30', hhmmEnd: '18:30', title: '东校区晚间返程班', direction: '返程', busId: 3, driverId: 3, routeId: 1, status: 'cancelled', remark: '取消原因：车辆临时调度', track: undefined });

  // 今天：覆盖全部状态
  seedTasks.push({ dayOffset: 0, hhmmStart: '07:00', hhmmEnd: '08:10', title: '早班通勤·南门—韵苑', direction: '去程', busId: 1, driverId: 1, routeId: 1, status: 'completed', track: { progress: 1, points: 30 }, signature: true });
  seedTasks.push({ dayOffset: 0, hhmmStart: '07:15', hhmmEnd: '08:35', title: '主校区—同济医学院早班', direction: '去程', busId: 2, driverId: 2, routeId: 2, status: 'completed', track: { progress: 1, points: 36 }, signature: true });
  seedTasks.push({
    dayOffset: 0, hhmmStart: '08:00', hhmmEnd: '09:00', title: '校内循环接送（上午班）', direction: '去程', busId: 3, driverId: 3, routeId: 3, status: 'running',
    track: { progress: 0.68, points: 34, detours: [{ from: 0.3, to: 0.35, meters: 190 }, { from: 0.55, to: 0.64, meters: 260 }] },
  });
  seedTasks.push({ dayOffset: 0, hhmmStart: '13:30', hhmmEnd: '14:20', title: '韵苑—东九楼午间班', direction: '返程', busId: 1, driverId: 1, routeId: 1, status: 'assigned' });
  seedTasks.push({ dayOffset: 0, hhmmStart: '13:40', hhmmEnd: '14:50', title: '午后通勤·同济医学院返程', direction: '返程', busId: 2, driverId: 2, routeId: 2, status: 'verified' });
  seedTasks.push({ dayOffset: 0, hhmmStart: '17:30', hhmmEnd: '18:40', title: '晚间教职工下班班车', direction: '返程', busId: 2, driverId: null, routeId: 2, status: 'pending' });
  seedTasks.push({ dayOffset: 0, hhmmStart: '21:00', hhmmEnd: '22:00', title: '夜间自习返程班', direction: '返程', busId: 1, driverId: 3, routeId: 1, status: 'assigned' });

  // 明天：待执行任务
  seedTasks.push({ dayOffset: 1, hhmmStart: '07:00', hhmmEnd: '08:10', title: '早班通勤·南门—韵苑', direction: '去程', busId: 1, driverId: 1, routeId: 1, status: 'assigned' });
  seedTasks.push({ dayOffset: 1, hhmmStart: '07:15', hhmmEnd: '08:35', title: '主校区—同济医学院早班', direction: '去程', busId: 2, driverId: 2, routeId: 2, status: 'assigned' });
  seedTasks.push({ dayOffset: 1, hhmmStart: '08:00', hhmmEnd: '09:00', title: '校内循环接送（上午班）', direction: '去程', busId: 3, driverId: null, routeId: 3, status: 'pending' });

  // 按日期排序后编号
  seedTasks.sort((a, b) => (dayOffset(a.dayOffset) + a.hhmmStart).localeCompare(dayOffset(b.dayOffset) + b.hhmmStart));
  const seqByDay: Record<string, number> = {};

  for (const t of seedTasks) {
    const dateStr = dayOffset(t.dayOffset);
    seqByDay[dateStr] = (seqByDay[dateStr] || 0) + 1;
    const taskNo = `CB${dateStr.replace(/-/g, '')}${String(seqByDay[dateStr]).padStart(3, '0')}`;
    const startIso = at(dateStr, t.hhmmStart);
    const endIso = at(dateStr, t.hhmmEnd);
    const completed = t.status === 'completed';
    const verified = ['verified', 'running', 'completed'].includes(t.status);
    const assignedAt = t.driverId ? new Date(new Date(startIso).getTime() - 12 * 3600 * 1000).toISOString() : null;
    const verifiedAt = verified ? new Date(new Date(startIso).getTime() - 25 * 60 * 1000).toISOString() : null;
    const startedAt = ['running', 'completed'].includes(t.status) ? startIso : null;
    const finishedAt = completed ? endIso : t.status === 'cancelled' ? endIso : null;
    const signature = completed && t.signature ? demoSignature(drivers[(t.driverId || 1) - 1][1]) : null;

    const ins = db.run(
      `INSERT INTO tasks (task_no, title, direction, bus_id, driver_id, route_id, start_time, end_time, status,
        signature, sign_time, assigned_at, verified_at, started_at, finished_at, deviation_count, remark, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      taskNo, t.title, t.direction, t.busId, t.driverId, t.routeId, startIso, endIso, t.status,
      signature, completed ? finishedAt : null, assignedAt, verifiedAt, startedAt, finishedAt, t.remark || null,
      new Date(new Date(startIso).getTime() - 24 * 3600 * 1000).toISOString(),
    );
    const taskId = ins.id;

    if (!t.track) continue;
    const polyline = routePts[t.routeId - 1];
    const totalLen = polylineLength(polyline);
    const startMs = new Date(startIso).getTime();
    const endMs = new Date(endIso).getTime();
    const span = Math.max(1, endMs - startMs);
    const threshold = ROUTES[t.routeId - 1].deviationThreshold;
    let deviationCount = 0;
    let handledAlarmDone = false;

    for (let i = 0; i < t.track.points; i++) {
      const ratio = (i / (t.track.points - 1)) * t.track.progress;
      const pos = interpolateAlong(polyline, ratio * totalLen);
      let point: LngLat = { lng: pos.lng, lat: pos.lat };
      const hit = (t.track.detours || []).find((d) => ratio >= d.from && ratio <= d.to);
      if (hit) {
        // 沿行进方向的垂直方向偏移，模拟车辆驶离规划路线
        const next = interpolateAlong(polyline, Math.min(totalLen, ratio * totalLen + 40));
        point = offsetPoint(point, { lng: next.lng, lat: next.lat }, hit.meters);
      }
      const distance = distanceToPolyline(point, polyline);
      const deviation = distance > threshold ? 1 : 0;
      const ts = new Date(startMs + span * ratio).toISOString();
      db.run(
        `INSERT INTO track_points (task_id, lng, lat, speed, accuracy, deviation, distance, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        taskId, point.lng, point.lat, 22 + (i % 5) * 1.5, 8, deviation, Math.round(distance * 10) / 10, ts,
      );
      // 连续偏离达到 2 个点时生成告警；第一个偏离段记为已处理，第二个偏离段为未处理
      const prevRatio = ((i - 1) / (t.track.points - 1)) * t.track.progress;
      const prevHit = (t.track.detours || []).find((d) => prevRatio >= d.from && prevRatio <= d.to);
      if (deviation && prevHit === hit && hit && distance > threshold) {
        const exists = db.get<any>(
          `SELECT id FROM alarms WHERE task_id = ? AND created_at >= ? AND created_at <= ?`,
          taskId,
          new Date(new Date(ts).getTime() - 10 * 60 * 1000).toISOString(),
          ts,
        );
        if (!exists) {
          const handled = !handledAlarmDone ? 1 : 0;
          if (!handledAlarmDone) handledAlarmDone = true;
          db.run(
            `INSERT INTO alarms (task_id, type, level, message, lng, lat, distance, handled, handled_at, created_at)
             VALUES (?, 'route_deviation', 'warning', ?, ?, ?, ?, ?, ?, ?)`,
            taskId,
            `校车偏离规划路线约 ${Math.round(distance)} 米（阈值 ${threshold} 米）`,
            point.lng, point.lat, Math.round(distance), handled,
            handled ? new Date(new Date(ts).getTime() + 90 * 1000).toISOString() : null,
            ts,
          );
          deviationCount++;
        }
      }
    }
    if (deviationCount > 0) db.run('UPDATE tasks SET deviation_count = ? WHERE id = ?', deviationCount, taskId);
  }

  const { start, end } = localDayRange(todayStr());
  const todayCount = db.get<{ c: number }>('SELECT COUNT(*) AS c FROM tasks WHERE start_time >= ? AND start_time < ?', start, end)!.c;
  console.log(`[seed] 数据初始化完成：管理员 1 个、司机 ${drivers.length} 人、校车 ${buses.length} 辆、路线 ${ROUTES.length} 条、任务 ${seedTasks.length} 个（今日 ${todayCount} 个）`);
  console.log('[seed] 管理员账号 admin / admin123，司机账号 13800001001 / 123456');
}

main();
