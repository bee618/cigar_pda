import { http } from '@/utils/http'
import { session } from '@/stores/session'
import { encryptPassword, PURPOSE_GESTURE_CONFIRM, PURPOSE_GESTURE_NEW, PURPOSE_LOGIN, PURPOSE_PIN_LOGIN, PURPOSE_PIN_NEW, PURPOSE_POS_CONFIRM } from '@/utils/crypto'

export interface Desk {
  id: number; name: string; area: string; seats: number; state: 'idle' | 'dining' | 'cleaning'; cart_count: number; unpaid_orders: number; unpaid_amount: number
  session: null | { id: number; guests: number; member_id: number; member_name: string; opened_at: string }
}
export interface Member { id: number; nickname: string; remark_name?: string; phone: string; wallets?: Array<{ name: string; unit: string; balance: number }> }
export interface MenuSku { id: number; name: string; barcode: string; price: number; stock: number | null; available: boolean; pack_qty: number; pack_unit: string }
export interface MenuGoods { id: number; name: string; images: string[]; unit: string; available: boolean; is_private: number; skus: MenuSku[] }
export interface MenuCategory { id: number; name: string; goods: MenuGoods[]; children: MenuCategory[] }
export interface MenuCombo { id: number; name: string; price: number; available: boolean; image?: string; items: Array<{ name: string; sku_name: string; qty: number }> }
export interface Menu { categories: MenuCategory[]; combos: MenuCombo[] }
export interface DeskCart { desk_id: number; version: number; items: Array<{ key: string; qty: number; by: string }> }
export interface OrderLine {
  id: number; goods_name: string; sku_name: string; image: string; qty: number; returned_qty?: number; refunded_qty?: number; amount: number; unit_price: number; pick_left?: number
  barcode: string; batch_stock: number; batches: Array<{ batch_no: string; qty: number; location_code?: string }>
}
export interface Order {
  id: number; order_no: string; delivery_mode: string; delivery_mode_text: string; out_type: string; out_type_text: string; desk_name: string; status: number; pay_status: number; fulfil_status: number
  payable_amount: number; pickup_code: string; receiver_name: string; receiver_phone: string; express_company: string; express_no: string; remark: string; staff_remark: string; created_at: string
  stock_book: string; pending_aftersale?: { id: number; text: string } | null
  lines?: OrderLine[]; logs?: Array<{ id: number; content: string; created_at: string }>; preview?: Array<{ goods_name: string; sku_name: string; qty: number }>
}
/** 要把货收回来的售后类型 */
export const RETURNS = ['return', 'exchange']
export interface Aftersale {
  id: number; apply_no: string; order_id: number; order_no: string; type: string; type_text: string; is_cancel: number; status: number; status_text: string; amount: number; reason: string
  source: 'member' | 'staff'; creator_name: string; created_at: string; lines: Array<{ line_id: number; goods_name: string; sku_name: string; qty: number }> | null; refund: { status: number; status_text: string } | null
}
/** 积分兑换单；pick 有值 = 用 ERP 库存，要扫柜码 + 商品条码 */
export interface GiftOrder {
  id: number; name: string; qty: number; points: number; pickup_code: string; status: number; status_text: string; outlet_id: number; outlet_name: string; created_at: string; member: Member | null
  pick: null | { goods_name: string; sku_name: string; barcode: string; qty: number; left: number; picked: number; places: Array<{ location_code: string; location_name: string; qty: number }> }
}
export interface RefundInfo { refundable: number; original: boolean }
interface ReturnLine { line_id: number; qty?: number; check_qty: number; broken_qty: number }
export type OutType = 'normal' | 'discount' | 'breakage' | 'hospitality' | 'trial' | 'internal'
export const OUT_TYPES: Array<{ k: OutType; n: string; tip: string }> = [
  { k: 'hospitality', n: '招待', tip: '按 0 元记，跟这桌一起结账。' },
  { k: 'breakage', n: '破损', tip: '按 0 元记，成本算损耗。' },
  { k: 'trial', n: '试抽', tip: '按 0 元记，成本算养护试抽。' },
  { k: 'discount', n: '折扣', tip: '按折扣价出售。' },
  { k: 'internal', n: '内购', tip: '按进价结算。' },
]
export const ORDER_STATUS: Record<number, string> = { 0: '待付款', 1: '进行中', 2: '已完成', 3: '已取消' }
export const PAY_STATUS: Record<number, string> = { 0: '未付款', 1: '已付款', 2: '部分退款', 3: '已退款' }
export const FULFIL: Record<string, string[]> = { dine_in: ['待出品', '出品中', '已上齐'], pickup: ['待备货', '待取货', '已取走'], delivery: ['待配送', '配送中', '已送达'], express: ['待发货', '已发货', '已签收'] }

const quiet = { toast: false }

/** 确认身份的凭证：操作密码或手势，后台都认 */
export interface Proof { type: 'pin' | 'gesture'; value: string }
const sign = async (p: Proof) => (p.type === 'gesture' ? { type: 'gesture', ...(await encryptPassword(p.value, PURPOSE_GESTURE_CONFIRM)) } : encryptPassword(p.value, PURPOSE_POS_CONFIRM))

