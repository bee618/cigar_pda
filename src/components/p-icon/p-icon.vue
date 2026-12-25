<template><image :src="src" class="ic" :style="{ width: size * 2.0833 + 'rpx', height: size * 2.0833 + 'rpx' }" mode="aspectFit" /></template>
<script setup lang="ts">
import { computed } from 'vue'
import { ICONS } from './icons'
const props = withDefaults(defineProps<{ n: string; size?: number; color?: string; w?: number }>(), { size: 22, color: '#15181d', w: 2 })
const src = computed(() => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${props.color}" stroke-width="${props.w}" stroke-linecap="round" stroke-linejoin="round">${ICONS[props.n]}</svg>`))
</script>
<style scoped>.ic { flex: none; display: block; }</style>
