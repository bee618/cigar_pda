/** 五种单据共用一个录入页：订单入库、调拨入库、调拨出库（有计划数），直接入库、直接出库（扫到什么算什么） */
import { erp, type OrderItem, type PurchaseOrder, type Sku, type Transfer, type TransferLine } from '@/api/erp'
import { can } from '@/stores/session'

export type Kind = 'order-in' | 'transfer-in' | 'transfer-out' | 'direct-in' | 'direct-out'
export const TITLES: Record<Kind, string> = { 'order-in': '订单入库', 'transfer-in': '调拨入库', 'transfer-out': '调拨出库', 'direct-in': '直接入库', 'direct-out': '直接出库' }
/** 后台哪里能查到提交的单据 */
export const WHERE: Record<Kind, string> = { 'order-in': '采购入库单', 'transfer-in': '调拨入库单', 'transfer-out': '调拨出库单', 'direct-in': '采购入库单 / 其他入库单', 'direct-out': '其他出库单' }

export interface Line {
  id: number; sku_id: number; name: string; spec: string; code: string; barcode: string; image: string; unit: string; pack: number; packUnit: string
  /** 还差多少支；null = 没有计划数 */
  wait: number | null
  /** 计划数、已收（发）数，有计划的才有 */
  plan: number; got: number
  careDays: number; batchManage: boolean; expiryManage: boolean; note: string
  /** 每支多少分；null = 没有权限看成本 */
  price: number | null
  item?: OrderItem
}
export interface Row { k: number; line: number; bin: number; qty: number; batch_no: string; produce_date: string; expiry_date: string }

export const fromSku = (s: Sku, id: number): Line => ({
  id, sku_id: s.sku_id, name: s.goods_name, spec: s.spec, code: s.code, barcode: s.barcode, image: s.image, unit: s.unit, pack: s.pack_qty, packUnit: s.pack_unit || '盒',
  wait: null, plan: 0, got: 0, careDays: s.care_days, batchManage: s.batch_manage === 1, expiryManage: s.expiry_manage === 1, note: '', price: can('erp.cost.view') ? s.last_cost || s.ref_cost : null,
})
/** 一个商品可以有几种盒规：订单按盒买的，每盒支数按订单这一行的，不用商品默认的 */
const fromOrder = (i: OrderItem): Line => ({ ...fromSku(i.sku!, i.id), ...(i.unit_type === 1 ? { pack: i.rate, packUnit: i.unit_name } : {}), wait: i.wait_pcs, plan: i.pcs, got: i.received_qty, item: i })
const fromTransfer = (l: TransferLine, dir: 'in' | 'out'): Line => ({
  id: l.id, sku_id: l.sku_id, name: l.goods_name, spec: l.sku_name, code: l.sku_code, barcode: l.barcode, image: l.image, unit: l.unit, pack: l.pack_qty, packUnit: l.pack_unit || '盒',
  wait: dir === 'in' ? l.open_pcs : l.pcs - l.out_pcs, plan: l.pcs, got: dir === 'in' ? l.pcs - l.open_pcs : l.out_pcs,
  careDays: l.care_days, batchManage: false, expiryManage: false, note: dir === 'in' ? `批次 ${l.batch_no}` : '', price: null,
})

export interface Source { id: number; no: string; rows: string[][]; lines: Line[]; order?: PurchaseOrder }

/** 列表页、录入页都从这里取 */
export async function sources(kind: Kind, no = ''): Promise<Source[]> {
  const params = no ? { no } : {}
  if (kind === 'order-in') return (await erp.orderLines(params)).map((o) => ({ id: o.id, no: o.no, rows: [['订单', o.no], ['供应商', o.supplier_name]], lines: o.items.filter((i) => i.sku && i.wait_pcs > 0).map(fromOrder), order: o }))
  const dir = kind === 'transfer-in' ? 'in' : 'out'
  const map = (t: Transfer): Source => ({ id: t.id, no: t.no, rows: [['调拨单', t.no], dir === 'in' ? ['调出门店', t.from_outlet_name] : ['调入门店', t.to_outlet_name], ...(t.remark ? [['备注', t.remark, 'ink']] : [])], lines: t.lines.map((l) => fromTransfer(l, dir)) })
  return (await (dir === 'in' ? erp.waitIn(params) : erp.waitOut(params))).map(map)
}

/** 采购入库的一行：整盒买的按盒、按订单的盒价入，免得换算成单支后金额对不上 */
export function purchaseItem(l: Line, r: Row) {
  const base = { sku_id: l.sku_id, location_id: r.bin, batch_no: r.batch_no, produce_date: r.produce_date, expiry_date: r.expiry_date }
  const i = l.item
  if (!i) return { ...base, unit_type: 0, qty: r.qty, price: l.price ?? 0 }
  const whole = i.unit_type === 1 && r.qty % i.rate === 0
  return { ...base, order_item_id: i.id, unit_type: whole ? 1 : 0, rate: whole ? i.rate : 1, qty: whole ? r.qty / i.rate : r.qty, price: whole ? i.price ?? 0 : Math.round((i.price ?? 0) / i.rate), discount: i.discount }
}
