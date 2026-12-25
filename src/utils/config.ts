/** 打包时的后端地址；App 里可以在登录页改（存本机） */
export const ENV_BASE: string = (import.meta.env.VITE_BASE_API as string) || ''
export const DEFAULT_TENANT: string = (import.meta.env.VITE_TENANT as string) || 'default'
