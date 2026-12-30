/**
 * 端到端模拟脚本：npm run simulate [taskId]
 * 以司机身份调用真实 HTTP 接口，完整走一遍“扫码认定 → 开始任务 → 沿路线上报轨迹（含一次偏离）→ 手写签名 → 结束任务”，
 * 用于演示路线跟踪、路线偏离报警与任务闭环。
 */
import { db } from '../db';
import { interpolateAlong, LngLat, offsetPoint, polylineLength } from '../utils/geo';

const BASE = process.env.API_BASE || 'http://localhost:3000/api';

async function api(path: string, method: string, body?: any, token?: string) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json: any = await res.json();
  if (json.code !== 0) throw new Error(`${method} ${path} 失败：${json.message}`);
  return json.data;
}

function signature(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="160"><rect width="480" height="160" fill="#fff"/>
  <path d="M40 110 C 70 30, 90 40, 100 88 S 122 130, 140 76 S 168 40, 182 96 S 206 118, 226 72 S 258 48, 278 100 S 310 110, 336 76 S 380 66, 436 94"
  fill="none" stroke="#111827" stroke-width="5" stroke-linecap="round"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

async function main() {
  // 1. 选出演示任务：优先使用命令行指定的任务 id，否则取今天处于“已分派”的任务
  const argId = Number(process.argv[2] || 0);
  const task = argId
    ? db.get<any>('SELECT * FROM tasks WHERE id = ?', argId)
    : db.get<any>(`SELECT * FROM tasks WHERE status = 'assigned' AND date(start_time, '+8 hours') = date('now', '+8 hours') ORDER BY start_time LIMIT 1`);
  if (!task) throw new Error('没有可模拟的已分派任务，请先执行 npm run seed 或创建任务');
  const driver = db.get<any>('SELECT * FROM drivers WHERE id = ?', task.driver_id);
  const bus = db.get<any>('SELECT * FROM buses WHERE id = ?', task.bus_id);
  const route = db.get<any>('SELECT * FROM routes WHERE id = ?', task.route_id);
  const polyline: LngLat[] = JSON.parse(route.waypoints);
  console.log(`[simulate] 任务 ${task.task_no} ${task.title}｜司机 ${driver.name}｜校车 ${bus.plate_no}`);

  // 2. 司机登录
  const login = await api('/auth/login', 'POST', { username: driver.phone, password: '123456', role: 'driver' });
  const token = login.token;

  // 3. 扫描校车二维码完成认定（若已认定则跳过）
  const current = await api(`/driver/tasks/${task.id}`, 'GET', undefined, token);
  let status = current.status;
  if (status === 'assigned' || status === 'pending') {
    const verified = await api('/driver/tasks/verify', 'POST', { qrContent: bus.qr_code }, token);
    status = verified.status;
    console.log(`[simulate] 扫码认定成功 → 状态：${verified.status_text}`);
  } else {
    console.log(`[simulate] 任务已处于「${current.status_text}」，跳过扫码认定`);
  }
  if (status !== 'running') {
    await api(`/driver/tasks/${task.id}/start`, 'POST', {}, token);
    console.log('[simulate] 任务已开始，开始上报轨迹…');
  }

  // 4. 沿路线插值生成轨迹，第 9~12 个点向右侧偏离约 220 米
  const total = polylineLength(polyline);
  const points: any[] = [];
  const N = 24;
  for (let i = 0; i < N; i++) {
    const ratio = i / (N - 1);
    const pos = interpolateAlong(polyline, ratio * total);
    let p: LngLat = { lng: pos.lng, lat: pos.lat };
    if (i >= 9 && i <= 12) {
      const next = interpolateAlong(polyline, Math.min(total, ratio * total + 60));
      p = offsetPoint(p, { lng: next.lng, lat: next.lat }, 220);
    }
    points.push({ lng: p.lng, lat: p.lat, speed: 26 + (i % 4), accuracy: 8, recordedAt: new Date().toISOString() });
    // 每 4 个点批量上报一次，观察实时告警
    if (points.length === 4 || i === N - 1) {
      const res = await api(`/driver/tasks/${task.id}/points`, 'POST', { points }, token);
      const flag = res.alarm ? ` ⚠ 触发告警：${res.alarm.message}` : res.deviation ? ` 偏离 ${res.distance} 米` : '';
      console.log(`[simulate] 上报 ${res.accepted} 点（最新距路线 ${res.distance} 米）${flag}`);
      points.length = 0;
    }
  }

  // 5. 手写签名并结束任务
  const done = await api(`/driver/tasks/${task.id}/finish`, 'POST', { signature: signature() }, token);
  console.log(`[simulate] 已提交手写签名，任务结束 → 状态：${done.status_text}，累计偏离 ${done.deviation_count} 次，轨迹点 ${done.points.length} 个`);
}

main().catch((e) => {
  console.error('[simulate] 执行失败：', e.message);
  process.exit(1);
});
