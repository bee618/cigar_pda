import { reactive } from 'vue'
import { DEFAULT_TENANT, ENV_BASE } from '@/utils/config'

export interface User { id: number; username: string; nickname: string }

const read = <T>(key: string, empty: T): T => {
  const v = uni.getStorageSync(key)
  return v === '' || v === undefined || v === null ? empty : (v as T)
}

/** 登录态，存本机 */
export const session = reactive({
  base: read('pda.base', ENV_BASE),
  tenant: DEFAULT_TENANT,
  token: read('pda.token', ''),
  user: read<User | null>('pda.user', null),
  codes: read<string[]>('pda.codes', []),
  outletId: read('pda.outlet', 0),
  outletName: read('pda.outletName', ''),
})

export function saveBase(base: string) {
  session.base = base.trim().replace(/\/+$/, '')
  uni.setStorageSync('pda.base', session.base)
}

export function saveToken(token: string) {
  session.token = token
  uni.setStorageSync('pda.token', token)
}

export function saveUser(user: User) {
  session.user = user
  uni.setStorageSync('pda.user', user)
}

export function saveCodes(codes: string[]) {
  session.codes = codes
  uni.setStorageSync('pda.codes', codes)
}

export function saveOutlet(id: number, name: string) {
  session.outletId = id
  session.outletName = name
  uni.setStorageSync('pda.outlet', id)
  uni.setStorageSync('pda.outletName', name)
}

export function clearLogin() {
  saveToken('')
  saveCodes([])
}

/** 权限判断：超级管理员的权限码是 ['*'] */
export const can = (code: string) => session.codes.includes('*') || session.codes.includes(code)

/** 一组权限：& 都要有，| 有一组就行，例如 'a&b|c' */
export const allow = (rule: string) => rule.split('|').some((x) => x.split('&').every(can))

/** 直接入库分两种：采购入库要能看成本、选供应商；其他入库不用 */
export const BUY = 'erp.purchase.in.create&erp.cost.view&erp.supplier.index'
export const OTHER_IN = 'erp.stock.other-in.index&erp.stock.other-in.create'
/** 售后：发起、收货、同意、拒绝 */
export const REFUND = 'cigar-store.pos.index&cigar-store.pos.refund'
export const PICK = 'erp.stock.pick.index&erp.stock.pick.out'
