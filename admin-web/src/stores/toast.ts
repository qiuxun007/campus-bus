import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

/** 轻提示：全局队列，3 秒后自动消失 */
export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([]);
  let seed = 0;
  function push(type: ToastItem['type'], message: string) {
    const id = ++seed;
    items.value.push({ id, type, message });
    setTimeout(() => {
      items.value = items.value.filter((t) => t.id !== id);
    }, 3200);
  }
  return {
    items,
    success: (m: string) => push('success', m),
    error: (m: string) => push('error', m),
    info: (m: string) => push('info', m),
  };
});
