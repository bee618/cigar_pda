<script setup lang="ts">
import { onHide, onLaunch, onShow } from '@dcloudio/uni-app'
import { http } from './utils/http'
import { listenBroadcast } from './utils/scanner'
import { setThumbRules } from './utils/thumb'
import { startTokenRefresh, stopTokenRefresh } from './utils/auth-refresh'
import { session } from './stores/session'
import { settings } from './stores/settings'
import { appHidden, appShown, startNotice } from './stores/notice'

onLaunch(() => {
  if (session.token) http.get('api/system/upload/thumb-rules', undefined, { toast: false, anonymous: true }).then(setThumbRules).catch(() => {})
  else uni.reLaunch({ url: '/pages/login/login' })
  startNotice()
  // 直接调系统接口的放最后，出错也不影响打开页面
  listenBroadcast()
})
onShow(() => { startTokenRefresh(); appShown() })
onHide(() => {
  // 锁屏也要收新订单时，令牌继续续期
  if (settings.notice !== 'lock') stopTokenRefresh()
  appHidden()
})
</script>

<style lang="scss">
@import './styles/common.scss';
</style>
