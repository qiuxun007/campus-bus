# -*- coding: utf-8 -*-
"""第二章（上）：2.1 开发准备 + 2.2 后端开发实现及提示词步骤"""


def H1(t): return ('h1', t)
def H2(t): return ('h2', t)
def H3(t): return ('h3', t)
def P(t): return ('p', t)
def P0(t): return ('p0', t)
def LEAD(label, text): return ('lead', label, text)
def B(items): return ('bullets', items)
def CODE(t): return ('code', t)
def PROMPT(title, text): return ('prompt', title, text)
def RES(text, label='测试效果：'): return ('result', text, label)
def NOTE(t): return ('note', t)
def IMG(path, cap, w=14.2): return ('image', path, cap, w)
def TBL(cap, headers, rows, widths=None): return ('table', cap, headers, rows, widths)
def Q(t): return ('quote', t)


def blocks():
    out = []
    a = out.append

    a(H1('第二章 项目开发实现及提示词步骤'))
    a(P('本章按照“开发准备—后端—后台管理端—司机移动端—集成测试”的顺序，完整记录系统的实现过程。每个功能点均给出开发时使用的提示词、关键代码与实现说明，以及实际运行得到的测试效果；对于提示词未能一次达到预期的情况，也记录了后续追问与修正的过程。提示词是开发过程的记录，个别早期要求后来做了简化或调整；关键代码片段是开发过程中的代表性节选，部分命名和实现可能早于最终版本，最终以工程源码为准。运行截图来自实际启动的系统；司机端截图未特别说明时来自 H5 备用演示页，正式端以 HBuilderX 连接 MuMu 的 uni-app x 工程为准。'))

    # ---------------------------------------------------------------- 2.1
    a(H2('2.1 开发准备与工程初始化'))
    a(H3('2.1.1 需求拆解与提示词策略'))
    a(P('在开始编码前，先把作业要求拆解为可独立验证的任务单元，再为每个单元设计提示词。课程要求包含三端（后端、Vue3 管理端、uni-app x 司机端）与一个 Agent 能力，若一次性把全部需求交给大模型，生成的代码往往结构混乱、接口不一致、无法运行。因此本项目采用“先定契约、再分模块、逐轮验证”的提示词策略，具体步骤如下。'))
    a(B([
        '第一步：先让模型输出接口契约与数据表草案。提示词中明确技术栈（Node.js + TypeScript + SQLite、Vue3 + TailwindCSS + Pinia、uni-app x）与业务对象，要求先列出数据表字段、REST 接口清单与状态枚举，人工确认后再生成代码。',
        '第二步：按文件粒度编写提示词。每次只要求实现一个文件或一个函数，输入输出类型、错误码、边界条件写清楚，输出代码后立即用 tsc 编译、用 curl 或脚本调用验证。',
        '第三步：把运行结果反馈给模型修正。遇到编译错误、字段不一致、时区偏差、权限拦截错误等问题，把报错原文与相关代码片段一起作为下一轮提示词，限定“只修改某文件、不改变其他接口”。',
        '第四步：用演示脚本与自动化截图验收。后端写 simulate 脚本跑通司机端全流程，管理端与司机端用浏览器自动化真实操作并截图，以截图结果反向检查界面与交互缺陷。',
        '第五步：提示词固化。将验证通过的提示词沉淀到本章各小节，后续同类页面（如校车/司机/路线管理）通过复用同一模板提示词生成，仅替换字段与接口名，保证风格与代码结构一致。',
    ]))
    a(P('提示词编写遵循四个要点：一是明确角色与约束，例如“你是熟悉 Vue3 + TypeScript 的前端工程师，只输出单文件组件代码”；二是给出数据契约，直接粘贴 TypeScript 接口定义，避免模型猜测字段名；三是说明交互细节与异常分支，例如空状态、加载态、403 提示；四是要求可验证，例如“保证 vue-tsc 通过”“接口返回需包含 distance 与 alarm”。'))
    a(TBL('表 2-1 提示词模板与适用场景',
          ['模板要素', '写法示例', '作用'],
          [
              ['角色设定', '你是熟悉 Node.js + TypeScript + Express 的后端工程师', '限定知识域与代码风格'],
              ['上下文', '现有 src/utils/geo.ts 已导出 distanceToPolyline(p, polyline)', '让模型复用已有工具而非重复造轮子'],
              ['任务描述', '在 taskService.ts 中实现 addTrackPoints，要求……', '明确文件与函数边界'],
              ['输入输出', '入参 (taskId, driverId, points[])，返回 { accepted, distance, deviation, alarm }', '避免类型与字段不一致'],
              ['约束条件', '仅修改该函数；不要引入新依赖；使用预编译语句', '控制改动范围，保证安全'],
              ['验收标准', '给出 3 条 curl 测试命令与预期状态码', '便于立即验证'],
          ],
          [2.6, 8.4, 4.2]))

    a(H3('2.1.2 后端工程初始化'))
    a(PROMPT('提示词（后端脚手架）：', '请为“校车接送任务管理系统”创建 Node.js + TypeScript 后端工程，目录为 backend。要求：1）使用 Express 4，TypeScript 严格模式（strict: true），编译到 dist，采用 CommonJS；2）数据库使用 Node 22 内置的 node:sqlite 的 DatabaseSync，数据文件放在 backend/data/campus-bus.db；3）依赖 jsonwebtoken、bcryptjs、qrcode、cors、dotenv；4）提供 dev/build/start/seed/simulate 五个脚本；5）拆分 src/config.ts、src/types.ts、src/app.ts、src/index.ts，app.ts 中挂载 /api/health 与全局错误处理中间件，统一响应格式 { code, message, data }；6）不要使用任何需要本地编译的依赖。请先输出 package.json、tsconfig.json、src/config.ts、src/utils/http.ts 与 src/app.ts。'))
    a(LEAD('提示词意图：', '一次性锁定运行环境、目录结构与响应契约，避免后续各路由各自定义返回格式。特别指定使用内置 node:sqlite，是因为课程演示机不便安装数据库服务与原生驱动；统一响应结构可让前端拦截器只写一次解包逻辑。'))
    a(CODE(r'''// package.json（节选）
{
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc -p tsconfig.json",
    "start": "node dist/index.js",
    "seed": "tsx src/db/seed.ts",
    "simulate": "tsx src/scripts/simulate.ts"
  },
  "dependencies": {
    "bcryptjs": "^2.4.3", "cors": "^2.8.5", "dotenv": "^16.4.5",
    "express": "^4.19.2", "jsonwebtoken": "^9.0.2", "qrcode": "^1.5.3"
  }
}

// tsconfig.json（节选）
{
  "compilerOptions": {
    "target": "ES2022", "module": "CommonJS", "outDir": "dist", "rootDir": "src",
    "strict": true, "esModuleInterop": true, "skipLibCheck": true, "types": ["node"]
  },
  "include": ["src/**/*.ts"]
}'''))
    a(P("统一响应工具封装在 src/utils/http.ts：AppError 携带 HTTP 状态码，asyncHandler 捕获异步异常并交给全局错误中间件，ok(res, data) 统一输出 200 的 { code: 0, message: 'ok', data }。全局错误中间件把 SQLite 的唯一约束错误转换为 409 提示“数据已存在，请勿重复提交”，把未知错误记录日志并返回 500，从而保证所有接口的错误格式一致。"))
    a(CODE(r'''// src/app.ts（节选）
app.use(cors());
app.use(express.json({ limit: '6mb' }));   // 手写签名以 Base64 图片提交，放宽体积限制
app.use('/api/auth', authRoutes);
app.use('/api', resourceRoutes);            // /api/buses /api/drivers /api/routes
app.use('/api/tasks', taskRoutes);
app.use('/api/driver', driverRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api', statsRoutes);               // /api/stats /api/alarms /api/agent/logs

app.use((err, _req, res, _next) => {
  let status = err instanceof AppError ? err.status : 500;
  let message = err?.message || '服务器内部错误';
  if (String(err?.message || '').includes('UNIQUE constraint failed')) {
    status = 409; message = '数据已存在，请勿重复提交';
  }
  res.status(status).json({ code: status, message, data: null });
});'''))
    a(RES('执行 npm install 后 tsc 编译通过，node dist/index.js 启动成功，访问 GET http://localhost:3000/api/health 返回 {"code":0,"message":"ok","data":{"time":"…"}}；访问不存在的 /api/xxx 返回 404 与中文提示。后续所有接口均按该契约输出，前端 axios 拦截器据此实现统一解包。'))

    a(H3('2.1.3 管理端与司机端工程初始化'))
    a(PROMPT('提示词（管理端脚手架）：', '请创建后台管理端 admin-web：Vue 3.5 + TypeScript + Vite 5 + TailwindCSS 3.4 + Pinia 2 + Vue Router 4（hash 模式）+ Leaflet 1.9 + ECharts 5 + axios。要求：1）Tailwind 自定义 brand 与 ink 色板、阴影 card 与字体栈，集中到 src/style.css 定义 .card/.btn/.btn-primary/.btn-ghost/.btn-danger/.input/.label/.tag/.nav-item 等组件类；2）vite.config.ts 配置 @ 别名，开发端口 5173 并将 /api 代理到 http://localhost:3000，preview 端口 4173 同样代理；3）src/types.ts 定义 UserInfo、Bus、Driver、RouteItem、Task、TrackPoint、Alarm、TaskDetail、Overview 等接口；4）不要引入 UI 组件库，全部手写组件并用 Tailwind 排版。'))
    a(PROMPT('提示词（司机端脚手架）：', '请按 uni-app x 工程规范创建司机端 driver-app：使用 .uvue 页面与 .uts 脚本、强类型（UTS）。要求：1）manifest.json 申请定位（ACCESS_FINE_LOCATION）与扫码相关能力，页面采用自定义导航栏；2）pages.json 注册 7 个页面：login、tasks、scan、track、sign、ai、profile，全局样式设为浅色背景与蓝色主色；3）utils/request.uts 封装 get/post，条件编译 H5 使用 http://localhost:3000/api，Android App 默认使用 http://10.39.156.29:3000/api（MuMu 连接的开发电脑 WLAN 地址），并统一携带 Bearer Token；4）utils/auth.uts 负责 token 与用户信息的本地持久化；5）静态目录放置地图标记图片。先输出 manifest.json、pages.json 与 utils/request.uts。'))
    a(LEAD('提示词意图：', '两端脚手架的提示词均把“设计令牌”和“请求封装”放在最前面：管理端先建立 Tailwind 语义类，避免各个页面样式散乱；司机端先明确条件编译的 BASE_URL 与鉴权头，避免真机/模拟器/H5 三种环境地址不一致。uni-app x 的 UTS 语法与标准 TS 有差异，提示词中特别强调类型标注与 .uts 后缀，可以减少后续改造成本。'))
    a(CODE(r'''// admin-web/vite.config.ts（节选）
export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
  preview: { port: 4173, proxy: { '/api': 'http://localhost:3000' } },
});

// admin-web/tailwind.config.js（节选）
theme: {
  extend: {
    colors: { brand: { 50:'#eff6ff', 500:'#3b82f6', 600:'#2563eb', 700:'#1d4ed8' } },
    boxShadow: { card: '0 1px 2px rgba(15,23,42,.04), 0 8px 24px rgba(15,23,42,.06)' },
  },
}'''))
    a(CODE(r'''// driver-app/utils/config.uts（节选）
// #ifdef H5
export const DEFAULT_BASE_URL: string = 'http://localhost:3000/api'
// #endif
// #ifndef H5
export const DEFAULT_BASE_URL: string = 'http://10.39.156.29:3000/api'
// #endif

// driver-app/utils/request.uts（节选）
function request(method: RequestMethod, url: string, data: any | null): Promise<any> {
  return new Promise<any>((resolve, reject) => {
    const header: UTSJSONObject = { 'Content-Type': 'application/json' }
    const token = getToken()
    if (token != '') header['Authorization'] = 'Bearer ' + token
    const options: RequestOptions<ApiResult> = {
      url: getBaseUrl() + url, method: method, data: data, header: header, timeout: 20000,
      success: (res: RequestSuccess<ApiResult>) => {
        const body = res.data
        if (body == null) { reject(new Error('服务器返回数据异常')); return }
        if (body.code == 0) { resolve(body.data); return }
        if (body.code == 401 && !url.startsWith('/auth/login')) {
          clearAuth(); uni.reLaunch({ url: '/pages/login/login' })
        }
        reject(new Error(body.message))
      },
      fail: (err: RequestFail) => reject(new Error('网络请求失败：' + err.errMsg))
    }
    uni.request<ApiResult>(options)
  })
}'''))
    a(RES('管理端 npm install 后 npx vue-tsc --noEmit 与 npm run build 均通过，vite preview 启动后页面可访问；司机端工程结构、manifest 权限与 7 个页面路由配置完成。Android 端默认后端地址按 MuMu 连接场景调整为 10.39.156.29:3000，登录页仍可在运行时修改地址。两端统一使用 { code, message, data } 解包规则，后续联调时未再出现返回结构不一致的问题。'))

    # ---------------------------------------------------------------- 2.2
    a(H2('2.2 后端开发实现及提示词步骤'))
    a(P('后端是整个系统的业务核心，承担身份认证、基础资料维护、任务状态机、二维码认定、轨迹偏离判定、统计分析与 Agent 工具调用等职责。本节按照依赖关系从数据层到接口层逐项说明实现过程。'))

    # 2.2.1
    a(H3('2.2.1 数据库表结构与演示数据初始化'))
    a(PROMPT('提示词（数据库建模）：', '请在 backend/src/db/schema.ts 中用 CREATE TABLE IF NOT EXISTS 定义 8 张 SQLite 表：admins、drivers、buses、routes、tasks、track_points、alarms、agent_logs，字段如下：\n- admins(id, username UNIQUE, password_hash, name, created_at)\n- drivers(id, employee_no UNIQUE, name, phone UNIQUE, password_hash, license_no, status DEFAULT active, created_at)\n- buses(id, plate_no UNIQUE, model, seats, qr_code UNIQUE, status DEFAULT idle, remark, created_at)\n- routes(id, name, description, waypoints TEXT 存 JSON, deviation_threshold INTEGER DEFAULT 120, color, created_at)\n- tasks(id, task_no UNIQUE, title, direction, bus_id, driver_id 可空, route_id, start_time, end_time, status DEFAULT pending, signature, sign_time, assigned_at, verified_at, started_at, finished_at, deviation_count DEFAULT 0, remark, created_at)\n- track_points(id, task_id, lng, lat, speed, accuracy, deviation DEFAULT 0, distance, recorded_at)\n- alarms(id, task_id, type, level, message, lng, lat, distance, handled DEFAULT 0, handled_at, created_at)\n- agent_logs(id, role, user_id, question, answer, tool_trace, mode, created_at)\n要求：tasks 的 bus_id/driver_id/route_id 外键引用对应表，track_points 与 alarms 的 task_id 外键带 ON DELETE CASCADE；为 track_points(task_id, recorded_at) 与 alarms(task_id) 建索引。另外请写 src/db/index.ts 封装 DatabaseSync，暴露 all/get/run/transaction/exec 方法。'))
    a(LEAD('提示词意图：', '让模型按“实体—字段—约束—索引”的清单直接产出可执行 DDL，减少手工建表遗漏。明确级联删除是因为管理员删除任务时需要同时清理轨迹与告警；明确时间字段统一用 TEXT（ISO 字符串）是为了与 JSON 传输格式一致，且字符串可直接比较大小。'))
    a(CODE(r'''// src/db/schema.ts（节选）
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT '去程',
  bus_id INTEGER NOT NULL REFERENCES buses(id),
  driver_id INTEGER REFERENCES drivers(id),
  route_id INTEGER NOT NULL REFERENCES routes(id),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  signature TEXT,
  sign_time TEXT,
  assigned_at TEXT,
  verified_at TEXT,
  started_at TEXT,
  finished_at TEXT,
  deviation_count INTEGER NOT NULL DEFAULT 0,
  remark TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_track_task_time ON track_points(task_id, recorded_at);
CREATE INDEX IF NOT EXISTS idx_alarm_task ON alarms(task_id);

CREATE TABLE IF NOT EXISTS track_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  lng REAL NOT NULL, lat REAL NOT NULL,
  speed REAL DEFAULT 0, accuracy REAL DEFAULT 10,
  deviation INTEGER NOT NULL DEFAULT 0, distance REAL DEFAULT 0,
  recorded_at TEXT NOT NULL
);'''))
    a(P('数据库访问层 src/db/index.ts 使用 Node 22 的 node:sqlite：构造 DatabaseSync 后执行 PRAGMA foreign_keys = ON 与 journal_mode = WAL，all/get/run 直接转发到底层预编译语句；transaction 方法用 BEGIN/COMMIT/ROLLBACK 包裹回调，发生异常时回滚，用于轨迹批量写入与告警生成。'))
    a(PROMPT('提示词（演示数据）：', '请编写 src/db/seed.ts，可重复执行（先清空业务表再插入）。要求生成：1）管理员 admin/admin123（教务管理员）；2）5 名司机，手机号 13800001001~13800001005，初始密码 123456，其中前 4 人在岗、第 5 人请假，姓名分别为张伟、李强、王磊、刘洋、陈刚；3）4 辆校车，车牌鄂A·H2101、鄂A·H2102、鄂A·H2105、鄂A·H2108，二维码格式 BUS|车牌|密钥，密钥取 HUST01~HUST04，其中 1 辆运行中、1 辆维修中；4）3 条路线，使用武汉校区附近的真实经纬度作为途经点：东校区通勤专线（8 点、阈值 120 米、蓝色）、主校区—同济医学院通勤线（18 点、阈值 200 米、青色）、校内循环线（9 点、阈值 100 米、紫色，含回头路段）；5）任务围绕今天动态生成：过去 6 天每天 3 个已完成任务并带 20~24 个插值轨迹点；昨天额外 1 个已取消；今天共 7 个任务，含 2 个已完成（带签名 dataURL 与轨迹）、1 个执行中（22 个轨迹点、2 个告警其中 1 个已处理）、2 个已分派、1 个待分派、1 个已认定；明天 3 个已分派。用 dayOffset(n) 按东八区日期相对今天计算，便于任何日期运行演示。'))
    a(LEAD('提示词意图：', '演示数据必须随运行日期自动“鲜活”，否则次日演示时“今日任务”为空。因此提示词要求所有日期相对今天计算，且执行中任务自带轨迹与一条未处理告警，使运行总览、任务跟踪、告警中心一启动就有内容可看。未处理的告警用于展示告警处理功能与侧栏角标。'))
    a(CODE(r'''// src/db/seed.ts（节选）
const today = new Date();
function dayOffset(n: number, hour: number, minute: number) {
  const d = new Date(today.getTime() + n * 24 * 3600 * 1000 + 8 * 3600 * 1000);
  const day = d.toISOString().slice(0, 10);
  return new Date(`${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+08:00`).toISOString();
}

// 轨迹点按路线折线等距插值，执行中任务在第 9~12 点施加约 420 米的横向偏移模拟偏离
const pts = route.waypoints;
for (let i = 0; i < 22; i++) {
  const s = (totalLen * i) / (22 - 1);
  const p = interpolateAlong(pts, s);
  const off = i >= 8 && i <= 11 ? offsetPoint(p, 420, p.bearing + 90) : null;
  trackPoints.push({ lng: off ? off.lng : p.lng, lat: off ? off.lat : p.lat, i });
}'''))
    a(RES('npm run seed 执行成功，控制台输出管理员、5 名司机、4 辆校车、3 条路线与约 30 个任务及对应轨迹、告警。用管理员登录后台，运行总览显示今日任务 7 个、完成 2 个、执行中 1 个、未处理告警 1 条，任务列表中今日任务状态分布与种子一致；重复执行 seed 不产生重复数据。'))

    # 2.2.2
    a(H3('2.2.2 通用工具层：地理计算、令牌与统一响应'))
    a(PROMPT('提示词（地理工具）：', '请在 backend/src/utils/geo.ts 实现地理计算工具并导出：LngLat 接口、haversine(a,b) 球面距离（米）、pointToSegment(p,a,b) 点到线段最短距离、distanceToPolyline(p,polyline) 点到折线最短距离、polylineLength、interpolateAlong(polyline,s) 沿线插值（返回 lng/lat/bearing）、bearingBetween、offsetPoint(p,dist,bearing) 沿法向偏移。要求：pointToSegment 先把经纬度投影到 p 所在纬度的局部平面（每度经度 111320*cos(lat) 米，每度纬度 110540 米），再计算垂足参数 t 并 clamp 到 [0,1]，返回欧氏距离；不要依赖任何第三方地理库；函数需处理折线只有 1 个点或重复点的情况。'))
    a(LEAD('提示词意图：', '项目只需要“点到折线距离”与“沿线插值”两类计算，引入 turf.js 等库会增大体积且难以在报告中说明原理，因此要求手写并在提示词中写明投影公式与 clamp 细节。把平面投影放在 p 所在纬度，可在校园尺度（数公里）获得厘米级精度，足够支撑 100~200 米阈值的偏离判定。'))
    a(CODE(r'''// src/utils/geo.ts（节选）
export function pointToSegment(p: LngLat, a: LngLat, b: LngLat): number {
  const latRad = p.lat * RAD;
  const mPerLng = 111320 * Math.cos(latRad);
  const mPerLat = 110540;
  const ax = (a.lng - p.lng) * mPerLng, ay = (a.lat - p.lat) * mPerLat;
  const bx = (b.lng - p.lng) * mPerLng, by = (b.lat - p.lat) * mPerLat;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : -(ax * dx + ay * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.sqrt(cx * cx + cy * cy);
}

export function distanceToPolyline(p: LngLat, polyline: LngLat[]): number {
  if (polyline.length === 0) return Number.POSITIVE_INFINITY;
  if (polyline.length === 1) return haversine(p, polyline[0]);
  let min = Number.POSITIVE_INFINITY;
  for (let i = 0; i < polyline.length - 1; i++) {
    const d = pointToSegment(p, polyline[i], polyline[i + 1]);
    if (d < min) min = d;
  }
  return min;
}'''))
    a(P('令牌与响应工具在提示词中同步生成：src/utils/jwt.ts 读取 config.jwtSecret 与有效期，用 jsonwebtoken 签发 { uid, role, name } 并在校验失败时抛出错误；src/utils/http.ts 定义 HttpCode、AppError(message, status=400)、asyncHandler 与 ok。'))
    a(PROMPT("提示词（令牌与响应）：", "请实现 src/utils/jwt.ts：signToken(payload) 使用 HS256 与 config.jwtSecret，默认有效期 12h（config.jwtExpiresIn）；verifyToken(token) 校验并返回 JwtPayload，失败时抛出 Error。同时实现 src/utils/http.ts：AppError 继承 Error 并带 status 字段；asyncHandler 包装 async 路由处理函数，把 Promise rejection 转发给 next；ok(res, data, message='ok') 返回 { code: 0, message, data }；parsePage(query) 解析 page 与 pageSize（默认 1 与 10，最大 100）。所有时间字符串统一用 new Date().toISOString() 生成。"))
    a(RES('编译通过，编写临时脚本验证：对两条相交折线取折线外一点，distanceToPolyline 返回值与地图测距误差小于 1 米；对同一折线端点外延长线上的点，垂足正确落在端点（t 被 clamp）；签发令牌后可正确解出 uid 与 role，篡改令牌抛出异常。'))

    # 2.2.3
    a(H3('2.2.3 身份认证与基于角色的接口鉴权'))
    a(PROMPT('提示词（认证与鉴权）：', '请实现管理员与司机统一的登录接口 POST /api/auth/login：入参 { username, password, role? }；若不传 role，先按管理员用户名查 admins 表并用 bcrypt.compareSync 校验密码，未命中再按 drivers 表的 phone 或 employee_no 查询；若传入 role=admin 或 role=driver，则只校验对应表并在失败时返回 401“管理员账号或密码错误”/“司机账号或密码错误”；司机状态非 active 时返回 403“该司机账号已停用（请假）”；登录成功签发 JWT 并返回 { token, user: { id, name, username, employeeNo?, role, roleText } }。另实现 GET /api/auth/me 根据 req.user 返回最新用户信息。\n再实现 src/middleware/auth.ts：auth 中间件读取 Authorization: Bearer <token>，缺失或无效返回 401；requireRole(...roles) 校验 req.user.role，不匹配返回 403“当前身份无权访问该资源”。'))
    a(LEAD('提示词意图：', '登录接口同时服务两端，但用 role 区分校验路径，避免司机手机号与管理员用户名重名时串号；司机请假状态在登录时直接拦截，减少后续操作失败。中间件层面只做“认证+粗粒度角色”，细粒度数据归属留给服务层，这一分层在提示词中明确，避免控制器里堆砌条件判断。'))
    a(CODE(r'''// src/routes/auth.routes.ts（节选）
if (!role || role === 'admin') {
  const admin = db.get<any>('SELECT * FROM admins WHERE username = ?', String(username).trim());
  if (admin && bcrypt.compareSync(String(password), admin.password_hash)) {
    const token = signToken({ uid: admin.id, role: 'admin', name: admin.name });
    return ok(res, { token, user: { id: admin.id, name: admin.name, username: admin.username, role: 'admin', roleText: '后台管理员' } });
  }
  if (role === 'admin') throw new AppError('管理员账号或密码错误', 401);
}
if (!role || role === 'driver') {
  const driver = db.get<any>('SELECT * FROM drivers WHERE phone = ? OR employee_no = ?',
    String(username).trim(), String(username).trim());
  if (driver && bcrypt.compareSync(String(password), driver.password_hash)) {
    if (driver.status !== 'active') throw new AppError('该司机账号已停用（请假），请联系管理员', 403);
    const token = signToken({ uid: driver.id, role: 'driver', name: driver.name });
    return ok(res, { token, user: { id: driver.id, name: driver.name, username: driver.phone,
      employeeNo: driver.employee_no, role: 'driver', roleText: '校车司机' } });
  }
  if (role === 'driver') throw new AppError('司机账号或密码错误', 401);
}

// src/middleware/auth.ts（节选）
export function auth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return next(new AppError('未登录或登录已失效，请重新登录', 401));
  try { req.user = verifyToken(token); next(); }
  catch { next(new AppError('登录凭证无效或已过期，请重新登录', 401)); }
}
export function requireRole(...roles: Role[]) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError('未登录', 401));
    if (!roles.includes(req.user.role)) return next(new AppError('当前身份无权访问该资源', 403));
    next();
  };
}'''))
    a(P('路由挂载时需要特别注意：资源路由与统计路由都挂载在 /api 前缀下，如果直接写 router.use(auth, requireRole(\'admin\'))，会把同一挂载点后续的 /api/driver 与 /api/agent 请求一并拦截。因此提示词修正为“仅对指定路径前缀应用管理员中间件”。'))
    a(CODE(r'''// src/routes/resource.routes.ts
router.use(['/buses', '/drivers', '/routes'], auth, requireRole('admin'));

// src/routes/stats.routes.ts
router.use(['/stats', '/alarms', '/agent/logs'], auth, requireRole('admin'));'''))
    a(RES('用 curl 验证：管理员 admin/admin123 登录返回 code 0 与 token；司机 13800001001/123456 登录成功，role 为 driver；错误密码返回 401；请假司机 13800001005 登录返回 403 并提示账号已停用；不带令牌访问 /api/tasks 返回 401；用司机令牌访问 /api/tasks 返回 403“当前身份无权访问该资源”，访问 /api/driver/tasks 正常返回数据。'))

    # 2.2.4
    a(H3('2.2.4 基础资料接口：校车、司机、路线与二维码'))
    a(PROMPT('提示词（基础资料）：', '请在 src/routes/resource.routes.ts 实现管理员专用的基础资料接口：1）校车 GET /api/buses（支持 keyword 按车牌/车型模糊、status 过滤，返回列表并附带当前是否有执行中任务）、POST /api/buses（plateNo、model、seats、remark，自动生成三段式 qr_code = `BUS|${plateNo}|${secret}` 入库；二维码图片由查看接口按 qr_code 生成，同一车牌重复时返回 409 中文提示）、PUT /api/buses/:id、DELETE /api/buses/:id（存在关联任务时拒绝删除）、GET /api/buses/:id/qrcode（返回 { plateNo, qrContent, dataUrl }）；2）司机 GET/POST/PUT/DELETE /api/drivers，支持 keyword（姓名/手机号/工号）、status 过滤，新增与编辑时密码用 bcrypt.hashSync(…, 10) 加密，编辑时 password 为空表示不修改，支持 PATCH 或 PUT 切换 status 为 active/leave；3）路线 GET/POST/PUT/DELETE /api/routes，字段 name、description、waypoints（[{lng,lat}] 至少 2 个点）、deviationThreshold（提交时限制在 30~1000 米）、color；列表返回时附带最近使用任务数。所有写操作仅管理员可用。'))
    a(LEAD('提示词意图：', '基础资料接口数量多但模式相近，提示词把字段校验、密码加密、二维码生成、删除保护集中在一条指令中，并要求返回中文错误信息，保证前端可以直接 toast 展示。二维码内容包含密钥，既满足“扫校车二维码认定任务”的课程要求，也防止仅凭车牌伪造。'))
    a(CODE(r'''// src/routes/resource.routes.ts（节选：校车新增与二维码）
function makeBusQr(plateNo: string): string {
  const secret = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `BUS|${plateNo}|${secret}`;
}

router.post('/buses', asyncHandler(async (req, res) => {
  const { plateNo, model, seats, status, remark } = req.body || {};
  if (!plateNo || !model) throw new AppError('车牌号与车型为必填项');
  if (!Number.isInteger(Number(seats)) || Number(seats) <= 0) throw new AppError('座位数必须为正整数');
  if (db.get('SELECT id FROM buses WHERE plate_no = ?', plateNo)) throw new AppError('该车牌号已存在', 409);
  const nextPlate = String(plateNo).toUpperCase().trim();
  const r = db.run(
    `INSERT INTO buses (plate_no, model, seats, qr_code, status, remark, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    nextPlate, model, Number(seats), makeBusQr(nextPlate), status || 'idle', remark || null, new Date().toISOString(),
  );
  ok(res, db.get('SELECT * FROM buses WHERE id = ?', r.id), '校车创建成功');
}));

router.get('/buses/:id/qrcode', asyncHandler(async (req, res) => {
  const bus = db.get<any>('SELECT * FROM buses WHERE id = ?', Number(req.params.id));
  if (!bus) throw new AppError('校车不存在', 404);
  const dataUrl = await QRCode.toDataURL(bus.qr_code, { width: 320, margin: 1, errorCorrectionLevel: 'M' });
  ok(res, { plateNo: bus.plate_no, qrContent: bus.qr_code, dataUrl });
}));'''))
    a(RES('管理员登录后调用 GET /api/buses 返回 4 辆车及状态；POST 新增车牌重复时返回 409“该车牌号已存在”；GET /api/buses/1/qrcode 返回 PNG DataURL，前端弹窗中显示二维码并标注“校车二维码 · 鄂A·H2101”；新增司机后密码以 $2a$10 开头存储，数据库中查不到明文；删除存在任务关联的校车返回 409。'))

    # 2.2.5
    a(H3('2.2.5 任务管理：创建、冲突校验、分派、改派与取消'))
    a(PROMPT('提示词（任务服务）：', '请在 src/services/taskService.ts 实现任务核心服务：1）listTasks(q) 支持 status、busId、driverId、routeId、date（东八区自然日）、keyword（标题/任务编号/车牌）、upcoming（仅取当前时间之后最近一条）、page、pageSize，返回 { total, page, pageSize, list }，list 中每个任务 join 出车牌、车型、路线名、路线颜色、偏离阈值、路线途经点、司机姓名与手机号；2）getTaskDetail(id) 返回任务及按时间排序的 points 和按时间倒序的 alarms；3）createTask(input) 校验标题/校车/路线/起止时间必填、结束晚于开始、校车与路线存在、司机存在且在岗，然后用同一时间区间的重叠判断（bus_id 或 driver_id 相同、状态在 pending/assigned/verified/running 且 start_time < 新结束 且 end_time > 新开始）检测冲突并返回 409，冲突提示包含冲突任务编号与标题；任务编号规则为 CB + YYYYMMDD + 3 位当日流水，流水号取当日已有编号的最大值加 1（删除旧任务后不会重号），指定司机时状态置为 assigned 并写 assigned_at，否则 pending；4）assignTask(id, driverId, busId?) 仅允许 pending/assigned 状态改派，校验司机在岗与冲突；5）cancelTask(id, reason?) 允许未完成任务取消并记录“取消原因：…”，已完成不可取消；6）deleteTask(id) 仅允许 pending/assigned/cancelled 删除。所有时间字段用 ISO 字符串，日期区间用 localDayRange 按东八区换算。'))
    a(LEAD('提示词意图：', '任务创建与改派最容易出错的是时间冲突与任务编号生成：提示词直接用 SQL 重叠条件“start_time < 新结束 AND end_time > 新开始”表达区间相交，避免边界条件写错；任务编号取当日最大编号加 1，即使删除了末尾任务也不会重号。日期筛选特别强调东八区换算，是因为 SQLite 中 start_time 存 UTC，若直接按 substr(start_time,1,10) 过滤，晚上 8 点后的任务会错到第二天。'))
    a(CODE(r'''// src/services/taskService.ts（节选）
function assertNoConflict(field: 'bus_id' | 'driver_id', id: number, start: string, end: string, excludeTaskId = 0) {
  const conflict = db.get<any>(
    `SELECT id, task_no, title FROM tasks
     WHERE ${field} = ? AND id <> ? AND status IN ('pending','assigned','verified','running')
       AND start_time < ? AND end_time > ? LIMIT 1`,
    id, excludeTaskId, end, start,
  );
  if (conflict) {
    throw new AppError(
      `时间冲突：${field === 'bus_id' ? '该车辆' : '该司机'}在所选时段已安排任务 ${conflict.task_no}（${conflict.title}）`, 409);
  }
}

function nextTaskNo(dateStr: string): string {
  const day = dateStr.slice(0, 10).replace(/-/g, '');
  const row = db.get<{ task_no: string | null }>(
    'SELECT MAX(task_no) AS task_no FROM tasks WHERE task_no LIKE ?',
    `CB${day}%`,
  );
  const lastSeq = row && row.task_no ? Number(row.task_no.slice(-3)) : 0;
  return `CB${day}${String((Number.isFinite(lastSeq) ? lastSeq : 0) + 1).padStart(3, '0')}`;
}

export function localDayRange(dateStr: string) {
  const start = new Date(`${dateStr}T00:00:00+08:00`);
  const end = new Date(start.getTime() + 24 * 3600 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}'''))
    a(P('路由层 src/routes/task.routes.ts 将服务暴露为 REST 接口：GET /api/tasks、GET /api/tasks/:id、POST /api/tasks、POST /api/tasks/:id/assign、POST /api/tasks/:id/cancel、DELETE /api/tasks/:id，其中任务列表与详情同时允许管理员与司机访问（司机访问时由前端使用司机专用接口，后端另有隔离），写操作统一 requireRole(\'admin\')。'))
    a(RES('用 curl 创建任务：指定车辆 1、司机 1、路线 1、今天 14:00~15:00，返回 CB202612250xx 且状态 assigned；再创建同车同时段任务返回 409“时间冲突：该车辆在所选时段已安排任务 CB…（…）”；结束时间早于开始时间返回“结束时间必须晚于起始时间”；对已完成任务调用 cancel 返回“已完成的任务不能取消”；对待分派任务 assign 司机 2 后状态变为 assigned 并写入 assigned_at，任务详情中可看到当前分派司机和分派时间（系统不保存历史改派记录）。'))

    # 2.2.6
    a(H3('2.2.6 司机端接口：扫码认定、开始执行与手写签名结束'))
    a(PROMPT('提示词（司机端服务）：', '请在 taskService.ts 与 src/routes/driver.routes.ts 实现司机端接口（路由前缀 /api/driver，全部要求 auth + requireRole(\'driver\')）：\n1）GET /api/driver/tasks：返回当前司机本人的任务（按开始时间倒序，支持 status 过滤），并附带 stats：{ todayTotal, todo（待认定+已认定数）, running, completed（今日已完成） }；\n2）GET /api/driver/tasks/:id：仅当 task.driver_id === 当前司机时返回详情与轨迹、告警，否则 403（未分派任务也不能通过该接口读取）；\n3）POST /api/driver/tasks/verify：入参 { qrContent }，必须严格解析为三段 BUS|车牌|密钥，缺失任何一段或密钥不匹配都拒绝，在该车当日状态为 pending/assigned/verified 且 driver_id 为空或等于当前司机的任务中，按开始时间与当前时间差最小取一条；任务置为 verified、写入 driver_id 与 verified_at；若该车当日任务已分派他人返回 403 并提示任务编号与司机姓名；若无任务返回 404；若已是本人已认定任务提示可直接开始；\n4）POST /api/driver/tasks/:id/start：仅本人任务且状态为 verified 才可执行，置为 running、写 started_at、校车状态 running；\n5）POST /api/driver/tasks/:id/finish：仅本人且 running，必须提交 signature（以 data:image/ 开头且长度≥300 的 Base64 图片），置为 completed、写 signature/sign_time/finished_at，校车恢复 idle。\n所有越权访问统一返回 403，状态不满足返回 400 并给出中文原因。'))
    a(LEAD('提示词意图：', '司机端接口的每条路径都在提示词中写死“归属校验 + 状态前置校验”，因为这是演示时老师最可能追问的点。扫码认定要求“按开始时间与当前时刻差最小匹配”，保证司机中午扫码时优先命中 13:30 的任务而不是 16:30 的任务；同时把密钥比对写进条件，避免伪造二维码。'))
    a(CODE(r'''// src/services/taskService.ts（节选：二维码认定）
export function verifyTaskByQr(qrContent: string, driverId: number) {
  const raw = String(qrContent || '').trim();
  const parts = raw.split('|');
  if (parts.length !== 3 || parts[0] !== 'BUS' || !parts[1] || !parts[2]) {
    throw new AppError('无效的校车二维码，内容应为 BUS|车牌号|密钥', 400);
  }
  const bus = db.get<any>('SELECT * FROM buses WHERE plate_no = ?', parts[1]);
  if (!bus) throw new AppError('二维码对应的校车不存在', 404);
  if (bus.qr_code !== raw) throw new AppError('二维码密钥校验失败，请扫描车身上的最新二维码', 400);

  const { start, end } = localDayRange(todayStr());
  const candidates = db.all<any>(
    `SELECT t.*, b.plate_no, r.name AS route_name FROM tasks t
     JOIN buses b ON b.id = t.bus_id JOIN routes r ON r.id = t.route_id
     WHERE t.bus_id = ? AND t.start_time >= ? AND t.start_time < ?
       AND t.status IN ('pending','assigned','verified') AND (t.driver_id IS NULL OR t.driver_id = ?)
     ORDER BY ABS(strftime('%s', t.start_time) - strftime('%s', ?)) ASC LIMIT 1`,
    bus.id, start, end, driverId, new Date().toISOString(),
  );
  const task = candidates[0];
  if (!task) {
    const other = db.get<any>(
      `SELECT t.task_no, d.name AS driver_name FROM tasks t LEFT JOIN drivers d ON d.id = t.driver_id
       WHERE t.bus_id = ? AND t.start_time >= ? AND t.start_time < ? AND t.status IN ('pending','assigned','verified') LIMIT 1`,
      bus.id, start, end);
    if (other) throw new AppError(`该车辆当前任务 ${other.task_no} 已分派给司机 ${other.driver_name}，不能由他人认定`, 403);
    throw new AppError('未找到该车辆今日待认定的接送任务，请联系管理员创建或分派任务', 404);
  }
  db.run(`UPDATE tasks SET driver_id = ?, status = 'verified', verified_at = ? WHERE id = ?`,
    driverId, new Date().toISOString(), task.id);
  return getTaskDetail(task.id);
}'''))
    a(CODE(r'''// src/services/taskService.ts（节选：手写签名结束）
export function finishTask(id: number, driverId: number, signature: string) {
  const task = db.get<TaskRow>('SELECT * FROM tasks WHERE id = ?', id);
  if (!task) throw new AppError('任务不存在', 404);
  if (task.driver_id !== driverId) throw new AppError('无权操作他人的任务', 403);
  if (task.status !== 'running') throw new AppError('只有执行中的任务才能结束', 400);
  if (!signature || !signature.startsWith('data:image/') || signature.length < 300) {
    throw new AppError('请先完成手写签名后再结束任务', 400);
  }
  const now = new Date().toISOString();
  db.run(`UPDATE tasks SET status = 'completed', signature = ?, sign_time = ?, finished_at = ? WHERE id = ?`,
    signature, now, now, id);
  db.run(`UPDATE buses SET status = 'idle' WHERE id = ?`, task.bus_id);
  return getTaskDetail(id);
}'''))
    a(RES('使用司机 13800001001 登录后调用 GET /api/driver/tasks 返回本人任务与 stats；提交错误二维码或缺少密钥的 BUS|车牌号 返回 400“无效的校车二维码，内容应为 BUS|车牌号|密钥”，伪造密钥返回 400“二维码密钥校验失败”；扫描已分派给其他司机的车辆返回 403 并提示对应司机；认定成功后任务状态为 verified 且 verified_at 有值；未认定直接 start 返回 400“任务需先扫码认定后才能开始”；签名传空字符串返回 400“请先完成手写签名后再结束任务”，提交 Base64 签名后任务变为 completed，校车状态回到 idle。'))

    # 2.2.7
    a(H3('2.2.7 轨迹上报与路线偏离告警'))
    a(PROMPT('提示词（轨迹与告警）：', '请在 taskService.ts 实现 addTrackPoints(taskId, driverId, points[]) 并在 driver.routes.ts 暴露 POST /api/driver/tasks/:id/points（入参 { points: [{ lng, lat, speed?, accuracy?, recordedAt? }] }）。规则：1）仅任务所属司机可上报，仅 running 状态可上报；2）在事务中逐点写入 track_points：用 distanceToPolyline 计算点到路线折线最短距离（米），d > 路线 deviation_threshold 时 deviation=1，distance 四舍五入保留 1 位小数；3）当 deviation=1 时，查询该任务最近 2 个轨迹点的 deviation 字段，若全部为 1（即末尾连续 2 个偏离点）且该任务 3 分钟内没有未处理的 route_deviation 告警，则插入 alarms（type=route_deviation、level=warning、message=“校车偏离规划路线约 N 米（阈值 T 米）”、lng/lat/distance、handled=0），并将 tasks.deviation_count 加 1；4）返回 { accepted, distance, deviation, alarm }，alarm 为本次新建的告警对象或 null。另实现 GET /api/driver/tasks/:id 已含轨迹，供司机端回显。'))
    a(LEAD('提示词意图：', '偏离判定是系统“报警”功能的技术核心，提示词把算法步骤、去重窗口、返回字段写得很细，避免模型写出“每点偏离都报警”的朴素实现。连续 2 点才报警可过滤单点 GPS 漂移；3 分钟未处理去重可避免司机持续偏离时产生几十条重复告警；事务保证轨迹与告警、偏离计数的一致性。'))
    a(CODE(r'''// src/services/taskService.ts（节选：addTrackPoints 核心循环）
const result = db.transaction(() => {
  let alarmCreated: AlarmRow | null = null;
  let lastDistance = 0, lastDeviation = false;
  for (const p of points) {
    const lng = Number(p.lng), lat = Number(p.lat);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
    const recordedAt = p.recordedAt ? new Date(p.recordedAt).toISOString() : new Date().toISOString();
    const distance = distanceToPolyline({ lng, lat }, polyline);
    const deviation = distance > threshold ? 1 : 0;
    db.run(
      `INSERT INTO track_points (task_id, lng, lat, speed, accuracy, deviation, distance, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      taskId, lng, lat, Number(p.speed || 0), Number(p.accuracy || 10),
      deviation, Math.round(distance * 10) / 10, recordedAt,
    );
    lastDistance = distance; lastDeviation = !!deviation;
    if (deviation) {
      const recent = db.all<{ deviation: number }>(
        'SELECT deviation FROM track_points WHERE task_id = ? ORDER BY id DESC LIMIT 2', taskId);
      if (recent.every((r) => r.deviation === 1)) {
        const active = db.get<any>(
          `SELECT id FROM alarms WHERE task_id = ? AND type = 'route_deviation' AND handled = 0 AND created_at >= ?`,
          taskId, new Date(Date.now() - 3 * 60 * 1000).toISOString());
        if (!active) {
          const msg = `校车偏离规划路线约 ${Math.round(distance)} 米（阈值 ${threshold} 米）`;
          const ins = db.run(
            `INSERT INTO alarms (task_id, type, level, message, lng, lat, distance, handled, created_at)
             VALUES (?, 'route_deviation', 'warning', ?, ?, ?, ?, 0, ?)`,
            taskId, msg, lng, lat, Math.round(distance), recordedAt);
          db.run('UPDATE tasks SET deviation_count = deviation_count + 1 WHERE id = ?', taskId);
          alarmCreated = db.get<AlarmRow>('SELECT * FROM alarms WHERE id = ?', ins.id) || null;
        }
      }
    }
  }
  return { accepted: points.length, distance: Math.round(lastDistance * 10) / 10, deviation: lastDeviation, alarm: alarmCreated };
});'''))
    a(RES('在司机端跟踪页对执行中任务连续上报 22 个定位点，其中第 9~12 点横向偏移约 420 米：前 8 点返回 deviation=false、alarm=null；第 9 点仅 1 个偏离点不报警；第 10 点返回 deviation=true、distance≈420、alarm 为新建告警；第 11、12 点返回 deviation=true 但 alarm=null（3 分钟内已存在未处理告警，去重生效）；任务详情中 deviation_count 为 1，alarms 表仅 1 条未处理记录，管理端任务跟踪页地图上对应位置出现红色告警点。'))

    # 2.2.8
    a(H3('2.2.8 统计分析接口'))
    a(PROMPT("提示词（统计接口）：", "请实现 src/services/statsService.ts 的 getOverview() 与 GET /api/stats/overview（管理员）。返回结构：1）today：东八区今日日期；2）todayTotal、todayCompleted、todayRunning、todayPending（当日待分派+已分派数）；3）totalTasks、completedAll、completionRate（全部任务完成率 = 已完成/总任务数，保留 1 位小数）；4）distribution：六个状态各自的 { status, label, count }；5）trend：近 7 天（含今日）每天的 { date(MM-DD), total, completed, cancelled }，无数据补 0；6）driverRank：全部司机按已完成数降序的 { id, name, employee_no, total, completed, deviations }；7）routeUsage：各路线 { id, name, color, total, completed }；8）busTotal、busRunning、driverTotal、driverActive、alarmUnhandled、alarmToday。所有按日期统计用 localDayRange 换算为东八区自然日的 UTC 区间 [start,end) 比较 start_time，避免按 date(start_time) 统计产生时区偏差。告警接口 GET /api/alarms 支持 handled 过滤与分页，POST /api/alarms/:id/handle 入参 { handled: boolean } 更新处理状态与 handled_at；GET /api/agent/logs 分页返回对话日志。"))
    a(LEAD('提示词意图：', '仪表盘需要多个维度的数字与图表，若让前端分别请求多个接口会闪烁且难聚合。提示词要求一个 overview 一次返回全部统计，并明确规定每个字段的名称与含义，前端 ECharts 与 KPI 卡片直接绑定即可。近 7 日趋势要求缺口补 0，避免某天无任务时图表断线。'))
    a(CODE(r'''// src/services/statsService.ts（节选）
const statuses: TaskStatus[] = ['pending', 'assigned', 'verified', 'running', 'completed', 'cancelled'];
const distribution = statuses.map((s) => ({
  status: s,
  label: TASK_STATUS_TEXT[s],
  count: countStatus(s),
}));

// 近 7 日趋势：逐日查询后补齐无数据的日期，区间按东八区自然日换算
const trend: { date: string; total: number; completed: number; cancelled: number }[] = [];
for (let i = 6; i >= 0; i--) {
  const d = todayStr(new Date(Date.now() - i * 24 * 3600 * 1000));
  const range = localDayRange(d);
  const row = db.get<any>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
            SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
     FROM tasks WHERE start_time >= ? AND start_time < ?`,
    range.start,
    range.end,
  );
  trend.push({ date: d.slice(5), total: row.total, completed: row.completed || 0, cancelled: row.cancelled || 0 });
}'''))
    a(RES('管理员请求 GET /api/stats/overview：today=2026-12-25、todayTotal=7、todayCompleted=2、todayRunning=1、todayPending=3，totalTasks=29、completedAll=20、completionRate=69，distribution 六项之和为 29 且与数据库任务状态分布一致；trend 返回 7 条（date 为 12-19 至 12-25），前 6 天各为 total=3、completed=3，昨日 total=4、completed=3、cancelled=1，今日 total=7、completed=2；alarmUnhandled=1、alarmToday=1。告警列表按“未处理”筛选返回 1 条；调用 handle 接口后 handled=1、handled_at 写入时间，未处理数变为 0，侧栏角标同步消失。'))

    # 2.2.9
    a(H3('2.2.9 大模型 Agent 与数据库工具调用'))
    a(PROMPT('提示词（Agent 服务）：', '请在 src/services/agentService.ts 实现智能查询 Agent：\n1）定义 4 个 Function Calling 工具：query_tasks(status, date, driver_name, plate_no, keyword, upcoming, limit)、get_task_detail(task_no)、task_statistics(date)、list_alarms(only_unhandled)；每个工具都要有清晰的中文 description 与参数 JSON Schema；\n2）executeTool(name, args, ctx) 把工具映射到 taskService/statsService/db 的实际查询：query_tasks 把中文状态名映射为 pending/assigned/verified/running/completed/cancelled，支持 driver_name 模糊匹配司机、plate_no 匹配车牌、upcoming 只取当前时间之后最近一条；**权限隔离：ctx.role 为 driver 时强制 filters.driverId = ctx.uid，若司机指定他人姓名直接返回空结果与说明；get_task_detail 遇他人任务抛 403；task_statistics 对司机只统计本人任务；list_alarms 对司机在 SQL 阶段按 driver_id 过滤，不能先取全局前 10 条再过滤**；\n3）systemPrompt 说明当前日期（东八区 YYYY-MM-DD）、当前用户角色与数据范围，要求模型必须调用工具获取真实数据、不得编造编号/时间/数量、回答用简体中文先结论后明细、空结果要明确说明、回答不超过 200 字；\n4）runAgentWithLlm 使用 fetch 调用 `${LLM_BASE_URL}/chat/completions`，带 tools 与 tool_choice=auto，最多 5 轮：模型返回 tool_calls 则逐个执行并把结果作为 role=tool 消息回填，无 tool_calls 则输出最终回答；\n5）runAgent 在未配置 LLM_API_KEY 或调用异常时降级为 localAgent（正则识别任务编号/告警/统计/今天明天昨天/完成状态/下一个任务/车牌与司机名等意图，调用同样的 executeTool 生成回答），回答中返回 mode（llm 或 local）与 toolTrace 数组（name、args、summary）；6）每次对话写入 agent_logs 表（role、user_id、question、answer、tool_trace、mode、created_at）。时间展示统一格式化为东八区 YYYY-MM-DD HH:mm。'))
    a(LEAD('提示词意图：', 'Agent 的难点不在调模型，而在“可控”：一是工具必须查到真数据，二是司机不能借自然语言越权。提示词用加粗规则要求权限隔离并在工具执行器中落实；同时要求保留 toolTrace 并在前端展示，让演示时能清楚看到“模型调用了哪个数据库接口、参数是什么、返回多少条”。降级路径则保证没有 API Key 的教室环境也能完成演示。'))
    a(CODE(r'''// src/services/agentService.ts（节选：权限隔离与工具调用循环）
case 'query_tasks': {
  const filters: any = {
    status: STATUS_FROM_TEXT[String(args.status || '')] || undefined,
    date: args.date || undefined, keyword: args.keyword || undefined,
    page: 1, pageSize: args.upcoming ? 1 : Math.min(20, Math.max(1, Number(args.limit || 8))),
  };
  if (ctx.role === 'driver') filters.driverId = ctx.uid;   // 司机只能查询本人任务
  if (args.driver_name) {
    const d = db.get<any>('SELECT id, name FROM drivers WHERE name LIKE ? LIMIT 1', `%${args.driver_name}%`);
    if (!d) return { data: { total: 0, list: [] }, summary: `未找到司机“${args.driver_name}”` };
    if (ctx.role === 'driver' && d.id !== ctx.uid) {
      return { data: { total: 0, list: [] }, summary: '司机无权查询其他司机的任务' };
    }
    filters.driverId = d.id;
  }
  const res = listTasks(filters);
  return { data: { total: res.total, list: res.list.map(brief) }, summary: `query_tasks(${JSON.stringify(args)}) → 共 ${res.total} 条` };
}

export async function runAgent(question: string, ctx: AgentContext): Promise<AgentResult> {
  let result: AgentResult;
  if (!config.llm.apiKey) result = localAgent(question, ctx);
  else {
    try { result = await runAgentWithLlm(question, ctx); }
    catch (err: any) {
      result = localAgent(question, ctx);
      result.answer += `\n（大模型调用失败，已自动切换本地查询：${err?.message?.slice(0, 80) || '未知错误'}）`;
    }
  }
  logAgent(ctx, question, result);
  return result;
}'''))
    a(CODE(r'''// runAgentWithLlm：多轮工具调用（节选）
for (let round = 0; round < 5; round++) {
  const msg = await chatCompletion(messages, true);
  messages.push(msg);
  const toolCalls = msg.tool_calls || [];
  if (!toolCalls.length) return { answer: String(msg.content || '').trim(), mode: 'llm', toolTrace: trace };
  for (const tc of toolCalls) {
    const args = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
    try {
      const { data, summary } = executeTool(tc.function.name, args, ctx);
      trace.push({ name: tc.function.name, args, summary });
      messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(data) });
    } catch (e: any) {
      trace.push({ name: tc.function.name, args, summary: `调用失败：${e.message}` });
      messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify({ error: e.message }) });
    }
  }
}'''))
    a(P('除大模型调用外，本地降级解析 localAgent 也经过多轮提示词打磨：第一版只能识别带“今天”的问题；追问“请支持任务编号查询、告警查询、统计查询、以及‘我的下一个任务’这种说法，管理员还可以按司机姓名和车牌号查询”后，形成了任务编号正则、告警/统计关键词、日期与状态关键词、车牌正则与司机姓名匹配的规则，并统一调用 executeTool，使 llm 与 local 两种模式的返回结构与工具轨迹完全一致。'))
    a(RES('配置 LLM_API_KEY 后，在后台智能问答中提问“今天有多少个接送任务？”：Agent 调用 task_statistics，trace 显示工具名、参数与返回摘要，回答列出当日任务总数、已完成数、状态分布、在岗司机与未处理告警；提问“查询张伟今天的任务”调用 query_tasks{driver_name:"张伟",date:"2026-12-25"} 并逐条列出任务编号、路线、时间与状态。司机端提问“我今天的任务有哪些”“我的下一个任务是什么”，Agent 强制按本人司机编号过滤，仅返回本人任务；司机问“我完成了几趟任务”时只返回本人任务总数、已完成数和完成率等个人统计；在司机端尝试询问其他司机姓名时回答“司机无权查询其他司机的任务”。移除密钥后同一提问由本地解析给出同样正确的结论，mode 标记为 local，agent_logs 中可查到每次问答记录。'))

    # 2.2.10
    a(H3('2.2.10 后端联调脚本与问题修复'))
    a(PROMPT('提示词（联调脚本）：', '请编写 src/scripts/simulate.ts 作为司机端全流程联调脚本：1）用司机 13800001001/123456 登录拿到 token；2）查询我的任务，优先选取状态为 assigned 或 pending 且开始时间靠近当前时间的任务；若该任务尚未认定，则用该车二维码内容（从路线/种子约定或调用管理端接口获取）调用 verify；3）若任务状态不是 running 则调用 start；4）把任务的路线折线等距插值为 24 个定位点，其中中段 4 个点横向偏移约 220 米，分批（每批 3 个）调用 points 上报，打印每次响应的 distance、deviation 与是否生成 alarm；5）调用 finish 提交一段 SVG 转为 dataURL 的模拟签名；6）最后查询任务详情打印状态、轨迹点数、告警数量与签名长度。脚本需要幂等：已认定/已执行/已完成的任务能自动跳过对应步骤。'))
    a(LEAD('提示词意图：', '前后端联调前先用脚本把后端主流程跑通，可以尽早暴露接口契约与状态机问题；要求幂等是为了在调试过程中反复执行而不必每次重新 seed。打印每批上报的 distance/deviation 便于确认偏离判定与去重逻辑。'))
    a(CODE(r'''// src/scripts/simulate.ts（节选）
const login = await call('POST', '/auth/login', { username: '13800001001', password: '123456', role: 'driver' }, '');
const token = login.token;
let task = pickTask(await call('GET', '/driver/tasks?pageSize=50', null, token));
if (task.status === 'pending' || task.status === 'assigned') {
  task = await call('POST', '/driver/tasks/verify', { qrContent: qrOf(task.plate_no) }, token);
}
if (task.status === 'verified') task = await call('POST', `/driver/tasks/${task.id}/start`, null, token);
for (let i = 0; i < 24; i += 3) {
  const batch = buildPoints(task, i, 3);     // 第 10~13 点横向偏移约 220 米
  const r = await call('POST', `/driver/tasks/${task.id}/points`, { points: batch }, token);
  console.log(`batch ${i}: distance=${r.distance} deviation=${r.deviation} alarm=${r.alarm ? r.alarm.message : '无'}`);
}
const done = await call('POST', `/driver/tasks/${task.id}/finish`, { signature: demoSignature() }, token);
console.log('任务完成：', done.task_no, done.status_text, '轨迹点', done.points.length, '告警', done.alarms.length);'''))
    a(RES('npm run simulate 输出显示：登录成功、命中已分派任务并完成认定、开始执行，前几批上报 distance 约 3~12 米 deviation=false；偏移批次返回 distance≈220、deviation=true，其中第 2 个连续偏离批次生成告警“校车偏离规划路线约 220 米（阈值 120 米）”，后续批次不再重复告警；提交签名后任务变为“已完成”，轨迹点 24 个、告警 1 条、签名长度 1000 以上。'))
    a(Q('开发过程中后端的主要问题与修复'))
    a(TBL('表 2-2 后端开发问题与解决记录',
          ['序号', '问题现象', '原因分析', '解决方式'],
          [
              ['B1', '数据库文件生成在工程上级目录，seed 与运行读到不同库', 'config.ts 中用相对 __dirname 的 .. 路径少了一层，解析到了 web期末/data', '改为 path.resolve(__dirname, \'..\', \'data\', \'campus-bus.db\')，删除错误目录并重新 seed'],
              ['B2', '司机登录后访问 /api/driver/tasks 返回 403“当前身份无权访问该资源”', 'resource.routes.ts、stats.routes.ts 挂在 /api 下，却使用无路径限定的 router.use(auth, requireRole(\'admin\'))，拦截了所有后续路由', '改为 router.use([\'/buses\',\'/drivers\',\'/routes\'], auth, requireRole(\'admin\')) 与统计路由同理，仅对指定前缀生效'],
              ['B3', 'Agent 回答中的任务时间比实际早 8 小时', '后端存储为 UTC ISO 字符串，回答直接截取字符串导致显示 UTC 时间', '在 agentService.ts 新增 fmtLocal(iso)，统一加 8 小时并格式化为 YYYY-MM-DD HH:mm，替换所有 brief/detail/alarm/localAgent 中的时间输出'],
              ['B4', 'simulate 重复执行时提示“任务已完成认定”“只有执行中的任务才能结束”', '脚本未判断任务当前状态直接调用 verify/start', '脚本先查询任务状态，仅 pending/assigned 才认定、非 running 才 start，实现幂等执行'],
              ['B5', 'seed 编译报 TS2345，dayOffset 参数类型不匹配', '调用 dayOffset(a) 时误传任务对象而非 a.dayOffset 数字', '修正为 dayOffset(a.dayOffset)，并重新编译运行 seed'],
              ['B6', '删除校车时出现英文外键错误', '全局错误中间件未翻译 SQLite 的 FOREIGN KEY constraint failed', '在 app.ts 错误中间件中识别该信息并返回 409“存在关联数据，操作被拒绝”'],
          ],
          [1.1, 4.2, 5.0, 4.9]))

    return out
