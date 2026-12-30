<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { agentApi } from '@/api';
import SvgIcon from '@/components/SvgIcon.vue';
import { useToastStore } from '@/stores/toast';

interface Trace {
  name: string;
  args: Record<string, any>;
  summary: string;
}
interface Message {
  id: number;
  role: 'user' | 'agent';
  content: string;
  mode?: 'llm' | 'local';
  trace?: Trace[];
  time: string;
  error?: boolean;
}

const toast = useToastStore();
const input = ref('');
const sending = ref(false);
const listEl = ref<HTMLDivElement>();
const lastMode = ref<'llm' | 'local' | null>(null);
let seed = 0;

const nowText = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
};

const messages = ref<Message[]>([
  {
    id: ++seed,
    role: 'agent',
    content:
      '您好，我是校车接送任务智能助手。我可以调用后台数据库接口，用自然语言帮您查询任务、查看任务详情、统计任务完成情况以及路线偏离告警。\n请问您想查询什么？',
    time: nowText(),
  },
]);

const suggestions = [
  '今天有多少个接送任务？已完成几个？',
  '查询张伟今天的任务',
  '目前有哪些未处理的告警？',
  '查询任务 CB20261225003 的详情',
  '本周任务完成情况怎么样？',
];

const tools = [
  { name: 'query_tasks', desc: '按状态/日期/司机/车辆查询任务列表' },
  { name: 'get_task_detail', desc: '查询单个任务的完整详情与告警' },
  { name: 'task_statistics', desc: '统计各状态任务数量与完成率' },
  { name: 'list_alarms', desc: '查询路线偏离告警记录' },
];

async function scrollBottom() {
  await nextTick();
  if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight;
}

async function send(text?: string) {
  const question = (text ?? input.value).trim();
  if (!question || sending.value) return;
  input.value = '';
  messages.value.push({ id: ++seed, role: 'user', content: question, time: nowText() });
  scrollBottom();
  sending.value = true;
  try {
    const res = await agentApi.chat(question);
    lastMode.value = res.mode;
    messages.value.push({
      id: ++seed,
      role: 'agent',
      content: res.answer,
      mode: res.mode,
      trace: res.toolTrace,
      time: nowText(),
    });
  } catch (e: any) {
    messages.value.push({ id: ++seed, role: 'agent', content: e?.message || '查询失败，请稍后重试', time: nowText(), error: true });
    toast.error(e?.message || '智能查询失败');
  } finally {
    sending.value = false;
    scrollBottom();
  }
}

function resetChat() {
  messages.value = [
    {
      id: ++seed,
      role: 'agent',
      content: '对话已重置。请告诉我您想查询的接送任务信息。',
      time: nowText(),
    },
  ];
  lastMode.value = null;
}

