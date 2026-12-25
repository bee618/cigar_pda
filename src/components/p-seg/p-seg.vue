<template><view class="sg"><view v-for="o in items" :key="o.k" :class="['s', { on: o.k === modelValue }]" role="button" :aria-pressed="o.k === modelValue" @tap="emit('update:modelValue', o.k)">{{ o.n }}</view></view></template>
<script setup lang="ts">
defineProps<{ modelValue: string | number; items: Array<{ k: string | number; n: string }> }>()
const emit = defineEmits(['update:modelValue'])
</script>
<style lang="scss" scoped>
.sg { display: flex; border: 1px solid $blue; border-radius: p(8); overflow: hidden; background: #fff; }
.s { flex: 1; height: p(44); font-size: p(15); color: $blue; display: flex; align-items: center; justify-content: center; white-space: nowrap; &.on { background: $blue; color: #fff; font-weight: 700; } }
</style>
