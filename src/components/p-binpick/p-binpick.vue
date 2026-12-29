<template>
  <p-sheet :show="show" title="选货位" @update:show="emit('update:show', false)">
    <view class="col">
      <input v-model="kw" class="inp" placeholder="货位编码" />
      <view v-for="b in list" :key="b.id" class="row r" role="button" @tap="emit('pick', b)"><view class="f1"><text class="b c-blue">{{ b.code }}</text><view class="m">{{ b.path }}</view></view><text class="m">{{ b.qty }} 支</text></view>
      <p-empty v-if="!list.length" text="没有这个货位" />
    </view>
  </p-sheet>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Bin } from '@/api/erp'
const props = defineProps<{ show: boolean; bins: Bin[]; types?: string[] }>()
const emit = defineEmits(['update:show', 'pick'])
const kw = ref('')
const list = computed(() => props.bins.filter((b) => b.effective_type !== 'rent' && (!props.types || props.types.includes(b.effective_type)) && b.code.toLowerCase().includes(kw.value.trim().toLowerCase())).slice(0, 60))
</script>
<style lang="scss" scoped>.r { min-height: p(52); border-bottom: 1px solid $line; }</style>
