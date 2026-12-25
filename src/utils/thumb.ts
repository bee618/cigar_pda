/**
 * [xbase] 图片显示地址：列表、卡片、头像等小图用 thumb(url)，商品详情主图等大图用 photo(url)，点开看大图用原图。
 *
 * 本文件在后台（xbase web）、小程序 / H5 各端保持同一份，规则由后端下发（见 docs/THUMBNAIL.md）：
 *   - 本地存储：/upload/2026/11/a.png → /upload/_thumb/2026/11/a.png.jpg（服务端生成）
 *   - 阿里云 OSS / 腾讯云 COS / 七牛：按访问域名匹配，追加各家图片处理参数
 *   - 其它地址（外链、视频、临时文件、已是缩略图）原样返回
 * 规则没取到时用内置默认：本地 /upload/，OSS、COS 默认域名。
 */

export interface ThumbRemoteRule {
  /** 访问域名（可带路径），以 . 开头表示主机名后缀，如 .aliyuncs.com */
  match: string;
  /** 追加到地址后的图片处理参数，不带 ? */
  query: string;
  /** 主图 photo(url) 用的处理参数（OSS 开启「主图转 WebP」时才有） */
  image?: string;
}

export interface ThumbRules {
  exts: string[];
  local: string[];
  remote: ThumbRemoteRule[];
  width: number;
}

const DEFAULT_RULES: ThumbRules = {
  exts: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'],
  local: ['/upload/'],
  remote: [
    { match: '.aliyuncs.com', query: 'x-oss-process=image/resize,w_360/quality,q_80' },
    { match: '.myqcloud.com', query: 'imageMogr2/thumbnail/360x/quality/80' },
  ],
  width: 360,
};

let rules: ThumbRules = DEFAULT_RULES;

/** 用后端下发的规则（后台：登录资料 thumb_rules；C 端：GET api/system/upload/thumb-rules） */
export function setThumbRules(value: any): void {
  if (!value || !Array.isArray(value.local) || !Array.isArray(value.remote)) return;
  rules = {
    exts: Array.isArray(value.exts) && value.exts.length > 0 ? value.exts.map((e: any) => String(e).toLowerCase()) : DEFAULT_RULES.exts,
    local: value.local.map(String),
    remote: value.remote.filter((r: any) => r && r.match && r.query).map((r: any) => ({ match: String(r.match).toLowerCase(), query: String(r.query), image: r.image ? String(r.image) : undefined })),
    width: Number(value.width) || DEFAULT_RULES.width,
  };
}

export function getThumbRules(): ThumbRules {
  return rules;
}

/** 拆开图片地址；不是可处理的图片地址返回 null */
function parse(url: string) {
  const src = url.trim();
  // 只处理 http(s)、协议相对和站内绝对路径；data: / blob: / wxfile: / 小程序临时文件原样返回
  if (!/^(https?:)?\/\//i.test(src) && !src.startsWith('/')) return null;

  const hashAt = src.indexOf('#');
  const noHash = hashAt === -1 ? src : src.slice(0, hashAt);
  const qAt = noHash.indexOf('?');
  const path = qAt === -1 ? noHash : noHash.slice(0, qAt);
  const query = qAt === -1 ? '' : noHash.slice(qAt + 1);
  const ext = (path.split('/').pop() || '').split('.').pop()?.toLowerCase() || '';
  if (!path.includes('.') || !rules.exts.includes(ext)) return null;

  // 拆出 host 与站内路径：//host/p 或 https://host/p；/p 视为当前站点
  const m = path.match(/^(?:https?:)?\/\/([^/]+)(\/.*)?$/i);
  const host = (m?.[1] ?? '').toLowerCase();
  const sitePath = m ? m[2] || '/' : path;
  return { noHash, path, query, ext, host, sitePath };
}

/** 云存储：按访问域名找到对应规则 */
function remoteRule(host: string, sitePath: string): ThumbRemoteRule | undefined {
  if (!host) return undefined;
  const hostPath = host + sitePath;
  return rules.remote.find((r) =>
    r.match.startsWith('.')
      ? host.endsWith(r.match)
      : hostPath === r.match || hostPath.startsWith(r.match.replace(/\/?$/, '/'))
  );
}

/** 追加图片处理参数；已经带了处理参数的不重复加 */
function appendProcess(url: string, noHash: string, query: string, process: string): string {
  if (/(^|&)(x-oss-process|imageMogr2|imageView2)/.test(query)) return url;
  return noHash + (query ? '&' : '?') + process;
}

/** 原图地址 → 缩略图地址；不认识的地址原样返回 */
export function thumb(url?: null | string): string {
  if (!url || typeof url !== 'string') return url || '';
  const p = parse(url);
  if (!p) return url;

  const rule = remoteRule(p.host, p.sitePath);
  if (rule) return appendProcess(url, p.noHash, p.query, rule.query);

  // 本地存储：目录前缀后插入 _thumb/，末尾加 .jpg（带查询参数的不处理）
  if (p.query) return url;
  for (const prefix of rules.local) {
    if (p.sitePath.startsWith(prefix) && !p.sitePath.startsWith(`${prefix}_thumb/`)) {
      const head = p.path.slice(0, p.path.length - p.sitePath.length);
      return `${head}${prefix}_thumb/${p.sitePath.slice(prefix.length)}.jpg`;
    }
  }

  return url;
}

/**
 * 原图地址 → 主图显示地址：OSS 开启「主图转 WebP」时由 OSS 转成 WebP（尺寸不变），其它情况原样返回。
 * GIF 可能是动图，不转。小程序的 <image> 要加 webp 属性。
 */
export function photo(url?: null | string): string {
  if (!url || typeof url !== 'string') return url || '';
  const p = parse(url);
  if (!p || p.ext === 'gif') return url;
  const process = remoteRule(p.host, p.sitePath)?.image;
  return process ? appendProcess(url, p.noHash, p.query, process) : url;
}
