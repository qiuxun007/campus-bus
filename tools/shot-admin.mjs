/**
 * 后台管理端自动化截图脚本（puppeteer-core + 本机 Edge）
 * 运行前需启动后端(3000)与管理端预览(4173)：node tools/shot-admin.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const APP = 'http://127.0.0.1:4173';
const API = 'http://localhost:3000/api';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const only = process.argv[2] ? process.argv[2].split(',') : null;

async function api(pathname, opt = {}) {
  const res = await fetch(API + pathname, {
    method: opt.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(opt.token ? { Authorization: `Bearer ${opt.token}` } : {}) },
    body: opt.body ? JSON.stringify(opt.body) : undefined,
  });
  return (await res.json()).data;
}

async function main() {
  const login = await api('/auth/login', { method: 'POST', body: { username: 'admin', password: 'admin123', role: 'admin' } });
  const token = login.token;
  const tasks = (await api('/tasks?pageSize=100', { token })).list;
  const running = tasks.find((t) => t.status === 'running');
  const completed = tasks.find((t) => t.status === 'completed' && t.task_no.startsWith('CB20261225'));
  const assigned = tasks.find((t) => t.status === 'assigned' && t.driver_id && t.task_no.startsWith('CB20261225'));
  console.log('running task id', running?.id, 'completed id', completed?.id, 'assigned id', assigned?.id);

  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--lang=zh-CN', '--force-device-scale-factor=1'],
    defaultViewport: { width: 1600, height: 1000, deviceScaleFactor: 1 },
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  const take = async (name, opts = {}) => {
    if (only && !only.includes(name)) return;
    await sleep(opts.wait ?? 600);
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
    console.log('shot', name);
  };

  // 登录页
  await page.goto(`${APP}/#/login`, { waitUntil: 'networkidle2' });
  await sleep(800);
  await take('01-login', { wait: 200 });

  // 真实输入并登录
  await page.type('input[autocomplete="username"]', 'admin');
  await page.type('input[autocomplete="current-password"]', 'admin123');
  await page.click('button[type="submit"]');
  await sleep(2500);

  // 仪表盘
  await page.setViewport({ width: 1600, height: 1160, deviceScaleFactor: 1 });
  await page.goto(`${APP}/#/dashboard`, { waitUntil: 'networkidle2' });
  await sleep(2500);
  await take('02-dashboard', { wait: 300 });

  // 任务列表
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
  await page.goto(`${APP}/#/tasks`, { waitUntil: 'networkidle2' });
  await sleep(1200);
  await take('03-tasks');

  // 新建任务弹窗
  if (!only || only.includes('04-task-create')) {
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('新建接送任务'));
      btn?.click();
    });
    await sleep(700);
    await take('04-task-create', { wait: 300 });
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '取消');
      btn?.click();
    });
    await sleep(400);
  }

  // 任务详情：执行中（含轨迹与告警）
  if (running) {
    await page.setViewport({ width: 1600, height: 1280, deviceScaleFactor: 1 });
    await page.goto(`${APP}/#/tasks/${running.id}`, { waitUntil: 'networkidle2' });
    await sleep(4500);
    await take('05-task-tracking', { wait: 300 });
  }

  // 任务详情：已完成（含手写签名）
  if (completed) {
    await page.setViewport({ width: 1600, height: 1280, deviceScaleFactor: 1 });
    await page.goto(`${APP}/#/tasks/${completed.id}`, { waitUntil: 'networkidle2' });
    await sleep(4500);
    await take('06-task-completed', { wait: 300 });
  }

  // 校车管理 + 二维码
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
  await page.goto(`${APP}/#/buses`, { waitUntil: 'networkidle2' });
  await sleep(1200);
  await take('07-buses');
  if (!only || only.includes('08-bus-qrcode')) {
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('查看二维码'));
      btn?.click();
    });
    await sleep(1200);
    await take('08-bus-qrcode', { wait: 300 });
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '取消');
      btn?.click();
    });
    await sleep(300);
  }

  // 司机管理
  await page.goto(`${APP}/#/drivers`, { waitUntil: 'networkidle2' });
  await sleep(1200);
  await take('09-drivers');

  // 路线管理
  await page.setViewport({ width: 1600, height: 1060, deviceScaleFactor: 1 });
  await page.goto(`${APP}/#/routes`, { waitUntil: 'networkidle2' });
  await sleep(4000);
  await take('10-routes', { wait: 300 });
  if (!only || only.includes('11-route-edit')) {
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('在地图上编辑路线'));
      btn?.click();
    });
    await sleep(3500);
    await take('11-route-edit', { wait: 300 });
  }

  // 告警中心
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
  await page.goto(`${APP}/#/alarms`, { waitUntil: 'networkidle2' });
  await sleep(1200);
  await take('12-alarms');

  // 智能问答
  await page.setViewport({ width: 1600, height: 1060, deviceScaleFactor: 1 });
  await page.goto(`${APP}/#/agent`, { waitUntil: 'networkidle2' });
  await sleep(1000);
  if (!only || only.includes('13-agent')) {
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('今天有多少个接送任务'));
      btn?.click();
    });
    await sleep(2500);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('目前有哪些未处理的告警'));
      btn?.click();
    });
    await sleep(2500);
    await take('13-agent', { wait: 300 });
  }

  console.log('page errors:', errors.length ? errors.slice(0, 6) : 'none');
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
