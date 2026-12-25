<script setup lang="ts">
import { onHide, onLaunch, onShow } from '@dcloudio/uni-app'
import { http } from './utils/http'
import { listenBroadcast } from './utils/scanner'
import { setThumbRules } from './utils/thumb'
import { startTokenRefresh, stopTokenRefresh } from './utils/auth-refresh'
import { session } from './stores/session'

onLaunch(() => {
  listenBroadcast()
  if (session.token) http.get('api/system/upload/thumb-rules', undefined, { toast: false, anonymous: true }).then(setThumbRules).catch(() => {})
  else uni.reLaunch({ url: '/pages/login/login' })
})
onShow(startTokenRefresh)
onHide(stopTokenRefresh)
</script>

<style lang="scss">
@import './styles/common.scss';
</style>
