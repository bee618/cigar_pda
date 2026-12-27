<template>
  <p-page title="几张一起拣" :shop="false" :guard="leave" :scan="left ? scan : undefined" :mode="loc ? '商品' : '货位'" :ph="loc ? '扫描或输入商品条码' : '扫描或输入柜码'">
    <template v-if="orders.length" #top>
      <scroll-view scroll-x class="bs"><view class="br"><view v-for="(o, n) in orders" :key="o.id" :class="['bk', { g: !o.left }]"><text class="no">{{ n + 1 }}</text><view><view class="b ell">{{ orderLabel(o) }}</view><view class="m">{{ o.left ? `${o.picked} / ${o.picked + o.left} 支` : '拣完了' }}</view></view></view></view></scroll-view>
      <view v-if="left" class="bar two"><view :class="['s', loc ? 'd' : 'on']"><p-icon v-if="loc" n="ok" :size="20" color="#17683f" /><text>{{ loc ? loc.code : '1 扫柜码' }}</text></view><view :class="['s', { on: loc }]"><text>2 扫商品</text></view></view>
    </template>
    <view class="list">
      <view v-for="b in bins" :key="b.code">
        <p-bin :code="b.code" :zone="b.name" />
        <p-item v-for="i in b.items" :key="i.sku_id" :name="i.goods_name" :code="i.sku_name" :img="i.image" :num="i.qty" :on="loc?.code === b.code">
          <template #tag><text v-if="!i.barcode" class="tag r">没有条码，先到后台生成</text></template>
          <view class="wrap"><text v-for="x in i.to" :key="x.n" class="to">{{ x.n }} 号 {{ x.qty }} 支</text></view>
        </p-item>
      </view>
      <template v-for="(o, n) in orders" :key="o.id"><view v-if="o.others.length" class="hint">{{ n + 1 }} 号不用扫码的：{{ o.others.map((x) => `${x.goods_name} ${x.sku_name}×${x.qty}`).join('、') }}</view></template>
      <template v-if="orders.length && !left"><p-li v-for="(o, n) in orders" :key="o.id" :t="`${n + 1} 号 ${orderLabel(o)}`" :l="nextText(o)" :r="`${o.picked} 支`" @go="go(`/pages/pick/pick?id=${o.id}`)" /></template>
    </view>
    <template v-if="orders.length && !left" #foot>
      <view class="okb">全部拣完，按编号分给各张订单</view>
      <view class="foot"><view v-if="toServe.length && !settings.autoServe" class="btn" role="button" @tap="serve">标记上齐</view><view class="btn" role="button" @tap="goBack">拣下一批</view></view>
    </template>
    <template #over>
      <p-sheet v-model:show="on" :title="hit ? `${hit.goods_name} ${hit.sku_name}` : ''">
        <view class="col">
          <view class="row"><text class="m">从 {{ loc?.code }} 拿</text><text class="big">{{ total }} 支</text></view>
          <view v-for="p in parts" :key="p.id" class="row"><view class="f1"><text class="b">{{ p.n }} 号</text> <text class="m">{{ p.name }}</text></view>
            <view class="bt" role="button" :aria-label="`${p.n} 号减一`" @tap="p.qty = Math.max(0, p.qty - 1)">−</view><text class="q">{{ p.qty }}</text><view class="bt" role="button" :aria-label="`${p.n} 号加一`" @tap="p.qty = Math.min(p.max, p.qty + 1)">+</view></view>
          <text class="m">柜里不够时，把少拿的那张减掉。</text>
        </view>
        <template #foot><view :class="['btn', { dis: !total || busy }]" role="button" @tap="submit">{{ busy ? '出库中' : '拿好了，出库' }}</view></template>
      </p-sheet>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { onBackPress, onLoad } from '@dcloudio/uni-app'
import { erp, type PickItem, type PickOrder } from '@/api/erp'
import { binByCode, loadBins } from '@/stores/bins'
import { orderLabel } from '@/stores/notice'
import { speak } from '@/utils/speak'
import { settings } from '@/stores/settings'
import { nextText, wantServe } from '@/utils/serve'
import { useScan, type ScanResult } from '@/utils/use-scan'
import { back as goBack, confirm, go } from '@/utils/ui'

interface Part { id: number; n: number; name: string; qty: number; max: number }
interface Row extends PickItem { to: Array<{ n: number; qty: number }> }

const orders = ref<PickOrder[]>([])
const loc = ref<{ id: number; code: string; path: string } | null>(null)
const hit = ref<PickItem | null>(null)
const parts = ref<Part[]>([])
const on = ref(false)
const busy = ref(false)

const left = computed(() => orders.value.reduce((n, o) => n + o.left, 0))
const total = computed(() => parts.value.reduce((n, p) => n + p.qty, 0))
/** 几张订单合在一起，按货位排好：一个柜只去一次 */
const bins = computed(() => {
  const map = new Map<string, { code: string; name: string; items: Row[] }>()
  orders.value.forEach((o, n) => o.items.forEach((i) => i.places.forEach((p) => {
    if (!map.has(p.location_code)) map.set(p.location_code, { code: p.location_code, name: p.location_name, items: [] })
    const b = map.get(p.location_code)!
    let row = b.items.find((x) => x.sku_id === i.sku_id)
    if (!row) b.items.push((row = { ...i, qty: 0, to: [] }))
    row.qty += p.qty
    row.to.push({ n: n + 1, qty: p.qty })
  })))
  return [...map.values()].sort((a, b) => a.code.localeCompare(b.code))
})

