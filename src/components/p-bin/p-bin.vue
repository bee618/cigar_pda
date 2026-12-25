<template><view class="bn"><text class="c">{{ code }}</text><text class="m">{{ zone }}</text><view class="f1" /><slot /></view></template>
<script setup lang="ts">defineProps<{ code: string; zone?: string }>()</script>
<style lang="scss" scoped>.bn { display: flex; align-items: center; gap: p(8); padding: p(2) p(14) 0; min-height: p(28); } .c { font-size: p(18); font-weight: 700; color: $blue; }</style>
