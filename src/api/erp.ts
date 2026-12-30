import { http } from '@/utils/http'
import { session } from '@/stores/session'

/** 单据里选商品时返回的规格 */
export interface Sku {
  sku_id: number; goods_name: string; code: string; spec: string; barcode: string; unit: string; pack_qty: number; pack_unit: string; image: string
  care_days: number; batch_manage: number; expiry_manage: number; ref_cost: number; last_cost: number; cost: number; status: number
}
export interface Bin { id: number; code: string; path: string; kind: 'zone' | 'bin'; effective_type: 'receive' | 'care' | 'sale' | 'rent' | 'other'; is_default_receive: number; is_default_care: number; is_default_sale: number; status: number; qty: number }
/** 货位上的一个批次 */
export interface Batch {
  id: number; sku_id: number; goods_name: string; sku_name: string; sku_code: string; barcode: string; image: string; unit: string; pack_qty: number; pack_unit: string; care_days: number
  location_id: number; location_name: string; location_type: string; batch_no: string; root_no: string; sub_no: number; remain_qty: number; locked_qty: number; care_left: number; in_at: string; expiry_date: string
}
export interface OrderItem { id: number; sku_id: number; unit_type: number; unit_name: string; rate: number; pcs: number; received_qty: number; wait_pcs: number; price: number | null; discount: number; sku: Sku | null }
export interface PurchaseOrder { id: number; no: string; supplier_id: number; supplier_name: string; outlet_id: number; status: number; status_text: string; biz_date: string; created_at: string; items: OrderItem[] }
export interface TransferLine {
  id: number; sku_id: number; goods_name: string; sku_name: string; sku_code: string; barcode: string; image: string; unit: string; pack_qty: number; pack_unit: string; care_days: number
  pcs: number; out_pcs: number; open_pcs: number; batch_no: string
}
export interface Transfer { id: number; no: string; biz_date: string; status_text: string; from_outlet_name: string; to_outlet_name: string; remark: string; lines: TransferLine[] }
export interface PickPlace { location_code: string; location_name: string; qty: number }
export interface PickItem { sku_id: number; goods_name: string; sku_name: string; image: string; spec_code: string; barcode: string; qty: number; picked: number; left: number; places: PickPlace[]; taken: PickPlace[] }
export interface PickOrder {
  /** 店内：都拣完了，还没标记上齐 */
  ask_serve?: boolean
  fulfil_status: number
  id: number; order_no: string; delivery_mode: string; delivery_mode_text: string; out_type_text: string; desk_name: string; pickup_code: string; receiver_name: string; remark: string; created_at: string
  left: number; picked: number; goods: string; items: PickItem[]; others: Array<{ goods_name: string; sku_name: string; qty: number }>
}
export interface Take { id: number; no: string; status: number; status_text: string; scope: string; show_book: number; line_count: number; counted_count: number; created_at: string; remark: string; items: TakeItem[] }
export interface TakeItem {
  id: number; location_id: number; location_name: string; sku_id: number; goods_name: string; sku_name: string; sku_code: string; barcode: string; image: string; unit: string; pack_qty: number; pack_unit: string
  rate: number; book_qty?: number; count_qty: number | null
}
/** 固定资产盘点。result：0 没盘 / 1 盘到；is_extra 账上在别的门店 */
export interface AssetItem {
  id: number; asset_id: number; no: string; name: string; brand: string; model: string; keeper_name: string; book_outlet_name: string; book_place: string
  result: number; is_extra: number; moved: number; place: string; counted_at: string | null
}
export interface AssetTake { id: number; no: string; scope: string; status: number; total: number; found: number; extra: number; remark: string; creator_name: string; created_at: string }
export interface AssetTakeDetail extends AssetTake { items: AssetItem[] }
/** 哪种单据下按条码找商品（各用各的权限） */
export type SkuApi = 'erp/purchase/in' | 'erp/stock/other-in' | 'erp/stock/other-out' | 'erp/stock/take'

const quiet = { toast: false }
const outlet = () => ({ outlet_id: session.outletId })

