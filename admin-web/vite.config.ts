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
      // 使用 terser 压缩（esbuild 在 Windows 下处理大文件时会因临时文件被占用失败）
      minify: 'terser',
      terserOptions: {
        compress: { drop_console: false, drop_debugger: true },
      },
    },
  };
});
