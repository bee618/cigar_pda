<template>
  <p-page :title="TITLES[kind]" act="提交" :act-dis="!sum" :scan="scan" mode="扫码" ph="扫描或输入货位、商品" @act="review">
    <template #top>
      <p-info v-if="src" :rows="src.rows" :cnt="`${sum}/${wait}`" :sub="isIn ? '已扫 / 待收' : '已扫 / 待出'" />
      <template v-if="kind === 'direct-in'">
        <view v-if="canBuy && canOther" class="bar"><p-seg :model-value="st.other ? 1 : 0" :items="[{ k: 0, n: '采购入库' }, { k: 1, n: '其他入库' }]" @update:model-value="swap" /></view>
        <p-kv v-if="!st.other" k="供应商" :v="st.supplier?.name || '请选择'" c="blue" arr @go="openSuppliers" /><p-kv v-else k="入库原因" :v="st.reason || '请选择'" c="blue" arr @go="openReasons" />
      </template>
      <p-kv v-if="kind === 'direct-out'" k="出库原因" :v="st.reason || '请选择'" c="blue" arr @go="openReasons" />
    </template>
    <view class="list">
      <template v-for="g in groups" :key="g.id">
        <p-bin :code="g.bin?.code || '没有货位'" :zone="g.bin ? binName[g.bin.effective_type] : isIn ? '点数量选货位' : '没有查到库存'"><text v-if="src && isIn && settings.guide && g.id && g.id === guide(line(g.rows[0]))" class="tag u">指导货位</text></p-bin>
        <p-item v-for="r in g.rows" :key="r.k" :name="line(r).name" :code="`${line(r).spec}${line(r).pack > 1 ? ` · ${line(r).pack} ${line(r).unit}/${line(r).packUnit}` : ''}`" :img="line(r).image" :num="r.qty" :unit="line(r).unit" :sub="packText(r.qty, line(r).pack, line(r).packUnit, line(r).unit)" :on="r.k === last" :nc="line(r).wait !== null && !left(line(r)) ? 'green' : ''" edit
          :cols="line(r).wait !== null ? [['计划', line(r).plan], [isIn ? '到货' : '已出', `${line(r).got}+${used(line(r))}`], [isIn ? '待收' : '还需', left(line(r)), left(line(r)) ? 'red' : '']] : line(r).price !== null && isIn ? [['进价', yuan(line(r).price)]] : !isIn && stockIn(r) !== null ? [['这个柜', stockIn(r)!], ['出库后', stockIn(r)! - r.qty]] : []" @qty="edit(r)">
          <view v-if="hasBatch(line(r))" class="row bt"><text class="m">{{ line(r).note || (r.batch_no ? `批次 ${r.batch_no}` : line(r).batchManage ? '' : '批次自动编号') }}{{ r.expiry_date ? ` · ${r.expiry_date} 到期` : '' }}</text><text v-if="missing(r) && r.qty" class="tag r">{{ missing(r) }}</text><text v-else-if="line(r).careDays && isIn" class="tag w">要养 {{ line(r).careDays }} 天</text></view>
        </p-item>
      </template>
      <p-empty v-if="ready && !st.rows.length" :text="kind === 'direct-out' ? '先扫货位，再扫商品' : '扫商品条码开始'" />
    </view>
    <template v-if="cur" #foot><view class="cur"><text class="m">当前货位</text><text class="b c-blue f1">{{ cur.code }}</text><text v-if="kind !== 'direct-out'" class="link" role="button" @tap="cur = null">不指定</text></view></template>
    <template #over>
      <p-qty :show="!!row" :title="row ? line(row).name : ''" :note="row ? line(row).spec : ''" :qty="row?.qty || 0" :pack="row ? line(row).pack : 1" :pack-unit="row ? line(row).packUnit : ''" :unit="row ? line(row).unit : ''" :max="row ? limit(row) : undefined" @update:show="row = null" @ok="saveRow">
        <view v-if="row" class="ex">
          <p-kv k="货位" :v="bin(row.bin)?.code || '请选择'" c="blue" arr @go="binOn = true" />
          <template v-if="editBatch(line(row))">
            <p-kv k="批次号"><input v-model="f.batch_no" class="ri" maxlength="58" :placeholder="line(row).batchManage ? '必填' : '不填自动编号'" /><text class="link" style="margin-right: 24rpx" role="button" @tap="pickBatch">选已有</text><text class="link" role="button" @tap="newBatch">生成</text></p-kv>
            <picker mode="date" :value="f.produce_date || today()" @change="(e: any) => (f.produce_date = e.detail.value)"><p-kv k="生产日期" :v="f.produce_date || (line(row).expiryManage ? '和有效期填一个' : '选填')" c="blue" arr /></picker>
            <picker mode="date" :value="f.expiry_date || today()" @change="(e: any) => (f.expiry_date = e.detail.value)"><p-kv k="有效期至" :v="f.expiry_date || '选填'" c="blue" arr /></picker>
          </template>
          <p-kv v-if="kind === 'direct-in' && line(row).price !== null" k="进价（元 / 支）"><input v-model="f.price" class="ri" type="digit" /></p-kv>
          <view class="row"><view v-if="isIn" class="link" role="button" @tap="split">再加一个{{ kind === 'transfer-in' ? '货位' : '批次' }}</view><view v-if="row.qty === 0 || line(row).wait === null || many(row)" class="link c-red" role="button" @tap="remove">删掉这行</view></view>
        </view>
      </p-qty>
      <p-binpick v-model:show="binOn" :bins="bins" :types="row && isIn && kind !== 'transfer-in' && line(row).careDays ? ['receive', 'care'] : undefined" @pick="pickBin" />
      <p-sheet v-model:show="listOn" :title="st.other || kind === 'direct-out' ? '选原因' : '选供应商'">
        <view class="col"><input v-if="listKind === 'supplier'" v-model="kw" class="inp" placeholder="供应商名称" confirm-type="search" @confirm="openSuppliers" /><view v-for="s in options" :key="s.id" class="op" role="button" @tap="pickOption(s)">{{ s.name }}</view><p-empty v-if="!options.length" text="没有找到" /></view>
      </p-sheet>
      <p-sheet v-model:show="reviewOn" :title="`确认${isIn ? '入库' : '出库'} ${sum} 支`">
        <view class="ex">
          <view v-for="r in filled" :key="r.k" class="row ln"><text class="f1">{{ line(r).name }}</text><text class="m">{{ bin(r.bin)?.code }}</text><text class="b">{{ r.qty }} {{ line(r).unit }}</text></view>
          <p-kv v-if="src && wait > sum" k="还差" :v="`${wait - sum} 支，单据留着接着做`" c="red" />
          <p-kv k="物流单号"><input v-model="st.express_no" class="ri" maxlength="64" placeholder="选填" /></p-kv>
          <p-kv v-if="kind === 'direct-out'" k="收货人"><input v-model="st.consignee" class="ri" maxlength="50" placeholder="选填" /></p-kv>
          <p-kv k="备注"><input v-model="st.remark" class="ri" maxlength="255" placeholder="选填" /></p-kv>
          <view v-if="err" class="c-red b" style="padding: 16rpx 29rpx">{{ err }}</view>
        </view>
        <template #foot><view class="btn lt" role="button" @tap="reviewOn = false">接着扫</view><view :class="['btn', { dis: busy }]" role="button" @tap="submit">提交</view></template>
      </p-sheet>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { erp, type Batch, type Bin } from '@/api/erp'
