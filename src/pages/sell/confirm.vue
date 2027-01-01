<template>
  <p-page title="确认下单" :shop="false">
    <template #top><p-info :rows="[[sell.deskId ? '桌台' : '类型', sell.name + (sell.guests ? ` · ${sell.guests} 人` : ''), 'ink'], ['会员', memberText(sell.member), 'ink']]" /></template>
    <view style="height: 16rpx" />
    <view class="card"><view v-for="i in picked" :key="i.key" class="ln"><text class="f1">{{ i.name }} {{ i.spec }}</text><text class="m">× {{ sell.cart[i.key] }}</text><text class="b am">{{ yuan(i.price * sell.cart[i.key]) }}</text></view></view>
    <view class="sec">出库方式</view>
    <view class="pad"><view v-if="out !== 'normal'" class="card row ot"><view class="f1"><text class="b">{{ outName }}{{ out === 'discount' ? ` ${rate}%` : '' }}</text><view class="m">{{ reason }}</view></view><view class="link" role="button" @tap="out = 'normal'">改回正常</view></view>
      <p-seg v-else-if="sell.deskId" v-model="pack" :items="[{ k: 0, n: '正常' }, { k: 1, n: '打包' }]" /><view v-else class="m">正常</view></view>
    <view class="card" style="margin-top: 16rpx">
      <p-kv k="招待、破损、折扣等" v="要确认本人" arr @go="openOut" />
      <p-kv k="备注"><input v-model="remark" class="ri" maxlength="200" placeholder="选填" /></p-kv>
      <p-kv k="合计" :v="yuan(total)" c="ink" />
    </view>
    <view class="hint">{{ sell.deskId ? `记在 ${sell.name}，离店时在 iPad 整桌结账，优惠券也在结账时用。` : '下单后在 iPad 上收款。' }}</view>
    <view v-if="err" class="hint c-red b">{{ err }}</view>
    <template #foot><view class="foot"><view :class="['btn', { dis: busy || !count }]" role="button" @tap="place">{{ busy ? '下单中' : '下单' }}</view></view></template>
    <template #over>
      <p-sheet v-model:show="outOn" title="其他出库方式">
        <view class="col">
          <view class="wrap"><view v-for="o in OUT_TYPES" :key="o.k" :class="['opt', { on: f.out === o.k }]" role="button" @tap="f.out = o.k">{{ o.n }}</view></view>
          <input v-if="f.out === 'discount'" v-model="f.rate" class="inp" type="number" maxlength="2" placeholder="折扣，80 表示 8 折" />
          <view v-if="reasons.length" class="wrap"><view v-for="r in reasons" :key="r" :class="['opt', { on: f.reason === r }]" role="button" @tap="f.reason = r">{{ r }}</view></view>
          <input v-model="f.reason" class="inp" maxlength="100" placeholder="原因（必填），点上面的或自己写" />
          <text class="m">{{ OUT_TYPES.find((o) => o.k === f.out)?.tip }}</text>
        </view>
        <template #foot><view class="btn" role="button" @tap="checkOut">确定</view></template>
      </p-sheet>
      <p-pin v-model:show="pinOn" note="招待、破损、折扣等要确认是你本人" @ok="saveOut" />
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { OUT_TYPES, pos, type OutType, type Proof } from '@/api/pos'
import { clearSold, count, memberText, picked, sell, total } from '@/stores/sell'
import { placedHere } from '@/stores/notice'
import { submitBill } from '@/utils/submit'
import { beep, home, toast, yuan } from '@/utils/ui'
import { parseKey } from '@/utils/options'

const pack = ref(0)
const out = ref<OutType>('normal')
const reason = ref(''), rate = ref(''), remark = ref(''), err = ref('')
const busy = ref(false), outOn = ref(false), pinOn = ref(false)
let proof: Proof | null = null
const reasons = ref<string[]>([])
const f = reactive({ out: 'hospitality' as OutType, reason: '', rate: '' })
const outName = computed(() => OUT_TYPES.find((o) => o.k === out.value)?.n || '')
onLoad(() => { if (!count.value) home() })

async function openOut() {
  Object.assign(f, { out: out.value === 'normal' ? 'hospitality' : out.value, reason: reason.value, rate: rate.value })
  outOn.value = true
  reasons.value = (await pos.outReasons()).out_reasons
}
function checkOut() {
  if (f.out === 'discount' && !(Number(f.rate) >= 1 && Number(f.rate) <= 99)) return toast('请填折扣，1 到 99')
  if (!f.reason.trim()) return toast('请填原因')
  pinOn.value = true
}
function saveOut(p: Proof) {
  proof = p
  out.value = f.out; reason.value = f.reason.trim(); rate.value = f.rate
  pinOn.value = false
  outOn.value = false
}
async function place() {
  if (busy.value || !count.value) return
  busy.value = true
  err.value = ''
  const normal = out.value === 'normal'
  const r = await submitBill(() => pos.place({
    delivery_mode: sell.deskId ? 'dine_in' : 'pickup', desk_id: sell.deskId || undefined, pack: sell.deskId && normal ? pack.value : 0,
    member_id: !sell.deskId && sell.member ? sell.member.id : undefined, out_type: out.value, out_rate: out.value === 'discount' ? Number(rate.value) : undefined,
    staff_remark: normal ? '' : reason.value, remark: remark.value.trim(),
    items: picked.value.map((i) => (i.key[0] === 'c' ? { type: 'combo', combo_id: Number(i.key.slice(1)), qty: sell.cart[i.key] } : { type: 'goods', sku_id: parseKey(i.key)!.sku, options: i.options || [], qty: sell.cart[i.key] })),
  }, normal ? null : proof), '订单', (e) => { err.value = e.message; beep('no') })
  busy.value = false
  if (!r) return
  placedHere(r.data.id)
  clearSold()
  uni.redirectTo({ url: `/pages/sell/done?id=${r.data.id}` })
}
</script>
<style lang="scss" scoped>.ln { display: flex; align-items: baseline; gap: p(8); padding: p(8) p(14); } .am { min-width: p(64); text-align: right; } .ri { width: 100%; height: p(44); text-align: right; } .ot { padding: p(6) p(12); }</style>
