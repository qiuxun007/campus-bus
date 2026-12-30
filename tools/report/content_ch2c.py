# -*- coding: utf-8 -*-
"""第二章（下）：2.4 司机移动端开发实现 + 2.5 系统集成测试与验证"""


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
def IMG(path, cap, w=8.2): return ('image', path, cap, w)
def TBL(cap, headers, rows, widths=None): return ('table', cap, headers, rows, widths)
def Q(t): return ('quote', t)


def blocks():
    out = []
    a = out.append

    a(H2('2.4 司机移动端（uni-app x）开发实现及提示词步骤'))
    a(P('司机移动端使用 uni-app x 实现，页面为 .uvue 单文件组件，逻辑与工具使用 .uts 强类型脚本。移动端聚焦司机出车时的真实操作路径：登录 → 查看本人任务 → 扫描校车二维码认定 → 开始执行并在行驶中持续上报定位 → 如发生偏离即时收到告警 → 到达后手写签名结束任务；同时可通过 AI 助手用自然语言查询本人任务。正式端通过 HBuilderX 连接 MuMu 模拟器运行：HBuilderX 导入 driver-app，MuMu 的 ADB 端口为 16384，连接后运行到 Android App 基座。工程在 tools/driver-preview 下另有 H5 备用演示页，由后端静态托管，接口与业务逻辑复用正式端；但它的扫码是内置测试数据模拟、定位上报为手动按钮，页面入口和个人中心也与正式 App 存在差异，不能当作正式提交的 uni-app x 端。本节未特别说明的司机截图来自该备用页 390×844 视口；正式 App 的功能以相应 .uvue 源码和 HBuilderX + MuMu 验证为准。'))

    # 2.4.1
    a(H3('2.4.1 工程结构与页面路由配置'))
    a(PROMPT('提示词（司机端工程结构）：', '请按 uni-app x 规范搭建 driver-app：1）manifest.json 配置应用名称“校车通司机端”、版本、Android/iOS 权限（ACCESS_FINE_LOCATION、ACCESS_COARSE_LOCATION、CAMERA），声明定位、扫码、地图模块；2）pages.json 注册 7 个页面并配置自定义导航栏（navigationStyle: custom）：pages/login/login（登录）、pages/tasks/tasks（我的任务）、pages/scan/scan（扫码认定）、pages/track/track（路线跟踪）、pages/sign/sign（手写签名）、pages/ai/ai（AI 助手）、pages/profile/profile（个人中心）；全局窗口背景 #f1f5f9，主色 #2563eb；3）main.uts 与 App.uvue 保持最小启动逻辑；4）types/index.uts 定义 UserInfo、Bus、RouteItem、TaskItem、TaskDetail、TrackPoint、Alarm、MyTaskResult、ReportResult、AgentReply 等强类型；5）utils/auth.uts 提供 getToken/getUser/saveAuth/clearAuth，使用 uni.getStorageSync/setStorageSync 持久化；utils/geo.uts 提供 Point 类型、haversine、pointToSegment、distanceToPolyline、fmtTime、fmtDate；static 目录放置 marker-bus.png 与 marker-alarm.png 两个 64×64 圆形标记图标。'))
    a(LEAD('提示词意图：', 'uni-app x 对页面类型与 API 类型要求比普通 uni-app 更严格，提示词中把类型文件与工具文件先行列出，后续页面只引用不重复定义。页面使用自定义导航栏，是为了让移动端视觉更贴近原生 App；地理工具与后端保持同一套算法，便于前端在本地判断与展示。'))
    a(CODE(r'''// pages.json（节选）
{
  "pages": [
    { "path": "pages/login/login", "style": { "navigationBarTitleText": "司机登录", "navigationStyle": "custom" } },
    { "path": "pages/tasks/tasks", "style": { "navigationBarTitleText": "我的接送任务", "enablePullDownRefresh": true } },
    { "path": "pages/scan/scan", "style": { "navigationBarTitleText": "扫码认定" } },
    { "path": "pages/track/track", "style": { "navigationBarTitleText": "路线跟踪" } },
    { "path": "pages/sign/sign", "style": { "navigationBarTitleText": "手写签名" } },
    { "path": "pages/ai/ai", "style": { "navigationBarTitleText": "AI 智能助手" } },
    { "path": "pages/profile/profile", "style": { "navigationBarTitleText": "我的" } }
  ],
  "globalStyle": { "navigationBarTitleText": "校车司机端", "navigationBarBackgroundColor": "#2563eb", "backgroundColor": "#f4f6fb" }
}'''))
    a(CODE(r'''// driver-app/types/index.uts（节选）
export type UserInfo = {
  id: number
  name: string
  username: string
  role: string
  roleText: string
  employeeNo: string
}
export type TaskItem = {
  id: number
  task_no: string
  title: string
  direction: string
  status: string
  status_text: string
  start_time: string
  end_time: string
  plate_no: string
  bus_model: string
  route_name: string
  route_color: string
  driver_name: string | null
  deviation_count: number
  deviation_threshold: number
  signature: string | null
}'''))
    a(RES('工程可被 HBuilderX 识别为 uni-app x 项目，pages.json 中 7 个页面路由与 manifest 权限配置完整；types 与 utils 文件类型检查无错误，静态标记资源存在。正式 App 通过 HBuilderX 5.38 编出过 Android App 基座缓存；H5 备用页也有 7 个主要界面和底部标签栏，但扫码/定位为模拟交互，不能替代正式端。'))

    # 2.4.2
    a(H3('2.4.2 请求层、类型与登录态'))
    a(PROMPT('提示词（司机端请求层）：', '请完善 driver-app/utils/request.uts 与 utils/auth.uts：1）默认地址使用条件编译：H5 为 http://localhost:3000/api，Android App 为 http://10.39.156.29:3000/api（MuMu 连接时的电脑 WLAN 地址），并允许在登录页修改；2）request(method,url,data) 返回 Promise，自动在 header 中附加 Authorization: Bearer <token>，超时 20 秒；success 回调中解析 body.code：0 时 resolve(body.data)；401 时 clearAuth 并 uni.reLaunch 到登录页；其它 code reject(new Error(body.message))；fail 时 reject 网络错误；3）封装业务函数：login(username,password) 调用 /auth/login 并 saveAuth；fetchMe()；fetchMyTasks()=GET /driver/tasks?pageSize=50；fetchTaskDetail(id)；verifyByQr(qrContent)=POST /driver/tasks/verify；startTask(id)；reportPoints(id, points)=POST /driver/tasks/:id/points；finishTask(id, signature)；askAgent(question)=POST /agent/chat；logout() 清除本地凭证；4）utils/auth.uts 用 uni.getStorageSync/setStorageSync 存取 token 与 user。'))
    a(LEAD('提示词意图：', '与后台管理端一样，司机端所有页面共用一套请求封装，页面只调用语义化业务函数。提示词中明确 401 统一跳登录页并清凭证，保证令牌过期时司机不会卡在加载状态；同时把“多端地址差异”注释写入代码，便于换环境调试。'))
    a(CODE(r'''// utils/request.uts（节选：业务接口）
export function fetchMyTasks(): Promise<MyTaskResult> {
  return get('/driver/tasks?pageSize=50').then((data: any): MyTaskResult => {
    const res = JSON.parseObject<MyTaskResult>(JSON.stringify(data))
    if (res == null) throw new Error('任务列表解析失败')
    return res!
  })
}
export function verifyByQr(qrContent: string): Promise<TaskDetail> {
  return post('/driver/tasks/verify', { qrContent: qrContent }).then((data: any): TaskDetail => {
    const res = JSON.parseObject<TaskDetail>(JSON.stringify(data))
    if (res == null) throw new Error('任务数据解析失败')
    return res!
  })
}
export function startTask(id: number): Promise<TaskDetail> {
  return post('/driver/tasks/' + id + '/start', {}).then((data: any): TaskDetail => {
    const res = JSON.parseObject<TaskDetail>(JSON.stringify(data))
    if (res == null) throw new Error('任务数据解析失败')
    return res!
  })
}
export function reportPoints(id: number, points: any[]): Promise<ReportResult> {
  return post('/driver/tasks/' + id + '/points', { points: points }).then((data: any): ReportResult => {
    const res = JSON.parseObject<ReportResult>(JSON.stringify(data))
    if (res == null) throw new Error('轨迹上报响应解析失败')
    return res!
  })
}'''))
    a(RES('在 H5 备用页与正式 App 的请求层中验证：登录成功后 token 与 user 写入本地存储，刷新页面仍保持登录；请求自动携带 Bearer 头，后端正确识别司机身份；手动清除 token 后访问任意页面被重定向到登录页；网络中断时提示“网络请求失败”。正式端默认连接 10.39.156.29:3000，MuMu 中可通过登录页“服务器地址”切换到 127.0.0.1:3000（配合 adb reverse）。'))

    # 2.4.3
    a(H3('2.4.3 登录与我的任务列表'))
    a(PROMPT('提示词（登录页与任务列表）：', '请实现 pages/login/login.uvue：顶部品牌区（圆形校车图标、标题“校车司机端”、副标题“校车接送任务管理系统”），表单卡片包含手机号/工号输入框、密码输入框、蓝色“登录”按钮（loading 时禁用并显示“登录中…”），底部说明演示账号 13800001001 / 123456；登录成功 saveAuth 后使用 uni.reLaunch 进入 tasks 页面，失败用 uni.showToast 展示后端中文消息（例如请假司机提示“该司机账号已停用”）。\n请实现 pages/tasks/tasks.uvue：顶部蓝色渐变头部显示“您好，{司机姓名}”、工号，下方统计区四格：今日任务、待执行、执行中、已完成，取自接口 stats；状态筛选为“全部 / 待执行 / 已完成”三个标签；任务卡片列表：卡片顶部显示任务编号、标题与状态胶囊标签，中部显示校车车牌与车型、运行路线（左侧色条）、计划时间起止，底部按状态显示操作按钮——已分派显示“扫码认定”，已认定显示“开始任务”，执行中显示“继续跟踪”，已完成显示“查看签名”；支持下拉刷新（onPullDownRefresh）与页面显示时刷新（onShow）；点击已认定/执行中任务进入 track，已完成进入 sign?mode=view，已分派进入 scan 或通过顶部“扫码认定”快捷入口进入扫码页；空列表显示“暂无可展示的接送任务”。'))
    a(LEAD('提示词意图：', '司机端任务卡片把“状态对应的下一步操作”直接做成按钮，司机无需理解状态机也不需要记忆入口；头部四格统计让司机一打开就知道今天还有几趟、完成了几趟。提示词明确 onShow 与下拉刷新，避免从扫码页返回后列表状态还是旧的（这是实际调试中遇到的常见问题）。'))
    a(CODE(r'''// pages/tasks/tasks.uvue（节选：加载与状态操作）
const tasks = ref<TaskItem[]>([])
const filter = ref<string>('')
const stats = ref<DriverStats>({ todayTotal: 0, todo: 0, running: 0, completed: 0 })

async function load() {
  loading.value = true
  try {
    const res = await fetchMyTasks()
    tasks.value = res.list
    stats.value = res.stats
  } catch (e) {
    uni.showToast({ title: (e as Error).message, icon: 'none' })
  } finally {
    loading.value = false
  }
}

onShow(() => {
  const user = getUser()
  if (user == null) { uni.reLaunch({ url: '/pages/login/login' }); return }
  userName.value = user.name
  employeeNo.value = user.employeeNo
  load()
})

function goTrack(t: TaskCard) {
  uni.navigateTo({ url: '/pages/track/track?id=' + t.id })
}
function handleStart(t: TaskCard) {
  startTask(t.id).then(() => uni.navigateTo({ url: '/pages/track/track?id=' + t.id }))
}'''))
    a(IMG('21-driver-login.png', '图 2-14 司机端登录页', 8.0))
    a(IMG('22-driver-tasks.png', '图 2-15 司机端“我的任务”页（头部统计、状态筛选与任务卡片）', 8.0))
    a(RES('司机 13800001001 登录后进入任务列表，顶部显示“张伟，您好”、工号 D2026001 与四格统计（截图时今日任务 2、待执行 2、执行中 0、已完成 7，与后端返回一致）；状态筛选在全部/待执行/已完成之间切换正常，任务卡片按状态显示“扫码认定”“开始任务”“继续跟踪”“查看签名”等操作按钮；从任务页返回时 onShow 会刷新状态，下拉刷新有效。'))

    # 2.4.4
    a(H3('2.4.4 扫码认定'))
    a(PROMPT('提示词（扫码认定页）：', '请实现 pages/scan/scan.uvue：1）页面上方为扫码区域：带四角边框与扫描线的取景框、提示文案“将校车车身上的二维码放入框内，即可认定对应的接送任务”；2）主按钮“扫描校车二维码”调用 uni.scanCode({ onlyFromCamera: false, scanType: [\'qrCode\'] })，成功拿到 result 后调用 handleQr(result) 完成认定；扫描失败或取消时给出温和提示；3）为便于没有摄像头的 MuMu 模拟器调试，下方常驻“手动认定”输入区：输入框（粘贴或输入 BUS|车牌号|密钥）与“手动认定”按钮，同样调用 handleQr；4）认定成功后显示结果面板：绿色对勾、“任务认定成功”标题、副标题“校车二维码校验通过 · {车牌}”；信息卡列出任务名称、任务编号、运行路线、计划时间、当前状态（已认定蓝色高亮）；底部两个按钮“返回”和“开始执行任务”，点击“开始执行任务”调用 startTask(id) 成功后跳转 track 页；5）认定失败时用 toast 展示后端中文原因（如“车辆当前任务已分派给其他司机”）；6）页面使用深色背景和自定义返回，不依赖底部标签栏。'))
    a(LEAD('提示词意图：', '扫码页同时提供真实扫码与手动输入两条路径，是在测试环境没有摄像头时为保证可演示而加入的实用设计。认定成功面板直接给出“开始执行任务”按钮，把“认定→开始执行”两步连起来，符合司机到车旁扫码后立即出车的真实动作。'))
    a(CODE(r'''// pages/scan/scan.uvue（节选：扫码与认定）
function startScan() {
  if (scanning.value) return
  scanning.value = true
  uni.scanCode({
    onlyFromCamera: false,
    scanType: ['qrCode'],
    success: (res: ScanCodeSuccess) => { scanning.value = false; handleQr(res.result) },
    fail: (_err: ScanCodeFail) => {
      scanning.value = false
      uni.showToast({ title: '已取消扫码或扫码失败，请重试', icon: 'none' })
    }
  })
}

async function handleQr(qrContent: string) {
  uni.showLoading({ title: '正在校验二维码…' })
  try {
    result.value = await verifyByQr(qrContent)
    uni.hideLoading()
    uni.showToast({ title: '任务认定成功', icon: 'success' })
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: (e as Error).message, icon: 'none' })
  }
}

function submitManual() {
  if (manualCode.value.trim() == '') { uni.showToast({ title: '请先输入二维码内容', icon: 'none' }); return }
  handleQr(manualCode.value.trim())
}'''))
    a(IMG('23-driver-scan.png', '图 2-16 司机端扫码认定页（H5 备用页；正式 App 下方有手动认定输入区）', 8.0))
    a(IMG('24-driver-scan-result.png', '图 2-17 扫码认定成功面板（任务信息与“开始执行任务”）', 8.0))
    a(RES('H5 备用页点击扫码按钮会提交内置测试内容“BUS|鄂A·H2101|HUST01”（模拟摄像头识别），后端匹配到当日该车分派给张伟的任务并置为已认定；正式 App 可用真实扫码，MuMu 无摄像头时用手动认定输入框提交同样内容。输入不存在的车辆、错误密钥或缺少密钥的三段格式时，后端分别返回“二维码对应的校车不存在”“二维码密钥校验失败”或“无效的校车二维码，内容应为 BUS|车牌号|密钥”；扫描其他司机已分派的任务返回 403 并提示对应司机。'))

    # 2.4.5
    a(H3('2.4.5 路线跟踪与偏离报警'))
    a(PROMPT('提示词（路线跟踪页）：', '请实现 pages/track/track.uvue：1）页面主体为 map 组件（占满剩余高度，show-location 可开），传入 markers 与 polyline：polyline 绘制规划路线（路线颜色、宽度 6、圆角）与已行驶轨迹（橙色，仅当轨迹点 ≥ 2）；markers 包括校车当前位置（marker-bus.png）、路线起点与告警位置（marker-alarm.png）；2）顶部半透明信息卡：任务标题、任务编号、校车车牌、路线名、状态标签、已上报点数与当前距路线距离；3）跟踪逻辑：任务状态为 running 时立即开始定位循环，调用 uni.getLocation({ type: \'gcj02\', success }) 获取 lng/lat/speed/accuracy，组装 points 批量调用 reportPoints(id, [p])；成功后将返回点追加到本地轨迹；定位间隔 8 秒，使用 setInterval 并在 onHide/onUnload 中 clearInterval，重新显示页面时（onShow）恢复；首次进入页面先拉取详情回显历史轨迹与告警；4）偏离提示：当 reportPoints 返回 deviation === true 时，在页面顶部滑出红色横幅“路线偏离告警：偏离规划路线约 N 米”，并 uni.showModal 展示告警详情（如果返回了新建的 alarm）；连续偏离但未新建告警时横幅保留；告警期间仍要继续自动上报，车辆驶回路线后才能自动消除横幅；5）底部操作栏：显示“结束任务并签名”主按钮，点击后停止定位并跳转 sign?id=；6）页面 onHide/onUnload 停止定位定时器，避免后台耗电；7）地图与信息卡在移动端小屏上布局紧凑，不出现横向滚动。'))
    a(LEAD('提示词意图：', '跟踪页是司机端最复杂的页面，提示词把“地图元素、定位循环、上报返回处理、生命周期清理”逐项列出。特别强调首次进入先回显历史轨迹、每次上报只增量追加，避免地图标记重复或丢失；偏离时同时使用顶部横幅与弹窗，使司机在驾驶场景下也能明显感知。'))
    a(CODE(r'''// pages/track/track.uvue（节选：定位上报循环）
let timer: number = 0
let elapsedTimer: number = 0
let autoLocate: boolean = true

function startTimers() {
  if (timer > 0) clearInterval(timer)
  timer = setInterval(() => {
    // 告警横幅显示期间仍继续上报，否则驶回路线后无法自动恢复
    if (autoLocate && !reporting.value) autoReport()
  }, 8000)
}

function stopTimers() {
  if (timer > 0) { clearInterval(timer); timer = 0 }
  if (elapsedTimer > 0) { clearInterval(elapsedTimer); elapsedTimer = 0 }
}

onShow(() => {
  if (task.value != null && task.value!.status == 'running') {
    autoLocate = true
    startTimers()
  }
})
onHide(() => { autoLocate = false; stopTimers() })
onUnload(() => { autoLocate = false; stopTimers() })'''))
    a(IMG('25-driver-track.png', '图 2-18 司机端路线跟踪页（规划路线、车辆位置与底部结束任务入口）', 8.0))
    a(IMG('26-driver-track-alarm.png', '图 2-19 司机端路线偏离告警（顶部红色横幅与告警弹窗，地图显示偏离位置）', 8.0))
    a(RES('司机进入执行中任务的跟踪页：地图显示规划路线与校车标记，页面顶部卡片显示任务与距路线距离；正式 App 每 8 秒自动上报一次定位，轨迹以橙色折线增长；车辆行驶到偏离路段时，首次偏离后第二次偏离触发后端告警，页面顶部出现红色横幅并弹出告警详情，地图上出现红色告警标记；告警横幅出现期间仍继续自动上报，后续偏离不再重复弹窗但横幅保留，驶回后消失；退出或切后台时定时器停止，返回后恢复。H5 备用页没有自动定时器，截图由点击“上报当前位置”逐次生成。'))

    # 2.4.6
    a(H3('2.4.6 手写签名与任务结束'))
    a(PROMPT('提示词（手写签名页）：', '请实现 pages/sign/sign.uvue，支持两种模式：1）签名模式（默认，接收 id 参数）：顶部导航栏返回按钮与标题“手写签名”；任务卡片显示标题、编号·车牌·路线与提示“请确认行程无异常后手写签名，签名将作为完成任务的凭证”；中部为白色签名板 canvas（高度约 220px，横线底纹），上方有占位文字“请在此处手写签名”（有笔画后隐藏）；手指触摸（touchstart/touchmove/touchend）和鼠标事件在 canvas 上绘制平滑蓝色线条（round 端点与连接、颜色 #1e3a8a）；底部两个按钮“清除重写”与“提交签名并完成任务”；提交前检查 hasStroke，未签名提示“请先手写签名”；提交时取 UniCanvasElement 的 toDataURL，补全 data:image/png;base64 后调用 finishTask(id, dataURL)，成功 toast 后 reLaunch 回任务列表；提交中按钮禁用；失败 toast 提示后端原因；2）只读查看模式（接收 mode=view）：隐藏画布，改为显示任务卡片、签名图片（widthFix）与“签署时间：…”；无签名时显示“该任务暂无签名记录”；3）注意 canvas 触摸坐标需减去画布在屏幕中的偏移（通过 uni.createSelectorQuery 获取 boundingClientRect），否则签名位置偏移；清除重写要同时重置笔画状态与占位文字。'))
    a(LEAD('提示词意图：', '手写签名容易被“画出来但提交为空”或“落点偏移”卡住，提示词明确要求坐标减去画布偏移、toDataURL 提交、hasStroke 校验与清除重写逻辑。只读模式复用同一页面，供已完成任务查看签名凭证，避免再写一个页面。'))
    a(CODE(r'''// pages/sign/sign.uvue（节选：画布绘制与提交）
function onTouchStart(e: TouchEvent) {
  lastTouchAt = Date.now()
  if (e.touches.length == 0) return
  const t = e.touches[0]
  beginStroke(t.clientX - offsetLeft, t.clientY - offsetTop)
}
function onTouchMove(e: TouchEvent) {
  if (e.touches.length == 0) return
  const t = e.touches[0]
  moveStroke(t.clientX - offsetLeft, t.clientY - offsetTop)
}
function clearPad() {
  if (ctx == null) return
  ctx.clearRect(0, 0, 8192, 8192)
  hasStroke.value = false
  drawing = false
}

async function submit() {
  if (submitting.value) return
  const el = padEl
  if (!hasStroke.value || el == null) {
    uni.showToast({ title: '请先手写签名', icon: 'none' }); return
  }
  submitting.value = true
  try {
    const dataUrl: string = el.toDataURL()
    const fixed: string = dataUrl.startsWith('data:image/') ? dataUrl : ('data:image/png;base64,' + dataUrl)
    await finishTask(taskId.value, fixed)
    uni.showToast({ title: '任务已完成', icon: 'success' })
    setTimeout(() => uni.reLaunch({ url: '/pages/tasks/tasks' }), 900)
  } catch (e) {
    uni.showToast({ title: (e as Error).message, icon: 'none' })
  } finally { submitting.value = false }
}'''))
    a(IMG('27-driver-sign.png', '图 2-20 司机端手写签名页（Canvas 签名板与提交按钮）', 8.0))
    a(IMG('28-driver-done.png', '图 2-21 签名完成后的任务卡片（已完成状态与“查看签名”）', 8.0))
    a(RES('在执行中任务的跟踪页点击“结束任务（手写签名）”，进入签名页，用手指（或鼠标模拟触摸）在签名板书写“张伟”，点击“提交签名并完成任务”：签名以 Base64 提交，任务状态变为已完成，页面返回任务列表，卡片显示“已完成”与“查看签名”；点击“查看签名”进入只读模式，显示签名图片与签署时间；未书写直接提交提示“请先手写签名”；清除重写后占位文字恢复。'))

    # 2.4.7
    a(H3('2.4.7 AI 智能助手'))
    a(PROMPT('提示词（司机端 AI 页）：', '请实现 pages/ai/ai.uvue：1）顶部标题“校车任务助手”与副标题“已接入任务数据库 · 仅可查询本人接送任务”；2）欢迎区提供 4 个推荐问题芯片（“我今天的任务有哪些？”“我的下一个任务是什么？”“我完成了几趟？”“我有没有偏离告警？”），点击芯片即发送；3）对话区：用户气泡（蓝色右对齐）、助手气泡（白色左对齐，正文保留换行），当前司机页只在回答下方显示最后调用的工具名，不显示模式标签、参数和完整摘要；4）发送逻辑：调用 askAgent(question)，请求中显示“正在查询任务数据库…”并禁用发送；失败显示错误消息气泡；发送后自动滚动到底部；5）底部输入栏固定，不依赖 tabbar，需预留底部安全区，页面不出现内容溢出或遮挡；6）页面重新进入时保留当前会话；当前版本不做“清空对话”按钮。'))
    a(LEAD('提示词意图：', '司机端 AI 页复用后台同一套 Agent 接口，界面比后台更精简，重点是让司机在手机上直接看到本人任务和调用结果，而不是暴露复杂的调试信息。副标题与欢迎语强调“仅可查询本人任务”，推荐问题覆盖列表、下一个任务、统计与告警四类意图。'))
    a(CODE(r'''// pages/ai/ai.uvue（节选：发送与渲染工具名）
async function ask(text: string) {
  const question: string = text != '' ? text : input.value.trim()
  if (question == '' || sending.value) return
  input.value = ''
  addMsg('user', question, '')
  sending.value = true
  try {
    const res = await askAgent(question)
    sending.value = false
    let traceName: string = ''
    if (res.toolTrace.length > 0) {
      const last: ToolTrace = res.toolTrace[res.toolTrace.length - 1]
      traceName = last.name
    }
    addMsg('agent', res.answer, traceName)
  } catch (e) {
    sending.value = false
    addMsg('agent', '查询失败：' + (e as Error).message, '')
  }
}'''))
    a(IMG('29-driver-ai.png', '图 2-22 司机端 AI 助手（推荐问题、回答与工具名）', 8.0))
    a(RES('司机进入 AI 助手页点击“我今天的任务有哪些？”：助手回答“为您查询到 N 条本人接送任务”并逐条列出编号、标题、方向、校车、司机、路线、起止时间与状态，回答下方只显示本次调用的工具名（如 query_tasks），不显示参数和完整摘要；点击“我的下一个任务是什么？”返回当前时间之后最近的一条已分派任务；点击“我完成了几趟任务？”只返回本人任务总数、已完成数与完成率；提问其他司机时仅返回本人数据或提示无权。输入区未被遮挡，消息可正常滚动，重新进入页面保留会话。'))

    # 2.4.8
    a(H3('2.4.8 个人中心与 H5 备用预览页验证'))
    a(PROMPT('提示词（个人中心与备用预览页）：', '请实现 pages/profile/profile.uvue：顶部司机头像（姓名首字圆形色块）、姓名、工号；信息卡列出登录账号、身份认证、今日任务数、累计完成任务数和客户端版本；底部“退出登录”按钮，弹确认后清除本地凭证并 uni.reLaunch 到登录页。\n另外，请编写 tools/driver-preview 目录下的 H5 备用预览页（index.html + style.css + app.js + vendor/leaflet），在浏览器中以 390×844 手机视口覆盖登录、任务列表、扫码/手动认定、地图跟踪与定位上报、偏离横幅与弹窗、手写签名与只读查看、AI 对话与个人中心，接口地址使用同源 /api，并由后端以 express.static 托管在 /driver-preview，作为没有模拟器时的演示与截图备用方案。需要明确：备用页的扫码是测试数据模拟、定位上报是手动按钮，底部标签栏和个人中心也与正式 App 有差异。'))
    a(LEAD('提示词意图：', 'uni-app x 正式端的真实扫码和自动定位需要 HBuilderX + 模拟器/真机；备用 H5 页仅用于没有 Android 环境时快速走通业务流程和生成报告截图。两者复用同一后端业务接口，但界面入口和部分交互不是同构的，这一点在报告和启动说明中都明确标注，避免把模拟页误当成正式提交端。'))
    a(CODE(r'''// tools/driver-preview/app.js（节选：按按钮模拟上报当前定位）
$('#btnReport').addEventListener('click', async () => {
  const task = state.current;
  if (!task) return;
  const idx = Math.min(TOTAL_STEPS - 1, state.reportIdx);
  const t = idx / (TOTAL_STEPS - 1);
  const pos = pointAlong(task.waypoints, t);
  // 第 8~10 个定位点人为偏移约 210 米，用于演示告警
  const off = idx >= 8 && idx <= 10 ? 0.0036 : 0;
  const point = { lng: Number(pos.lng.toFixed(6)), lat: Number((pos.lat + off).toFixed(6)),
    speed: 24 + (idx % 4), accuracy: 8, recordedAt: new Date().toISOString() };
  const res = await api('/driver/tasks/' + task.id + '/points', 'POST', { points: [point] });
  state.reportIdx++;
  state.trackPts.push({ lng: point.lng, lat: point.lat, deviation: !!res.deviation });
  updateTrackStatus(res.distance, res.deviation, res.alarm ? '系统已记录路线偏离告警：' + res.alarm.message : '');
});'''))
    a(IMG('30-driver-me.png', '图 2-23 司机端个人中心（H5 备用页）', 8.0))
    a(RES('H5 备用页个人中心显示张伟、工号 D2026001、手机号，以及累计完成任务、版本和退出按钮；正式 App 个人中心还显示今日任务与使用说明，不展示准驾车型和独立功能入口。H5 页由后端 /driver-preview 直接访问，8 个界面（含任务完成态）在 390×844 视口下排版正常；各页面不出现横向滚动或元素遮挡，但扫码/定位和底部导航与正式端不同，正式验收以 HBuilderX + MuMu 的 App 为准。'))

    # ---------------------------------------------------------------- 2.5
    a(H2('2.5 系统集成测试与验证'))
    a(P('三端开发完成后，按照“接口级测试—端到端流程—构建与部署”的顺序进行验证。接口测试使用 curl/脚本覆盖正常与异常路径，端到端测试分别在后台管理端浏览器与司机端完成一整条“创建任务—扫码认定—轨迹上报—偏离告警—签名结束—后台查看”的业务闭环，并核对数据库状态与界面展示是否一致。'))

    a(H3('2.5.1 接口测试用例与结果'))
    a(TBL('表 2-4 主要接口测试用例',
          ['编号', '测试场景', '请求', '预期结果', '实际结果'],
          [
              ['T1', '管理员登录', 'POST /api/auth/login {username:admin,password:admin123,role:admin}', '200，返回 token 与 role=admin', '通过'],
              ['T2', '司机登录', 'POST /api/auth/login {username:13800001001,password:123456,role:driver}', '200，返回 token、工号 D2026001', '通过'],
              ['T3', '请假司机登录', 'POST /api/auth/login {username:13800001005,password:123456,role:driver}', '403 账号已停用', '通过'],
              ['T4', '未登录访问任务', 'GET /api/tasks 不带 Authorization', '401 未登录或登录已失效', '通过'],
              ['T5', '司机访问管理员接口', 'GET /api/tasks 携带司机 token', '403 当前身份无权访问该资源', '通过'],
              ['T6', '司机访问本人任务', 'GET /api/driver/tasks 携带司机 token', '200，仅本人任务与 stats', '通过'],
              ['T7', '创建任务冲突', 'POST /api/tasks 同车同时段已存在任务', '409 提示冲突任务编号与标题', '通过'],
              ['T8', '结束时间早于开始', 'POST /api/tasks endTime < startTime', '400 结束时间必须晚于起始时间', '通过'],
              ['T9', '错误二维码', 'POST /api/driver/tasks/verify {qrContent:"ABC"}', '400 无效的校车二维码，内容应为 BUS|车牌号|密钥', '通过'],
              ['T10', '认定他人任务', 'POST /api/driver/tasks/verify 扫描已分派给张伟的车辆（李强操作）', '403 提示已分派给司机张伟', '通过'],
              ['T11', '未认定直接开始', 'POST /api/driver/tasks/:id/start 对 assigned 任务', '400 任务需先扫码认定后才能开始', '通过'],
              ['T12', '空签名结束', 'POST /api/driver/tasks/:id/finish {signature:""}', '400 请先完成手写签名后再结束任务', '通过'],
              ['T13', '轨迹上报触发偏离', 'POST /api/driver/tasks/:id/points 连续 2 个偏移约 400 米点', '200，deviation=true 且返回 alarm', '通过'],
              ['T14', '告警去重', '继续上报偏移点（3 分钟内）', '200，deviation=true，alarm=null', '通过'],
              ['T15', '处理告警', 'POST /api/alarms/:id/handle {handled:true}', '200，handled=1，handled_at 有值', '通过'],
              ['T16', '司机 AI 越权提问', 'POST /api/agent/chat 提问其他司机任务（司机 token）', '仅本人数据或提示无权查询', '通过'],
              ['T17', '系统数据统计', 'GET /api/stats/overview（管理员）', '200，各统计项与数据库一致', '通过'],
              ['T18', '获取校车二维码', 'GET /api/buses/1/qrcode（管理员）', '200，返回 qrContent 与 PNG DataURL', '通过'],
              ['T19', '缺少密钥的二维码', 'POST /api/driver/tasks/verify {qrContent:"BUS|鄂A·H2101"}', '400 无效的校车二维码，内容应为 BUS|车牌号|密钥', '通过'],
              ['T20', '司机统计本人任务', 'POST /api/agent/chat 司机问“我完成了几趟任务”', '只统计该司机本人的任务，不返回全站统计', '通过'],
              ['T21', '司机读取未分派任务详情', 'GET /api/driver/tasks/:id 传入未分派任务', '403 无权查看他人的接送任务', '通过'],
          ],
          [1.0, 2.6, 6.0, 3.9, 1.6]))
    a(P('测试结果表明，接口在正常路径与异常路径下均返回预期状态码与中文提示，权限隔离与状态机约束生效，轨迹偏离判定与告警去重在重复上报下表现稳定。'))

    a(H3('2.5.2 端到端业务流程验证'))
    a(P('在管理端与司机端同时打开的情况下，按真实业务顺序完成以下闭环验证：1）管理员在后台新建任务（校车 鄂A·H2101、司机 张伟、路线 东校区通勤专线、时间 13:30~14:30），任务编号自动生成当天的下一个 CB 流水号，状态为“已分派”，司机端任务列表出现该任务；2）司机在司机端点击“扫码认定”，提交该车二维码内容，任务状态变为“已认定”，管理端刷新任务列表/详情同步显示已认定与认定时间；3）司机点击“开始执行任务”，状态变为“执行中”，校车状态变为“运行中”，司机端进入跟踪页；4）跟踪页每 8 秒上报一次定位，第 8~10 个点施加约 400 米的横向偏移，第 2 个连续偏离点触发后端告警，司机端出现红色告警横幅与弹窗；5）管理员在后台任务跟踪页看到橙色轨迹、红色偏离点与告警，告警中心出现未处理记录，侧栏角标加 1，点击标记处理后角标消失；6）司机点击“结束任务”，手写签名并提交，任务变为“已完成”，管理端详情页与司机端“查看签名”均可看到手写签名与签署时间；7）管理员在智能问答中提问“今天有多少个接送任务？”，Agent 返回最新统计并附工具轨迹。全流程各步骤状态与预期完全一致。'))
    a(CODE(r'''# 司机端全流程联调脚本输出（节选）
$ npm run simulate
登录成功：张伟（司机 1）
命中任务：CB20261225004 东校区早班通勤（已分派 → 已认定 → 执行中）
batch 0: distance=4.2 deviation=false alarm=无
batch 3: distance=6.8 deviation=false alarm=无
batch 6: distance=403.1 deviation=true alarm=无
batch 9: distance=418.6 deviation=true alarm=校车偏离规划路线约 419 米（阈值 120 米）
batch 12: distance=397.4 deviation=true alarm=无（3 分钟内已存在未处理告警，去重）
任务完成：CB20261225004 已完成 轨迹点 24 告警 1 签名长度 1862'''))

    a(H3('2.5.3 构建与部署验证'))
    a(P('交付前分别对三个工程执行构建检查，结果如表 2-5。后端通过 tsc 编译到 dist 后可直接 node dist/index.js 运行；管理端通过 vue-tsc 类型检查与 vite build 生成 dist 静态资源，可用 vite preview 或任意静态服务器托管；司机端 uni-app x 工程在 HBuilderX 中加载，并通过 ADB 连接 MuMu 的 Android App 基座运行（本机端口 16384）。演示时同时启动后端（3000 端口）、管理端预览（4173 端口），再在 HBuilderX 连接 MuMu 运行 driver-app；H5 备用页仍由后端静态托管，但只作为无模拟器时的备用。'))
    a(TBL('表 2-5 构建与运行验证结果',
          ['工程', '检查/构建命令', '结果', '运行方式'],
          [
              ['backend', 'npx tsc -p tsconfig.json', '编译成功，输出 dist/index.js 等，无类型错误', 'npm run build && npm start（端口 3000）'],
              ['backend', 'npm run seed', '成功初始化 8 张表与演示数据', '可重复执行重置演示数据'],
              ['admin-web', 'npx vue-tsc --noEmit', '类型检查通过', '—'],
              ['admin-web', 'npm run build', '构建成功，生成 dist 静态资源', 'vite preview（端口 4173，代理 /api 到 3000）'],
              ['driver-app', 'HBuilderX 5.38 + MuMu（ADB 16384）', '工程可加载，页面/权限/资源完整；Android App 基座需在本机 MuMu 在线时编译运行；H5 备用页已可访问', 'HBuilderX 运行到 Android App 基座；浏览器 /driver-preview 仅作备用'],
              ['docs/tools', 'node tools/diagrams.mjs、shot-admin.mjs、shot-driver.mjs', '插图与运行截图全部生成成功', '报告素材自动生成'],
          ],
          [2.4, 5.4, 4.6, 3.6]))

    return out
