<template>
  <p-page title="售后单" :shop="false">
    <template v-if="a" #top><p-info :rows="[['类型', a.type_text], ['状态', a.status_text, 'ink']]" :cnt="a.amount ? yuan(a.amount) : undefined" :sub="a.type === 'exchange' ? '原单转抵' : '退款'" /></template>
    <template v-if="a">
      <template v-if="a.lines && a.lines.length"><view class="sec">商品</view>
        <view class="card"><view v-for="l in a.lines" :key="l.line_id" class="ln"><view class="f1">{{ l.goods_name }} {{ l.sku_name }}<text v-if="l.check_qty" class="m"> 待检查 {{ l.check_qty }}</text><text v-if="l.broken_qty" class="m c-red"> 破损 {{ l.broken_qty }}</text></view><text class="b">× {{ l.qty }}</text></view></view></template>
      <view style="height: 16rpx" />
      <view class="card">
        <p-kv k="订单" :v="`尾号 ${a.order_no.slice(-4)}`" c="c-blue" arr @go="go(`/pages/query/order?id=${a!.order_id}`)" />
        <p-kv v-if="a.new_order" :k="a.type === 'reissue' ? '补发单' : '换货单'" :v="`尾号 ${a.new_order.order_no.slice(-4)}${a.diff_amount > 0 ? `，补收 ${yuan(a.diff_amount)}` : a.diff_amount < 0 ? `，退差价 ${yuan(-a.diff_amount)}` : ''}`" c="c-blue" arr @go="go(`/pages/query/order?id=${a!.new_order!.id}`)" />
        <p-kv k="顾客" :v="a.member ? a.member.nickname || '会员' : '散客'" c="ink" />
        <p-kv k="发起" :v="`${a.source === 'member' ? '顾客申请' : a.creator_name} ${a.created_at.slice(5, 16)}`" c="ink" />
        <p-kv k="单号" :v="a.apply_no" c="ink" />
        <p-kv v-if="a.refund" k="退款" :v="`${a.refund.method_text} · ${a.refund.status_text}`" c="ink" />
        <p-kv v-if="a.handled_name" k="处理" :v="`${a.handled_name} ${(a.handled_at || '').slice(5, 16)}`" c="ink" />
      </view>
      <view class="sec">原因</view>
      <view class="card box"><text>{{ a.reason }}</text><view v-if="a.images && a.images.length" class="wrap"><image v-for="u in a.images" :key="u" :src="thumb(u)" mode="aspectFill" class="pic" @tap="look(u)" /></view></view>
      <template v-if="a.reply"><view class="sec">处理说明</view><view class="card box"><text>{{ a.reply }}</text></view></template>
      <view v-if="a.refund && a.refund.fail_reason" class="hint c-red">{{ a.refund.fail_reason }}</view>
    </template>
    <template v-if="a && a.status === 0 && allow(REFUND)" #foot><view class="foot"><view class="btn rd" role="button" @tap="rejectOn = true">拒绝</view><view class="btn" role="button" @tap="next">{{ ACTION[a.type] }}</view></view></template>
    <template #over>
      <p-sheet v-model:show="rejectOn" title="拒绝这张售后单">
        <view class="col"><view class="m">原因顾客能看到，必须填。</view><input v-model="reply" class="inp" maxlength="200" placeholder="例如：商品已拆封" /><view v-if="err" class="c-red b">{{ err }}</view></view>
        <template #foot><view class="btn lt" role="button" @tap="rejectOn = false">返回</view><view :class="['btn', { dis: busy || !reply.trim() }]" role="button" @tap="reject">拒绝</view></template>
      </p-sheet>
      <p-sheet v-model:show="okOn" :title="a ? ACTION[a.type] : ''">
        <view v-if="a" class="col">
          <view class="m">{{ a.is_cancel ? '同意后取消订单，占用的库存退回。' : AFTERSALE_TYPES.find((t) => t.k === a!.type)!.tip }}</view>
          <template v-if="paid"><view class="row"><text class="b">退款</text><text class="big c-red">{{ yuan(a.amount) }}</text></view>
            <view class="wrap"><view v-for="w in refundWays(info)" :key="w.k" :class="['opt', { on: method === w.k }]" role="button" @tap="method = w.k">{{ w.n }}</view></view></template>
          <input v-model="reply" class="inp" maxlength="200" placeholder="处理说明，顾客能看到（可以不填）" />
          <view v-if="err" class="c-red b">{{ err }}</view>
        </view>
        <template #foot><view class="btn lt" role="button" @tap="okOn = false">返回</view><view :class="['btn', { dis: busy }]" role="button" @tap="RECORDS.includes(a!.type) ? approve(null) : (pinOn = true)">确定</view></template>
      </p-sheet>
      <p-pin v-model:show="pinOn" note="售后会动库存和钱，要确认是你本人" @ok="approve" />
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { AFTERSALE_TYPES, pos, RECORDS, RETURNS, type Aftersale, type AftersaleType, type Proof, type RefundInfo } from '@/api/pos'
import { allow, REFUND } from '@/stores/session'
import { afterDone, refundWays } from '@/utils/aftersale'
import { submitBill } from '@/utils/submit'
import { thumb } from '@/utils/thumb'
import { beep, go, yuan } from '@/utils/ui'

const ACTION: Record<AftersaleType, string> = { return: '去收货', exchange: '去收货', reissue: '开补发单', refund: '同意', repair: '标记完成', other: '标记完成' }
const a = ref<Aftersale | null>(null)
const info = ref<RefundInfo | null>(null)
/** 仅退款、已付款订单的取消申请：要退钱 */
const paid = ref(false)
const method = ref('')
const reply = ref('')
const err = ref('')
const okOn = ref(false)
const rejectOn = ref(false)
const pinOn = ref(false)
const busy = ref(false)
let id = 0
const look = (u: string) => uni.previewImage({ urls: a.value!.images!, current: u })

async function next() {
  const x = a.value!
  if (RETURNS.includes(x.type)) return go(`/pages/return/receive?id=${x.id}`)
  err.value = ''
  paid.value = x.type === 'refund' && !!x.order?.paid_amount
  if (paid.value) {
    info.value = await pos.refundInfo(x.order_id)
    method.value = refundWays(info.value)[0].k
  }
  okOn.value = true
}
const fail = (e: any) => { err.value = e.message; beep('no') }
async function approve(proof: Proof | null) {
  pinOn.value = false
  if (busy.value) return
  busy.value = true
  const r = await submitBill(() => pos.aftersaleApprove(id, { reply: reply.value.trim(), ...(paid.value && method.value !== 'original' ? { method: method.value } : {}) }, proof), '售后', fail)
  busy.value = false
  if (!r) return
  okOn.value = false
  await afterDone(r.data)
}
async function reject() {
  if (busy.value || !reply.value.trim()) return
  busy.value = true
  err.value = ''
  const r = await submitBill(() => pos.aftersaleReject(id, reply.value.trim()), '售后', fail)
  busy.value = false
  if (!r) return
  rejectOn.value = false
  a.value = r.data
}
onLoad((q: any) => { id = Number(q.id) })
onShow(async () => { a.value = await pos.aftersale(id) })
</script>
<style lang="scss" scoped>.ln { display: flex; align-items: baseline; gap: p(8); padding: p(8) p(14); } .box { padding: p(10) p(14); display: flex; flex-direction: column; gap: p(8); } .pic { width: p(72); height: p(72); border-radius: p(6); background: $bg; }</style>
