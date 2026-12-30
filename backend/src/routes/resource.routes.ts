import bcrypt from 'bcryptjs';
import { Router } from 'express';
import QRCode from 'qrcode';
import { db } from '../db';
import { auth, requireRole } from '../middleware/auth';
import { AppError, asyncHandler, ok } from '../utils/http';

const router = Router();
// 仅对校车、司机、路线资源要求管理员身份（按路径前缀限定，避免拦截其他 /api 路由）
router.use(['/buses', '/drivers', '/routes'], auth, requireRole('admin'));

/** 生成校车二维码内容：BUS|车牌号|随机密钥 */
function makeBusQr(plateNo: string): string {
  const secret = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `BUS|${plateNo}|${secret}`;
}

/* ------------------------------ 校车管理 ------------------------------ */

router.get(
  '/buses',
  asyncHandler((req, res) => {
    const keyword = String(req.query.keyword || '').trim();
    const status = String(req.query.status || '').trim();
    const where: string[] = ['1 = 1'];
    const params: any[] = [];
    if (keyword) {
      where.push('(b.plate_no LIKE ? OR b.model LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    if (status) {
      where.push('b.status = ?');
      params.push(status);
    }
    const list = db.all<any>(
      `SELECT b.*,
        (SELECT COUNT(*) FROM tasks t WHERE t.bus_id = b.id) AS task_total,
        (SELECT COUNT(*) FROM tasks t WHERE t.bus_id = b.id AND t.status IN ('assigned','verified','running')) AS task_active
       FROM buses b WHERE ${where.join(' AND ')} ORDER BY b.id ASC`,
      ...params,
    );
    ok(res, { total: list.length, list });
  }),
);

router.post(
  '/buses',
  asyncHandler((req, res) => {
    const { plateNo, model, seats, status, remark } = req.body || {};
    if (!plateNo || !model) throw new AppError('车牌号与车型为必填项');
    if (!Number.isInteger(Number(seats)) || Number(seats) <= 0) throw new AppError('座位数必须为正整数');
    if (db.get('SELECT id FROM buses WHERE plate_no = ?', plateNo)) throw new AppError('该车牌号已存在', 409);
    const r = db.run(
      `INSERT INTO buses (plate_no, model, seats, qr_code, status, remark, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      String(plateNo).toUpperCase().trim(),
      model,
      Number(seats),
      makeBusQr(String(plateNo).toUpperCase().trim()),
      status || 'idle',
      remark || null,
      new Date().toISOString(),
    );
    ok(res, db.get('SELECT * FROM buses WHERE id = ?', r.id), '校车创建成功');
  }),
);

router.put(
  '/buses/:id',
  asyncHandler((req, res) => {
    const id = Number(req.params.id);
    const bus = db.get<any>('SELECT * FROM buses WHERE id = ?', id);
    if (!bus) throw new AppError('校车不存在', 404);
    const { plateNo, model, seats, status, remark } = req.body || {};
    if (plateNo && plateNo !== bus.plate_no) {
      if (db.get('SELECT id FROM buses WHERE plate_no = ? AND id <> ?', plateNo, id)) throw new AppError('该车牌号已存在', 409);
    }
    const nextPlate = String(plateNo || bus.plate_no).toUpperCase().trim();
    db.run(
      `UPDATE buses SET plate_no = ?, model = ?, seats = ?, status = ?, remark = ?, qr_code = ? WHERE id = ?`,
      nextPlate,
      model || bus.model,
      Number(seats || bus.seats),
      status || bus.status,
      remark === undefined ? bus.remark : remark,
      nextPlate === bus.plate_no ? bus.qr_code : makeBusQr(nextPlate),
      id,
    );
    ok(res, db.get('SELECT * FROM buses WHERE id = ?', id), '校车信息已更新');
  }),
);

router.delete(
  '/buses/:id',
  asyncHandler((req, res) => {
    const id = Number(req.params.id);
    const used = db.get<{ c: number }>('SELECT COUNT(*) AS c FROM tasks WHERE bus_id = ?', id)!.c;
    if (used > 0) throw new AppError('该校车已被任务引用，不能删除，可将其状态改为“维修中”', 409);
    db.run('DELETE FROM buses WHERE id = ?', id);
    ok(res, { id }, '校车已删除');
  }),
);

/** 获取校车二维码（返回二维码内容与 Base64 图片，供管理端打印张贴） */
router.get(
  '/buses/:id/qrcode',
  asyncHandler(async (req, res) => {
    const bus = db.get<any>('SELECT * FROM buses WHERE id = ?', Number(req.params.id));
    if (!bus) throw new AppError('校车不存在', 404);
    const dataUrl = await QRCode.toDataURL(bus.qr_code, { width: 320, margin: 1, errorCorrectionLevel: 'M' });
    ok(res, { plateNo: bus.plate_no, qrContent: bus.qr_code, dataUrl });
  }),
);

/* ------------------------------ 司机管理 ------------------------------ */

router.get(
  '/drivers',
  asyncHandler((req, res) => {
    const keyword = String(req.query.keyword || '').trim();
    const status = String(req.query.status || '').trim();
    const where: string[] = ['1 = 1'];
    const params: any[] = [];
    if (keyword) {
      where.push('(d.name LIKE ? OR d.phone LIKE ? OR d.employee_no LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }
    if (status) {
      where.push('d.status = ?');
      params.push(status);
    }
    const list = db.all<any>(
      `SELECT d.id, d.employee_no, d.name, d.phone, d.license_no, d.status, d.created_at,
        (SELECT COUNT(*) FROM tasks t WHERE t.driver_id = d.id) AS task_total,
        (SELECT COUNT(*) FROM tasks t WHERE t.driver_id = d.id AND t.status = 'completed') AS task_completed
       FROM drivers d WHERE ${where.join(' AND ')} ORDER BY d.id ASC`,
      ...params,
    );
    ok(res, { total: list.length, list });
  }),
);

router.post(
  '/drivers',
  asyncHandler((req, res) => {
    const { name, phone, licenseNo, employeeNo, password, status } = req.body || {};
    if (!name || !phone || !licenseNo) throw new AppError('姓名、手机号、驾驶证号为必填项');
    if (!/^1\d{10}$/.test(String(phone))) throw new AppError('手机号格式不正确');
    if (db.get('SELECT id FROM drivers WHERE phone = ?', String(phone))) throw new AppError('该手机号已被使用', 409);
    let empNo = String(employeeNo || '').trim();
    if (!empNo) {
      const seq = db.get<{ c: number }>('SELECT COUNT(*) AS c FROM drivers')!.c + 1;
      empNo = `D${new Date().getFullYear()}${String(seq).padStart(3, '0')}`;
    }
    if (db.get('SELECT id FROM drivers WHERE employee_no = ?', empNo)) throw new AppError('工号已存在', 409);
    const r = db.run(
      `INSERT INTO drivers (employee_no, name, phone, password_hash, license_no, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      empNo,
      String(name).trim(),
      String(phone),
      bcrypt.hashSync(String(password || '123456'), 10),
      String(licenseNo),
      status === 'leave' ? 'leave' : 'active',
      new Date().toISOString(),
    );
    ok(res, db.get('SELECT id, employee_no, name, phone, license_no, status, created_at FROM drivers WHERE id = ?', r.id), '司机创建成功');
  }),
);

router.put(
  '/drivers/:id',
  asyncHandler((req, res) => {
    const id = Number(req.params.id);
    const driver = db.get<any>('SELECT * FROM drivers WHERE id = ?', id);
    if (!driver) throw new AppError('司机不存在', 404);
    const { name, phone, licenseNo, status, password } = req.body || {};
    if (phone && phone !== driver.phone && db.get('SELECT id FROM drivers WHERE phone = ? AND id <> ?', phone, id)) {
      throw new AppError('该手机号已被使用', 409);
    }
    db.run(
      `UPDATE drivers SET name = ?, phone = ?, license_no = ?, status = ?, password_hash = ? WHERE id = ?`,
      name || driver.name,
      phone || driver.phone,
      licenseNo || driver.license_no,
      status || driver.status,
      password ? bcrypt.hashSync(String(password), 10) : driver.password_hash,
      id,
    );
    ok(res, db.get('SELECT id, employee_no, name, phone, license_no, status, created_at FROM drivers WHERE id = ?', id), '司机信息已更新');
  }),
);

router.delete(
  '/drivers/:id',
  asyncHandler((req, res) => {
    const id = Number(req.params.id);
    const used = db.get<{ c: number }>('SELECT COUNT(*) AS c FROM tasks WHERE driver_id = ?', id)!.c;
    if (used > 0) throw new AppError('该司机已有历史任务，不能删除，可将其状态改为“请假”', 409);
    db.run('DELETE FROM drivers WHERE id = ?', id);
    ok(res, { id }, '司机已删除');
  }),
);

/* ------------------------------ 路线管理 ------------------------------ */

function normalizeWaypoints(input: any): { lng: number; lat: number }[] {
  if (!Array.isArray(input) || input.length < 2) throw new AppError('路线至少需要 2 个坐标点');
  return input.map((p: any) => {
    const lng = Number(Array.isArray(p) ? p[0] : p.lng);
    const lat = Number(Array.isArray(p) ? p[1] : p.lat);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) throw new AppError('路线坐标格式错误');
    return { lng, lat };
  });
}

router.get(
  '/routes',
  asyncHandler((_req, res) => {
    const list = db.all<any>(
      `SELECT r.*, (SELECT COUNT(*) FROM tasks t WHERE t.route_id = r.id) AS task_total FROM routes r ORDER BY r.id ASC`,
    );
    ok(res, {
      total: list.length,
      list: list.map((r) => ({ ...r, waypoints: JSON.parse(r.waypoints) })),
    });
  }),
);

router.post(
  '/routes',
  asyncHandler((req, res) => {
    const { name, description, waypoints, deviationThreshold, color } = req.body || {};
    if (!name) throw new AppError('路线名称为必填项');
    if (db.get('SELECT id FROM routes WHERE name = ?', name)) throw new AppError('路线名称已存在', 409);
    const pts = normalizeWaypoints(waypoints);
    const threshold = Math.min(1000, Math.max(30, Number(deviationThreshold || 120)));
    const r = db.run(
      `INSERT INTO routes (name, description, waypoints, deviation_threshold, color, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      name,
      description || null,
      JSON.stringify(pts),
      threshold,
      color || '#2563eb',
      new Date().toISOString(),
    );
    const row = db.get<any>('SELECT * FROM routes WHERE id = ?', r.id);
    ok(res, { ...row, waypoints: JSON.parse(row.waypoints) }, '路线创建成功');
  }),
);

router.put(
  '/routes/:id',
  asyncHandler((req, res) => {
    const id = Number(req.params.id);
    const route = db.get<any>('SELECT * FROM routes WHERE id = ?', id);
    if (!route) throw new AppError('路线不存在', 404);
    const { name, description, waypoints, deviationThreshold, color } = req.body || {};
    if (name && name !== route.name && db.get('SELECT id FROM routes WHERE name = ? AND id <> ?', name, id)) {
      throw new AppError('路线名称已存在', 409);
    }
    const pts = waypoints ? normalizeWaypoints(waypoints) : JSON.parse(route.waypoints);
    db.run(
      `UPDATE routes SET name = ?, description = ?, waypoints = ?, deviation_threshold = ?, color = ? WHERE id = ?`,
      name || route.name,
      description === undefined ? route.description : description,
      JSON.stringify(pts),
      Math.min(1000, Math.max(30, Number(deviationThreshold || route.deviation_threshold))),
      color || route.color,
      id,
    );
    const row = db.get<any>('SELECT * FROM routes WHERE id = ?', id);
    ok(res, { ...row, waypoints: JSON.parse(row.waypoints) }, '路线已更新');
  }),
);

router.delete(
  '/routes/:id',
  asyncHandler((req, res) => {
    const id = Number(req.params.id);
    const used = db.get<{ c: number }>('SELECT COUNT(*) AS c FROM tasks WHERE route_id = ?', id)!.c;
    if (used > 0) throw new AppError('该路线已被任务引用，不能删除', 409);
    db.run('DELETE FROM routes WHERE id = ?', id);
    ok(res, { id }, '路线已删除');
  }),
);

export default router;
