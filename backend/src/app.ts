import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import agentRoutes from './routes/agent.routes';
import authRoutes from './routes/auth.routes';
import driverRoutes from './routes/driver.routes';
import resourceRoutes from './routes/resource.routes';
import statsRoutes from './routes/stats.routes';
import taskRoutes from './routes/task.routes';
import { AppError } from './utils/http';

export function createApp() {
  const app = express();
  app.use(cors());
  // 手写签名以 Base64 图片提交，放宽 JSON 体积限制
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => res.json({ code: 0, message: 'ok', data: { time: new Date().toISOString() } }));

  app.use('/api/auth', authRoutes);
  app.use('/api', resourceRoutes); // /api/buses /api/drivers /api/routes（管理员）
  app.use('/api/tasks', taskRoutes);
  app.use('/api/driver', driverRoutes);
  app.use('/api/agent', agentRoutes);
  app.use('/api', statsRoutes); // /api/stats/overview /api/alarms /api/agent/logs

  // 后台管理端构建产物：课堂演示时由后端同源托管（构建时 base 需为 /admin/），
  // 这样只需一个内网穿透地址即可同时访问管理端、司机端预览页与 /api 接口
  const adminDist = path.resolve(__dirname, '..', '..', 'admin-web', 'dist');
  app.use('/admin', express.static(adminDist));
  app.get('/', (_req, res) => res.redirect('/admin/'));

  // 司机端 H5 同构预览页（用于课堂演示与截图，正式端为 uni-app x）
  const previewDir = path.resolve(__dirname, '..', '..', 'tools', 'driver-preview');
  app.use('/driver-preview', express.static(previewDir));

  app.use('/api', (_req, res) => {
    res.status(404).json({ code: 404, message: '接口不存在', data: null });
  });

  // 全局错误处理中间件
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    let status = err instanceof AppError ? err.status : 500;
    let message = err?.message || '服务器内部错误';
    if (String(err?.message || '').includes('UNIQUE constraint failed')) {
      status = 409;
      message = '数据已存在，请勿重复提交';
    }
    if (String(err?.message || '').includes('FOREIGN KEY constraint failed')) {
      status = 409;
      message = '存在关联数据，操作被拒绝';
    }
    if (status >= 500) console.error('[error]', err);
    res.status(status).json({ code: status, message, data: null });
  });

  return app;
}
