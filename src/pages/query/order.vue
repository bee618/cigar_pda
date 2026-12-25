<template>
  <p-page title="订单详情" :shop="false">
    <template v-if="o" #top><p-info :rows="[['订单', o.order_no], ['类型', `${o.desk_name || ''} ${o.delivery_mode_text}${o.out_type !== 'normal' ? ` · ${o.out_type_text}` : ''}`.trim(), 'ink'], ['状态', o.status === 1 ? `${FULFIL[o.delivery_mode]?.[o.fulfil_status] || ORDER_STATUS[1]} · ${PAY_STATUS[o.pay_status]}` : ORDER_STATUS[o.status], 'ink']]" /></template>
    <template v-if="o">
      <view class="sec">商品</view>
      <view class="card"><view v-for="l in o.lines" :key="l.id" class="ln"><view class="f1">{{ l.goods_name }} {{ l.sku_name }}<text v-if="l.pick_left" class="m c-amber"> 还差 {{ l.pick_left }} 支没拣</text><text v-if="l.returned_qty" class="m"> 已退 {{ l.returned_qty }}</text></view><text class="m">× {{ l.qty }}</text><text class="b">{{ yuan(l.amount) }}</text></view></view>
      <view style="height: 16rpx" />
      <view class="card"><p-kv k="合计" :v="yuan(o.payable_amount)" c="ink" /><p-kv v-if="o.pickup_code" k="取货码" :v="o.pickup_code" c="ink" /><p-kv v-if="o.receiver_name" k="收货人" :v="`${o.receiver_name} ${o.receiver_phone}`" c="ink" /><p-kv v-if="o.express_no" k="快递" :v="`${o.express_company} ${o.express_no}`" c="ink" /><p-kv v-if="o.remark" k="备注" :v="o.remark" c="ink" /><p-kv v-if="o.staff_remark" k="原因" :v="o.staff_remark" c="ink" /></view>
      <template v-if="o.logs && o.logs.length"><view class="sec">记录</view><view class="card"><view v-for="l in o.logs" :key="l.id" class="ln"><text class="f1">{{ l.content }}</text><text class="m">{{ l.created_at.slice(5, 16) }}</text></view></view></template>
      <view class="hint">收款、退款、换货请在 iPad 上做；退货可以用“售后入库”。</view>
    </template>
    <template v-if="o && left && o.status < 2 && allow(PICK)" #foot><view class="foot"><view class="btn" role="button" @tap="go(`/pages/pick/pick?id=${o.id}`)">去拣货（{{ left }} 支）</view></view></template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { FULFIL, ORDER_STATUS, PAY_STATUS, pos, type Order } from '@/api/pos'
import { allow, PICK } from '@/stores/session'
import { go, yuan } from '@/utils/ui'

const o = ref<Order | null>(null)
let id = 0
const left = computed(() => (o.value?.lines || []).reduce((n, l) => n + (l.pick_left || 0), 0))
onLoad((q: any) => { id = Number(q.id) })
onShow(async () => { o.value = await pos.order(id) })
</script>
<style lang="scss" scoped>.ln { display: flex; align-items: baseline; gap: p(8); padding: p(8) p(14); }</style>
