<template>
  <p-page title="售后入库" :scan="scan" mode="单号" ph="订单号、售后单号、手机号">
    <view class="list">
      <p-li v-for="a in list" :key="a.id" :t="`${a.type_text} · 尾号 ${a.order_no.slice(-4)}`" :l="`${a.source === 'member' ? '顾客申请' : a.creator_name} · ${a.created_at.slice(5, 16)}`" :r="yuan(a.amount)" @go="go(`/pages/return/receive?id=${a.id}`)"><template #tag><text class="tag w">等收货</text></template><text class="m">{{ (a.lines || []).map((l) => `${l.goods_name}×${l.qty}`).join('、') }}</text><text class="m">{{ a.reason }}</text></p-li>
      <p-empty v-if="loaded && !list.length" text="没有等收货的售后单" />
    </view>
    <view class="hint">顾客直接把货拿来退的，扫小票上的单号就能退。</view>
  </p-page>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { pos, RETURNS, type Aftersale } from '@/api/pos'
import { useScan } from '@/utils/use-scan'
import { choose, go, yuan } from '@/utils/ui'

const list = ref<Aftersale[]>([])
const loaded = ref(false)
const scan = useScan(async (code) => {
  const c = code.toLowerCase()
  const a = list.value.find((x) => [x.order_no, x.apply_no].some((n) => n.toLowerCase() === c))
  if (a) {
    go(`/pages/return/receive?id=${a.id}`)
    return
  }
  // 上齐、取走、送达以后才能退货，没上齐的在 iPad 上取消
  const found = (await pos.orders({ keyword: code, page: 1 })).items
  const orders = found.filter((o) => o.fulfil_status === 2 && o.status !== 3)
  if (!orders.length) throw new Error(found.length ? '订单还没上齐或已经取消，不能退货' : `没有查到 ${code}`)
  const n = orders.length > 1 ? await choose(orders.slice(0, 6).map((o) => `尾号 ${o.order_no.slice(-4)} ${o.created_at.slice(5, 16)} ${yuan(o.payable_amount)}`)) : 0
  if (n >= 0) go(`/pages/return/receive?order=${orders[n].id}`)
}, '扫小票上的单号，或直接点')
onShow(async () => {
  list.value = (await pos.aftersales()).items.filter((a) => RETURNS.includes(a.type) && !a.is_cancel)
  loaded.value = true
})
</script>
