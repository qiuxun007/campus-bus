<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { alarmApi, statsApi } from '@/api';
import Pagination from '@/components/Pagination.vue';
import SvgIcon from '@/components/SvgIcon.vue';
import { useToastStore } from '@/stores/toast';
import type { Alarm, Overview } from '@/types';
import { fmtAgo, fmtDateTime } from '@/utils/format';

const router = useRouter();
const toast = useToastStore();

const filter = ref<'' | '0' | '1'>('');
const page = ref(1);
const pageSize = 8;
const total = ref(0);
const list = ref<Alarm[]>([]);
const loading = ref(false);
const ov = ref<Overview | null>(null);

async function load() {
  loading.value = true;
  try {
    const res = await alarmApi.list({ handled: filter.value || undefined, page: page.value, pageSize });
    list.value = res.list;
    total.value = res.total;
  } catch (e: any) {
    toast.error(e?.message || '加载告警失败');
  } finally {
    loading.value = false;
  }
}
async function loadOverview() {
  try {
    ov.value = await statsApi.overview();
  } catch {
    /* ignore */
  }
}

watch(filter, () => {
  page.value = 1;
  load();
});
watch(page, load);

async function handle(row: Alarm, handled: boolean) {
  try {
    await alarmApi.handle(row.id, handled);
    toast.success(handled ? '已标记为已处理' : '已恢复为未处理');
    await Promise.all([load(), loadOverview()]);
  } catch (e: any) {
    toast.error(e?.message || '操作失败');
  }
}

const tabs = computed(() => [
  { key: '', label: '全部告警' },
  { key: '0', label: '未处理' },
  { key: '1', label: '已处理' },
]);

onMounted(() => {
  load();
  loadOverview();
});
</script>

<template>
  <div class="space-y-4">
    <!-- 概览卡片 -->
    <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
      <div class="card flex items-center gap-4 p-5">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100"><SvgIcon name="alarm" :size="22" /></div>
        <div>
          <div class="text-[13px] text-ink-400">未处理告警</div>
          <div class="mt-0.5 text-[26px] font-bold leading-none text-ink-800 tabular-nums">{{ ov?.alarmUnhandled ?? '—' }}<span class="ml-1 text-xs font-normal text-ink-400">条</span></div>
        </div>
      </div>
      <div class="card flex items-center gap-4 p-5">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-100"><SvgIcon name="trend" :size="22" /></div>
        <div>
          <div class="text-[13px] text-ink-400">今日新增告警</div>
          <div class="mt-0.5 text-[26px] font-bold leading-none text-ink-800 tabular-nums">{{ ov?.alarmToday ?? '—' }}<span class="ml-1 text-xs font-normal text-ink-400">条</span></div>
        </div>
      </div>
      <div class="card flex items-center gap-4 p-5">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100"><SvgIcon name="shield" :size="22" /></div>
        <div>
          <div class="text-[13px] text-ink-400">偏离判定规则</div>
          <div class="mt-1 text-[13px] text-ink-600">距路线超过阈值且连续 2 点即告警</div>
        </div>
      </div>
    </div>

    <div class="card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div class="flex items-center gap-1 rounded-xl bg-slate-100/80 p-1">
          <button
            v-for="t in tabs"
            :key="t.key"
            class="rounded-lg px-3 py-1.5 text-[13px] font-medium transition"
            :class="filter === t.key ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-500 hover:text-ink-700'"
            @click="filter = t.key as any"
          >{{ t.label }}</button>
        </div>
        <button class="btn-ghost btn-sm" @click="load"><SvgIcon name="refresh" :size="14" /> 刷新</button>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[1000px] border-collapse">
          <thead class="bg-slate-50/80">
            <tr class="border-b border-slate-200/80">
              <th class="th">告警内容</th>
              <th class="th">关联任务</th>
              <th class="th">司机 / 校车</th>
              <th class="th">偏离距离</th>
              <th class="th">发生时间</th>
              <th class="th">处理状态</th>
              <th class="th text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading"><td colspan="7" class="py-14 text-center text-sm text-ink-400">正在加载告警记录…</td></tr>
            <tr v-else-if="!list.length"><td colspan="7" class="py-14 text-center text-sm text-ink-400">暂无告警记录，车辆运行正常</td></tr>
            <tr v-for="a in list" v-else :key="a.id" class="border-b border-slate-100 transition last:border-0 hover:bg-rose-50/20">
              <td class="td">
                <div class="flex items-start gap-2">
                  <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" :class="a.handled ? 'bg-slate-100 text-slate-400' : 'bg-rose-50 text-rose-500'"><SvgIcon name="location" :size="15" /></span>
                  <div>
                    <div class="text-[13.5px]" :class="a.handled ? 'text-ink-500' : 'font-medium text-ink-800'">{{ a.message }}</div>
                    <div class="mt-0.5 text-xs text-ink-400">类型：路线偏离（route_deviation）· 级别：{{ a.level }}</div>
                  </div>
                </div>
              </td>
              <td class="td">
                <button class="text-left hover:text-brand-600" @click="router.push(`/tasks/${a.task_id}`)">
                  <div class="font-mono text-xs text-ink-400">{{ a.task_no }}</div>
                  <div class="mt-0.5 max-w-[170px] truncate text-[13px] text-ink-700">{{ a.title }}</div>
                </button>
              </td>
              <td class="td">
                <div class="text-[13px] text-ink-700">{{ a.driver_name || '未分派' }}</div>
                <div class="mt-0.5 text-xs text-ink-400">{{ a.plate_no }}</div>
              </td>
              <td class="td"><span class="text-[15px] font-semibold text-rose-600 tabular-nums">{{ a.distance }}</span><span class="ml-0.5 text-xs text-ink-400">米</span></td>
              <td class="td">
                <div class="text-[13px] text-ink-600">{{ fmtDateTime(a.created_at) }}</div>
                <div class="mt-0.5 text-xs text-ink-400">{{ fmtAgo(a.created_at) }}</div>
              </td>
              <td class="td">
                <span class="tag" :class="a.handled ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100' : 'bg-rose-500 text-white'">{{ a.handled ? '已处理' : '未处理' }}</span>
              </td>
              <td class="td">
                <div class="flex items-center justify-end gap-1">
                  <button class="btn-ghost btn-sm" @click="router.push(`/tasks/${a.task_id}`)"><SvgIcon name="location" :size="14" /> 查看轨迹</button>
                  <button v-if="!a.handled" class="btn-primary btn-sm" @click="handle(a, true)"><SvgIcon name="check" :size="14" /> 处理</button>
                  <button v-else class="btn-ghost btn-sm" @click="handle(a, false)">撤销</button>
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
  </div>
</template>
