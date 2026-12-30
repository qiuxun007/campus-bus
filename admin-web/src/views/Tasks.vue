<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { busApi, driverApi, routeApi, taskApi } from '@/api';
import BaseModal from '@/components/BaseModal.vue';
import Pagination from '@/components/Pagination.vue';
import SvgIcon from '@/components/SvgIcon.vue';
import { useToastStore } from '@/stores/toast';
import type { Bus, Driver, RouteItem, Task } from '@/types';
import { fmtShort, inputToIso, STATUS_META, toInputDateTime } from '@/utils/format';

const router = useRouter();
const toast = useToastStore();

const tabs: { key: string; label: string }[] = [
  { key: '', label: '全部' },
  { key: 'pending', label: '待分派' },
  { key: 'assigned', label: '已分派' },
  { key: 'verified', label: '已认定' },
  { key: 'running', label: '执行中' },
  { key: 'completed', label: '已完成' },
  { key: 'cancelled', label: '已取消' },
];

const filters = reactive({ status: '', keyword: '', date: '', busId: '', driverId: '' });
const page = ref(1);
const pageSize = 8;
const total = ref(0);
const list = ref<Task[]>([]);
const loading = ref(false);

const buses = ref<Bus[]>([]);
const drivers = ref<Driver[]>([]);
const routes = ref<RouteItem[]>([]);

async function load() {
  loading.value = true;
  try {
    const data = await taskApi.list({
      status: filters.status || undefined,
      keyword: filters.keyword || undefined,
      date: filters.date || undefined,
      busId: filters.busId || undefined,
      driverId: filters.driverId || undefined,
      page: page.value,
      pageSize,
    });
    list.value = data.list;
    total.value = data.total;
  } catch (e: any) {
    toast.error(e?.message || '加载任务列表失败');
  } finally {
    loading.value = false;
  }
}

async function loadBase() {
  try {
    const [b, d, r] = await Promise.all([busApi.list(), driverApi.list(), routeApi.list()]);
    buses.value = b.list;
    drivers.value = d.list;
    routes.value = r.list;
  } catch (e: any) {
    toast.error(e?.message || '加载基础数据失败');
  }
}

function resetFilters() {
  filters.status = '';
  filters.keyword = '';
  filters.date = '';
  filters.busId = '';
  filters.driverId = '';
  page.value = 1;
  load();
}
watch(() => [filters.status, filters.busId, filters.driverId, filters.date], () => {
  page.value = 1;
  load();
});
watch(page, load);

/* ---------------------------- 创建任务 ---------------------------- */
const showCreate = ref(false);
const creating = ref(false);
const today = new Date();
const defaultStart = new Date(today.getTime() + 60 * 60 * 1000);
defaultStart.setMinutes(0, 0, 0);
const defaultEnd = new Date(defaultStart.getTime() + 70 * 60 * 1000);
const createForm = reactive({
  title: '',
  direction: '去程',
  busId: '' as string | number,
  driverId: '' as string | number,
  routeId: '' as string | number,
  startTime: toInputDateTime(defaultStart),
  endTime: toInputDateTime(defaultEnd),
  remark: '',
});

function openCreate() {
  createForm.title = '';
  createForm.direction = '去程';
  createForm.busId = '';
  createForm.driverId = '';
  createForm.routeId = '';
  createForm.remark = '';
  createForm.startTime = toInputDateTime(defaultStart);
  createForm.endTime = toInputDateTime(defaultEnd);
  showCreate.value = true;
}

async function submitCreate() {
  if (!createForm.title.trim()) return toast.error('请输入任务标题');
  if (!createForm.busId) return toast.error('请选择接送校车');
  if (!createForm.routeId) return toast.error('请选择运行路线');
  creating.value = true;
  try {
    const task = await taskApi.create({
      title: createForm.title.trim(),
      direction: createForm.direction,
      busId: Number(createForm.busId),
      driverId: createForm.driverId ? Number(createForm.driverId) : null,
      routeId: Number(createForm.routeId),
      startTime: inputToIso(createForm.startTime),
      endTime: inputToIso(createForm.endTime),
      remark: createForm.remark.trim() || undefined,
    });
    toast.success(`任务 ${task.task_no} 创建成功`);
    showCreate.value = false;
    page.value = 1;
    await load();
  } catch (e: any) {
    toast.error(e?.message || '创建任务失败');
  } finally {
    creating.value = false;
  }
}

/* ---------------------------- 分派任务 ---------------------------- */
const showAssign = ref(false);
const assigning = ref(false);
const assignTarget = ref<Task | null>(null);
const assignForm = reactive({ driverId: '' as string | number, busId: '' as string | number });

