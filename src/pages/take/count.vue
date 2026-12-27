<template>
  <p-page :title="id ? '盘点' : '快速盘点'" act="提交" :act-dis="!done" :scan="scan" mode="扫码" ph="扫描或输入货位、商品" @act="review">
    <template #top>
      <p-info v-if="take" :rows="[['盘点单', take.no], ['范围', take.scope, 'ink']]" :cnt="`${done}/${st.lines.length}`" sub="已盘 / 总行" />
      <view v-else class="bar"><p-seg :model-value="st.whole ? 1 : 0" :items="[{ k: 1, n: '盘整个柜' }, { k: 0, n: '只盘几个商品' }]" @update:model-value="(v: string | number) => (st.whole = v === 1)" /></view>
      <view class="cur"><text class="m">当前柜</text><text class="b c-blue f1">{{ cur?.code || '先扫柜码' }}</text><text v-if="id && cur" class="link" role="button" @tap="cur = null">看全部</text></view>
    </template>
    <view class="list">
      <template v-for="g in groups" :key="g.id">
        <p-bin :code="codeOf(g.id)" :zone="`${g.rows.filter((l) => l.qty !== null).length} / ${g.rows.length} 行`" />
        <p-item v-for="l in g.rows" :key="key(l)" :name="l.name" :code="`${l.spec}${l.pack > 1 ? ` · ${l.pack} ${l.unit}/${l.packUnit}` : ''}`" :img="l.image" :num="l.qty === null ? '没盘' : l.qty" :unit="l.qty === null ? '' : l.unit" :nc="l.qty === null ? 'ink' : l.book !== null && l.qty !== l.book ? 'red' : 'green'" :sub="l.qty === null ? '' : packText(l.qty, l.pack, l.packUnit, l.unit)" :on="key(l) === last" edit :cols="l.book === null ? [] : [['账面', l.book], ['相差', l.qty === null ? '' : diff(l), l.qty !== null && l.qty !== l.book ? 'red' : '']]" @qty="edit = l">
          <template v-if="l.extra" #tag><text class="tag w">账上没有</text></template></p-item>
      </template>
      <p-empty v-if="ready && !groups.length" :text="cur ? (id ? '这个柜没有要盘的，扫到商品会加进来' : '账上这个柜是空的，扫到商品会加进来') : '先扫柜码'" />
    </view>
    <template v-if="id && st.changed.length" #foot><view class="foot"><view class="m f1">改了 {{ st.changed.length }} 行，还没保存</view><view class="btn lt" style="flex: none; width: 250rpx" role="button" @tap="save(true)">保存</view></view></template>
    <template #over>
      <p-qty :show="!!edit" :title="edit?.name" :note="edit ? `${codeOf(edit.bin)} 里实际有多少？没有就填 0` : ''" :qty="edit?.qty || 0" :pack="edit?.pack" :pack-unit="edit?.packUnit" :unit="edit?.unit" @update:show="edit = null" @ok="(q: number) => { set(edit!, q); edit = null }" />
      <p-sheet v-model:show="reviewOn" title="提交盘点">
        <view class="col">
          <view class="row"><text>已盘 {{ done }} 行{{ rest.length ? `，${rest.length} 行没盘` : '' }}</text></view>
          <template v-if="!blind">
            <view class="b">{{ bad.length ? `有 ${bad.length} 行和账面不一样` : '和账面一样' }}</view>
            <view v-for="l in bad" :key="key(l)" class="row"><text class="f1">{{ codeOf(l.bin) }} {{ l.name }}</text><text class="m">{{ l.book }} → {{ l.qty }}</text><text class="c-red b">{{ diff(l) }}</text></view>
          </template>
          <template v-if="rest.length && (id || st.whole)">
            <view class="b">没盘的 {{ rest.length }} 行怎么算？</view>
            <view class="wrap"><view :class="['opt', { on: zero === false }]" role="button" @tap="zero = false">不调整</view><view :class="['opt', { on: zero === true }]" role="button" @tap="zero = true">柜里没有，按 0 算</view></view>
          </template>
          <view v-if="err" class="c-red b">{{ err }}</view>
        </view>
        <template #foot><view class="btn lt" role="button" @tap="reviewOn = false">接着盘</view><view :class="['btn', { dis: busy || needZero }]" role="button" @tap="submit">提交</view></template>
      </p-sheet>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { erp, type Bin, type Sku, type Take } from '@/api/erp'
import { stockBin, loadBins, stockOf } from '@/stores/bins'
import { useDraft } from '@/stores/drafts'
import { settings } from '@/stores/settings'
import { useScan } from '@/utils/use-scan'
import { submitBill } from '@/utils/submit'
import { back, choose, confirm, home, packText, toast } from '@/utils/ui'

