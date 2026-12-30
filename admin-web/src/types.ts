/** 与后端接口对应的数据类型 */
export interface UserInfo {
  id: number;
  name: string;
  username: string;
  role: 'admin' | 'driver';
  roleText: string;
  employeeNo?: string;
}

export interface Bus {
  id: number;
  plate_no: string;
  model: string;
  seats: number;
  qr_code: string;
  status: 'idle' | 'running' | 'maintenance';
  remark: string | null;
  created_at: string;
  task_total?: number;
  task_active?: number;
}

export interface Driver {
  id: number;
  employee_no: string;
  name: string;
  phone: string;
  license_no: string;
  status: 'active' | 'leave';
  created_at: string;
  task_total?: number;
  task_completed?: number;
}

export interface LngLat {
  lng: number;
  lat: number;
}

export interface RouteItem {
  id: number;
  name: string;
  description: string | null;
  waypoints: LngLat[];
  deviation_threshold: number;
  color: string;
  created_at: string;
  task_total?: number;
}

export type TaskStatus = 'pending' | 'assigned' | 'verified' | 'running' | 'completed' | 'cancelled';

export interface Task {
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
  status_text: string;
  signature: string | null;
  sign_time: string | null;
  assigned_at: string | null;
  verified_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  deviation_count: number;
  remark: string | null;
  created_at: string;
  plate_no: string;
  bus_model: string;
  route_name: string;
  route_color: string;
  deviation_threshold: number;
  waypoints: LngLat[];
  driver_name: string | null;
  driver_phone: string | null;
}

export interface TrackPoint {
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

export interface Alarm {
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
  task_no?: string;
  title?: string;
  plate_no?: string;
  route_name?: string;
  driver_name?: string | null;
}

export interface TaskDetail extends Task {
  points: TrackPoint[];
  alarms: Alarm[];
}

export interface Paged<T> {
  total: number;
  page: number;
  pageSize: number;
  list: T[];
}

export interface Overview {
  today: string;
  todayTotal: number;
  todayCompleted: number;
  todayRunning: number;
  todayPending: number;
  totalTasks: number;
  completedAll: number;
  completionRate: number;
  busTotal: number;
  busRunning: number;
  driverTotal: number;
  driverActive: number;
  alarmUnhandled: number;
  alarmToday: number;
  distribution: { status: TaskStatus; label: string; count: number }[];
  trend: { date: string; total: number; completed: number; cancelled: number }[];
  driverRank: { id: number; name: string; employee_no: string; total: number; completed: number; deviations: number }[];
  routeUsage: { id: number; name: string; color: string; total: number; completed: number }[];
}
