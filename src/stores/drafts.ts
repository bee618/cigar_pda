/** 没提交的单据存在本机：退出、没电、换页面都不丢，回来接着扫 */
import { reactive, watch, type Ref } from 'vue'
import { session } from './session'

export interface Draft { key: string; title: string; sub: string; note: string; url: string; at: number; outletId: number; userId: number; data: any }

const KEY = 'pda.drafts'
export const drafts = reactive<{ list: Draft[] }>({ list: uni.getStorageSync(KEY) || [] })

const save = () => uni.setStorageSync(KEY, JSON.parse(JSON.stringify(drafts.list)))
const mine = (d: Draft) => d.outletId === session.outletId && d.userId === (session.user?.id || 0)
export const myDrafts = () => drafts.list.filter(mine).sort((a, b) => b.at - a.at)

export function dropDraft(key: string) {
  drafts.list = drafts.list.filter((d) => !(d.key === key && mine(d)))
  save()
}

/**
 * state 有内容时自动存，空了自动删。返回是不是接着上次的。
 * info 返回 null = 没有内容，不用存。
 */
export function useDraft<T extends object>(key: string, state: Ref<T>, url: string, info: () => Omit<Draft, 'key' | 'url' | 'at' | 'outletId' | 'userId' | 'data'> | null): { resumed: boolean; done: () => void } {
  const old = drafts.list.find((d) => d.key === key && mine(d))
  if (old) state.value = { ...state.value, ...JSON.parse(JSON.stringify(old.data)) }
  const outletId = session.outletId
  const userId = session.user?.id || 0
  const stop = watch(state, () => {
    const i = info()
    drafts.list = drafts.list.filter((d) => !(d.key === key && d.outletId === outletId && d.userId === userId))
    if (i) drafts.list.push({ ...i, key, url, at: Date.now(), outletId, userId, data: JSON.parse(JSON.stringify(state.value)) })
    save()
  }, { deep: true })
  return { resumed: !!old, done() { stop(); dropDraft(key) } }
}
