import { reactive, watch } from 'vue'
import { erp, type PickOrder } from '@/api/erp'
import { allow, PICK, session } from './session'
import { settings } from './settings'
import { ring, toast } from '@/utils/ui'
import { say } from '@/utils/speak'
import { backgroundRunning, clearLocal, keepAwake, lightUp, lit, pushLocal, runInBackground, whyNoNotice } from '@/utils/notify'
import { on, watchLogin } from '@/utils/ws'

/**
 * 新订单提醒：本店多了要拣货的订单就提醒（待审核、没付款的外送订单，等能拣了才提醒）。
 * tick 每次订单有变化加一，页面据此刷新。
 */
export const notice = reactive({ tick: 0 })

/** 后台服务的状态。fail 是启动不了的原因，在系统设置里显示 */
export const background = reactive({ on: true, fail: '' })

let shown = true
let known: { key: string; ids: Set<number> } | null = null
let timer: ReturnType<typeof setTimeout> | null = null
const mine = new Set<number>()

/** 列表里另外显示单号尾号的用这个 */
export const orderName = (o: Pick<PickOrder, 'desk_name' | 'receiver_name' | 'delivery_mode_text'>) => o.desk_name || o.receiver_name || o.delivery_mode_text

/** 没有桌台、收货人的带上单号尾号，才分得清 */
export const orderLabel = (o: PickOrder) => o.desk_name || (o.receiver_name ? `${o.receiver_name} ${o.order_no.slice(-4)}` : `${o.delivery_mode_text} ${o.order_no.slice(-4)}`)

/** 这台 PDA 自己下的单不用提醒 */
export const placedHere = (id: number) => { mine.add(id) }

/** 取待拣订单，和上次比，多出来的就是新订单。刚登录、刚换门店只记下来，不提醒 */
async function check() {
  if (!session.token || !session.outletId || !allow(PICK)) return
  const key = `${session.user?.id}:${session.outletId}`
  const list = await erp.picks('wait')
  if (key !== `${session.user?.id}:${session.outletId}`) return
  const old = known?.key === key ? known.ids : null
  known = { key, ids: new Set([...(old || []), ...list.map((o) => o.id)]) }
  if (!old || settings.notice === 'off') return
  const fresh = list.filter((o) => !old.has(o.id) && !mine.has(o.id))
  if (fresh.length) tell(fresh)
}

function tell(list: PickOrder[]) {
  const [o] = list
  const title = list.length > 1 ? `${list.length} 张新订单要拣货` : `新订单 ${orderLabel(o)}`
  if (!shown) {
    if (settings.notice !== 'lock') return
    // 通知发不出来也要把语音读出来，原因留到设置页看
    try { pushLocal(o.id, title, list.length > 1 ? list.map(orderLabel).join('、') : `${o.left} 支：${o.goods}`) } catch (e: any) { background.fail = `通知发不出：${e.message}` }
    if (settings.light) try { lightUp() } catch (e: any) { background.fail = `屏幕点不亮：${e.message}` }
  } else {
    ring()
    toast(title)
  }
  if (settings.voice !== 'off') say(title, true).catch(() => {})
}

/** 订单变化常常连着来几条，合成一次 */
function changed() {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    notice.tick++
    check().catch(() => {})
  }, 800)
}

/** App 启动时调一次 */
export function startNotice() {
  on('open', changed)
  on('order', changed)
  watchLogin()
  // 登录着、又选了锁屏也提醒，就一直开着；安卓 12 起不能等切到后台再开
  watch(() => settings.notice === 'lock' && !!session.token, switchBackground, { immediate: true })
}

/** 上一次“试一条提醒”的结果 */
export const trial = reactive({ text: '' })
const clock = () => new Date().toTimeString().slice(0, 8)

/** 开、关后台服务。启动要一点时间，过一秒再看有没有起来 */
export function switchBackground(on: boolean) {
  background.fail = ''
  try { runInBackground(on) } catch (e: any) {
    background.fail = e.message
    if (on) toast(`后台服务没启动：${e.message}`)
  }
  setTimeout(readBackground, 1000)
}

export function readBackground() {
  try { background.on = backgroundRunning() } catch (e: any) {
    background.on = false
    background.fail = e.message
  }
}

export function appShown() {
  shown = true
  keepAwake(false)
  clearLocal()
}

export function appHidden() {
  shown = false
  keepAwake(settings.notice === 'lock' && !!session.token)
}

/** 设置里试一条：5 秒后发，留时间锁屏。结果记下来，回到设置页能看到 */
export function tryNotice() {
  trial.text = '等 5 秒'
  keepAwake(true)
  setTimeout(async () => {
    const at = clock()
    const result: string[] = []
    if (shown) {
      ring()
      toast('新订单 测试')
      result.push(settings.ring ? '应用开着，已响铃' : '应用开着，铃声关了')
      keepAwake(false)
    } else {
      try {
        const why = whyNoNotice()
        pushLocal(1, '新订单 测试', '看到这条说明锁屏能收到提醒')
        result.push(why ? `通知发了，但是${why}` : '通知已发出')
      } catch (e: any) { result.push(`通知发不出：${e.message}`) }
      if (settings.light) {
        try {
          const dark = !lit()
          lightUp()
          // 点亮要一点时间，过一秒再看
          await new Promise((done) => setTimeout(done, 1000))
          result.push(!dark ? '屏幕本来就亮着' : lit() ? '屏幕已点亮' : '屏幕没点亮')
        } catch (e: any) { result.push(`屏幕点不亮：${e.message}`) }
      }
    }
    if (settings.voice === 'off') result.push('语音播报关着')
    trial.text = `${at} ${result.join('；')}`
    // 语音引擎可能很久才回答，先把通知的结果显示出来
    if (settings.voice !== 'off') {
      const voice = await say('新订单，测试', true).then(() => '；语音已播报', (e) => `；语音没播报：${e.message}`)
      trial.text += voice
    }
  }, 5000)
}
