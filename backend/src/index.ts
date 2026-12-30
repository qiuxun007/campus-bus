import { createApp } from './app';
import { config } from './config';

const app = createApp();

app.listen(config.port, () => {
  console.log('==============================================');
  console.log('  校车接送任务管理系统 - 后端服务已启动');
  console.log(`  接口地址: http://localhost:${config.port}/api`);
  console.log(`  数据库文件: ${config.dbFile}`);
  console.log(`  大模型: ${config.llm.apiKey ? `${config.llm.model}（已配置密钥）` : '未配置密钥（Agent 使用本地查询降级通道）'}`);
  console.log('==============================================');
});