import { fromSku, purchaseItem, sources, TITLES, WHERE, type Kind, type Line, type Row, type Source } from './kinds'
import { stockBin, binName, guideBin, loadBins, stockOf, unripeBin } from '@/stores/bins'
import { useDraft } from '@/stores/drafts'
import { allow, BUY, can, OTHER_IN } from '@/stores/session'
import { settings } from '@/stores/settings'
import { useScan } from '@/utils/use-scan'
import { submitBill } from '@/utils/submit'
import { back, choose, confirm, home, packText, today, toast, yuan } from '@/utils/ui'

const kind = ref<Kind>('direct-in')
const isIn = computed(() => kind.value.endsWith('in'))
const canBuy = allow(BUY)
const canOther = allow(OTHER_IN)
const src = ref<Source | null>(null)
const bins = ref<Bin[]>([])
const stock = ref<Batch[]>([])
const cur = ref<Bin | null>(null)
const ready = ref(false)
const last = ref(0)
/** 会存草稿的内容；有计划的单据 lines 以后端为准，不从草稿取 */
const st = ref({ rows: [] as Row[], lines: [] as Line[], seq: 0, other: !canBuy, supplier: null as { id: number; name: string } | null, reason: '', express_no: '', consignee: '', remark: '' })
let draft: { resumed: boolean; done: () => void }

