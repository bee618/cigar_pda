/**
 * 做法选项（如 温度：常温 / 加冰），和后端 OptionGroupService 一致：
 * - 菜单里每个商品带 options（挂的组），选项 price 为加价（分，0 = 不加价）；
 * - 购物车 key：没选做法 g{skuId}，选了的 g{skuId}o{组ID-选项ID}.{…}（按组 ID、选项 ID 排序，后端也这样排）；
 * - 下单 items 里带 options: ["组ID-选项ID", ...]。
 */
export interface OptGroup { id: number; name: string; multi: number; required: number; options: Array<{ id: number; name: string; price: number }> }
/** 组 ID → 选中的选项 ID */
export type OptPicks = Record<number, number[]>

export const hasOpts = (g: any): boolean => !!(g && g.options && g.options.length)

const pairs = (list: string[]) => list.map((s) => s.split('-').map(Number) as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1])

/** 单品的购物车 key */
export function optKey(skuId: number, opts: string[] = []): string {
  const list = pairs(opts)
  return 'g' + skuId + (list.length ? 'o' + list.map((p) => p.join('-')).join('.') : '')
}

/** 解析单品 key：{ sku, opts }；套餐 key 返回 null */
export function parseKey(k: string): { sku: number; opts: string[] } | null {
  const m = /^g(\d+)(?:o([\d.-]+))?$/.exec(k)
  return m ? { sku: Number(m[1]), opts: m[2] ? m[2].split('.') : [] } : null
}

/** 去掉做法的部分：g{skuId}（同一规格不同做法合起来算数量） */
export const baseKey = (k: string) => (k[0] === 'g' ? k.split('o')[0] : k)

/** 选的做法 → 文字、加价；ok = 都还在（后台删了选项时为 false） */
export function optInfo(groups: OptGroup[] = [], opts: string[] = []): { text: string; price: number; ok: boolean } {
  const names: string[] = []
  let price = 0
  let ok = true
  for (const [gid, oid] of pairs(opts)) {
    const o = (groups.find((g) => g.id === gid)?.options || []).find((x) => x.id === oid)
    if (!o) { ok = false; continue }
    names.push(o.name)
    price += o.price
  }
  return { text: names.join('、'), price, ok }
}

/** 默认选中：必选的单选组选第一个 */
export function defaultPicks(groups: OptGroup[] = []): OptPicks {
  const p: OptPicks = {}
  for (const g of groups) p[g.id] = g.required && !g.multi && g.options.length ? [g.options[0].id] : []
  return p
}

/** 点一个选项：单选组换成它（必选的不能取消），多选组勾 / 取消 */
export function togglePick(picks: OptPicks, g: OptGroup, oid: number): OptPicks {
  const cur = picks[g.id] || []
  const on = cur.includes(oid)
  const next = g.multi ? (on ? cur.filter((x) => x !== oid) : [...cur, oid]) : on && !g.required ? [] : [oid]
  return { ...picks, [g.id]: next }
}

export const picksToOpts = (picks: OptPicks): string[] => Object.entries(picks).flatMap(([gid, ids]) => ids.map((oid) => gid + '-' + oid))

/** 还没选的必选组：返回提示，都选了返回 '' */
export function pickError(groups: OptGroup[] = [], picks: OptPicks): string {
  const miss = groups.find((g) => g.required && !(picks[g.id] || []).length)
  return miss ? '请选择' + miss.name : ''
}

/** 当前选的加价合计 */
export const picksPrice = (groups: OptGroup[] = [], picks: OptPicks) => optInfo(groups, picksToOpts(picks)).price
