<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { routeApi } from '@/api';
import BaseModal from '@/components/BaseModal.vue';
import MapView from '@/components/MapView.vue';
import SvgIcon from '@/components/SvgIcon.vue';
import { useToastStore } from '@/stores/toast';
import type { LngLat, RouteItem } from '@/types';

const toast = useToastStore();
const list = ref<RouteItem[]>([]);
const loading = ref(false);
const selectedId = ref<number | null>(null);

const COLORS = ['#2563eb', '#0d9488', '#7c3aed', '#db2777', '#ea580c', '#0891b2', '#65a30d'];

interface EditingState {
  id: number | null;
  name: string;
  description: string;
  deviationThreshold: number;
  color: string;
  waypoints: LngLat[];
}
const editing = ref<EditingState | null>(null);
const saving = ref(false);
const fitKey = ref('init');

const selected = computed(() => list.value.find((r) => r.id === selectedId.value) || null);

async function load() {
  loading.value = true;
  try {
    const res = await routeApi.list();
    list.value = res.list;
    if (!selectedId.value && res.list.length) selectedId.value = res.list[0].id;
  } catch (e: any) {
    toast.error(e?.message || '加载路线失败');
  } finally {
    loading.value = false;
  }
}

const mapRoutes = computed(() => {
  if (editing.value) {
    return [{ id: 'editing', name: editing.value.name || '正在编辑的路线', color: editing.value.color, waypoints: editing.value.waypoints, weight: 4 }];
  }
  return list.value.map((r) => ({
    id: r.id,
    name: `${r.name}（偏离阈值 ${r.deviation_threshold}m）`,
    color: r.color,
    waypoints: r.waypoints,
    weight: r.id === selectedId.value ? 6 : 3,
  }));
});

function selectRoute(r: RouteItem) {
  if (editing.value) return;
  selectedId.value = r.id;
  fitKey.value = `route-${r.id}-${Date.now()}`;
}

function startCreate() {
  selectedId.value = null;
  editing.value = { id: null, name: '', description: '', deviationThreshold: 120, color: COLORS[list.value.length % COLORS.length], waypoints: [] };
  fitKey.value = `new-${Date.now()}`;
}

function startEdit(r: RouteItem) {
  selectedId.value = r.id;
  editing.value = {
    id: r.id,
    name: r.name,
    description: r.description || '',
    deviationThreshold: r.deviation_threshold,
    color: r.color,
    waypoints: r.waypoints.map((p) => ({ ...p })),
  };
  fitKey.value = `edit-${r.id}-${Date.now()}`;
}

function onMapClick(p: LngLat) {
  if (!editing.value) return;
  if (editing.value.waypoints.length >= 40) {
    toast.info('一条路线最多设置 40 个坐标点');
    return;
  }
  editing.value.waypoints.push(p);
}

function undoPoint() {
  editing.value?.waypoints.pop();
}

function clearPoints() {
  if (editing.value) editing.value.waypoints = [];
}

function cancelEdit() {
  editing.value = null;
  fitKey.value = `cancel-${Date.now()}`;
}

