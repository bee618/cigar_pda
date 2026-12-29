<template>
  <p-page :title="ripe ? '养护转销售' : '货位移动'" act="提交" :act-dis="!sum" :scan="scan" mode="扫码" ph="扫描或输入货位、商品" @act="submit">
    <template v-if="!ripe" #top><p-info :rows="[['从哪个柜', from ? `${from.code} · ${binName[from.effective_type]}` : '先扫来源柜'], ['已移动', `${sum} 支`, 'ink']]" /></template>
    <view class="list">
      <template v-for="g in groups" :key="g.id">
        <p-bin :code="g.bin ? `放到 ${g.bin.code}` : '还没选目标柜'" :zone="g.bin ? binName[g.bin.effective_type] : '扫完商品，再扫要放的柜'"><text class="link" role="button" @tap="picking = g.id">{{ g.bin ? '改' : '选柜' }}</text></p-bin>
        <p-item v-for="r in g.rows" :key="r.k" :name="r.batch.goods_name" :code="r.batch.sku_name" :img="r.batch.image" :num="r.qty" :unit="r.batch.unit" :sub="packText(r.qty, r.batch.pack_qty, r.batch.pack_unit || '盒', r.batch.unit)" :on="r.k === last" edit :cols="[['从', codeOf(r.batch.location_id)], ['批次', r.batch.batch_no]]" @qty="row = r">
          <view v-if="early(r)" class="c-red b">还要养 {{ r.batch.care_left }} 天，提前拿出来要写原因</view>
        </p-item>
      </template>
      <template v-if="todo.length"><view class="sec">{{ ripe ? '已经养好，可以转的' : `${from!.code} 里的商品` }}</view>
        <p-item v-for="t in todo" :key="t.b.sku_id" :name="t.b.goods_name" :code="t.b.sku_name" :img="t.b.image" :num="t.n" :unit="t.b.unit" nc="ink" :cols="ripe ? [['在', t.at]] : undefined"><view class="row"><text class="m">{{ t.b.barcode || '没有条码' }}</text><view class="link" role="button" @tap="all(t.b.sku_id, t.b.goods_name)">全部{{ ripe ? '转' : '移走' }}</view></view></p-item></template>
      <p-empty v-if="ready && !st.rows.length && !todo.length" :text="ripe ? '没有养好的雪茄' : from ? '这个柜里没有能移动的商品' : '先扫来源柜的柜码'" />
    </view>
    <template #over>
      <p-qty :show="!!row" :title="row?.batch.goods_name" :note="row ? `批次 ${row.batch.batch_no}` : ''" :qty="row?.qty || 0" :pack="row?.batch.pack_qty" :pack-unit="row?.batch.pack_unit || '盒'" :unit="row?.batch.unit" :max="row ? free(row.batch) - used(row.batch.id) + row.qty : 0" :min="1" del="不移了" @update:show="row = null" @ok="(q: number) => { row!.qty = q; row = null }" @del="drop" />
      <p-binpick :show="picking !== null" :bins="bins" :types="ripe ? ['sale'] : undefined" @update:show="picking = null" @pick="(b: Bin) => aim(b, picking!)" />
      <p-sheet v-model:show="whyOn" title="还没养好就拿出来"><view class="col"><text class="m">这些雪茄还没养够天数，请写原因，会记在移动单上。</text><input v-model="why" class="inp" maxlength="100" placeholder="原因（必填）" /></view><template #foot><view :class="['btn', { dis: !why.trim() }]" role="button" @tap="why.trim() && send()">提交</view></template></p-sheet>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { erp, type Batch, type Bin } from '@/api/erp'
import { stockBin, binName, free, loadBins, mergeReceived, stockOf, unripeBin } from '@/stores/bins'
import { useDraft } from '@/stores/drafts'
import { can } from '@/stores/session'
import { settings } from '@/stores/settings'
import { useScan } from '@/utils/use-scan'
import { submitBill } from '@/utils/submit'
import { choose, confirm, home, packText, toast } from '@/utils/ui'

interface Row { k: number; batch: Batch; qty: number; to: number }
const ripe = ref(false)
const bins = ref<Bin[]>([])
const stock = ref<Batch[]>([])
const from = ref<Bin | null>(null)
const ready = ref(false)
const last = ref(0)
const st = ref({ rows: [] as Row[], seq: 0 })
let draft: { resumed: boolean; done: () => void }

