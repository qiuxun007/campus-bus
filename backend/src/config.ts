import path from 'node:path';
import dotenv from 'dotenv';

// 读取 backend/.env（若不存在则使用下面的默认值，保证开箱即用）
// src/config.ts 与 dist/config.js 都位于 backend 下一层，因此向上取一级即为 backend 目录
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

export const config = {
  port: Number(process.env.PORT || 3000),
  dbFile: process.env.DB_FILE
    ? path.resolve(path.resolve(__dirname, '..'), process.env.DB_FILE)
    : path.resolve(__dirname, '..', 'data', 'campus-bus.db'),
  jwtSecret: process.env.JWT_SECRET || 'campus-bus-task-system-secret-2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',

  // 大模型（OpenAI 兼容协议，默认接入 DeepSeek）
  llm: {
    baseUrl: process.env.LLM_BASE_URL || 'https://api.deepseek.com',
    apiKey: process.env.LLM_API_KEY || '',
    model: process.env.LLM_MODEL || 'deepseek-chat',
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS || 30000),
  },

  // 路线偏离判定默认阈值（米）
  defaultDeviationThreshold: 120,
};
