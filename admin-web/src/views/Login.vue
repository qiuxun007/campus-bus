<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SvgIcon from '@/components/SvgIcon.vue';
import { useAuthStore } from '@/stores/auth';
import { useToastStore } from '@/stores/toast';

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();
const toast = useToastStore();

const username = ref('');
const password = ref('');
const loading = ref(false);
const showPwd = ref(false);

const features = [
  { icon: 'tasks', title: '任务全流程闭环', desc: '创建、分派、认定、执行、签名结束与统计分析' },
  { icon: 'location', title: '实时路线跟踪', desc: '轨迹上报与 GIS 地图可视化，偏离阈值自动判定' },
  { icon: 'shield', title: '身份认证与权限隔离', desc: 'JWT 鉴权，管理员与司机端操作严格受限' },
  { icon: 'sparkles', title: 'AI 智能查询', desc: '大模型 Agent 调用数据库接口，自然语言查任务' },
];

function fillDemo() {
  username.value = 'admin';
  password.value = 'admin123';
}

async function submit() {
  if (!username.value || !password.value) {
    toast.error('请输入账号和密码');
    return;
  }
  loading.value = true;
  try {
    const user = await auth.login(username.value.trim(), password.value);
    toast.success(`欢迎回来，${user.name}`);
    const redirect = (route.query.redirect as string) || '/dashboard';
    router.replace(redirect);
  } catch (e: any) {
    toast.error(e?.message || '登录失败');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="relative flex min-h-full items-center justify-center overflow-hidden bg-[#eef3fb] p-6">
    <!-- 背景装饰 -->
    <div class="pointer-events-none absolute inset-0">
      <div class="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-brand-300/30 blur-3xl"></div>
      <div class="absolute -bottom-48 right-[-120px] h-[560px] w-[560px] rounded-full bg-sky-300/30 blur-3xl"></div>
      <div
        class="absolute inset-0 opacity-[0.55]"
        style="background-image: linear-gradient(#cbd5e1 1px, transparent 1px), linear-gradient(90deg, #cbd5e1 1px, transparent 1px); background-size: 44px 44px; mask-image: radial-gradient(ellipse at center, black 20%, transparent 75%)"
      ></div>
    </div>

    <div class="relative grid w-full max-w-[1080px] overflow-hidden rounded-3xl bg-white shadow-pop lg:grid-cols-[1.05fr_0.95fr]">
      <!-- 左侧品牌区 -->
      <section class="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0b1f4b] via-[#123168] to-[#1d4ed8] p-10 text-white">
        <div class="pointer-events-none absolute inset-0 opacity-40">
          <svg viewBox="0 0 600 700" class="h-full w-full" fill="none">
            <circle cx="520" cy="90" r="180" stroke="white" stroke-opacity="0.14" />
            <circle cx="520" cy="90" r="120" stroke="white" stroke-opacity="0.12" />
            <path d="M-40 560 C 120 470, 220 610, 380 500 S 560 430, 680 520" stroke="white" stroke-opacity="0.18" stroke-width="2" stroke-dasharray="8 10" />
            <circle cx="120" cy="520" r="6" fill="#60a5fa" />
            <circle cx="380" cy="500" r="6" fill="#34d399" />
            <circle cx="560" cy="470" r="6" fill="#fbbf24" />
          </svg>
        </div>

        <div class="relative">
          <div class="flex items-center gap-3">
            <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
              <SvgIcon name="bus" :size="24" />
            </div>
            <div class="leading-tight">
              <div class="text-[17px] font-semibold tracking-wide">校车通</div>
              <div class="text-[11px] tracking-[0.18em] text-blue-200/80">CAMPUS BUS TASK SYSTEM</div>
            </div>
          </div>

          <h1 class="mt-9 text-[32px] font-bold leading-[1.25] tracking-tight">
            校车接送任务<br />全流程数字化管理
          </h1>
          <p class="mt-3 max-w-[380px] text-[13.5px] leading-relaxed text-blue-100/85">
            面向高校后勤的校车调度平台：管理员在 PC 端编排接送任务与路线，司机在移动端扫码认定、轨迹上报、手写签名并可通过 AI 助手查询本人任务。
          </p>

          <ul class="mt-8 space-y-3.5">
            <li v-for="f in features" :key="f.title" class="flex items-start gap-3">
              <div class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-blue-100 ring-1 ring-white/15">
                <SvgIcon :name="f.icon" :size="16" />
              </div>
              <div class="leading-snug">
                <div class="text-[13.5px] font-medium">{{ f.title }}</div>
                <div class="mt-0.5 text-[12px] text-blue-200/75">{{ f.desc }}</div>
              </div>
            </li>
          </ul>
        </div>

        <div class="relative mt-10 flex items-center gap-2 text-[11.5px] text-blue-200/70">
          <span>Vue3 · TailwindCSS · Pinia · Node.js · TypeScript · SQLite · uni-app x</span>
        </div>
      </section>

      <!-- 右侧登录表单 -->
      <section class="flex flex-col justify-center px-10 py-12 lg:px-14">
        <div class="mb-8">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 ring-1 ring-brand-100">
            <span class="h-1.5 w-1.5 rounded-full bg-brand-500"></span>后台管理员 PC 端
          </span>
          <h2 class="mt-4 text-[24px] font-bold tracking-tight text-ink-800">欢迎登录</h2>
          <p class="mt-1.5 text-[13px] text-ink-400">请使用管理员账号登录后台管理系统</p>
        </div>

        <form class="space-y-5" @submit.prevent="submit">
          <div>
            <label class="label">管理员账号</label>
            <div class="relative">
              <div class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><SvgIcon name="users" :size="17" /></div>
              <input v-model="username" type="text" class="input h-11 pl-10" placeholder="请输入用户名" autocomplete="username" />
            </div>
          </div>
          <div>
            <label class="label">登录密码</label>
            <div class="relative">
              <div class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><SvgIcon name="shield" :size="17" /></div>
              <input v-model="password" :type="showPwd ? 'text' : 'password'" class="input h-11 pl-10 pr-11" placeholder="请输入密码" autocomplete="current-password" />
              <button type="button" class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-ink-600" @click="showPwd = !showPwd">
                <SvgIcon name="eye" :size="17" />
              </button>
            </div>
          </div>

          <button type="submit" class="btn-primary h-11 w-full text-[15px]" :disabled="loading">
            <span v-if="loading" class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
            {{ loading ? '正在登录…' : '登 录' }}
          </button>
        </form>

        <div class="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-4 py-3.5">
          <div class="flex items-center justify-between">
            <div class="text-[12px] font-medium text-ink-500">演示账号</div>
            <button class="text-[12px] font-medium text-brand-600 hover:text-brand-700" @click="fillDemo">一键填充</button>
          </div>
          <div class="mt-2 grid grid-cols-2 gap-2 text-[12px] text-ink-500">
            <div class="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200">管理员：<span class="font-mono">admin / admin123</span></div>
            <div class="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200">司机端：手机号 / 123456</div>
          </div>
        </div>

        <p class="mt-8 text-center text-[11.5px] text-slate-400">© 2026 校车接送任务管理系统 · Web 前端架构设计课程设计</p>
      </section>
    </div>
  </div>
</template>
