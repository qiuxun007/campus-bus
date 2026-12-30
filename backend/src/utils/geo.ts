/** 地理计算工具：球面距离、点到折线距离、沿线插值 */

export interface LngLat {
  lng: number;
  lat: number;
}

const EARTH_RADIUS = 6371008.8;
const RAD = Math.PI / 180;

/** 两点球面距离（米） */
export function haversine(a: LngLat, b: LngLat): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(s)));
}

/**
 * 点 p 到线段 ab 的最短距离（米）。
 * 先把经纬度按 p 所在纬度投影到局部平面，再用向量投影计算垂足。
 */
export function pointToSegment(p: LngLat, a: LngLat, b: LngLat): number {
  const latRad = p.lat * RAD;
  const mPerLng = 111320 * Math.cos(latRad);
  const mPerLat = 110540;
  const ax = (a.lng - p.lng) * mPerLng;
  const ay = (a.lat - p.lat) * mPerLat;
  const bx = (b.lng - p.lng) * mPerLng;
  const by = (b.lat - p.lat) * mPerLat;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : -(ax * dx + ay * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.sqrt(cx * cx + cy * cy);
}

/** 点到折线（路线）的最短距离（米） */
export function distanceToPolyline(p: LngLat, polyline: LngLat[]): number {
  if (polyline.length === 0) return Number.POSITIVE_INFINITY;
  if (polyline.length === 1) return haversine(p, polyline[0]);
  let min = Number.POSITIVE_INFINITY;
  for (let i = 0; i < polyline.length - 1; i++) {
    const d = pointToSegment(p, polyline[i], polyline[i + 1]);
    if (d < min) min = d;
  }
  return min;
}

/** 折线总长度（米） */
export function polylineLength(polyline: LngLat[]): number {
  let total = 0;
  for (let i = 0; i < polyline.length - 1; i++) total += haversine(polyline[i], polyline[i + 1]);
  return total;
}

/**
 * 沿折线按行进距离 s（米）插值取点，并返回该处朝向（度）。
 * 用于演示/模拟车辆轨迹。
 */
export function interpolateAlong(polyline: LngLat[], s: number): { lng: number; lat: number; bearing: number } {
  let remain = Math.max(0, s);
  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    const segLen = haversine(a, b);
    if (remain <= segLen || i === polyline.length - 2) {
      const t = segLen === 0 ? 0 : Math.min(1, remain / segLen);
      return {
        lng: a.lng + (b.lng - a.lng) * t,
        lat: a.lat + (b.lat - a.lat) * t,
        bearing: bearingBetween(a, b),
      };
    }
    remain -= segLen;
  }
  const last = polyline[polyline.length - 1];
  return { lng: last.lng, lat: last.lat, bearing: 0 };
}

/** 由 a 指向 b 的方位角（度，0 为正北，顺时针） */
export function bearingBetween(a: LngLat, b: LngLat): number {
  const y = Math.sin((b.lng - a.lng) * RAD) * Math.cos(b.lat * RAD);
  const x =
    Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) -
    Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lng - a.lng) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

/**
 * 在折线某点处做垂直偏移（米），正值为行进方向右侧。
 * 用于模拟车辆偏离路线的场景。
 */
export function offsetPoint(a: LngLat, b: LngLat, meters: number): LngLat {
  const mx = (b.lng - a.lng) * 111320 * Math.cos(a.lat * RAD);
  const my = (b.lat - a.lat) * 110540;
  const len = Math.hypot(mx, my) || 1;
  // 行进方向的右侧法向量： (my, -mx) / len
  const nx = my / len;
  const ny = -mx / len;
  return {
    lng: a.lng + (nx * meters) / (111320 * Math.cos(a.lat * RAD)),
    lat: a.lat + (ny * meters) / 110540,
  };
}
