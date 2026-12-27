<template>
  <view class="gp" aria-label="手势，连接九个点" @touchstart.stop.prevent="start" @touchmove.stop.prevent="move" @touchend.stop.prevent="end" @touchcancel.stop.prevent="end">
    <view v-for="(l, i) in lines" :key="i" :class="['ln', { bad }]" :style="l" />
    <view v-for="n in 9" :key="n" class="ce"><view :class="['dt', { on: path.includes(n), bad: bad && path.includes(n) }]"><view class="in" /></view></view>
  </view>
</template>
<script setup lang="ts">
/** 九宫格手势：点从左到右、从上到下是 1~9，画完发出经过的点，例如 "14789" */
import { computed, getCurrentInstance, ref } from 'vue'

const props = defineProps<{ busy?: boolean }>()
const emit = defineEmits<{ (e: 'done', v: string): void; (e: 'start'): void }>()
const me = getCurrentInstance()!.proxy
const path = ref<number[]>([])
const bad = ref(false)
const size = ref(0)
/** 手指现在的位置，相对左上角 */
const at = ref<{ x: number; y: number } | null>(null)
let left = 0
let top = 0
let drawing = false
let timer: ReturnType<typeof setTimeout> | null = null

const center = (n: number) => ({ x: (((n - 1) % 3) + 0.5) * (size.value / 3), y: (Math.floor((n - 1) / 3) + 0.5) * (size.value / 3) })
const lines = computed(() => {
  const points = path.value.map(center)
  if (at.value && points.length) points.push(at.value)
  return points.slice(1).map((b, i) => {
    const a = points[i]
    return `left:${a.x}px;top:${a.y - 2}px;width:${Math.hypot(b.x - a.x, b.y - a.y)}px;transform:rotate(${Math.atan2(b.y - a.y, b.x - a.x)}rad)`
  })
})

function clear() {
  if (timer) clearTimeout(timer)
  timer = null
  path.value = []
  at.value = null
  bad.value = false
}
/** 画错了：变红，过一会儿自动清掉 */
function fail() {
  bad.value = true
  if (timer) clearTimeout(timer)
  timer = setTimeout(clear, 800)
}
defineExpose({ clear, fail })

function start(e: TouchEvent) {
  if (props.busy) return
  clear()
  emit('start')
  drawing = true
  const t = e.touches[0]
  uni.createSelectorQuery().in(me).select('.gp').boundingClientRect((r) => {
    const rect = r as UniApp.NodeInfo
    left = rect.left!
    top = rect.top!
    size.value = rect.width!
    put(t.clientX, t.clientY)
  }).exec()
}
function move(e: TouchEvent) {
  if (drawing && size.value) put(e.touches[0].clientX, e.touches[0].clientY)
}
function put(cx: number, cy: number) {
  if (!drawing) return
  const x = cx - left
  const y = cy - top
  at.value = { x, y }
  for (let n = 1; n <= 9; n++) {
    const c = center(n)
    if (path.value.includes(n) || Math.hypot(c.x - x, c.y - y) > size.value * 0.11) continue
    // 直着跨过中间的点，中间那个也算上
    const last = path.value[path.value.length - 1]
    if (last) {
      const mid = (last + n) / 2
      const a = center(last)
      if (Number.isInteger(mid) && !path.value.includes(mid) && Math.abs(center(mid).x - (a.x + c.x) / 2) < 1 && Math.abs(center(mid).y - (a.y + c.y) / 2) < 1) path.value.push(mid)
    }
    path.value.push(n)
    // #ifdef APP-PLUS
    plus.device.vibrate(15)
    // #endif
  }
}
function end() {
  if (!drawing) return
  drawing = false
  at.value = null
  if (path.value.length) emit('done', path.value.join(''))
}
</script>
<style lang="scss" scoped>
.gp { position: relative; width: p(264); height: p(264); margin: 0 auto; display: flex; flex-wrap: wrap; }
.ce { width: 33.33%; height: 33.33%; display: flex; align-items: center; justify-content: center; }
.dt { position: relative; width: p(56); height: p(56); border-radius: 50%; border: 2px solid $edge; background: #fff; display: flex; align-items: center; justify-content: center; &.on { border-color: $blue; background: $on; } &.bad { border-color: $red; background: #fae1de; } }
.in { width: p(14); height: p(14); border-radius: 50%; background: $edge; } .on .in { background: $blue; } .bad .in { background: $red; }
.ln { position: absolute; height: 4px; border-radius: 2px; background: $blue; transform-origin: 0 50%; z-index: 1; opacity: .7; &.bad { background: $red; } }
</style>
