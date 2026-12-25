<template>
  <p-page title="点单">
    <view class="ds">
      <view class="dk pk" role="button" @tap="pickup"><view class="row"><text class="n">自取</text><text class="tag">不用桌台</text></view><text class="m">顾客自己来拿，直接点商品</text></view>
      <view v-for="d in desks" :key="d.id" class="dk" role="button" @tap="tap(d)">
        <view class="row"><text :class="['n f1 ell', { gray: d.state !== 'dining' }]">{{ d.name }}</text><text :class="['tag', { u: d.unpaid_orders }]">{{ d.state === 'idle' ? '空闲' : d.state === 'cleaning' ? '待清台' : d.unpaid_orders ? '用餐中' : '待点单' }}</text></view>
        <template v-if="d.session"><view class="b ell">{{ d.unpaid_orders ? yuan(d.unpaid_amount) : `${d.session.guests} 人` }}</view><view class="m ell">{{ d.session.member_name || '散客' }}{{ d.cart_count ? ` · 购物车 ${d.cart_count} 件` : '' }}</view></template>
        <template v-else><view class="b">{{ d.seats }} 座</view><view class="m">点了开台</view></template>
      </view>
    </view>
    <p-empty v-if="loaded && !desks.length" text="这个门店还没有桌台" />
    <view class="hint">送货和快递要填地址，请在 iPad 上点。</view>
    <template #over>
      <p-qty :show="!!opening && !member" :title="`${opening?.name || ''} 开台`" unit="人" :qty="2" :min="1" @update:show="opening = null" @ok="open"><view style="margin: 0 -29rpx"><p-kv k="会员" :v="memberText(who)" c="blue" arr @go="member = true" /></view></p-qty>
      <p-member v-model:show="member" @pick="(m: Member | null) => { who = m; member = false }" />
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { pos, type Desk, type Member } from '@/api/pos'
import { memberText, startSell } from '@/stores/sell'
import { can } from '@/stores/session'
import { go, toast, yuan } from '@/utils/ui'

const desks = ref<Desk[]>([])
const loaded = ref(false)
const opening = ref<Desk | null>(null)
const member = ref(false)
const who = ref<Member | null>(null)
async function load() { desks.value = (await pos.board()).sort((a, b) => Number(b.state === 'dining') - Number(a.state === 'dining')); loaded.value = true }
onShow(load)
function pickup() { startSell({ deskId: 0, sessionId: 0, name: '自取', guests: 0, member: null }); go('/pages/sell/cart') }
function enter(d: Desk, sessionId: number, guests: number, m: Member | null) { startSell({ deskId: d.id, sessionId, name: d.name, guests, member: m }); go('/pages/sell/cart') }
function tap(d: Desk) {
  if (d.session) return enter(d, d.session.id, d.session.guests, d.session.member_id ? { id: d.session.member_id, nickname: d.session.member_name || '会员', phone: '' } : null)
  if (!can('cigar-store.pos.open')) return toast('你没有开台的权限')
  who.value = null
  opening.value = d
}
async function open(guests: number) {
  const d = opening.value!
  const s = await pos.open(d.id, guests)
  if (who.value) await pos.bindMember(s.id, who.value.id)
  opening.value = null
  enter(d, s.id, guests, who.value)
}
</script>
<style lang="scss" scoped>
.ds { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: p(8); padding: p(8) p(12); }
.dk { background: #fff; border: 1px solid $line; border-radius: p(8); padding: p(10) p(12); min-height: p(92); display: flex; flex-direction: column; gap: p(3); &:active { background: $on; } &.pk { grid-column: 1 / 3; min-height: 0; } }
.n { font-size: p(20); font-weight: 700; color: $blue; &.gray { color: $sub; } }
</style>