onMounted(scrollBottom);
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[330px_minmax(0,1fr)]">
    <!-- 左栏：说明 -->
    <div class="space-y-4">
      <div class="card p-5">
        <div class="flex items-center gap-3">
          <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 text-white shadow-lg shadow-brand-500/25">
            <SvgIcon name="sparkles" :size="22" />
          </div>
          <div>
            <div class="text-[15px] font-semibold text-ink-800">AI 查询助手</div>
            <div class="mt-0.5 text-xs text-ink-400">大模型 Agent · Function Calling</div>
          </div>
        </div>
        <p class="mt-4 text-[13px] leading-relaxed text-ink-500">
          助手基于大模型意图理解，自动选择并调用后端提供的数据库查询接口（工具），再将查询结果整理为自然语言回答，回答中的任务数据全部来自真实数据库。
        </p>
        <div class="mt-4 rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-ink-500">
          <div class="flex items-center justify-between">
            <span>当前运行模式</span>
            <span class="tag" :class="lastMode === 'llm' ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-100' : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100'">
              {{ lastMode === 'llm' ? '大模型 Function Calling' : '本地意图解析（降级通道）' }}
            </span>
          </div>
          <p class="mt-2 border-t border-slate-200/70 pt-2">配置 <code class="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-brand-700">LLM_API_KEY</code> 后自动启用大模型工具调用；未配置或接口异常时无缝降级为本地规则解析，保证功能可用。</p>
        </div>
      </div>

      <div class="card p-5">
        <div class="mb-3 text-[14px] font-semibold text-ink-800">可调用工具</div>
        <div class="space-y-2.5">
          <div v-for="t in tools" :key="t.name" class="rounded-xl border border-slate-200/80 px-3 py-2.5">
            <div class="font-mono text-[12px] font-medium text-brand-700">{{ t.name }}</div>
            <div class="mt-0.5 text-[11.5px] leading-relaxed text-ink-400">{{ t.desc }}</div>
          </div>
        </div>
      </div>

      <div class="card p-5">
        <div class="mb-3 text-[14px] font-semibold text-ink-800">试试这样问</div>
        <div class="space-y-2">
          <button
            v-for="s in suggestions"
            :key="s"
            class="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-left text-[12.5px] text-ink-600 transition hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700"
            @click="send(s)"
          >{{ s }}</button>
        </div>
      </div>
    </div>

    <!-- 右栏：对话 -->
    <div class="card flex h-[720px] flex-col overflow-hidden">
      <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div class="flex items-center gap-2.5">
          <div class="relative flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <SvgIcon name="agent" :size="18" />
            <span class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500"></span>
          </div>
          <div>
            <div class="text-[14px] font-semibold text-ink-800">校车任务助手</div>
            <div class="text-[11px] text-ink-400">在线 · 已接入任务数据库</div>
          </div>
        </div>
        <button class="btn-ghost btn-sm" @click="resetChat"><SvgIcon name="refresh" :size="14" /> 新对话</button>
      </div>

      <div ref="listEl" class="flex-1 space-y-5 overflow-y-auto bg-[#f8fafc] px-6 py-5">
        <div v-for="m in messages" :key="m.id" class="flex items-start gap-3" :class="m.role === 'user' ? 'flex-row-reverse' : ''">
          <div
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
            :class="m.role === 'user' ? 'bg-ink-800 text-white' : 'bg-gradient-to-br from-brand-500 to-violet-600 text-white'"
          >{{ m.role === 'user' ? '管' : 'AI' }}</div>
          <div class="max-w-[78%]">
            <div
              class="rounded-2xl px-4 py-3 text-[13.5px] leading-[1.75] shadow-sm whitespace-pre-line"
              :class="m.role === 'user' ? 'rounded-tr-md bg-brand-600 text-white' : m.error ? 'rounded-tl-md border border-rose-200 bg-rose-50 text-rose-700' : 'rounded-tl-md border border-slate-200 bg-white text-ink-700'"
            >{{ m.content }}</div>

            <!-- 工具调用轨迹 -->
            <div v-if="m.trace && m.trace.length" class="mt-2 space-y-1.5">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[11px] text-ink-400">Agent 调用工具：</span>
                <span
                  v-for="(t, i) in m.trace"
                  :key="i"
                  class="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-1 font-mono text-[11px] text-violet-700 ring-1 ring-violet-100"
                >
                  <SvgIcon name="sparkles" :size="11" /> {{ t.name }}
                </span>
              </div>
              <details v-for="(t, i) in m.trace" :key="'d' + i" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11.5px] text-ink-500">
                <summary class="cursor-pointer select-none font-medium text-ink-600">调用详情：{{ t.summary }}</summary>
                <pre class="mt-1.5 overflow-x-auto rounded bg-slate-50 p-2 font-mono text-[11px] text-ink-500">{{ JSON.stringify(t.args) }}</pre>
              </details>
            </div>

            <div class="mt-1.5 flex items-center gap-2 px-1 text-[11px] text-ink-400" :class="m.role === 'user' ? 'justify-end' : ''">
              <span>{{ m.time }}</span>
              <span v-if="m.mode === 'llm'" class="rounded bg-violet-50 px-1.5 py-0.5 text-violet-600">大模型</span>
              <span v-else-if="m.mode === 'local'" class="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-600">本地查询</span>
            </div>
          </div>
        </div>

        <div v-if="sending" class="flex items-start gap-3">
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-violet-600 text-[11px] font-semibold text-white">AI</div>
          <div class="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
            <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-400 [animation-delay:0ms]"></span>
            <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-400 [animation-delay:150ms]"></span>
            <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-400 [animation-delay:300ms]"></span>
            <span class="ml-1.5 text-xs text-ink-400">正在调用数据库接口查询…</span>
          </div>
        </div>
      </div>

      <div class="border-t border-slate-100 bg-white px-5 py-4">
        <div class="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 px-3 py-2 transition focus-within:border-brand-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-500/15">
          <textarea
            v-model="input"
            rows="1"
            class="max-h-28 flex-1 resize-none bg-transparent px-1 py-1.5 text-[13.5px] text-ink-700 placeholder:text-slate-400 focus:outline-none"
            placeholder="输入要查询的任务问题，按 Enter 发送，Shift + Enter 换行"
            @keydown.enter.exact.prevent="send()"
          ></textarea>
          <button class="btn-primary h-9 !rounded-xl px-3.5" :disabled="sending || !input.trim()" @click="send()">
            <SvgIcon name="send" :size="15" /> 发送
          </button>
        </div>
        <div class="mt-2 flex items-center justify-between px-1 text-[11px] text-ink-400">
          <span>回答由 AI 基于真实数据库查询生成，任务数据以数据库为准</span>
          <span>Enter 发送</span>
        </div>
      </div>
    </div>
  </div>
</template>
