/** 全局类型定义 */

export type Role = 'admin' | 'driver';

export interface JwtPayload {
  uid: number;
  role: Role;
  name: string;
}

/** 任务状态机 */
export type TaskStatus =
  | 'pending' // 待分派
  | 'assigned' // 已分派
  | 'verified' // 已认定（司机扫码）
  | 'running' // 执行中
  | 'completed' // 已完成
  | 'cancelled'; // 已取消

export const TASK_STATUS_TEXT: Record<TaskStatus, string> = {
  pending: '待分派',
  assigned: '已分派',
  verified: '已认定',
  running: '执行中',
  completed: '已完成',
  cancelled: '已取消',
};

export interface BusRow {
  id: number;
  plate_no: string;
  model: string;
  seats: number;
  qr_code: string;
  status: 'idle' | 'running' | 'maintenance';
  remark: string | null;
  created_at: string;
}

export interface DriverRow {
  id: number;
  employee_no: string;
  name: string;
  phone: string;
  password_hash: string;
  license_no: string;
  status: 'active' | 'leave';
  created_at: string;
}

export interface RouteRow {
  id: number;
  name: string;
  description: string | null;
  /** JSON: [[lng, lat], ...] */
  waypoints: string;
  deviation_threshold: number;
  color: string;
  created_at: string;
}

export interface TaskRow {
  id: number;
  task_no: string;
  title: string;
  direction: string;
  bus_id: number;
  driver_id: number | null;
  route_id: number;
  start_time: string;
  end_time: string;
  status: TaskStatus;
  signature: string | null;
  sign_time: string | null;
  assigned_at: string | null;
  verified_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  deviation_count: number;
  remark: string | null;
  created_at: string;
}

export interface TrackPointRow {
  id: number;
  task_id: number;
  lng: number;
  lat: number;
  speed: number;
  accuracy: number;
  deviation: number;
  distance: number;
  recorded_at: string;
}

export interface AlarmRow {
  id: number;
  task_id: number;
  type: string;
  level: string;
  message: string;
  lng: number;
  lat: number;
  distance: number;
  handled: number;
  handled_at: string | null;
  created_at: string;
}

export const BUS_STATUS_TEXT = { idle: '空闲', running: '运行中', maintenance: '维修中' } as const;
export const DRIVER_STATUS_TEXT = { active: '在岗', leave: '请假' } as const;
