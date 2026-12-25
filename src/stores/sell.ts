/** 正在点的这一桌（或自取）：桌台购物车在后端，和 iPad、顾客小程序共用；自取的存本机 */
import { computed, reactive } from 'vue'
import { pos, type Member, type Menu, type MenuGoods } from '@/api/pos'
import { session } from './session'

/** 购物车里的一种：g规格ID / c套餐ID，和店员端、小程序一致 */
export interface CartItem { key: string; name: string; spec: string; price: number; stock: number | null; ok: boolean; image: string; unit: string; barcode: string }
export interface Section { name: string; goods: Array<{ id: string; name: string; items: CartItem[]; priv: boolean }> }

export const sell = reactive({
  outletId: 0, deskId: 0, sessionId: 0, name: '', guests: 0,
  member: null as Member | null,
  cart: {} as Record<string, number>, by: {} as Record<string, string>,
  index: {} as Record<string, CartItem>, sections: [] as Section[],
})

const localKey = () => `pda.cart.${session.outletId}`

export function startSell(t: { deskId: number; sessionId: number; name: string; guests: number; member: Member | null }) {
  Object.assign(sell, { ...t, outletId: session.outletId, cart: t.deskId ? {} : uni.getStorageSync(localKey()) || {}, by: {}, index: {}, sections: [] })
}

function build(menu: Menu) {
  const index: Record<string, CartItem> = {}
  const toGoods = (g: MenuGoods) => ({
    id: `g${g.id}`, name: g.name, priv: g.is_private === 1,
    items: g.skus.map((s) => (index[`g${s.id}`] = {
      key: `g${s.id}`, name: g.name, spec: s.name === '默认' ? '' : s.name, price: s.price, stock: s.stock, ok: g.available && s.available,
      image: g.images[0] || '', unit: g.unit || '支', barcode: s.barcode,
    })),
  })
  const sections: Section[] = menu.categories.map((c) => ({ name: c.name, goods: [...c.goods, ...c.children.flatMap((x) => x.goods)].map(toGoods) }))
  const combos = menu.combos.map((c) => ({
    id: `c${c.id}`, name: c.name, priv: false,
    items: [(index[`c${c.id}`] = { key: `c${c.id}`, name: c.name, spec: c.items.map((i) => `${i.name}×${i.qty}`).join('、'), price: c.price, stock: null, ok: c.available, image: c.image || '', unit: '份', barcode: '' })],
  }))
  sell.index = index
  sell.sections = [...(combos.length ? [{ name: '套餐', goods: combos }] : []), ...sections].filter((s) => s.goods.length)
}

function takeCart(c: { items: Array<{ key: string; qty: number; by: string }> }) {
  sell.cart = Object.fromEntries(c.items.map((i) => [i.key, i.qty]))
  sell.by = Object.fromEntries(c.items.map((i) => [i.key, i.by]))
}

export async function loadSell() {
  const [menu, cart] = await Promise.all([pos.menu(), sell.deskId ? pos.cart(sell.deskId) : null])
  build(menu)
  cart && takeCart(cart)
}
export async function reloadCart() { if (sell.deskId) takeCart(await pos.cart(sell.deskId)) }

/** 改数量，0 = 删掉；库存不够抛错，不加 */
export async function setQty(key: string, qty: number) {
  const it = sell.index[key]
  const now = sell.cart[key] || 0
  const name = `${it.name} ${it.spec}`.trim()
  if (qty > now) {
    if (!it.ok) throw new Error(`${name} 现在不能卖`)
    if (it.stock !== null && qty > Math.floor(it.stock)) throw new Error(`${name} 库存不足，最多点 ${Math.floor(it.stock)} ${it.unit}`)
  }
  if (sell.deskId) return takeCart(await pos.cartSet(sell.deskId, key, qty))
  const cart = { ...sell.cart }
  if (qty > 0) cart[key] = qty
  else delete cart[key]
  sell.cart = cart
  uni.setStorageSync(localKey(), cart)
}
/** 下单成功后：桌台购物车由后端扣掉，自取的清本机 */
export function clearSold() {
  sell.cart = {}
  if (!sell.deskId) uni.removeStorageSync(localKey())
}

export const picked = computed(() => Object.keys(sell.cart).map((k) => sell.index[k]).filter(Boolean))
export const count = computed(() => picked.value.reduce((n, i) => n + sell.cart[i.key], 0))
export const total = computed(() => picked.value.reduce((n, i) => n + i.price * sell.cart[i.key], 0))
export const memberText = (m: Member | null) => (m ? `${m.remark_name || m.nickname}${m.phone ? ` · 尾号 ${m.phone.slice(-4)}` : ''}` : '散客')
