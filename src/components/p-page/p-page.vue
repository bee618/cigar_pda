<template>
  <view class="pg">
    <view class="hd">
      <slot name="head">
        <view v-if="back" class="bk" role="button" aria-label="返回" @tap="leave"><p-icon n="back" :size="24" color="#ffffff" /></view>
        <view v-else style="width: 28rpx" />
        <text class="tt f1 ell">{{ title }}</text>
        <text v-if="shop" class="sp ell">{{ session.outletName }}</text>
        <view v-if="act" :class="['ac', { dis: actDis }]" role="button" @tap="!actDis && emit('act')">{{ act }}</view>
      </slot>
    </view>
    <slot name="top" />
    <scroll-view v-if="!raw" scroll-y class="bd" :scroll-into-view="into" :lower-threshold="100" @scrolltolower="emit('more')"><slot /></scroll-view>
    <view v-else class="bd raw"><slot /></view>
    <view v-if="scan && scan.tip.text" :class="['tip', scan.tip.kind]">
      <p-icon :n="{ wait: 'cam', ok: 'ok', no: 'no', off: 'wifi' }[scan.tip.kind]" :size="24" :w="2.4" :color="scan.tip.kind === 'wait' ? '#1560bd' : '#ffffff'" />
      <view class="f1"><view class="t1">{{ scan.tip.text }}</view><view v-if="scan.tip.sub" class="t2">{{ scan.tip.sub }}</view></view>
    </view>
    <slot name="foot" />
    <view v-if="scan" class="sb">
      <view class="sl" role="button" @tap="emit('mode')">{{ mode }}<p-icon v-if="swap" n="swap" :size="15" color="#1560bd" /></view>
      <view class="si"><input v-model="text" class="in f1" :placeholder="ph" confirm-type="done" @confirm="send" />
        <view class="cm" role="button" :aria-label="text ? '确定' : '用相机扫'" @tap="text ? send() : camera()"><p-icon :n="text ? 'ok' : 'cam'" /></view></view>
    </view>
    <slot name="over" />
    <p-lock v-if="lock.on && session.token" />
    <p-keys />
  </view>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { session } from '@/stores/session'
import { lock } from '@/stores/lock'
import { back as goBack } from '@/utils/ui'
import { camera } from '@/utils/scanner'
import type { Scan } from '@/utils/use-scan'

const props = withDefaults(defineProps<{ title?: string; back?: boolean; act?: string; actDis?: boolean; shop?: boolean; raw?: boolean; scan?: Scan; mode?: string; swap?: boolean; ph?: string; into?: string; guard?: () => Promise<boolean> }>(),
  { back: true, shop: true, mode: '扫码', ph: '扫描或输入条码' })
const emit = defineEmits(['act', 'mode', 'more'])
const text = ref('')
function send() {
  const code = text.value
  text.value = ''
  props.scan && props.scan.input(code)
}
async function leave() { if (!props.guard || (await props.guard())) goBack() }
</script>
<style lang="scss" scoped>
.pg { position: relative; height: 100vh; display: flex; flex-direction: column; background: $bg; overflow: hidden; padding-top: var(--status-bar-height); }
.pg::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: var(--status-bar-height); background: $blue; }
.hd { height: p(52); flex: none; display: flex; align-items: center; background: $blue; color: #fff; }
.bk { width: p(44); height: p(52); display: flex; align-items: center; justify-content: center; }
.tt { font-size: p(18); font-weight: 700; }
.sp { font-size: p(15); max-width: p(120); padding: 0 p(8); }
.ac { height: p(52); min-width: p(48); padding: 0 p(14); font-size: p(17); font-weight: 700; display: flex; align-items: center; justify-content: center; &.dis { opacity: .5; } }
.bd { flex: 1; height: 0; min-height: 0; &.raw { display: flex; overflow: hidden; } }
.tip { flex: none; min-height: p(48); padding: p(7) p(14); display: flex; align-items: center; gap: p(10); color: #fff;
  &.wait { background: #e0ebf9; color: $blue; } &.ok { background: $green; } &.no { background: $red; } &.off { background: $amber; } }
.t1 { font-size: p(17); line-height: p(24); font-weight: 700; } .t2 { font-size: p(14); line-height: p(20); }
.sb { flex: none; height: p(60); background: #fff; border-top: 1px solid $line; padding: 0 p(10) 0 p(4); display: flex; align-items: center; gap: p(4); }
.sl { height: p(44); min-width: p(58); font-size: p(16); font-weight: 700; color: $blue; display: flex; align-items: center; justify-content: center; gap: p(2); }
.si { flex: 1; min-width: 0; height: p(44); border: 2px solid $blue; border-radius: p(22); display: flex; align-items: center; padding: 0 p(4) 0 p(14); }
.in { font-size: p(16); height: p(40); } .cm { width: p(44); height: p(40); display: flex; align-items: center; justify-content: center; }
</style>
