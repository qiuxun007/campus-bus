import { NextFunction, Response } from 'express';
import { Role } from '../types';
import { AppError, AuthedRequest } from '../utils/http';
import { verifyToken } from '../utils/jwt';

/**
 * 身份认证中间件：校验 Authorization: Bearer <token>，
 * 并把解析出的用户信息挂到 req.user 上。
 */
export function auth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return next(new AppError('未登录或登录已失效，请重新登录', 401));
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    next(new AppError('登录凭证无效或已过期，请重新登录', 401));
  }
}

/** 角色鉴权：按认证身份进行受限操作 */
export function requireRole(...roles: Role[]) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError('未登录', 401));
    if (!roles.includes(req.user.role)) {
      return next(new AppError('当前身份无权访问该资源', 403));
    }
    next();
  };
}
