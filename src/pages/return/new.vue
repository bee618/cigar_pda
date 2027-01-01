<template>
  <p-page title="售后" :shop="false">
    <template v-if="o" #top><p-info :rows="[['订单', `${o.desk_name || o.receiver_name || o.delivery_mode_text} · 尾号 ${o.order_no.slice(-4)}`], ['付款', info ? `${PAY_STATUS[o.pay_status]}，最多可退 ${yuan(info.refundable)}` : PAY_STATUS[o.pay_status], 'ink']]" /></template>
    <template v-if="o">
      <view class="sec">售后类型</view>
      <view class="card box">
        <view class="wrap"><view v-for="t in types" :key="t.k" :class="['opt', { on: type === t.k }]" role="button" @tap="setType(t.k)">{{ t.n }}</view></view>
        <view class="m">{{ types.find((t) => t.k === type)?.tip }}</view>
        <view v-if="goods && !info" class="m c-red">订单还没付款：不用退钱，从账单里扣掉退回的商品。</view>
      </view>
      <template v-if="goods"><view class="sec">{{ type === 'return' ? '要退的货' : '换下来的货' }}</view>
        <view class="card box"><p-seg v-model="here" :items="[{ k: 1, n: '在手上，现在收' }, { k: 0, n: '还没拿到，先登记' }]" /><view class="m">{{ here ? '下一步扫退回来的商品。' : '登记后在“售后”的待处理里，拿到货再收。' }}</view></view></template>
      <template v-if="!goods || !here">
        <template v-if="type !== 'refund'">
          <view class="sec">{{ goods ? '退回哪些' : type === 'reissue' ? '补发哪些' : '涉及哪些（可以不选）' }}</view>
          <view class="list" style="padding: 0"><p-item v-for="l in lines" :key="l.id" :name="l.name" :code="l.spec" :img="l.image" :num="l.pick" :nc="l.pick ? 'green' : 'ink'" :sub="`最多 ${max(l)}`" edit @qty="edit = l" /><p-empty v-if="!lines.length" text="没有能选的商品" /></view>
        </template>
        <template v-if="money"><view class="sec">{{ type === 'exchange' ? '原单转抵' : '退款' }}金额（元），最多 {{ yuan(info!.refundable) }}</view>
          <view class="card box"><input v-model="cash" class="inp" type="digit" placeholder="0.00" /></view></template>
        <view class="sec">原因（顾客能看到）</view>
        <view class="card box"><view class="wrap"><view v-for="r in AFTERSALE_REASONS" :key="r" :class="['opt', { on: reason === r }]" role="button" @tap="reason = r">{{ r }}</view></view><input v-model="reason" class="inp" maxlength="200" placeholder="或者自己填" /></view>
        <template v-if="!goods"><view class="sec">什么时候处理</view>
          <view class="card box"><p-seg v-model="now" :items="[{ k: 1, n: NOW[type] || '已经处理好' }, { k: 0, n: '先登记，以后处理' }]" />
            <view v-if="now && money" class="wrap"><view v-for="w in refundWays(info)" :key="w.k" :class="['opt', { on: method === w.k }]" role="button" @tap="method = w.k">{{ w.n }}</view></view></view></template>
      </template>
      <view style="height: 24rpx" />
    </template>
    <template v-if="o" #foot><view class="foot"><view :class="['btn', { dis: busy }]" role="button" @tap="next">{{ goods && here ? '下一步' : goods || !now ? '登记' : '提交' }}</view></view></template>
    <template #over>
      <p-qty :show="!!edit" :title="edit?.name" :qty="edit?.pick || 0" :max="edit ? max(edit) : 0" unit="件" @update:show="edit = null" @ok="setQty" />
      <p-pin v-model:show="pinOn" note="售后会动库存和钱，要确认是你本人" @ok="submit" />
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { AFTERSALE_REASONS, AFTERSALE_TYPES, PAY_STATUS, pos, RETURNS, type AftersaleType, type Order, type Proof, type RefundInfo } from '@/api/pos'
import { afterDone, openLeft, refundWays } from '@/utils/aftersale'
import { HttpError } from '@/utils/http'
import { submitBill } from '@/utils/submit'
import { back, beep, toast, yuan } from '@/utils/ui'

interface Line { id: number; name: string; spec: string; image: string; qty: number; left: number; amount: number; pick: number }
const NOW: Partial<Record<AftersaleType, string>> = { reissue: '马上开补发单', refund: '马上退款' }

