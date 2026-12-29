import manifest from '@/manifest.json'

/** 正在用的版本：热更新后跟着变 */
export const CODE = Number(manifest.versionCode)
export const VERSION = manifest.versionName

const DIR = '_doc/update/'

/** 装在 PDA 上才能更新，浏览器里不行 */
export function canUpdate(): boolean {
  // #ifdef APP-PLUS
  return true
  // #endif
  // #ifndef APP-PLUS
  return false
  // #endif
}

/** 装的安装包的版本：热更新不会改它 */
export function nativeCode(): number {
  // #ifdef APP-PLUS
  return Number(plus.runtime.versionCode)
  // #endif
  // #ifndef APP-PLUS
  return CODE
  // #endif
}

// #ifdef APP-PLUS
/** 上次下好的，大小对得上才用 */
function downloaded(file: string, size: number): Promise<boolean> {
  return new Promise((resolve) => plus.io.resolveLocalFileSystemURL(file, (e) => {
    (e as unknown as PlusIoFileEntry).file((f) => resolve(f.size === size), () => resolve(false))
  }, () => resolve(false)))
}

/** 清掉以前下的安装包 */
function clear(): Promise<void> {
  return new Promise((resolve) => plus.io.resolveLocalFileSystemURL(DIR, (e) => {
    (e as unknown as PlusIoDirectoryEntry).removeRecursively(() => resolve(), () => resolve())
  }, () => resolve()))
}
// #endif

/** 下载安装包，返回本机地址；下过的直接用 */
export async function download(url: string, size: number, onPercent: (n: number) => void): Promise<string> {
  // #ifdef APP-PLUS
  const file = DIR + url.split('/').pop()
  if (await downloaded(file, size)) return file
  await clear()
  return new Promise((resolve, reject) => {
    const task = plus.downloader.createDownload(url, { filename: file, timeout: 60, retry: 2 }, (d, status) => {
      if (status !== 200) return reject(new Error(status ? `下载失败（${status}）` : '下载失败，请检查网络'))
      if (d.downloadedSize !== size) return reject(new Error('没有下载完整，请再试一次'))
      resolve(d.filename!)
    })
    task.addEventListener('statechanged', (d) => { if (d.state === 3) onPercent(Math.floor(((d.downloadedSize || 0) / size) * 100)) }, false)
    task.start()
  })
  // #endif
  // #ifndef APP-PLUS
  throw new Error('装在 PDA 上才能更新')
  // #endif
}

/** apk：打开系统的安装界面；wgt：装好马上重启应用 */
export function install(file: string): Promise<void> {
  // #ifdef APP-PLUS
  return new Promise((resolve, reject) => plus.runtime.install(file, { force: false }, () => {
    resolve()
    if (file.endsWith('.wgt')) plus.runtime.restart()
  }, (e) => reject(new Error(`安装失败：${e.message}`))))
  // #endif
  // #ifndef APP-PLUS
  throw new Error('装在 PDA 上才能更新')
  // #endif
}
