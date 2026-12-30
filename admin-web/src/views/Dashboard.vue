<script setup lang="ts">
import * as echarts from 'echarts';
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { statsApi, taskApi } from '@/api';
import SvgIcon from '@/components/SvgIcon.vue';
import { useToastStore } from '@/stores/toast';
import type { Overview, Task } from '@/types';
import { fmtShort, fmtTime, STATUS_META } from '@/utils/format';

const router = useRouter();
const toast = useToastStore();

const ov = ref<Overview | null>(null);
const runningTasks = ref<Task[]>([]);
const loading = ref(true);

const trendEl = ref<HTMLDivElement>();
const pieEl = ref<HTMLDivElement>();
let trendChart: echarts.ECharts | null = null;
let pieChart: echarts.ECharts | null = null;

const maxRank = computed(() => Math.max(1, ...(ov.value?.driverRank || []).map((d) => d.total)));

const kpis = computed(() => {
  const o = ov.value;
  if (!o) return [];
  return [
    {
      label: '今日接送任务',
      value: o.todayTotal,
      unit: '个',
      icon: 'tasks',
      tone: 'bg-brand-50 text-brand-600',
      foot: `已完成 ${o.todayCompleted} · 执行中 ${o.todayRunning} · 待执行 ${o.todayPending}`,
    },
    {
      label: '任务完成率',
      value: o.completionRate,
      unit: '%',
      icon: 'trend',
      tone: 'bg-emerald-50 text-emerald-600',
      foot: `累计 ${o.totalTasks} 个任务，已完成 ${o.completedAll} 个`,
      progress: o.completionRate,
    },
    {
      label: '运行中的校车',
      value: o.busRunning,
      unit: `/ ${o.busTotal} 辆`,
      icon: 'bus',
      tone: 'bg-sky-50 text-sky-600',
      foot: `在岗司机 ${o.driverActive} 人 / 共 ${o.driverTotal} 人`,
    },
    {
      label: '未处理偏离告警',
      value: o.alarmUnhandled,
      unit: '条',
      icon: 'alarm',
      tone: o.alarmUnhandled > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500',
      foot: `今日新增 ${o.alarmToday} 条，点击可前往处理`,
      alert: o.alarmUnhandled > 0,
    },
  ];
});

function renderTrend() {
  if (!trendEl.value || !ov.value) return;
  trendChart = trendChart || echarts.init(trendEl.value);
  const t = ov.value.trend;
  trendChart.setOption({
    color: ['#bfdbfe', '#2563eb'],
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#0f172a', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12 } },
    legend: { data: ['任务总数', '已完成'], right: 6, top: 2, icon: 'roundRect', itemWidth: 10, itemHeight: 10, textStyle: { color: '#64748b', fontSize: 12 } },
    grid: { left: 8, right: 12, top: 38, bottom: 4, containLabel: true },
    xAxis: {
      type: 'category',
      data: t.map((d) => d.date),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#94a3b8', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      splitLine: { lineStyle: { color: '#eef2f7', type: 'dashed' } },
      axisLabel: { color: '#94a3b8', fontSize: 11 },
    },
    series: [
      { name: '任务总数', type: 'bar', barWidth: 14, itemStyle: { borderRadius: [4, 4, 0, 0] }, data: t.map((d) => d.total) },
      { name: '已完成', type: 'bar', barWidth: 14, itemStyle: { borderRadius: [4, 4, 0, 0] }, data: t.map((d) => d.completed) },
    ],
  });
}

