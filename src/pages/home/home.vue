<template>
  <p-page title="仓库 PDA" :back="false">
    <template #head>
      <view class="ot" role="button" @tap="pick"><text class="ell">{{ session.outletName || '选门店' }}</text><p-icon n="down" :size="18" color="#ffffff" /></view>
      <view class="f1" /><view class="ge" role="button" aria-label="系统设置" @tap="go('/pages/settings/settings')"><p-icon n="gear" color="#ffffff" /></view>
    </template>
    <view v-if="tab === 'all'" class="gs">
      <view v-for="g in groups" :key="g.n"><view class="g1">{{ g.n }}</view><view class="gr"><view v-for="t in g.t" :key="t.k" class="tl" role="button" @tap="go(t.url)"><p-icon :n="t.i" :size="26" :w="1.8" :color="g.c" /><text>{{ t.n }}</text><text v-if="counts[t.k]" class="ct">{{ counts[t.k] }}</text></view></view></view>
      <p-empty v-if="!groups.length" text="这个账号还没有 PDA 功能的权限，请在后台角色里勾选" />
    </view>
    <view v-else class="gs">
      <view class="g1">接着做</view>
      <view style="margin: 0 -25rpx; display: flex; flex-direction: column; gap: 15rpx">
        <p-li v-for="d in myDrafts()" :key="d.key" :t="d.title" :l="d.sub" :r="d.note" @go="go(d.url)"><template #tag><view class="row" style="gap: 12rpx"><text class="tag w">没提交</text><view class="dl" role="button" aria-label="删掉这张没提交的单据" @tap.stop="drop(d)"><p-icon n="no" :size="18" color="#535a64" /></view></view></template></p-li>
      </view>
      <p-empty v-if="!myDrafts().length" text="没有做到一半的单据" />
      <template v-if="favs.length"><view class="g1">常用</view><view class="gr"><view v-for="t in favs" :key="t.k" class="tl" role="button" @tap="go(t.url)"><p-icon :n="t.i" :size="26" :w="1.8" :color="t.c" /><text>{{ t.n }}</text><text v-if="counts[t.k]" class="ct">{{ counts[t.k] }}</text></view></view></template>
      <view class="link" role="button" @tap="choosing = true">选常用功能</view>
    </view>
    <template #foot><view class="tb"><view v-for="x in tabs" :key="x.k" :class="['ti', { on: tab === x.k }]" role="button" @tap="tab = x.k"><p-icon :n="x.i" :color="tab === x.k ? '#1560bd' : '#535a64'" /><text>{{ x.n }}</text></view></view></template>
    <template #over>
      <p-update />
      <p-sheet v-model:show="choosing" title="选常用功能"><view class="wrap"><view v-for="t in tiles" :key="t.k" :class="['opt', { on: favKeys.includes(t.k) }]" role="button" @tap="toggle(t.k)">{{ t.n }}</view></view></p-sheet>
      <p-sheet v-model:show="outletsOn" title="换门店"><view v-for="o in outlets" :key="o.id" class="ol row" role="button" @tap="change(o)"><text>{{ o.name }}</text><p-icon v-if="o.id === session.outletId" n="ok" color="#1560bd" /></view></p-sheet>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import { erp } from '@/api/erp'
import { pos } from '@/api/pos'
import { dropDraft, myDrafts, type Draft } from '@/stores/drafts'
import { allow, BUY, OTHER_IN, PICK, REFUND, saveOutlet, session } from '@/stores/session'
import { notice } from '@/stores/notice'
import { settings } from '@/stores/settings'
import { lock } from '@/stores/lock'
import { autoUpdate } from '@/stores/update'
import { askBackground, backgroundAllowed } from '@/utils/notify'
import { confirm, go } from '@/utils/ui'

