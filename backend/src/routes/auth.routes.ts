import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { db } from '../db';
import { auth } from '../middleware/auth';
import { AppError, asyncHandler, AuthedRequest, ok } from '../utils/http';
import { signToken } from '../utils/jwt';

const router = Router();

/**
 * 登录接口：支持管理员（用户名）与司机（手机号/工号），
 * 也可以显式传 role 指定登录端，便于前后端按身份鉴权。
 */
router.post(
  '/login',
  asyncHandler((req, res) => {
    const { username, password, role } = req.body || {};
    if (!username || !password) throw new AppError('请输入账号和密码');

    // 1) 管理员
    if (!role || role === 'admin') {
      const admin = db.get<any>('SELECT * FROM admins WHERE username = ?', String(username).trim());
      if (admin && bcrypt.compareSync(String(password), admin.password_hash)) {
        const token = signToken({ uid: admin.id, role: 'admin', name: admin.name });
        return ok(res, {
          token,
          user: { id: admin.id, name: admin.name, username: admin.username, role: 'admin', roleText: '后台管理员' },
        });
      }
      if (role === 'admin') throw new AppError('管理员账号或密码错误', 401);
    }

    // 2) 司机：支持手机号或工号登录
    if (!role || role === 'driver') {
      const driver = db.get<any>(
        'SELECT * FROM drivers WHERE phone = ? OR employee_no = ?',
        String(username).trim(),
        String(username).trim(),
      );
      if (driver && bcrypt.compareSync(String(password), driver.password_hash)) {
        if (driver.status !== 'active') throw new AppError('该司机账号已停用（请假），请联系管理员', 403);
        const token = signToken({ uid: driver.id, role: 'driver', name: driver.name });
        return ok(res, {
          token,
          user: {
            id: driver.id,
            name: driver.name,
            username: driver.phone,
            employeeNo: driver.employee_no,
            role: 'driver',
            roleText: '校车司机',
          },
        });
      }
      if (role === 'driver') throw new AppError('司机账号或密码错误', 401);
    }

    throw new AppError('账号或密码错误', 401);
  }),
);

/** 获取当前登录用户信息（用于刷新页面后恢复会话） */
router.get(
  '/me',
  auth,
  asyncHandler((req: AuthedRequest, res) => {
    const u = req.user!;
    if (u.role === 'admin') {
      const row = db.get<any>('SELECT id, username, name FROM admins WHERE id = ?', u.uid);
      if (!row) throw new AppError('用户不存在', 404);
      return ok(res, { id: row.id, name: row.name, username: row.username, role: 'admin', roleText: '后台管理员' });
    }
    const row = db.get<any>('SELECT id, name, phone, employee_no FROM drivers WHERE id = ?', u.uid);
    if (!row) throw new AppError('用户不存在', 404);
    return ok(res, {
      id: row.id,
      name: row.name,
      username: row.phone,
      employeeNo: row.employee_no,
      role: 'driver',
      roleText: '校车司机',
    });
  }),
);

export default router;
