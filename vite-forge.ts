import type { Plugin } from 'vite'

/** node-forge 里直接用浏览器全局对象的地方：[文件, 原文, 换成] */
const FIXES: Array<[string, string, string]> = [
  ['util.js', "typeof self === 'undefined' ? window : self", "typeof self === 'undefined' ? {} : self"],
  ['jsbn.js', 'navigator.appName', '(typeof navigator === "undefined" ? "Netscape" : navigator.appName)'],
]

/**
 * App 的逻辑层没有 window、navigator，node-forge 一加载就报错，整个 App 打开是空白。编译时换掉。
 * 升级 node-forge 后原文变了会直接报错，要跟着改。
 */
export const forgeForApp = (): Plugin => ({
  name: 'forge-for-app',
  enforce: 'pre',
  transform(code, id) {
    // 带 ? 的是打包工具生成的包装，不是源文件
    const path = id.replace(/\\/g, '/')
    const hits = FIXES.filter(([file]) => path.endsWith(`/node-forge/lib/${file}`))
    if (!hits.length) return null
    for (const [file, from, to] of hits) {
      if (!code.includes(from)) this.error(`node-forge/${file} 里找不到「${from}」，请检查 vite-forge.ts`)
      code = code.split(from).join(to)
    }
    return { code, map: null }
  },
})
