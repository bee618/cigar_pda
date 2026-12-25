<template>
  <p-sheet :show="show" :title="adding ? '新建会员' : '选会员'" @update:show="emit('update:show', false)">
    <view v-if="adding" class="col">
      <text class="m">顾客手机会收到验证码，让顾客告诉你。</text>
      <input v-model="phone" class="inp" type="number" maxlength="11" placeholder="顾客手机号" />
      <view class="row"><input v-model="code" class="inp f1" type="number" maxlength="8" placeholder="短信验证码" /><view :class="['opt', { on: !sent }]" role="button" @tap="sms">{{ sent ? '已发送' : '发验证码' }}</view></view>
      <input v-model="name" class="inp" maxlength="20" placeholder="称呼（选填）" />
    </view>
    <view v-else class="col">
      <view class="row"><input v-model="kw" class="inp f1" placeholder="手机号后 4 位或昵称" confirm-type="search" @confirm="find" /><view class="opt on" role="button" @tap="find">查询</view></view>
      <view v-for="m in list" :key="m.id" class="row r" role="button" @tap="emit('pick', m)"><view class="f1"><text class="b">{{ m.remark_name || m.nickname }}</text><view class="m">{{ m.phone }}</view></view><text class="m">选这位</text></view>
      <p-empty v-if="done && !list.length" text="没有找到这位会员" />
    </view>
    <template #foot>
      <template v-if="adding"><view class="btn lt" role="button" @tap="adding = false">返回</view><view class="btn" role="button" @tap="create">新建并选中</view></template>
      <template v-else><view class="btn lt" role="button" @tap="emit('pick', null)">用散客</view><view class="btn" role="button" @tap="adding = true">新建会员</view></template>
    </template>
  </p-sheet>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'
import { pos, type Member } from '@/api/pos'
import { toast } from '@/utils/ui'
const props = defineProps<{ show: boolean }>()
const emit = defineEmits(['update:show', 'pick'])
const kw = ref(''), phone = ref(''), code = ref(''), name = ref('')
const list = ref<Member[]>([])
const done = ref(false), adding = ref(false), sent = ref(false)
watch(() => props.show, () => { kw.value = phone.value = code.value = name.value = ''; list.value = []; done.value = adding.value = sent.value = false })
async function find() {
  if (kw.value.trim().length < 2) return toast('请输入手机号后 4 位或昵称')
  list.value = await pos.members(kw.value.trim())
  done.value = true
}
async function sms() {
  if (sent.value) return
  if (!/^1[3-9]\d{9}$/.test(phone.value)) return toast('手机号不对')
  const r = await pos.memberSms(phone.value)
  if (r.exists && r.member) { toast('已经是会员了，直接选中'); return emit('pick', r.member) }
  sent.value = true
}
async function create() {
  if (!phone.value || !code.value) return toast('请填手机号和验证码')
  emit('pick', await pos.memberCreate({ phone: phone.value, code: code.value, nickname: name.value.trim() }))
}
</script>
<style lang="scss" scoped>.r { min-height: p(54); border-bottom: 1px solid $line; }</style>
