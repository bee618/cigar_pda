<template><view class="in"><view class="f1"><view v-for="r in rows" :key="r[0]" class="r" @tap="r[3] && emit('go', r[3])"><text class="k">{{ r[0] }}</text><text :class="['v f1 ell', r[2]]">{{ r[1] }}</text></view></view><view v-if="cnt !== undefined" class="n"><view class="c">{{ cnt }}</view><view class="m">{{ sub }}</view></view></view></template>
<script setup lang="ts">
/** 单据抬头。rows：[名称, 值, 颜色类, 点了发 go 事件的参数] */
defineProps<{ rows: Array<Array<string>>; cnt?: string | number; sub?: string }>()
const emit = defineEmits(['go'])
</script>
<style lang="scss" scoped>.in { background: #fff; padding: p(8) p(14); border-bottom: 1px solid $line; display: flex; align-items: center; gap: p(10); flex: none; } .r { display: flex; font-size: p(15); line-height: p(25); } .k { width: p(70); flex: none; color: $sub; } .v { color: $blue; font-weight: 500; &.ink { color: $ink; } &.sub { color: $sub; } } .n { text-align: right; } .c { font-size: p(24); line-height: p(32); font-weight: 700; }</style>
