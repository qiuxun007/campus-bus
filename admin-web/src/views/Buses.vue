<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { busApi } from '@/api';
import BaseModal from '@/components/BaseModal.vue';
import SvgIcon from '@/components/SvgIcon.vue';
import { useToastStore } from '@/stores/toast';
import type { Bus } from '@/types';
import { BUS_STATUS, fmtDateTime } from '@/utils/format';

const toast = useToastStore();
const list = ref<Bus[]>([]);
const loading = ref(false);
const keyword = ref('');
const statusFilter = ref('');

async function load() {
  loading.value = true;
  try {
    const res = await busApi.list({ keyword: keyword.value || undefined, status: statusFilter.value || undefined });
    list.value = res.list;
  } catch (e: any) {
    toast.error(e?.message || '加载校车列表失败');
  } finally {
    loading.value = false;
  }
}

/* 新增 / 编辑 */
const showForm = ref(false);
const saving = ref(false);
const editingId = ref<number | null>(null);
const form = reactive({ plateNo: '', model: '', seats: 45, status: 'idle', remark: '' });

function openCreate() {
  editingId.value = null;
  Object.assign(form, { plateNo: '', model: '', seats: 45, status: 'idle', remark: '' });
  showForm.value = true;
}
function openEdit(b: Bus) {
  editingId.value = b.id;
  Object.assign(form, { plateNo: b.plate_no, model: b.model, seats: b.seats, status: b.status, remark: b.remark || '' });
  showForm.value = true;
}
async function submitForm() {
  if (!form.plateNo.trim()) return toast.error('请输入车牌号');
  if (!form.model.trim()) return toast.error('请输入车型');
  if (!form.seats || form.seats <= 0) return toast.error('请输入正确的座位数');
  saving.value = true;
  try {
    if (editingId.value) {
      await busApi.update(editingId.value, { ...form, plateNo: form.plateNo.trim() });
      toast.success('校车信息已更新');
    } else {
      await busApi.create({ ...form, plateNo: form.plateNo.trim() });
      toast.success('校车添加成功');
    }
    showForm.value = false;
    await load();
  } catch (e: any) {
    toast.error(e?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

/* 二维码 */
const showQr = ref(false);
const qr = ref<{ plateNo: string; qrContent: string; dataUrl: string } | null>(null);
const qrLoading = ref(false);
async function openQr(b: Bus) {
  showQr.value = true;
  qr.value = null;
  qrLoading.value = true;
  try {
    qr.value = await busApi.qrcode(b.id);
  } catch (e: any) {
    toast.error(e?.message || '生成二维码失败');
  } finally {
    qrLoading.value = false;
  }
}

/* 删除 */
const showDelete = ref(false);
const deleteTarget = ref<Bus | null>(null);
function openDelete(b: Bus) {
  deleteTarget.value = b;
  showDelete.value = true;
}
async function submitDelete() {
  if (!deleteTarget.value) return;
  try {
    await busApi.remove(deleteTarget.value.id);
    toast.success('校车已删除');
    showDelete.value = false;
    await load();
  } catch (e: any) {
    toast.error(e?.message || '删除失败');
  }
}

onMounted(load);
</script>

<template>
  <div class="space-y-4">
    <div class="card flex flex-wrap items-center justify-between gap-3 p-4">
      <div class="flex flex-wrap items-center gap-2">
        <div class="relative">
          <div class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><SvgIcon name="search" :size="16" /></div>
          <input v-model="keyword" class="input w-[260px] pl-9" placeholder="搜索车牌号 / 车型" @keyup.enter="load" />
        </div>
        <select v-model="statusFilter" class="input w-[140px]" @change="load">
          <option value="">全部状态</option>
          <option value="idle">空闲</option>
          <option value="running">运行中</option>
          <option value="maintenance">维修中</option>
        </select>
        <button class="btn-ghost" @click="load"><SvgIcon name="refresh" :size="15" /> 刷新</button>
      </div>
      <button class="btn-primary" @click="openCreate"><SvgIcon name="plus" :size="16" /> 新增校车</button>
    </div>

    <div class="card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[980px] border-collapse">
          <thead class="bg-slate-50/80">
            <tr class="border-b border-slate-200/80">
              <th class="th">校车信息</th>
              <th class="th">核载人数</th>
              <th class="th">校车二维码</th>
              <th class="th">运行状态</th>
              <th class="th">关联任务</th>
              <th class="th">登记时间</th>
              <th class="th text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading"><td colspan="7" class="py-14 text-center text-sm text-ink-400">正在加载校车数据…</td></tr>
            <tr v-else-if="!list.length"><td colspan="7" class="py-14 text-center text-sm text-ink-400">暂无校车数据</td></tr>
            <tr v-for="b in list" v-else :key="b.id" class="border-b border-slate-100 transition last:border-0 hover:bg-brand-50/30">
              <td class="td">
                <div class="flex items-center gap-3">
                  <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100"><SvgIcon name="bus" :size="20" /></div>
                  <div>
                    <div class="text-[14px] font-semibold tracking-wide text-ink-800">{{ b.plate_no }}</div>
                    <div class="mt-0.5 text-xs text-ink-400">{{ b.model }}</div>
                  </div>
                </div>
              </td>
              <td class="td"><span class="text-[15px] font-semibold text-ink-700 tabular-nums">{{ b.seats }}</span><span class="ml-1 text-xs text-ink-400">座</span></td>
              <td class="td">
                <button class="btn-ghost btn-sm" @click="openQr(b)"><SvgIcon name="qr" :size="14" /> 查看二维码</button>
              </td>
              <td class="td"><span class="tag" :class="BUS_STATUS[b.status].badge">{{ BUS_STATUS[b.status].label }}</span></td>
              <td class="td">
                <span class="text-ink-700 tabular-nums">{{ b.task_total || 0 }}</span>
                <span class="ml-1 text-xs text-ink-400">个</span>
                <span v-if="b.task_active" class="ml-2 tag bg-amber-50 text-amber-700 ring-1 ring-amber-100">进行中 {{ b.task_active }}</span>
              </td>
              <td class="td text-xs text-ink-400">{{ fmtDateTime(b.created_at) }}</td>
              <td class="td">
                <div class="flex items-center justify-end gap-1">
                  <button class="btn-ghost btn-sm" @click="openEdit(b)"><SvgIcon name="edit" :size="14" /> 编辑</button>
                  <button class="btn-ghost btn-sm hover:!border-rose-200 hover:!bg-rose-50 hover:!text-rose-600" @click="openDelete(b)"><SvgIcon name="trash" :size="14" /></button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 新增/编辑弹窗 -->
    <BaseModal v-model="showForm" :title="editingId ? '编辑校车信息' : '新增校车'" :subtitle="editingId ? '修改车牌号会同步更新该车二维码' : '登记新的校车并自动生成唯一二维码'" width="540px">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label class="label">车牌号 <span class="text-rose-500">*</span></label>
          <input v-model="form.plateNo" class="input" placeholder="例如：鄂A·H2101" maxlength="12" />
        </div>
        <div>
          <label class="label">核载人数 <span class="text-rose-500">*</span></label>
          <input v-model.number="form.seats" type="number" min="1" max="80" class="input" />
        </div>
        <div class="sm:col-span-2">
          <label class="label">车型 <span class="text-rose-500">*</span></label>
          <input v-model="form.model" class="input" placeholder="例如：宇通 ZK6122H 客车" />
        </div>
        <div>
          <label class="label">运行状态</label>
          <select v-model="form.status" class="input">
            <option value="idle">空闲</option>
            <option value="running">运行中</option>
            <option value="maintenance">维修中</option>
          </select>
        </div>
        <div class="sm:col-span-2">
          <label class="label">备注</label>
          <textarea v-model="form.remark" rows="2" class="input resize-none" placeholder="可选，例如购置年份、负责线路等"></textarea>
        </div>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="showForm = false">取消</button>
        <button class="btn-primary" :disabled="saving" @click="submitForm">{{ saving ? '保存中…' : '保存' }}</button>
      </template>
    </BaseModal>

    <!-- 二维码弹窗 -->
    <BaseModal v-model="showQr" title="校车认定二维码" :subtitle="qr ? `${qr.plateNo} · 打印张贴于车门或上车处，供司机扫码认定任务` : '正在生成…'" width="420px">
      <div v-if="qrLoading" class="flex h-[320px] items-center justify-center text-sm text-ink-400">二维码生成中…</div>
      <div v-else-if="qr" class="flex flex-col items-center">
        <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
          <img :src="qr.dataUrl" alt="校车二维码" class="h-[240px] w-[240px]" />
        </div>
        <div class="mt-4 w-full rounded-xl bg-slate-50 px-4 py-3 text-center">
          <div class="text-[11px] text-ink-400">二维码内容（含车牌与防伪密钥）</div>
          <div class="mt-1 break-all font-mono text-[12px] text-ink-600">{{ qr.qrContent }}</div>
        </div>
        <p class="mt-3 text-center text-xs leading-relaxed text-ink-400">司机在移动端“扫码认定”页扫描该二维码后，系统会自动匹配该校车当日待执行的接送任务并完成身份认定。</p>
      </div>
    </BaseModal>

    <!-- 删除确认 -->
    <BaseModal v-model="showDelete" title="删除校车" width="420px">
      <p class="text-sm text-ink-600">确定删除校车 <span class="font-medium text-ink-800">{{ deleteTarget?.plate_no }}</span> 吗？已产生任务的校车不允许删除。</p>
      <template #footer>
        <button class="btn-ghost" @click="showDelete = false">取消</button>
        <button class="btn-danger" @click="submitDelete">确认删除</button>
      </template>
    </BaseModal>
  </div>
</template>
