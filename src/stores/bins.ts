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

export const binName = { receive: '收货区', care: '养护区', sale: '销售区', rent: '客人租赁柜', other: '其他' } as const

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

/** 没养护好的货只能放收货区、养护区 */
export const unripeBin = (b?: Bin) => b?.effective_type === 'receive' || b?.effective_type === 'care'

/** 收货区里同一个总批次可能来自几张入库单，合成一条；移走时后端按先入先出拆开 */
export function mergeReceived(list: Batch[]): Batch[] {
  const by = new Map<string, Batch>()
  for (const b of list) {
    const k = b.location_type === 'receive' && !b.sub_no ? `${b.location_id}|${b.sku_id}|${b.root_no}` : `#${b.id}`
    const t = by.get(k)
    if (t) by.set(k, { ...t, remain_qty: t.remain_qty + b.remain_qty, locked_qty: t.locked_qty + b.locked_qty })
    else by.set(k, b)
  }
  return [...by.values()]
}

const DEFAULTS = { receive: 'is_default_receive', care: 'is_default_care', sale: 'is_default_sale' } as const
/** 指导货位：优先放有同款的柜，没有就放默认货位 */
export function guideBin(bins: Bin[], stock: Batch[], skuId: number, type: keyof typeof DEFAULTS): number {
  const same = stock.find((b) => b.sku_id === skuId && b.location_type === type && bins.some((x) => x.id === b.location_id))
  if (same) return same.location_id
  const list = bins.filter((b) => b.effective_type === type)
  return (list.find((b) => b[DEFAULTS[type]]) || list[0])?.id || 0
}
