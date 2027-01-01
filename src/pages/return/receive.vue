<template>
  <p-page :title="kind === 'exchange' ? '换货收货' : '退货收货'" :shop="false" act="下一步" :act-dis="!total" :guard="leave" :scan="scan" mode="商品" ph="扫描或输入商品条码" @act="review">
    <template v-if="o" #top>
      <p-info :rows="[['订单', `${o.desk_name || o.receiver_name || o.delivery_mode_text} · 尾号 ${o.order_no.slice(-4)}`], ['原因', apply ? apply.reason : '下一步填', 'ink']]" :cnt="apply ? `${total}/${want}` : total" :sub="apply ? '收到 / 要退' : '退回'" />
      <view class="bar"><p-seg v-model="mode" :items="MODES.map((m) => ({ k: m.k, n: m.n }))" /></view>
    </template>
    <view v-if="o" class="list">
      <p-item v-for="l in lines" :key="l.id" :name="l.name" :code="l.spec" :img="l.image" :num="sum(l)" :nc="sum(l) ? 'green' : 'ink'" :sub="`最多 ${l.max}`" :on="l.id === last" edit :cols="l.erp ? MODES.map((m) => [m.n, l[m.k], m.k !== 'good' && l[m.k] ? 'red' : '']) : []" @qty="open(l)">
        <template #tag><text v-if="!l.erp" class="tag">不用扫，点数量填</text><text v-else-if="!l.barcode" class="tag r">没有条码，点数量填</text></template>
        <text v-if="l.bins" class="m">完好的放回 {{ l.bins }}</text></p-item>
      <p-empty v-if="!lines.length" text="这张订单没有能退的商品" />
      <view class="hint">完好：放回原来的柜，马上可以再卖。待检查：放到“其他”货位{{ checkBin ? ` ${checkBin}` : '' }}，先不卖。破损：直接报损。</view>
    </view>
    <template #over>
      <p-sheet :show="!!edit" :title="edit?.name" @update:show="edit = null">
        <view v-if="edit" class="col">
          <view v-for="m in edit.erp ? MODES : MODES.slice(0, 1)" :key="m.k" class="row"><text class="b">{{ edit.erp ? m.n : '数量' }}</text><view class="row"><view class="bt" role="button" :aria-label="`${m.n}减一`" @tap="add(m.k, -1)">−</view><text class="big nn">{{ form[m.k] }}</text><view :class="['bt', { dis: full }]" role="button" :aria-label="`${m.n}加一`" @tap="add(m.k, 1)">+</view></view></view>
          <view class="m">最多 {{ edit.max }}，已填 {{ form.good + form.check + form.broken }}</view>
        </view>
        <template #foot><view class="btn lt" role="button" @tap="Object.assign(form, { good: edit!.max, check: 0, broken: 0 })">全部完好</view><view class="btn" role="button" @tap="save">确定</view></template>
      </p-sheet>
      <p-sheet v-model:show="reviewOn" :title="kind === 'exchange' ? '确认换货' : '确认退货'">
        <view class="col">
          <view v-for="l in lines.filter(sum)" :key="l.id" class="row"><text class="f1">{{ l.name }} {{ l.spec }}</text><text class="m">{{ MODES.filter((m) => l[m.k]).map((m) => `${l.erp ? m.n : '退回'} ${l[m.k]}`).join('，') }}</text></view>
          <template v-if="!apply"><view class="b">原因（顾客能看到）</view><view class="wrap"><view v-for="r in AFTERSALE_REASONS" :key="r" :class="['opt', { on: reason === r }]" role="button" @tap="reason = r">{{ r }}</view></view><input v-model="reason" class="inp" maxlength="200" placeholder="或者自己填" /></template>
          <template v-if="paid"><view class="row"><text class="b">{{ kind === 'exchange' ? '原单转抵' : '退款' }}</text><text v-if="apply" class="big c-red">{{ yuan(amount) }}</text><input v-else v-model="cash" class="inp amt" type="digit" /></view>
            <view v-if="!apply" class="m">按退回的数量算好了，可以改，最多 {{ yuan(info!.refundable) }}</view>
            <view class="wrap"><view v-for="m in methods" :key="m.k" :class="['opt', { on: method === m.k }]" role="button" @tap="method = m.k">{{ m.n }}</view></view></template>
          <view v-else class="m">订单还没付款：不用退钱，从账单里扣掉退回的商品。</view>
          <view v-if="kind === 'exchange'" class="m">确认后会开一张换货单，换出去的货要另外拣货。</view>
          <view v-if="err" class="c-red b">{{ err }}</view>
        </view>
        <template #foot><view class="btn lt" role="button" @tap="reviewOn = false">返回</view><view :class="['btn', { dis: busy || !reason.trim() }]" role="button" @tap="askPin">收货{{ kind === 'exchange' ? '并换货' : paid ? '并退款' : '' }}</view></template>
      </p-sheet>
      <p-pin v-model:show="pinOn" note="退货会动库存和钱，要确认是你本人" @ok="submit" />
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onBackPress, onLoad } from '@dcloudio/uni-app'
import { AFTERSALE_REASONS, pos, type Aftersale, type AftersaleType, type Order, type Proof, type RefundInfo } from '@/api/pos'
import { loadBins } from '@/stores/bins'
import { can } from '@/stores/session'
import { useScan } from '@/utils/use-scan'
import { afterDone, openLeft, refundWays } from '@/utils/aftersale'
import { HttpError } from '@/utils/http'
import { submitBill } from '@/utils/submit'
import { back, confirm, yuan } from '@/utils/ui'

