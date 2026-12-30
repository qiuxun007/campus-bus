<script setup lang="ts">
import { useToastStore } from '@/stores/toast';
import SvgIcon from './SvgIcon.vue';

const toast = useToastStore();
</script>

<template>
  <div class="fixed top-5 left-1/2 z-[9999] flex -translate-x-1/2 flex-col items-center gap-2 pointer-events-none">
    <transition-group name="toast">
      <div
        v-for="t in toast.items"
        :key="t.id"
        class="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm shadow-pop backdrop-blur"
        :class="{
          'bg-emerald-600/95 text-white': t.type === 'success',
          'bg-rose-600/95 text-white': t.type === 'error',
          'bg-ink-800/95 text-white': t.type === 'info',
        }"
      >
        <SvgIcon :name="t.type === 'success' ? 'check' : t.type === 'error' ? 'close' : 'sparkles'" :size="16" />
        <span>{{ t.message }}</span>
      </div>
    </transition-group>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.96);
}
</style>