const lines = computed(() => src.value?.lines || st.value.lines)
const line = (r: Row) => lines.value.find((l) => l.id === r.line)!
const bin = (id: number) => bins.value.find((b) => b.id === id)
const used = (l: Line) => st.value.rows.reduce((n, r) => n + (r.line === l.id ? r.qty : 0), 0)
const left = (l: Line) => (l.wait === null ? Infinity : l.wait - used(l))
const limit = (r: Row) => (line(r).wait === null ? undefined : left(line(r)) + r.qty)
const filled = computed(() => st.value.rows.filter((r) => r.qty > 0))
const sum = computed(() => filled.value.reduce((n, r) => n + r.qty, 0))
const wait = computed(() => lines.value.reduce((n, l) => n + (l.wait || 0), 0))
const many = (r: Row) => st.value.rows.filter((x) => x.line === r.line).length > 1
const groups = computed(() => {
  // 草稿先回来，单据明细后到：到齐了再显示
  if (!ready.value) return []
  const by = new Map<number, Row[]>()
  for (const r of st.value.rows) by.set(r.bin, [...(by.get(r.bin) || []), r])
  return [...by].map(([id, rows]) => ({ id, rows, bin: bin(id) }))
})
/** 这个柜现有几支；没有权限看货位库存时不知道，返回 null */
const stockIn = (r: Row) => (can('erp.stock.location') ? stock.value.reduce((n, b) => n + (b.location_id === r.bin && b.sku_id === line(r).sku_id ? b.remain_qty : 0), 0) : null)
const editBatch = (l: Line) => (kind.value === 'order-in' || kind.value === 'direct-in') && !!l
const hasBatch = (l: Line) => editBatch(l) || !!l.note
const missing = (r: Row) => (line(r).batchManage && !r.batch_no ? '要填批次号' : line(r).expiryManage && !r.expiry_date && !r.produce_date ? '要填有效期' : '')

/** 没有指定货位时放哪 / 从哪拿。采购入库、其他入库先放收货区 */
function guide(l: Line): number {
  if (isIn.value) return kind.value !== 'direct-in' && !settings.guide ? 0 : guideBin(bins.value, stock.value, l.sku_id, kind.value !== 'transfer-in' ? 'receive' : l.careDays ? 'care' : 'sale')
  return [...stock.value].sort((a, b) => a.in_at.localeCompare(b.in_at)).find((b) => b.sku_id === l.sku_id)?.location_id || 0
}
const newRow = (l: Line, binId: number, copy?: Row): Row => {
  const r: Row = { k: ++st.value.seq, line: l.id, bin: binId, qty: 0, batch_no: copy?.batch_no || '', produce_date: copy?.produce_date || '', expiry_date: copy?.expiry_date || '' }
  st.value.rows.push(r)
  return st.value.rows[st.value.rows.length - 1]
}

const scan = useScan(async (code) => {
  const b = stockBin(bins.value, code)
  if (b) {
    cur.value = b
    return [`货位 ${b.code}`, `${binName[b.effective_type]}，扫商品条码`]
  }
  const l = await findLine(code)
  const binId = cur.value?.id || st.value.rows.find((r) => r.line === l.id && r.bin)?.bin || (kind.value === 'direct-out' ? 0 : guide(l))
  if (!binId) throw new Error(kind.value === 'direct-out' ? '先扫货位，再扫商品' : `${l.name} 没有默认货位，先扫要放的货位`)
  checkBin(l, binId)
  const rest = left(l)
  if (rest <= 0) throw new Error(`${l.name} 已经够了，不用再扫`)
  const add = settings.fill && l.wait !== null ? rest : settings.step === 'pack' && l.pack > 1 ? l.pack : 1
  if (add > rest) throw new Error(`${l.name} 只差 ${rest} ${l.unit}，不够一${l.packUnit}，请点数量改`)
  const mine = st.value.rows.filter((r) => r.line === l.id)
  let r = mine.filter((x) => x.bin === binId).pop()
  if (!r) {
    r = mine.find((x) => !x.qty)
    if (r) r.bin = binId
  }
  const have = r && !isIn.value ? stockIn(r) : null
  if (r && have !== null && r.qty + add > have) throw new Error(`${bin(binId)!.code} 里 ${l.name} 只有 ${have} ${l.unit}`)
  if (!r) {
    r = newRow(l, binId, mine[mine.length - 1])
    const n = isIn.value ? null : stockIn(r)
    if (n !== null && add > n) {
      st.value.rows.pop()
      throw new Error(`${bin(binId)!.code} 里 ${l.name} 只有 ${n} ${l.unit}`)
    }
  }
  r.qty += add
  last.value = r.k
  return [`${l.name} +${add}`, isIn.value ? `放到 ${bin(binId)!.code}` : '']
}, '扫商品条码', () => (row.value || binOn.value || listOn.value || reviewOn.value ? '先关掉弹窗再扫' : !ready.value ? '还没加载完' : ''))

