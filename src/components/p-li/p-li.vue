<template><view :class="['li', { on }]" role="button" @tap="emit('go')"><view class="row"><text class="t f1 ell">{{ t }}</text><slot name="tag" /></view><view class="row"><text class="m f1">{{ l }}</text><text class="m">{{ r }}</text></view><slot /></view></template>
<script setup lang="ts">
defineProps<{ t: string; l?: string; r?: string; on?: boolean }>()
const emit = defineEmits(['go'])
</script>
<style lang="scss" scoped>.li { background: #fff; border-top: 1px solid $line; border-bottom: 1px solid $line; padding: p(10) p(14); display: flex; flex-direction: column; gap: p(4); min-height: p(48); &.on, &:active { background: $on; } } .t { font-size: p(17); font-weight: 700; color: $blue; }</style>