export const erp = {
  warehouses: () => http.get<Array<{ id: number; name: string }>>('erp/stock/warehouses'),
  locations: () => http.get<Bin[]>('erp/stock/locations', { ...outlet(), with_qty: 1 }),
  batches: (params: Record<string, any> = {}) => http.all<Batch>('erp/stock/location', { ...outlet(), ...params }),
  status: (params: Record<string, any>) => http.all<any>('erp/stock/index', { outlet_ids: [session.outletId], ...params }, quiet),
  skuByCode: (api: SkuApi, code: string) => http.post<Sku[]>(`${api}/sku-by-codes`, { codes: [code], ...outlet() }, quiet),
  suppliers: (name: string) => http.get<{ items: Array<{ id: number; name: string }> }>('erp/supplier/index', { name, kind: 1, status: 1, pageSize: 50 }),

  orderLines: (params: Record<string, any> = {}) => http.all<PurchaseOrder>('erp/purchase/in/order-lines', { outlet_ids: [session.outletId], ...params }),
  purchaseIn: (data: any) => http.post('erp/purchase/in/create', { ...outlet(), ...data }, quiet),
  waitIn: (params: Record<string, any> = {}) => http.all<Transfer>('erp/stock/transfer-in/waiting', { to_outlet_ids: [session.outletId], ...params }),
  waitOut: (params: Record<string, any> = {}) => http.all<Transfer>('erp/stock/transfer-out/waiting', { from_outlet_ids: [session.outletId], ...params }),
  transferIn: (data: any) => http.post('erp/stock/transfer-in/create', data, quiet),
  transferOut: (data: any) => http.post('erp/stock/transfer-out/create', data, quiet),
  reasons: (dir: 'in' | 'out') => http.get<string[]>(`erp/stock/other-${dir}/reasons`),
  otherIn: (data: any) => http.post('erp/stock/other-in/create', { ...outlet(), ...data }, quiet),
  otherOut: (data: any) => http.post('erp/stock/other-out/create', { ...outlet(), ...data }, quiet),
  /** 新的批次号：日期 + 4 位流水号 */
  nextBatchNo: () => http.get<string>('erp/stock/batch-record/next'),
  /** 这个商品在本店最近用过的总批次号 */
  recentBatches: (sku_id: number) => http.get<Array<{ batch_no: string; in_at: string; qty: number }>>('erp/stock/batch-record/recent', { ...outlet(), sku_id }),
  /** 从收货区移走的，返回的明细里 batch_no 是带后缀的子批次号、root_no 是总批次号 */
  shift: (items: Array<{ batch_id: number; to_location_id: number; qty: number; remark?: string }>) => http.post<{ items: Array<{ batch_no: string; root_no: string }> }>('erp/stock/shift/create', { ...outlet(), type: 1, remark: 'PDA', items }, quiet),

  picks: (state: 'wait' | 'picked') => http.all<PickOrder>('erp/stock/pick/index', { ...outlet(), state }),
  pick: (id: number) => http.get<PickOrder>(`erp/stock/pick/info/${id}`),
  pickBin: (id: number, code: string) => http.get<{ id: number; code: string; path: string }>(`erp/stock/pick/location/${id}`, { location_code: code }, quiet),
  pickOut: (id: number, data: { location_code: string; barcode: string; qty: number }) => http.post<PickOrder>(`erp/stock/pick/out/${id}`, data, quiet),
  /** 店内订单拣完后标记上齐，只标扫码拣的商品 */
  pickServe: (id: number) => http.post<PickOrder>(`erp/stock/pick/serve/${id}`, {}, quiet),
  pickBack: (id: number, data: { location_code: string; barcode: string; qty: number }) => http.post<PickOrder>(`erp/stock/pick/back/${id}`, data, quiet),

  takes: () => http.all<Take>('erp/stock/take/index', { outlet_ids: [session.outletId], statuses: [1, 2] }),
  take: (id: number) => http.get<Take>(`erp/stock/take/info/${id}`),
  takeCreate: (data: any) => http.post<any>('erp/stock/take/create', { ...outlet(), show_book: 1, ...data }, quiet),
  takeCount: (id: number, lines: any[]) => http.put(`erp/stock/take/count/${id}`, { lines }, quiet),
  takeSubmit: (id: number, zeroRest: boolean) => http.put(`erp/stock/take/submit/${id}`, { zero_rest: zeroRest ? 1 : 0 }, quiet),
  takeClose: (id: number) => http.put(`erp/stock/take/close/${id}`, {}, quiet),

  assetTakes: () => http.all<AssetTake>('erp/asset/take/index', { outlet_ids: [session.outletId], statuses: [1] }),
  assetTake: (id: number) => http.get<AssetTakeDetail>(`erp/asset/take/info/${id}`),
  assetTakeCreate: () => http.post<{ id: number }>('erp/asset/take/create', { ...outlet(), remark: 'PDA' }, quiet),
  assetScan: (id: number, no: string, place: string) => http.put<{ item: AssetItem; repeat: boolean; total: number; found: number; extra: number }>(`erp/asset/take/scan/${id}`, { no, place }, quiet),
  assetCount: (id: number, data: { item_id: number; found: number; place: string; remark: string }) => http.put(`erp/asset/take/count/${id}`, data, quiet),
  assetFinish: (id: number) => http.put(`erp/asset/take/finish/${id}`, {}, quiet),
}
