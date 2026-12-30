import { config } from '../config';
import { db } from '../db';
import { AlarmRow, BUS_STATUS_TEXT, TaskRow, TaskStatus, TASK_STATUS_TEXT, TrackPointRow } from '../types';
import { distanceToPolyline, LngLat } from '../utils/geo';
import { AppError } from '../utils/http';

/** 东八区当天 00:00 对应的 ISO 时间字符串 */
export function localDayRange(dateStr: string): { start: string; end: string } {
  const start = new Date(`${dateStr}T00:00:00+08:00`);
  const end = new Date(start.getTime() + 24 * 3600 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** 当前时间所属的东八区日期 YYYY-MM-DD */
export function todayStr(d = new Date()): string {
  const t = new Date(d.getTime() + 8 * 3600 * 1000);
  return t.toISOString().slice(0, 10);
}

/** 可占用的任务状态（用于冲突检测） */
const ACTIVE_STATUSES = `('pending','assigned','verified','running')`;

const TASK_SELECT = `
  SELECT t.*, b.plate_no, b.model AS bus_model, r.name AS route_name, r.color AS route_color,
         r.deviation_threshold, r.waypoints, d.name AS driver_name, d.phone AS driver_phone
  FROM tasks t
  JOIN buses b ON b.id = t.bus_id
  JOIN routes r ON r.id = t.route_id
  LEFT JOIN drivers d ON d.id = t.driver_id
`;

export interface TaskView extends TaskRow {
  plate_no: string;
  bus_model: string;
  route_name: string;
  route_color: string;
  deviation_threshold: number;
  waypoints: LngLat[];
  driver_name: string | null;
  driver_phone: string | null;
  status_text: string;
}

function decorate(row: any): TaskView {
  if (!row) return row;
  let waypoints: LngLat[] = [];
  try {
    waypoints = JSON.parse(row.waypoints || '[]');
  } catch {
    waypoints = [];
  }
  return {
    ...row,
    waypoints,
    status_text: TASK_STATUS_TEXT[row.status as TaskStatus] || row.status,
  };
}

export interface TaskQuery {
  status?: string;
  busId?: number;
  driverId?: number;
  routeId?: number;
  date?: string;
  keyword?: string;
  /** 仅取当前时间之后最近的一条任务 */
  upcoming?: boolean;
  page?: number;
  pageSize?: number;
}

/** 分页查询任务（支持状态、车辆、司机、线路、日期、关键字过滤） */
export function listTasks(q: TaskQuery) {
  const where: string[] = ['1 = 1'];
  const params: any[] = [];
  if (q.status) {
    where.push('t.status = ?');
    params.push(q.status);
  }
  if (q.busId) {
    where.push('t.bus_id = ?');
    params.push(q.busId);
  }
  if (q.driverId) {
    where.push('t.driver_id = ?');
    params.push(q.driverId);
  }
  if (q.routeId) {
    where.push('t.route_id = ?');
    params.push(q.routeId);
  }
  if (q.date) {
    const { start, end } = localDayRange(q.date);
    where.push('t.start_time >= ? AND t.start_time < ?');
    params.push(start, end);
  }
  if (q.keyword) {
    where.push('(t.title LIKE ? OR t.task_no LIKE ? OR b.plate_no LIKE ?)');
    const kw = `%${q.keyword}%`;
    params.push(kw, kw, kw);
  }
  let condition = where.join(' AND ');
  const page = Math.max(1, q.page || 1);
  const pageSize = Math.min(100, q.pageSize || 10);
  if (q.upcoming) {
    condition += ' AND t.start_time >= ?';
    params.push(new Date().toISOString());
  }
  const total = db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM tasks t JOIN buses b ON b.id = t.bus_id WHERE ${condition}`, ...params)!.c;
  const orderLimit = q.upcoming ? 'ORDER BY t.start_time ASC LIMIT 1 OFFSET 0' : 'ORDER BY t.start_time DESC LIMIT ? OFFSET ?';
  const rows = db.all<any>(
    `${TASK_SELECT} WHERE ${condition} ${orderLimit}`,
    ...params,
    ...(q.upcoming ? [] : [pageSize, (page - 1) * pageSize]),
  );
  return { total, page, pageSize, list: rows.map(decorate) };
}

/** 任务详情（含轨迹点、告警） */
export function getTaskDetail(id: number) {
  const row = db.get<any>(`${TASK_SELECT} WHERE t.id = ?`, id);
  if (!row) throw new AppError('任务不存在', 404);
  const task = decorate(row);
  const points = db.all<TrackPointRow>(
    'SELECT * FROM track_points WHERE task_id = ? ORDER BY recorded_at ASC, id ASC',
    id,
  );
  const alarms = db.all<AlarmRow>('SELECT * FROM alarms WHERE task_id = ? ORDER BY created_at DESC', id);
  return { ...task, points, alarms };
}

export interface CreateTaskInput {
  title: string;
  direction?: string;
  busId: number;
  driverId?: number | null;
  routeId: number;
  startTime: string;
  endTime: string;
  remark?: string;
}

/** 校验时间区间内车辆/司机是否已有占用任务 */
function assertNoConflict(field: 'bus_id' | 'driver_id', id: number, start: string, end: string, excludeTaskId = 0) {
  const conflict = db.get<any>(
    `SELECT id, task_no, title FROM tasks
     WHERE ${field} = ? AND id <> ? AND status IN ${ACTIVE_STATUSES}
       AND start_time < ? AND end_time > ? LIMIT 1`,
    id,
    excludeTaskId,
    end,
    start,
  );
  if (conflict) {
    throw new AppError(
      `时间冲突：${field === 'bus_id' ? '该车辆' : '该司机'}在所选时段已安排任务 ${conflict.task_no}（${conflict.title}）`,
      409,
    );
  }
}

/** 生成任务编号 CB + 日期 + 三位流水号（按已有最大编号递增，删除旧任务后也不会重号） */
function nextTaskNo(dateStr: string): string {
  const day = dateStr.slice(0, 10).replace(/-/g, '');
  const row = db.get<{ task_no: string | null }>(
    'SELECT MAX(task_no) AS task_no FROM tasks WHERE task_no LIKE ?',
    `CB${day}%`,
  );
  const lastSeq = row?.task_no ? Number(row.task_no.slice(-3)) : 0;
  return `CB${day}${String((Number.isFinite(lastSeq) ? lastSeq : 0) + 1).padStart(3, '0')}`;
}

/** 创建接送任务 */
export function createTask(input: CreateTaskInput) {
  const { title, busId, routeId, startTime, endTime } = input;
  if (!title || !busId || !routeId || !startTime || !endTime) throw new AppError('任务标题、校车、路线、起止时间均为必填项');
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new AppError('起止时间格式不正确');
  if (end <= start) throw new AppError('结束时间必须晚于起始时间');
  const bus = db.get('SELECT id FROM buses WHERE id = ?', busId);
  if (!bus) throw new AppError('所选校车不存在');
  const route = db.get('SELECT id FROM routes WHERE id = ?', routeId);
  if (!route) throw new AppError('所选路线不存在');
  const startIso = start.toISOString();
  const endIso = end.toISOString();

  let driverId: number | null = null;
  if (input.driverId) {
    const driver = db.get<any>('SELECT id, status FROM drivers WHERE id = ?', input.driverId);
    if (!driver) throw new AppError('所选司机不存在');
    if (driver.status !== 'active') throw new AppError('所选司机当前不在岗，无法分派');
    driverId = input.driverId;
  }
  assertNoConflict('bus_id', busId, startIso, endIso);
  if (driverId) assertNoConflict('driver_id', driverId, startIso, endIso);

  const now = new Date().toISOString();
  const status: TaskStatus = driverId ? 'assigned' : 'pending';
  const taskNo = nextTaskNo(startIso);
  const r = db.run(
    `INSERT INTO tasks (task_no, title, direction, bus_id, driver_id, route_id, start_time, end_time, status,
                        assigned_at, remark, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    taskNo,
    title,
    input.direction || '去程',
    busId,
    driverId,
    routeId,
    startIso,
    endIso,
    status,
    driverId ? now : null,
    input.remark || null,
    now,
  );
  return getTaskDetail(r.id);
}

/** 分派 / 改派任务（指定司机与车辆） */
export function assignTask(id: number, driverId: number, busId?: number) {
  const task = db.get<TaskRow>('SELECT * FROM tasks WHERE id = ?', id);
  if (!task) throw new AppError('任务不存在', 404);
  if (!['pending', 'assigned'].includes(task.status)) {
    throw new AppError(`当前状态为“${TASK_STATUS_TEXT[task.status]}”，不能重新分派`, 400);
  }
  const driver = db.get<any>('SELECT id, status FROM drivers WHERE id = ?', driverId);
  if (!driver) throw new AppError('司机不存在');
  if (driver.status !== 'active') throw new AppError('该司机当前不在岗，无法分派');
  const targetBus = busId || task.bus_id;
  assertNoConflict('bus_id', targetBus, task.start_time, task.end_time, id);
  assertNoConflict('driver_id', driverId, task.start_time, task.end_time, id);
  db.run(
    `UPDATE tasks SET driver_id = ?, bus_id = ?, status = 'assigned', assigned_at = ? WHERE id = ?`,
    driverId,
    targetBus,
    new Date().toISOString(),
    id,
  );
  return getTaskDetail(id);
}

/** 取消任务 */
export function cancelTask(id: number, reason?: string) {
  const task = db.get<TaskRow>('SELECT * FROM tasks WHERE id = ?', id);
  if (!task) throw new AppError('任务不存在', 404);
  if (task.status === 'completed') throw new AppError('已完成的任务不能取消', 400);
  if (task.status === 'cancelled') throw new AppError('任务已取消', 400);
  db.run(
    `UPDATE tasks SET status = 'cancelled', remark = COALESCE(?, remark), finished_at = ? WHERE id = ?`,
    reason ? `取消原因：${reason}` : null,
    new Date().toISOString(),
    id,
  );
  db.run(`UPDATE buses SET status = 'idle' WHERE id = ?`, task.bus_id);
  return getTaskDetail(id);
}

/** 删除任务（仅未开始的待分派/已分派任务允许删除） */
export function deleteTask(id: number) {
  const task = db.get<TaskRow>('SELECT * FROM tasks WHERE id = ?', id);
  if (!task) throw new AppError('任务不存在', 404);
  if (!['pending', 'assigned', 'cancelled'].includes(task.status)) {
    throw new AppError('仅待分派、已分派或已取消的任务可以删除', 400);
  }
  db.run('DELETE FROM tasks WHERE id = ?', id);
  return { id };
}

/**
 * 司机扫校车二维码进行任务认定：
 * 二维码内容形如 BUS|<车牌号>|<密钥>，系统据此找到该车当日待执行的接送任务。
 */
export function verifyTaskByQr(qrContent: string, driverId: number) {
  const raw = String(qrContent || '').trim();
  const parts = raw.split('|');
  if (parts.length !== 3 || parts[0] !== 'BUS' || !parts[1] || !parts[2]) {
    throw new AppError('无效的校车二维码，内容应为 BUS|车牌号|密钥', 400);
  }
  const plateNo = parts[1];
  const bus = db.get<any>('SELECT * FROM buses WHERE plate_no = ?', plateNo);
  if (!bus) throw new AppError('二维码对应的校车不存在', 404);
  if (bus.qr_code !== raw) throw new AppError('二维码密钥校验失败，请扫描车身上的最新二维码', 400);

  const { start, end } = localDayRange(todayStr());
  const candidates = db.all<any>(
    `SELECT t.*, b.plate_no, r.name AS route_name FROM tasks t
     JOIN buses b ON b.id = t.bus_id JOIN routes r ON r.id = t.route_id
     WHERE t.bus_id = ? AND t.start_time >= ? AND t.start_time < ?
       AND t.status IN ('pending','assigned','verified')
       AND (t.driver_id IS NULL OR t.driver_id = ?)
     ORDER BY ABS(strftime('%s', t.start_time) - strftime('%s', ?)) ASC LIMIT 1`,
    bus.id,
    start,
    end,
    driverId,
    new Date().toISOString(),
  );
  const task = candidates[0];
  if (!task) {
    const other = db.get<any>(
      `SELECT t.task_no, d.name AS driver_name FROM tasks t LEFT JOIN drivers d ON d.id = t.driver_id
       WHERE t.bus_id = ? AND t.start_time >= ? AND t.start_time < ? AND t.status IN ('pending','assigned','verified') LIMIT 1`,
      bus.id,
      start,
      end,
    );
    if (other) throw new AppError(`该车辆当前任务 ${other.task_no} 已分派给司机 ${other.driver_name}，不能由他人认定`, 403);
    throw new AppError('未找到该车辆今日待认定的接送任务，请联系管理员创建或分派任务', 404);
  }
  if (task.status === 'verified' && task.driver_id === driverId) {
    throw new AppError(`任务 ${task.task_no} 已完成认定，可直接开始执行`, 400);
  }
  db.run(
    `UPDATE tasks SET driver_id = ?, status = 'verified', verified_at = ? WHERE id = ?`,
    driverId,
    new Date().toISOString(),
    task.id,
  );
  return getTaskDetail(task.id);
}

/** 司机开始任务（必须先完成扫码认定） */
export function startTask(id: number, driverId: number) {
  const task = db.get<TaskRow>('SELECT * FROM tasks WHERE id = ?', id);
  if (!task) throw new AppError('任务不存在', 404);
  if (task.driver_id !== driverId) throw new AppError('无权操作他人的任务', 403);
  if (task.status !== 'verified') {
    throw new AppError(`任务需先扫码认定后才能开始，当前状态：${TASK_STATUS_TEXT[task.status]}`, 400);
  }
  db.run(`UPDATE tasks SET status = 'running', started_at = ? WHERE id = ?`, new Date().toISOString(), id);
  db.run(`UPDATE buses SET status = 'running' WHERE id = ?`, task.bus_id);
  return getTaskDetail(id);
}

/** 司机结束任务：必须提交手写签名 */
export function finishTask(id: number, driverId: number, signature: string) {
  const task = db.get<TaskRow>('SELECT * FROM tasks WHERE id = ?', id);
  if (!task) throw new AppError('任务不存在', 404);
  if (task.driver_id !== driverId) throw new AppError('无权操作他人的任务', 403);
  if (task.status !== 'running') throw new AppError('只有执行中的任务才能结束', 400);
  if (!signature || !signature.startsWith('data:image/') || signature.length < 300) {
    throw new AppError('请先完成手写签名后再结束任务', 400);
  }
  const now = new Date().toISOString();
  db.run(
    `UPDATE tasks SET status = 'completed', signature = ?, sign_time = ?, finished_at = ? WHERE id = ?`,
    signature,
    now,
    now,
    id,
  );
  db.run(`UPDATE buses SET status = 'idle' WHERE id = ?`, task.bus_id);
  return getTaskDetail(id);
}

export interface TrackPointInput {
  lng: number;
  lat: number;
  speed?: number;
  accuracy?: number;
  recordedAt?: string;
}

/**
 * 上报轨迹点并实时判定路线偏离：
 * 1) 计算点到路线折线的最短距离；
 * 2) 超过阈值记为偏离点，连续 2 个偏离点触发一次告警（3 分钟内不重复告警）。
 */
export function addTrackPoints(taskId: number, driverId: number, points: TrackPointInput[]) {
  const task = db.get<any>(
    `SELECT t.*, r.waypoints, r.deviation_threshold FROM tasks t JOIN routes r ON r.id = t.route_id WHERE t.id = ?`,
    taskId,
  );
  if (!task) throw new AppError('任务不存在', 404);
  if (task.driver_id !== driverId) throw new AppError('无权上报他人任务的轨迹', 403);
  if (task.status !== 'running') throw new AppError('只有执行中的任务才能上报轨迹', 400);
  if (!Array.isArray(points) || points.length === 0) throw new AppError('轨迹点不能为空');
  const polyline: LngLat[] = JSON.parse(task.waypoints || '[]');
  const threshold = Number(task.deviation_threshold || config.defaultDeviationThreshold);

  const result = db.transaction(() => {
    let alarmCreated: AlarmRow | null = null;
    let lastDistance = 0;
    let lastDeviation = false;

    for (const p of points) {
      const lng = Number(p.lng);
      const lat = Number(p.lat);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
      const recordedAt = p.recordedAt ? new Date(p.recordedAt).toISOString() : new Date().toISOString();
      const distance = distanceToPolyline({ lng, lat }, polyline);
      const deviation = distance > threshold ? 1 : 0;
      db.run(
        `INSERT INTO track_points (task_id, lng, lat, speed, accuracy, deviation, distance, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        taskId,
        lng,
        lat,
        Number(p.speed || 0),
        Number(p.accuracy || 10),
        deviation,
        Math.round(distance * 10) / 10,
        recordedAt,
      );
      lastDistance = distance;
      lastDeviation = !!deviation;

      if (deviation) {
        // 统计末尾连续偏离点数（含本点）
        const recent = db.all<{ deviation: number }>(
          'SELECT deviation FROM track_points WHERE task_id = ? ORDER BY id DESC LIMIT 2',
          taskId,
        );
        const consecutive = recent.every((r) => r.deviation === 1);
        if (consecutive) {
          const active = db.get<any>(
            `SELECT id FROM alarms WHERE task_id = ? AND type = 'route_deviation' AND handled = 0
               AND created_at >= ?`,
            taskId,
            new Date(Date.now() - 3 * 60 * 1000).toISOString(),
          );
          if (!active) {
            const msg = `校车偏离规划路线约 ${Math.round(distance)} 米（阈值 ${threshold} 米）`;
            const ins = db.run(
              `INSERT INTO alarms (task_id, type, level, message, lng, lat, distance, handled, created_at)
               VALUES (?, 'route_deviation', 'warning', ?, ?, ?, ?, 0, ?)`,
              taskId,
              msg,
              lng,
              lat,
              Math.round(distance),
              recordedAt,
            );
            db.run('UPDATE tasks SET deviation_count = deviation_count + 1 WHERE id = ?', taskId);
            alarmCreated = db.get<AlarmRow>('SELECT * FROM alarms WHERE id = ?', ins.id) || null;
          }
        }
      }
    }
    return { accepted: points.length, distance: Math.round(lastDistance * 10) / 10, deviation: lastDeviation, alarm: alarmCreated };
  });
  return result;
}

/** 告警列表（可按任务归属司机过滤，供司机端 Agent 使用） */
export function listAlarms(q: { handled?: string; page?: number; pageSize?: number; driverId?: number }) {
  const where: string[] = ['1 = 1'];
  const params: any[] = [];
  if (q.handled === '0' || q.handled === '1') {
    where.push('a.handled = ?');
    params.push(Number(q.handled));
  }
  if (q.driverId) {
    where.push('t.driver_id = ?');
    params.push(q.driverId);
  }
  const condition = where.join(' AND ');
  const page = Math.max(1, q.page || 1);
  const pageSize = Math.min(100, q.pageSize || 10);
  const total = db.get<{ c: number }>(
    `SELECT COUNT(*) AS c FROM alarms a JOIN tasks t ON t.id = a.task_id WHERE ${condition}`,
    ...params,
  )!.c;
  const list = db.all<any>(
    `SELECT a.*, t.task_no, t.title, t.driver_id, b.plate_no, r.name AS route_name, d.name AS driver_name
     FROM alarms a
     JOIN tasks t ON t.id = a.task_id
     JOIN buses b ON b.id = t.bus_id
     JOIN routes r ON r.id = t.route_id
     LEFT JOIN drivers d ON d.id = t.driver_id
     WHERE ${condition} ORDER BY a.created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    (page - 1) * pageSize,
  );
  return { total, page, pageSize, list };
}

/** 处理告警 */
export function handleAlarm(id: number, handled: boolean) {
  const alarm = db.get<AlarmRow>('SELECT * FROM alarms WHERE id = ?', id);
  if (!alarm) throw new AppError('告警记录不存在', 404);
  db.run(
    'UPDATE alarms SET handled = ?, handled_at = ? WHERE id = ?',
    handled ? 1 : 0,
    handled ? new Date().toISOString() : null,
    id,
  );
  return db.get<AlarmRow>('SELECT * FROM alarms WHERE id = ?', id);
}

export { BUS_STATUS_TEXT };
