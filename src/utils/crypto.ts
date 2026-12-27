import forge from 'node-forge'
import { http } from '@/utils/http'

interface CryptoParams {
  kid: string
  public_key: string
  nonces: string[]
}

export interface CipherPayload {
  kid: string
  nonce: string
  ciphertext: string
}

/** 密码加密用途（须与后端一致）：登录 / 出库确认的操作密码 / 设置时的登录密码 / 新操作密码 / 新手势 / 校验手势 */
export const PURPOSE_LOGIN = 'system.auth.login.password'
export const PURPOSE_POS_CONFIRM = 'cigar-store.pos.confirm'
export const PURPOSE_PIN_LOGIN = 'cigar-store.pos.pin.login'
export const PURPOSE_PIN_NEW = 'cigar-store.pos.pin.new'
export const PURPOSE_GESTURE_NEW = 'cigar-store.pos.gesture.new'
export const PURPOSE_GESTURE_CONFIRM = 'cigar-store.pos.gesture.confirm'

/** RSA-OAEP 要的 20 字节随机数。App 里没有浏览器的 crypto，用系统的 UUID（安全随机数生成）凑 */
function randomSeed(): string | undefined {
  // #ifdef APP-PLUS
  const uuid = () => (plus.os.name === 'iOS'
    ? plus.ios.invoke(plus.ios.invoke('NSUUID', 'UUID'), 'UUIDString')
    : plus.android.invoke(plus.android.invoke('java.util.UUID', 'randomUUID'), 'toString'))
  return forge.md.sha1.create().update(`${uuid()}${uuid()}`).digest().getBytes()
  // #endif
  // #ifndef APP-PLUS
  return undefined
  // #endif
}

/**
 * 与后台登录一致的密码传输加密：向服务端取公钥和一次性 nonce，RSA-OAEP(SHA-1) 加密 JSON 载荷。
 * 每次加密消耗一个 nonce，所以每个密码字段现取现用。
 */
export async function encryptPassword(value: string, purpose: string): Promise<CipherPayload> {
  const params = await http.get<CryptoParams>('system/auth/password-crypto', { count: 1 }, { anonymous: true })
  const nonce = params.nonces?.[0]
  if (!nonce) throw new Error('密码加密参数不足，请重试')
  const publicKey = forge.pki.publicKeyFromPem(params.public_key)
  const plain = JSON.stringify({ v: 1, purpose, nonce, ts: Math.floor(Date.now() / 1000), value })
  const ciphertext = publicKey.encrypt(forge.util.encodeUtf8(plain), 'RSA-OAEP', {
    seed: randomSeed(),
    md: forge.md.sha1.create(),
    mgf1: { md: forge.md.sha1.create() }
  })
  return { kid: params.kid, nonce, ciphertext: forge.util.encode64(ciphertext) }
}
