<template>
  <p-page title="点单" :shop="false" :raw="tab === 'menu'" :scan="scan" mode="商品">
    <template #top>
      <p-info v-if="tab === 'cart'" :rows="[[sell.deskId ? '桌台' : '类型', sell.name + (sell.guests ? ` · ${sell.guests} 人` : ''), 'ink'], ['会员', memberText(sell.member) + ' · 更换', '', 'm']]" @go="askMember" />
      <view class="bar"><p-seg v-model="tab" :items="[{ k: 'cart', n: `已点 ${count}` }, { k: 'menu', n: '按分类选' }]" /></view>
      <view v-if="tab === 'menu'" class="bar"><input v-model="kw" class="inp" placeholder="搜索商品名称" /></view>
    </template>
    <view v-if="tab === 'cart'" class="list">
      <p-item v-for="i in picked" :key="i.key" :name="i.name" :code="i.spec" :img="i.image" :num="sell.cart[i.key]" :unit="i.unit" :cols="[['单价', yuan(i.price)], ['小计', yuan(i.price * sell.cart[i.key])]]" :on="i.key === last" edit @qty="editing = i"><template v-if="sell.by[i.key]" #tag><text class="tag u">{{ sell.by[i.key] }}加的</text></template></p-item>
      <p-empty v-if="loaded && !picked.length" text="还没有点商品，扫商品条码，或者按分类选" />
    </view>
    <template v-else>
      <scroll-view scroll-y class="cs"><view v-for="(s, i) in sections" :key="s.name" :class="['c', { on: !kw.trim() && i === at }]" role="button" @tap="at = i; kw = ''"><text class="f1">{{ s.name }}</text><text v-if="s.n" class="cn">{{ s.n }}</text></view></scroll-view>
      <scroll-view scroll-y class="gs f1">
        <view v-for="g in shown" :key="g.id" class="g"><view class="b">{{ g.name }}</view>
          <view v-for="i in g.items" :key="i.key" class="row k"><view class="f1"><view class="b">{{ yuan(i.price) }}</view><view class="m">{{ i.spec }}<text v-if="i.opts.length" class="c-amber"> 要选做法</text></view></view>
            <text v-if="!i.ok" class="m c-red">不能卖</text>
            <view v-else class="pm"><template v-if="skuQty(i.key)"><view class="q" role="button" :aria-label="`减一 ${i.name}`" @tap="put(i, -1)">−</view><text class="qn">{{ skuQty(i.key) }}</text></template><view class="q on" role="button" :aria-label="`加一 ${i.name}`" @tap="put(i, 1)">+</view></view></view></view>
        <p-empty v-if="loaded && !shown.length" text="没有商品" />
      </scroll-view>
    </template>
    <template #foot><view class="foot"><view class="f1"><view class="big">{{ yuan(total) }}</view><view class="m">共 {{ count }} 件</view></view><view :class="['btn', { dis: !count }]" style="flex: none; width: 312rpx" role="button" @tap="count && go('/pages/sell/confirm')">去下单</view></view></template>
    <template #over>
      <p-qty :show="!!editing" :title="`${editing?.name || ''} ${editing?.spec || ''}`" :qty="editing ? sell.cart[editing.key] || 0 : 0" :unit="editing?.unit" :max="editing?.stock ?? undefined" :min="1" del="删掉" @update:show="editing = null" @ok="save" @del="save(0)" />
      <p-pin v-model:show="pinOn" note="已经选了会员，更换要确认是你本人。" @ok="pinOn = false; memberOn = true" />
      <p-member v-model:show="memberOn" @pick="setMember" />
      <p-sheet :show="!!op" :title="op ? `${op.name} ${op.spec}`.trim() : ''" @update:show="op = null">
        <view v-for="g in op?.opts || []" :key="g.id" class="og"><view class="b">{{ g.name }}<text class="m">{{ g.multi ? '（可多选）' : '' }}{{ g.required ? '' : '（可不选）' }}</text></view>
          <view class="wrap"><view v-for="o in g.options" :key="o.id" :class="['opt', { on: (opPicks[g.id] || []).includes(o.id) }]" role="button" @tap="opPicks = togglePick(opPicks, g, o.id)">{{ o.name }}{{ o.price > 0 ? ` +${yuan(o.price)}` : '' }}</view></view></view>
        <template #foot><view :class="['btn', { dis: !!opMiss }]" role="button" @tap="opOk">{{ opMiss || `加入 ${yuan((op?.price || 0) + picksPrice(op?.opts, opPicks))}` }}</view></template>
      </p-sheet>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { pos, type Member } from '@/api/pos'
import { count, loadSell, memberText, picked, reloadCart, sell, setQty, skuQty, total, type CartItem } from '@/stores/sell'
import { baseKey, defaultPicks, optKey, pickError, picksPrice, picksToOpts, togglePick, type OptPicks } from '@/utils/options'
import { session } from '@/stores/session'
import { useScan } from '@/utils/use-scan'
import { choose, go, home, yuan } from '@/utils/ui'

