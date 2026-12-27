/**
 * 安卓通知栏消息和后台运行，不经过第三方推送。系统接口都在 UTS 插件 uni_modules/cigar-alive 里调。
 * 只在应用还活着时有用：在系统里把应用划掉或清理掉后收不到。
 */

// #ifdef APP-PLUS
import { askBattery, batteryFree, clearNotices, holdAwake, isAlive, noticeProblem, openNoticeSettings, pushNotice, screenOn, startAlive, stopAlive, wakeScreen } from '@/uni_modules/cigar-alive'
// #endif

/** 发一条通知栏消息，锁屏也显示；点了回到应用 */
export function pushLocal(id: number, title: string, content: string) {
  // #ifdef APP-PLUS
  pushNotice(id, title, content)
  // #endif
  // #ifdef H5
  console.info('[通知栏]', title, content)
  // #endif
}

/** 锁屏时点亮屏幕，只点亮，不解锁 */
export function lightUp() {
  // #ifdef APP-PLUS
  wakeScreen()
  // #endif
}

/** 屏幕现在是不是亮着 */
export function lit(): boolean {
  // #ifdef APP-PLUS
  return screenOn()
  // #endif
  // #ifndef APP-PLUS
  return true
  // #endif
}

/** 回到应用后清掉通知栏里的 */
export function clearLocal() {
  // #ifdef APP-PLUS
  clearNotices()
  // #endif
}

/** 锁屏后不让 CPU 和 WiFi 睡着，才能一直收到推送。会多用一些电 */
export function keepAwake(on: boolean) {
  // #ifdef APP-PLUS
  holdAwake(on)
  // #endif
}

/** 系统有没有允许本应用一直在后台运行（不受省电限制） */
export function backgroundAllowed(): boolean {
  // #ifdef APP-PLUS
  return batteryFree()
  // #endif
  // #ifndef APP-PLUS
  return true
  // #endif
}

/** 打开系统的“允许后台运行”询问框 */
export function askBackground() {
  // #ifdef APP-PLUS
  askBattery()
  // #endif
}

/** 通知发不出来、没有声音的原因，正常的返回空 */
export function whyNoNotice(): string {
  // #ifdef APP-PLUS
  return noticeProblem()
  // #endif
  // #ifndef APP-PLUS
  return ''
  // #endif
}

/** 打开系统里本应用的通知设置 */
export function openNotice() {
  // #ifdef APP-PLUS
  openNoticeSettings()
  // #endif
}

/** 在通知栏常驻一条“正在接收新订单”（安卓前台服务），切到后台、锁屏后应用不会被系统停掉。要在应用打开着的时候调 */
export function runInBackground(on: boolean) {
  // #ifdef APP-PLUS
  if (on) startAlive()
  else stopAlive()
  // #endif
}

/** 上面的后台服务现在有没有在运行 */
export function backgroundRunning(): boolean {
  // #ifdef APP-PLUS
  return isAlive()
  // #endif
  // #ifndef APP-PLUS
  return true
  // #endif
}
