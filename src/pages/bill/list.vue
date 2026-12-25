<template>
  <p-page :title="TITLES[kind]" :scan="scan" mode="单号" ph="扫描或输入单号、商品条码">
    <view class="list">
      <p-li v-for="s in list" :key="s.id" :t="s.no" :l="s.rows[1][1]" :r="`还差 ${left(s)} 支`" @go="open(s)"><template #tag><text :class="['tag', { w: got(s) }]">{{ got(s) ? '做了一部分' : '还没开始' }}</text></template></p-li>
      <p-empty v-if="loaded && !list.length" :text="kind === 'order-in' ? '没有要收货的采购订单' : kind === 'transfer-in' ? '没有在途的调拨单' : '没有要出库的调拨单'" />
    </view>
  </p-page>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { sources, TITLES, type Kind, type Source } from './kinds'
import { useScan } from '@/utils/use-scan'
import { choose, go } from '@/utils/ui'

const kind = ref<Kind>('order-in')
const list = ref<Source[]>([])
const loaded = ref(false)
const left = (s: Source) => s.lines.reduce((n, l) => n + (l.wait || 0), 0)
const got = (s: Source) => s.lines.some((l) => l.got > 0)
const open = (s: Source) => go(`/pages/bill/bill?type=${kind.value}&id=${s.id}&no=${s.no}`)
const scan = useScan(async (code) => {
  const c = code.toLowerCase()
  const byNo = list.value.find((s) => s.no.toLowerCase() === c)
  if (byNo) return void open(byNo)
  const hits = list.value.filter((s) => s.lines.some((l) => l.barcode.toLowerCase() === c || l.code.toLowerCase() === c))
  if (!hits.length) throw new Error('没有这个单号，也没有单据里有这个商品')
  if (hits.length === 1) return void open(hits[0])
  const n = await choose(hits.slice(0, 6).map((s) => `${s.no} ${s.rows[1][1]}`))
  if (n >= 0) open(hits[n])
}, '扫单号或商品条码，也可以直接点')
onLoad((q: any) => { kind.value = q.type })
onShow(async () => { list.value = await sources(kind.value); loaded.value = true })
</script>
