<template>
  <!-- 登录验证码（后台“登录安全”开启时）：图形验证码 / 拼图滑块，与后台登录页同一套接口 -->
  <view v-if="cap" class="cap">
    <view v-if="cap.type === 'image'" class="card box">
      <input v-model="code" maxlength="8" placeholder="验证码" style="flex:1" @input="emitCode" />
      <image :src="cap.image" mode="aspectFit" class="cimg" :style="{ width: (cap.width || 120) + 'px', height: (cap.height || 44) + 'px' }" @tap="load()" />
    </view>
    <view v-else-if="cap.type === 'slider'" class="sld">
      <view v-if="!open || passed" :class="['card', 'box', 'trg', { ok: passed }]" @tap="openPanel">{{ passed ? '✓ 验证通过' : '点击进行安全验证' }}</view>
      <view v-else class="card pnl">
        <view class="row between" style="margin-bottom:12rpx"><text class="h">请完成安全验证</text><text class="m" @tap="load(true)">换一张</text></view>
        <view class="bgw" :style="{ width: cap.width + 'px', height: cap.height + 'px' }">
          <image :src="cap.background" class="bgi" :style="{ width: cap.width + 'px', height: cap.height + 'px' }" />
          <image :src="cap.piece" class="pc" :style="{ left: off + 'px', top: cap.y + 'px', width: size + 'px', height: size + 'px' }" />
          <view v-if="failed" class="fail">验证失败，请重试</view>
        </view>
        <view class="trk" :style="{ width: cap.width + 'px' }">
          <view class="fil" :style="{ width: off + size / 2 + 'px' }"></view>
          <text class="tip">{{ busy ? '验证中…' : '按住滑块向右拖动，完成拼图' }}</text>
          <view class="hdl" :style="{ left: off + 'px', width: size + 'px' }" @touchstart.stop="start" @touchmove.stop.prevent="move" @touchend.stop="end" @touchcancel.stop="end" @mousedown.stop.prevent="mouseStart">›</view>
        </view>
      </view>
    </view>
    <view v-else class="m" style="margin-bottom:20rpx">当前验证码类型（{{ cap.type }}）店员端暂不支持，请联系管理员改为图形验证码或拼图滑块</view>
  </view>
</template>
<script>
import { http } from '../../utils/http'
/**
 * 用法：<fx-captcha ref="cap" :username="username" v-model="captcha" />
 * v-model 值：null（还没完成）或 { key, code }，登录时作为 captcha_key / captcha_code 提交；
 * 登录失败后调用 this.$refs.cap.load() 换一张（验证码只能校验一次）。
 */
export default {
  props: { username: { type: String, default: '' }, modelValue: { type: Object, default: null } },
  emits: ['update:modelValue', 'required'],
  data() { return { cap: null, code: '', open: false, passed: false, failed: false, busy: false, off: 0, at: 0 } },
  computed: {
    size() { return Number((this.cap && this.cap.piece_size) || 56) },
    max() { return Number((this.cap && this.cap.width) || 300) - this.size },
  },
  mounted() { this.load() },
  methods: {
    /** 查询是否需要验证码，需要时取一张。keepOpen：滑块面板保持展开 */
    async load(keepOpen = false) {
      try {
        const r = await http.get('system/auth/captcha', { username: this.username || undefined }, { toast: false, anonymous: true })
        this.cap = r && r.required ? r.captcha : null
      } catch (e) { this.cap = null }
      this.at = Date.now()
      this.code = ''; this.off = 0; this.failed = false; this.passed = false
      this.open = keepOpen && !!this.cap && this.cap.type === 'slider'
      this.$emit('required', !!this.cap)
      this.$emit('update:modelValue', null)
    },
    emitCode() { this.$emit('update:modelValue', this.cap && this.code.trim() ? { key: this.cap.key, code: this.code.trim() } : null) },
    openPanel() {
      if (this.passed) return
      // 验证码 2 分钟过期：停留久了先换一张
      if (Date.now() - this.at > 90000) return this.load(true)
      this.open = true
    },
    x(e) { const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e; return Number(t.clientX !== undefined ? t.clientX : t.pageX) || 0 },
    start(e) { if (this.busy || this.passed) return; this.failed = false; this.drag = true; this.sx = this.x(e); this.so = this.off; this.st = Date.now() },
    move(e) { if (!this.drag) return; this.off = Math.max(0, Math.min(this.max, this.so + this.x(e) - this.sx)) },
    // 网页版用鼠标拖动
    mouseStart(e) {
      this.start(e)
      // #ifdef H5
      const mv = (ev) => this.move(ev)
      const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); this.end() }
      window.addEventListener('mousemove', mv)
      window.addEventListener('mouseup', up)
      // #endif
    },
    /** 松手立即提交校验：通过换一次性票据，登录时 captcha_key = 票据、captcha_code = ticket；失败换一张 */
    async end() {
      if (!this.drag || !this.cap) return
      this.drag = false
      if (this.off < 4) { this.off = 0; return }
      this.busy = true
      try {
        const r = await http.post('system/auth/captcha/verify', { key: this.cap.key, code: Math.round(this.off) + ':' + (Date.now() - this.st) }, { toast: false, anonymous: true })
        if (r && r.passed && r.ticket) {
          this.passed = true; this.open = false
          this.$emit('update:modelValue', { key: r.ticket, code: 'ticket' })
          return
        }
        this.failed = true
      } catch (e) {
        this.failed = true
        uni.showToast({ title: (e && e.message) || '验证失败，请重试', icon: 'none' })
      } finally { this.busy = false }
      setTimeout(() => this.load(true), 700)
    },
  },
}
</script>
<style>
.cap{width:100%}
.box{width:100%;box-sizing:border-box;margin-bottom:20rpx;padding:0 16rpx 0 32rpx;height:104rpx;display:flex;align-items:center;gap:16rpx}
.cimg{flex:none;border-radius:12rpx;background:#f2f3f5}
.trg{justify-content:center;color:#40444b}.trg.ok{color:#2e7d32;border-color:#2e7d32}
.pnl{width:100%;box-sizing:border-box;margin-bottom:20rpx;padding:24rpx;display:flex;flex-direction:column;align-items:center}
.pnl > .row{width:100%}
.bgw{position:relative;border-radius:12rpx;overflow:hidden;background:#f2f3f5}
.bgi{display:block}
.pc{position:absolute}
.fail{position:absolute;left:0;right:0;bottom:0;line-height:64rpx;text-align:center;color:#fff;background:rgba(192,57,43,.85);font-size:28rpx}
.trk{position:relative;height:88rpx;margin-top:20rpx;border-radius:44rpx;background:#f2f3f5;overflow:hidden}
.fil{position:absolute;left:0;top:0;bottom:0;background:#fdf3e1}
.tip{position:absolute;left:0;right:0;top:0;line-height:88rpx;text-align:center;font-size:28rpx;color:#6b7078}
.hdl{position:absolute;top:0;height:88rpx;line-height:84rpx;text-align:center;border-radius:44rpx;background:#111;color:#fff;font-size:44rpx;font-weight:700}
</style>
