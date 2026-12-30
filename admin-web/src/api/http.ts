import axios, { AxiosError } from 'axios';

/** 统一 API 客户端：自动携带 JWT，统一解包 { code, message, data } 结构 */
export const http = axios.create({
  // 本地开发走同源 /api（vite 代理）；GitHub Pages 等跨域部署时由构建变量 VITE_API_BASE 指定线上后端地址
  baseURL: import.meta.env.VITE_API_BASE || '/api',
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
