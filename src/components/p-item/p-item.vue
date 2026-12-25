<template>
  <view :class="['it', { on }]">
    <view class="hd1">
      <view class="pic"><image v-if="img" class="im" :src="thumb(img)" mode="aspectFill" /><p-icon v-else n="cig" :size="28" :w="1.6" color="#6b4526" /></view>
      <view class="f1"><view class="nm">{{ name }}</view><view class="cd"><text class="m">{{ code }}</text><slot name="tag" /></view></view>
      <view class="qt" :role="edit ? 'button' : undefined" @tap="edit && emit('qty')">
        <view><text :class="['n', nc]">{{ num }}</text><text class="u"> {{ unit }}</text></view><view v-if="sub" class="m">{{ sub }}</view>
      </view>
    </view>
    <view v-if="cols && cols.length" class="cols"><view v-for="c in cols" :key="c[0]" class="m f1">{{ c[0] }} <text :class="['v', c[2]]">{{ c[1] }}</text></view></view>
    <slot />
  </view>
</template>
<script setup lang="ts">
import { thumb } from '@/utils/thumb'

/** 单据里的一行商品。cols：[名称, 值, 颜色类]；edit = 点数量可以改 */
defineProps<{ name: string; code?: string; img?: string; num: number | string; unit?: string; sub?: string; cols?: Array<Array<string | number>>; on?: boolean; edit?: boolean; nc?: string }>()
const emit = defineEmits(['qty'])
</script>
<style lang="scss" scoped>
.it { background: #fff; border-top: 1px solid $line; border-bottom: 1px solid $line; padding: p(9) p(14); display: flex; flex-direction: column; gap: p(5); &.on { background: $on; } }
.hd1 { display: flex; gap: p(10); align-items: flex-start; }
.pic { width: p(48); height: p(48); border-radius: p(6); background: #f1e9df; display: flex; align-items: center; justify-content: center; overflow: hidden; flex: none; } .im { width: 100%; height: 100%; }
.nm { font-size: p(16); line-height: p(22); font-weight: 700; } .cd { display: flex; flex-wrap: wrap; gap: p(2) p(6); align-items: center; }
.qt { text-align: right; min-width: p(64); min-height: p(48); } .n { font-size: p(26); line-height: p(32); font-weight: 700; color: $blue; &.green { color: $green; } &.red { color: $red; } &.ink { color: $ink; } } .u { font-size: p(14); color: $sub; }
.cols { display: flex; gap: p(6); } .v { color: $ink; font-weight: 500; &.red { color: $red; } &.green { color: $green; } }
</style>
