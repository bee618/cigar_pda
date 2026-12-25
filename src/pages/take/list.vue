<template>
  <p-page title="盘点单" :scan="scan" mode="单号" ph="扫描或输入单号">
    <view class="list">
      <p-li v-for="t in list" :key="t.id" :t="t.no" :l="t.scope" :r="`${t.counted_count} / ${t.line_count} 行`" @go="open(t)"><template #tag><text :class="['tag', t.status === 1 ? 'w' : 'u']">{{ t.status_text }}</text></template><text v-if="t.remark" class="m">{{ t.remark }}</text></p-li>
      <p-empty v-if="loaded && !list.length" text="没有要盘的单子。盘点单在后台新建，或者用快速盘点" />
    </view>
  </p-page>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { erp, type Take } from '@/api/erp'
import { useScan } from '@/utils/use-scan'
import { go, toast } from '@/utils/ui'

const list = ref<Take[]>([])
const loaded = ref(false)
function open(t: Take) { if (t.status === 1) go(`/pages/take/count?id=${t.id}`); else toast('已经提交，等后台审核') }
const scan = useScan((code) => {
  const t = list.value.find((x) => x.no.toLowerCase() === code.toLowerCase())
  if (!t) throw new Error('没有这张盘点单')
  open(t)
}, '扫单号，或直接点')
onShow(async () => { list.value = await erp.takes(); loaded.value = true })
</script>
