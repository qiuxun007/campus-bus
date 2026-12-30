<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { statsApi } from '@/api';
import SvgIcon from '@/components/SvgIcon.vue';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const menus = [
  { key: 'dashboard', path: '/dashboard', label: '运行总览', icon: 'dashboard', group: '运营中心' },
  { key: 'tasks', path: '/tasks', label: '接送任务', icon: 'tasks', group: '运营中心' },
  { key: 'alarms', path: '/alarms', label: '偏离告警', icon: 'alarm', group: '运营中心', badge: true },
  { key: 'buses', path: '/buses', label: '校车管理', icon: 'bus', group: '基础资料' },
  { key: 'drivers', path: '/drivers', label: '司机管理', icon: 'users', group: '基础资料' },
  { key: 'routes', path: '/routes', label: '路线管理', icon: 'route', group: '基础资料' },
  { key: 'agent', path: '/agent', label: '智能问答', icon: 'sparkles', group: '智能分析' },
];
const activeMenu = computed(() => (route.meta.menu as string) || '');
const pageTitle = computed(() => (route.meta.title as string) || '');

const unhandled = ref(0);
async function loadBadge() {
  try {
    const ov = await statsApi.overview();
    unhandled.value = ov.alarmUnhandled;
  } catch {
    /* 忽略角标刷新失败 */
  }
}

// 顶部实时时钟
const now = ref(new Date());
let clockTimer: number | undefined;
let badgeTimer: number | undefined;
const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
const clockText = computed(() => {
  const d = now.value;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}年${p(d.getMonth() + 1)}月${p(d.getDate())}日 ${weekdays[d.getDay()]} ${p(d.getHours())}:${p(d.getMinutes())}`;
});

function logout() {
  auth.logout();
  router.replace('/login');
}

watch(() => route.fullPath, loadBadge);

onMounted(() => {
  loadBadge();
  clockTimer = window.setInterval(() => (now.value = new Date()), 15000);
  badgeTimer = window.setInterval(loadBadge, 20000);
});
onBeforeUnmount(() => {
  window.clearInterval(clockTimer);
  window.clearInterval(badgeTimer);
});
</script>

<template>
  <div class="flex h-full bg-slate-100">
    <!-- 左侧导航 -->
    <aside class="flex w-[232px] shrink-0 flex-col bg-ink-900 text-white">
      <div class="flex h-[68px] items-center gap-3 px-5">
        <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-900/40">
          <SvgIcon name="bus" :size="22" :stroke-width="1.9" />
        </div>
        <div class="leading-tight">
          <div class="text-[15px] font-semibold tracking-wide">校车通</div>
          <div class="mt-0.5 text-[11px] text-slate-400">校车接送任务管理系统</div>
        </div>
      </div>

      <nav class="flex-1 space-y-1 overflow-y-auto px-3 pb-4 pt-2">
        <template v-for="group in ['运营中心', '基础资料', '智能分析']" :key="group">
          <div class="px-3 pb-1.5 pt-4 text-[11px] font-medium tracking-[0.12em] text-slate-500">{{ group }}</div>
          <router-link
            v-for="m in menus.filter((x) => x.group === group)"
            :key="m.key"
            :to="m.path"
            class="nav-item"
            :class="{ 'nav-item-active': activeMenu === m.key }"
          >
            <SvgIcon :name="m.icon" :size="17" />
            <span class="flex-1">{{ m.label }}</span>
            <span
              v-if="m.badge && unhandled > 0"
              class="rounded-full bg-rose-500 px-1.5 py-[1px] text-[10px] font-semibold text-white"
            >{{ unhandled }}</span>
          </router-link>
        </template>
      </nav>

      <div class="mx-3 mb-3 rounded-xl bg-white/[0.04] p-3.5">
        <div class="flex items-center gap-2 text-xs text-slate-300">
          <span class="relative flex h-2 w-2"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70"></span><span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-400"></span></span>
          后端服务运行正常
        </div>
        <div class="mt-1.5 text-[11px] leading-relaxed text-slate-500">Node.js + TypeScript API · SQLite · Agent 已接入</div>
      </div>

      <div class="flex items-center gap-3 border-t border-white/[0.06] px-4 py-4">
        <div class="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold">{{ auth.user?.name?.slice(0, 1) }}</div>
        <div class="min-w-0 flex-1 leading-tight">
          <div class="truncate text-[13px] font-medium text-white">{{ auth.user?.name }}</div>
          <div class="text-[11px] text-slate-400">{{ auth.user?.roleText || '后台管理员' }}</div>
        </div>
        <button class="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white" title="退出登录" @click="logout">
          <SvgIcon name="logout" :size="17" />
        </button>
      </div>
    </aside>

    <!-- 右侧主体 -->
    <div class="flex min-w-0 flex-1 flex-col">
      <header class="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-slate-200/80 bg-white/85 px-7 backdrop-blur">
        <div>
          <div class="flex items-center gap-2 text-[11px] text-ink-400">
            <span>后台管理端</span><span class="text-slate-300">/</span><span>{{ pageTitle }}</span>
          </div>
          <h1 class="mt-0.5 text-[19px] font-semibold tracking-tight text-ink-800">{{ pageTitle }}</h1>
        </div>
        <div class="flex items-center gap-4">
          <div class="hidden items-center gap-2 text-[13px] text-ink-500 xl:flex">
            <SvgIcon name="clock" :size="15" />
            <span class="tabular-nums">{{ clockText }}</span>
          </div>
          <router-link
            to="/alarms"
            class="relative rounded-xl border border-slate-200 bg-white p-2 text-ink-500 transition hover:border-brand-200 hover:text-brand-600"
            title="查看告警"
          >
            <SvgIcon name="alarm" :size="18" />
            <span v-if="unhandled > 0" class="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{{ unhandled }}</span>
          </router-link>
          <div class="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-3">
            <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-ink-800 text-xs font-semibold text-white">{{ auth.user?.name?.slice(0, 1) }}</div>
            <div class="leading-tight">
              <div class="text-[13px] font-medium text-ink-700">{{ auth.user?.name }}</div>
              <div class="text-[10px] text-ink-400">{{ auth.user?.roleText || '后台管理员' }}</div>
            </div>
          </div>
        </div>
      </header>

      <main class="min-h-0 flex-1 overflow-y-auto p-6">
        <router-view v-slot="{ Component }">
          <transition name="page" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<style scoped>
.page-enter-active,
.page-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.page-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.page-leave-to {
  opacity: 0;
}
</style>