/** 要养护的新货只能放收货区、养护柜（调拨的按批次养护进度，由后端判断） */
function checkBin(l: Line, binId: number) {
  const b = bin(binId)!
  if (isIn.value && kind.value !== 'transfer-in' && l.careDays && !unripeBin(b)) throw new Error(`${l.name} 要养护 ${l.careDays} 天，不能放 ${b.code}（${binName[b.effective_type]}）`)
}
const same = (l: Line, c: string) => l.barcode.toLowerCase() === c || l.code.toLowerCase() === c
async function findLine(code: string): Promise<Line> {
  const c = code.toLowerCase()
  const hits = lines.value.filter((l) => same(l, c))
  if (hits.length) return hits.find((l) => left(l) > 0) || hits[0]
  if (src.value) throw new Error(`这张单据里没有 ${code}，请单独放一边`)
  const api = kind.value === 'direct-out' ? 'erp/stock/other-out' : st.value.other ? 'erp/stock/other-in' : 'erp/purchase/in'
  const skus = (await erp.skuByCode(api, code)).filter((s) => s.status === 1)
  if (!skus.length) throw new Error(`没有条码是 ${code} 的商品`)
  const n = skus.length > 1 ? await choose(skus.map((s) => `${s.goods_name} ${s.spec}`)) : 0
  if (n < 0) throw new Error('没有选商品')
  st.value.lines.push(fromSku(skus[n], skus[n].sku_id))
  return st.value.lines[st.value.lines.length - 1]
}

// ---- 改一行 ----
const row = ref<Row | null>(null)
const f = reactive({ batch_no: '', produce_date: '', expiry_date: '', price: '' })
const binOn = ref(false)
function edit(r: Row) {
  Object.assign(f, { batch_no: r.batch_no, produce_date: r.produce_date, expiry_date: r.expiry_date, price: line(r).price === null ? '' : String(line(r).price! / 100) })
  row.value = r
}
function keep() {
  const r = row.value!
  Object.assign(r, { batch_no: f.batch_no.trim(), produce_date: f.produce_date, expiry_date: f.expiry_date })
  if (kind.value === 'direct-in' && line(r).price !== null) line(r).price = Math.round(Number(f.price || 0) * 100)
}
function saveRow(q: number) {
  keep()
  row.value!.qty = q
  last.value = row.value!.k
  row.value = null
}
function pickBin(b: Bin) {
  try {
    checkBin(line(row.value!), b.id)
    row.value!.bin = b.id
    binOn.value = false
  } catch (e: any) { toast(e.message) }
}
/** 日期 + 4 位流水号 */
async function newBatch() { f.batch_no = await erp.nextBatchNo() }
/** 和以前入库的是同一批：选以前的批次号 */
async function pickBatch() {
  const list = await erp.recentBatches(line(row.value!).sku_id)
  if (!list.length) return toast('这个商品还没有入过库')
  const top = list.slice(0, 6)
  const n = await choose(top.map((b) => `${b.batch_no}（${b.in_at.slice(5, 10)} 入 ${b.qty} 支）`))
  if (n >= 0) f.batch_no = top[n].batch_no
}
function split() {
  keep()
  const r = row.value!
  edit(newRow(line(r), r.bin))
}
function remove() {
  const r = row.value!
  row.value = null
  const only = !many(r)
  st.value.rows = st.value.rows.filter((x) => x.k !== r.k)
  if (only && src.value) newRow(line(r), r.bin)
}

// ---- 供应商、原因 ----
const listOn = ref(false)
const listKind = ref<'supplier' | 'reason'>('reason')
const kw = ref('')
const options = ref<Array<{ id: number; name: string }>>([])
async function openSuppliers() { listKind.value = 'supplier'; options.value = (await erp.suppliers(kw.value.trim())).items; listOn.value = true }
async function openReasons() { listKind.value = 'reason'; options.value = (await erp.reasons(isIn.value ? 'in' : 'out')).map((name, id) => ({ id, name })); listOn.value = true }
function pickOption(o: { id: number; name: string }) {
  if (listKind.value === 'supplier') st.value.supplier = { id: o.id, name: o.name }
  else st.value.reason = o.name
  listOn.value = false
}
function swap(v: string | number) { st.value.other = v === 1 }