const sum = computed(() => st.value.rows.reduce((n, r) => n + r.qty, 0))
const bin = (id: number) => bins.value.find((b) => b.id === id)
const codeOf = (id: number) => bin(id)?.code || ''
const used = (id: number) => st.value.rows.reduce((n, r) => n + (r.batch.id === id ? r.qty : 0), 0)
const groups = computed(() => {
  const by = new Map<number, Row[]>()
  for (const r of st.value.rows) by.set(r.to, [...(by.get(r.to) || []), r])
  return [...by].sort((a, b) => a[0] - b[0]).map(([id, rows]) => ({ id, rows, bin: bin(id) }))
})
/** 能拿的批次，先进先出。养护转销售只拿养好的 */
const source = computed(() => stock.value.filter((b) => free(b) > 0 && (ripe.value ? bin(b.location_id)?.effective_type === 'care' && b.care_left === 0 : b.location_id === from.value?.id)).sort((a, b) => a.in_at.localeCompare(b.in_at)))
const todo = computed(() => {
  const by = new Map<number, { b: Batch; n: number; at: string }>()
  for (const b of source.value) {
    const n = free(b) - used(b.id)
    if (n <= 0) continue
    const t = by.get(b.sku_id)
    const code = codeOf(b.location_id)
    if (!t) by.set(b.sku_id, { b, n, at: code })
    else { t.n += n; if (!t.at.split('、').includes(code)) t.at += `、${code}` }
  }
  return [...by.values()]
})
/** 没养好就离开收货区、养护柜 */
const early = (r: Row) => r.batch.care_left > 0 && !!bin(r.to) && !unripeBin(bin(r.to))

const scan = useScan(async (code) => {
  const b = stockBin(bins.value, code)
  if (b) {
    const open = st.value.rows.some((r) => !r.to)
    if (ripe.value || open) {
      if (!open) throw new Error('先扫商品，再扫要放的柜')
      aim(b, 0)
      return [`放到 ${b.code}`, ripe.value ? '接着扫商品，或者提交' : `接着扫 ${from.value!.code} 的商品，或者提交`]
    }
    from.value = b
    return [`来源柜 ${b.code}`, '扫要移动的商品']
  }
  if (!ripe.value && !from.value) throw new Error('先扫来源柜的柜码')
  const c = code.toLowerCase()
  const hits = source.value.filter((x) => x.barcode.toLowerCase() === c || x.sku_code.toLowerCase() === c)
  if (!hits.length) {
    if (!ripe.value) throw new Error(`${from.value!.code} 里没有 ${code}`)
    const wait = stock.value.filter((x) => x.care_left > 0 && (x.barcode.toLowerCase() === c || x.sku_code.toLowerCase() === c))
    throw new Error(wait.length ? `${wait[0].goods_name} 还没养好，还要 ${Math.min(...wait.map((x) => x.care_left))} 天` : `养好的雪茄里没有 ${code}`)
  }
  const kinds = [...new Map(hits.map((h) => [h.sku_id, h])).values()]
  const n = kinds.length > 1 ? await choose(kinds.map((k) => `${k.goods_name} ${k.sku_name}`)) : 0
  if (n < 0) return
  const k = kinds[n]
  const add = settings.step === 'pack' && k.pack_qty > 1 ? k.pack_qty : 1
  put(k.sku_id, add, k.goods_name)
  return [`${k.goods_name} +${add}`, '接着扫商品，扫完再扫要放的柜']
}, '扫商品条码', () => (row.value || picking.value !== null || whyOn.value ? '先关掉弹窗再扫' : !ready.value ? '还没加载完' : ''))

/** 按先进先出从批次里拿 n 支，放进还没选目标柜的一组 */
function put(skuId: number, n: number, name: string) {
  const list = source.value.filter((b) => b.sku_id === skuId)
  const rest = list.reduce((x, b) => x + free(b) - used(b.id), 0)
  if (n > rest) throw new Error(rest ? `${name} 只剩 ${rest} 支可以移动` : `${name} 已经全部扫完`)
  for (const b of list) {
    const take = Math.min(n, free(b) - used(b.id))
    if (take <= 0) continue
    let r = st.value.rows.find((x) => x.batch.id === b.id && !x.to)
    if (!r) { st.value.rows.push({ k: ++st.value.seq, batch: b, qty: 0, to: 0 }); r = st.value.rows[st.value.rows.length - 1] }
    r.qty += take
    last.value = r.k
    n -= take
    if (!n) break
  }
}
function all(skuId: number, name: string) {
  const n = todo.value.find((t) => t.b.sku_id === skuId)!.n
  put(skuId, n, name)
  scan.ok(`${name} +${n}`, '扫完再扫要放的柜')
}