/** 功能、图标、要哪个权限（和后台菜单按钮的权限码一致） */
const MENU = [
  { n: '点单', c: '#b3271e', t: [{ k: 'sell', n: '点单', i: 'sell', url: '/pages/sell/desks', p: 'cigar-store.pos.index&cigar-store.pos.order' }, { k: 'orders', n: '订单查询', i: 'doc', url: '/pages/query/orders', p: 'cigar-store.pos.index' }, { k: 'return', n: '售后', i: 'putb', url: '/pages/return/list', p: REFUND }] },
  { n: '入库', c: '#1560bd', t: [{ k: 'orderIn', n: '订单入库', i: 'order', url: '/pages/bill/list?type=order-in', p: 'erp.purchase.in.create' }, { k: 'directIn', n: '直接入库', i: 'inb', url: '/pages/bill/bill?type=direct-in', p: `${BUY}|${OTHER_IN}` }, { k: 'transferIn', n: '调拨入库', i: 'tin', url: '/pages/bill/list?type=transfer-in', p: 'erp.stock.transfer-in.create' }] },
  { n: '出库', c: '#17683f', t: [{ k: 'pick', n: '拣货出库', i: 'pick', url: '/pages/pick/list', p: PICK }, { k: 'putBack', n: '放回柜里', i: 'putb', url: '/pages/pick/list?back=1', p: PICK }, { k: 'gift', n: '礼品核销', i: 'ok', url: '/pages/pick/gift', p: 'cigar-store.pos.index&cigar-store.pos.points' }, { k: 'transferOut', n: '调拨出库', i: 'tin', url: '/pages/bill/list?type=transfer-out', p: 'erp.stock.transfer-out.create' }, { k: 'directOut', n: '直接出库', i: 'out', url: '/pages/bill/bill?type=direct-out', p: 'erp.stock.other-out.index&erp.stock.other-out.create' }] },
  { n: '仓内作业', c: '#a85a00', t: [{ k: 'mature', n: '养护转销售', i: 'care', url: '/pages/stock/move?ripe=1', p: 'erp.stock.shift.create&erp.stock.location' }, { k: 'move', n: '货位移动', i: 'move', url: '/pages/stock/move', p: 'erp.stock.shift.create&erp.stock.location' }, { k: 'take', n: '盘点单', i: 'plan', url: '/pages/take/list', p: 'erp.stock.take.index&erp.stock.take.count' }, { k: 'quick', n: '快速盘点', i: 'quick', url: '/pages/take/count', p: 'erp.stock.take.index&erp.stock.take.create&erp.stock.take.count&erp.stock.location' }, { k: 'bin', n: '货位查询', i: 'bin', url: '/pages/query/bin', p: 'erp.stock.location' }, { k: 'goods', n: '库存查询', i: 'find', url: '/pages/query/goods', p: 'erp.stock.index' }] },
  { n: '资产', c: '#5b3f9e', t: [{ k: 'asset', n: '资产盘点', i: 'plan', url: '/pages/asset/list', p: 'erp.asset.take.index&erp.asset.take.count' }] },
]
const groups = computed(() => MENU.map((g) => ({ ...g, t: g.t.filter((t) => allow(t.p)) })).filter((g) => g.t.length))
const tiles = computed(() => groups.value.flatMap((g) => g.t.map((t) => ({ ...t, c: g.c }))))
const favKeys = ref<string[]>(uni.getStorageSync('pda.favs') || ['sell', 'pick', 'orderIn', 'mature', 'bin'])
const favs = computed(() => favKeys.value.map((k) => tiles.value.find((t) => t.k === k)!).filter(Boolean))
function toggle(k: string) {
  favKeys.value = favKeys.value.includes(k) ? favKeys.value.filter((x) => x !== k) : [...favKeys.value, k]
  uni.setStorageSync('pda.favs', favKeys.value)
}
const tabs = [{ k: 'all', n: '我的功能', i: 'grid' }, { k: 'fav', n: '快捷方式', i: 'star' }] as const
const tab = ref<'all' | 'fav'>('all')
const choosing = ref(false)
const outletsOn = ref(false)
const outlets = ref<Array<{ id: number; name: string }>>([])
const counts = reactive<Record<string, number>>({})

