import { clearLogin, session } from '@/stores/session'

/** net = 没连上或超时，不确定后端有没有收到 */
export class HttpError extends Error {
  constructor(message: string, public net = false, public data: any = null) {
    super(message)
    Object.setPrototypeOf(this, HttpError.prototype)
  }
}

export interface RequestOptions {
  /** 失败时弹提示，默认弹；扫码时关掉，由扫描栏上方的结果条显示 */
  toast?: boolean
  /** 不带登录凭证 */
  anonymous?: boolean
}

let relogin = false

export function request<T = any>(method: 'GET' | 'POST' | 'PUT', url: string, data?: any, options: RequestOptions = {}): Promise<T> {
  const header: Record<string, string> = { 'Content-Type': 'application/json' }
  if (session.tenant) header['X-Tenant'] = session.tenant
  if (!options.anonymous && session.token) header.Authorization = `Bearer ${session.token}`

  return new Promise<T>((resolve, reject) => {
    const fail = (e: HttpError) => {
      if (options.toast !== false) uni.showToast({ title: e.message, icon: 'none', duration: 3000 })
      reject(e)
    }
    uni.request({
      url: `${session.base}/${url.replace(/^\//, '')}`,
      method, data, header, timeout: 20000,
      success: (res) => {
        const body = res.data as { code: number; info?: string; message?: string; data: T }
        if (res.statusCode === 401 || body?.code === 401) {
          clearLogin()
          if (!relogin && !options.anonymous) {
            relogin = true
            uni.reLaunch({ url: '/pages/login/login', complete: () => { relogin = false } })
          }
          return fail(new HttpError(body?.info || body?.message || '登录已失效，请重新登录'))
        }
        if (body?.code !== 200) return fail(new HttpError(body?.info || body?.message || `请求失败（${res.statusCode}）`, false, body?.data))
        resolve(body.data)
      },
      fail: (err) => fail(new HttpError(err.errMsg?.includes('timeout') ? '网络太慢，没有等到结果' : '没有连上服务器，请检查网络', true)),
    })
  })
}

type Params = Record<string, any>

function query(params: Params = {}): string {
  const out: string[] = []
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    if (Array.isArray(v)) v.forEach((x) => out.push(`${encodeURIComponent(k)}[]=${encodeURIComponent(String(x))}`))
    else out.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
  }
  return out.length ? `?${out.join('&')}` : ''
}

export interface Page<T> { items: T[]; pageInfo: { total: number; totalPage: number; currentPage: number } }

export const http = {
  get: <T = any>(url: string, params?: Params, options?: RequestOptions) => request<T>('GET', url + query(params), undefined, options),
  post: <T = any>(url: string, data?: any, options?: RequestOptions) => request<T>('POST', url, data ?? {}, options),
  put: <T = any>(url: string, data?: any, options?: RequestOptions) => request<T>('PUT', url, data ?? {}, options),
  /** 把分页接口全部取完 */
  async all<T = any>(url: string, params: Params = {}, options?: RequestOptions): Promise<T[]> {
    const items: T[] = []
    for (let page = 1; ; page++) {
      const r = await http.get<Page<T>>(url, { ...params, page, pageSize: 100 }, options)
      items.push(...r.items)
      if (page >= r.pageInfo.totalPage) return items
    }
  },
}
