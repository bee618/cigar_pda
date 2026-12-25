import { http } from './http'
import { saveToken, session } from '@/stores/session'

/** 每隔多久检查一次登录令牌（毫秒） */
const CHECK_INTERVAL = 10 * 60 * 1000

let timer: ReturnType<typeof setInterval> | null = null
let refreshing = false

/** base64url 解码为字符串（不依赖 atob，App 端也能用） */
function decodeBase64Url(input: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const str = input.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')
  const bytes: number[] = []
  let buffer = 0
  let bits = 0
  for (const ch of str) {
    const v = chars.indexOf(ch)
    if (v < 0) continue
    buffer = (buffer << 6) | v
    bits += 6
    if (bits >= 8) {
      bits -= 8
      bytes.push((buffer >> bits) & 0xff)
    }
  }
  return decodeURIComponent(bytes.map((b) => '%' + b.toString(16).padStart(2, '0')).join(''))
}

/** 读 JWT 的签发时间与过期时间（秒）；解析失败返回 null */
function tokenTimes(token: string): { iat: number; exp: number } | null {
  try {
    const payload = JSON.parse(decodeBase64Url(token.split('.')[1] || ''))
    const iat = Number(payload.iat)
    const exp = Number(payload.exp)
    return iat > 0 && exp > iat ? { iat, exp } : null
  } catch {
    return null
  }
}

/**
 * 令牌用掉一半有效期后调 system/auth/refresh 换新令牌，店员持续使用就不会掉登录。
 * 已过期的不处理，交给请求的 401 回登录页。
 */
export async function ensureFreshToken() {
  const token = session.token
  if (!token || refreshing) return
  const times = tokenTimes(token)
  if (!times) return
  const now = Date.now() / 1000
  if (now >= times.exp || now - times.iat < (times.exp - times.iat) / 2) return
  refreshing = true
  try {
    const next = await http.post<string>('system/auth/refresh', undefined, { toast: false })
    // 刷新期间若已退出或换了账号，不覆盖
    if (typeof next === 'string' && next && session.token === token) saveToken(next)
  } catch {
    // 失败不打扰店员，下次检查再试；真失效时请求会 401 回登录页
  } finally {
    refreshing = false
  }
}

/** 前台时定时检查（重复调用只保留一个定时器） */
export function startTokenRefresh() {
  ensureFreshToken()
  if (!timer) timer = setInterval(ensureFreshToken, CHECK_INTERVAL)
}

export function stopTokenRefresh() {
  if (timer) clearInterval(timer)
  timer = null
}
