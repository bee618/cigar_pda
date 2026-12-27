<template>
  <p-page :title="back ? '放回柜里' : '拣货出库'" :shop="false" :act="o && canBack && !back ? '放回' : ''" :guard="leave" :scan="active ? scan : undefined" :mode="loc ? '商品' : '货位'" :ph="loc ? '扫描或输入商品条码' : '扫描或输入柜码'" @act="turn(true)">
    <template v-if="o" #top>
      <p-info :rows="[['订单', `${o.desk_name || o.receiver_name || o.delivery_mode_text} · 尾号 ${o.order_no.slice(-4)}`], ['类型', o.delivery_mode_text + (o.out_type_text ? ` · ${o.out_type_text}` : ''), 'ink'], ...(o.remark ? [['备注', o.remark, 'ink']] : [])]" :cnt="back ? o.picked : `${o.picked}/${o.picked + o.left}`" :sub="back ? '支已拣走' : '已拣 / 要拣'" />
      <view v-if="active" class="bar two"><view :class="['s', loc ? 'd' : 'on']"><p-icon v-if="loc" n="ok" :size="20" color="#17683f" /><text>{{ loc ? loc.code : '1 扫柜码' }}</text></view><view :class="['s', { on: loc }]"><text>2 扫商品</text></view></view>
    </template>
    <view v-if="o" class="list">
      <template v-for="i in rows" :key="i.sku_id">
        <view><p-bin v-for="p in back ? i.taken : i.places" :key="p.location_code" :code="p.location_code" :zone="`${p.location_name}　${p.qty} 支`"><text v-if="!back" class="link" role="button" @tap="short(i, p)">缺货</text></p-bin></view>
        <p-item :name="i.goods_name" :code="i.sku_name" :img="i.image" :num="back ? sum(i.taken) : i.picked" :nc="!back && !i.left ? 'green' : ''" :on="here(i)" :cols="back ? [['拣走', i.picked], ['还能放回', sum(i.taken), 'red']] : [['要拣', i.qty], ['已拣', i.picked], ['还需', i.left, i.left ? 'red' : '']]">
          <template #tag><text v-if="!i.barcode" class="tag r">没有条码，先到后台生成</text><text v-else-if="!back && !i.left" class="tag g">已完成</text></template></p-item>
      </template>
      <view v-if="o.others.length" class="hint">不用扫码的：{{ o.others.map((x) => `${x.goods_name} ${x.sku_name}×${x.qty}`).join('、') }}</view>
      <view v-if="back" class="hint">要放回原来的柜。</view>
    </view>
    <template v-if="o && !active" #foot>
      <view class="okb">{{ back ? '没有要放回的了' : '全部拣完' }}<view class="m" style="color: #fff">{{ back ? '' : nextText(o) }}</view></view>
      <view class="foot"><view v-if="!back && o.ask_serve && !settings.autoServe" class="btn" role="button" @tap="serve">标记上齐</view><view class="btn" role="button" @tap="goBack">{{ back ? '返回' : '拣下一张' }}</view></view>
    </template>
    <template #over>
      <p-qty :show="!!hit" :title="hit ? `${hit.goods_name} ${hit.sku_name}` : ''" :note="`${loc?.code || ''}，${back ? '放回' : '拿'}几支？`" :qty="hit ? limit(hit) : 0" :max="hit ? limit(hit) : 0" :min="1" @update:show="hit = null" @ok="submit" />
      <p-sheet v-model:show="shortOn" :title="shortItem ? `${shortItem.goods_name} 还需 ${shortItem.left} 支` : ''">
        <view class="m">{{ places.length ? '这些销售柜也有货，直接去扫那个柜的码就行。' : '其他销售柜也没有货。请补货，或者在 iPad 上取消这个商品。' }}</view>
        <p-kv v-for="p in places" :key="p.code" :k="p.code" :v="`${p.qty} 支`" c="ink" />
        <template #foot><view class="btn" role="button" @tap="shortOn = false">知道了</view></template>
      </p-sheet>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { onBackPress, onLoad } from '@dcloudio/uni-app'
import { erp, type PickItem, type PickOrder, type PickPlace } from '@/api/erp'
import { binByCode, free, loadBins, stockOf } from '@/stores/bins'
import { settings } from '@/stores/settings'
import { nextText, wantServe } from '@/utils/serve'
import { useScan, type ScanResult } from '@/utils/use-scan'
import { back as goBack, confirm } from '@/utils/ui'

const o = ref<PickOrder | null>(null)
const back = ref(false)
const loc = ref<{ id: number; code: string; path: string } | null>(null)
const hit = ref<PickItem | null>(null)
const shortOn = ref(false)
const shortItem = ref<PickItem | null>(null)
const places = ref<Array<{ code: string; qty: number }>>([])

