<template>
  <view class="lk" @touchmove.stop.prevent>
    <view class="f1" />
    <view class="nm ell">{{ session.user?.nickname || session.user?.username }}</view>
    <view :class="['tx', { 'c-red': err }]">{{ busy ? '正在核对' : err || '画手势解锁' }}</view>
    <p-gesture ref="pad" :busy="busy" @start="err = ''" @done="check" />
    <view class="f1" />
    <view class="row ft"><view class="link" role="button" @tap="relogin(true)">忘记手势</view><view class="link" role="button" @tap="relogin(false)">换账号</view></view>
  </view>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { auth, pos } from '@/api/pos'
import { clearLogin, session } from '@/stores/session'
import { lock, unlock } from '@/stores/lock'
import { confirm } from '@/utils/ui'

const pad = ref<any>(null)
const busy = ref(false)
const err = ref('')
async function check(value: string) {
  if (busy.value) return
  if (value.length < 4) { err.value = '至少连 4 个点'; return pad.value.fail() }
  busy.value = true
  try {
    await pos.unlock(value)
    unlock()
  } catch (e: any) {
    err.value = e.message
    pad.value?.fail()
  } finally { busy.value = false }
}
async function relogin(forgot: boolean) {
  if (busy.value || !(await confirm(forgot ? '用密码重新登录？' : '换账号登录？', forgot ? '登录后重新设一个手势。没提交的单据还在这台 PDA 上。' : '没提交的单据还在这台 PDA 上。', '去登录'))) return
  lock.forgot = forgot
  await auth.logout().catch(() => {})
  clearLogin()
  uni.reLaunch({ url: '/pages/login/login' })
}
</script>
<style lang="scss" scoped>
.lk { position: absolute; left: 0; right: 0; top: 0; bottom: 0; z-index: 100; background: $bg; display: flex; flex-direction: column; align-items: center; padding: p(24); }
.nm { max-width: 100%; font-size: p(22); line-height: p(32); font-weight: 700; } .tx { margin: p(6) 0 p(24); min-height: p(24); font-size: p(16); line-height: p(24); color: $sub; text-align: center; &.c-red { color: $red; } }
.ft { width: 100%; padding: 0 p(8); }
</style>
