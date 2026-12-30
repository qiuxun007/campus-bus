<script setup lang="ts">
import L from 'leaflet';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

export interface MapRoute {
  id?: string | number;
  name?: string;
  color?: string;
  waypoints: { lng: number; lat: number }[];
  weight?: number;
  dashed?: boolean;
}
export interface MapPoint {
  lng: number;
  lat: number;
  deviation?: number | boolean;
  label?: string;
}
export interface MapAlarm {
  lng: number;
  lat: number;
  message?: string;
}

/**
 * 通用地图组件（Leaflet + 高德瓦片）：
 * 支持多条路线折线、行驶轨迹、车辆定位、偏离告警点，以及路线编辑时的地图点选。
 */
const props = withDefaults(
  defineProps<{
    routes?: MapRoute[];
    track?: MapPoint[];
    marker?: { lng: number; lat: number; label?: string; color?: string } | null;
    alarms?: MapAlarm[];
    numbered?: boolean;
    editable?: boolean;
    center?: [number, number];
    zoom?: number;
    fitKey?: string | number;
    /** 仅按指定路线自适应视野（路线管理选中某条路线时使用） */
    focusRouteId?: string | number | null;
  }>(),
  {
    routes: () => [],
    track: () => [],
    marker: null,
    alarms: () => [],
    numbered: false,
    editable: false,
    center: () => [30.5145, 114.4215],
    zoom: 14,
    focusRouteId: null,
  },
);

const emit = defineEmits<{ (e: 'click', p: { lng: number; lat: number }): void }>();

const el = ref<HTMLDivElement>();
let map: L.Map | null = null;
let routeLayer: L.LayerGroup;
let trackLayer: L.LayerGroup;
let markerLayer: L.LayerGroup;

const trackPoints = computed(() => props.track.map((p) => [p.lat, p.lng] as [number, number]));

function tileUrl(): string {
  return 'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}';
}

