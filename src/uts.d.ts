/** UTS 插件，源码在 uni_modules/cigar-alive/utssdk */
declare module '@/uni_modules/cigar-alive' {
  export function startAlive(): void
  export function stopAlive(): void
  export function isAlive(): boolean
  export function noticeProblem(): string
  export function pushNotice(id: number, title: string, content: string): void
  export function clearNotices(): void
  export function wakeScreen(): void
  export function screenOn(): boolean
  export function holdAwake(on: boolean): void
  export function batteryFree(): boolean
  export function askBattery(): void
  export function openNoticeSettings(): void
}
