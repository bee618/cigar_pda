<template>
  <p-page title="订单查询" :scan="scan" mode="单号" ph="订单号、取货码、手机号" @more="more">
    <view class="list">
      <p-li v-for="o in list" :key="o.id" :t="`${o.desk_name || o.receiver_name || o.delivery_mode_text} · 尾号 ${o.order_no.slice(-4)}`" :l="`${o.delivery_mode_text} · ${o.created_at.slice(5, 16)}`" :r="yuan(o.payable_amount)" @go="open(o)"><template #tag><text :class="['tag', o.status === 3 ? '' : o.status === 2 ? 'g' : 'w']">{{ o.status === 1 ? FULFIL[o.delivery_mode]?.[o.fulfil_status] || ORDER_STATUS[1] : ORDER_STATUS[o.status] }}</text></template><text v-if="o.preview" class="m">{{ o.preview.map((p) => `${p.goods_name}×${p.qty}`).join('、') }}</text></p-li>
      <p-empty v-if="loaded && !list.length" text="没有订单" />
      <view v-if="kw" class="hint link" role="button" @tap="load('')">看全部订单</view>
    </view>
  </p-page>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { FULFIL, ORDER_STATUS, pos, type Order } from '@/api/pos'
import { useScan } from '@/utils/use-scan'
import { go, yuan } from '@/utils/ui'

const list = ref<Order[]>([])
const kw = ref('')
const loaded = ref(false)
let page = 1
let pages = 1
let busy = false
async function load(keyword: string) {
  const r = await pos.orders({ keyword, page: 1 })
  kw.value = keyword
  page = 1
  pages = r.pageInfo.totalPage
  list.value = r.items
  loaded.value = true
}
async function more() {
  if (busy || page >= pages) return
  busy = true
  try { const r = await pos.orders({ keyword: kw.value, page: page + 1 }); page++; list.value = [...list.value, ...r.items.filter((o) => !list.value.some((x) => x.id === o.id))] } finally { busy = false }
}
const open = (o: Order) => go(`/pages/query/order?id=${o.id}`)
const scan = useScan(async (code) => {
  await load(code)
  if (!list.value.length) throw new Error(`没有查到 ${code}`)
  if (list.value.length === 1) open(list.value[0])
  return `找到 ${list.value.length} 张`
}, '扫小票上的单号，或输入手机号')
onLoad(() => load(''))
</script>