function renderPie() {
  if (!pieEl.value || !ov.value) return;
  pieChart = pieChart || echarts.init(pieEl.value);
  const dist = ov.value.distribution.filter((d) => d.count > 0);
  pieChart.setOption({
    tooltip: { trigger: 'item', backgroundColor: '#0f172a', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12 }, formatter: '{b}：{c} 个（{d}%）' },
    legend: {
      orient: 'vertical',
      right: 4,
      top: 'center',
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      itemGap: 12,
      textStyle: { color: '#475569', fontSize: 12 },
      formatter: (name: string) => {
        const d = dist.find((x) => x.label === name);
        return `${name}  ${d?.count ?? 0}`;
      },
    },
    series: [
      {
        type: 'pie',
        radius: ['58%', '80%'],
        center: ['34%', '50%'],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: '#fff', borderWidth: 3, borderRadius: 4 },
        label: { show: false },
        labelLine: { show: false },
        data: dist.map((d) => ({ name: d.label, value: d.count, itemStyle: { color: STATUS_META[d.status].chart } })),
      },
    ],
    graphic: [
      {
        type: 'text',
        left: '26%',
        top: '42%',
        style: { text: String(ov.value.totalTasks), fill: '#0f172a', fontSize: 26, fontWeight: 700, textAlign: 'center' },
      },
      {
        type: 'text',
        left: '26.5%',
        top: '58%',
        style: { text: '任务总数', fill: '#94a3b8', fontSize: 11, textAlign: 'center' },
      },
    ],
  });
}

function handleResize() {
  trendChart?.resize();
  pieChart?.resize();
}

async function load() {
  loading.value = true;
  try {
    const [overview, running] = await Promise.all([statsApi.overview(), taskApi.list({ status: 'running', pageSize: 5 })]);
    ov.value = overview;
    runningTasks.value = running.list;
    await nextTick();
    renderTrend();
    renderPie();
  } catch (e: any) {
    toast.error(e?.message || '加载概览数据失败');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  load();
  window.addEventListener('resize', handleResize);
});
onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  trendChart?.dispose();
  pieChart?.dispose();
});
</script>

