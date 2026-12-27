<template>
  <p-sheet :show="show" :title="draw ? '画手势确认' : '输入数字密码'" @update:show="emit('update:show', false)">
    <view class="col">
      <text v-if="note" class="m">{{ note }}</text>
      <template v-if="draw">
        <view :class="['m', 'tc', { 'c-red': err }]">{{ busy ? '正在核对' : err || '画你的手势' }}</view>
        <p-gesture ref="pad" :busy="busy" @start="err = ''" @done="gesture" />
      </template>
      <input v-else v-model="pin" class="inp" password type="number" maxlength="8" placeholder="数字密码（4 到 8 位）" @confirm="ok" />
      <view v-if="lock.has" class="link jc" role="button" @tap="swap">{{ draw ? '改用数字密码' : '改用手势' }}</view>
    </view>
    <template v-if="!draw" #foot><view :class="['btn', { dis: busy || !/^\d{4,8}$/.test(pin) }]" role="button" @tap="ok">确定</view></template>
  </p-sheet>
</template>
<script setup lang="ts">
/** 确认身份：按系统设置的“确认方式”画手势或输操作密码，可以当场换另一种。核对通过后发出 ok，带上提交时要再交一次的凭证 */
import { ref, watch } from 'vue'
import { pos, type Proof } from '@/api/pos'
import { lock } from '@/stores/lock'
import { settings } from '@/stores/settings'
const props = defineProps<{ show: boolean; note?: string }>()
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'ok', v: Proof): void }>()
const pin = ref('')
const byDraw = () => lock.has && settings.confirmBy === 'gesture'
const draw = ref(byDraw())
const err = ref('')
const busy = ref(false)
const pad = ref<any>(null)
watch(() => props.show, () => { pin.value = ''; err.value = ''; draw.value = byDraw() })
function swap() { draw.value = !draw.value; pin.value = ''; err.value = '' }
async function gesture(value: string) {
  if (value.length < 4) { err.value = '至少连 4 个点'; return pad.value.fail() }
  busy.value = true
  try {
    const proof: Proof = { type: 'gesture', value }
    await pos.checkProof(proof)
    emit('ok', proof)
  } catch (e: any) { err.value = e.message; pad.value?.fail() } finally { busy.value = false }
}
async function ok() {
  if (busy.value || !/^\d{4,8}$/.test(pin.value)) return
  busy.value = true
  try {
    const proof: Proof = { type: 'pin', value: pin.value }
    await pos.checkProof(proof)
    emit('ok', proof)
  } catch { pin.value = '' } finally { busy.value = false }
}
</script>
<style lang="scss" scoped>.tc { text-align: center; } .jc { justify-content: center; }</style>
