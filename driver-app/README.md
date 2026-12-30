# 校车司机端（uni-app x + TypeScript）

校车接送任务管理系统的司机移动端工程，对应作业要求：**uni-app x + TypeScript 及相应插件**，由 HBuilderX 编译为原生 App，运行在 Android 模拟器或真机上。

> `tools/driver-preview/` 是 H5 **备用演示页**，用于没有模拟器/真机时的流程演示与部分报告截图；它**不是正式提交的 uni-app x 端**，扫码为内置数据模拟、定位上报为手动按钮，界面与正式 App 也有差异。正式演示请使用本目录，在 HBuilderX 中连接 MuMu 模拟器运行。

## 1. 原生能力（插件/模块）

| 能力 | 使用方式 | 声明位置 |
|---|---|---|
| 扫校车二维码认定任务 | `uni.scanCode`；模拟器无摄像头时可使用页面下方“手动认定”输入二维码内容 | `manifest.json` → `app-plus.modules.Barcode`、相机权限 |
| 持续定位并上报轨迹 | `uni.getLocation({ type: 'gcj02' })`，路线跟踪页每 8 秒自动上报；告警横幅出现后仍继续上报 | `modules.Geolocation`、定位权限 |
| 地图展示路线 / 轨迹 / 告警点 | `map` 组件（markers、polyline） | `modules.Maps` |
| 手写签名并提交 | `canvas` 组件 + `UniCanvasElement.getContext('2d')` 绘制、`toDataURL()` 导出 | 无额外权限（模拟器可用鼠标书写） |
| 身份认证 | 登录获取 JWT，本地持久化，`uni.request` 统一带 `Authorization` | `utils/auth.uts`、`utils/request.uts` |

## 2. 目录

```
driver-app/
├── manifest.json          App 配置、原生模块与 Android/iOS 权限
├── pages.json             7 个页面路由
├── main.uts / App.uvue    入口
├── types/index.uts        接口类型（强类型）
├── utils/
│   ├── auth.uts           token 与用户信息本地存储
│   ├── config.uts         后端地址（分平台默认值 + 运行时修改）
│   ├── request.uts        请求封装与业务接口
│   └── geo.uts            经纬度距离、时间格式化
├── pages/
│   ├── login/login.uvue       登录（底部可改服务器地址）
│   ├── tasks/tasks.uvue       我的任务列表与统计
│   ├── scan/scan.uvue         扫码认定（含手动输入）
│   ├── track/track.uvue       路线跟踪、自动上报、偏离告警
│   ├── sign/sign.uvue         手写签名（结束任务/查看已完成签名）
│   ├── ai/ai.uvue             AI 助手（只能查询本人任务）
│   └── profile/profile.uvue   个人中心与退出
└── static/                marker-bus.png、marker-alarm.png
```

## 3. 在 HBuilderX 中运行到 MuMu 模拟器

本机环境：HBuilderX `D:\HBuilder\HBuilderX`，MuMu 模拟器 `D:\mumu\MuMuPlayer`，MuMu 的 ADB 端口为 **16384**（可在 MuMu 多开器中确认）。

1. 启动后端并确认 3000 端口可访问：
   ```powershell
   cd backend
   npm run build
   npm start
   ```
   健康检查：`http://localhost:3000/api/health`。
2. 启动 MuMu 模拟器，等待进入桌面。
3. 把 HBuilderX 的模拟器 ADB 端口从默认的 `7555` 改为 **16384**（运行到手机或模拟器时可在端口设置中修改），或先用 HBuilderX 内置 ADB 连接：
   ```powershell
   & "D:\HBuilder\HBuilderX\plugins\launcher-tools\tools\adbs\adb.exe" connect 127.0.0.1:16384
   & "D:\HBuilder\HBuilderX\plugins\launcher-tools\tools\adbs\adb.exe" devices
   ```
   输出中应出现 `127.0.0.1:16384  device`。若 HBuilderX 仍提示 `127.0.0.1:7555 not found`，说明端口设置仍是旧值。
