<template>
  <view v-if="show" class="mk" @tap="close">
    <view class="sh" @tap.stop>
      <view v-if="title" class="row"><text class="h2">{{ title }}</text><view class="x" role="button" aria-label="关闭" @tap="close"><p-icon n="no" color="#535a64" /></view></view>
      <scroll-view scroll-y class="sc"><slot /></scroll-view>
      <view v-if="$slots.foot" class="row"><slot name="foot" /></view>
    </view>
  </view>
</template>
<script setup lang="ts">
defineProps<{ show: boolean; title?: string }>()
const emit = defineEmits(['update:show'])
const close = () => emit('update:show', false)
</script>
<style lang="scss" scoped>
.mk { position: fixed; left: 0; right: 0; top: 0; bottom: 0; background: rgba(10, 16, 26, .55); z-index: 50; display: flex; align-items: flex-end; }
.sh { width: 100%; max-height: 88vh; background: #fff; border-radius: p(14) p(14) 0 0; padding: p(12) p(14) p(14); display: flex; flex-direction: column; gap: p(10); }
.sc { max-height: 64vh; } .x { width: p(44); height: p(40); display: flex; align-items: center; justify-content: flex-end; }
</style>
