<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { alarmApi, busApi, driverApi, taskApi } from '@/api';
import BaseModal from '@/components/BaseModal.vue';
import MapView from '@/components/MapView.vue';
import SvgIcon from '@/components/SvgIcon.vue';
import { useToastStore } from '@/stores/toast';
import type { Bus, Driver, TaskDetail } from '@/types';
import { fmtAgo, fmtDateTime, fmtShort, STATUS_META } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const id = computed(() => Number(route.params.id));
const detail = ref<TaskDetail | null>(null);
const loading = ref(true);
const autoRefresh = ref(true);
const lastRefresh = ref(new Date());
let timer: number | undefined;

const mapRef = ref<InstanceType<typeof MapView>>();

async function load(silent = false) {
  if (!silent) loading.value = true;
  try {
    detail.value = await taskApi.detail(id.value);
    lastRefresh.value = new Date();
  } catch (e: any) {
    toast.error(e?.message || '加载任务详情失败');
  } finally {
    loading.value = false;
  }
}

watch(id, () => load());

onMounted(() => {
  load();
  timer = window.setInterval(() => {
    if (autoRefresh.value && detail.value && ['running', 'verified', 'assigned'].includes(detail.value.status)) load(true);
  }, 5000);
});
onBeforeUnmount(() => window.clearInterval(timer));

const mapRoutes = computed(() => {
  const t = detail.value;
  if (!t) return [];
  return [{ id: t.route_id, name: t.route_name, color: t.route_color || '#2563eb', waypoints: t.waypoints, weight: 5 }];
});
const mapTrack = computed(() => (detail.value?.points || []).map((p) => ({ lng: p.lng, lat: p.lat, deviation: !!p.deviation, label: `距路线 ${p.distance} 米` })));
const mapMarker = computed(() => {
  const pts = detail.value?.points || [];
  if (!pts.length) return null;
  const last = pts[pts.length - 1];
  return { lng: last.lng, lat: last.lat, label: `最后定位 ${fmtShort(last.recorded_at)}`, color: detail.value?.status === 'running' ? '#f59e0b' : '#2563eb' };
});
const mapAlarms = computed(() => (detail.value?.alarms || []).map((a) => ({ lng: a.lng, lat: a.lat, message: `${fmtShort(a.created_at)} ${a.message}` })));
const latestPoint = computed(() => {
  const pts = detail.value?.points || [];
  return pts.length ? pts[pts.length - 1] : null;
});
const offRoutePoints = computed(() => (detail.value?.points || []).filter((p) => p.deviation).length);

const steps = computed(() => {
  const t = detail.value;
  if (!t) return [];
  return [
    { label: '任务创建', time: t.created_at, icon: 'tasks' },
    { label: '分派司机', time: t.assigned_at, icon: 'users' },
    { label: '扫码认定', time: t.verified_at, icon: 'qr' },
    { label: '开始执行', time: t.started_at, icon: 'play' },
    { label: t.status === 'cancelled' ? '任务取消' : '签名结束', time: t.finished_at, icon: 'sign' },
  ];
});

/* 分派 */
const showAssign = ref(false);
const buses = ref<Bus[]>([]);
const drivers = ref<Driver[]>([]);
const assignForm = ref({ driverId: '' as any, busId: '' as any });
async function openAssign() {
  try {
    const [b, d] = await Promise.all([busApi.list(), driverApi.list({ status: 'active' })]);
    buses.value = b.list;
    drivers.value = d.list;
    assignForm.value = { driverId: detail.value?.driver_id || '', busId: detail.value?.bus_id || '' };
    showAssign.value = true;
  } catch (e: any) {
    toast.error(e?.message || '加载司机列表失败');
  }
}
async function submitAssign() {
  if (!detail.value) return;
  if (!assignForm.value.driverId) return toast.error('请选择司机');
  try {
    await taskApi.assign(detail.value.id, { driverId: Number(assignForm.value.driverId), busId: Number(assignForm.value.busId) });
    toast.success('任务分派成功');
    showAssign.value = false;
    load(true);
  } catch (e: any) {
    toast.error(e?.message || '分派失败');
  }
}

