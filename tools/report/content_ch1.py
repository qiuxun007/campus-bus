# -*- coding: utf-8 -*-
"""第一章 项目规划和功能设计"""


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

    a(H1('第一章 项目规划和功能设计'))
    a(P('本章从案例背景出发，对“校车接送任务管理系统”进行需求分析、总体架构设计、功能模块划分、数据模型设计与关键业务规则设计，并说明开发环境与工程结构，为第二章的开发实现提供依据。'))

    # 1.1
    a(H2('1.1 项目背景与建设目标'))
    a(P('校车接送是学校后勤保障的重要环节。传统管理方式下，调度员依靠电话、微信群和纸质表格安排车辆与司机，司机到岗后凭口头确认领取任务，行驶途中是否沿规定路线运行、是否按时到校、是否安全送达，均缺乏客观记录；一旦出现路线偏离或到站延误，事后难以追溯责任。随着校园规模扩大、多校区通勤需求增加，管理方需要一套覆盖“任务创建—分派—认定—执行—结束—分析”全流程的信息化系统。'))
    a(P('本课程设计的目标是独立完成一套前后端分离的校车接送任务管理系统，围绕校车、司机、路线、任务四大核心对象建立数据模型，提供后台管理员 PC 操作端与司机移动操作端两套前端应用，并由后端连接大模型构建 Agent，通过工具调用数据库接口实现自然语言的任务查询与统计分析。具体建设目标包括：'))
    a(B([
        '业务闭环：支持接送任务创建、分派/改派、司机扫码认定、开始执行、轨迹上报、偏离报警、手写签名结束、取消与查询分析的完整状态流转；',
        '过程可视：管理员可在地图上查看任务路线的规划走向、校车实际轨迹、偏离点与告警位置，并回放已完成任务；',
        '身份受限：系统对操作人员进行身份认证，管理员与司机按角色访问不同接口与页面，司机只能操作和查询本人任务；',
        '智能查询：后端接入 OpenAI 兼容的大模型接口，以 Function Calling 方式让 Agent 调用数据库查询工具，管理员可查询全局数据，司机只能查询本人任务；',
        '工程规范：后端使用 Node.js + TypeScript，前端分别为 Vue3 + TailwindCSS + Pinia 与 uni-app x + TypeScript，代码分层清晰、类型完备、可构建可运行。',
    ]))

    # 1.2
    a(H2('1.2 需求分析'))
    a(H3('1.2.1 用户角色与权限分析'))
    a(P('系统包含两类操作人员：后台管理员与校车司机。两类角色在身份认证方式、可访问端、数据范围与可执行操作上均存在差异，具体如表 1-1 所示。'))
    a(TBL('表 1-1 用户角色与权限对照表',
          ['角色', '登录凭据', '使用端', '数据范围', '主要操作'],
          [
              ['后台管理员', '用户名 admin + 密码', 'PC 浏览器', '全部校车、司机、路线、任务、告警、Agent 日志', '基础资料维护、任务创建/分派/取消/删除、查看轨迹与告警、处理告警、智能问答'],
              ['校车司机', '手机号或工号 + 密码', '移动端（uni-app x）', '仅分派给本人的任务及本人任务的轨迹与告警', '查看本人任务、扫校车二维码认定、开始执行、上报定位、手写签名结束、AI 查询本人任务'],
          ],
          [2.0, 2.6, 2.0, 3.6, 5.0]))
    a(P('权限控制需要在三个层面同时落实：其一，登录接口按 role 区分管理员表与司机表校验密码并签发携带角色与用户编号的 JWT；其二，后端路由中间件校验 Authorization 头中的 Bearer Token，并按角色限制接口前缀，例如 /api/buses、/api/drivers、/api/routes、/api/tasks 的写操作仅管理员可访问，/api/driver/** 仅司机可访问，/api/stats/** 与 /api/agent/logs 仅管理员可访问；其三，业务服务层再次校验数据归属，例如司机只能对 driver_id 等于本人编号的任务执行认定、开始、上报与结束，Agent 工具执行时对司机强制附加 driverId 过滤条件，从数据层杜绝越权。'))
    a(H3('1.2.2 功能性需求'))
    a(P('依据案例说明，将系统功能归纳为 9 项功能性需求，并对应到具体的实现载体，如表 1-2 所示。'))
    a(TBL('表 1-2 功能性需求清单',
          ['编号', '功能需求', '详细说明', '实现载体'],
          [
              ['F1', '司机与校车管理', '管理员维护司机档案（工号、姓名、手机号、驾照号、在岗状态、登录密码）与校车档案（车牌号、车型、座位数、运行状态、备注），可生成校车二维码', '后台管理端·校车管理/司机管理；/api/buses、/api/drivers'],
              ['F2', '运行路线管理', '维护路线名称、说明、偏离阈值、显示颜色与途经点坐标；支持地图点选增删途经点并保存折线', '后台管理端·路线管理；/api/routes'],
              ['F3', '接送任务创建', '创建任务时指定标题、方向、校车、司机（可空）、路线、起止时间与备注，自动生成任务编号并校验车辆/司机时间冲突', '后台管理端·接送任务；POST /api/tasks'],
              ['F4', '任务分派与取消', '对待分派/已分派任务分派或改派司机与车辆；对未完成任务执行取消并记录原因；满足条件的任务可删除', '后台管理端·接送任务；/api/tasks/:id/assign、/cancel'],
              ['F5', '任务认定', '司机扫描校车车身二维码，系统解析二维码内容并匹配该车当日待执行任务，将任务置为“已认定”并绑定司机', '司机端·扫码认定；POST /api/driver/tasks/verify'],
              ['F6', '路线跟踪与偏离报警', '司机执行任务时周期上报定位，后端计算点到路线折线最短距离，超过阈值判定偏离，连续偏离触发告警；两端地图可视化展示路线、轨迹与告警', '司机端·路线跟踪；后台·任务跟踪；/api/driver/tasks/:id/points、/api/alarms'],
              ['F7', '手写签名结束任务', '司机在 Canvas 上手指书写签名，提交签名图片后任务进入“已完成”，签名与签署时间存档并可在两端查看', '司机端·手写签名；POST /api/driver/tasks/:id/finish'],
              ['F8', '任务查询与分析', '多条件分页查询任务、查看任务详情与轨迹展示；运行总览统计今日任务、状态分布、近 7 日趋势、司机排行、线路使用与告警情况', '后台·接送任务/运行总览/告警中心；/api/tasks、/api/stats/overview'],
              ['F9', '智能查询 Agent', '连接大模型，由 Agent 调用数据库查询工具回答问题；司机端与后台均可提问，司机仅能查询本人任务，无密钥时自动降级为本地意图解析', '后台·智能问答、司机端·AI 助手；POST /api/agent/chat'],
          ],
          [1.0, 2.6, 7.0, 4.6]))
    a(H3('1.2.3 非功能性需求'))
    a(B([
        '安全性：密码使用 bcrypt 哈希存储，不以明文落库；JWT 设置有效期；所有业务接口默认要求认证；对越权访问返回 403，未登录或令牌失效返回 401；二维码内容包含密钥，防止随意伪造车牌号。',
        '可靠性：任务状态流转遵守状态机约束，非法流转返回明确的业务错误；创建任务前校验车辆与司机在时间区间内是否已有占用任务，避免资源冲突；轨迹批量写入使用数据库事务。',
        '实时性：司机端每 8 秒采集一次定位并上报，后端同步返回偏离判定结果，司机端即时展示告警横幅与弹窗；管理员可在任务详情页刷新查看最新轨迹与告警。',
        '易用性：后台管理端采用统一的设计语言、状态徽标与空状态提示；司机端针对移动场景设计大按钮、任务页顶部快捷入口与卡片式列表，扫码、签名、AI 对话均在实际业务路径中完成。',
        '可维护性：后端按 routes / services / db / middleware / utils 分层，前端按 views / components / api / stores / utils 组织，TypeScript 全量类型定义，前后端接口结构统一为 { code, message, data }。',
        '可降级：大模型不可用或未配置密钥时，Agent 自动切换到本地规则解析，保证查询功能不中断；地图瓦片加载失败不影响业务数据的展示。',
    ]))

    # 1.3
    a(H2('1.3 总体架构设计'))
    a(P('系统采用前后端分离的体系架构。展示层由后台管理端（PC 浏览器）与司机移动端（uni-app x）组成，两者通过 HTTPS 调用后端的 RESTful JSON 接口，请求携带 JWT 令牌；应用层基于 Node.js 与 TypeScript，使用 Express 提供路由，业务逻辑集中在服务层，数据访问通过 node:sqlite 的预编译语句完成；数据层使用单文件 SQLite 数据库保存全部业务数据。此外，应用层的 Agent 服务通过 OpenAI 兼容协议调用外部大模型，管理端与司机端的地图通过 Leaflet 加载高德在线瓦片。总体架构如图 1-1 所示。'))
    a(IMG('fig1-1-architecture.png', '图 1-1 系统总体架构图', 15.0))
    a(P('各层次的职责划分如下：'))
    a(B([
        '展示层：负责界面渲染与交互。后台管理端基于 Vue 3 + TypeScript + TailwindCSS + Pinia + Vue Router 实现，使用 Leaflet 展示路线与轨迹、ECharts 展示统计图表；司机端基于 uni-app x（.uvue 页面 + UTS 强类型脚本）实现，使用 uni.scanCode 扫码、uni.getLocation 获取定位、map 组件绘制地图、canvas 完成手写签名。',
        '接口层（routes）：定义 REST 路由，解析请求参数，挂载认证与角色中间件，调用服务层并统一返回 { code, message, data }。',
        '服务层（services）：实现任务状态机、时间冲突校验、二维码认定、轨迹偏离判定与告警去重、统计分析、Agent 工具执行等核心业务规则。',
        '数据层（db）：封装 node:sqlite 的 DatabaseSync，提供 all/get/run/transaction 方法；schema.ts 定义 8 张表的建表语句，seed.ts 生成演示数据。',
        '外部服务：大模型（默认 DeepSeek，兼容 OpenAI Chat Completions 协议）负责自然语言理解与工具调用决策；高德地图瓦片负责底图显示。',
    ]))
    a(P('技术选型及理由如表 1-3 所示。'))
    a(TBL('表 1-3 技术选型说明',
          ['层次', '技术/版本', '选型理由'],
          [
              ['后端运行时', 'Node.js 22 + TypeScript 5.6', '满足课程“nodejs + typescript”要求；Node 22 内置 node:sqlite，无需安装原生数据库驱动，部署简单'],
              ['Web 框架', 'Express 4', '轻量成熟，中间件模型清晰，适合按路由模块拆分'],
              ['数据库', 'SQLite（node:sqlite DatabaseSync）', '单文件存储，便于随工程交付与演示；支持事务与预编译语句'],
              ['认证与安全', 'jsonwebtoken、bcryptjs', 'JWT 无状态认证便于前后端分离；bcrypt 哈希存储密码'],
              ['二维码', 'qrcode', '后端根据校车车牌与密钥生成二维码 DataURL，供管理端展示与打印'],
              ['后台管理端', 'Vue 3.5 + Vite 5 + TailwindCSS 3.4 + Pinia 2 + Vue Router 4', '组合式 API 与类型推导完善；Tailwind 快速构建设计系统；Pinia 管理登录态与提示'],
              ['地图与图表', 'Leaflet 1.9 + 高德瓦片、ECharts 5', 'Leaflet 轻量且可自定义折线/标记；高德中文瓦片与国内道路吻合；ECharts 满足趋势与分布图表'],
              ['司机移动端', 'uni-app x + TypeScript（.uvue/.uts）', '满足课程要求；一套代码可面向 Android/iOS，原生扫码、定位、地图与画布能力'],
              ['大模型 Agent', 'OpenAI 兼容 /chat/completions + Function Calling', '可对接 DeepSeek 等国产大模型，工具调用过程可观测，未配置密钥时降级'],
          ],
          [2.4, 5.2, 7.6]))

    # 1.4
    a(H2('1.4 功能模块设计'))
    a(P('按照操作端与业务内聚性，系统划分为“后台管理端”和“司机移动端”两大子系统，共 14 个功能模块，功能模块结构如图 1-2 所示。'))
    a(IMG('fig1-2-modules.png', '图 1-2 系统功能模块图', 14.6))
    a(P('后台管理端包含 7 个模块：校车管理负责车辆档案、运行状态与二维码打印；司机管理负责司机档案、在岗/请假切换与密码重置；路线管理在地图上点选绘制路线并设置偏离阈值与颜色；任务管理负责创建、时间冲突校验、分派、取消与删除；告警中心汇总路线偏离告警并支持处理与撤销；智能问答以对话形式查询任务并展示 Agent 的工具调用轨迹；运行总览以 KPI 卡片、图表与列表展示当日运行态势。'))
    a(P('司机移动端包含 7 个模块：登录认证使用手机号/工号与密码登录并持久化令牌；任务列表展示顶部统计与本人任务卡片；扫码认定调用 uni.scanCode 扫描校车二维码并完成任务绑定；路线跟踪在 map 组件上展示规划路线与实时位置，周期上报定位并在偏离时弹出告警；手写签名使用 Canvas 采集签名并提交结束任务；AI 助手以对话方式查询本人任务；个人中心展示司机信息与退出登录。'))

    # 1.5
    a(H2('1.5 数据模型设计'))
    a(H3('1.5.1 实体关系设计'))
    a(P('数据库共设计 8 张表：admins（管理员）、drivers（司机）、buses（校车）、routes（运行路线）、tasks（接送任务）、track_points（轨迹点）、alarms（路线偏离告警）、agent_logs（Agent 对话日志）。其中 tasks 为业务主表，通过 bus_id、driver_id、route_id 关联校车、司机与路线；track_points 与 alarms 通过 task_id 关联任务并随任务删除级联清理；admins 独立存储管理员账号；agent_logs 记录提问者角色与编号、问题、回答、工具调用轨迹与运行模式。实体关系如图 1-3 所示。'))
    a(IMG('fig1-4-er.png', '图 1-3 数据库 ER 图', 15.0))
    a(H3('1.5.2 主要表结构说明'))
    a(P('各表的字段设计与约束说明如下，建表语句在 backend/src/db/schema.ts 中集中维护，应用启动时通过 CREATE TABLE IF NOT EXISTS 幂等执行。'))
    a(TBL('表 1-4 数据表清单',
          ['表名', '中文名称', '关键字段', '说明'],
          [
              ['admins', '管理员', 'id、username、password_hash、name、role', '后台管理员账号，登录用户名唯一'],
              ['drivers', '司机', 'id、employee_no、name、phone、password_hash、license_no、status', 'employee_no 与 phone 唯一；status 为 active 在岗或 leave 请假'],
              ['buses', '校车', 'id、plate_no、model、seats、qr_code、status、remark', 'plate_no 唯一；qr_code 形如 BUS|车牌|密钥；status 为 idle/running/maintenance'],
              ['routes', '运行路线', 'id、name、description、waypoints、deviation_threshold、color', 'waypoints 为 [{lng,lat}] 的 JSON 数组；deviation_threshold 单位米'],
              ['tasks', '接送任务', 'id、task_no、title、direction、bus_id、driver_id、route_id、start_time、end_time、status、signature、各时间戳、deviation_count', 'task_no 唯一（CB+日期+序号）；driver_id 可空表示待分派'],
              ['track_points', '轨迹点', 'id、task_id、lng、lat、speed、accuracy、deviation、distance、recorded_at', '每个上报点落库，deviation 标识是否偏离，distance 为到路线距离（米）'],
              ['alarms', '偏离告警', 'id、task_id、type、level、message、lng、lat、distance、handled、handled_at', 'type 固定 route_deviation；handled 标识是否已处理'],
              ['agent_logs', 'Agent 日志', 'id、role、user_id、question、answer、tool_trace、mode、created_at', '记录对话与工具调用轨迹，mode 为 llm 或 local'],
          ],
          [2.4, 2.2, 5.6, 5.0]))
    a(P('在时间存储上，所有时间字段均以 ISO 8601 字符串（UTC）写入数据库，保证字符串比较与时间先后一致；按“日期”筛选任务时，由服务层的 localDayRange 将东八区的自然日换算为 UTC 区间 [当日 00:00+08:00, 次日 00:00+08:00)，避免跨时区造成的统计偏差。'))

    # 1.6
    a(H2('1.6 关键业务规则设计'))
    a(H3('1.6.1 任务状态机'))
    a(P('接送任务具有 6 种状态：待分派（pending）、已分派（assigned）、已认定（verified）、执行中（running）、已完成（completed）、已取消（cancelled）。状态流转规则为：管理员创建任务时若指定司机则直接进入已分派，否则为待分派；待分派或已分派的任务可被分派/改派司机与车辆；司机扫描校车二维码完成认定后进入已认定；只有已认定任务才能开始执行进入执行中；执行中任务周期上报轨迹点并接受偏离判定；只有执行中任务且提交了手写签名才能结束进入已完成；未完成的任务可由管理员取消进入已取消，已完成任务不可取消。状态机如图 1-4 所示。'))
    a(IMG('fig1-3-state.png', '图 1-4 接送任务状态机', 15.0))
    a(P('状态约束在服务层统一实现：每次流转前读取任务当前状态并校验前置条件，不满足时抛出带明确提示的业务异常，例如“任务需先扫码认定后才能开始”“只有执行中的任务才能结束”“已完成的任务不能取消”等，前端直接提示异常信息。'))
    a(H3('1.6.2 路线偏离判定与告警规则'))
    a(P('路线以有序的经纬度点列（waypoints）表示，构成折线。判定一个轨迹点是否偏离，需要计算点到折线的最短距离：先把经纬度按局部平面近似投影为米制坐标（纬度 1 度约 111 320 米，经度 1 度按纬度余弦缩放），再对折线每一段求点到线段的垂足与最短距离，取全部路段的最小值作为点到路线的距离 d。若 d 大于路线配置的 deviation_threshold（默认 120 米），则该点记为偏离点。为避免单个定位漂移造成误报，规则要求末尾连续 2 个轨迹点均为偏离点才触发告警；若该任务在最近 3 分钟内已存在未处理的同类告警，则不重复生成，从而抑制告警风暴。判定流程如图 1-5 所示。'))
    a(IMG('fig1-5-deviation.png', '图 1-5 路线偏离判定示意图', 15.0))
    a(P('触发告警时，系统在 alarms 表写入一条记录（包含任务、告警内容、坐标、距离、未处理标记），并将任务的 deviation_count 加 1；接口响应同时返回当前点的 distance、deviation 与新建的 alarm 对象，司机端据此在页面顶部显示红色告警横幅并弹出提示。轨迹点无论是否偏离都写入 track_points 表，distance 字段保留原始距离，便于管理员回放轨迹和后续调优阈值。'))
    a(H3('1.6.3 二维码认定规则'))
    a(P('每辆校车在创建时自动生成二维码内容“BUS|车牌号|密钥”，由后端使用 qrcode 库生成图片，管理员可在校车管理页面查看与打印张贴。司机扫码后，前端将二维码字符串提交到 /api/driver/tasks/verify，服务层执行以下校验：内容必须严格为三段 BUS|车牌号|密钥，前缀必须为 BUS 且车牌对应的校车存在；密钥必须与数据库中的 qr_code 完整内容一致（缺少密钥直接按格式错误拒绝）；在该校车当日（东八区自然日）状态为待分派、已分派或已认定的任务中，优先选择尚未绑定司机或已绑定当前司机的任务，按开始时间与当前时间的接近程度排序取第一条；若仅存在分派给其他司机的任务，则返回 403 并提示对应任务编号与司机姓名；若不存在符合条件的任务，提示联系管理员创建或分派。认定成功后任务状态置为已认定，绑定当前司机并记录 verified_at。'))
    a(H3('1.6.4 Agent 工具调用与数据隔离'))
    a(P('后端 Agent 服务向大模型声明 4 个数据库查询工具：query_tasks（按状态、日期、司机姓名、车牌、关键字、是否仅取即将到来的任务查询任务列表）、get_task_detail（按任务编号查询详情，含轨迹点数、偏离次数、告警与是否签名）、task_statistics（统计当日任务数、完成数、状态分布、校车与司机数量、未处理告警、完成率）、list_alarms（查询未处理告警）。模型根据用户问题选择工具与参数，后端执行工具并把结果以 tool 消息回传给模型，最多循环 5 轮直至模型给出最终中文回答。'))
    a(P('权限隔离在工具执行器中强制执行：当提问者为司机时，query_tasks 被强制附加 driverId = 当前司机编号；若问题中试图指定其他司机姓名，直接返回“司机无权查询其他司机的任务”；get_task_detail 遇到他人任务时抛出 403；task_statistics 只统计本人任务；list_alarms 在 SQL 查询阶段就按 driver_id 过滤，只返回本人任务的告警。管理员提问时不受此限制。每次对话（问题、回答、工具轨迹、模式）写入 agent_logs 表，便于审计与效果分析。若未配置 LLM_API_KEY 或调用失败，服务自动降级为本地规则解析 localAgent，同样通过工具执行器查询真实数据并记录轨迹，保证功能可用。'))

    # 1.7
    a(H2('1.7 开发环境与工程结构'))
    a(P('开发与运行环境如表 1-5 所示，工程根目录 web期末 下包含后端、后台管理端、司机端源码、演示预览与工具脚本，目录结构如表 1-6 所示。'))
    a(TBL('表 1-5 开发环境',
          ['项目', '版本/说明'],
          [
              ['操作系统', 'Windows 10/11（64 位）'],
              ['Node.js', 'v22.23.4（内置 node:sqlite、fetch）'],
              ['包管理工具', 'npm（镜像源 npmmirror）'],
              ['后端依赖', 'express 4、typescript 5.6、tsx、jsonwebtoken、bcryptjs、qrcode、cors、dotenv'],
              ['管理端依赖', 'vue 3.5、vite 5、tailwindcss 3.4、pinia 2、vue-router 4、leaflet 1.9、echarts 5、axios'],
              ['司机端', 'uni-app x（Vue 3 + UTS），HBuilderX 5.38+ 连接 MuMu 模拟器运行'],
              ['浏览器 / 工具', 'Chromium 内核浏览器（演示与截图）、Microsoft Word（报告排版）'],
          ],
          [3.6, 11.4]))
    a(TBL('表 1-6 工程目录结构',
          ['路径', '说明'],
          [
              ['backend/src/app.ts、index.ts', 'Express 应用组装与启动入口'],
              ['backend/src/config.ts、types.ts', '配置读取（端口、JWT、大模型）与全局类型/状态字典'],
              ['backend/src/db/schema.ts、seed.ts、index.ts', '建表语句、演示数据初始化、SQLite 访问封装'],
              ['backend/src/middleware/auth.ts', 'JWT 解析、requireRole 角色校验'],
              ['backend/src/services/taskService.ts', '任务查询、创建、分派、取消、认定、开始、结束、轨迹与告警'],
              ['backend/src/services/statsService.ts、agentService.ts', '统计分析与 Agent 工具调用/降级'],
              ['backend/src/routes/*.routes.ts', '认证、基础资料、任务、司机、统计告警、Agent 路由'],
              ['backend/src/utils/geo.ts、jwt.ts、http.ts', '地理距离计算、令牌签发校验、统一响应与错误'],
              ['backend/src/scripts/simulate.ts', '司机端全流程联调脚本'],
              ['admin-web/src/views、components、api、stores、router', '管理端页面、通用组件、接口封装、Pinia 状态与路由守卫'],
              ['driver-app/pages、utils、types、static', '司机端 uvue 页面、UTS 请求/鉴权/地理工具与图标资源'],
              ['tools/driver-preview', '司机端 H5 备用演示页（由后端静态托管于 /driver-preview；扫码为模拟）'],
              ['tools/shot-admin.mjs、shot-driver.mjs', '自动化截图脚本（真实登录并交互后截图）'],
              ['tools/diagrams.mjs', '架构图/模块图/状态机/ER 图/偏离判定图生成脚本'],
              ['docs/screenshots、docs/figures', '报告使用的运行截图与设计插图'],
          ],
          [7.4, 7.6]))

    return out
