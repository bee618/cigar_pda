/**
 * 安卓通知栏消息和后台运行（用 Native.js 直接调系统接口，不经过第三方推送）。
 * 只在应用还活着时有用：在系统里把应用划掉或清理掉后收不到。
 */

// #ifdef APP-PLUS
import { isAlive, startAlive, stopAlive } from '@/uni_modules/cigar-alive'

const CHANNEL = 'new_order'
let locks: any[] = []
const cls = (name: string): any => plus.android.importClass(name)
const main = (): any => plus.android.runtimeMainActivity()
const service = (name: string): any => {
  const s: any = main().getSystemService(name)
  plus.android.importClass(s)
  return s
}
// #endif

/** 发一条通知栏消息，锁屏也显示；点了回到应用 */
export function pushLocal(id: number, title: string, content: string) {
  // #ifdef APP-PLUS
  const sdk = cls('android.os.Build$VERSION').SDK_INT
  const manager = service('notification')
  const Builder = cls('android.app.Notification$Builder')
  let builder: any
  if (sdk >= 26) {
    // 重要程度 4：响铃并在屏幕上方弹出
    const Channel = cls('android.app.NotificationChannel')
    const channel = new Channel(CHANNEL, '新订单', 4)
    channel.enableVibration(true)
    channel.setLockscreenVisibility(1)
    manager.createNotificationChannel(channel)
    builder = new Builder(main(), CHANNEL)
  } else {
    builder = new Builder(main())
    builder.setPriority(1)
    builder.setDefaults(-1)
  }
  const PendingIntent = cls('android.app.PendingIntent')
  const intent = main().getPackageManager().getLaunchIntentForPackage(main().getPackageName())
  // FLAG_UPDATE_CURRENT，安卓 6 起加 FLAG_IMMUTABLE
  builder.setContentIntent(PendingIntent.getActivity(main(), 0, intent, sdk >= 23 ? 0x08000000 | 0x04000000 : 0x08000000))
  builder.setSmallIcon(plus.android.getAttribute(main().getApplicationInfo(), 'icon'))
  builder.setContentTitle(title)
  builder.setContentText(content)
  builder.setAutoCancel(true)
  builder.setVisibility(1)
  manager.notify(id, builder.build())
  // #endif
  // #ifdef H5
  console.info('[通知栏]', title, content)
  // #endif
}

/** 回到应用后清掉通知栏里的 */
export function clearLocal() {
  // #ifdef APP-PLUS
  service('notification').cancelAll()
  // #endif
}

/** 锁屏后不让 CPU 和 WiFi 睡着，才能一直收到推送。会多用一些电 */
export function keepAwake(on: boolean) {
  // #ifdef APP-PLUS
  if (on === locks.length > 0) return
  if (!on) {
    locks.forEach((l) => l.release())
    locks = []
    return
  }
  const cpu = service('power').newWakeLock(1, 'cigar_pda:notice')
  const wifi = service('wifi').createWifiLock(3, 'cigar_pda:notice')
  locks = [cpu, wifi]
  locks.forEach((l) => { plus.android.importClass(l); l.setReferenceCounted(false); l.acquire() })
  // #endif
}

/** 系统有没有允许本应用一直在后台运行（不受省电限制） */
export function backgroundAllowed(): boolean {
  // #ifdef APP-PLUS
  return !!service('power').isIgnoringBatteryOptimizations(main().getPackageName())
  // #endif
  // #ifndef APP-PLUS
  return true
  // #endif
}

/** 系统有没有允许本应用发通知 */
export function noticeAllowed(): boolean {
  // #ifdef APP-PLUS
  // 安卓 7 才有这个开关
  return cls('android.os.Build$VERSION').SDK_INT < 24 || !!service('notification').areNotificationsEnabled()
  // #endif
  // #ifndef APP-PLUS
  return true
  // #endif
}

/** 打开系统里本应用的设置页（通知、电池） */
export function openAppSettings() {
  // #ifdef APP-PLUS
  const Intent = cls('android.content.Intent')
  const Uri = cls('android.net.Uri')
  const intent = new Intent('android.settings.APPLICATION_DETAILS_SETTINGS')
  intent.setData(Uri.parse(`package:${main().getPackageName()}`))
  main().startActivity(intent)
  // #endif
}

/** 打开系统的“允许后台运行”询问框 */
export function askBackground() {
  // #ifdef APP-PLUS
  const Intent = cls('android.content.Intent')
  const Uri = cls('android.net.Uri')
  const intent = new Intent('android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS')
  intent.setData(Uri.parse(`package:${main().getPackageName()}`))
  main().startActivity(intent)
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