const sum = (l: PickPlace[]) => l.reduce((n, p) => n + p.qty, 0)
const canBack = computed(() => !!o.value?.items.some((i) => i.taken.length))
const active = computed(() => !!o.value && (back.value ? canBack.value : o.value.left > 0))
/** 没拣完的排前面 */
const rows = computed(() => (back.value ? o.value!.items.filter((i) => i.taken.length) : [...o.value!.items].sort((a, b) => Number(!a.left) - Number(!b.left))))
const at = (l: PickPlace[]) => l.find((p) => p.location_code === loc.value?.code)
const here = (i: PickItem) => !!loc.value && !!at(back.value ? i.taken : i.left ? i.places : [])
const limit = (i: PickItem) => (back.value ? at(i.taken)?.qty || 0 : i.left)

const scan = useScan(async (code) => {
  // 扫到货位编码就换柜，其余当商品条码
  if (!loc.value || binByCode(await loadBins(), code)) {
    loc.value = null
    loc.value = await erp.pickBin(o.value!.id, code)
    const names = o.value!.items.filter(here).map((i) => i.goods_name)
    return [`${loc.value.code} 对了，扫商品条码`, names.join('、')]
  }
  const i = o.value!.items.find((x) => x.barcode && x.barcode.toLowerCase() === code.toLowerCase())
  if (!i) throw new Error(`条码 ${code} 不是这张订单里的商品`)
  const n = limit(i)
  if (n <= 0) throw new Error(back.value ? `${i.goods_name} 不是从 ${loc.value.code} 拿的` : `${i.goods_name} 已经拣够了`)
  if (n > 1) {
    scan.wait(`${i.goods_name} ${back.value ? '放回' : '拿'}几支？`)
    hit.value = i
    return
  }
  return send(i, 1)
}, '先扫柜码', () => (hit.value || shortOn.value ? '先关掉弹窗再扫' : !o.value ? '订单还没加载完' : ''))

async function send(i: PickItem, qty: number): Promise<ScanResult> {
  const data = { location_code: loc.value!.code, barcode: i.barcode, qty }
  o.value = back.value ? await erp.pickBack(o.value!.id, data) : await erp.pickOut(o.value!.id, data)
  if (!back.value && o.value.ask_serve) askServe()
  // 自动上齐的，标记上齐以后才算做完
  return [`${i.goods_name} ${back.value ? '放回' : '出库'} ${qty} 支`, '', !back.value && !o.value.left && !(o.value.ask_serve && settings.autoServe)]
}
async function askServe() { if (await wantServe([o.value!])) serve() }
async function serve() {
  try {
    o.value = await erp.pickServe(o.value!.id)
    scan.done(o.value.fulfil_status === 2 ? '已上齐' : '拣的已上齐', o.value.fulfil_status === 2 ? '' : '其他商品在 iPad 上确认')
  } catch (e: any) { if (await confirm('没有标记上齐', `${e.message}。不重试的话，可以在 iPad 上确认。`, '重试', '关闭')) serve() }
}
async function submit(qty: number) {
  const i = hit.value!
  hit.value = null
  try { scan.show(await send(i, qty)) } catch (e) { scan.fail(e); o.value = await erp.pick(o.value!.id) }
}
function turn(v: boolean) { back.value = v; loc.value = null; scan.wait(v ? '先扫要放回的柜' : '先扫柜码') }
async function short(i: PickItem, p: PickPlace) {
  shortItem.value = i
  const by: Record<string, number> = {}
  const bins = await loadBins()
  for (const b of await stockOf({ spec: i.spec_code, location_type: 'sale' })) if (b.sku_id === i.sku_id && free(b) > 0) { const c = bins.find((x) => x.id === b.location_id)?.code; if (c && c !== p.location_code) by[c] = (by[c] || 0) + free(b) }
  places.value = Object.entries(by).map(([code, qty]) => ({ code, qty }))
  shortOn.value = true
}
async function leave(): Promise<boolean> {
  if (back.value || !o.value?.left || !o.value.picked) return true
  return confirm(`还差 ${o.value.left} 支没拣，先退出？`, '已经拣的会留着，下次从这里接着拣，别人也能接着拣。', '退出', '接着拣')
}
let going = false
onBackPress((e: any) => {
  if (going || e.from === 'navigateBack') return false
  leave().then((yes) => { if (yes) { going = true; goBack() } })
  return true
})
onLoad(async (q: any) => {
  o.value = await erp.pick(Number(q.id))
  if (q.back === '1') turn(true)
})
</script>
<style lang="scss" scoped>
.two { display: flex; gap: p(8); } .s { flex: 1; height: p(44); border-radius: p(8); border: 1px solid $line; color: $sub; font-size: p(15); font-weight: 700; display: flex; align-items: center; justify-content: center; gap: p(6); &.on { border: 2px solid $blue; color: $blue; } &.d { background: #dff1e6; color: $green; } }
.okb { background: $green; color: #fff; padding: p(8) p(14); font-size: p(17); font-weight: 700; flex: none; }
</style>
