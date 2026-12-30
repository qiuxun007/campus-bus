/**
 * 课堂演示一键启动脚本：本机后端 + 免费内网穿透（无需注册、无需安装额外软件，使用系统自带 ssh）
 *
 * 用法：在仓库根目录双击「启动演示.bat」，或执行 `node tools/tunnel/demo.mjs`
 *   可选参数 --skip-build 跳过前后端构建（改过代码后不要加）
 * 脚本会依次完成：
 *   1. 构建后台管理端（base=/admin/，由后端托管）与后端（dist）
 *   2. 初始化演示数据（数据库已有数据时自动跳过）
 *   3. 自动选择空闲端口启动后端
 *   4. 优先通过 Serveo（备用 localhost.run）建立免费隧道，并打印老师可直接打开的 https 链接
 *   5. 隧道中途断开时自动重连并打印新的推荐链接（无需手动重启脚本）
 * 注意：关闭窗口或电脑休眠后链接失效；重开或重连会生成新的随机链接。
 */
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');
const backendDir = path.join(root, 'backend');
const adminDir = path.join(root, 'admin-web');
const BASE_PORT = Number(process.env.PORT || 3000);
const skipBuild = process.argv.includes('--skip-build');
const isWin = process.platform === 'win32';

const children = [];
let port = BASE_PORT;

/** 两个免注册的免费隧道：优先 Serveo，失败则回退 localhost.run */
const PROVIDERS = [
  {
    name: 'Serveo',
    host: 'serveo.net',
    pattern: /https:\/\/[a-z0-9-]+\.serveousercontent\.com/,
  },
  {
    name: 'localhost.run',
    host: 'nokey@localhost.run',
    pattern: /https:\/\/[a-z0-9-]+\.(?:app\.)?lhr\.life/,
  },
];

function run(cmd, args, cwd) {
  console.log(`\n> ${cmd} ${args.join(' ')}  (${path.relative(root, cwd) || '.'})`);
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: isWin });
  if (r.status !== 0) {
    console.error(`\n[失败] 命令执行失败：${cmd} ${args.join(' ')}`);
    process.exit(1);
  }
}

function stopChildren() {
  for (const c of children) {
    if (c && !c.killed) {
      try {
        c.kill();
      } catch {
        /* ignore */
      }
    }
  }
}
process.on('SIGINT', () => {
  console.log('\n正在关闭演示服务与隧道...');
  stopChildren();
  process.exit(0);
});
process.on('exit', stopChildren);

/** 检测目标地址是否已有服务在监听 */
function canConnect(host, p) {
  return new Promise((resolve) => {
    const sock = net.connect({ host, port: p });
    const done = (v) => {
      sock.destroy();
      resolve(v);
    };
    sock.setTimeout(400, () => done(false));
    sock.once('connect', () => done(true));
    sock.once('error', () => done(false));
  });
}

/** 检测本机端口是否空闲（先看是否已有服务，再尝试绑定） */
async function isPortFree(p) {
  if (await canConnect('127.0.0.1', p)) return false;
  if (await canConnect('::1', p)) return false;
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.once('listening', () => probe.close(() => resolve(true)));
    probe.listen(p);
  });
}

/** 从 3000 起寻找空闲端口，避免与本机已运行的后端冲突 */
async function pickPort() {
  for (let p = BASE_PORT; p < BASE_PORT + 20; p++) {
    if (await isPortFree(p)) return p;
  }
  throw new Error(`端口 ${BASE_PORT}~${BASE_PORT + 19} 均被占用，请先关闭占用程序`);
}

async function waitForHealth(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (res.ok) return true;
    } catch {
      /* 服务还没起来，继续等 */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

/** 用系统 ssh 建立反向隧道，返回公网地址与 ssh 进程 */
function tryProvider(provider) {
  return new Promise((resolve, reject) => {
    const ssh = spawn(
      'ssh',
      [
        '-o',
        'StrictHostKeyChecking=no',
        '-o',
        `UserKnownHostsFile=${path.join(os.tmpdir(), 'campus-bus-demo-known_hosts').replace(/\\/g, '/')}`,
        '-o',
        'ServerAliveInterval=30',
        '-R',
        `80:localhost:${port}`,
        provider.host,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let settled = false;
    let output = '';
    const tail = () => {
      const lines = output
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      return lines.length ? `：${lines[lines.length - 1].slice(0, 160)}` : '';
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      ssh.kill();
      reject(new Error(`等待隧道地址超时${tail()}`));
    }, 30000);
    const onData = (chunk) => {
      if (settled) return;
      const text = chunk.toString();
      output += text;
      if (output.length > 8000) output = output.slice(-4000);
      const m = output.match(provider.pattern);
      if (m) {
        settled = true;
        clearTimeout(timer);
        resolve({ url: m[0], child: ssh });
      }
    };
    ssh.stdout.on('data', onData);
    ssh.stderr.on('data', onData);
    ssh.once('exit', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`ssh 提前退出（code=${code}）${tail()}`));
    });
  });
}

