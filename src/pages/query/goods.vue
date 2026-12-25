<template>
  <p-page title="库存查询" :scan="scan" mode="商品" ph="扫条码，或输入名称">
    <view class="list">
      <p-item v-for="g in list" :key="g.sku_id" :name="g.goods_name" :code="`${g.sku_name} · ${g.barcode || g.sku_code}`" :img="g.image" :num="g.sellable_qty" :unit="g.unit" sub="可售" :cols="[['实际', g.qty], ['养护', g.care_qty], ['占用', g.locked_qty], ['在途', g.transit_qty]]">
        <view v-if="can('erp.stock.location')" class="link" role="button" @tap="toggle(g)">{{ at === g.sku_id ? '收起' : '在哪些柜' }}</view>
        <template v-if="at === g.sku_id"><view v-for="p in places" :key="p.id" class="row pl" role="button" @tap="go(`/pages/query/bin?code=${encodeURIComponent(p.code)}`)"><text class="b c-blue">{{ p.code }}</text><text class="m f1">{{ p.name }}{{ p.wait ? ` · ${p.wait} 支没养好` : '' }}</text><text>{{ p.qty }} {{ g.unit }}</text></view><view v-if="!places.length" class="m">没有库存</view></template>
      </p-item>
      <p-empty v-if="done && !list.length" text="没有找到，可能本店没进过这个商品" />
    </view>
  </p-page>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { erp } from '@/api/erp'
import { binName, loadBins, stockOf } from '@/stores/bins'
import { can } from '@/stores/session'
import { useScan } from '@/utils/use-scan'
import { go } from '@/utils/ui'

interface Stock { sku_id: number; goods_name: string; sku_name: string; sku_code: string; barcode: string; image: string; unit: string; qty: number; care_qty: number; locked_qty: number; sellable_qty: number; transit_qty: number }
const list = ref<Stock[]>([])
const done = ref(false)
const at = ref(0)
const places = ref<Array<{ id: number; code: string; name: string; qty: number; wait: number }>>([])
const scan = useScan(async (code) => {
  at.value = 0
  // 先当条码查，再当规格编码、名称查
  for (const k of ['barcode', 'spec', 'keyword']) {
    list.value = await erp.status({ [k]: code })
    if (list.value.length) break
  }
  done.value = true
  if (!list.value.length) throw new Error(`没有查到 ${code}`)
  if (list.value.length === 1 && can('erp.stock.location')) await toggle(list.value[0])
  return list.value.length === 1 ? [list.value[0].goods_name, `可售 ${list.value[0].sellable_qty} ${list.value[0].unit}`] : `找到 ${list.value.length} 个规格`
}, '扫商品条码，或输入名称')
async function toggle(g: Stock) {
  if (at.value === g.sku_id) { at.value = 0; return }
  const by = new Map<number, { id: number; code: string; name: string; qty: number; wait: number }>()
  const [bins, stock] = await Promise.all([loadBins(), stockOf({ spec: g.sku_code })])
  for (const b of stock) {
    if (b.sku_id !== g.sku_id) continue
    const bin = bins.find((x) => x.id === b.location_id)
    const p = by.get(b.location_id) || { id: b.location_id, code: bin?.code || b.location_name, name: bin ? binName[bin.effective_type] : '货位已停用', qty: 0, wait: 0 }
    p.qty += b.remain_qty
    if (b.care_left > 0) p.wait += b.remain_qty
    by.set(b.location_id, p)
  }
  places.value = [...by.values()]
  at.value = g.sku_id
}
</script>
<style lang="scss" scoped>.pl { min-height: p(44); border-top: 1px solid $line; }</style>
