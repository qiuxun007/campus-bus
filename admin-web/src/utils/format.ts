import type { TaskStatus } from '@/types';

/** 统一用东八区显示，避免浏览器时区差异 */
function toLocal(iso: string | Date | null | undefined): Date | null {
  if (!iso) return null;
  const d = iso instanceof Date ? iso : new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 格式化：MM-DD HH:mm */
export function fmtShort(iso: string | null | undefined): string {
  const d = toLocal(iso);
  if (!d) return '—';
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 格式化：YYYY-MM-DD HH:mm */
export function fmtDateTime(iso: string | null | undefined): string {
  const d = toLocal(iso);
  if (!d) return '—';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 格式化：HH:mm */
export function fmtTime(iso: string | null | undefined): string {
  const d = toLocal(iso);
  if (!d) return '—';
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 相对时间：3 分钟前 */
export function fmtAgo(iso: string | Date | null | undefined): string {
  const d = toLocal(iso);
  if (!d) return '—';
  const diff = Date.now() - d.getTime();
  const abs = Math.abs(diff);
  const suffix = diff >= 0 ? '前' : '后';
  if (abs < 60 * 1000) return diff >= 0 ? '刚刚' : '即将';
  if (abs < 3600 * 1000) return `${Math.round(abs / 60000)} 分钟${suffix}`;
  if (abs < 24 * 3600 * 1000) return `${Math.round(abs / 3600000)} 小时${suffix}`;
  return `${Math.round(abs / 86400000)} 天${suffix}`;
}

/** 将 Date 转成 <input type="datetime-local"> 需要的字符串 */
export function toInputDateTime(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 由 datetime-local 字符串（视为本地时间）得到 ISO 字符串 */
export function inputToIso(v: string): string {
  return v ? new Date(v).toISOString() : '';
}

export interface StatusMeta {
  label: string;
  badge: string;
  dot: string;
  chart: string;
}

export const STATUS_META: Record<TaskStatus, StatusMeta> = {
  pending: { label: '待分派', badge: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200', dot: 'bg-slate-400', chart: '#94a3b8' },
  assigned: { label: '已分派', badge: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200', dot: 'bg-sky-500', chart: '#0ea5e9' },
  verified: { label: '已认定', badge: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200', dot: 'bg-violet-500', chart: '#8b5cf6' },
  running: { label: '执行中', badge: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200', dot: 'bg-amber-500', chart: '#f59e0b' },
  completed: { label: '已完成', badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', dot: 'bg-emerald-500', chart: '#10b981' },
  cancelled: { label: '已取消', badge: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200', dot: 'bg-rose-400', chart: '#fb7185' },
};

export const BUS_STATUS: Record<string, { label: string; badge: string }> = {
  idle: { label: '空闲', badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' },
  running: { label: '运行中', badge: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' },
  maintenance: { label: '维修中', badge: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200' },
};

export const DRIVER_STATUS: Record<string, { label: string; badge: string }> = {
  active: { label: '在岗', badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' },
  leave: { label: '请假', badge: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200' },
};

/** 车牌脱敏显示（用于列表中的轻微隐私保护，鼠标悬浮显示完整值） */
export function maskPhone(phone: string): string {
  return phone ? phone.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2') : '—';
}
