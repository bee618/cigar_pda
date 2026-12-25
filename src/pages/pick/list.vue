<template>
  <p-page :title="back ? '放回柜里' : '拣货出库'" :scan="scan" mode="单号" ph="扫描或输入单号">
    <template v-if="!back" #top><view class="bar"><p-seg v-model="state" :items="[{ k: 'wait', n: `待拣货 ${wait.length}` }, { k: 'picked', n: '已拣完' }]" /></view></template>
    <view class="list">
      <p-li v-for="o in shown" :key="o.id" :t="name(o)" :l="`${o.delivery_mode_text}${o.out_type_text ? ` · ${o.out_type_text}` : ''} · ${o.created_at.slice(5, 16)}`" :r="`${o.picked} / ${o.picked + o.left} 支`" @go="open(o)"><template #tag><text :class="['tag', { w: o.picked && o.left, g: !o.left }]">{{ !o.left ? '已拣完' : o.picked ? '拣货中' : '待拣' }}</text></template><text class="m">{{ o.goods }}</text></p-li>
      <p-empty v-if="loaded && !shown.length" :text="back ? '没有拣走了还能放回的订单' : '没有订单'" />
    </view>
    <view v-if="back" class="hint">顾客不要了、拿错了，要先放回原来的柜，订单才能取消或退款。已经上齐或发货的走售后。</view>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { erp, type PickOrder } from '@/api/erp'
import { useScan } from '@/utils/use-scan'
import { go } from '@/utils/ui'

const back = ref(false)
const state = ref<'wait' | 'picked'>('wait')
const wait = ref<PickOrder[]>([])
const done = ref<PickOrder[]>([])
const loaded = ref(false)
const shown = computed(() => (back.value ? [...wait.value, ...done.value].filter((o) => o.picked > 0) : state.value === 'wait' ? wait.value : done.value))
const name = (o: PickOrder) => `${o.desk_name || o.receiver_name || o.delivery_mode_text} · 尾号 ${o.order_no.slice(-4)}`
const open = (o: PickOrder) => go(`/pages/pick/pick?id=${o.id}${back.value ? '&back=1' : ''}`)
const scan = useScan((code) => {
  const o = [...wait.value, ...done.value].find((x) => x.order_no === code || (x.pickup_code && x.pickup_code === code))
  if (!o) throw new Error('没有这张要拣的订单')
  open(o)
}, '扫小票上的单号，或直接点订单')
onLoad((q: any) => { back.value = q.back === '1' })
onShow(async () => { [wait.value, done.value] = await Promise.all([erp.picks('wait'), erp.picks('picked')]); loaded.value = true })
</script>
