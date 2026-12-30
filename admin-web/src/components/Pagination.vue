<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ page: number; pageSize: number; total: number }>();
const emit = defineEmits<{ (e: 'change', page: number): void }>();

const pages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)));
const numbers = computed(() => {
  const total = pages.value;
  const cur = props.page;
  const arr: (number | string)[] = [];
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - cur) <= 1) arr.push(i);
    else if (arr[arr.length - 1] !== '...') arr.push('...');
  }
  return arr;
});
</script>

<template>
  <div class="flex items-center justify-between px-1 py-3 text-[13px] text-ink-400">
    <span>共 <span class="font-semibold text-ink-700">{{ total }}</span> 条记录，第 {{ page }} / {{ pages }} 页</span>
    <div class="flex items-center gap-1">
      <button class="btn-ghost btn-sm" :disabled="page <= 1" @click="emit('change', page - 1)">上一页</button>
      <template v-for="(n, i) in numbers" :key="i">
        <span v-if="n === '...'" class="px-1.5 text-slate-400">…</span>
        <button
          v-else
          class="btn btn-sm min-w-8 border"
          :class="n === page ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-ink-500 hover:bg-slate-50'"
          @click="emit('change', Number(n))"
        >{{ n }}</button>
      </template>
      <button class="btn-ghost btn-sm" :disabled="page >= pages" @click="emit('change', page + 1)">下一页</button>
    </div>
  </div>
</template>
