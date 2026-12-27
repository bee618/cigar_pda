/**
 * 实时推送（WebSocket）：收当前门店的订单变化。断了自动重连，重连上会发 open 事件，用来补取断线期间的变化。
 */
import { watch } from 'vue'
import { session } from '@/stores/session'

type Handler = (data: any) => void
const handlers: Record<string, Set<Handler>> = {}
let task: UniApp.SocketTask | null = null
let ping: ReturnType<typeof setInterval> | null = null
let again: ReturnType<typeof setTimeout> | null = null
let retry = 0

const emit = (event: string, data: any) => handlers[event]?.forEach((fn) => fn(data))

export function on(event: string, fn: Handler) { (handlers[event] ||= new Set()).add(fn) }

function origin(): string {
  // #ifdef H5
  if (!session.base) return location.origin
  // #endif
  return session.base
}

export function connect() {
  close()
  if (!session.token || !session.outletId || !origin()) return
  const t = uni.connectSocket({ url: `${origin().replace(/^http/, 'ws')}/ws?kind=admin&outlet=${session.outletId}&token=${encodeURIComponent(session.token)}`, complete: () => {} }) as UniApp.SocketTask
  task = t
  t.onOpen(() => {
    if (task !== t) return
    retry = 0
    ping = setInterval(() => t.send({ data: '{"op":"ping"}' }), 25000)
    emit('open', null)
  })
  t.onMessage((m) => {
    if (task !== t) return
    const msg = JSON.parse(String(m.data))
    if (msg?.event) emit(msg.event, msg.data)
  })
  const lost = () => {
    if (task !== t) return
    close()
    again = setTimeout(connect, Math.min(30000, 1000 * 2 ** retry++))
  }
  t.onClose(lost)
  t.onError(lost)
}

export function close() {
  if (again) clearTimeout(again)
  if (ping) clearInterval(ping)
  again = ping = null
  const t = task
  task = null
  t?.close({})
}

/** 登录、退出、换门店、换服务器时重连。令牌续期不用重连，下次断线重连会用新令牌 */
export const watchLogin = () => watch(() => [!!session.token, session.outletId, session.base], () => { retry = 0; connect() }, { immediate: true })