const o = ref<Order | null>(null)
/** 没付款的订单是 null：不用退钱 */
const info = ref<RefundInfo | null>(null)
const all = ref<Line[]>([])
const type = ref<AftersaleType>('return')
/** 退货、换货：货在不在手上 */
const here = ref(1)
const now = ref(1)
const cash = ref('')
const reason = ref('')
const method = ref('')
const edit = ref<Line | null>(null)
const pinOn = ref(false)
const busy = ref(false)

/** 没付款的不能退款；付了但已经没钱可退的，只能补发、维修、其他 */
const types = computed(() => AFTERSALE_TYPES.filter((t) => (t.k === 'refund' ? !!info.value?.refundable : !RETURNS.includes(t.k) || ((!info.value || info.value.refundable > 0) && all.value.some((l) => l.left > 0)))))
const goods = computed(() => RETURNS.includes(type.value))
const money = computed(() => !!info.value && (goods.value || type.value === 'refund'))
const max = (l: Line) => (goods.value ? l.left : l.qty)
const lines = computed(() => all.value.filter((l) => max(l) > 0))

/** 和后台同一算法：剩下的全退 = 剩余可退金额，部分退按商品实付折算 */
function suggest() {
  if (!money.value) return
  const most = info.value!.refundable
  const n = type.value === 'refund' || lines.value.every((l) => l.pick >= l.left) ? most : Math.min(most, lines.value.reduce((s, l) => s + Math.floor((l.amount * l.pick) / l.qty), 0))
  cash.value = (n / 100).toFixed(2)
}
function setType(t: AftersaleType) {
  type.value = t
  all.value.forEach((l) => { l.pick = goods.value ? l.left : 0 })
  suggest()
}
function setQty(n: number) { edit.value!.pick = n; edit.value = null; suggest() }

function next() {
  if (busy.value) return
  if (goods.value && here.value) return uni.redirectTo({ url: `/pages/return/receive?order=${o.value!.id}&type=${type.value}` })
  const bad = (goods.value || type.value === 'reissue') && !lines.value.some((l) => l.pick) ? '先选商品和数量'
    : money.value && !(amount() > 0 && amount() <= info.value!.refundable) ? `金额要在 0.01 到 ${(info.value!.refundable / 100).toFixed(2)} 之间`
      : !reason.value.trim() ? '还没填原因' : ''
  if (bad) { beep('no'); return toast(bad) }
  if (!goods.value && now.value) pinOn.value = true
  else submit(null)
}
const amount = () => Math.round(Number(cash.value) * 100)
async function submit(proof: Proof | null) {
  pinOn.value = false
  if (busy.value) return
  busy.value = true
  const picked = type.value === 'refund' ? [] : lines.value.filter((l) => l.pick).map((l) => ({ line_id: l.id, qty: l.pick }))
  let why = ''
  const r = await submitBill(() => pos.aftersaleCreate(o.value!.id, {
    type: type.value, reason: reason.value.trim(), lines: picked,
    ...(money.value ? { amount: amount() } : {}), ...(proof && money.value && method.value !== 'original' ? { method: method.value } : {}),
  }, proof), '售后', (e) => { beep('no'); toast(e.message); why = e instanceof HttpError && e.net ? '' : e.message })
  busy.value = false
  if (!r) return why && proof ? openLeft(o.value!.id, why) : undefined
  if (proof) return afterDone(r.data)
  toast('已登记')
  back()
}

onLoad(async (q: any) => {
  const order = await pos.order(Number(q.order))
  if (order.pending_aftersale) return uni.redirectTo({ url: `/pages/return/detail?id=${order.pending_aftersale.id}` })
  info.value = order.pay_status ? await pos.refundInfo(order.id) : null
  method.value = refundWays(info.value)[0].k
  all.value = (order.lines || []).map((l) => ({ id: l.id, name: l.goods_name, spec: [l.sku_name, l.options_text].filter(Boolean).join(' · '), image: l.image, qty: l.qty, left: l.qty - (l.returned_qty || 0) - (l.refunded_qty || 0), amount: l.amount, pick: 0 }))
  setType(types.value[0].k)
  o.value = order
})
</script>
<style lang="scss" scoped>.box { padding: p(10) p(14); display: flex; flex-direction: column; gap: p(8); }</style>
