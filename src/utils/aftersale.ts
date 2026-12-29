import { pos, RETURNS, type Aftersale, type Order, type RefundInfo } from '@/api/pos'
import { back, confirm, yuan } from './ui'

/** 上齐、取走、送达以后才能售后，没上齐的是取消订单 */
export const canAftersale = (o: Order) => o.fulfil_status === 2 && o.status !== 3

/** 退到哪里；不能原路退回的只能选后两种 */
export const refundWays = (info: RefundInfo | null) => [...(info?.original ? [{ k: 'original', n: '原路退回' }] : []), { k: 'cash', n: '现金' }, { k: 'offline', n: '其他线下' }]

/** 当场处理没成功（例如补发时库存不够）：售后单可能已经建好，再提交会重复，带去那一张接着处理 */
export async function openLeft(orderId: number, why: string) {
  const left = (await pos.order(orderId)).pending_aftersale
  if (!left) return
  await confirm('售后单已登记，但没处理完', `${why}。解决后在这张售后单里接着处理。`, '知道了', '关闭')
  uni.redirectTo({ url: `/pages/return/detail?id=${left.id}` })
}

/** 处理完：说清楚退款、新单的结果；开了换货单、补发单的可以直接去拣货，其余回上一页 */
export async function afterDone(a: Aftersale) {
  const text: string[] = []
  // 换货时原单转抵也记成一笔退款，成功了不用说
  if (a.refund && !(a.new_order && a.refund.status === 1)) text.push(a.refund.status === 3 ? `退款等财务审核${RETURNS.includes(a.type) ? '，审核通过后库存才会加回来，货先按选的位置放好' : ''}` : `退款：${a.refund.status_text}${a.refund.fail_reason ? `，${a.refund.fail_reason}` : ''}`)
  if (a.new_order && a.diff_amount > 0) text.push(`新单还要补收 ${yuan(a.diff_amount)}，在 iPad 上收款`)
  if (a.new_order && a.diff_amount < 0) text.push(`退回差价 ${yuan(-a.diff_amount)}`)
  if (a.new_order) {
    const n = a.type === 'reissue' ? '补发单' : '换货单'
    if (await confirm(`已开${n} 尾号 ${a.new_order.order_no.slice(-4)}`, [...text, '新单的货要另外拣。'].join('；'), `看${n}`, '先不看')) {
      uni.redirectTo({ url: `/pages/query/order?id=${a.new_order.id}` })
      return
    }
  } else if (a.refund && a.refund.status !== 1) await confirm('已处理', text.join('；'), '知道了', '关闭')
  back()
}