type Mode = 'good' | 'check' | 'broken'
interface Line { id: number; name: string; spec: string; image: string; barcode: string; erp: boolean; bins: string; qty: number; amount: number; max: number; good: number; check: number; broken: number }
const MODES: Array<{ k: Mode; n: string }> = [{ k: 'good', n: '完好' }, { k: 'check', n: '待检查' }, { k: 'broken', n: '破损' }]

const o = ref<Order | null>(null)
/** 已经有的售后单；没有 = 顾客直接来退，提交时新建 */
const apply = ref<Aftersale | null>(null)
const kind = ref<AftersaleType>('return')
const info = ref<RefundInfo | null>(null)
const lines = ref<Line[]>([])
/** 扫到的商品算哪一种 */
const mode = ref<Mode>('good')
const checkBin = ref('')
const last = ref(0)
const edit = ref<Line | null>(null)
const form = reactive({ good: 0, check: 0, broken: 0 })
const reviewOn = ref(false)
const pinOn = ref(false)
const reason = ref('')
const method = ref('')
/** 退多少（元），新建的可以改 */
const cash = ref('')
const busy = ref(false)
const err = ref('')

const sum = (l: Line) => l.good + l.check + l.broken
const total = computed(() => lines.value.reduce((n, l) => n + sum(l), 0))
const want = computed(() => lines.value.reduce((n, l) => n + l.max, 0))
const full = computed(() => !!edit.value && form.good + form.check + form.broken >= edit.value.max)
const paid = computed(() => !!o.value && o.value.pay_status !== 0)
/** 和后台同一算法：剩下的全退 = 剩余可退金额，部分退按商品实付折算 */
const amount = computed(() => {
  if (apply.value) return apply.value.amount
  const most = info.value?.refundable || 0
  return total.value === want.value ? most : Math.min(most, lines.value.reduce((n, l) => n + Math.floor((l.amount * sum(l)) / l.qty), 0))
})
const methods = computed(() => refundWays(info.value))

const scan = useScan((code) => {
  const c = code.toLowerCase()
  const same = lines.value.filter((l) => l.barcode.toLowerCase() === c)
  if (!same.length) throw new Error(`条码 ${code} 不是这张订单里能退的商品`)
  const l = same.find((x) => sum(x) < x.max)
  if (!l) throw new Error(`${same[0].name} 最多退 ${same.reduce((n, x) => n + x.max, 0)}`)
  l[mode.value]++
  last.value = l.id
  return [`${l.name} ${MODES.find((m) => m.k === mode.value)!.n} ${l[mode.value]}`, `退回 ${sum(l)} / ${l.max}`]
}, '扫退回来的商品', () => (edit.value || reviewOn.value || pinOn.value ? '先关掉弹窗再扫' : !o.value ? '还没加载完' : ''))

