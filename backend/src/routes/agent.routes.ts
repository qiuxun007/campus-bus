import { Router } from 'express';
import { auth } from '../middleware/auth';
import { runAgent } from '../services/agentService';
import { asyncHandler, AuthedRequest, ok } from '../utils/http';

const router = Router();
router.use(auth);

/**
 * 智能查询接口：后台管理员与司机端共用，
 * 由 JWT 中的身份决定可访问的数据范围（司机只能查本人任务）。
 */
router.post(
  '/chat',
  asyncHandler(async (req: AuthedRequest, res) => {
    const { question } = req.body || {};
    const result = await runAgent(String(question || ''), {
      role: req.user!.role,
      uid: req.user!.uid,
      name: req.user!.name,
    });
    ok(res, result);
  }),
);

export default router;
