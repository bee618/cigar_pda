<template><view class="k" :prop="on" :change:prop="keys.set" /></template>
<script>
/** 扫描头用“键盘输出”时：在页面上直接收按键，不用点输入框，也不会弹键盘。光标在输入框里时交给输入框 */
import { emitScan } from '@/utils/scanner'
import { settings } from '@/stores/settings'
export default {
  computed: {
    on() {
      let on = settings.scanMode === 'keyboard'
      // #ifdef H5
      on = true
      // #endif
      return on
    },
  },
  methods: { onKeys(code) { emitScan(code) } },
}
</script>
<script module="keys" lang="renderjs">
export default {
  data() { return { active: false, buf: '', at: 0 } },
  mounted() { this.fn = (e) => this.key(e); document.addEventListener('keydown', this.fn) },
  beforeUnmount() { document.removeEventListener('keydown', this.fn) },
  methods: {
    set(v) { this.active = v },
    key(e) {
      const tag = document.activeElement && document.activeElement.tagName
      if (!this.active || tag === 'INPUT' || tag === 'TEXTAREA') return
      // 隐藏的页面还在栈里，只有显示着的处理
      if (!this.$el || !this.$el.offsetParent) return
      const now = Date.now()
      if (now - this.at > 300) this.buf = ''
      this.at = now
      if (e.key === 'Enter' || e.key === 'Tab') {
        const code = this.buf
        this.buf = ''
        if (code.length > 1) { e.preventDefault(); this.$ownerInstance.callMethod('onKeys', code) }
      } else if (e.key && e.key.length === 1) this.buf += e.key
    },
  },
}
</script>
<style scoped>.k { width: 1px; height: 1px; position: absolute; }</style>