// ---- 提交 ----
const reviewOn = ref(false)
const err = ref('')
const busy = ref(false)
function review() {
  if (kind.value === 'direct-in' && !st.value.other && !st.value.supplier) return openSuppliers()
  if ((kind.value === 'direct-out' || (kind.value === 'direct-in' && st.value.other)) && !st.value.reason) return openReasons()
  const bad = filled.value.find((r) => missing(r) || !r.bin)
  if (bad) { edit(bad); return toast(missing(bad) || '请选货位') }
  const over = lines.value.find((l) => left(l) < 0)
  if (over) return scan.no(`${over.name} 多了 ${-left(over)} ${over.unit}`, '可能别人已经做了一部分，请改数量')
  err.value = ''
  reviewOn.value = true
}
async function submit() {
  if (busy.value) return
  busy.value = true
  const s = st.value
  const common = { biz_date: today(), express_no: s.express_no.trim(), remark: s.remark.trim() }
  const buy = (supplier_id: number) => erp.purchaseIn({ ...common, supplier_id, items: filled.value.map((r) => purchaseItem(line(r), r)) })
  const run: Record<Kind, () => Promise<any>> = {
    'order-in': () => buy(src.value!.order!.supplier_id),
    'transfer-in': () => erp.transferIn({ ...common, transfer_id: src.value!.id, items: filled.value.map((r) => ({ out_item_id: r.line, pcs: r.qty, location_id: r.bin })) }),
    'transfer-out': () => erp.transferOut({ ...common, transfer_id: src.value!.id, items: filled.value.map((r) => ({ transfer_item_id: r.line, pcs: r.qty, location_id: r.bin })) }),
    'direct-in': () => (s.other
      ? erp.otherIn({ ...common, reason: s.reason, items: filled.value.map((r) => ({ sku_id: r.line, unit_type: 0, qty: r.qty, location_id: r.bin, unit_cost: line(r).price ?? 0, batch_no: r.batch_no, produce_date: r.produce_date, expiry_date: r.expiry_date })) })
      : buy(s.supplier!.id)),
    'direct-out': () => erp.otherOut({ ...common, reason: s.reason, consignee: s.consignee.trim(), items: filled.value.map((r) => ({ sku_id: r.line, unit_type: 0, qty: r.qty, location_id: r.bin })) }),
  }
  const done = sum.value
  const r = await submitBill(run[kind.value], WHERE[kind.value], (e) => { err.value = e.message; scan.fail(e) })
  busy.value = false
  if (!r) return
  draft.done()
  reviewOn.value = false
  const rest = src.value ? wait.value - done : 0
  const again = await confirm(`${isIn.value ? '入库' : '出库'} ${done} 支，提交成功`, rest > 0 ? `还差 ${rest} 支，单据留着，下次接着做。` : '', '继续做单', '回首页')
  if (!again) return home()
  if (src.value) back()
  else uni.redirectTo({ url: `/pages/bill/bill?type=${kind.value}` })
}

onLoad(async (q: any) => {
  kind.value = q.type
  const url = `/pages/bill/bill?type=${q.type}${q.id ? `&id=${q.id}&no=${q.no}` : ''}`
  draft = useDraft(`${q.type}:${q.id || 0}`, st, url, () => (sum.value ? { title: TITLES[kind.value], sub: q.no || st.value.supplier?.name || st.value.reason || '还没选', note: `${sum.value} 支` } : null))
  // 出库要整店库存（看每个柜有几支）；入库只用来找有同款的柜
  ;[bins.value, stock.value] = await Promise.all([loadBins(true), stockOf()])
  if (q.id) {
    const s = (await sources(kind.value, q.no)).find((x) => x.id === Number(q.id))
    if (!s) {
      draft.done()
      await confirm('这张单据已经做完或关闭了', '', '返回', '关闭')
      return back()
    }
    src.value = s
    st.value.rows = st.value.rows.filter((r) => s.lines.some((l) => l.id === r.line))
    for (const l of s.lines) if (!st.value.rows.some((r) => r.line === l.id)) newRow(l, guide(l))
  }
  ready.value = true
  if (draft.resumed) scan.wait('接着上次的扫', `已经扫了 ${sum.value} 支`)
  else if (kind.value === 'direct-out') scan.wait('先扫货位')
})
</script>
<style lang="scss" scoped>
.cur { flex: none; height: p(40); display: flex; align-items: center; gap: p(8); padding: 0 p(14); background: #fff; border-top: 1px solid $line; }
.bt { border-top: 1px solid #e6e9ee; padding-top: p(5); } .ex { margin: 0 p(-14); } .ex .row, .ex > .b { padding: 0 p(14); } .ex .ln { min-height: p(48); border-bottom: 1px solid $line; padding: p(6) p(14); } .ri { flex: 1; height: p(44); text-align: right; font-size: p(16); color: $ink; }
.op { min-height: p(50); display: flex; align-items: center; border-bottom: 1px solid $line; }
</style>
