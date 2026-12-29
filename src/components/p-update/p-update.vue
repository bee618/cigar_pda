<template>
  <view v-if="update.show && r" class="mk">
    <view class="bx">
      <text class="h2">新版本 {{ r.version_name }}</text>
      <scroll-view v-if="r.notes" scroll-y class="nt"><text>{{ r.notes }}</text></scroll-view>
      <view class="tp">{{ tip }}</view>
      <view v-if="!update.file && update.loading" class="bar"><view class="in" :style="{ width: `${update.percent}%` }" /></view>
      <view v-if="update.error" class="er">{{ update.error }}</view>
      <view class="row">
        <view v-if="!r.is_force" class="btn lt" role="button" @tap="laterUpdate">稍后</view>
        <view :class="['btn', { dis: update.loading }]" role="button" @tap="runUpdate">{{ label }}</view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { laterUpdate, runUpdate, update } from '@/stores/update'

const r = computed(() => update.release)
const tip = computed(() => {
  const how = r.value?.type === 'apk' ? '点“安装”后，在系统弹出的界面里再点一次“安装”。' : '点“重启更新”，几秒就好，没提交的单据还在。'
  return r.value?.is_force ? `这个版本必须更新。${how}` : how
})
const label = computed(() => {
  if (update.file) return r.value?.type === 'apk' ? '安装' : '重启更新'
  return update.loading ? `正在下载 ${update.percent}%` : '重新下载'
})
</script>
<style lang="scss" scoped>
.mk { position: fixed; left: 0; right: 0; top: 0; bottom: 0; background: rgba(10, 16, 26, .55); z-index: 55; display: flex; align-items: center; justify-content: center; padding: p(20); }
.bx { width: 100%; background: #fff; border-radius: p(14); padding: p(18) p(16) p(16); display: flex; flex-direction: column; gap: p(12); }
.nt { max-height: 40vh; font-size: p(15); line-height: 1.6; white-space: pre-line; }
.tp { font-size: p(13); color: #4a5563; line-height: 1.5; }
.er { font-size: p(13); color: #b3271e; }
.bar { height: p(6); border-radius: p(3); background: #e3e7ec; overflow: hidden; } .in { height: 100%; background: #1560bd; }
</style>
