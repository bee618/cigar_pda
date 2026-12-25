<template>
  <p-sheet :show="show" :title="title" @update:show="emit('update:show', false)">
    <view class="col" style="gap: 20rpx">
      <text v-if="note" class="m">{{ note }}</text>
      <view v-if="pack > 1" class="st"><view class="bt" role="button" :aria-label="`减一${packUnit}`" @tap="add('a', -1)">−</view><view class="nb"><input v-model="a" class="ni" type="number" /><text>{{ packUnit }}</text></view><view class="bt" role="button" :aria-label="`加一${packUnit}`" @tap="add('a', 1)">+</view></view>
      <view class="st"><view class="bt" role="button" :aria-label="`减一${unit}`" @tap="add('b', -1)">−</view><view class="nb"><input v-model="b" class="ni" type="number" /><text>{{ unit }}</text></view><view class="bt" role="button" :aria-label="`加一${unit}`" @tap="add('b', 1)">+</view></view>
      <view v-if="pack > 1 || max !== undefined" class="row"><text class="m">合计{{ max !== undefined ? `，最多 ${max} ${unit}` : '' }}</text><text :class="['big', { 'c-red': over }]">{{ total }} {{ unit }}</text></view>
      <slot />
    </view>
    <template #foot>
      <view v-if="del" class="btn rd" role="button" @tap="emit('del')">{{ del }}</view>
      <view v-else-if="max !== undefined && total !== max" class="btn lt" role="button" @tap="set(max)">全部 {{ max }} {{ unit }}</view>
      <view :class="['btn', { dis: over || (min > 0 && total < min) }]" role="button" @tap="ok">确定</view>
    </template>
  </p-sheet>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
const props = withDefaults(defineProps<{ show: boolean; title?: string; note?: string; qty: number; pack?: number; packUnit?: string; unit?: string; max?: number; min?: number; del?: string }>(), { pack: 1, packUnit: '盒', unit: '支', min: 0 })
const emit = defineEmits(['update:show', 'ok', 'del'])
const a = ref<number | string>(0)
const b = ref<number | string>(0)
const int = (v: number | string) => Math.max(0, Math.trunc(Number(v) || 0))
function set(q: number) {
  a.value = props.pack > 1 ? Math.floor(q / props.pack) : 0
  b.value = props.pack > 1 ? q % props.pack : q
}
watch(() => props.show, (v) => v && set(props.qty), { immediate: true })
const total = computed(() => int(a.value) * (props.pack > 1 ? props.pack : 0) + int(b.value))
const over = computed(() => props.max !== undefined && total.value > props.max)
function add(k: 'a' | 'b', n: number) { const r = k === 'a' ? a : b; r.value = Math.max(0, int(r.value) + n) }
function ok() { if (!over.value && total.value >= props.min) emit('ok', total.value) }
</script>
<style lang="scss" scoped>
.st { display: flex; align-items: center; gap: p(8); }
.bt { width: p(56); height: p(52); border: 1px solid $edge; border-radius: p(8); font-size: p(26); display: flex; align-items: center; justify-content: center; &:active { background: $on; } }
.nb { flex: 1; height: p(52); display: flex; align-items: center; justify-content: center; gap: p(6); border-bottom: 2px solid $blue; font-size: p(18); }
.ni { width: p(90); height: p(48); font-size: p(28); font-weight: 700; text-align: right; }
</style>
