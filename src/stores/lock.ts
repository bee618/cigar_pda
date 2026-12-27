import { reactive } from 'vue'
import { session } from './session'
import { settings } from './settings'

/**
 * 手势锁。登录长时间有效，所以重新打开应用、离开一段时间后回来，要画手势才能接着用。
 * 手势存在后台，这里只记“这个账号设过手势”。
 */
const KEY = 'pda.gesture'
const LEFT = 'pda.leftAt'

/** 设过手势的账号 ID，0 = 没有 */
const owner = Number(uni.getStorageSync(KEY) || 0)

export const lock = reactive({
  has: !!owner && owner === session.user?.id,
  on: !!session.token && !!owner && owner === session.user?.id,
  /** 点了“忘记手势”，用密码登录后要重新设 */
  forgot: false,
})

export function saveGesture(has: boolean) {
  lock.has = has
  uni.setStorageSync(KEY, has ? session.user?.id || 0 : 0)
}

export const unlock = () => { lock.on = false }

/** 切到后台、锁屏 */
export const leftApp = () => uni.setStorageSync(LEFT, Date.now())

/** 回到前台：离开够久就锁上 */
export function backToApp() {
  const at = Number(uni.getStorageSync(LEFT) || 0)
  if (!lock.has || !session.token || !at) return
  const gone = Date.now() - at
  // 时间被往回调过的也锁上
  if (gone < 0 || gone >= settings.lockAfter * 60e3) {
    lock.on = true
    uni.hideKeyboard()
  }
}

/** 登录页交给设手势页用的登录密码，只放内存，用完清掉，不用再输一遍 */
let password = ''
export const keepPassword = (v: string) => { password = v }
export function takePassword() {
  const v = password
  password = ''
  return v
}
