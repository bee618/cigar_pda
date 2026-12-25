<template>
  <p-page title="下单成功" :shop="false" :guard="async () => { next(); return false }">
    <template v-if="o" #top><p-info :rows="[['订单', `${o.desk_name || o.delivery_mode_text} · 尾号 ${o.order_no.slice(-4)}`], ['类型', o.delivery_mode_text, 'ink'], ['金额', yuan(o.payable_amount), 'ink'], ...(o.pickup_code ? [['取货码', o.pickup_code, 'ink']] : [])]" :cnt="p ? p.left : undefined" sub="要拣" /></template>
    <template v-if="p && p.left">
      <view class="sec">去这几个柜拿</view>
      <view class="card"><template v-for="i in p.items" :key="i.sku_id"><view v-for="x in i.places" :key="x.location_code" class="r row"><text class="f1"><text class="b c-blue">{{ x.location_code }}</text> {{ i.goods_name }} {{ i.sku_name }}</text><text>{{ x.qty }} 支</text></view></template></view>
      <view class="hint">拿货时照样要扫柜码和商品条码，养护柜不能拿。也可以让别人拣，订单在“拣货出库”里。</view>
    </template>
    <view v-else-if="o" class="hint">这张订单没有要扫码拣的商品。</view>
    <template #foot><view class="foot"><view class="btn lt" role="button" @tap="next">接着点单</view><view v-if="p && p.left" class="btn" role="button" @tap="toPick">去拣货</view></view></template>
  </p-page>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { erp, type PickOrder } from '@/api/erp'
import { pos, type Order } from '@/api/pos'
import { allow, PICK } from '@/stores/session'
import { yuan } from '@/utils/ui'

const o = ref<Order | null>(null)
const p = ref<PickOrder | null>(null)
onLoad(async (q: any) => {
  o.value = await pos.order(Number(q.id))
  // 有还没拣的 ERP 商品才取拣货信息
  if (allow(PICK) && (o.value.lines || []).some((l) => l.pick_left)) p.value = await erp.pick(o.value.id)
})
const next = () => uni.reLaunch({ url: '/pages/sell/desks' })
const toPick = () => uni.redirectTo({ url: `/pages/pick/pick?id=${o.value!.id}` })
</script>
<style lang="scss" scoped>.r { min-height: p(48); padding: 0 p(14); border-bottom: 1px solid $line; }</style>
