import { Router } from 'express';
import { db } from '../db';
import { auth, requireRole } from '../middleware/auth';
import { getOverview } from '../services/statsService';
import { handleAlarm, listAlarms, todayStr } from '../services/taskService';
import { asyncHandler, ok } from '../utils/http';

const router = Router();
router.use(['/stats', '/alarms', '/agent/logs'], auth, requireRole('admin'));

/** 仪表盘统计概览 */
router.get(
  '/stats/overview',
  asyncHandler((_req, res) => ok(res, getOverview())),
);

/** 告警列表 */
router.get(
  '/alarms',
  asyncHandler((req, res) => {
    const { handled, page, pageSize } = req.query as Record<string, string>;
    ok(
      res,
      listAlarms({
        handled: handled === '0' || handled === '1' ? handled : undefined,
        page: page ? Number(page) : 1,
        pageSize: pageSize ? Number(pageSize) : 10,
      }),
    );
  }),
);

/** 处理告警 */
router.post(
  '/alarms/:id/handle',
  asyncHandler((req, res) => {
    const handled = req.body?.handled !== false;
    ok(res, handleAlarm(Number(req.params.id), handled), handled ? '告警已处理' : '已恢复为未处理');
  }),
);

/** 智能查询调用记录（任务分析审计） */
router.get(
  '/agent/logs',
  asyncHandler((_req, res) => {
    const list = db.all<any>('SELECT * FROM agent_logs ORDER BY id DESC LIMIT 20');
    ok(res, { total: list.length, list, today: todayStr() });
  }),
);

export default router;
