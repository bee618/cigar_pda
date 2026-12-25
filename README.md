# 雪茄馆 PDA

门店仓库用的安卓 PDA 应用：点单、拣货出库、放回柜里、入库、调拨、养护转销售、货位移动、盘点、资产盘点、查询。
uni-app（Vue 3 + TypeScript），接口用 `erp_mall` 后台现成的，用后台账号登录，能用哪些功能由角色权限决定（权限码见 `erp_mall/docs/ERP.md`「PDA」）。

## 本地调试（浏览器）

```bash
npm install
npm run dev:h5       # http://localhost:5180，接口转发到 .env 里的 VITE_PROXY（默认 http://localhost:9501）
npm run type-check
```

没有扫描头时：在页面空白处用键盘敲条码再按回车，等于扫了一次；也可以在底部输入框里输入。

## 打包 APK

用 HBuilderX 云打包（需要 DCloud 账号）：

1. HBuilderX → 文件 → 导入 → 从本地目录导入，选本项目。
2. 打开 `src/manifest.json` → 基础配置 → 点「重新获取」拿到 AppID，提交到仓库。
3. 可以在 `.env` 里把 `VITE_BASE_API` 填成后台地址（例如 `https://admin.example.com`），填了登录页就不用再输。
4. 菜单 发行 → 原生 App-云打包，只选 Android，证书先用「云端证书」或「公共测试证书」，打完下载 APK 装到 PDA。以后升级要用同一个证书，并把 `versionCode` 加大。

## PDA 设置（iData 95W Pro）

1. 打开 iScan → 扫描设置 → 高级设置 → 结果发送方式，选「广播」。
2. APP 右上角齿轮 → 系统设置：扫码方式选「系统广播」，广播名 `android.intent.action.SCANRESULT`、字段名 `value` 是 iData 的默认值，一般不用改。
3. 在「扫码测试」里扫一个条码，能显示就好了。扫不到时，扫码方式改成「键盘输出」，iScan 也改成键盘输出。

同一款雪茄单支和整盒的条码一样：系统设置里「扫一次加」选 1 支或 1 盒，也可以点数量直接填几盒几支。

## 做法

- 扫码：`utils/scanner.ts`（广播、键盘、相机三个来源），页面用 `useScan()` 接收，扫得快会排队一个个处理。
- 没提交的单据存在本机（`stores/drafts.ts`），退出、没电都不丢，在首页「快捷方式」里接着做。
- 提交时断网，不知道后台有没有收到：不自动重交，提示先去后台查（`utils/submit.ts`）。
- 拣货出库必须先扫柜码再扫商品条码，养护柜由后台拒绝。
- 尺寸用 `p()`（`uni.scss`），按 360 宽的设计稿换算，不同屏幕等比缩放。
- 不在 PDA 上做：结账、优惠券、送货 / 快递下单、售后、确认上齐，这些用 iPad。
