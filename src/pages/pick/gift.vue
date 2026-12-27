<template>
  <p-page title="礼品核销" :shop="false" :act="o ? '换一张' : ''" :scan="done ? undefined : scan" :mode="!o ? '兑换码' : loc ? '商品' : '货位'" :ph="!o ? '扫描或输入兑换码' : loc ? '扫描或输入商品条码' : '扫描或输入柜码'" @act="reset">
    <template v-if="o" #top>
      <p-info :rows="info" :cnt="o.pick ? `${o.pick.picked}/${o.pick.qty}` : undefined" sub="已拿 / 要拿" />
      <view v-if="o.pick && !done" class="bar two"><view :class="['s', loc ? 'd' : 'on']"><p-icon v-if="loc" n="ok" :size="20" color="#17683f" /><text>{{ loc || '1 扫柜码' }}</text></view><view :class="['s', { on: loc }]"><text>2 扫商品</text></view></view>
    </template>
    <view v-if="o" class="list">
      <template v-if="o.pick">
        <view><p-bin v-for="p in o.pick.places" :key="p.location_code" :code="p.location_code" :zone="`${p.location_name}　${p.qty} 支`" /></view>
        <p-item :name="o.pick.goods_name" :code="o.pick.sku_name" :num="o.pick.picked" :cols="[['要拿', o.pick.qty], ['已拿', o.pick.picked], ['还需', o.pick.left, o.pick.left ? 'red' : '']]" />
      </template>
      <view v-else-if="!done" class="hint">这个礼品不用扫码，核对后交给顾客。</view>
    </view>
    <p-empty v-else text="扫顾客“我的兑换”里的兑换码，或手动输入" />
    <template v-if="o" #foot>
      <view v-if="done" class="okb">{{ o.status_text }}</view>
      <view v-if="done || !o.pick" class="foot"><view class="btn" role="button" @tap="done ? reset() : verify()">{{ done ? '核销下一张' : '确认已领取' }}</view></view>
    </template>
  </p-page>
</template>
<script setup lang="ts">
/** 积分礼品核销：扫兑换码 → 用 ERP 库存的再扫柜码 + 商品条码出库；一个柜不够的接着扫下一个柜 */
import { computed, ref } from 'vue'
import { pos, type GiftOrder } from '@/api/pos'
import { binByCode, loadBins } from '@/stores/bins'
import { session } from '@/stores/session'
import { useScan } from '@/utils/use-scan'

const o = ref<GiftOrder | null>(null)
const loc = ref('')
const busy = ref(false)
const done = computed(() => !!o.value && o.value.status !== 0)
const info = computed(() => [
  ['礼品', o.value!.name + (o.value!.qty > 1 ? ` ×${o.value!.qty}` : ''), 'ink'],
  ['会员', o.value!.member ? `${o.value!.member.nickname || '会员'} ${o.value!.member.phone || ''}` : '', 'ink'],
  ...(o.value!.outlet_name ? [['门店', o.value!.outlet_name, 'ink']] : []),
])

const scan = useScan(async (code) => {
  if (!o.value) {
    const r = await pos.gift(code)
    if (r.status !== 0) throw new Error(`这张兑换单${r.status_text}`)
    if (r.pick && r.outlet_id !== session.outletId) throw new Error(`这个礼品要到「${r.outlet_name}」领取`)
    o.value = r
    return r.pick ? [`${r.name}，扫柜码`, r.pick.places.map((p) => p.location_code).join('、')] : [r.name, '核对后点“确认已领取”']
  }
  if (!o.value.pick) throw new Error('这个礼品不用扫码，点“确认已领取”')
  // 扫到货位编码就换柜，其余当商品条码
  const b = binByCode(await loadBins(), code)
  if (b) {
    if (b.effective_type !== 'sale') throw new Error(`${b.code} 不是销售柜，请到销售柜拿`)
    loc.value = b.code
    return `${b.code}，扫商品条码`
  }
  if (!loc.value) throw new Error(`本店没有柜码 ${code}`)
  const at = loc.value
  o.value = await pos.giftVerify(o.value.pickup_code, { location_code: at, barcode: code })
  loc.value = ''
  return o.value.status === 1 ? ['已核销', '', true] : [`还差 ${o.value.pick!.left} 支`, '请扫下一个柜']
}, '先扫兑换码', () => (busy.value ? '正在核销' : ''))

async function verify() {
  if (busy.value) return
  busy.value = true
  try { o.value = await pos.giftVerify(o.value!.pickup_code); scan.done('已核销') } catch (e) { scan.fail(e) } finally { busy.value = false }
}
function reset() { o.value = null; loc.value = ''; scan.wait('先扫兑换码') }
</script>
<style lang="scss" scoped>
.two { display: flex; gap: p(8); } .s { flex: 1; height: p(44); border-radius: p(8); border: 1px solid $line; color: $sub; font-size: p(15); font-weight: 700; display: flex; align-items: center; justify-content: center; gap: p(6); &.on { border: 2px solid $blue; color: $blue; } &.d { background: #dff1e6; color: $green; } }
.okb { background: $green; color: #fff; padding: p(8) p(14); font-size: p(17); font-weight: 700; flex: none; }
</style>