async function pick() { outlets.value = await erp.warehouses(); outletsOn.value = true }
function change(o: { id: number; name: string }) { saveOutlet(o.id, o.name); outletsOn.value = false; refresh() }
async function drop(d: Draft) { if (await confirm('删掉这张没提交的单据？', `${d.title} ${d.sub}，扫过的内容会清掉。`, '删掉')) dropDraft(d.key) }

/** 图标右上角的待办数 */
function refresh() {
  for (const k of Object.keys(counts)) counts[k] = 0
  if (!session.token || !session.outletId) return
  const has = (k: string) => tiles.value.some((t) => t.k === k)
  // 拣货出库、放回柜里都要用，只取一次
  const waits = has('pick') ? erp.picks('wait') : Promise.resolve([])
  const jobs: Array<[string, () => Promise<number>]> = [
    ['orderIn', async () => (await erp.orderLines()).length], ['transferIn', async () => (await erp.waitIn()).length], ['transferOut', async () => (await erp.waitOut()).length],
    ['pick', async () => (await waits).length], ['putBack', async () => [...(await waits), ...(await erp.picks('picked'))].filter((o) => o.picked > 0).length], ['take', async () => (await erp.takes()).filter((t) => t.status === 1).length], ['return', async () => (await pos.aftersales({ status: 0, pageSize: 1 })).extra.pending], ['asset', async () => (await erp.assetTakes()).length],
    ['mature', async () => (await erp.batches({ location_type: 'care' })).filter((b) => b.care_left === 0 && b.remain_qty > b.locked_qty).length],
  ]
  const id = session.outletId
  for (const [k, run] of jobs) if (has(k)) run().then((n) => { if (id === session.outletId) counts[k] = n }).catch(() => {})
}
let here = false
let asked = false
/** 没允许后台运行的，锁屏一会儿就断网，收不到新订单。每次打开应用问一次 */
async function askOnce() {
  if (asked || lock.on || !session.token || !allow(PICK) || settings.notice !== 'lock' || backgroundAllowed()) return
  asked = true
  if (await confirm('允许后台运行？', '不允许的话，锁屏或切到别的应用后收不到新订单。不需要提醒的，到系统设置里关掉“新订单提醒”。', '去允许')) askBackground()
}
onShow(() => { here = true; refresh(); askOnce(); autoUpdate() })
onHide(() => { here = false })
watch(() => lock.on, (on) => { if (!on && here) askOnce() })
watch(() => notice.tick, () => { if (here) refresh() })
</script>
<style lang="scss" scoped>
.ot { height: p(52); max-width: p(240); padding-left: p(14); display: flex; align-items: center; gap: p(2); font-size: p(17); font-weight: 700; } .ge { width: p(52); height: p(52); display: flex; align-items: center; justify-content: center; }
.gs { padding: p(8) p(12); display: flex; flex-direction: column; gap: p(8); } .g1 { font-size: p(15); line-height: p(21); font-weight: 700; margin-bottom: p(6); }
.gr { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: p(8); }
.tl { position: relative; height: p(70); background: #fff; border: 1px solid $line; border-radius: p(8); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: p(4); font-size: p(15); line-height: p(21); &:active { background: $on; } }
.ct { position: absolute; top: p(6); right: p(8); min-width: p(20); height: p(20); padding: 0 p(6); border-radius: p(10); background: $red; color: #fff; font-size: p(13); line-height: p(20); font-weight: 700; text-align: center; }
.tb { height: p(56); flex: none; display: flex; background: #fff; border-top: 1px solid $line; } .ti { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: p(14); line-height: p(20); color: $sub; &.on { color: $blue; font-weight: 700; } }
.dl { width: p(44); height: p(32); display: flex; align-items: center; justify-content: flex-end; } .ol { min-height: p(52); border-bottom: 1px solid $line; }
</style>
