<template>
  <p-page title="系统设置" :shop="false">
    <view class="sec">扫码</view>
    <view class="card">
      <p-kv k="扫一次加" :v="settings.step === 'pcs' ? '1 支' : '1 盒'" c="blue" arr @go="settings.step = settings.step === 'pcs' ? 'pack' : 'pcs'" />
      <p-kv k="扫码方式" :v="settings.scanMode === 'broadcast' ? '系统广播' : '键盘输出'" c="blue" arr @go="mode" />
      <template v-if="settings.scanMode === 'broadcast'">
        <p-kv k="广播名"><input v-model="settings.scanAction" class="ri" @blur="listenBroadcast" /></p-kv>
        <p-kv k="字段名"><input v-model="settings.scanExtra" class="ri" @blur="listenBroadcast" /></p-kv>
        <p-kv k="把扫描头改成广播输出" c="blue" arr @go="setOut" />
      </template>
      <p-kv k="扫码提示音" :v="settings.sound ? '开' : '关'" c="blue" arr @go="settings.sound = !settings.sound" />
      <p-kv v-if="settings.sound" k="试听提示音" v="扫码、完成、扫错" arr @go="listenBeep" />
      <p-kv k="扫码测试" :v="last || '扫一个条码试试'" :c="last ? 'green' : ''" />
    </view>
    <view class="hint">提示音：扫柜码、条码扫对了短响一声，拣完、核销、提交成功响三声上扬的，扫错两声低音。听到两声重叠的，在 iScan 里关掉扫描头自己的声音。</view>
    <view class="hint">iData：打开 iScan，扫描设置 → 高级设置 → 结果发送方式 选“广播”。单支和整盒是同一个条码，整盒收货时把“扫一次加”改成 1 盒。</view>
    <view class="sec">入库</view>
    <view class="card">
      <p-kv k="指导货位" :v="settings.guide ? '开' : '关'" c="blue" arr @go="settings.guide = !settings.guide" />
      <p-kv k="扫到就填满还差的数量" :v="settings.fill ? '开' : '关'" c="blue" arr @go="settings.fill = !settings.fill" />
    </view>
    <view class="sec">拣货</view>
    <view class="card"><p-kv k="拣完自动上齐" :v="settings.autoServe ? '开' : '关'" c="blue" arr @go="settings.autoServe = !settings.autoServe" /></view>
    <view class="hint">店内订单：开，最后一支扫完就标记上齐，不能再放回柜里；关，拣完问一下。不用扫码的商品在 iPad 上确认。</view>
    <view class="sec">提示</view>
    <view class="card">
      <p-kv k="语音播报" :v="VOICES[settings.voice]" c="blue" arr @go="pickVoice" />
      <p-kv k="试听语音" arr @go="listen" />
      <p-kv k="振动" :v="settings.vibrate ? '开' : '关'" c="blue" arr @go="settings.vibrate = !settings.vibrate" />
    </view>
    <view class="sec">新订单</view>
    <view class="card">
      <p-kv k="新订单提醒" :v="NOTICES[settings.notice]" c="blue" arr @go="pickNotice" />
      <p-kv v-if="settings.notice !== 'off'" k="新订单铃声" :v="settings.ring ? '开' : '关'" c="blue" arr @go="settings.ring = !settings.ring" />
      <p-kv v-if="settings.notice === 'lock'" k="锁屏时点亮屏幕" :v="settings.light ? '开' : '关'" c="blue" arr @go="settings.light = !settings.light" />
      <p-kv v-if="settings.notice === 'lock'" k="后台服务" :v="background.on ? '运行中' : '没启动，点这里重试'" :c="background.on ? 'green' : 'red'" arr @go="switchBackground(true)" />
      <view v-if="settings.notice === 'lock' && background.fail" class="fail">{{ background.fail }}</view>
      <p-kv v-if="settings.notice === 'lock'" k="允许后台运行" :v="bg ? '已允许' : '去允许'" :c="bg ? 'green' : 'red'" arr @go="askBackground" />
      <p-kv v-if="settings.notice === 'lock'" k="通知和声音" :v="why || '正常'" :c="why ? 'red' : 'green'" arr @go="openNotice" />
      <p-kv v-if="settings.notice !== 'off'" k="试一条提醒" v="点了马上锁屏，5 秒后响" arr @go="test" />
      <view v-if="trial.text" class="fail ok">上次结果：{{ trial.text }}</view>
    </view>
    <view class="hint">有新的要拣货的订单就响铃、读出来。选“锁屏也提醒”时通知栏会一直有一条“正在接收新订单”，不要关掉它，会多用一些电；在系统里把应用划掉后收不到。</view>
    <view class="sec">账号</view>
    <view class="card">
      <p-kv k="手势" :v="lock.has ? '修改' : '去设置'" c="blue" arr @go="go('/pages/login/gesture')" />
      <template v-if="can('cigar-store.pos.index')">
        <p-kv k="确认方式" :v="settings.confirmBy === 'gesture' ? '手势' : '数字密码'" c="blue" arr @go="pickConfirm" />
        <p-kv k="数字密码" :v="hasPin ? '修改' : '去设置'" c="blue" arr @go="openPin" />
      </template>
      <p-kv k="离开多久要画手势" :v="`${settings.lockAfter} 分钟`" c="blue" arr @go="pickLock" />
      <p-kv :k="session.user?.nickname || session.user?.username || ''" v="退出登录" c="red" @go="logout" /><p-kv k="版本" :v="update.release ? `${VERSION}，有新版本 ${update.release.version_name}` : VERSION" c="blue" arr @go="askUpdate" /></view>
    <view v-if="can('cigar-store.pos.index')" class="hint">确认方式：换会员、退货、招待出库这些要确认本人的时候，先出来手势还是数字密码。数字密码就是 iPad 上的操作密码，是同一个。解锁 PDA 一直用手势。</view>
    <template #over>
      <p-update />
      <p-sheet v-model:show="pinOn" :title="hasPin ? '修改数字密码' : '设置数字密码'">
        <view class="col">
          <input v-model="f.login" class="inp" password placeholder="登录密码" />
          <input v-model="f.pin" class="inp" password type="number" maxlength="8" placeholder="新的数字密码（4 到 8 位）" />
          <input v-model="f.again" class="inp" password type="number" maxlength="8" placeholder="再输一次" />
        </view>
        <template #foot><view :class="['btn', { dis: saving }]" role="button" @tap="savePin">确定</view></template>
      </p-sheet>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { reactive, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { auth, pos } from '@/api/pos'
import { can, clearLogin, session } from '@/stores/session'
import { settings } from '@/stores/settings'
import { lock } from '@/stores/lock'
import { checkUpdate, update } from '@/stores/update'
import { background, readBackground, switchBackground, trial, tryNotice } from '@/stores/notice'
import { askBackground, backgroundAllowed, openNotice, whyNoNotice } from '@/utils/notify'
import { listenBroadcast, useBroadcastOutput } from '@/utils/scanner'
import { VERSION } from '@/utils/update-native'
import { useScan } from '@/utils/use-scan'
import { tryVoice } from '@/utils/speak'
import { beep, choose, confirm, go, toast } from '@/utils/ui'

const last = ref('')
const VOICES = { all: '全部读', error: '只读错误', off: '关' }
async function pickVoice() {
  const keys = Object.keys(VOICES) as Array<keyof typeof VOICES>
  const n = await choose(keys.map((k) => VOICES[k]))
  if (n >= 0) settings.voice = keys[n]
}
const hasPin = ref(false)
const pinOn = ref(false)
const saving = ref(false)
const f = reactive({ login: '', pin: '', again: '' })
/** 选了数字密码但还没设过的，设好才切过去 */
let useAfter = false
async function pickConfirm() {
  const n = await choose(['手势', '数字密码'])
  if (n === 0) settings.confirmBy = 'gesture'
  if (n !== 1) return
  if (hasPin.value) settings.confirmBy = 'pin'
  else { openPin(); useAfter = true }
}
function openPin() { useAfter = false; Object.assign(f, { login: '', pin: '', again: '' }); pinOn.value = true }
async function savePin() {
  if (saving.value) return
  if (!f.login) return toast('请输入登录密码')
  if (!/^\d{4,8}$/.test(f.pin)) return toast('数字密码是 4 到 8 位数字')
  if (f.pin !== f.again) return toast('两次输的数字密码不一样')
  saving.value = true
  try {
    await pos.setPin(f.login, f.pin)
    hasPin.value = true
    pinOn.value = false
    if (useAfter) settings.confirmBy = 'pin'
    toast('数字密码已设置')
  } catch { /* 错误文字接口已经弹出 */ } finally { saving.value = false }
}
const LOCKS = [1, 5, 15, 30]
async function pickLock() {
  const n = await choose(LOCKS.map((m) => `${m} 分钟`))
  if (n >= 0) settings.lockAfter = LOCKS[n]
}
const NOTICES = { lock: '锁屏也提醒', on: '只在打开时', off: '关' }
const bg = ref(true)
const why = ref('')
onShow(() => { bg.value = backgroundAllowed(); why.value = whyNoNotice(); readBackground(); if (can('cigar-store.pos.index')) pos.hasPin().then((v) => { hasPin.value = v }).catch(() => {}) })
async function pickNotice() {
  const keys = Object.keys(NOTICES) as Array<keyof typeof NOTICES>
  const n = await choose(keys.map((k) => NOTICES[k]))
  if (n >= 0) settings.notice = keys[n]
}
function test() { tryNotice(); toast('5 秒后提醒，现在可以锁屏') }
async function listen() {
  try { await tryVoice() } catch (e: any) { confirm('不能播报', e.message, '知道了', '关闭') }
}
useScan((code) => { last.value = code })
/** 依次放：扫码、流程完成、扫错 */
function listenBeep() {
  beep('scan')
  setTimeout(() => beep('done'), 900)
  setTimeout(() => beep('no'), 2200)
}
function mode() { settings.scanMode = settings.scanMode === 'broadcast' ? 'keyboard' : 'broadcast'; listenBroadcast() }
function setOut() { useBroadcastOutput(); toast('已发给扫描头，扫一个条码试试') }
async function askUpdate() {
  try { if (!(await checkUpdate())) toast('已经是最新版本') } catch (e: any) { toast(e.message) }
}
async function logout() {
  if (!(await confirm('退出登录？', '没提交的单据还在这台 PDA 上，下次登录可以接着做。', '退出'))) return
  await auth.logout().catch(() => {})
  clearLogin()
  uni.reLaunch({ url: '/pages/login/login' })
}
</script>
<style lang="scss" scoped>.ri { width: 100%; text-align: right; font-size: p(15); height: p(44); }
.fail { padding: 0 p(14) p(10); font-size: p(13); color: #b3271e; }
.ok { color: #4a5563; }</style>