const scan = useScan(async (code) => {
  if (!loc.value || binByCode(await loadBins(), code)) {
    loc.value = null
    loc.value = await erp.pickBin(orders.value.find((o) => o.left)!.id, code)
    return [`${loc.value.code} 对了，扫商品条码`, (bins.value.find((b) => b.code === loc.value!.code)?.items || []).map((i) => `${i.goods_name} ${i.sku_name} ${i.qty} 支`).join('、')]
  }
  const all = orders.value.flatMap((o, n) => o.items.filter((i) => i.barcode && i.barcode.toLowerCase() === code.toLowerCase()).map((i) => ({ o, i, n: n + 1 })))
  if (!all.length) throw new Error(`条码 ${code} 不是这几张订单里的商品`)
  const need = all.filter((x) => x.i.left > 0)
  if (!need.length) throw new Error(`${all[0].i.goods_name} ${all[0].i.sku_name} 已经拣够了`)
  // 这个柜给谁留了货就先给谁；都没留的是换柜拿，按还差的数量给
  const at = (i: PickItem) => i.places.find((p) => p.location_code === loc.value!.code)?.qty || 0
  const held = need.filter((x) => at(x.i))
  parts.value = (held.length ? held : need).map((x) => ({ id: x.o.id, n: x.n, name: orderLabel(x.o), qty: at(x.i) || x.i.left, max: x.i.left }))
  hit.value = need[0].i
  if (total.value === 1) return send()
  const text = `${hit.value.goods_name} ${hit.value.sku_name}，拿 ${total.value} 支`
  scan.wait(text)
  speak(`${text}，${parts.value.map((p) => `${p.n} 号 ${p.qty} 支`).join('，')}`, true)
  on.value = true
}, '先扫柜码', () => (on.value ? '先关掉弹窗再扫' : !orders.value.length ? '订单还没加载完' : ''))

/** 一张一张出库，中间有一张不行就停下，已经出库的不受影响 */
async function send(): Promise<ScanResult> {
  const done: string[] = []
  const data = { location_code: loc.value!.code, barcode: hit.value!.barcode }
  for (const p of parts.value.filter((x) => x.qty > 0)) {
    const at = orders.value.findIndex((o) => o.id === p.id)
    try {
      orders.value[at] = await erp.pickOut(p.id, { ...data, qty: p.qty })
      done.push(`${p.n} 号 ${p.qty} 支`)
    } catch (e: any) {
      const text = `${p.n} 号没有出库：${e.message}${done.length ? `。已经出库：${done.join('、')}` : ''}`
      await reload()
      throw new Error(text)
    }
  }
  if (!left.value && toServe.value.length) askServe()
  // 自动上齐的，标记上齐以后才算做完
  return [`${hit.value!.goods_name} ${hit.value!.sku_name} 放 ${done.join('、')}`, left.value ? `还差 ${left.value} 支` : '全部拣完', !left.value && !(toServe.value.length && settings.autoServe)]
}
/** 拣完、还没标记上齐的店内订单 */
const toServe = computed(() => orders.value.filter((o) => o.ask_serve))
async function askServe() { if (await wantServe(toServe.value)) serve() }
async function serve() {
  try {
    for (const { id } of toServe.value) orders.value[orders.value.findIndex((o) => o.id === id)] = await erp.pickServe(id)
    scan.done('已标记上齐')
  } catch (e: any) { if (await confirm('没有全部标记上齐', `${e.message}。不重试的话，可以在 iPad 上确认。`, '重试', '关闭')) serve() }
}
async function submit() {
  if (busy.value || !total.value) return
  busy.value = true
  try { scan.show(await send()) } catch (e) { scan.fail(e) }
  busy.value = false
  on.value = false
}
const reload = async () => { orders.value = await Promise.all(orders.value.map((o) => erp.pick(o.id))) }
async function leave(): Promise<boolean> {
  if (!left.value || !orders.value.some((o) => o.picked)) return true
  return confirm(`还差 ${left.value} 支没拣，先退出？`, '已经拣的会留着，下次可以接着拣，别人也能接着拣。', '退出', '接着拣')
}
let going = false
onBackPress((e: any) => {
  if (going || e.from === 'navigateBack') return false
  leave().then((yes) => { if (yes) { going = true; goBack() } })
  return true
})
onLoad(async (q: any) => { orders.value = await Promise.all(String(q.ids).split(',').map((id) => erp.pick(Number(id)))) })
</script>
<style lang="scss" scoped>
.bs { background: #fff; border-bottom: 1px solid $line; flex: none; } .br { display: flex; padding: p(8) p(10); gap: p(8); }
.bk { flex: none; max-width: p(170); display: flex; align-items: center; gap: p(8); padding: p(4) p(10) p(4) p(6); border: 1px solid $line; border-radius: p(8); font-size: p(15); &.g { background: #dff1e6; } }
.no { width: p(32); height: p(32); flex: none; border-radius: p(16); background: $blue; color: #fff; font-size: p(18); font-weight: 700; line-height: p(32); text-align: center; }
.two { display: flex; gap: p(8); } .s { flex: 1; height: p(44); border-radius: p(8); border: 1px solid $line; color: $sub; font-size: p(15); font-weight: 700; display: flex; align-items: center; justify-content: center; gap: p(6); &.on { border: 2px solid $blue; color: $blue; } &.d { background: #dff1e6; color: $green; } }
.to { font-size: p(15); font-weight: 700; color: $ink; background: #e0ebf9; border-radius: p(6); padding: p(2) p(8); }
.bt { width: p(48); height: p(44); border: 1px solid $edge; border-radius: p(8); font-size: p(24); display: flex; align-items: center; justify-content: center; &:active { background: $on; } } .q { min-width: p(44); text-align: center; font-size: p(22); font-weight: 700; }
.okb { background: $green; color: #fff; padding: p(10) p(14); font-size: p(17); font-weight: 700; flex: none; }
</style>