/** qty null = 没盘；book null = 暗盘，不告诉账面数；extra = 账上没有、扫到加进来的 */
interface Line { id: number; bin: number; sku: number; name: string; spec: string; code: string; barcode: string; image: string; unit: string; pack: number; packUnit: string; book: number | null; qty: number | null; extra: boolean }
const id = ref(0)
const take = ref<Take | null>(null)
const bins = ref<Bin[]>([])
const cur = ref<Bin | null>(null)
const ready = ref(false)
const last = ref('')
const edit = ref<Line | null>(null)
/** changed：改过还没存到后台的行。盘点单只存这些，别人同时盘的不会盖掉 */
const st = ref({ whole: true, bin: 0, lines: [] as Line[], changed: [] as string[] })
let draft: { resumed: boolean; done: () => void }

const key = (l: { bin: number; sku: number }) => `${l.bin}-${l.sku}`
const codeOf = (binId: number) => bins.value.find((b) => b.id === binId)?.code || '货位已停用'
const diff = (l: Line) => { const d = l.qty! - l.book!; return d > 0 ? `+${d}` : String(d) }
const blind = computed(() => take.value?.show_book === 0)
const done = computed(() => st.value.lines.filter((l) => l.qty !== null).length)
const rest = computed(() => st.value.lines.filter((l) => l.qty === null))
const bad = computed(() => st.value.lines.filter((l) => l.qty !== null && l.book !== null && l.qty !== l.book))
const groups = computed(() => {
  const by = new Map<number, Line[]>()
  for (const l of st.value.lines) if (!cur.value || l.bin === cur.value.id) by.set(l.bin, [...(by.get(l.bin) || []), l])
  return [...by].map(([b, rows]) => ({ id: b, rows }))
})
function set(l: Line, q: number) {
  l.qty = q
  last.value = key(l)
  if (!st.value.changed.includes(key(l))) st.value.changed.push(key(l))
}

const scan = useScan(async (code) => {
  const b = stockBin(bins.value, code)
  if (b) return id.value ? ((cur.value = b), [`当前柜 ${b.code}`, '扫商品条码，或点数量填']) : openBin(b)
  if (!cur.value) throw new Error('先扫柜码')
  const c = code.toLowerCase()
  const at = cur.value
  const here = st.value.lines.filter((l) => l.bin === at.id && (l.barcode.toLowerCase() === c || l.code.toLowerCase() === c))
  const n = here.length > 1 ? await choose(here.map((l) => `${l.name} ${l.spec}`)) : 0
  if (n < 0) return
  let l = here[n]
  if (!l) {
    const skus = await erp.skuByCode('erp/stock/take', code)
    if (!skus.length) throw new Error(`没有条码是 ${code} 的商品`)
    const i = skus.length > 1 ? await choose(skus.map((s) => `${s.goods_name} ${s.spec}`)) : 0
    if (i < 0) return
    st.value.lines.push(extra(skus[i], at.id))
    l = st.value.lines[st.value.lines.length - 1]
  }
  const add = settings.step === 'pack' && l.pack > 1 ? l.pack : 1
  set(l, (l.qty || 0) + add)
  return [`${l.name} +${add}`, `${at.code} 共 ${l.qty} ${l.unit}`]
}, '先扫柜码', () => (edit.value || reviewOn.value ? '先关掉弹窗再扫' : !ready.value ? '还没加载完' : ''))

const extra = (s: Sku, bin: number): Line => ({ id: 0, bin, sku: s.sku_id, name: s.goods_name, spec: s.spec, code: s.code, barcode: s.barcode, image: s.image, unit: s.unit, pack: s.pack_qty, packUnit: s.pack_unit || '盒', book: blind.value ? null : 0, qty: null, extra: true })

/** 快速盘点一次盘一个柜：扫柜码就取账面 */
async function openBin(b: Bin): Promise<[string, string]> {
  if (cur.value?.id === b.id) return [`还是 ${b.code}`, '扫商品条码']
  if (st.value.changed.length) throw new Error(`${cur.value!.code} 还没提交，先提交再盘下一个柜`)
  const by = new Map<number, Line>()
  for (const x of await stockOf({ location_id: b.id })) {
    if (x.location_id !== b.id) continue
    const l = by.get(x.sku_id)
    if (l) l.book! += x.remain_qty
    else by.set(x.sku_id, { id: 0, bin: b.id, sku: x.sku_id, name: x.goods_name, spec: x.sku_name, code: x.sku_code, barcode: x.barcode, image: x.image, unit: x.unit, pack: x.pack_qty, packUnit: x.pack_unit || '盒', book: x.remain_qty, qty: null, extra: false })
  }
  st.value = { ...st.value, bin: b.id, lines: [...by.values()], changed: [] }
  cur.value = b
  return [`${b.code} 账上有 ${by.size} 种`, '扫商品条码，或点数量填']
}

