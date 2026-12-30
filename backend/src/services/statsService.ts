import { db } from '../db';
import { TASK_STATUS_TEXT, TaskStatus } from '../types';
import { localDayRange, todayStr } from './taskService';

/** 仪表盘/统计分析数据 */
export function getOverview() {
  const today = todayStr();
  const { start, end } = localDayRange(today);

  const countStatus = (status: string, todayOnly = false) => {
    const sql = todayOnly
      ? 'SELECT COUNT(*) AS c FROM tasks WHERE status = ? AND start_time >= ? AND start_time < ?'
      : 'SELECT COUNT(*) AS c FROM tasks WHERE status = ?';
    return todayOnly ? db.get<{ c: number }>(sql, status, start, end)!.c : db.get<{ c: number }>(sql, status)!.c;
  };

  const statuses: TaskStatus[] = ['pending', 'assigned', 'verified', 'running', 'completed', 'cancelled'];
  const distribution = statuses.map((s) => ({
    status: s,
    label: TASK_STATUS_TEXT[s],
    count: countStatus(s),
  }));

  const todayTotal = db.get<{ c: number }>(
    'SELECT COUNT(*) AS c FROM tasks WHERE start_time >= ? AND start_time < ?',
    start,
    end,
  )!.c;

  const buses = db.get<{ total: number; running: number }>(
    `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) AS running FROM buses`,
  )!;
  const drivers = db.get<{ total: number; active: number }>(
    `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active FROM drivers`,
  )!;
  const alarms = db.get<{ unhandled: number; today: number }>(
    `SELECT SUM(CASE WHEN handled = 0 THEN 1 ELSE 0 END) AS unhandled,
            SUM(CASE WHEN created_at >= ? AND created_at < ? THEN 1 ELSE 0 END) AS today
     FROM alarms`,
    start,
    end,
  )!;

  // 近 7 日任务趋势
  const trend: { date: string; total: number; completed: number; cancelled: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = todayStr(new Date(Date.now() - i * 24 * 3600 * 1000));
    const range = localDayRange(d);
    const row = db.get<any>(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
              SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
       FROM tasks WHERE start_time >= ? AND start_time < ?`,
      range.start,
      range.end,
    );
    trend.push({ date: d.slice(5), total: row.total, completed: row.completed || 0, cancelled: row.cancelled || 0 });
  }

  // 司机任务完成排行
  const driverRank = db.all<any>(
    `SELECT d.id, d.name, d.employee_no,
            COUNT(t.id) AS total,
            SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) AS completed,
            SUM(t.deviation_count) AS deviations
     FROM drivers d LEFT JOIN tasks t ON t.driver_id = d.id
     GROUP BY d.id ORDER BY completed DESC, total DESC`,
  );

  // 路线使用情况
  const routeUsage = db.all<any>(
    `SELECT r.id, r.name, r.color, COUNT(t.id) AS total,
            SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) AS completed
     FROM routes r LEFT JOIN tasks t ON t.route_id = r.id
     GROUP BY r.id ORDER BY total DESC`,
  );

  const totalTasks = distribution.reduce((s, d) => s + d.count, 0);
  const completedAll = distribution.find((d) => d.status === 'completed')!.count;

  return {
    today,
    todayTotal,
    todayCompleted: countStatus('completed', true),
    todayRunning: countStatus('running', true),
    todayPending: countStatus('pending', true) + countStatus('assigned', true),
    totalTasks,
    completedAll,
    completionRate: totalTasks ? Math.round((completedAll / totalTasks) * 1000) / 10 : 0,
    busTotal: buses.total,
    busRunning: buses.running || 0,
    driverTotal: drivers.total,
    driverActive: drivers.active || 0,
    alarmUnhandled: alarms.unhandled || 0,
    alarmToday: alarms.today || 0,
    distribution,
    trend,
    driverRank,
    routeUsage,
  };
}