<template>
  <div class="space-y-5">
    <!-- KPI 指标卡 -->
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div
        v-for="k in kpis"
        :key="k.label"
        class="card relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-pop"
        :class="{ 'cursor-pointer ring-1 ring-rose-100': k.alert }"
        @click="k.alert && router.push('/alarms')"
      >
        <div class="flex items-start justify-between">
          <div>
            <div class="text-[13px] text-ink-400">{{ k.label }}</div>
            <div class="mt-2 flex items-end gap-1.5">
              <span class="text-[30px] font-bold leading-none tracking-tight text-ink-800 tabular-nums">{{ k.value }}</span>
              <span class="pb-0.5 text-xs text-ink-400">{{ k.unit }}</span>
            </div>
          </div>
          <div class="flex h-10 w-10 items-center justify-center rounded-xl" :class="k.tone">
            <SvgIcon :name="k.icon" :size="19" />
          </div>
        </div>
        <div v-if="k.progress !== undefined" class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div class="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600" :style="{ width: k.progress + '%' }"></div>
        </div>
        <div class="mt-3 text-[11.5px] text-ink-400">{{ k.foot }}</div>
      </div>
    </div>

    <!-- 图表区 -->
    <div class="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <div class="card p-5 xl:col-span-2">
        <div class="mb-1 flex items-center justify-between">
          <div>
            <h3 class="text-[15px] font-semibold text-ink-800">近 7 日任务趋势</h3>
            <p class="mt-0.5 text-xs text-ink-400">按任务开始日期统计每日创建与完成情况</p>
          </div>
          <span class="tag bg-brand-50 text-brand-600">数据来源：SQLite 实时统计</span>
        </div>
        <div ref="trendEl" class="h-[230px] w-full"></div>
      </div>
      <div class="card p-5">
        <h3 class="text-[15px] font-semibold text-ink-800">任务状态分布</h3>
        <p class="mt-0.5 text-xs text-ink-400">全部历史任务的当前状态占比</p>
        <div ref="pieEl" class="h-[230px] w-full"></div>
      </div>
    </div>

    <!-- 执行中任务 + 司机排行 -->
    <div class="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <div class="card p-5 xl:col-span-2">
        <div class="mb-4 flex items-center justify-between">
          <div>
            <h3 class="text-[15px] font-semibold text-ink-800">正在执行的接送任务</h3>
            <p class="mt-0.5 text-xs text-ink-400">点击任务可进入地图实时跟踪</p>
          </div>
          <router-link to="/tasks" class="text-xs font-medium text-brand-600 hover:text-brand-700">查看全部任务 →</router-link>
        </div>

        <div v-if="!runningTasks.length" class="flex h-[168px] flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 text-sm text-ink-400">
          <SvgIcon name="bus" :size="26" />
          当前没有执行中的任务
        </div>
        <div v-else class="space-y-3">
          <div
            v-for="t in runningTasks"
            :key="t.id"
            class="group flex cursor-pointer items-center gap-4 rounded-xl border border-slate-200/80 bg-gradient-to-r from-white to-slate-50/60 p-3.5 transition hover:border-brand-200 hover:shadow-card"
            @click="router.push(`/tasks/${t.id}`)"
          >
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
              <SvgIcon name="bus" :size="21" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="truncate text-[14px] font-semibold text-ink-800">{{ t.title }}</span>
                <span class="tag" :class="STATUS_META[t.status].badge"><span class="h-1.5 w-1.5 rounded-full" :class="STATUS_META[t.status].dot"></span>{{ t.status_text }}</span>
              </div>
              <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-400">
                <span class="font-mono text-ink-500">{{ t.task_no }}</span>
                <span>{{ t.plate_no }}</span>
                <span>司机 {{ t.driver_name || '未分派' }}</span>
                <span>路线 {{ t.route_name }}</span>
                <span>{{ fmtTime(t.start_time) }} - {{ fmtTime(t.end_time) }}</span>
              </div>
            </div>
            <div class="hidden text-right sm:block">
              <div v-if="t.deviation_count > 0" class="tag bg-rose-50 text-rose-600 ring-1 ring-rose-100">偏离 {{ t.deviation_count }} 次</div>
              <div v-else class="tag bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">路线正常</div>
              <div class="mt-1 text-[11px] text-ink-400">实时跟踪 →</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card p-5">
        <div class="mb-4">
          <h3 class="text-[15px] font-semibold text-ink-800">司机任务完成排行</h3>
          <p class="mt-0.5 text-xs text-ink-400">按已完成任务数排序</p>
        </div>
        <div class="space-y-4">
          <div v-for="(d, i) in ov?.driverRank || []" :key="d.id">
            <div class="mb-1.5 flex items-center justify-between text-[13px]">
              <div class="flex items-center gap-2">
                <span
                  class="flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold"
                  :class="i === 0 ? 'bg-amber-100 text-amber-700' : i === 1 ? 'bg-slate-200 text-slate-600' : i === 2 ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-slate-400'"
                >{{ i + 1 }}</span>
                <span class="font-medium text-ink-700">{{ d.name }}</span>
                <span class="text-[11px] text-ink-400">{{ d.employee_no }}</span>
              </div>
              <span class="tabular-nums text-ink-500">{{ d.completed }} / {{ d.total }}</span>
            </div>
            <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                class="h-full rounded-full transition-all"
                :class="i === 0 ? 'bg-gradient-to-r from-brand-400 to-brand-600' : 'bg-brand-300'"
                :style="{ width: Math.max(6, (d.total / maxRank) * 100) + '%' }"
              ></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 路线使用情况 -->
    <div class="card p-5">
      <div class="mb-4 flex items-center justify-between">
        <div>
          <h3 class="text-[15px] font-semibold text-ink-800">线路运行概况</h3>
          <p class="mt-0.5 text-xs text-ink-400">各运行路线的任务数量与完成情况</p>
        </div>
        <router-link to="/routes" class="text-xs font-medium text-brand-600 hover:text-brand-700">管理路线 →</router-link>
      </div>
      <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div v-for="r in ov?.routeUsage || []" :key="r.id" class="rounded-xl border border-slate-200/80 p-4">
          <div class="flex items-center gap-2">
            <span class="h-2.5 w-2.5 rounded-full" :style="{ background: r.color }"></span>
            <span class="truncate text-[13.5px] font-medium text-ink-700">{{ r.name }}</span>
          </div>
          <div class="mt-3 flex items-end justify-between">
            <div>
              <span class="text-[26px] font-bold leading-none text-ink-800 tabular-nums">{{ r.total }}</span>
              <span class="ml-1 text-xs text-ink-400">个任务</span>
            </div>
            <div class="text-right text-xs text-ink-400">
              已完成 <span class="font-semibold text-emerald-600">{{ r.completed }}</span>
            </div>
          </div>
          <div class="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div class="h-full rounded-full" :style="{ width: (r.total ? (r.completed / r.total) * 100 : 0) + '%', background: r.color }"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
