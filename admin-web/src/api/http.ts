import axios, { AxiosError } from 'axios';

/**
 * 解析后端接口根地址，优先级：
 * 1. 页面链接上的 ?api=xxx（每次启动演示脚本自动附带并写入 localStorage，隧道地址变化时自动覆盖）
 * 2. localStorage 中上次保存的地址
 * 3. 构建时注入的 VITE_API_BASE
 * 4. 同源 /api（本地开发代理或后端托管页面）
 * 这样 GitHub Pages 上的静态页面也能直连本机内网穿透出来的接口
 */
function resolveApiBase(): string {
  try {
    const fromQuery = new URLSearchParams(window.location.search).get('api');
    if (fromQuery) {
      const base = fromQuery.trim().replace(/\/+$/, '');
      localStorage.setItem('cb_api_base', base);
      return base;
    }
    const saved = localStorage.getItem('cb_api_base');
    if (saved) return saved;
  } catch {
    /* 隐私模式等场景下 localStorage 不可用时忽略 */
  }
  return import.meta.env.VITE_API_BASE || '/api';
}

/** 统一 API 客户端：自动携带 JWT，统一解包 { code, message, data } 结构 */
export const http = axios.create({
  baseURL: resolveApiBase(),
  timeout: 40000,
});

http.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('cb_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

http.interceptors.response.use(
  (res) => {
    const body = res.data;
    if (body && typeof body === 'object' && 'code' in body) {
      if (body.code === 0) return body.data;
      return Promise.reject(new Error(body.message || '请求失败'));
    }
    return body;
  },
  (error: AxiosError<any>) => {
    const status = error.response?.status;
    const msg = error.response?.data?.message || (error.code === 'ECONNABORTED' ? '请求超时，请稍后重试' : '网络异常，请检查后端服务是否已启动');
    if (status === 401 && !location.hash.includes('/login')) {
      localStorage.removeItem('cb_token');
      localStorage.removeItem('cb_user');
      location.hash = '#/login';
    }
    return Promise.reject(new Error(msg));
  },
);