/** 后台明细 + 本机改过还没存的 */
function fill(t: Take) {
  const mine = st.value.lines.filter((l) => st.value.changed.includes(key(l)))
  const lines = t.items.map((i): Line => ({ id: i.id, bin: i.location_id, sku: i.sku_id, name: i.goods_name, spec: i.sku_name, code: i.sku_code, barcode: i.barcode, image: i.image, unit: i.unit, pack: i.rate, packUnit: i.pack_unit || '盒', book: i.book_qty ?? null, qty: i.count_qty, extra: i.book_qty === 0 }))
  for (const m of mine) {
    const l = lines.find((x) => key(x) === key(m))
    if (l) l.qty = m.qty
    else lines.push({ ...m, id: 0 })
  }
  st.value.lines = lines
  take.value = t
}
const body = (l: Line, lineId = l.id) => ({ ...(lineId ? { id: lineId } : { location_id: l.bin, sku_id: l.sku }), packs: '', loose: l.qty })
/** tell = 只存不提交 */
async function save(tell = false): Promise<boolean> {
  const list = st.value.lines.filter((l) => st.value.changed.includes(key(l)))
  if (!list.length) return true
  const r = await submitBill(() => erp.takeCount(id.value, list.map((l) => body(l))), '库存盘点', (e) => { err.value = e.message; scan.fail(e) }, false)
  if (!r) return false
  st.value.changed = []
  fill(await erp.take(id.value))
  if (tell) toast('已保存')
  return true
}

const reviewOn = ref(false)
const zero = ref<boolean | null>(null)
const err = ref('')
const busy = ref(false)
const needZero = computed(() => rest.value.length > 0 && (!!id.value || st.value.whole) && zero.value === null)
function review() { zero.value = null; err.value = ''; reviewOn.value = true }
async function submit() {
  if (busy.value || needZero.value) return
  busy.value = true
  err.value = ''
  try {
    if (id.value) {
      if (!(await save())) return
      if (!(await submitBill(() => erp.takeSubmit(id.value, zero.value === true), '库存盘点', (e) => (err.value = e.message)))) return
    } else if (!(await submitBill(quick, '库存盘点', (e) => { err.value = e.message }))) return
    draft.done()
    reviewOn.value = false
    const again = await confirm('盘点已提交', '需要审核的，审核后才改库存。', id.value ? '返回' : '盘下一个柜', '回首页')
    if (!again) return home()
    if (id.value) back()
    else uni.redirectTo({ url: '/pages/take/count' })
  } finally { busy.value = false }
}
/** 快速盘点：提交时才建盘点单、录数、提交。中间失败就关掉这张单，不留半张 */
async function quick() {
  const s = st.value
  const lines = s.lines.filter((l) => l.qty !== null)
  const booked = s.lines.some((l) => !l.extra)
  const t = await erp.takeCreate({
    remark: 'PDA 快速盘点', location_ids: [s.bin],
    // 整柜按柜建单；只盘几个，或账上是空柜，按扫到的商品建单
    ...(s.whole && booked ? {} : { sku_ids: lines.map((l) => l.sku) }),
  }) as Take
  try {
    await erp.takeCount(t.id, lines.map((l) => body(l, t.items.find((i) => i.location_id === l.bin && i.sku_id === l.sku)?.id || 0)))
    await erp.takeSubmit(t.id, s.whole && zero.value === true)
  } catch (e: any) {
    if (!e.net) await erp.takeClose(t.id)
    throw e
  }
}

onLoad(async (q: any) => {
  id.value = Number(q.id) || 0
  draft = useDraft(`take:${id.value}`, st, `/pages/take/count${id.value ? `?id=${id.value}` : ''}`, () => (st.value.changed.length ? { title: id.value ? '盘点单' : '快速盘点', sub: take.value?.no || cur.value?.code || '', note: `${st.value.changed.length} 行` } : null))
  bins.value = await loadBins(true)
  if (id.value) {
    const t = await erp.take(id.value)
    if (t.status !== 1) {
      draft.done()
      await confirm('这张盘点单已经提交或关闭了', '', '返回', '关闭')
      return back()
    }
    fill(t)
  } else if (st.value.bin) cur.value = bins.value.find((b) => b.id === st.value.bin) || null
  ready.value = true
  if (draft.resumed) scan.wait('接着上次的盘', cur.value ? `${cur.value.code}，扫商品条码` : '先扫柜码')
})
</script>
<style lang="scss" scoped>.cur { flex: none; min-height: p(44); display: flex; align-items: center; gap: p(8); padding: 0 p(14); background: #fff; border-bottom: 1px solid $line; }</style>
