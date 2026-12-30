/**
 * 司机端 H5 同构预览页自动化截图脚本（390×844 手机视口，2 倍像素密度）
 * 完整走一遍：登录 → 任务列表 → 扫码认定 → 开始任务 → 轨迹上报（触发偏离告警）→ 手写签名 → 完成 → AI 查询
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');
const URL = 'http://localhost:3000/driver-preview/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--lang=zh-CN'],
    defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  const shot = async (name, wait = 500) => {
    await sleep(wait);
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    console.log('shot', name);
  };

  await page.goto(URL, { waitUntil: 'networkidle2' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(900);
  await shot('21-driver-login', 300);

  // 登录
  await page.click('#btnLogin');
  await sleep(1500);
  await shot('22-driver-tasks', 400);

  // 扫码认定
  await page.evaluate(() => {
    // 选择“今日”的待认定任务（12-25 13:30 那条），与后端按当日匹配的规则一致
    const cards = [...document.querySelectorAll('#taskList .task-card')];
    const card = cards.find((c) => c.textContent.includes('12-25 13:30')) || cards[0];
    card?.querySelector('button[data-act="scan"]')?.click();
  });
  await sleep(900);
  await shot('23-driver-scan', 300);

  await page.click('#btnScan');
  await sleep(1800);
  await shot('24-driver-scan-result', 300);

  // 开始执行 → 地图跟踪
  await page.click('#btnStartNow');
  await sleep(4200);
  await shot('25-driver-track', 300);

  // 连续上报定位，第 9~11 个点驶离路线触发告警
  for (let i = 0; i < 11; i++) {
    await page.click('#btnReport');
    await sleep(450);
  }
  await sleep(1200);
  await shot('26-driver-track-alarm', 300);

  // 结束任务 → 手写签名（用鼠标在画板上真实书写一组连笔签名）
  await page.click('#btnFinish');
  await sleep(500);
  {
    const padEl = await page.$('#signPad');
    const box = padEl ? await padEl.boundingBox() : null;
    if (box) {
      const sx = box.width / 660;
      const sy = box.height / 380;
      const pt = (x, y) => ({ x: box.x + x * sx, y: box.y + y * sy });
      // 第一笔：姓名连笔主体
      await page.mouse.move(pt(80, 230).x, pt(80, 230).y);
      await page.mouse.down();
      for (let k = 1; k <= 96; k++) {
        const u = k / 96;
        const env = Math.sin(Math.PI * Math.min(1, u * 1.04));
        const x = 68 + u * 352 + Math.sin(u * 31) * 5;
        const y = 222
          - 62 * Math.exp(-Math.pow((u - 0.12) / 0.07, 2))
          + 30 * Math.exp(-Math.pow((u - 0.24) / 0.055, 2))
          - 70 * Math.exp(-Math.pow((u - 0.37) / 0.075, 2))
          + 36 * Math.exp(-Math.pow((u - 0.52) / 0.06, 2))
          - 54 * Math.exp(-Math.pow((u - 0.68) / 0.09, 2))
          + 14 * Math.sin(u * 52) * env;
        const q = pt(x, y);
        await page.mouse.move(q.x, q.y, { steps: 2 });
      }
      await page.mouse.up();
      // 第二笔：收笔回锋
      const s = pt(422, 236);
      await page.mouse.move(s.x, s.y);
      await page.mouse.down();
      for (let k = 1; k <= 26; k++) {
        const u = k / 26;
        const q = pt(422 + u * 66, 236 - 30 * Math.sin(u * Math.PI) + u * 16);
        await page.mouse.move(q.x, q.y, { steps: 2 });
      }
      await page.mouse.up();
    }
  }
  await sleep(300);
  await shot('27-driver-sign', 300);

  await page.click('#btnSignSubmit');
  await sleep(2000);
  await shot('28-driver-done', 300);

  await page.click('#btnDoneBack');
  await sleep(1200);

  // AI 助手
  await page.click('.tb-item[data-tab="ai"]');
  await sleep(500);
  await page.evaluate(() => {
    const chips = [...document.querySelectorAll('#aiChips .chip')];
    chips.find((c) => c.textContent.includes('今天的任务'))?.click();
  });
  await sleep(2000);
  await page.evaluate(() => {
    const chips = [...document.querySelectorAll('#aiChips .chip')];
    chips.find((c) => c.textContent.includes('下一个任务'))?.click();
  });
  await sleep(2000);
  await shot('29-driver-ai', 300);

  // 我的
  await page.click('.tb-item[data-tab="me"]');
  await sleep(700);
  await shot('30-driver-me', 300);

  console.log('page errors:', errors.length ? errors.slice(0, 5) : 'none');
  await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
