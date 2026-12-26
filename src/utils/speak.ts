/**
 * 语音播报：用 PDA 系统自带的语音合成，不联网。新的一句会打断上一句，扫得快也不会越积越多。
 * 系统没有中文语音时不出声，设置里“试听”会说明原因。
 */
import { settings } from '@/stores/settings'

// #ifdef APP-PLUS
let engine: Promise<any> | null = null

/** 第一次用时启动语音引擎，之后一直留着 */
function start(): Promise<any> {
  engine ||= new Promise((resolve, reject) => {
    const TextToSpeech: any = plus.android.importClass('android.speech.tts.TextToSpeech')
    const Locale: any = plus.android.importClass('java.util.Locale')
    let tts: any = null
    const listener = plus.android.implements('android.speech.tts.TextToSpeech$OnInitListener', {
      // 回调可能比 new 先返回，放到下一轮再用 tts
      onInit: (status: number) => setTimeout(() => {
        if (status !== 0) return reject(new Error('这台 PDA 没有语音引擎，请先装一个中文语音引擎'))
        // 小于 0：没有中文语音数据，或不支持中文
        if (tts.setLanguage(Locale.CHINA) < 0) return reject(new Error('这台 PDA 的语音引擎不会说中文，请到系统设置 → 文字转语音 里换一个，或下载中文语音'))
        resolve(tts)
      }, 0),
    })
    tts = new TextToSpeech(plus.android.runtimeMainActivity(), listener)
  })
  // 装好引擎后不用重开应用，再试听会重新启动
  engine.catch(() => { engine = null })
  return engine
}
// #endif

/** queue = 排在正在读的后面，不打断 */
export async function say(text: string, queue = false) {
  // #ifdef APP-PLUS
  const tts = await start()
  tts.speak(text, queue ? 1 : 0, null)
  // #endif
  // #ifdef H5
  if (!window.speechSynthesis) throw new Error('这个浏览器不能播报')
  if (!queue) window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'zh-CN'
  window.speechSynthesis.speak(u)
  // #endif
}

/** 播报扫码结果。ok = 扫对了；只读错误时扫对的不读。单号、条码这类长编号不读 */
export function speak(text: string, ok: boolean) {
  if (settings.voice === 'off' || (ok && settings.voice === 'error')) return
  say(text.replace(/[\w-]{8,}/g, '')).catch(() => {})
}

/** 设置里试听，不能播报时抛出原因 */
export const tryVoice = () => say('扫码成功')
