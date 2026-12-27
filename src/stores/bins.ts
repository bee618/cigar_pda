import { erp, type Batch, type Bin } from '@/api/erp'
import { can, session } from './session'

let cache: { outletId: number; at: number; list: Bin[] } | null = null

/** 本店启用的货位，1 分钟内不重复取 */
export async function loadBins(force = false): Promise<Bin[]> {
  if (!force && cache && cache.outletId === session.outletId && Date.now() - cache.at < 60e3) return cache.list
  const outletId = session.outletId
  const list = (await erp.locations()).filter((l) => l.kind === 'bin' && l.status === 1)
  cache = { outletId, at: Date.now(), list }
  return list
}

export const binName = { care: '养护区', sale: '销售区', rent: '客人租赁柜', other: '其他' } as const

export const binByCode = (list: Bin[], code: string) => list.find((b) => b.code.toLowerCase() === code.toLowerCase())

/** 要放货、拿货、盘点的柜：客人租的柜子不行 */
export function stockBin(list: Bin[], code: string) {
  const b = binByCode(list, code)
  if (b?.effective_type === 'rent') throw new Error(`${b.code} 是客人的柜子，不放店里的货`)
  return b
}

/** 能看货位库存时取批次，没有权限返回空（只影响提示，不影响提交） */
export const stockOf = async (params: Record<string, any> = {}): Promise<Batch[]> => (can('erp.stock.location') ? erp.batches(params) : [])

export const free = (b: Batch) => b.remain_qty - b.locked_qty

/** 指导货位：优先放有同款的柜，没有就放默认货位 */
export function guideBin(bins: Bin[], stock: Batch[], skuId: number, type: 'care' | 'sale'): number {
  const same = stock.find((b) => b.sku_id === skuId && b.location_type === type && bins.some((x) => x.id === b.location_id))
  if (same) return same.location_id
  const list = bins.filter((b) => b.effective_type === type)
  return (list.find((b) => (type === 'care' ? b.is_default_care : b.is_default_sale)) || list[0])?.id || 0
}