function open(l: Line) { Object.assign(form, { good: l.good, check: l.check, broken: l.broken }); edit.value = l }
function add(k: Mode, n: number) { if (n < 0 ? form[k] > 0 : !full.value) form[k] += n }
function save() { Object.assign(edit.value!, form); last.value = edit.value!.id; edit.value = null }

function review() {
  err.value = ''
  if (apply.value && total.value !== want.value) return scan.no(`要退 ${want.value}，只收到 ${total.value}`, '货不够的，返回点“拒绝”，再按实际数量重新退')
  cash.value = (amount.value / 100).toFixed(2)
  reviewOn.value = true
}
function askPin() {
  if (busy.value || !reason.value.trim()) return
  const n = cents()
  err.value = !apply.value && paid.value && !(n > 0 && n <= info.value!.refundable) ? `金额要在 0.01 到 ${(info.value!.refundable / 100).toFixed(2)} 之间` : ''
  if (!err.value) pinOn.value = true
}
const cents = () => Math.round(Number(cash.value) * 100)
async function submit(proof: Proof) {
  pinOn.value = false
  if (busy.value) return
  busy.value = true
  const got = lines.value.filter(sum)
  let net = false
  const sorts = got.filter((l) => l.erp).map((l) => ({ line_id: l.id, check_qty: l.check, broken_qty: l.broken }))
  const how = paid.value && method.value !== 'original' ? { method: method.value } : {}
  const r = await submitBill(() => (apply.value
    ? pos.aftersaleApprove(apply.value.id, { ...how, lines: sorts }, proof)
    : pos.aftersaleCreate(o.value!.id, { type: kind.value, reason: reason.value.trim(), ...(paid.value ? { amount: cents() } : {}), ...how, lines: got.map((l) => ({ line_id: l.id, qty: sum(l), check_qty: l.check, broken_qty: l.broken })) }, proof)),
  '售后', (e) => { err.value = e.message; net = e instanceof HttpError && !!e.net; scan.fail(e) })
  busy.value = false
  if (!r) {
    if (!apply.value && !net) await openLeft(o.value!.id, err.value)
    return
  }
  reviewOn.value = false
  done = true
  await afterDone(r.data)
}

let done = false
async function leave(): Promise<boolean> { return done || !total.value || confirm('先退出？', '扫过的退货还没提交，退出就没有了。', '退出', '接着收') }
let going = false
onBackPress((e: any) => {
  if (going || e.from === 'navigateBack') return false
  leave().then((yes) => { if (yes) { going = true; back() } })
  return true
})

onLoad(async (q: any) => {
  const a = q.id ? await pos.aftersale(Number(q.id)) : null
  kind.value = a ? a.type : q.type
  const order = await pos.order(a ? a.order_id : Number(q.order))
  info.value = order.pay_status ? await pos.refundInfo(order.id) : null
  method.value = methods.value[0].k
  if (a) reason.value = a.reason
  const asked = a && new Map((a.lines || []).map((l) => [l.line_id, l.qty]))
  lines.value = (order.lines || []).map((l) => ({
    id: l.id, name: l.goods_name, spec: [l.sku_name, l.options_text].filter(Boolean).join(' · '), image: l.image, barcode: l.barcode, erp: order.stock_book === 'erp' && l.batch_stock === 1,
    bins: [...new Set((l.batches || []).map((b) => b.location_code).filter(Boolean))].join('、'),
    qty: l.qty, amount: l.amount, max: asked ? asked.get(l.id) || 0 : l.qty - (l.returned_qty || 0) - (l.refunded_qty || 0), good: 0, check: 0, broken: 0,
  })).filter((l) => l.max > 0)
  apply.value = a
  o.value = order
  if (can('erp.stock.location')) checkBin.value = (await loadBins()).find((b) => b.effective_type === 'other')?.code || ''
})
</script>
<style lang="scss" scoped>
.bt { width: p(52); height: p(48); border: 1px solid $edge; border-radius: p(8); font-size: p(24); display: flex; align-items: center; justify-content: center; &:active { background: $on; } &.dis { opacity: .4; } }
.nn { min-width: p(44); text-align: center; } .amt { width: p(150); text-align: right; font-weight: 700; color: $red; }
</style>