async function saveRoute() {
  const e = editing.value;
  if (!e) return;
  if (!e.name.trim()) return toast.error('请输入路线名称');
  if (e.waypoints.length < 2) return toast.error('请在地图上至少点击 2 个坐标点构成路线');
  if (!e.deviationThreshold || e.deviationThreshold < 30) return toast.error('偏离阈值不能小于 30 米');
  saving.value = true;
  try {
    const payload = {
      name: e.name.trim(),
      description: e.description.trim() || undefined,
      waypoints: e.waypoints,
      deviationThreshold: e.deviationThreshold,
      color: e.color,
    };
    const saved = e.id ? await routeApi.update(e.id, payload) : await routeApi.create(payload);
    toast.success(e.id ? '路线已更新' : '路线创建成功');
    editing.value = null;
    await load();
    selectedId.value = saved.id;
    fitKey.value = `saved-${saved.id}-${Date.now()}`;
  } catch (err: any) {
    toast.error(err?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

const showDelete = ref(false);
const deleteTarget = ref<RouteItem | null>(null);
function askDelete(r: RouteItem) {
  deleteTarget.value = r;
  showDelete.value = true;
}
async function submitDelete() {
  if (!deleteTarget.value) return;
  try {
    await routeApi.remove(deleteTarget.value.id);
    toast.success('路线已删除');
    showDelete.value = false;
    if (selectedId.value === deleteTarget.value.id) selectedId.value = null;
    await load();
  } catch (e: any) {
    toast.error(e?.message || '删除失败');
  }
}

onMounted(async () => {
  await load();
  if (selectedId.value) fitKey.value = `init-${Date.now()}`;
});
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
    <!-- 路线列表 -->
    <div class="space-y-3">
      <div class="card flex items-center justify-between p-4">
        <div>
          <div class="text-[14px] font-semibold text-ink-800">运行路线</div>
          <div class="mt-0.5 text-xs text-ink-400">共 {{ list.length }} 条路线，点击可在地图预览</div>
        </div>
        <button class="btn-primary btn-sm" :disabled="!!editing" @click="startCreate"><SvgIcon name="plus" :size="14" /> 新建</button>
      </div>

      <div v-if="loading" class="card py-10 text-center text-sm text-ink-400">加载中…</div>
      <div v-else class="space-y-3">
        <div
          v-for="r in list"
          :key="r.id"
          class="card cursor-pointer p-4 transition hover:-translate-y-0.5 hover:shadow-pop"
          :class="{ 'ring-2 ring-brand-500/70': selectedId === r.id && !editing }"
          @click="selectRoute(r)"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2">
              <span class="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full" :style="{ background: r.color }"></span>
              <div class="truncate text-[14px] font-semibold text-ink-800">{{ r.name }}</div>
            </div>
            <div class="flex shrink-0 items-center gap-1">
              <button class="rounded-md p-1.5 text-ink-400 transition hover:bg-brand-50 hover:text-brand-600" title="编辑路线" @click.stop="startEdit(r)"><SvgIcon name="edit" :size="15" /></button>
              <button class="rounded-md p-1.5 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600" title="删除路线" @click.stop="askDelete(r)"><SvgIcon name="trash" :size="15" /></button>
            </div>
          </div>
          <p class="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-400">{{ r.description || '暂无路线说明' }}</p>
          <div class="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span class="tag bg-slate-100 text-ink-500">{{ r.waypoints.length }} 个坐标点</span>
            <span class="tag bg-amber-50 text-amber-700 ring-1 ring-amber-100">偏离阈值 {{ r.deviation_threshold }}m</span>
            <span class="tag bg-brand-50 text-brand-700">{{ r.task_total || 0 }} 个任务</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 地图 -->
    <div class="card relative overflow-hidden">
      <div class="h-[640px] w-full">
        <MapView :routes="mapRoutes" :editable="!!editing" :numbered="!!editing" :fit-key="fitKey" :focus-route-id="editing ? null : selectedId" @click="onMapClick" />
      </div>

      <!-- 未编辑：说明浮层 -->
      <div v-if="!editing && selected" class="absolute left-4 top-4 z-[500] w-[300px] rounded-2xl bg-white/95 p-4 shadow-pop backdrop-blur">
        <div class="flex items-center gap-2">
          <span class="h-2.5 w-2.5 rounded-full" :style="{ background: selected.color }"></span>
          <div class="text-[14px] font-semibold text-ink-800">{{ selected.name }}</div>
        </div>
        <p class="mt-2 text-xs leading-relaxed text-ink-500">{{ selected.description }}</p>
        <div class="mt-3 grid grid-cols-2 gap-2 text-[11px] text-ink-500">
          <div class="rounded-lg bg-slate-50 px-2.5 py-2">坐标点 <b class="text-ink-800">{{ selected.waypoints.length }}</b> 个</div>
          <div class="rounded-lg bg-slate-50 px-2.5 py-2">阈值 <b class="text-ink-800">{{ selected.deviation_threshold }}</b> 米</div>
        </div>
        <button class="btn-primary mt-3 w-full" @click="startEdit(selected)"><SvgIcon name="edit" :size="15" /> 在地图上编辑路线</button>
      </div>
      <div v-if="!editing && !selected" class="absolute left-4 top-4 z-[500] w-[280px] rounded-2xl bg-white/95 p-4 text-sm text-ink-500 shadow-pop backdrop-blur">
        请选择左侧路线查看，或点击“新建”在地图上绘制新路线。
      </div>

      <!-- 编辑浮层 -->
      <div v-if="editing" class="absolute left-4 top-4 z-[500] w-[330px] rounded-2xl bg-white/95 p-4 shadow-pop backdrop-blur">
        <div class="mb-3 flex items-center justify-between">
          <div class="text-[14px] font-semibold text-ink-800">{{ editing.id ? '编辑路线' : '新建路线' }}</div>
          <span class="tag bg-brand-50 text-brand-700"><span class="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500"></span>地图选点模式</span>
        </div>
        <div class="space-y-3">
          <div>
            <label class="label">路线名称</label>
            <input v-model="editing.name" class="input" placeholder="例如：东校区通勤专线" maxlength="24" />
          </div>
          <div>
            <label class="label">路线说明</label>
            <textarea v-model="editing.description" rows="2" class="input resize-none" placeholder="途经站点说明"></textarea>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label">偏离阈值（米）</label>
              <input v-model.number="editing.deviationThreshold" type="number" min="30" max="1000" class="input" />
            </div>
            <div>
              <label class="label">路线颜色</label>
              <div class="flex h-[38px] items-center gap-1.5">
                <button
                  v-for="c in COLORS"
                  :key="c"
                  class="h-5 w-5 rounded-full ring-2 ring-offset-2 transition"
                  :class="editing.color === c ? 'ring-brand-500 scale-110' : 'ring-transparent'"
                  :style="{ background: c }"
                  @click="editing.color = c"
                ></button>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-ink-500">
          <span>已选坐标点 <b class="text-ink-800">{{ editing.waypoints.length }}</b> 个</span>
          <div class="flex gap-1">
            <button class="rounded px-1.5 py-0.5 text-ink-500 hover:bg-white hover:text-brand-600 disabled:opacity-40" :disabled="!editing.waypoints.length" @click="undoPoint">撤销</button>
            <button class="rounded px-1.5 py-0.5 text-ink-500 hover:bg-white hover:text-rose-600 disabled:opacity-40" :disabled="!editing.waypoints.length" @click="clearPoints">清空</button>
          </div>
        </div>
        <p class="mt-2 text-[11px] leading-relaxed text-ink-400">在地图上依次点击即可添加路线节点，系统按点击顺序连接成折线，并用于后续的路线偏离计算。</p>
        <div class="mt-3 flex gap-2">
          <button class="btn-ghost flex-1" @click="cancelEdit">取消</button>
          <button class="btn-primary flex-1" :disabled="saving" @click="saveRoute"><SvgIcon name="check" :size="15" /> {{ saving ? '保存中…' : '保存路线' }}</button>
        </div>
      </div>

      <!-- 图例 -->
      <div class="pointer-events-none absolute bottom-4 left-4 z-[500] rounded-xl bg-white/92 px-3 py-2 text-[11px] text-ink-500 shadow-card backdrop-blur">
        <span class="mr-3 inline-flex items-center gap-1.5"><span class="h-1 w-4 rounded-full bg-brand-600"></span>规划路线</span>
        <span class="inline-flex items-center gap-1.5"><span class="inline-flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 text-[9px] font-bold text-white">1</span>路线节点（起/终/途经）</span>
      </div>
    </div>

    <!-- 删除确认 -->
    <BaseModal v-model="showDelete" title="删除路线" width="440px">
      <p class="text-sm text-ink-600">确定删除路线 <span class="font-medium text-ink-800">{{ deleteTarget?.name }}</span> 吗？已被任务引用的路线不允许删除。</p>
      <template #footer>
        <button class="btn-ghost" @click="showDelete = false">取消</button>
        <button class="btn-danger" @click="submitDelete">确认删除</button>
      </template>
    </BaseModal>
  </div>
</template>