export const pos = {
  board: () => http.get<Desk[]>('cigar-store/pos/index', { outlet_id: session.outletId }),
  open: (deskId: number, guests: number) => http.post<{ id: number }>('cigar-store/pos/open', { desk_id: deskId, guests }),
  menu: () => http.get<Menu>(`cigar-store/pos/menu/${session.outletId}`),
  cart: (deskId: number) => http.get<DeskCart>(`cigar-store/pos/desk-cart/${deskId}`),
  cartSet: (deskId: number, key: string, qty: number) => http.post<DeskCart>(`cigar-store/pos/desk-cart/${deskId}`, { key, qty }, quiet),
  cartClear: (deskId: number) => http.post<DeskCart>(`cigar-store/pos/desk-cart-clear/${deskId}`),
  members: (keyword: string) => http.get<Member[]>('cigar-store/pos/member', { keyword }),
  memberSms: (phone: string) => http.post<{ exists: boolean; member: Member | null }>('cigar-store/pos/member-sms', { phone }),
  memberCreate: (data: { phone: string; code: string; nickname: string }) => http.post<Member>('cigar-store/pos/member-create', data),
  bindMember: (sessionId: number, memberId: number) => http.post(`cigar-store/pos/session-member/${sessionId}`, { member_id: memberId }),
  outReasons: () => http.get<{ out_reasons: string[] }>('cigar-store/pos/quick-texts'),
  /** 手势画错的文字显示在手势上方，不弹提示 */
  checkProof: async (p: Proof) => http.post('cigar-store/pos/pin-verify', { confirm_password: await sign(p) }, { toast: p.type === 'pin' }),
  hasPin: () => http.get<{ is_set: boolean }>('cigar-store/pos/pin-status').then((r) => r.is_set),
  setPin: async (password: string, pin: string) => http.post('cigar-store/pos/pin', { login_password: await encryptPassword(password, PURPOSE_PIN_LOGIN), pin: await encryptPassword(pin, PURPOSE_PIN_NEW) }),
  hasGesture: () => http.get<{ is_set: boolean }>('cigar-store/pos/gesture-status').then((r) => r.is_set),
  setGesture: async (password: string, gesture: string) => http.post('cigar-store/pos/gesture', { login_password: await encryptPassword(password, PURPOSE_PIN_LOGIN), gesture: await encryptPassword(gesture, PURPOSE_GESTURE_NEW) }, quiet),
  unlock: async (gesture: string) => http.post('cigar-store/pos/gesture-verify', { confirm_password: await sign({ type: 'gesture', value: gesture }) }, quiet),
  async place(data: Record<string, any>, proof: Proof | null) {
    const body: Record<string, any> = { outlet_id: session.outletId, coupon_id: -1, ...data }
    if (proof) body.confirm_password = await sign(proof)
    return http.post<Order>('cigar-store/pos/order', body, quiet)
  },
  orders: (params: { keyword?: string; page: number }) => http.get<{ items: Order[]; pageInfo: { totalPage: number } }>('cigar-store/pos/orders', { outlet_id: session.outletId, pageSize: 20, ...params }),
  order: (id: number) => http.get<Order>(`cigar-store/pos/order/${id}`),
  /** 本店待处理的售后单 */
  aftersales: () => http.get<{ items: Aftersale[] }>('cigar-store/pos/aftersales', { outlet_id: session.outletId, status: 0, pageSize: 100 }),
  aftersale: (id: number) => http.get<Aftersale>(`cigar-store/pos/aftersale/${id}`),
  gift: (code: string) => http.get<GiftOrder>('cigar-store/pos/points-order', { code }, quiet),
  giftVerify: (code: string, scan: { location_code?: string; barcode?: string } = {}) => http.post<GiftOrder>('cigar-store/pos/points-verify', { code, outlet_id: session.outletId, ...scan }, quiet),
  refundInfo: (orderId: number) => http.get<RefundInfo>(`cigar-store/pos/refund-info/${orderId}`),
  aftersaleCreate: async (orderId: number, data: { type: 'return'; received: 1; reason: string; amount?: number; method?: string; lines: ReturnLine[] }, proof: Proof) =>
    http.post<Aftersale>(`cigar-store/pos/aftersale-create/${orderId}`, { ...data, confirm_password: await sign(proof) }, quiet),
  aftersaleApprove: async (id: number, data: { method?: string; lines: ReturnLine[] }, proof: Proof) =>
    http.post<Aftersale>(`cigar-store/pos/aftersale-approve/${id}`, { ...data, confirm_password: await sign(proof) }, quiet),
}

export const auth = {
  /** device=1：登录 30 天有效，使用中自动续期 */
  async login(username: string, password: string, captcha: { key: string; code: string } | null) {
    return http.post<{ token: string; user: { id: number; username: string; nickname: string } }>('system/auth/login', { username, password: await encryptPassword(password, PURPOSE_LOGIN), captcha_key: captcha?.key, captcha_code: captcha?.code, device: 1 }, { anonymous: true })
  },
  codes: () => http.get<string[]>('system/auth/codes'),
  logout: () => http.post('system/auth/logout', undefined, quiet),
}
