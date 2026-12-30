<script setup lang="ts">
import SvgIcon from './SvgIcon.vue';

withDefaults(defineProps<{ modelValue: boolean; title: string; subtitle?: string; width?: string }>(), {
  width: '560px',
});
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>();
</script>

<template>
  <Teleport to="body">
    <transition name="modal">
      <div v-if="modelValue" class="fixed inset-0 z-[9000] flex items-center justify-center p-4">
        <div class="absolute inset-0 bg-ink-900/50 backdrop-blur-[2px]" @click="emit('update:modelValue', false)"></div>
        <div
          class="relative max-h-[92vh] w-full overflow-hidden rounded-2xl bg-white shadow-pop"
          :style="{ maxWidth: width }"
        >
          <div class="flex items-start justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h3 class="text-base font-semibold text-ink-800">{{ title }}</h3>
              <p v-if="subtitle" class="mt-0.5 text-xs text-ink-400">{{ subtitle }}</p>
            </div>
            <button class="rounded-lg p-1.5 text-ink-400 transition hover:bg-slate-100 hover:text-ink-700" @click="emit('update:modelValue', false)">
              <SvgIcon name="close" :size="18" />
            </button>
          </div>
          <div class="max-h-[calc(92vh-132px)] overflow-y-auto px-6 py-5">
            <slot />
          </div>
          <div v-if="$slots.footer" class="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}
.modal-enter-active .relative,
.modal-leave-active .relative {
  transition: transform 0.2s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-from .relative,
.modal-leave-to .relative {
  transform: translateY(12px) scale(0.98);
}
</style>