function openAssign(t: Task) {
  assignTarget.value = t;
  assignForm.driverId = t.driver_id || '';
  assignForm.busId = t.bus_id;
  showAssign.value = true;
}

async function submitAssign() {
  if (!assignTarget.value) return;
  if (!assignForm.driverId) return toast.error('请选择负责司机');
  assigning.value = true;
  try {
    await taskApi.assign(assignTarget.value.id, {
      driverId: Number(assignForm.driverId),
      busId: Number(assignForm.busId),
    });
    toast.success('任务分派成功，司机端将同步收到');
    showAssign.value = false;
    await load();
  } catch (e: any) {
    toast.error(e?.message || '分派失败');
  } finally {
    assigning.value = false;
  }
}

/* ---------------------------- 取消 / 删除 ---------------------------- */
const showCancel = ref(false);
const cancelTarget = ref<Task | null>(null);
const cancelReason = ref('');

function openCancel(t: Task) {
  cancelTarget.value = t;
  cancelReason.value = '';
  showCancel.value = true;
}
async function submitCancel() {
  if (!cancelTarget.value) return;
  try {
    await taskApi.cancel(cancelTarget.value.id, cancelReason.value.trim() || undefined);
    toast.success('任务已取消');
    showCancel.value = false;
    await load();
  } catch (e: any) {
    toast.error(e?.message || '取消失败');
  }
}

const showDelete = ref(false);
const deleteTarget = ref<Task | null>(null);
function openDelete(t: Task) {
  deleteTarget.value = t;
  showDelete.value = true;
}
async function submitDelete() {
  if (!deleteTarget.value) return;
  try {
    await taskApi.remove(deleteTarget.value.id);
    toast.success('任务已删除');
    showDelete.value = false;
    await load();
  } catch (e: any) {
    toast.error(e?.message || '删除失败');
  }
}

const canAssign = (t: Task) => ['pending', 'assigned'].includes(t.status);
const canCancel = (t: Task) => !['completed', 'cancelled'].includes(t.status);
const canDelete = (t: Task) => ['pending', 'assigned', 'cancelled'].includes(t.status);

const activeDrivers = computed(() => drivers.value.filter((d) => d.status === 'active'));

onMounted(() => {
  loadBase();
  load();
});
</script>

