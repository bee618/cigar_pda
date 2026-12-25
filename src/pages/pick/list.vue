<template>
  <p-page :title="back ? '放回柜里' : '拣货出库'" :shop="!many" :act="many ? '取消' : ''" :scan="scan" mode="单号" ph="扫描或输入单号" @act="stop">
    <template v-if="!back && !many" #top><view class="bar"><p-seg v-model="state" :items="[{ k: 'wait', n: `待拣货 ${wait.length}` }, { k: 'picked', n: '已拣完' }]" /></view></template>
    <view class="list">
      <view v-if="many" class="hint">点订单或扫单号，选好要一起拣的，最多 {{ MAX }} 张。选的顺序就是编号，拣的时候按编号分开放。</view>
      <p-li v-for="o in shown" :key="o.id" :t="name(o)" :l="`${o.delivery_mode_text}${o.out_type_text ? ` · ${o.out_type_text}` : ''} · ${o.created_at.slice(5, 16)}`" :r="`${o.picked} / ${o.picked + o.left} 支`" :on="many && ids.includes(o.id)" @go="open(o)"><template #tag><text v-if="many && ids.includes(o.id)" class="tag g">{{ ids.indexOf(o.id) + 1 }} 号</text><text v-else :class="['tag', { w: o.picked && o.left, g: !o.left }]">{{ !o.left ? '已拣完' : o.picked ? '拣货中' : '待拣' }}</text></template><text class="m">{{ o.goods }}</text></p-li>
      <p-empty v-if="loaded && !shown.length" :text="back ? '没有拣走了还能放回的订单' : '没有订单'" />
    </view>
    <view v-if="back" class="hint">顾客不要了、拿错了，要先放回原来的柜，订单才能取消或退款。已经上齐或发货的走售后。</view>
    <template v-if="!back && state === 'wait' && wait.length > 1" #foot>
      <view class="foot"><view v-if="many" :class="['btn', { dis: ids.length < 2 }]" role="button" @tap="start">开始拣{{ ids.length ? ` ${ids.length} 张` : '' }}</view><view v-else class="btn lt" role="button" @tap="many = true">几张一起拣</view></view>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onHide, onLoad, onShow } from '@dcloudio/uni-app'
import { erp, type PickOrder } from '@/api/erp'
import { notice, orderLabel, orderName } from '@/stores/notice'
import { useScan } from '@/utils/use-scan'
import { go, toast } from '@/utils/ui'

const MAX = 9
const back = ref(false)
const state = ref<'wait' | 'picked'>('wait')
const wait = ref<PickOrder[]>([])
const done = ref<PickOrder[]>([])
const loaded = ref(false)
/** 几张一起拣：选中的订单，顺序就是编号 */
const many = ref(false)
const ids = ref<number[]>([])
const shown = computed(() => (back.value ? [...wait.value, ...done.value].filter((o) => o.picked > 0) : state.value === 'wait' ? wait.value : done.value))
const name = (o: PickOrder) => `${orderName(o)} · 尾号 ${o.order_no.slice(-4)}`

function open(o: PickOrder) {
  if (!many.value) return go(`/pages/pick/pick?id=${o.id}${back.value ? '&back=1' : ''}`)
  if (ids.value.includes(o.id)) ids.value = ids.value.filter((id) => id !== o.id)
  else if (ids.value.length >= MAX) toast(`一次最多 ${MAX} 张`)
  else ids.value.push(o.id)
}
function stop() { many.value = false; ids.value = [] }
function start() {
  if (ids.value.length < 2) return
  const url = `/pages/pick/batch?ids=${ids.value.join(',')}`
  stop()
  go(url)
}
const scan = useScan((code) => {
  const o = (many.value ? wait.value : [...wait.value, ...done.value]).find((x) => x.order_no === code || (x.pickup_code && x.pickup_code === code))
  if (!o) throw new Error('没有这张要拣的订单')
  if (many.value && ids.value.includes(o.id)) return `已经选了，是 ${ids.value.indexOf(o.id) + 1} 号`
  open(o)
  if (many.value) return `${orderLabel(o)} 是 ${ids.value.length} 号`
}, '扫小票上的单号，或直接点订单')

async function load() {
  [wait.value, done.value] = await Promise.all([erp.picks('wait'), erp.picks('picked')])
  ids.value = ids.value.filter((id) => wait.value.some((o) => o.id === id))
  loaded.value = true
}
let here = false
onLoad((q: any) => { back.value = q.back === '1' })
onShow(() => { here = true; load() })
onHide(() => { here = false })
watch(() => notice.tick, () => { if (here) load() })
</script>
