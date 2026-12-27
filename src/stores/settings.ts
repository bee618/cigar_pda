import { reactive, watch } from 'vue'

export interface Settings {
  /** broadcast 系统广播（推荐）；keyboard 键盘输出 */
  scanMode: 'broadcast' | 'keyboard'
  /** 广播名和取值的字段名，iData 出厂是这两个 */
  scanAction: string
  scanExtra: string
  /** 扫一次加 1 支 / 1 盒。单支和整盒是同一个条码，要靠这个区分 */
  step: 'pcs' | 'pack'
  /** 入库、调拨扫到商品就直接填满还差的数量 */
  fill: boolean
  /** 店内订单拣完：开 = 直接标记上齐，关 = 弹窗询问 */
  autoServe: boolean
  /** 入库时指导放到哪个货位 */
  guide: boolean
  /** 扫码提示音：扫对、流程结束、扫错三种 */
  sound: boolean
  /** 语音播报扫码结果：all 都读；error 只读错误；off 不读 */
  voice: 'all' | 'error' | 'off'
  vibrate: boolean
  /** 离开应用多少分钟后，回来要画手势 */
  lockAfter: number
  /** 换会员、退货、招待出库这些要确认本人的，用手势还是数字的操作密码 */
  confirmBy: 'gesture' | 'pin'
  /** 新订单提醒：lock 锁屏也提醒；on 只在打开应用时；off 不提醒 */
  notice: 'lock' | 'on' | 'off'
  /** 应用开着时，新订单响铃 */
  ring: boolean
  /** 锁屏时收到新订单，点亮屏幕 */
  light: boolean
}

const DEFAULTS: Settings = {
  scanMode: 'broadcast', scanAction: 'android.intent.action.SCANRESULT', scanExtra: 'value',
  step: 'pcs', fill: false, autoServe: false, guide: true, sound: true, voice: 'all', vibrate: true, lockAfter: 5, confirmBy: 'gesture', notice: 'lock', ring: true, light: true,
}

export const settings = reactive<Settings>({ ...DEFAULTS, ...(uni.getStorageSync('pda.settings') || {}) })

watch(settings, () => uni.setStorageSync('pda.settings', { ...settings }), { deep: true })
