<template>
  <p-page title="售后" :scan="scan" mode="单号" ph="订单号、售后单号、手机号" @more="more">
    <template #top><view class="bar"><p-seg v-model="status" :items="tabs" /></view></template>
    <view class="list">
      <p-li v-for="a in list" :key="a.id" :t="`${a.type_text} · 尾号 ${a.order_no.slice(-4)}`" :l="`${a.source === 'member' ? '顾客申请' : a.creator_name} · ${a.created_at.slice(5, 16)}`" :r="a.amount ? yuan(a.amount) : ''" @go="open(a)"><template #tag><text :class="['tag', a.status === 0 ? 'w' : a.status === 1 ? 'g' : '']">{{ a.status_text }}</text></template><text v-if="a.lines && a.lines.length" class="m">{{ a.lines.map((l) => `${l.goods_name}×${l.qty}`).join('、') }}</text><text class="m">{{ a.reason }}</text></p-li>
      <p-empty v-if="loaded && !list.length" :text="status ? '没有售后单' : '没有待处理的售后单'" />
    </view>
    <view class="hint">新的售后：扫小票上的单号，或在“订单查询”里打开订单点“售后”。</view>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { pos, type Aftersale } from '@/api/pos'
import { canAftersale } from '@/utils/aftersale'
import { useScan } from '@/utils/use-scan'
import { choose, go, yuan } from '@/utils/ui'

const list = ref<Aftersale[]>([])
const status = ref(0)
const pending = ref(0)
const loaded = ref(false)
const tabs = computed(() => [{ k: 0, n: `待处理${pending.value ? ` ${pending.value}` : ''}` }, { k: 1, n: '已完成' }, { k: 2, n: '已拒绝' }])
let page = 1
let pages = 1
let busy = false
async function load() {
  const at = status.value
  const r = await pos.aftersales({ status: at, page: 1 })
  if (at !== status.value) return
  page = 1
  pages = r.pageInfo.totalPage
  list.value = r.items
  pending.value = r.extra.pending
  loaded.value = true
}
async function more() {
  if (busy || page >= pages) return
  busy = true
  const at = status.value
  try {
    const r = await pos.aftersales({ status: at, page: page + 1 })
    if (at !== status.value) return
    page++
    list.value = [...list.value, ...r.items.filter((a) => !list.value.some((x) => x.id === a.id))]
  } finally { busy = false }
}
const open = (a: Aftersale) => go(`/pages/return/detail?id=${a.id}`)
const scan = useScan(async (code) => {
  const c = code.toLowerCase()
  // 有待处理的先处理完，才能再建新的
  const waits = (await pos.aftersales({ status: 0, keyword: code })).items
  const a = waits.find((x) => [x.order_no, x.apply_no].some((n) => n.toLowerCase() === c))
  if (a) {
    open(a)
    return
  }
  const found = (await pos.orders({ keyword: code, page: 1 })).items
  const orders = found.filter(canAftersale)
  if (!orders.length) throw new Error(found.length ? '订单还没上齐或已经取消，不能售后' : `没有查到 ${code}`)
  const n = orders.length > 1 ? await choose(orders.slice(0, 6).map((o) => `尾号 ${o.order_no.slice(-4)} ${o.created_at.slice(5, 16)} ${yuan(o.payable_amount)}`)) : 0
  if (n < 0) return
  const o = orders[n]
  go(o.pending_aftersale ? `/pages/return/detail?id=${o.pending_aftersale.id}` : `/pages/return/new?order=${o.id}`)
}, '扫小票上的单号，或直接点')
watch(status, () => { list.value = []; loaded.value = false; load() })
onShow(load)
</script>
