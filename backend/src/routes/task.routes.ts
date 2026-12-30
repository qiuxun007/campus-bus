import { Router } from 'express';
import { auth, requireRole } from '../middleware/auth';
import {
  assignTask,
  cancelTask,
  createTask,
  deleteTask,
  getTaskDetail,
  listTasks,
} from '../services/taskService';
import { AppError, asyncHandler, ok } from '../utils/http';

const router = Router();
router.use(auth, requireRole('admin'));

/** 任务列表（分页 + 条件过滤） */
router.get(
  '/',
  asyncHandler((req, res) => {
    const { status, busId, driverId, routeId, date, keyword, page, pageSize } = req.query as Record<string, string>;
    const result = listTasks({
      status: status || undefined,
      busId: busId ? Number(busId) : undefined,
      driverId: driverId ? Number(driverId) : undefined,
      routeId: routeId ? Number(routeId) : undefined,
      date: date || undefined,
      keyword: keyword || undefined,
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 8,
    });
    ok(res, result);
  }),
);

/** 任务详情（含轨迹点、告警、签名） */
router.get(
  '/:id',
  asyncHandler((req, res) => ok(res, getTaskDetail(Number(req.params.id)))),
);

/** 创建任务 */
router.post(
  '/',
  asyncHandler((req, res) => {
    const { title, direction, busId, driverId, routeId, startTime, endTime, remark } = req.body || {};
    const task = createTask({
      title,
      direction,
      busId: Number(busId),
      driverId: driverId ? Number(driverId) : null,
      routeId: Number(routeId),
      startTime,
      endTime,
      remark,
    });
    ok(res, task, '任务创建成功');
  }),
);

/** 分派 / 改派任务 */
router.post(
  '/:id/assign',
  asyncHandler((req, res) => {
    const { driverId, busId } = req.body || {};
    if (!driverId) throw new AppError('请选择要分派的司机');
    ok(res, assignTask(Number(req.params.id), Number(driverId), busId ? Number(busId) : undefined), '任务分派成功');
  }),
);

/** 取消任务 */
router.post(
  '/:id/cancel',
  asyncHandler((req, res) => {
    ok(res, cancelTask(Number(req.params.id), req.body?.reason), '任务已取消');
  }),
);

/** 删除任务 */
router.delete(
  '/:id',
  asyncHandler((req, res) => ok(res, deleteTask(Number(req.params.id)), '任务已删除')),
);

export default router;
