import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { authApi } from '@/api';
import type { UserInfo } from '@/types';

/** 登录态：token 与用户信息持久化到 localStorage，刷新后自动恢复 */
export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem('cb_token') || '');
  const user = ref<UserInfo | null>(JSON.parse(localStorage.getItem('cb_user') || 'null'));

  const isLogin = computed(() => !!token.value && !!user.value);
  const isAdmin = computed(() => user.value?.role === 'admin');

  function persist(nextToken: string, nextUser: UserInfo) {
    token.value = nextToken;
    user.value = nextUser;
    localStorage.setItem('cb_token', nextToken);
    localStorage.setItem('cb_user', JSON.stringify(nextUser));
  }

  async function login(username: string, password: string) {
    const res = await authApi.login({ username, password, role: 'admin' });
    persist(res.token, res.user);
    return res.user;
  }

  async function refreshMe() {
    if (!token.value) return;
    try {
      const me = await authApi.me();
      user.value = me;
      localStorage.setItem('cb_user', JSON.stringify(me));
    } catch {
      logout();
    }
  }

  function logout() {
    token.value = '';
    user.value = null;
    localStorage.removeItem('cb_token');
    localStorage.removeItem('cb_user');
  }

  return { token, user, isLogin, isAdmin, login, logout, refreshMe, persist };
});