const tab = ref<'cart' | 'menu'>('cart')
const kw = ref('')
const at = ref(0)
const last = ref('')
const loaded = ref(false)
const editing = ref<CartItem | null>(null)
const pinOn = ref(false)
const memberOn = ref(false)
/** 选做法（常温 / 加冰…）：挂了做法的商品加一时先选 */
const op = ref<CartItem | null>(null)
const opPicks = ref<OptPicks>({})
const opMiss = computed(() => (op.value ? pickError(op.value.opts, opPicks.value) : ''))
let opDone: ((k: string | null) => void) | null = null
function pickOpts(i: CartItem): Promise<string | null> {
  opDone?.(null)
  op.value = i
  opPicks.value = defaultPicks(i.opts)
  return new Promise((r) => { opDone = r })
}
function opOk() {
  if (!op.value || opMiss.value) return
  const k = optKey(Number(op.value.key.slice(1)), picksToOpts(opPicks.value))
  op.value = null
  opDone?.(k); opDone = null
}
watch(op, (v) => { if (!v && opDone) { opDone(null); opDone = null } })

/** 隐私商品不列出来，扫条码可以点 */
const sections = computed(() => sell.sections.map((s) => { const goods = s.goods.filter((g) => !g.priv); return { ...s, goods, n: goods.reduce((n, g) => n + g.items.reduce((m, i) => m + skuQty(i.key), 0), 0) } }).filter((s) => s.goods.length))
const shown = computed(() => {
  const k = kw.value.trim().toLowerCase()
  if (!k) return sections.value[at.value]?.goods || []
  const seen = new Set<string>()
  return sections.value.flatMap((s) => s.goods).filter((g) => g.name.toLowerCase().includes(k) && !seen.has(g.id) && seen.add(g.id))
})

const scan = useScan(async (code) => {
  const hits = Object.values(sell.index).filter((i) => i.barcode && i.barcode.toLowerCase() === code.toLowerCase())
  if (!hits.length) throw new Error(`没有条码是 ${code} 的在售商品`)
  let it = hits[0]
  // 单支和整盒分成两个规格、条码一样时，让店员选
  if (hits.length > 1) {
    const n = await choose(hits.map((i) => `${i.name} ${i.spec} ${yuan(i.price)}`))
    if (n < 0) return
    it = hits[n]
  }
  // 挂了做法的先选做法
  const key = it.opts.length ? await pickOpts(it) : it.key
  if (!key) return
  await setQty(key, (sell.cart[key] || 0) + 1)
  last.value = key
  tab.value = 'cart'
  return `${it.name} ${it.spec} +1`
}, '扫商品条码加商品', () => (editing.value || pinOn.value || memberOn.value || op.value ? '先关掉弹窗再扫' : !loaded.value ? '商品还没加载完' : ''))

/** 连点时一个个来，数量不会乱 */
let busy: Promise<any> = Promise.resolve()
function put(i: CartItem, n: number) {
  if (i.opts.length && !i.options) {
    // 分类里挂了做法的规格：加一先选做法；减一减最后加的那种做法
    if (n > 0) return pickOpts(i).then((k) => { if (k) busy = busy.then(() => setQty(k, (sell.cart[k] || 0) + 1)).catch(scan.fail) })
    const k = Object.keys(sell.cart).filter((x) => baseKey(x) === i.key).pop()
    if (!k) return
    return (busy = busy.then(() => setQty(k, sell.cart[k] - 1)).catch(scan.fail))
  }
  busy = busy.then(() => setQty(i.key, (sell.cart[i.key] || 0) + n)).catch(scan.fail)
}
async function save(q: number) {
  const i = editing.value!
  editing.value = null
  try { await setQty(i.key, q); scan.wait('扫商品条码加商品') } catch (e) { scan.fail(e) }
}
function askMember() { if (sell.member) pinOn.value = true; else memberOn.value = true }
async function setMember(m: Member | null) {
  memberOn.value = false
  if (sell.sessionId) await pos.bindMember(sell.sessionId, m ? m.id : 0)
  sell.member = m
}
onLoad(async () => {
  if (!sell.name || sell.outletId !== session.outletId) return home()
  await loadSell()
  loaded.value = true
})
// 从下单页回来，或顾客、iPad 改了购物车：重新取
onShow(() => { if (loaded.value) reloadCart() })
</script>
<style lang="scss" scoped>
.cs { width: p(96); flex: none; height: 100%; } .c { min-height: p(52); display: flex; align-items: center; padding: p(4) p(4) p(4) p(8); font-size: p(15); border-left: p(4) solid transparent; &.on { background: #fff; color: $blue; font-weight: 700; border-left-color: $blue; } }
.cn { font-size: p(13); line-height: p(20); min-width: p(20); text-align: center; border-radius: p(10); background: $blue; color: #fff; }
.gs { background: #fff; height: 100%; } .g { padding: p(8) p(10); border-bottom: 1px solid $line; } .k { min-height: p(50); } .og { display: flex; flex-direction: column; gap: p(8); margin-bottom: p(12); }
.pm { display: flex; align-items: center; } .q { width: p(44); height: p(44); border-radius: p(8); border: 1px solid $edge; font-size: p(24); display: flex; align-items: center; justify-content: center; &.on { background: $blue; border-color: $blue; color: #fff; } } .qn { min-width: p(32); text-align: center; font-size: p(18); font-weight: 700; }
</style>
