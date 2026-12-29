import { reactive } from 'vue'
import { http } from '@/utils/http'
import { canUpdate, CODE, download, install, nativeCode } from '@/utils/update-native'
import { session } from './session'

export interface Release { type: 'apk' | 'wgt'; version_name: string; version_code: number; notes: string; is_force: number; path: string; size: number }

/** 应用更新：先在后台下载好，回到首页再问装不装，不打断正在做的单 */
export const update = reactive({
  release: null as Release | null,
  show: false,
  percent: 0,
  loading: false,
  file: '',
  error: '',
})

const HOUR = 3600e3
let checkedAt = 0
/** 点了“稍后”，半天内不再问 */
let laterUntil = 0

const latest = () => http.get<Release | null>('api/cigar/pda/latest', { code: CODE, native: nativeCode() }, { toast: false, anonymous: true })

function take(r: Release | null) {
  if (r?.path === update.release?.path) return
  Object.assign(update, { release: r, percent: 0, file: '', error: '', show: false })
  laterUntil = 0
}

async function fetchFile() {
  const r = update.release
  if (!r || update.loading || update.file) return
  update.loading = true
  update.error = ''
  try {
    update.file = await download(`${session.base}/${r.path}`, r.size, (n) => { update.percent = n })
  } catch (e: any) { update.error = e.message } finally { update.loading = false }
}

/** 回到首页时调：最多一小时查一次。没连上、没下完的下次再来 */
export async function autoUpdate() {
  if (!canUpdate() || !session.base) return
  if (Date.now() - checkedAt > HOUR) {
    checkedAt = Date.now()
    try { take(await latest()) } catch { checkedAt = 0; return }
  }
  if (!update.release) return
  if (update.release.is_force) update.show = true
  else if (Date.now() < laterUntil) return
  await fetchFile()
  if (update.file) update.show = true
}

/** 系统设置里点“版本”：返回有没有新版本，有就弹出来 */
export async function checkUpdate(): Promise<boolean> {
  take(await latest())
  if (!update.release) return false
  update.show = true
  fetchFile()
  return true
}

/** 弹窗上的按钮：没下好的重新下载，下好的安装 */
export async function runUpdate() {
  if (update.loading) return
  if (!update.file) return fetchFile()
  update.loading = true
  update.error = ''
  try { await install(update.file) } catch (e: any) { update.error = e.message } finally { update.loading = false }
}

export function laterUpdate() {
  update.show = false
  laterUntil = Date.now() + 12 * HOUR
}
