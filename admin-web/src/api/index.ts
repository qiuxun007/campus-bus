import type { Alarm, Bus, Driver, Overview, Paged, RouteItem, Task, TaskDetail, UserInfo } from '@/types';
import { http } from './http';

/** 由于响应拦截器已解包，这里重新声明返回类型 */
const get = <T>(url: string, params?: Record<string, any>) => http.get(url, { params }) as unknown as Promise<T>;
const post = <T>(url: string, data?: any) => http.post(url, data) as unknown as Promise<T>;
const put = <T>(url: string, data?: any) => http.put(url, data) as unknown as Promise<T>;
const del = <T>(url: string) => http.delete(url) as unknown as Promise<T>;

export interface LoginResult {
  token: string;
  user: UserInfo;
}

export const authApi = {
  login: (body: { username: string; password: string; role?: string }) => post<LoginResult>('/auth/login', body),
  me: () => get<UserInfo>('/auth/me'),
};

export const busApi = {
  list: (params?: { keyword?: string; status?: string }) => get<{ total: number; list: Bus[] }>('/buses', params),
  create: (body: { plateNo: string; model: string; seats: number; status?: string; remark?: string }) => post<Bus>('/buses', body),
  update: (id: number, body: { plateNo?: string; model?: string; seats?: number; status?: string; remark?: string }) => put<Bus>(`/buses/${id}`, body),
  remove: (id: number) => del(`/buses/${id}`),
  qrcode: (id: number) => get<{ plateNo: string; qrContent: string; dataUrl: string }>(`/buses/${id}/qrcode`),
};

export const driverApi = {
  list: (params?: { keyword?: string; status?: string }) => get<{ total: number; list: Driver[] }>('/drivers', params),
  create: (body: { name: string; phone: string; licenseNo: string; employeeNo?: string; password?: string; status?: string }) => post<Driver>('/drivers', body),
  update: (id: number, body: { name?: string; phone?: string; licenseNo?: string; status?: string; password?: string }) => put<Driver>(`/drivers/${id}`, body),
  remove: (id: number) => del(`/drivers/${id}`),
};

export const routeApi = {
  list: () => get<{ total: number; list: RouteItem[] }>('/routes'),
  create: (body: Partial<RouteItem>) => post<RouteItem>('/routes', body),
  update: (id: number, body: Partial<RouteItem>) => put<RouteItem>(`/routes/${id}`, body),
  remove: (id: number) => del(`/routes/${id}`),
};

export interface TaskQuery {
  status?: string;
  busId?: string | number;
  driverId?: string | number;
  routeId?: string | number;
  date?: string;
  keyword?: string;
  page?: number;
  pageSize?: number;
}

export const taskApi = {
  list: (params?: TaskQuery) => get<Paged<Task>>('/tasks', params),
  detail: (id: number) => get<TaskDetail>(`/tasks/${id}`),
  create: (body: Record<string, any>) => post<Task>('/tasks', body),
  assign: (id: number, body: { driverId: number; busId?: number }) => post<Task>(`/tasks/${id}/assign`, body),
  cancel: (id: number, reason?: string) => post<Task>(`/tasks/${id}/cancel`, { reason }),
  remove: (id: number) => del(`/tasks/${id}`),
};

export const statsApi = {
  overview: () => get<Overview>('/stats/overview'),
};

export const alarmApi = {
  list: (params?: { handled?: string; page?: number; pageSize?: number }) => get<Paged<Alarm>>('/alarms', params),
  handle: (id: number, handled = true) => post<Alarm>(`/alarms/${id}/handle`, { handled }),
};

export interface AgentReply {
  answer: string;
  mode: 'llm' | 'local';
  toolTrace: { name: string; args: Record<string, any>; summary: string }[];
}

export const agentApi = {
  chat: (question: string) => post<AgentReply>('/agent/chat', { question }),
  logs: () => get<{ total: number; list: any[]; today: string }>('/agent/logs'),
};
