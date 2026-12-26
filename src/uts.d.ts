/** UTS 插件，源码在 uni_modules/cigar-alive/utssdk */
declare module '@/uni_modules/cigar-alive' {
  export function startAlive(): void
  export function stopAlive(): void
  export function isAlive(): boolean
}
