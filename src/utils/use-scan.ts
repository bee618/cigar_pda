import { reactive } from 'vue'
import { onHide, onShow, onUnload } from '@dcloudio/uni-app'
import { dropScanner, emitScan, takeScanner } from './scanner'
import { HttpError } from './http'
import { speak } from './speak'
import { beep } from './ui'

export interface Tip { kind: 'wait' | 'ok' | 'no' | 'off'; text: string; sub: string }
/** 扫对了返回要显示的文字；扫错了直接抛 Error */
export type ScanHandler = (code: string) => string | [string, string] | void | Promise<string | [string, string] | void>

export interface Scan {
  tip: Tip
  ok(text: string, sub?: string): void
  no(text: string, sub?: string): void
  wait(text: string, sub?: string): void
  fail(e: any): void
  input(code: string): void
}

/**
 * 页面接收扫码。扫得快时排队一个个处理，不会漏。
 * blocked 返回文字时不处理（例如弹窗开着），文字当作提示。
 */
export function useScan(handler: ScanHandler, first = '', blocked?: () => string): Scan {
  const tip = reactive<Tip>({ kind: 'wait', text: first, sub: '' })
  const put = (kind: Tip['kind'], text: string, sub = '') => Object.assign(tip, { kind, text, sub })
  const scan: Scan = {
    tip,
    ok(text, sub) { put('ok', text, sub); beep(true); speak(text, true) },
    no(text, sub) { put('no', text, sub); beep(false); speak(text, false) },
    wait(text, sub) { put('wait', text, sub) },
    fail(e) {
      const text = e?.message || '没有成功，请重试'
      put(e instanceof HttpError && e.net ? 'off' : 'no', text)
      beep(false)
      speak(text, false)
    },
    input: (code) => emitScan(code),
  }
  let queue: Promise<void> = Promise.resolve()
  const take = (code: string) => {
    queue = queue.then(async () => {
      const stop = blocked && blocked()
      if (stop) {
        beep(false)
        speak(stop, false)
        uni.showToast({ title: stop, icon: 'none' })
        return
      }
      try {
        const r = await handler(code)
        if (Array.isArray(r)) scan.ok(r[0], r[1])
        else if (r) scan.ok(r)
      } catch (e) { scan.fail(e) }
    })
  }
  onShow(() => takeScanner(take))
  onHide(() => dropScanner(take))
  onUnload(() => dropScanner(take))
  return scan
}
