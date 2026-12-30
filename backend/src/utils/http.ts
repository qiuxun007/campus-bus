import { NextFunction, Request, Response } from 'express';

/** 业务异常：携带 HTTP 状态码，由全局错误中间件统一输出 */
export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/** 异步路由包装，避免每个 handler 都写 try/catch */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/** 统一成功响应结构 */
export function ok<T>(res: Response, data: T, message = 'success') {
  res.json({ code: 0, message, data });
}

/** 解析分页参数 */
export function parsePage(req: Request, defaultSize = 10) {
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || defaultSize)));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

/** 当前登录用户（由 auth 中间件写入） */
export interface AuthedRequest extends Request {
  user?: { uid: number; role: 'admin' | 'driver'; name: string };
}
