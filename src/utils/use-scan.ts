import { reactive } from 'vue'
import { onHide, onShow, onUnload } from '@dcloudio/uni-app'
import { dropScanner, emitScan, takeScanner } from './scanner'
import { HttpError } from './http'
import { speak } from './speak'
import { beep } from './ui'

export interface Tip { kind: 'wait' | 'ok' | 'no' | 'off'; text: string; sub: string }
/** 要显示的文字、说明；第三个 true = 整个流程做完了，放成功音 */
export type ScanResult = string | [string, string?, boolean?]
/** 扫对了返回结果，没有要显示的不返回；扫错了直接抛 Error */
export type ScanHandler = (code: string) => ScanResult | void | Promise<ScanResult | void>

export interface Scan {
  tip: Tip
  ok(text: string, sub?: string): void
  done(text: string, sub?: string): void
  show(r: ScanResult): void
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
    ok(text, sub) { put('ok', text, sub); beep('scan'); speak(text, true) },
    done(text, sub) { put('ok', text, sub); beep('done'); speak(text, true) },
    show(r) {
      const [text, sub, done] = typeof r === 'string' ? [r] : r
      done ? scan.done(text, sub) : scan.ok(text, sub)
    },
    no(text, sub) { put('no', text, sub); beep('no'); speak(text, false) },
    wait(text, sub) { put('wait', text, sub) },
    fail(e) {
      const text = e?.message || '没有成功，请重试'
      put(e instanceof HttpError && e.net ? 'off' : 'no', text)
      beep('no')
      speak(text, false)
    },
    input: (code) => emitScan(code),
  }
  let queue: Promise<void> = Promise.resolve()
  const take = (code: string) => {
    queue = queue.then(async () => {
      const stop = blocked && blocked()
      if (stop) {
        beep('no')
        speak(stop, false)
        uni.showToast({ title: stop, icon: 'none' })
        return
      }
      try {
        const r = await handler(code)
        if (r) scan.show(r)
        else beep('scan')
      } catch (e) { scan.fail(e) }
    })
  }
  onShow(() => takeScanner(take))
  onHide(() => dropScanner(take))
  onUnload(() => dropScanner(take))
  return scan
}
