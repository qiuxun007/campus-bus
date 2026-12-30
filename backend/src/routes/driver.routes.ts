import { Router } from 'express';
import { db } from '../db';
import { auth, requireRole } from '../middleware/auth';
import {
  addTrackPoints,
  finishTask,
  getTaskDetail,
  listTasks,
  localDayRange,
  startTask,
  todayStr,
  verifyTaskByQr,
} from '../services/taskService';
import { AppError, asyncHandler, AuthedRequest, ok } from '../utils/http';

const router = Router();
router.use(auth, requireRole('driver'));

/** 当前司机本人任务列表 */
router.get(
  '/tasks',
  asyncHandler((req: AuthedRequest, res) => {
    const driverId = req.user!.uid;
    const { status, page, pageSize } = req.query as Record<string, string>;
    const result = listTasks({
      driverId,
      status: status || undefined,
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 50,
    });

    // 司机端顶部统计
    const { start, end } = localDayRange(todayStr());
    const todayTotal = db.get<{ c: number }>(
      'SELECT COUNT(*) AS c FROM tasks WHERE driver_id = ? AND start_time >= ? AND start_time < ? AND status <> ?',
      driverId,
      start,
      end,
      'cancelled',
    )!.c;
    const todo = db.get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM tasks WHERE driver_id = ? AND status IN ('assigned','verified')`,
      driverId,
    )!.c;
    const running = db.get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM tasks WHERE driver_id = ? AND status = 'running'`,
      driverId,
    )!.c;
    const completed = db.get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM tasks WHERE driver_id = ? AND status = 'completed'`,
      driverId,
    )!.c;

    ok(res, { ...result, stats: { todayTotal, todo, running, completed } });
  }),
);

/** 任务详情（仅本人） */
router.get(
  '/tasks/:id',
  asyncHandler((req: AuthedRequest, res) => {
    const task = getTaskDetail(Number(req.params.id));
    if (task.driver_id !== req.user!.uid) {
      throw new AppError('无权查看他人的接送任务', 403);
    }
    ok(res, task);
  }),
);

/** 扫描校车二维码进行任务认定 */
router.post(
  '/tasks/verify',
  asyncHandler((req: AuthedRequest, res) => {
    const { qrContent } = req.body || {};
    if (!qrContent) throw new AppError('请先扫描校车二维码');
    const task = verifyTaskByQr(String(qrContent), req.user!.uid);
    ok(res, task, '任务认定成功，请开始执行');
  }),
);

/** 开始执行任务 */
router.post(
  '/tasks/:id/start',
  asyncHandler((req: AuthedRequest, res) => {
    ok(res, startTask(Number(req.params.id), req.user!.uid), '任务已开始');
  }),
);

/** 上报轨迹点（可批量），后端实时判定路线偏离 */
router.post(
  '/tasks/:id/points',
  asyncHandler((req: AuthedRequest, res) => {
    const { points } = req.body || {};
    ok(res, addTrackPoints(Number(req.params.id), req.user!.uid, points), '轨迹已上报');
  }),
);

/** 提交手写签名并结束任务 */
router.post(
  '/tasks/:id/finish',
  asyncHandler((req: AuthedRequest, res) => {
    const { signature } = req.body || {};
    ok(res, finishTask(Number(req.params.id), req.user!.uid, String(signature || '')), '任务已完成');
  }),
);

export default router;