function drawRoutes() {
  if (!map) return;
  routeLayer.clearLayers();
  for (const r of props.routes) {
    if (!r.waypoints || r.waypoints.length < 2) continue;
    const color = r.color || '#2563eb';
    const latlngs = r.waypoints.map((p) => [p.lat, p.lng] as [number, number]);
    // 白色描边让路线在底图上更清晰
    L.polyline(latlngs, { color: '#ffffff', weight: (r.weight || 5) + 5, opacity: 0.9, lineJoin: 'round' }).addTo(routeLayer);
    const line = L.polyline(latlngs, {
      color,
      weight: r.weight || 5,
      opacity: 0.95,
      lineJoin: 'round',
      dashArray: r.dashed ? '8 8' : undefined,
    }).addTo(routeLayer);
    if (r.name) line.bindTooltip(r.name, { className: 'map-tip', sticky: true });
    if (props.numbered) {
      r.waypoints.forEach((p, i) => {
        const size = i === 0 ? 26 : i === r.waypoints.length - 1 ? 26 : 20;
        const icon = L.divIcon({
          className: '',
          html: `<div class="map-pin" style="width:${size}px;height:${size}px;background:${color};font-size:${i === 0 || i === r.waypoints.length - 1 ? 10 : 11}px">${i === 0 ? '起' : i === r.waypoints.length - 1 ? '终' : i + 1}</div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });
        L.marker([p.lat, p.lng], { icon, interactive: false }).addTo(routeLayer);
      });
    }
  }
}

function drawTrack() {
  if (!map) return;
  trackLayer.clearLayers();
  const pts = props.track;
  if (!pts.length) return;
  const latlngs = pts.map((p) => [p.lat, p.lng] as [number, number]);
  if (latlngs.length > 1) {
    L.polyline(latlngs, { color: '#ffffff', weight: 9, opacity: 0.85 }).addTo(trackLayer);
    L.polyline(latlngs, { color: '#f59e0b', weight: 4, opacity: 1 }).addTo(trackLayer);
  }
  pts.forEach((p, i) => {
    if (p.deviation) {
      L.circleMarker([p.lat, p.lng], {
        radius: 5,
        color: '#fff',
        weight: 2,
        fillColor: '#ef4444',
        fillOpacity: 1,
      })
        .bindTooltip(`偏离点 ${i + 1}${p.label ? '：' + p.label : ''}`, { className: 'map-tip' })
        .addTo(trackLayer);
    } else if (i === 0) {
      L.circleMarker([p.lat, p.lng], { radius: 4, color: '#fff', weight: 2, fillColor: '#f59e0b', fillOpacity: 1 })
        .bindTooltip('起点', { className: 'map-tip' })
        .addTo(trackLayer);
    }
  });
}

function drawMarkers() {
  if (!map) return;
  markerLayer.clearLayers();
  if (props.marker) {
    const { lng, lat, label, color } = props.marker;
    const icon = L.divIcon({
      className: '',
      html: `<div style="position:relative;width:36px;height:36px">
               <div style="position:absolute;inset:0;border-radius:999px;background:${color || '#2563eb'}33;animation:pulse 1.8s infinite"></div>
               <div class="map-pin" style="position:absolute;left:3px;top:3px;width:30px;height:30px;background:${color || '#2563eb'};font-size:13px">车</div>
             </div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });
    L.marker([lat, lng], { icon, zIndexOffset: 800 }).bindTooltip(label || '当前车辆位置', { className: 'map-tip', offset: [0, -14] }).addTo(markerLayer);
  }
  for (const a of props.alarms) {
    const icon = L.divIcon({
      className: '',
      html: `<div class="map-pulse"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    L.marker([a.lat, a.lng], { icon, zIndexOffset: 600 }).bindTooltip(a.message || '路线偏离告警', { className: 'map-tip' }).addTo(markerLayer);
  }
}

function allLatLngs(): [number, number][] {
  const list: [number, number][] = [];
  const targets = props.focusRouteId !== null && props.focusRouteId !== undefined
    ? props.routes.filter((r) => r.id === props.focusRouteId)
    : props.routes;
  targets.forEach((r) => r.waypoints.forEach((p) => list.push([p.lat, p.lng])));
  if (props.focusRouteId !== null && props.focusRouteId !== undefined && list.length) return list;
  props.track.forEach((p) => list.push([p.lat, p.lng]));
  if (props.marker) list.push([props.marker.lat, props.marker.lng]);
  props.alarms.forEach((a) => list.push([a.lat, a.lng]));
  return list;
}

/** 自适应视野：让所有路线/轨迹点落在可视区域内 */
function fitAll() {
  if (!map) return;
  const pts = allLatLngs();
  if (!pts.length) {
    map.setView(props.center, props.zoom, { animate: false });
    return;
  }
  const bounds = L.latLngBounds(pts);
  if (bounds.isValid()) map.fitBounds(bounds.pad(0.16), { animate: false, maxZoom: 16 });
}

defineExpose({ fitAll });

onMounted(() => {
  if (!el.value) return;
  map = L.map(el.value, {
    center: props.center,
    zoom: props.zoom,
    zoomControl: false,
    attributionControl: true,
    preferCanvas: true,
  });
  L.tileLayer(tileUrl(), {
    subdomains: '1234',
    maxZoom: 18,
    minZoom: 3,
    attribution: '© 高德地图',
  }).addTo(map);
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  routeLayer = L.layerGroup().addTo(map);
  trackLayer = L.layerGroup().addTo(map);
  markerLayer = L.layerGroup().addTo(map);
  handleResize = () => map?.invalidateSize();
  window.addEventListener('resize', handleResize);
  map.on('click', (e: L.LeafletMouseEvent) => {
    if (props.editable) emit('click', { lng: Number(e.latlng.lng.toFixed(6)), lat: Number(e.latlng.lat.toFixed(6)) });
  });
  if (props.editable) map.getContainer().classList.add('cursor-crosshair');
  drawRoutes();
  drawTrack();
  drawMarkers();
  nextTick(() => {
    map?.invalidateSize();
    fitAll();
  });
});

watch(() => [props.routes, props.track, props.marker, props.alarms], () => {
  drawRoutes();
  drawTrack();
  drawMarkers();
}, { deep: true });

watch(() => props.fitKey, () => nextTick(() => {
  map?.invalidateSize();
  fitAll();
}));

watch(() => props.numbered, drawRoutes);

let handleResize: (() => void) | null = null;

onBeforeUnmount(() => {
  if (handleResize) window.removeEventListener('resize', handleResize);
  map?.remove();
  map = null;
});
</script>

<template>
  <div class="relative h-full w-full overflow-hidden">
    <div ref="el" class="h-full w-full"></div>
  </div>
</template>
