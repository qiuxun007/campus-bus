/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 构建根路径，如 GitHub Pages 项目站点为 /campus-bus/ */
  readonly VITE_BASE?: string;
  /** 后端 API 根地址，如 https://example.com/api；留空使用同源 /api */
  readonly VITE_API_BASE?: string;
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<{}, {}, any>;
  export default component;
}
