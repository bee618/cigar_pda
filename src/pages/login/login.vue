<template>
  <view class="lg">
    <view><view class="t">雪茄馆 PDA</view><view class="m">用后台账号登录，能用哪些功能由角色权限决定。登录后一直有效，平时画手势就行</view></view>
    <view class="col"><text class="m">账号</text><input v-model="name" class="inp" placeholder="后台账号" /></view>
    <view class="col"><text class="m">密码</text><input v-model="pwd" class="inp" password :focus="known" placeholder="登录密码" @confirm="login" /></view>
    <fx-captcha v-if="ready" ref="cap" v-model="captcha" :username="name.trim()" @required="(v: boolean) => (need = v)" />
    <view class="row"><view :class="['btn', { dis: busy }]" role="button" @tap="login">{{ busy ? '登录中' : '登录' }}</view></view>
    <view class="link" role="button" @tap="edit = !edit">{{ edit ? '收起服务器地址' : '服务器地址' }}</view>
    <view v-if="edit" class="col">
      <input v-model="base" class="inp" placeholder="https://后台域名" @blur="setBase" /><text class="m">和电脑后台的网址一样，只填到域名</text>
    </view>
    <view style="flex: 1" /><text class="m">版本 {{ version }}</text>
  </view>
</template>
<script setup lang="ts">
import { nextTick, ref } from 'vue'
import manifest from '@/manifest.json'
import { auth, pos } from '@/api/pos'
import { keepPassword, lock, saveGesture, unlock } from '@/stores/lock'
import { erp } from '@/api/erp'
import { saveBase, saveCodes, saveOutlet, saveToken, saveUser, session } from '@/stores/session'
import { home, toast } from '@/utils/ui'

const version = manifest.versionName
/** 上次填的账号，没登录成功的也记住 */
const NAME = 'pda.name'
const name = ref<string>(uni.getStorageSync(NAME) || session.user?.username || '')
/** 账号已经有了，直接输密码 */
const known = !!name.value
const pwd = ref('')
const base = ref(session.base)
const busy = ref(false)
const need = ref(false)
const captcha = ref<{ key: string; code: string } | null>(null)
const cap = ref<any>(null)
let web = false
// #ifdef H5
web = true
// #endif
const edit = ref(!web && !session.base)
const ready = ref(web || !!session.base)

async function setBase() {
  const v = base.value.trim()
  if (v && !/^https?:\/\/[^/]+/.test(v)) return toast('地址要以 http:// 或 https:// 开头')
  if (v === session.base) return
  saveBase(v)
  // 换了服务器，重新取验证码
  ready.value = false
  await nextTick()
  ready.value = web || !!session.base
}
async function login() {
  if (busy.value) return
  if (!web && !session.base) { edit.value = true; return toast('请先填服务器地址') }
  if (!name.value.trim() || !pwd.value) return toast('请输入账号和密码')
  if (need.value && !captcha.value) return toast('请先完成验证码')
  busy.value = true
  uni.setStorageSync(NAME, name.value.trim())
  try {
    const r = await auth.login(name.value.trim(), pwd.value, captcha.value)
    saveToken(r.token)
    saveUser(r.user)
    unlock()
    const [codes, list, has] = await Promise.all([auth.codes(), erp.warehouses(), pos.hasGesture()])
    saveCodes(codes)
    const now = list.find((o) => o.id === session.outletId) || list[0]
    saveOutlet(now?.id || 0, now?.name || '')
    saveGesture(has && !lock.forgot)
    if (lock.has) return home()
    keepPassword(pwd.value)
    uni.reLaunch({ url: '/pages/login/gesture' })
  } catch {
    // 验证码只能用一次，失败后换一张；错误文字接口已经弹出
    captcha.value = null
    cap.value?.load()
  } finally { busy.value = false }
}
</script>
<style lang="scss" scoped>.lg { min-height: 100vh; padding: p(64) p(24) p(24); display: flex; flex-direction: column; gap: p(18); } .t { font-size: p(28); line-height: p(40); font-weight: 700; }</style>
