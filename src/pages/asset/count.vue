<template>
  <p-page title="资产盘点" :act="can('erp.asset.take.finish') ? '完成' : ''" :act-dis="!take" :scan="scan" mode="扫码" ph="扫描或输入资产编号" @act="review">
    <template #top>
      <p-info v-if="take" :rows="[['盘点单', take.no], ['分类', take.scope, 'ink'], ['多出', `${take.extra} 件`, take.extra ? 'ink' : 'sub']]" :cnt="`${take.found}/${take.total}`" sub="盘到 / 应盘" />
      <view class="cur"><text class="m">现在的位置</text><input v-model="place" class="f1 pl" placeholder="不填就只记盘到" maxlength="100" /><view v-if="place" class="x" role="button" aria-label="清掉位置" @tap="place = ''"><p-icon n="no" :size="18" color="#535a64" /></view></view>
      <view class="bar"><p-seg v-model="tab" :items="[{ k: 'wait', n: `没盘 ${waits.length}` }, { k: 'found', n: `盘到 ${founds.length}` }]" /></view>
    </template>
    <view class="list">
      <p-li v-for="i in rows" :key="i.id" :t="i.name" :l="[i.no, i.brand, i.model].filter(Boolean).join(' · ')" :r="i.keeper_name" :on="i.id === last" @go="edit = i">
        <template #tag><text v-if="i.is_extra" class="tag w">账上在 {{ i.book_outlet_name }}</text><text v-else-if="i.moved" class="tag w">位置不同</text></template>
        <text class="m">账上位置 {{ i.book_place || '没填' }}{{ i.place && i.place !== i.book_place ? `，实际 ${i.place}` : '' }}</text>
      </p-li>
      <p-empty v-if="take && !rows.length" :text="tab === 'wait' ? '都盘到了' : '还没盘，扫资产标签'" />
    </view>
    <template #over>
      <p-sheet :show="!!edit" :title="edit?.name" @update:show="edit = null">
        <view v-if="edit" class="col"><view class="m">{{ edit.no }}</view>
          <view v-if="edit.result === 1">{{ edit.is_extra ? '不是这个门店的，扫错了可以去掉。' : '点错了可以改回没盘。' }}</view>
          <view v-else>看到了实物，但标签坏了扫不了，可以手工记成盘到{{ place ? `，位置记“${place}”` : '' }}。</view></view>
        <template #foot><view class="btn lt" role="button" @tap="edit = null">取消</view><view :class="['btn', { dis: busy }]" role="button" @tap="mark">{{ edit?.result !== 1 ? '手工盘到' : edit?.is_extra ? '去掉' : '改回没盘' }}</view></template>
      </p-sheet>
      <p-sheet v-model:show="reviewOn" title="完成盘点">
        <view class="col">
          <view>盘到 {{ take?.found }} 件{{ take?.extra ? `，多出 ${take.extra} 件` : '' }}。</view>
          <view v-if="waits.length" class="b c-red">还有 {{ waits.length }} 件没盘，完成后记成“没盘到”。</view>
          <view class="m">完成后不能再改。位置不对、找不到的，在后台“资产盘点”里转移或处置。</view>
          <view v-if="err" class="c-red b">{{ err }}</view>
        </view>
        <template #foot><view class="btn lt" role="button" @tap="reviewOn = false">接着盘</view><view :class="['btn', { dis: busy }]" role="button" @tap="finish">完成</view></template>
      </p-sheet>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { erp, type AssetItem, type AssetTakeDetail } from '@/api/erp'
import { can } from '@/stores/session'
import { useScan } from '@/utils/use-scan'
import { submitBill } from '@/utils/submit'
import { back, toast } from '@/utils/ui'

const id = ref(0)
const take = ref<AssetTakeDetail | null>(null)
/** 填了以后每扫一件都记这个位置，换房间时改 */
const place = ref('')
const tab = ref<string | number>('wait')
const last = ref(0)
const edit = ref<AssetItem | null>(null)
const reviewOn = ref(false)
const busy = ref(false)
const err = ref('')

const waits = computed(() => (take.value?.items || []).filter((i) => i.result === 0))
/** 刚盘到的在最前 */
const founds = computed(() => (take.value?.items || []).filter((i) => i.result === 1).sort((a, b) => (b.counted_at || '').localeCompare(a.counted_at || '') || b.id - a.id))
const rows = computed(() => (tab.value === 'wait' ? waits.value : founds.value))

async function load() { take.value = await erp.assetTake(id.value) }

const scan = useScan(async (code) => {
  const at = place.value.trim()
  const r = await erp.assetScan(id.value, code, at)
  const t = take.value!
  const n = t.items.findIndex((i) => i.id === r.item.id)
  if (n < 0) t.items.push(r.item)
  else t.items[n] = r.item
  Object.assign(t, { found: r.found, total: r.total, extra: r.extra })
  last.value = r.item.id
  tab.value = 'found'
  if (r.item.is_extra) return [`${r.item.name} 账上在 ${r.item.book_outlet_name}`, '记成多出']
  return [`${r.item.name}${r.repeat ? ' 已经盘过' : ''}`, r.item.moved ? `账上位置 ${r.item.book_place || '没填'}，实际 ${r.item.place}` : `盘到 ${r.found} / ${r.total}`]
}, '扫资产标签', () => (edit.value || reviewOn.value ? '先关掉弹窗再扫' : !take.value ? '还没加载完' : ''))

async function mark() {
  const i = edit.value
  if (!i || busy.value) return
  busy.value = true
  const found = i.result !== 1
  const r = await submitBill(() => erp.assetCount(id.value, { item_id: i.id, found: found ? 1 : 0, place: found ? place.value.trim() : '', remark: found ? '手工盘到' : '' }), '资产盘点', (e) => scan.fail(e), false)
  busy.value = false
  if (!r) return
  edit.value = null
  await load()
}
/** 别人可能也在盘，先取最新的再确认 */
async function review() { err.value = ''; await load(); reviewOn.value = true }
async function finish() {
  if (busy.value) return
  busy.value = true
  const r = await submitBill(() => erp.assetFinish(id.value), '资产盘点', (e) => { err.value = e.message; scan.fail(e) })
  busy.value = false
  if (!r) return
  toast('盘点完成')
  back()
}
onLoad((q: any) => { id.value = Number(q.id); load() })
</script>
<style lang="scss" scoped>
.cur { flex: none; min-height: p(44); display: flex; align-items: center; gap: p(8); padding: 0 p(14); background: #fff; border-bottom: 1px solid $line; }
.pl { height: p(40); font-size: p(16); } .x { width: p(40); height: p(40); display: flex; align-items: center; justify-content: center; }
</style>
