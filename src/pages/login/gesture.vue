<template>
  <p-page :title="lock.has ? '修改手势' : '设置手势'" :back="!forced" :shop="false">
    <view class="gs">
      <template v-if="asking">
        <view class="h2">先输入登录密码</view>
        <input v-model="pwd" class="inp" password placeholder="登录密码" @confirm="next" />
        <view class="row w"><view :class="['btn', { dis: !pwd }]" role="button" @tap="next">下一步</view></view>
      </template>
      <template v-else>
        <view class="h2">{{ first ? '再画一次' : '画一个手势' }}</view>
        <view :class="['tx', { 'c-red': err }]">{{ busy ? '正在保存' : err || (first ? '和刚才一样' : '至少连 4 个点') }}</view>
        <p-gesture ref="pad" :busy="busy" @start="err = ''" @done="draw" />
        <view v-if="first" class="link" role="button" @tap="again('')">重新画</view>
      </template>
    </view>
    <view class="hint">以后打开应用、离开一段时间回来，画手势就能接着用。换会员、退货、招待出库这些要确认本人的地方，也可以画手势。手势跟着账号，换一台 PDA 也是这个。</view>
    <template v-if="forced" #foot><view class="foot"><view class="link" role="button" @tap="leave">换账号</view></view></template>
  </p-page>
</template>
<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { auth, pos } from '@/api/pos'
import { clearLogin } from '@/stores/session'
import { lock, saveGesture, takePassword } from '@/stores/lock'
import { back, home, toast } from '@/utils/ui'

/** 登录后必须设好才能进首页；从系统设置进来的是修改 */
const forced = getCurrentPages().length < 2
const pwd = ref(takePassword())
const asking = ref(!pwd.value)
const first = ref('')
const err = ref('')
const busy = ref(false)
const pad = ref<any>(null)
const next = () => { if (pwd.value) asking.value = false }
function again(text: string) { first.value = ''; err.value = text; pad.value?.clear() }
async function draw(value: string) {
  if (value.length < 4) { err.value = '至少连 4 个点'; return pad.value.fail() }
  if (!first.value) {
    first.value = value
    return pad.value.clear()
  }
  if (value !== first.value) { first.value = ''; err.value = '两次画的不一样，重新画一个'; return pad.value.fail() }
  busy.value = true
  try {
    await pos.setGesture(pwd.value, value)
    saveGesture(true)
    lock.forgot = false
    toast('手势已设置')
    forced ? home() : back()
  } catch (e: any) {
    // 最常见是登录密码不对，回到第一步
    pwd.value = ''
    asking.value = true
    await nextTick()
    again('')
    toast(e.message)
  } finally { busy.value = false }
}
async function leave() {
  await auth.logout().catch(() => {})
  clearLogin()
  uni.reLaunch({ url: '/pages/login/login' })
}
</script>
<style lang="scss" scoped>
.gs { padding: p(28) p(24) p(12); display: flex; flex-direction: column; align-items: center; gap: p(12); } .w { width: 100%; }
.tx { min-height: p(24); margin-bottom: p(8); font-size: p(16); line-height: p(24); color: $sub; &.c-red { color: $red; } }
</style>
