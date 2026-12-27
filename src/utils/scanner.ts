/**
 * 扫码来源，三种都走 emitScan：
 *   1. 系统广播（iData：iScan → 扫描设置 → 高级设置 → 结果发送方式 选“广播”）
 *   2. 键盘输出（扫描头模拟键盘，见 components/p-keys）
 *   3. 扫描栏手动输入、相机
 * 只交给当前页面处理。
 */
import { settings } from '@/stores/settings'
import { lock } from '@/stores/lock'

type Handler = (code: string) => void

let current: Handler | null = null
let last = ''
let lastAt = 0

export function takeScanner(fn: Handler) { current = fn }
export function dropScanner(fn: Handler) { if (current === fn) current = null }

export function emitScan(raw: string) {
  const code = String(raw || '').trim()
  // 锁着的时候扫码不处理
  if (!code || lock.on) return
  // 扫描头偶尔一次发两遍：150 毫秒内同一个码只算一次
  const now = Date.now()
  if (code === last && now - lastAt < 150) return
  last = code
  lastAt = now
  current && current(code)
}

// #ifdef APP-PLUS
let receiver: any = null
// #endif

/** 开始收广播；设置里改了广播名后重新调一次 */
export function listenBroadcast() {
  // #ifdef APP-PLUS
  if (plus.os.name !== 'Android') return
  const main: any = plus.android.runtimeMainActivity()
  if (receiver) {
    main.unregisterReceiver(receiver)
    receiver = null
  }
  if (settings.scanMode !== 'broadcast') return
  const IntentFilter: any = plus.android.importClass('android.content.IntentFilter')
  const filter = new IntentFilter()
  filter.addAction(settings.scanAction)
  receiver = plus.android.implements('io.dcloud.feature.internal.reflect.BroadcastReceiver', {
    onReceive(_: any, intent: any) {
      plus.android.importClass(intent)
      emitScan(intent.getStringExtra(settings.scanExtra))
    },
  })
  main.registerReceiver(receiver, filter)
  // #endif
}

/** 把 iData 扫描服务的输出方式改成广播 */
export function useBroadcastOutput() {
  // #ifdef APP-PLUS
  const Intent: any = plus.android.importClass('android.content.Intent')
  const main: any = plus.android.runtimeMainActivity()
  const intent = new Intent('com.android.scanner.service_settings')
  intent.putExtra('barcode_send_mode', 'BROADCAST')
  main.sendBroadcast(intent)
  // #endif
}

export function camera() {
  // #ifdef H5
  uni.showToast({ title: '网页版不能用相机扫码', icon: 'none' })
  // #endif
  // #ifndef H5
  uni.scanCode({ success: (r) => emitScan(r.result) })
  // #endif
}
