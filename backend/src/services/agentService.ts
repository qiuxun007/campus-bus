import { config } from '../config';
import { db } from '../db';
import { AlarmRow, BUS_STATUS_TEXT, TASK_STATUS_TEXT, TaskStatus } from '../types';
import { AppError } from '../utils/http';
import { getTaskDetail, listAlarms, listTasks, TaskView, todayStr } from './taskService';
import { getOverview } from './statsService';

/** Agent 运行上下文：决定数据权限范围 */
export interface AgentContext {
  role: 'admin' | 'driver';
  uid: number;
  name: string;
}

export interface ToolTrace {
  name: string;
  args: Record<string, any>;
  summary: string;
}

export interface AgentResult {
  answer: string;
  mode: 'llm' | 'local';
  toolTrace: ToolTrace[];
}

interface ToolDef {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, any>;
  };
}

/** 暴露给大模型的工具（数据库 API 的封装） */
const TOOLS: ToolDef[] = [
  {
    type: 'function',
    function: {
      name: 'query_tasks',
      description:
        '按条件查询校车接送任务列表，可按状态、日期、司机姓名、车牌号、任务关键字过滤；upcoming=true 时查询当前时间之后最近的任务',
      parameters: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            enum: ['pending', 'assigned', 'verified', 'running', 'completed', 'cancelled'],
            description: '任务状态：pending待分派 assigned已分派 verified已认定 running执行中 completed已完成 cancelled已取消',
          },
          date: { type: 'string', description: '任务开始日期，格式 YYYY-MM-DD，例如 2026-12-25' },
          driver_name: { type: 'string', description: '司机姓名，可模糊匹配' },
          plate_no: { type: 'string', description: '校车车牌号，例如 鄂A·H2101' },
          keyword: { type: 'string', description: '任务标题或任务编号关键字' },
          upcoming: { type: 'boolean', description: '是否只取当前时间之后最近的一条任务' },
          limit: { type: 'integer', description: '最多返回条数，默认 8，最大 20' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_task_detail',
      description: '根据任务编号查询某个任务的完整详情，包括校车、司机、路线、状态、时间、轨迹点数量、偏离告警记录',
      parameters: {
        type: 'object',
        properties: {
          task_no: { type: 'string', description: '任务编号，例如 CB20261225001' },
        },
        required: ['task_no'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'task_statistics',
      description: '统计任务数据：各状态任务数量、完成率、校车与司机数量、未处理告警数等',
      parameters: {
        type: 'object',
        properties: {
          date: { type: 'string', description: '统计日期 YYYY-MM-DD，留空则统计全部' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_alarms',
      description: '查询路线偏离告警记录',
      parameters: {
        type: 'object',
        properties: {
          only_unhandled: { type: 'boolean', description: '是否只返回未处理的告警' },
        },
      },
    },
  },
];

const STATUS_FROM_TEXT: Record<string, TaskStatus> = {
  待分派: 'pending',
  已分派: 'assigned',
  已认定: 'verified',
  执行中: 'running',
  已完成: 'completed',
  已取消: 'cancelled',
  pending: 'pending',
  assigned: 'assigned',
  verified: 'verified',
  running: 'running',
  completed: 'completed',
  cancelled: 'cancelled',
};

/** 将 ISO 时间格式化为东八区 “YYYY-MM-DD HH:mm” */
function fmtLocal(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Date(d.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ');
}

/** 将任务记录整理为模型易读的精简结构 */
function brief(t: TaskView) {
  return {
    task_no: t.task_no,
    title: t.title,
    direction: t.direction,
    status: t.status_text,
    校车: t.plate_no,
    司机: t.driver_name || '未分派',
    路线: t.route_name,
    开始时间: fmtLocal(t.start_time),
    结束时间: fmtLocal(t.end_time),
    偏离次数: t.deviation_count,
  };
}

/** 工具执行器：把模型发起的调用落到真实的数据库查询上 */
function executeTool(name: string, args: Record<string, any>, ctx: AgentContext): { data: any; summary: string } {
  switch (name) {
    case 'query_tasks': {
      const limit = Math.min(20, Math.max(1, Number(args.limit || 8)));
      const filters: any = {
        status: STATUS_FROM_TEXT[String(args.status || '')] || undefined,
        date: args.date || undefined,
        keyword: args.keyword || undefined,
        page: 1,
        pageSize: args.upcoming ? 1 : limit,
      };
      // 权限隔离：司机只能查询本人任务
      if (ctx.role === 'driver') filters.driverId = ctx.uid;
      if (args.driver_name) {
        const d = db.get<any>('SELECT id, name FROM drivers WHERE name LIKE ? LIMIT 1', `%${args.driver_name}%`);
        if (!d) return { data: { total: 0, list: [] }, summary: `未找到司机“${args.driver_name}”` };
        if (ctx.role === 'driver' && d.id !== ctx.uid) {
          return { data: { total: 0, list: [] }, summary: '司机无权查询其他司机的任务' };
        }
        filters.driverId = d.id;
      }
      if (args.plate_no) {
        const b = db.get<any>('SELECT id FROM buses WHERE plate_no LIKE ? LIMIT 1', `%${args.plate_no}%`);
        if (!b) return { data: { total: 0, list: [] }, summary: `未找到车牌“${args.plate_no}”` };
        filters.busId = b.id;
      }
      if (args.upcoming) {
        filters.upcoming = true;
        filters.status = filters.status || 'assigned';
      }
      const res = listTasks(filters);
      return {
        data: { total: res.total, list: res.list.map(brief) },
        summary: `query_tasks(${JSON.stringify(args)}) → 共 ${res.total} 条`,
      };
    }
    case 'get_task_detail': {
      const row = db.get<any>('SELECT id, driver_id FROM tasks WHERE task_no = ?', String(args.task_no || ''));
      if (!row) return { data: null, summary: `未找到任务 ${args.task_no}` };
      if (ctx.role === 'driver' && row.driver_id !== ctx.uid) {
        throw new AppError('无权查看他人的任务', 403);
      }
      const d = getTaskDetail(row.id);
      return {
        data: {
          task_no: d.task_no,
          title: d.title,
          状态: d.status_text,
          校车: d.plate_no,
          司机: d.driver_name || '未分派',
          路线: d.route_name,
          开始时间: fmtLocal(d.start_time),
          结束时间: fmtLocal(d.end_time),
          认定时间: fmtLocal(d.verified_at),
          开始执行时间: fmtLocal(d.started_at),
          结束时间点: fmtLocal(d.finished_at),
          轨迹点数: d.points.length,
          偏离次数: d.deviation_count,
          告警: d.alarms.map((a: AlarmRow) => ({ 内容: a.message, 是否处理: a.handled ? '已处理' : '未处理' })),
          是否已签名: d.signature ? '是' : '否',
        },
        summary: `get_task_detail(${d.task_no})`,
      };
    }
    case 'task_statistics': {
      const date = args.date || todayStr();
      const statuses: TaskStatus[] = ['pending', 'assigned', 'verified', 'running', 'completed', 'cancelled'];
      // 司机只能统计本人任务，避免通过 Agent 间接获取全站数据
      if (ctx.role === 'driver') {
        const range = db.get<any>(
          `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
           FROM tasks WHERE driver_id = ? AND date(start_time, '+8 hours') = ?`,
          ctx.uid,
          date,
        );
        const all = db.get<{ total: number; completed: number }>(
          `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
           FROM tasks WHERE driver_id = ?`,
          ctx.uid,
        )!;
        const rows = db.all<{ status: string; c: number }>(
          'SELECT status, COUNT(*) AS c FROM tasks WHERE driver_id = ? GROUP BY status',
          ctx.uid,
        );
        const distribution = statuses.map((s) => ({
          status: s,
          label: TASK_STATUS_TEXT[s],
          count: rows.find((r) => r.status === s)?.c || 0,
        }));
        const statusCount = distribution.map((d) => `${d.label} ${d.count} 个`).join('，');
        const rate = all.total ? Math.round((all.completed / all.total) * 1000) / 10 : 0;
        return {
          data: {
            日期: date,
            我的任务总数: all.total,
            我的已完成: all.completed || 0,
            我的完成率: `${rate}%`,
            当日任务总数: range.total,
            当日已完成: range.completed || 0,
            全部任务状态分布: distribution,
          },
          summary: `task_statistics(${date}, 仅本人) → ${all.total} 个任务；${statusCount}`,
        };
      }

      const ov = getOverview();
      const statusCount = ov.distribution.map((d) => `${d.label} ${d.count} 个`).join('，');
      const range = db.get<any>(
        `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
         FROM tasks WHERE date(start_time, '+8 hours') = ?`,
        date,
      );
      return {
        data: {
          日期: date,
          当日任务总数: range.total,
          当日已完成: range.completed || 0,
          全部任务状态分布: ov.distribution,
          校车总数: ov.busTotal,
          空闲校车: ov.busTotal - ov.busRunning,
          司机总数: ov.driverTotal,
          在岗司机: ov.driverActive,
          未处理告警: ov.alarmUnhandled,
          整体完成率: `${ov.completionRate}%`,
        },
        summary: `task_statistics(${date}) → ${range.total} 个任务；${statusCount}`,
      };
    }
    case 'list_alarms': {
      const res = listAlarms({
        handled: args.only_unhandled === false ? undefined : '0',
        driverId: ctx.role === 'driver' ? ctx.uid : undefined,
        pageSize: 10,
      });
      return {
        data: {
          total: res.total,
          list: res.list.map((a: any) => ({
            task_no: a.task_no,
            告警内容: a.message,
            距离米: a.distance,
            时间: fmtLocal(a.created_at),
            是否处理: a.handled ? '已处理' : '未处理',
            司机: a.driver_name || '未分派',
          })),
        },
        summary: `list_alarms(only_unhandled=${args.only_unhandled !== false}) → ${res.total} 条`,
      };
    }
    default:
      return { data: null, summary: `未知工具 ${name}` };
  }
}

/** 调用 OpenAI 兼容的 Chat Completions 接口 */
async function chatCompletion(messages: any[], withTools: boolean) {
  const url = `${config.llm.baseUrl.replace(/\/$/, '')}/chat/completions`;
  const body: Record<string, any> = {
    model: config.llm.model,
    messages,
    temperature: 0.2,
    stream: false,
  };
  if (withTools) {
    body.tools = TOOLS;
    body.tool_choice = 'auto';
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.llm.apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(config.llm.timeoutMs),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`LLM 接口返回 ${res.status}：${text.slice(0, 200)}`);
  }
  const json: any = await res.json();
  return json.choices?.[0]?.message;
}

function systemPrompt(ctx: AgentContext): string {
  const scope =
    ctx.role === 'driver'
      ? `当前用户是司机“${ctx.name}”（工号信息由系统按身份过滤），你只能查询和回答该司机本人的接送任务，不能查询其他司机的数据。`
      : `当前用户是后台管理员“${ctx.name}”，可以查询全部校车、司机、路线与任务数据。`;
  return [
    '你是“校车接送任务管理系统”的智能查询助手，负责把管理员或司机的问题转换为数据库查询并给出准确回答。',
    '规则：1) 必须调用提供的工具获取真实数据，禁止编造任务编号、时间或数量；2) 涉及“今天/明天/昨天”时请结合下面的当前日期换算为 YYYY-MM-DD；',
    '3) 回答使用简体中文，先给结论再列明细，明细逐条编号，包含任务编号、标题、校车、司机、路线、时间、状态；',
    '4) 如果查询结果为空，要明确告知未查询到并给出可能原因（如日期或状态条件）；5) 回答简洁，不超过 200 字，不要输出 JSON 原文。',
    `当前日期：${todayStr()}（东八区）。${scope}`,
  ].join('\n');
}

/** 本地规则解析（无大模型密钥或调用失败时的降级通道） */
function localAgent(question: string, ctx: AgentContext): AgentResult {
  const q = question.trim();
  const trace: ToolTrace[] = [];
  const call = (name: string, args: Record<string, any>) => {
    const { data, summary } = executeTool(name, args, ctx);
    trace.push({ name, args, summary });
    return data;
  };

  // 1. 任务详情
  const taskNo = q.match(/CB\d{11}/i)?.[0]?.toUpperCase();
  if (taskNo) {
    const d = call('get_task_detail', { task_no: taskNo });
    if (!d) return { answer: `未查询到编号为 ${taskNo} 的任务，请确认任务编号是否正确。`, mode: 'local', toolTrace: trace };
    return {
      answer: `任务 ${d.task_no}（${d.title}）当前状态为「${d.状态}」，校车 ${d.校车}，司机 ${d.司机}，路线“${d.路线}”，已记录轨迹点 ${d.轨迹点数} 个，路线偏离 ${d.偏离次数} 次${d.告警.length ? `，告警记录：${d.告警.map((a: any) => a.内容).join('；')}` : ''}。`,
      mode: 'local',
      toolTrace: trace,
    };
  }

  // 2. 告警查询
  if (/告警|报警|偏离/.test(q)) {
    const d = call('list_alarms', { only_unhandled: !/已处理/.test(q) });
    if (!d.list.length) return { answer: '当前没有未处理的路线偏离告警，所有车辆运行正常。', mode: 'local', toolTrace: trace };
    return {
      answer: `共查询到 ${d.total} 条未处理告警：\n` + d.list.map((a: any, i: number) => `${i + 1}. ${a.task_no}：${a.告警内容}（${a.司机}，${fmtLocal(a.时间)}）`).join('\n'),
      mode: 'local',
      toolTrace: trace,
    };
  }

  // 3. 统计类问题
  if (/统计|汇总|多少|几个|几趟|完成率|总数/.test(q)) {
    const d = call('task_statistics', { date: undefined });
    if (ctx.role === 'driver') {
      const dist = d.全部任务状态分布
        .filter((s: any) => s.count > 0)
        .map((s: any) => `${s.label} ${s.count} 个`)
        .join('、');
      return {
        answer: `您名下共有 ${d.我的任务总数} 个接送任务，已完成 ${d.我的已完成} 个，完成率 ${d.我的完成率}；${d.日期} 有 ${d.当日任务总数} 个任务，已完成 ${d.当日已完成} 个${dist ? `；名下全部任务状态：${dist}` : ''}。`,
        mode: 'local',
        toolTrace: trace,
      };
    }
    return {
      answer: `${d.日期} 共有 ${d.当日任务总数} 个接送任务，已完成 ${d.当日已完成} 个；全部任务中${d.全部任务状态分布.filter((s: any) => s.count > 0).map((s: any) => `${s.label} ${s.count} 个`).join('、')}；当前在岗司机 ${d.在岗司机}/${d.司机总数} 人，校车 ${d.校车总数} 辆，未处理告警 ${d.未处理告警} 条。`,
      mode: 'local',
      toolTrace: trace,
    };
  }

  // 4. 列表查询
  const today = todayStr();
  const args: Record<string, any> = { limit: 8 };
  if (/今天|今日/.test(q)) args.date = today;
  else if (/明天/.test(q)) args.date = todayStr(new Date(Date.now() + 24 * 3600 * 1000));
  else if (/昨天/.test(q)) args.date = todayStr(new Date(Date.now() - 24 * 3600 * 1000));
  if (/已完成|完成了|跑完/.test(q)) args.status = 'completed';
  else if (/执行中|进行中|正在|运行中/.test(q)) args.status = 'running';
  else if (/待分派/.test(q)) args.status = 'pending';
  else if (/已分派|待执行/.test(q)) args.status = 'assigned';
  else if (/已认定/.test(q)) args.status = 'verified';
  else if (/已取消/.test(q)) args.status = 'cancelled';
  if (/下一个|下一趟|最近|即将/.test(q)) {
    args.upcoming = true;
    args.status = args.status || 'assigned';
  }
  const plate = q.match(/鄂A[·.\-]?[A-Z0-9]{3,6}/i)?.[0];
  if (plate) args.plate_no = plate;
  if (ctx.role === 'admin') {
    const drivers = db.all<any>('SELECT name FROM drivers');
    const hit = drivers.find((d) => q.includes(d.name));
    if (hit) args.driver_name = hit.name;
  }
  const d = call('query_tasks', args);
  if (!d.list.length) {
    return { answer: `没有查询到符合条件的接送任务（条件：${JSON.stringify(args)}）。可以尝试去掉状态或日期条件再问一次。`, mode: 'local', toolTrace: trace };
  }
  const head = ctx.role === 'driver' ? `为您查询到 ${d.total} 条本人接送任务：` : `共查询到 ${d.total} 条接送任务：`;
  const lines = d.list.map((t: any, i: number) => `${i + 1}. ${t.task_no} ${t.title}（${t.direction}）｜${t.校车}｜${t.司机}｜${t.路线}｜${t.开始时间.slice(5)}~${t.结束时间.slice(11)}｜${t.status}`);
  return { answer: `${head}\n${lines.join('\n')}`, mode: 'local', toolTrace: trace };
}

/** 保存 Agent 对话日志（用于任务分析的审计） */
function logAgent(ctx: AgentContext, question: string, result: AgentResult) {
  try {
    db.run(
      `INSERT INTO agent_logs (role, user_id, question, answer, tool_trace, mode, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ctx.role,
      ctx.uid,
      question,
      result.answer,
      JSON.stringify(result.toolTrace),
      result.mode,
      new Date().toISOString(),
    );
  } catch {
    /* 日志失败不影响主流程 */
  }
}

/**
 * Agent 入口：
 * 1) 配置了大模型密钥 → 使用 Function Calling 多轮对话，由模型决定调用哪个数据库查询 API；
 * 2) 未配置或调用异常 → 自动降级为本地意图解析，保证功能始终可用。
 */
export async function runAgent(question: string, ctx: AgentContext): Promise<AgentResult> {
  if (!question || !question.trim()) throw new AppError('请输入要查询的问题');
  let result: AgentResult;
  if (!config.llm.apiKey) {
    result = localAgent(question, ctx);
  } else {
    try {
      result = await runAgentWithLlm(question, ctx);
    } catch (err: any) {
      result = localAgent(question, ctx);
      result.answer = `${result.answer}\n（大模型调用失败，已自动切换本地查询：${err?.message?.slice(0, 80) || '未知错误'}）`;
    }
  }
  logAgent(ctx, question, result);
  return result;
}

async function runAgentWithLlm(question: string, ctx: AgentContext): Promise<AgentResult> {
  const messages: any[] = [
    { role: 'system', content: systemPrompt(ctx) },
    { role: 'user', content: question },
  ];
  const trace: ToolTrace[] = [];
  for (let round = 0; round < 5; round++) {
    const msg = await chatCompletion(messages, true);
    if (!msg) throw new Error('模型未返回内容');
    messages.push(msg);
    const toolCalls = msg.tool_calls || [];
    if (!toolCalls.length) {
      const answer = String(msg.content || '').trim() || '抱歉，我暂时无法回答这个问题。';
      return { answer, mode: 'llm', toolTrace: trace };
    }
    for (const tc of toolCalls) {
      let args: Record<string, any> = {};
      try {
        args = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
      } catch {
        args = {};
      }
      let payload: any;
      try {
        const { data, summary } = executeTool(tc.function.name, args, ctx);
        payload = data;
        trace.push({ name: tc.function.name, args, summary });
      } catch (e: any) {
        payload = { error: e?.message || '工具执行失败' };
        trace.push({ name: tc.function.name, args, summary: `调用失败：${payload.error}` });
      }
      messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(payload) });
    }
  }
  throw new Error('Agent 工具调用轮次超限');
}
