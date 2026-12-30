import vue from '@vitejs/plugin-vue';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';

// 后台管理端构建配置：开发期通过代理访问后端 /api，避免跨域
export default defineConfig(({ mode }) => {
  // GitHub Pages 项目站点部署在 /<仓库名>/ 子路径，由构建时环境变量 VITE_BASE 注入；本地开发/预览默认根路径
  const env = loadEnv(mode, '.', '');
  return {
    base: env.VITE_BASE || '/',
    plugins: [vue()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    server: {
      port: 5173,
      host: '127.0.0.1',
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
    preview: {
      port: 4173,
      host: '127.0.0.1',
      proxy: {
        '/api': { target: 'http://localhost:3000', changeOrigin: true },
      },
    },
    build: {
      chunkSizeWarningLimit: 1500,
      target: 'esnext',
      // Windows 下 esbuild 压缩 >1MB 文件会因临时文件被占用失败，故关闭压缩
      minify: false,
      rollupOptions: {
        output: {
          // 管理端页面体量不大，打成单文件：避免按路由懒加载分块时，
          // 弱网/内网穿透下分块请求失败导致点击登录后路由跳转静默中止
          inlineDynamicImports: true,
        },
      },
    },
  };
});