4. HBuilderX →「文件 → 导入 → 导入项目」→ 选择 `driver-app` 目录。
5. 「运行 → 运行到手机或模拟器 → 运行到 Android App 基座」→ 选择 `127.0.0.1:16384` 对应的 MuMu 设备。首次运行会自动安装真机运行插件与标准基座。
6. 本项目**不使用 uniCloud**，不要选云开发入口；后端是独立的 Node.js + SQLite 服务。

## 4. 后端地址配置（utils/config.uts）

| 场景 | 地址 | 说明 |
|---|---|---|
| H5 / 内置浏览器 | `http://localhost:3000/api` | H5 备用页默认值，后端已开启 CORS |
| HBuilderX + MuMu（当前电脑） | `http://10.39.156.29:3000/api` | 默认值；`10.39.156.29` 是当前开发电脑 WLAN 地址 |
| MuMu + adb 反向代理 | `http://127.0.0.1:3000/api` | 电脑执行 `adb reverse tcp:3000 tcp:3000` |
| Android 官方 AVD | `http://10.0.2.2:3000/api` | 仅官方 AVD 的宿主机映射地址，MuMu 等第三方模拟器不适用 |
| 真机同一 Wi-Fi | `http://电脑当前WLAN地址:3000/api` | 手机和电脑必须能互相访问 |

电脑 IP 变化时**无需改代码重编译**：在司机端登录页底部点击「服务器地址」，输入新地址（如 `192.168.1.100:3000`，缺少 `http://` 或 `/api` 会自动补全），保存后立即生效；留空保存即恢复默认。设置保存在 `driver_api_base` 本地存储中。

如果 MuMu 连不上 `10.39.156.29`：确认 Windows 防火墙放行 3000 端口入站；仍不行时在电脑执行：

```powershell
& "D:\HBuilder\HBuilderX\plugins\launcher-tools\tools\adbs\adb.exe" reverse tcp:3000 tcp:3000
```

然后到司机端登录页把服务器地址改为 `http://127.0.0.1:3000`。MuMu 走桥接/局域网网络，`10.0.2.2` 一般只适用于 Google 官方 AVD。

## 5. 演示账号

- 在岗司机：`13800001001` ~ `13800001004`（工号 D2026001 ~ D2026004），密码 `123456`
- 请假司机：`13800001005`（工号 D2026005），登录会被拒绝（用于权限演示）

## 6. 演示流程

登录 → 我的任务 → 扫码认定（模拟器无摄像头时展开/滚动到下方手动输入 `BUS|鄂A·H2101|HUST01`）→ 开始执行 → 路线跟踪（每 8 秒自动上报，连续两个偏移点触发告警，告警后继续上报）→ 结束任务（手写签名）→ AI 助手查询本人任务。

> 二维码现在必须包含三段内容：`BUS|车牌号|密钥`，只提交 `BUS|车牌号` 会被后端以格式错误拒绝。模拟器的虚拟 GPS 需要先设置到路线附近；也可以在路线跟踪页点击“上报当前位置”手动触发一次上报。

## 7. 模拟器功能验收注意事项

- MuMu 的 ADB 端口与旧版 MuMu 的默认 `7555` 不同，本机为 `16384`；这是 HBuilderX 连接 MuMu 时最常见的失败原因。
- MuMu 无摄像头时，`uni.scanCode` 无法扫码，使用扫码页下方的手动认定输入即可验证后端二维码规则。
- 地图和定位使用 GCJ-02。模拟器定位可能默认不在武汉，需要在 MuMu 的定位设置中把位置放到路线附近；若地图上无轨迹点，先在跟踪页点“上报当前位置”并确认后端收到。
- 首次运行 Android App 基座时，需要等待标准基座安装完成；修改 `.uvue` 后重新运行，以最新编译结果为准。
