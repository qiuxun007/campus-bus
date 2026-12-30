import { createRouter, createWebHashHistory, RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'login', component: () => import('@/views/Login.vue'), meta: { title: '登录', public: true } },
  {
    path: '/',
    component: () => import('@/layouts/AdminLayout.vue'),
    redirect: '/dashboard',
    children: [
      { path: 'dashboard', name: 'dashboard', component: () => import('@/views/Dashboard.vue'), meta: { title: '运行总览', menu: 'dashboard' } },
      { path: 'tasks', name: 'tasks', component: () => import('@/views/Tasks.vue'), meta: { title: '接送任务', menu: 'tasks' } },
      { path: 'tasks/:id', name: 'task-detail', component: () => import('@/views/TaskDetail.vue'), meta: { title: '任务跟踪', menu: 'tasks' } },
      { path: 'buses', name: 'buses', component: () => import('@/views/Buses.vue'), meta: { title: '校车管理', menu: 'buses' } },
      { path: 'drivers', name: 'drivers', component: () => import('@/views/Drivers.vue'), meta: { title: '司机管理', menu: 'drivers' } },
      { path: 'routes', name: 'routes', component: () => import('@/views/Routes.vue'), meta: { title: '路线管理', menu: 'routes' } },
      { path: 'alarms', name: 'alarms', component: () => import('@/views/Alarms.vue'), meta: { title: '偏离告警', menu: 'alarms' } },
      { path: 'agent', name: 'agent', component: () => import('@/views/AgentChat.vue'), meta: { title: '智能问答', menu: 'agent' } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

// 懒加载分块或网络异常时给出明确提示并自动重试一次，避免点击后“无反应”
let chunkRetried = false;
router.onError((error: any, to) => {
  const msg = String(error?.message || error || '');
  const isChunkError = /dynamically imported module|Importing a module script failed|Loading chunk/i.test(msg);
  if (isChunkError && !chunkRetried) {
    chunkRetried = true;
    window.location.href = window.location.href.split('#')[0] + '#' + (to?.fullPath || '/dashboard');
    window.location.reload();
    return;
  }
  console.error('[router error]', error);
});

router.beforeEach((to) => {
  const auth = useAuthStore();
  document.title = `${to.meta.title || ''} · 校车通`;
  if (to.meta.public) {
    if (auth.isLogin && to.path === '/login') return '/dashboard';
    return true;
  }
  if (!auth.isLogin) return { path: '/login', query: { redirect: to.fullPath } };
  return true;
});

export default router;
