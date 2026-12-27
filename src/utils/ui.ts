import { settings } from '@/stores/settings'

export const go = (url: string) => uni.navigateTo({ url })
export const home = () => uni.reLaunch({ url: '/pages/home/home' })
export const back = () => (getCurrentPages().length > 1 ? uni.navigateBack() : home())
export const toast = (title: string) => uni.showToast({ title, icon: 'none', duration: 2500 })

export function confirm(title: string, content = '', confirmText = '确定', cancelText = '取消'): Promise<boolean> {
  return new Promise((resolve) => uni.showModal({ title, content, confirmText, cancelText, success: (r) => resolve(r.confirm), fail: () => resolve(false) }))
}

export function choose(items: string[]): Promise<number> {
  return new Promise((resolve) => uni.showActionSheet({ itemList: items, success: (r) => resolve(r.tapIndex), fail: () => resolve(-1) }))
}

const sounds: Record<string, UniApp.InnerAudioContext> = {}

type Sound = 'scan' | 'done' | 'no' | 'new'

function play(k: Sound, on: boolean, vibrate: number) {
  if (on) {
    if (!sounds[k]) {
      sounds[k] = uni.createInnerAudioContext()
      sounds[k].src = `/static/${k}.wav`
    }
    sounds[k].stop()
    sounds[k].play()
  }
  // #ifdef APP-PLUS
  if (settings.vibrate) plus.device.vibrate(vibrate)
  // #endif
}

const VIBRATE = { scan: 60, done: 150, no: 350 }
/** scan 扫对了（中间步骤）：一短声；done 整个流程做完：三声上扬；no 错了：两声低音 */
export const beep = (k: 'scan' | 'done' | 'no') => play(k, settings.sound, VIBRATE[k])

/** 新订单：叮咚 */
export const ring = () => play('new', settings.ring, 500)

/** 分 → ¥1,234.5 */
export const yuan = (cent: number | null | undefined) => `¥${(Number(cent || 0) / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`

/** 53 支 → 2 盒 3 支；不到一盒、不分盒的返回空 */
export function packText(qty: number, pack: number, packUnit: string, unit = '支'): string {
  if (!(pack > 1) || Math.abs(qty) < pack) return ''
  const rest = Math.abs(qty) % pack
  return `${Math.trunc(qty / pack)} ${packUnit}${rest ? ` ${rest} ${unit}` : ''}`
}

const p2 = (n: number) => String(n).padStart(2, '0')
/** 后端固定北京时间：业务日期按北京时间算，和 PDA 的时区设置无关 */
export function today(): string {
  const d = new Date(Date.now() + 8 * 3600e3)
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`
}