/** 在地图上定位某条告警 */
function focusAlarm(a: { lng: number; lat: number }) {
  // 直接滚动到地图并用提示框展示，简化处理：重新触发视野聚焦
  mapRef.value?.fitAll();
  toast.info(`告警位置：${a.lng.toFixed(5)}, ${a.lat.toFixed(5)}`);
}

async function handleAlarm(aid: number) {
  try {
    await alarmApi.handle(aid, true);
    toast.success('告警已标记为已处理');
    load(true);
  } catch (e: any) {
    toast.error(e?.message || '操作失败');
  }
}
</script>

<template>
  <div class="space-y-4">
    <!-- 顶部信息条 -->
    <div class="card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div class="flex items-center gap-3">
        <button class="btn-ghost !px-2.5" @click="router.push('/tasks')"><SvgIcon name="back" :size="17" /></button>
        <div v-if="detail">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-[17px] font-semibold text-ink-800">{{ detail.title }}</h2>
            <span class="tag" :class="STATUS_META[detail.status].badge">
              <span class="h-1.5 w-1.5 rounded-full" :class="STATUS_META[detail.status].dot"></span>{{ detail.status_text }}
            </span>
            <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-ink-500">{{ detail.direction }}</span>
          </div>
          <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-400">
            <span class="font-mono">{{ detail.task_no }}</span>
            <span>{{ fmtDateTime(detail.start_time) }} 至 {{ fmtDateTime(detail.end_time) }}</span>
          </div>
        </div>
        <div v-else class="h-10 w-72 animate-pulse rounded-lg bg-slate-100"></div>
      </div>
      <div class="flex items-center gap-2">
        <span v-if="detail && ['running', 'verified', 'assigned'].includes(detail.status)" class="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-700 ring-1 ring-emerald-100">
          <span class="relative flex h-1.5 w-1.5"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500"></span><span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500"></span></span>
          实时刷新 · {{ fmtAgo(lastRefresh) }}更新
        </span>
        <button v-if="detail && ['pending', 'assigned'].includes(detail.status)" class="btn-primary" @click="openAssign">
          <SvgIcon name="users" :size="15" /> {{ detail.driver_id ? '改派司机' : '分派司机' }}
        </button>
        <button class="btn-ghost" @click="load(true)"><SvgIcon name="refresh" :size="15" /> 刷新</button>
      </div>
    </div>

    <div v-if="detail" class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <!-- 地图：高度随右侧信息栏自适应 -->
      <div class="card relative min-h-[620px] overflow-hidden">
        <div class="absolute inset-0">
          <MapView ref="mapRef" :routes="mapRoutes" :track="mapTrack" :marker="mapMarker" :alarms="mapAlarms" :fit-key="detail.id + ':' + detail.status" />
        </div>
        <!-- 图例 -->
        <div class="pointer-events-none absolute left-4 top-4 z-[900] rounded-xl bg-white/95 px-3.5 py-3 text-xs shadow-card backdrop-blur">
          <div class="mb-2 text-[11px] font-semibold tracking-wide text-ink-400">地图图例</div>
          <div class="space-y-2 text-ink-600">
            <div class="flex items-center gap-2"><span class="h-1 w-5 rounded-full" :style="{ background: detail.route_color }"></span>规划路线（{{ detail.route_name }}）</div>
            <div class="flex items-center gap-2"><span class="h-1 w-5 rounded-full bg-amber-500"></span>实际行驶轨迹</div>
            <div class="flex items-center gap-2"><span class="h-2 w-2 rounded-full bg-rose-500 ring-2 ring-rose-200"></span>路线偏离告警点</div>
            <div class="flex items-center gap-2"><span class="h-3 w-3 rounded-full border-2 border-white bg-brand-600 shadow"></span>车辆最后定位</div>
          </div>
        </div>
        <!-- 悬浮信息 -->
        <div class="pointer-events-none absolute bottom-4 left-4 right-4 z-[900] flex flex-wrap gap-2">
          <div class="rounded-xl bg-ink-900/85 px-3.5 py-2 text-xs text-white shadow-pop backdrop-blur">
            <span class="text-slate-300">轨迹点</span>
            <span class="mx-1.5 font-semibold tabular-nums text-white">{{ detail.points.length }}</span>
            <span class="text-slate-300">· 偏离点</span>
            <span class="mx-1.5 font-semibold tabular-nums" :class="offRoutePoints ? 'text-rose-300' : 'text-emerald-300'">{{ offRoutePoints }}</span>
            <span class="text-slate-300">· 偏离阈值</span>
            <span class="mx-1.5 font-semibold tabular-nums text-white">{{ detail.deviation_threshold }} 米</span>
          </div>
          <div v-if="latestPoint" class="rounded-xl bg-ink-900/85 px-3.5 py-2 text-xs text-white shadow-pop backdrop-blur">
            最后定位 <span class="mx-1 font-semibold">{{ fmtShort(latestPoint.recorded_at) }}</span> · 距路线
            <span class="mx-1 font-semibold tabular-nums" :class="latestPoint.distance > detail.deviation_threshold ? 'text-rose-300' : 'text-emerald-300'">{{ latestPoint.distance }}m</span>
          </div>
        </div>
      </div>

      <!-- 右侧信息 -->
      <div class="space-y-4">
        <!-- 任务信息 -->
        <div class="card p-5">
          <h3 class="mb-4 text-[15px] font-semibold text-ink-800">任务信息</h3>
          <dl class="space-y-3 text-[13px]">
            <div class="flex items-center justify-between">
              <dt class="text-ink-400">接送校车</dt>
              <dd class="font-medium text-ink-700">{{ detail.plate_no }}<span class="ml-1 text-xs text-ink-400">{{ detail.bus_model }}</span></dd>
            </div>
            <div class="flex items-center justify-between">
              <dt class="text-ink-400">负责司机</dt>
              <dd class="font-medium text-ink-700">
                <template v-if="detail.driver_name">{{ detail.driver_name }}<span class="ml-1 text-xs text-ink-400">{{ detail.driver_phone }}</span></template>
                <span v-else class="text-amber-600">未分派</span>
              </dd>
            </div>
            <div class="flex items-center justify-between">
              <dt class="text-ink-400">运行路线</dt>
              <dd class="flex max-w-[220px] items-center gap-1.5 font-medium text-ink-700">
                <span class="h-2 w-2 shrink-0 rounded-full" :style="{ background: detail.route_color }"></span>
                <span class="truncate">{{ detail.route_name }}</span>
              </dd>
            </div>
            <div class="flex items-center justify-between">
              <dt class="text-ink-400">偏离判定阈值</dt>
              <dd class="font-medium text-ink-700">{{ detail.deviation_threshold }} 米</dd>
            </div>
            <div v-if="detail.remark" class="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-ink-500">备注：{{ detail.remark }}</div>
          </dl>
        </div>

        <!-- 任务进度 -->
        <div class="card p-5">
          <h3 class="mb-4 text-[15px] font-semibold text-ink-800">任务进度</h3>
          <ol class="relative space-y-4">
            <div class="absolute left-[11px] top-2 bottom-2 w-px bg-slate-200"></div>
            <li v-for="(s, i) in steps" :key="i" class="relative flex items-start gap-3">
              <div
                class="z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-4 ring-white"
                :class="s.time ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-400'"
              >
                <SvgIcon :name="s.icon" :size="13" />
              </div>
              <div class="flex-1 leading-tight">
                <div class="flex items-center justify-between">
                  <span class="text-[13px]" :class="s.time ? 'font-medium text-ink-700' : 'text-ink-400'">{{ s.label }}</span>
                  <span class="text-[11px] tabular-nums" :class="s.time ? 'text-ink-500' : 'text-slate-300'">{{ s.time ? fmtShort(s.time) : '待完成' }}</span>
                </div>
              </div>
            </li>
          </ol>
        </div>

        <!-- 告警记录 -->
        <div class="card p-5">
          <div class="mb-3 flex items-center justify-between">
            <h3 class="text-[15px] font-semibold text-ink-800">路线偏离告警</h3>
            <span class="tag" :class="detail.alarms.length ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-100' : 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100'">
              {{ detail.alarms.length }} 条
            </span>
          </div>
          <div v-if="!detail.alarms.length" class="rounded-xl bg-slate-50 py-5 text-center text-xs text-ink-400">
            <SvgIcon name="shield" :size="20" class="mx-auto mb-1.5 text-emerald-500" />
            行驶全程未发生路线偏离
          </div>
          <div v-else class="space-y-2.5">
            <div
              v-for="a in detail.alarms"
              :key="a.id"
              class="cursor-pointer rounded-xl border px-3.5 py-3 transition hover:shadow-sm"
              :class="a.handled ? 'border-slate-200 bg-slate-50/60' : 'border-rose-200 bg-rose-50/60'"
              @click="focusAlarm(a)"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="text-[12.5px] leading-relaxed" :class="a.handled ? 'text-ink-500' : 'text-rose-700'">
                  <SvgIcon name="alarm" :size="13" class="mr-1 inline align-[-2px]" />{{ a.message }}
                </div>
                <span class="tag shrink-0" :class="a.handled ? 'bg-slate-200 text-slate-600' : 'bg-rose-500 text-white'">{{ a.handled ? '已处理' : '未处理' }}</span>
              </div>
              <div class="mt-1.5 flex items-center justify-between text-[11px] text-ink-400">
                <span>{{ fmtShort(a.created_at) }}（{{ fmtAgo(a.created_at) }}）</span>
                <button v-if="!a.handled" class="font-medium text-rose-600 hover:underline" @click.stop="handleAlarm(a.id)">标记已处理</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 手写签名 -->
        <div class="card p-5">
          <div class="mb-3 flex items-center justify-between">
            <h3 class="text-[15px] font-semibold text-ink-800">司机手写签名</h3>
            <span v-if="detail.signature" class="tag bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">已签名</span>
            <span v-else class="tag bg-slate-100 text-slate-500">待签名</span>
          </div>
          <div v-if="detail.signature" class="rounded-xl border border-slate-200 bg-[repeating-linear-gradient(0deg,#fff,#fff_27px,#f1f5f9_28px)] p-2">
            <img :src="detail.signature" alt="司机手写签名" class="h-[110px] w-full object-contain" />
            <div class="mt-1 flex items-center justify-between px-1 pb-1 text-[11px] text-ink-400">
              <span>签署人：{{ detail.driver_name }}</span>
              <span>{{ fmtDateTime(detail.sign_time) }}</span>
            </div>
          </div>
          <div v-else class="flex h-[112px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 text-xs text-ink-400">
            <SvgIcon name="sign" :size="26" />
            任务结束前需由司机在移动端手写签名
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="loading" class="card flex h-[420px] items-center justify-center text-sm text-ink-400">
      <span class="mr-2 inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600"></span>正在加载任务跟踪数据…
    </div>

    <!-- 分派弹窗 -->
    <BaseModal v-model="showAssign" title="分派接送任务" :subtitle="detail ? `${detail.task_no} · ${detail.title}` : ''" width="500px">
      <div class="space-y-4">
        <div>
          <label class="label">选择校车</label>
          <select v-model="assignForm.busId" class="input">
            <option v-for="b in buses" :key="b.id" :value="b.id">{{ b.plate_no }} · {{ b.model }}（{{ b.seats }}座）</option>
          </select>
        </div>
        <div>
          <label class="label">选择司机 <span class="text-rose-500">*</span></label>
          <select v-model="assignForm.driverId" class="input">
            <option value="">请选择在岗司机</option>
            <option v-for="d in drivers" :key="d.id" :value="d.id">{{ d.name }} · {{ d.employee_no }} · {{ d.phone }}</option>
          </select>
        </div>
        <p class="rounded-lg bg-brand-50 px-3 py-2 text-xs leading-relaxed text-brand-800">分派后司机端任务列表会立即出现该任务，司机需扫描校车二维码完成认定后方可开始。</p>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="showAssign = false">取消</button>
        <button class="btn-primary" @click="submitAssign">确认分派</button>
      </template>
    </BaseModal>
  </div>
</template>
