/**
 * 云端启动前的数据库兜底初始化：
 * 仅在数据库为空（没有任何管理员账号）时执行一次演示数据脚本，
 * 已有数据时直接跳过，实例重启或重新部署不会重置数据。
 * 由云端启动命令调用：npm run start:cloud
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { db } from '../db';

const row = db.get<{ c: number }>('SELECT COUNT(*) AS c FROM admins');
const adminCount = row ? row.c : 0;
// 先关闭当前连接，避免与种子脚本同时打开同一个 SQLite 文件
db.close();

if (adminCount > 0) {
  console.log(`[init] 数据库已有数据（管理员 ${adminCount} 个），跳过初始化`);
} else {
  console.log('[init] 检测到数据库为空，开始写入演示数据');
  const seedScript = path.resolve(__dirname, '..', 'db', 'seed.js');
  execFileSync(process.execPath, [seedScript], { stdio: 'inherit' });
  console.log('[init] 演示数据写入完成');
}
