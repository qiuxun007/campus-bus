<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { driverApi } from '@/api';
import BaseModal from '@/components/BaseModal.vue';
import SvgIcon from '@/components/SvgIcon.vue';
import { useToastStore } from '@/stores/toast';
import type { Driver } from '@/types';
import { DRIVER_STATUS, fmtDateTime } from '@/utils/format';

const toast = useToastStore();
const list = ref<Driver[]>([]);
const loading = ref(false);
const keyword = ref('');
const statusFilter = ref('');

async function load() {
  loading.value = true;
  try {
    const res = await driverApi.list({ keyword: keyword.value || undefined, status: statusFilter.value || undefined });
    list.value = res.list;
  } catch (e: any) {
    toast.error(e?.message || '加载司机列表失败');
  } finally {
    loading.value = false;
  }
}

/* 新增/编辑 */
const showForm = ref(false);
const saving = ref(false);
const editingId = ref<number | null>(null);
const form = reactive({ name: '', phone: '', licenseNo: '', employeeNo: '', status: 'active', password: '' });

function openCreate() {
  editingId.value = null;
  Object.assign(form, { name: '', phone: '', licenseNo: '', employeeNo: '', status: 'active', password: '' });
  showForm.value = true;
}
function openEdit(d: Driver) {
  editingId.value = d.id;
  Object.assign(form, { name: d.name, phone: d.phone, licenseNo: d.license_no, employeeNo: d.employee_no, status: d.status, password: '' });
  showForm.value = true;
}
async function submitForm() {
  if (!form.name.trim()) return toast.error('请输入司机姓名');
  if (!/^1\d{10}$/.test(form.phone)) return toast.error('请输入 11 位手机号');
  if (!form.licenseNo.trim()) return toast.error('请输入驾驶证号');
  saving.value = true;
  try {
    if (editingId.value) {
      await driverApi.update(editingId.value, {
        name: form.name.trim(),
        phone: form.phone,
        licenseNo: form.licenseNo.trim(),
        status: form.status,
        ...(form.password ? { password: form.password } : {}),
      });
      toast.success('司机信息已更新');
    } else {
      await driverApi.create({
        name: form.name.trim(),
        phone: form.phone,
        licenseNo: form.licenseNo.trim(),
        employeeNo: form.employeeNo.trim() || undefined,
        password: form.password || '123456',
      });
      toast.success('司机创建成功，初始密码 123456');
    }
    showForm.value = false;
    await load();
  } catch (e: any) {
    toast.error(e?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

/* 删除 */
const showDelete = ref(false);
const deleteTarget = ref<Driver | null>(null);
function openDelete(d: Driver) {
  deleteTarget.value = d;
  showDelete.value = true;
}
async function submitDelete() {
  if (!deleteTarget.value) return;
  try {
    await driverApi.remove(deleteTarget.value.id);
    toast.success('司机已删除');
    showDelete.value = false;
    await load();
  } catch (e: any) {
    toast.error(e?.message || '删除失败');
  }
}

/* 在岗/请假切换 */
async function toggleStatus(d: Driver) {
  try {
    await driverApi.update(d.id, { status: d.status === 'active' ? 'leave' : 'active' });
    toast.success(d.status === 'active' ? `${d.name} 已设为请假` : `${d.name} 已恢复在岗`);
    await load();
  } catch (e: any) {
    toast.error(e?.message || '操作失败');
  }
}

const avatarTone = ['bg-brand-100 text-brand-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-700', 'bg-violet-100 text-violet-700', 'bg-sky-100 text-sky-700'];

onMounted(load);
</script>

<template>
  <div class="space-y-4">
    <div class="card flex flex-wrap items-center justify-between gap-3 p-4">
      <div class="flex flex-wrap items-center gap-2">
        <div class="relative">
          <div class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><SvgIcon name="search" :size="16" /></div>
          <input v-model="keyword" class="input w-[250px] pl-9" placeholder="搜索姓名 / 手机号 / 工号" @keyup.enter="load" />
        </div>
        <select v-model="statusFilter" class="input w-[130px]" @change="load">
          <option value="">全部状态</option>
          <option value="active">在岗</option>
          <option value="leave">请假</option>
        </select>
        <button class="btn-ghost" @click="load"><SvgIcon name="refresh" :size="15" /> 刷新</button>
      </div>
      <button class="btn-primary" @click="openCreate"><SvgIcon name="plus" :size="16" /> 新增司机</button>
    </div>

    <div class="card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[1020px] border-collapse">
          <thead class="bg-slate-50/80">
            <tr class="border-b border-slate-200/80">
              <th class="th">司机</th>
              <th class="th">工号 / 手机号</th>
              <th class="th">驾驶证号</th>
              <th class="th">在岗状态</th>
              <th class="th">任务统计</th>
              <th class="th">入职登记</th>
              <th class="th text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading"><td colspan="7" class="py-14 text-center text-sm text-ink-400">正在加载司机数据…</td></tr>
            <tr v-else-if="!list.length"><td colspan="7" class="py-14 text-center text-sm text-ink-400">暂无司机数据</td></tr>
            <tr v-for="(d, i) in list" v-else :key="d.id" class="border-b border-slate-100 transition last:border-0 hover:bg-brand-50/30">
              <td class="td">
                <div class="flex items-center gap-3">
                  <div class="flex h-10 w-10 items-center justify-center rounded-full text-[15px] font-semibold" :class="avatarTone[i % avatarTone.length]">{{ d.name.slice(0, 1) }}</div>
                  <div>
                    <div class="text-[14px] font-semibold text-ink-800">{{ d.name }}</div>
                    <div class="mt-0.5 text-xs text-ink-400">{{ DRIVER_STATUS[d.status].label }} · 校车驾驶员</div>
                  </div>
                </div>
              </td>
              <td class="td">
                <div class="font-mono text-[13px] text-ink-700">{{ d.employee_no }}</div>
                <div class="mt-0.5 text-xs text-ink-400">{{ d.phone }}</div>
              </td>
              <td class="td"><span class="font-mono text-[12.5px] text-ink-500">{{ d.license_no }}</span></td>
              <td class="td"><span class="tag" :class="DRIVER_STATUS[d.status].badge">{{ DRIVER_STATUS[d.status].label }}</span></td>
              <td class="td">
                <span class="text-[13px] text-ink-600">累计 <b class="text-ink-800">{{ d.task_total || 0 }}</b> 个</span>
                <span class="ml-1.5 text-[13px] text-ink-600">已完成 <b class="text-emerald-600">{{ d.task_completed || 0 }}</b> 个</span>
              </td>
              <td class="td text-xs text-ink-400">{{ fmtDateTime(d.created_at).slice(0, 10) }}</td>
              <td class="td">
                <div class="flex items-center justify-end gap-1">
                  <button class="btn-ghost btn-sm" @click="toggleStatus(d)">
                    {{ d.status === 'active' ? '设为请假' : '恢复在岗' }}
                  </button>
                  <button class="btn-ghost btn-sm" @click="openEdit(d)"><SvgIcon name="edit" :size="14" /> 编辑</button>
                  <button class="btn-ghost btn-sm hover:!border-rose-200 hover:!bg-rose-50 hover:!text-rose-600" @click="openDelete(d)"><SvgIcon name="trash" :size="14" /></button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 新增/编辑弹窗 -->
    <BaseModal v-model="showForm" :title="editingId ? '编辑司机信息' : '新增司机'" :subtitle="editingId ? '可重置司机端登录密码' : '新司机默认登录密码为 123456，手机号即为登录账号'" width="560px">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label class="label">姓名 <span class="text-rose-500">*</span></label>
          <input v-model="form.name" class="input" placeholder="请输入司机姓名" maxlength="12" />
        </div>
        <div>
          <label class="label">手机号（登录账号） <span class="text-rose-500">*</span></label>
          <input v-model="form.phone" class="input" placeholder="11 位手机号" maxlength="11" />
        </div>
        <div>
          <label class="label">驾驶证号 <span class="text-rose-500">*</span></label>
          <input v-model="form.licenseNo" class="input font-mono" placeholder="驾驶证档案编号" maxlength="24" />
        </div>
        <div>
          <label class="label">工号</label>
          <input v-model="form.employeeNo" class="input" :placeholder="editingId ? '工号不可修改' : '留空自动生成'" :disabled="!!editingId" />
        </div>
        <div>
          <label class="label">在岗状态</label>
          <select v-model="form.status" class="input">
            <option value="active">在岗</option>
            <option value="leave">请假</option>
          </select>
        </div>
        <div>
          <label class="label">{{ editingId ? '重置密码（留空不修改）' : '初始密码' }}</label>
          <input v-model="form.password" class="input" :placeholder="editingId ? '不修改请留空' : '默认 123456'" maxlength="20" />
        </div>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="showForm = false">取消</button>
        <button class="btn-primary" :disabled="saving" @click="submitForm">{{ saving ? '保存中…' : '保存' }}</button>
      </template>
    </BaseModal>

    <!-- 删除确认 -->
    <BaseModal v-model="showDelete" title="删除司机" width="420px">
      <p class="text-sm text-ink-600">确定删除司机 <span class="font-medium text-ink-800">{{ deleteTarget?.name }}</span>（{{ deleteTarget?.employee_no }}）吗？已有历史任务的司机不允许删除。</p>
      <template #footer>
        <button class="btn-ghost" @click="showDelete = false">取消</button>
        <button class="btn-danger" @click="submitDelete">确认删除</button>
      </template>
    </BaseModal>
  </div>
</template>
