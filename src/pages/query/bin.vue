<template>
  <p-page title="货位查询" :scan="scan" mode="货位" ph="扫描或输入柜码">
    <template v-if="cur" #top><p-info :rows="[['货位', cur.code], ['类型', binName[cur.effective_type], 'ink'], ['位置', cur.path, 'ink']]" :cnt="total" sub="支" /></template>
    <view v-if="cur" class="list">
      <p-item v-for="b in list" :key="b.id" :name="b.goods_name" :code="b.sku_name" :img="b.image" :num="b.remain_qty" :unit="b.unit" :sub="packText(b.remain_qty, b.pack_qty, b.pack_unit || '盒', b.unit)" :cols="[['占用', b.locked_qty], ['能动', free(b)]]"><view class="row"><text class="m">批次 {{ b.batch_no }} · {{ b.in_at.slice(5, 10) }} 入库{{ b.expiry_date ? ` · ${b.expiry_date} 到期` : '' }}</text><text v-if="cur.effective_type === 'care'" :class="['tag', b.care_left ? 'w' : 'g']">{{ b.care_left ? `还要养 ${b.care_left} 天` : '养好了' }}</text></view></p-item>
      <p-empty v-if="!list.length" :text="cur.effective_type === 'rent' ? '这是客人租的柜子，里面的东西不算库存' : '这个柜是空的'" />
      <view class="hint link" role="button" @tap="cur = null">看全部货位</view>
    </view>
    <view v-else class="list"><p-li v-for="b in bins" :key="b.id" :t="b.code" :l="b.path" :r="`${b.qty} 支`" @go="open(b)"><template #tag><text :class="['tag', { w: b.effective_type === 'care', g: b.effective_type === 'sale' }]">{{ binName[b.effective_type] }}</text></template></p-li><p-empty v-if="loaded && !bins.length" text="这个门店还没有货位" /></view>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import type { Batch, Bin } from '@/api/erp'
import { binByCode, binName, free, loadBins, stockOf } from '@/stores/bins'
import { useScan } from '@/utils/use-scan'
import { packText } from '@/utils/ui'

const bins = ref<Bin[]>([])
const cur = ref<Bin | null>(null)
const list = ref<Batch[]>([])
const loaded = ref(false)
const total = computed(() => list.value.reduce((n, b) => n + b.remain_qty, 0))
async function open(b: Bin) { list.value = (await stockOf({ location_id: b.id })).filter((x) => x.location_id === b.id); cur.value = b }
const scan = useScan(async (code) => {
  const b = binByCode(bins.value, code)
  if (!b) throw new Error(`本店没有货位 ${code}`)
  await open(b)
  return b.code
}, '扫柜码，看柜里有什么')
onLoad(async (q: any) => {
  bins.value = await loadBins(true)
  loaded.value = true
  const b = q.code && binByCode(bins.value, q.code)
  if (b) open(b)
})
</script>