async function openTunnel() {
  for (const provider of PROVIDERS) {
    // 每个隧道服务最多尝试两次，避免偶发网络抖动直接失败
    for (let attempt = 1; attempt <= 2; attempt++) {
      console.log(`\n> 建立免费内网穿透隧道（${provider.name}${attempt > 1 ? ' 重试' : ''}）...`);
      try {
        return await tryProvider(provider);
      } catch (err) {
        console.warn(`[提示] ${provider.name} 暂不可用：${err.message}`);
      }
    }
  }
  throw new Error('所有免费隧道均连接失败，请检查网络后重试');
}

async function main() {
  if (!skipBuild) {
    // 管理端必须用 /admin/ 作为资源根路径，否则后端托管在 /admin/ 下会白屏
    run('npm', ['run', 'build:embedded'], adminDir);
    run('npm', ['run', 'build'], backendDir);
  }

  // 数据库为空时写入演示数据，已有数据则跳过
  console.log('\n> 检查演示数据');
  run('node', ['dist/scripts/ensureSeed.js'], backendDir);

  port = await pickPort();
  console.log(`\n> 启动后端（端口 ${port}）`);
  const server = spawn('node', ['dist/index.js'], {
    cwd: backendDir,
    env: { ...process.env, PORT: String(port) },
    stdio: 'inherit',
  });
  children.push(server);
  server.on('exit', (code) => {
    if (code !== 0) {
      console.error(`[错误] 后端已退出（code=${code}），请检查 ${port} 端口是否被占用`);
      stopChildren();
      process.exit(1);
    }
  });

  if (!(await waitForHealth(20000))) {
    console.error('[错误] 后端健康检查超时，请查看上方日志');
    stopChildren();
    process.exit(1);
  }

  await connectLoop();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 打印本次隧道生成的访问链接 */
function printLinks(url) {
  // 推荐入口：GitHub Pages 托管静态页面（CDN 快），接口走本机内网穿透（?api= 自动写入页面）
  // 内网穿透速度有限，直接用它加载几 MB 的页面资源容易超时，因此静态资源走 Pages
  const pagesBase = 'https://qiuxun007.github.io/campus-bus/';
  const apiBase = `${url}/api`;
  const pagesLink = `${pagesBase}?api=${encodeURIComponent(apiBase)}#/login`;

  console.log('\n==============================================================');
  console.log('  演示链接已生成（发给老师/同学即可打开）：');
  console.log(`  ★ 推荐（GitHub Pages 页面 + 本机接口）：\n    ${pagesLink}`);
  console.log(`  备用（全部走本机隧道，较慢）：\n    ${url}/admin/`);
  console.log(`  司机端 H5 预览（全部走本机隧道）：${url}/driver-preview/`);
  console.log('  管理员账号：admin / admin123');
  console.log('  司机账号：  13800001001 / 123456');
  console.log('--------------------------------------------------------------');
  console.log('  · 演示期间不要关闭本窗口，电脑休眠或断网后链接会失效');
  console.log('  · 隧道断开后本脚本会自动重连并打印新链接，请以最新一次为准');
  console.log('==============================================================\n');
}

/** 保持隧道在线：免费隧道会周期性断开，断开后自动重连（每次地址都会变化） */
async function connectLoop() {
  for (;;) {
    let tunnel;
    try {
      tunnel = await openTunnel();
    } catch (err) {
      console.warn(`[提示] ${err.message}，5 秒后重试...`);
      await sleep(5000);
      continue;
    }
    const { url, child } = tunnel;
    children.push(child);
    printLinks(url);

    const code = await new Promise((resolve) => {
      child.once('exit', (c) => resolve(c));
      child.once('error', () => resolve(-1));
    });
    console.warn(`\n[提示] 隧道连接已断开（code=${code}），3 秒后自动重连并生成新链接...`);
    await sleep(3000);
  }
}

main().catch((err) => {
  console.error(`[错误] ${err.message || err}`);
  stopChildren();
  process.exit(1);
});