<template>
  <div class="space-y-4">
    <!-- 筛选栏 -->
    <div class="card p-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/80 p-1">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            class="rounded-lg px-3 py-1.5 text-[13px] font-medium transition"
            :class="filters.status === tab.key ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-500 hover:text-ink-700'"
            @click="filters.status = tab.key"
          >{{ tab.label }}</button>
        </div>
        <button class="btn-primary" @click="openCreate">
          <SvgIcon name="plus" :size="16" /> 新建接送任务
        </button>
      </div>

      <div class="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
        <div class="relative xl:col-span-2">
          <div class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><SvgIcon name="search" :size="16" /></div>
          <input
            v-model="filters.keyword"
            class="input pl-9"
            placeholder="搜索任务标题 / 任务编号 / 车牌号，回车查询"
            @keyup.enter="page = 1; load()"
          />
        </div>
        <input v-model="filters.date" type="date" class="input" title="按任务日期筛选" />
        <select v-model="filters.busId" class="input">
          <option value="">全部校车</option>
          <option v-for="b in buses" :key="b.id" :value="String(b.id)">{{ b.plate_no }}</option>
        </select>
        <div class="flex gap-2">
          <select v-model="filters.driverId" class="input">
            <option value="">全部司机</option>
            <option v-for="d in drivers" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
          </select>
          <button class="btn-ghost shrink-0" title="重置筛选" @click="resetFilters"><SvgIcon name="refresh" :size="16" /></button>
        </div>
      </div>
    </div>

    <!-- 任务表格 -->
    <div class="card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[1080px] border-collapse">
          <thead class="bg-slate-50/80">
            <tr class="border-b border-slate-200/80">
              <th class="th">任务信息</th>
              <th class="th">接送校车</th>
              <th class="th">负责司机</th>
              <th class="th">运行路线</th>
              <th class="th">起止时间</th>
              <th class="th">任务状态</th>
              <th class="th text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="7" class="py-16 text-center text-sm text-ink-400">
                <span class="inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600 align-middle"></span>
                <span class="ml-2 align-middle">正在加载任务数据…</span>
              </td>
            </tr>
            <tr v-else-if="!list.length">
              <td colspan="7" class="py-16 text-center text-sm text-ink-400">暂无符合条件的接送任务</td>
            </tr>
            <tr
              v-for="t in list"
              v-else
              :key="t.id"
              class="border-b border-slate-100 transition last:border-0 hover:bg-brand-50/30"
            >
              <td class="td">
                <div class="flex items-center gap-2">
                  <span class="font-mono text-[12px] text-ink-400">{{ t.task_no }}</span>
                  <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] text-ink-500">{{ t.direction }}</span>
                </div>
                <div class="mt-1 max-w-[240px] truncate text-[14px] font-medium text-ink-800" :title="t.title">{{ t.title }}</div>
              </td>
              <td class="td">
                <div class="font-medium text-ink-700">{{ t.plate_no }}</div>
                <div class="mt-0.5 text-xs text-ink-400">{{ t.bus_model }}</div>
              </td>
              <td class="td">
                <template v-if="t.driver_name">
                  <div class="flex items-center gap-1.5">
                    <span class="flex h-6 w-6 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-700">{{ t.driver_name.slice(0, 1) }}</span>
                    <span class="font-medium text-ink-700">{{ t.driver_name }}</span>
                  </div>
                </template>
                <span v-else class="tag bg-amber-50 text-amber-600 ring-1 ring-amber-100">尚未分派</span>
              </td>
              <td class="td">
                <span class="inline-flex items-center gap-1.5">
                  <span class="h-2 w-2 rounded-full" :style="{ background: t.route_color }"></span>
                  <span class="max-w-[150px] truncate" :title="t.route_name">{{ t.route_name }}</span>
                </span>
              </td>
              <td class="td whitespace-nowrap">
                <div class="text-ink-600">{{ fmtShort(t.start_time) }}</div>
                <div class="text-xs text-ink-400">至 {{ fmtShort(t.end_time) }}</div>
              </td>
              <td class="td">
                <span class="tag" :class="STATUS_META[t.status].badge">
                  <span class="h-1.5 w-1.5 rounded-full" :class="STATUS_META[t.status].dot"></span>{{ t.status_text }}
                </span>
                <div v-if="t.deviation_count > 0" class="mt-1.5">
                  <span class="tag bg-rose-50 text-rose-600 ring-1 ring-rose-100">偏离 {{ t.deviation_count }} 次</span>
                </div>
              </td>
              <td class="td">
                <div class="flex items-center justify-end gap-1">
                  <button class="btn-ghost btn-sm" title="查看详情与地图跟踪" @click="router.push(`/tasks/${t.id}`)">
                    <SvgIcon name="location" :size="14" /> 跟踪
                  </button>
                  <button v-if="canAssign(t)" class="btn-ghost btn-sm !text-brand-600 hover:!border-brand-200 hover:!bg-brand-50" @click="openAssign(t)">
                    <SvgIcon name="users" :size="14" /> {{ t.driver_id ? '改派' : '分派' }}
                  </button>
                  <button v-if="canCancel(t)" class="btn-ghost btn-sm" title="取消任务" @click="openCancel(t)">
                    <SvgIcon name="close" :size="14" />
                  </button>
                  <button v-if="canDelete(t)" class="btn-ghost btn-sm hover:!border-rose-200 hover:!bg-rose-50 hover:!text-rose-600" title="删除任务" @click="openDelete(t)">
                    <SvgIcon name="trash" :size="14" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="border-t border-slate-100 px-5">
        <Pagination :page="page" :page-size="pageSize" :total="total" @change="(p) => (page = p)" />
      </div>
    </div>

    <!-- 新建任务弹窗 -->
    <BaseModal v-model="showCreate" title="新建校车接送任务" subtitle="任务创建后由管理员分派给司机，司机需扫码认定并手写签名完成" width="640px">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div class="sm:col-span-2">
          <label class="label">任务标题 <span class="text-rose-500">*</span></label>
          <input v-model="createForm.title" class="input" placeholder="例如：早班通勤·南门—韵苑" maxlength="40" />
        </div>
        <div>
          <label class="label">行驶方向</label>
          <select v-model="createForm.direction" class="input">
            <option value="去程">去程</option>
            <option value="返程">返程</option>
            <option value="环线">环线</option>
          </select>
        </div>
        <div>
          <label class="label">接送校车 <span class="text-rose-500">*</span></label>
          <select v-model="createForm.busId" class="input">
            <option value="">请选择校车</option>
            <option v-for="b in buses" :key="b.id" :value="b.id" :disabled="b.status === 'maintenance'">
              {{ b.plate_no }} · {{ b.seats }}座{{ b.status === 'maintenance' ? '（维修中）' : '' }}
            </option>
          </select>
        </div>
        <div>
          <label class="label">负责司机</label>
          <select v-model="createForm.driverId" class="input">
            <option value="">暂不分派（任务状态为待分派）</option>
            <option v-for="d in activeDrivers" :key="d.id" :value="d.id">{{ d.name }}（{{ d.employee_no }}）</option>
          </select>
        </div>
        <div>
          <label class="label">运行路线 <span class="text-rose-500">*</span></label>
          <select v-model="createForm.routeId" class="input">
            <option value="">请选择路线</option>
            <option v-for="r in routes" :key="r.id" :value="r.id">{{ r.name }}（偏离阈值 {{ r.deviation_threshold }}m）</option>
          </select>
        </div>
        <div>
          <label class="label">起始时间 <span class="text-rose-500">*</span></label>
          <input v-model="createForm.startTime" type="datetime-local" class="input" />
        </div>
        <div>
          <label class="label">结束时间 <span class="text-rose-500">*</span></label>
          <input v-model="createForm.endTime" type="datetime-local" class="input" />
        </div>
        <div class="sm:col-span-2">
          <label class="label">备注</label>
          <textarea v-model="createForm.remark" rows="2" class="input resize-none" placeholder="可选，例如乘车对象、特殊说明等"></textarea>
        </div>
      </div>
      <div class="mt-4 flex items-start gap-2 rounded-xl bg-brand-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-brand-800">
        <SvgIcon name="shield" :size="15" class="mt-0.5 shrink-0" />
        系统会自动校验同一校车、同一司机在该时间段是否存在冲突任务，避免重复派车。
      </div>
      <template #footer>
        <button class="btn-ghost" @click="showCreate = false">取消</button>
        <button class="btn-primary" :disabled="creating" @click="submitCreate">
          <SvgIcon name="check" :size="15" /> {{ creating ? '创建中…' : '确认创建' }}
        </button>
      </template>
    </BaseModal>

    <!-- 分派任务弹窗 -->
    <BaseModal v-model="showAssign" title="分派接送任务" :subtitle="assignTarget ? `${assignTarget.task_no} · ${assignTarget.title}` : ''" width="520px">
      <div v-if="assignTarget" class="space-y-4">
        <div class="rounded-xl bg-slate-50 px-4 py-3 text-[13px] text-ink-500">
          <div class="flex items-center justify-between"><span>时间</span><span class="text-ink-700">{{ fmtShort(assignTarget.start_time) }} - {{ fmtShort(assignTarget.end_time) }}</span></div>
          <div class="mt-1.5 flex items-center justify-between"><span>路线</span><span class="text-ink-700">{{ assignTarget.route_name }}</span></div>
        </div>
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
            <option v-for="d in activeDrivers" :key="d.id" :value="d.id">{{ d.name }} · {{ d.employee_no }} · {{ d.phone }}</option>
          </select>
        </div>
        <p class="text-xs leading-relaxed text-ink-400">分派成功后，该任务会出现在司机的移动端任务列表中，司机需扫描校车二维码完成认定后才能开始执行。</p>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="showAssign = false">取消</button>
        <button class="btn-primary" :disabled="assigning" @click="submitAssign">{{ assigning ? '提交中…' : '确认分派' }}</button>
      </template>
    </BaseModal>

    <!-- 取消任务弹窗 -->
    <BaseModal v-model="showCancel" title="取消接送任务" width="460px">
      <p class="text-sm text-ink-600">确定要取消任务 <span class="font-mono text-ink-800">{{ cancelTarget?.task_no }}</span>（{{ cancelTarget?.title }}）吗？取消后司机端将不再显示该任务。</p>
      <div class="mt-4">
        <label class="label">取消原因（可选）</label>
        <textarea v-model="cancelReason" rows="2" class="input resize-none" placeholder="例如：车辆临时调度、天气原因停运"></textarea>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="showCancel = false">暂不取消</button>
        <button class="btn-danger" @click="submitCancel">确认取消任务</button>
      </template>
    </BaseModal>

    <!-- 删除确认 -->
    <BaseModal v-model="showDelete" title="删除任务" width="420px">
      <p class="text-sm text-ink-600">删除后不可恢复，确定删除任务 <span class="font-mono text-ink-800">{{ deleteTarget?.task_no }}</span> 吗？</p>
      <template #footer>
        <button class="btn-ghost" @click="showDelete = false">取消</button>
        <button class="btn-danger" @click="submitDelete">确认删除</button>
      </template>
    </BaseModal>
  </div>
</template>
