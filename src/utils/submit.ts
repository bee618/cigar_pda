import { HttpError } from './http'
import { speak } from './speak'
import { beep, confirm } from './ui'

/**
 * 提交单据。断网或超时时不知道后端有没有收到：提示先去查，不自动重交，免得重复入账。
 * 成功返回结果，失败返回 null。last = false：后面还有步骤，不放流程完成的声音。
 */
export async function submitBill<T>(run: () => Promise<T>, where: string, fail: (e: any) => void, last = true): Promise<{ data: T } | null> {
  uni.showLoading({ title: '提交中', mask: true })
  try {
    const data = await run()
    uni.hideLoading()
    beep(last ? 'done' : 'scan')
    speak('提交成功', true)
    return { data }
  } catch (e) {
    uni.hideLoading()
    fail(e)
    if (e instanceof HttpError && e.net) await confirm('不确定有没有提交成功', `请先在后台“${where}”查一下，没有再重新提交。扫过的内容还在。`, '知道了', '关闭')
    return null
  }
}