const row = ref<Row | null>(null)
const picking = ref<number | null>(null)
function drop() { const k = row.value!.k; row.value = null; st.value.rows = st.value.rows.filter((r) => r.k !== k) }
/** 目标柜是 old 的都改放到 b */
function aim(b: Bin, old: number) {
  const list = st.value.rows.filter((r) => r.to === old)
  const err = ripe.value && b.effective_type !== 'sale' ? `${b.code} 是${binName[b.effective_type]}，要放销售柜`
    : list.some((r) => r.batch.location_id === b.id) ? `商品就在 ${b.code}，请扫另一个柜`
      : !unripeBin(b) && list.some((r) => r.batch.care_left > 0) && !can('erp.stock.shift.force') ? '还没养好，只能放养护柜（你没有提前拿出来的权限）' : ''
  if (err) {
    if (picking.value === null) throw new Error(err)
    return toast(err)
  }
  for (const r of list) {
    const same = st.value.rows.find((x) => x !== r && x.batch.id === r.batch.id && x.to === b.id)
    if (same) { same.qty += r.qty; st.value.rows = st.value.rows.filter((x) => x.k !== r.k) } else r.to = b.id
  }
  picking.value = null
}

const whyOn = ref(false)
const why = ref('')
let busy = false
async function submit() {
  if (st.value.rows.some((r) => !r.to)) return scan.no('还有商品没选目标柜', '扫要放的柜')
  if (st.value.rows.some(early)) { whyOn.value = true; return }
  if (await confirm(`${ripe.value ? '转销售' : '移动'} ${sum.value} 支？`, '提交后马上改库存。', '提交')) send()
}
async function send() {
  if (busy) return
  busy = true
  whyOn.value = false
  const n = sum.value
  const r = await submitBill(() => erp.shift(st.value.rows.map((x) => ({ batch_id: x.batch.id, to_location_id: x.to, qty: x.qty, remark: early(x) ? why.value.trim() : '' }))), '库存移动', scan.fail)
  busy = false
  if (!r) return
  draft.done()
  const subs = [...new Set(r.data.items.filter((i) => i.root_no).map((i) => i.batch_no))]
  if (!(await confirm(`已移动 ${n} 支`, subs.length ? `子批次号：${subs.join('、')}` : '', '继续做单', '回首页'))) return home()
  uni.redirectTo({ url: `/pages/stock/move${ripe.value ? '?ripe=1' : ''}` })
}

onLoad(async (q: any) => {
  ripe.value = q.ripe === '1'
  draft = useDraft(ripe.value ? 'mature' : 'move', st, `/pages/stock/move${ripe.value ? '?ripe=1' : ''}`, () => (st.value.rows.length ? { title: ripe.value ? '养护转销售' : '货位移动', sub: st.value.rows[0].batch.goods_name, note: `${sum.value} 支` } : null))
  const [allBins, batches] = await Promise.all([loadBins(true), stockOf()])
  bins.value = allBins
  stock.value = mergeReceived(batches)
  // 草稿里的批次换成现在的；已经没有的去掉，数量超过现有的减到现有
  const kept: Row[] = []
  for (const r of st.value.rows) {
    const b = stock.value.find((x) => x.id === r.batch.id)
    const rest = b ? free(b) - kept.reduce((n, x) => n + (x.batch.id === b.id ? x.qty : 0), 0) : 0
    if (b && rest > 0) kept.push({ ...r, batch: b, qty: Math.min(r.qty, rest) })
  }
  st.value.rows = kept
  if (!ripe.value && st.value.rows.length) from.value = bin(st.value.rows[st.value.rows.length - 1].batch.location_id) || null
  ready.value = true
  if (draft.resumed) scan.wait('接着上次的扫', `已经扫了 ${sum.value} 支`)
  else if (!ripe.value) scan.wait('先扫来源柜的柜码')
})
</script>
