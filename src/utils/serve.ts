import type { PickOrder } from '@/api/erp'
import { orderLabel } from '@/stores/notice'
import { settings } from '@/stores/settings'
import { confirm } from './ui'

/** 拣完后要不要标记上齐：设置里开了“拣完自动上齐”的不问 */
export const wantServe = async (list: PickOrder[]): Promise<boolean> =>
  settings.autoServe || confirm(list.length > 1 ? `${list.length} 张店内订单拣完了，都上齐了吗？` : '拣完了，已经上齐了吗？', `${list.map(orderLabel).join('、')}。上齐后不能再放回柜里，要退货走售后。`, '已上齐', '还没有')

/** 拣完的订单下一步做什么 */
export const nextText = (o: PickOrder) => {
  if (o.delivery_mode === 'pickup') return '已自动备货完成，等顾客来取'
  if (o.delivery_mode !== 'dine_in') return '可以打包发货了'
  // 开了自动上齐的没有「标记上齐」按钮：这里是正在标记，或没标记成功、开开关以前拣完的
  if (o.ask_serve) return settings.autoServe ? '还没标记上齐，可以在 iPad 上确认' : '送到桌上后，标记上齐'
  return o.fulfil_status === 2 ? '已上齐' : '拣的已上齐，其他商品在 iPad 上确认'
}
