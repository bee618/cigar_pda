<template>
  <p-page title="资产盘点" :scan="scan" mode="单号" ph="扫描或输入单号" :act="can('erp.asset.take.create') ? '新建' : ''" @act="openNew">
    <view class="list">
      <p-li v-for="t in list" :key="t.id" :t="t.no" :l="t.scope" :r="`${t.found} / ${t.total} 件`" @go="open(t)"><text class="m">{{ t.created_at.slice(5, 16) }} {{ t.creator_name }}{{ t.remark ? ` · ${t.remark}` : '' }}</text></p-li>
      <p-empty v-if="loaded && !list.length" :text="can('erp.asset.take.create') ? '没有要盘的单子，点右上角新建' : '没有要盘的单子，请让主管新建'" />
    </view>
    <template #over>
      <p-sheet v-model:show="newOn" title="新建资产盘点">
        <view class="col"><view>盘 {{ session.outletName }} 的全部资产。只盘几个分类的，请在后台新建。</view><view v-if="err" class="c-red b">{{ err }}</view></view>
        <template #foot><view class="btn lt" role="button" @tap="newOn = false">取消</view><view :class="['btn', { dis: busy }]" role="button" @tap="create">开始盘点</view></template>
      </p-sheet>
    </template>
  </p-page>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { erp, type AssetTake } from '@/api/erp'
import { can, session } from '@/stores/session'
import { useScan } from '@/utils/use-scan'
import { submitBill } from '@/utils/submit'
import { go } from '@/utils/ui'

const list = ref<AssetTake[]>([])
const loaded = ref(false)
const newOn = ref(false)
const busy = ref(false)
const err = ref('')
const open = (t: { id: number }) => go(`/pages/asset/count?id=${t.id}`)
const scan = useScan((code) => {
  const t = list.value.find((x) => x.no.toLowerCase() === code.toLowerCase())
  if (!t) throw new Error('没有这张盘点单，先点开盘点单再扫资产标签')
  open(t)
}, '扫单号，或直接点', () => (newOn.value ? '先关掉弹窗再扫' : ''))
function openNew() { err.value = ''; newOn.value = true }
async function create() {
  if (busy.value) return
  busy.value = true
  const r = await submitBill(() => erp.assetTakeCreate(), '资产盘点', (e) => { err.value = e.message; scan.fail(e) }, false)
  busy.value = false
  if (r) { newOn.value = false; open(r.data) }
}
onShow(async () => { list.value = await erp.assetTakes(); loaded.value = true })
</script>
