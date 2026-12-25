<template><view class="kv" :role="arr ? 'button' : undefined" @tap="emit('go')"><text class="k">{{ k }}</text><view :class="['v', 'f1', c]"><slot><text class="ell">{{ v }}</text></slot><p-icon v-if="arr" n="right" :size="18" color="#535a64" /></view></view></template>
<script setup lang="ts">
withDefaults(defineProps<{ k: string; v?: string | number; c?: string; arr?: boolean }>(), { c: '' })
const emit = defineEmits(['go'])
</script>
<style lang="scss" scoped>
.kv { min-height: p(48); display: flex; align-items: center; gap: p(12); border-bottom: 1px solid $line; padding: 0 p(14); background: #fff; }
.k { font-size: p(16); white-space: nowrap; } .v { font-size: p(16); color: $sub; display: flex; align-items: center; justify-content: flex-end; gap: p(4); text-align: right; &.blue { color: $blue; } &.red { color: $red; } &.green { color: $green; } &.ink { color: $ink; } }
</style>
