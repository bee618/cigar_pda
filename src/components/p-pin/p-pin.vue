<template>
  <p-sheet :show="show" title="输入操作密码" @update:show="emit('update:show', false)">
    <view class="col"><text v-if="note" class="m">{{ note }}</text><input v-model="pin" class="inp" password type="number" maxlength="8" placeholder="我的操作密码（4 到 8 位数字）" @confirm="ok" /></view>
    <template #foot><view :class="['btn', { dis: busy || !/^\d{4,8}$/.test(pin) }]" role="button" @tap="ok">确定</view></template>
  </p-sheet>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'
import { pos } from '@/api/pos'
const props = defineProps<{ show: boolean; note?: string }>()
const emit = defineEmits(['update:show', 'ok'])
const pin = ref('')
const busy = ref(false)
watch(() => props.show, () => (pin.value = ''))
async function ok() {
  if (busy.value || !/^\d{4,8}$/.test(pin.value)) return
  busy.value = true
  try { await pos.checkPin(pin.value); emit('ok', pin.value) } catch { pin.value = '' } finally { busy.value = false }
}
</script>
