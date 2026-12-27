<script setup lang="ts">
import { onHide, onLaunch, onShow } from '@dcloudio/uni-app'
import { http } from './utils/http'
import { listenBroadcast } from './utils/scanner'
import { setThumbRules } from './utils/thumb'
import { startTokenRefresh, stopTokenRefresh } from './utils/auth-refresh'
import { session } from './stores/session'
import { settings } from './stores/settings'
import { backToApp, leftApp, lock, saveGesture } from './stores/lock'
import { pos } from './api/pos'
import { appHidden, appShown, startNotice } from './stores/notice'

/** 以前登录的、后台重置过的，本机不知道有没有手势：问一下后台，没有就去设 */
async function askGesture() {
  if (lock.has) return
  if (await pos.hasGesture()) saveGesture(true)
  else uni.reLaunch({ url: '/pages/login/gesture' })
}

onLaunch(() => {
  // 锁着时按返回键不动下面的页面
  uni.addInterceptor('navigateBack', { invoke: (e: { from?: string }) => !(lock.on && session.token && e?.from === 'backbutton') })
  if (session.token) {
    http.get('api/system/upload/thumb-rules', undefined, { toast: false, anonymous: true }).then(setThumbRules).catch(() => {})
    // 没连上的下次打开再问；登录失效的请求自己会回登录页
    askGesture().catch(() => {})
  }
  else uni.reLaunch({ url: '/pages/login/login' })
  startNotice()
  // 直接调系统接口的放最后，出错也不影响打开页面
  listenBroadcast()
})
onShow(() => { backToApp(); startTokenRefresh(); appShown() })
onHide(() => {
  leftApp()
  // 锁屏也要收新订单时，令牌继续续期
  if (settings.notice !== 'lock') stopTokenRefresh()
  appHidden()
})
</script>

<style lang="scss">
@import './styles/common.scss';
</style>
