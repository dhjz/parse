# 改造明细（CHANGE_FILE）

> 改造日期：2026-12-16
> 用途：记录本项目相对原仓库的定制改造，便于原仓库更新版本后对照合并。

---

## 一、改造概述

1. **取消微信登录**
   - 移除前端解析前的 `showWxAuth()` 微信认证弹窗
   - 移除服务端 wx-auth 认证守卫、wx-auth 出口解析及客户端 SDK 封装
   - 顶部导航不再加载 `site-navbar` 的微信头像 / wx-auth SDK

2. **改为密码弹窗登录**
   - 新增左上角「登录 / 退出登录」按钮
   - 点击解析或登录按钮时弹出密码登录框
   - 登录成功后写入 HttpOnly 签名 Cookie（`parse-auth`，30 天有效）
   - 解析接口 `/api/parse` 恢复服务端登录校验，未登录返回 401
   - 密码来自环境变量 `LOGIN_PASSWORD`（兼容 `ACCESS_PASSWORD`）
   - 未配置环境变量时使用内置默认密码，默认密码仅以 Base64 形式保存在源码中，不出现明文
   - 修改环境变量密码后，旧登录 Cookie 自动失效

3. **修复登录弹窗密码输入不可见**
   - 登录弹窗改为固定高对比度深色背景与白色文字
   - 密码输入框文字、光标、占位符颜色显式设置
   - 增加「显示密码 / 隐藏密码」眼睛按钮

4. **品牌名全局替换**
   - 将原品牌名统一替换为「明月之家」
   - 覆盖页面文案、SEO 文案、蜜罐文案、站点配置、manifest、SVG 品牌文本、README、环境变量示例等

5. **管理接口鉴权调整**
   - `/api/stats` 不再依赖微信登录态，改为 `Authorization: Bearer <STATS_API_KEY>`
   - 未配置 `STATS_API_KEY` 返回 403，凭证错误返回 401

---

## 二、新增文件

| 文件 | 说明 |
|------|------|
| `src/lib/password-auth.ts` | 密码配置读取、默认密码 Base64 存储、HMAC-SHA256 签名会话 Cookie、登录态校验 |
| `src/app/api/auth/login/route.js` | `POST /api/auth/login`：校验密码并写入 `parse-auth` Cookie |
| `src/app/api/auth/session/route.js` | `GET /api/auth/session`：查询当前是否已登录 |
| `src/app/api/auth/logout/route.js` | `POST /api/auth/logout`：清除登录 Cookie |
| `src/components/AuthProvider.tsx` | 登录态 Context、密码登录弹窗、登录/退出逻辑、密码显示切换 |
| `src/components/AuthButton.tsx` | 顶部左上角「登录 / 退出登录」按钮 |
| `src/components/SiteHeader.tsx` | 本地顶部导航栏（含左上角登录按钮、品牌与站点链接），替代原 `site-navbar` |
| `tests/password-auth.test.ts` | 密码配置、Cookie 签名、登录/会话/退出接口、解析登录守卫测试 |
| `CHANGE_FILE.md` | 本改造说明文件 |

---

## 三、修改文件

| 文件 | 修改内容 |
|------|----------|
| `src/lib/api-middleware.ts` | 重新加入解析接口登录守卫；新增 `enforceParseAccess()`；移除微信认证相关逻辑；接入 `src/lib/password-auth.ts` |
| `src/app/api/parse/route.js` | `source+id` 分支接入密码登录守卫；移除微信认证调用 |
| `src/app/api/stats/route.js` | 改用 `STATS_API_KEY` Bearer 鉴权，移除 `getWxAuthUser` 依赖 |
| `src/components/VideoParserForm.tsx` | 解析前改为调用 `requireLogin()` 弹出密码登录；移除 `showWxAuth()`；依赖数组补充 `requireLogin` |
| `src/app/layout.tsx` | 使用 `AuthProvider` 包裹页面；使用本地 `SiteHeader` 替代 `site-navbar`；移除旧 site-navbar 脚本与标签 |
| `src/app/page.tsx` | 更新登录相关 FAQ 与 JSON-LD 文案；品牌名替换为「明月之家」 |
| `src/app/platform/[key]/page.tsx` | 平台页品牌名替换为「明月之家」 |
| `src/app/globals.css` | 移除已废弃的 `site-navbar` 自定义元素样式 |
| `src/config/site.ts` | 站点名 `name` 改为「明月之家」 |
| `src/config/seo-platforms.ts` | 所有平台 SEO 文案中的品牌名替换为「明月之家」 |
| `src/lib/honeypot.ts` | 蜜罐提示文案与作者名替换为「明月之家」 |
| `public/manifest.webmanifest` | PWA 名称与短名称替换为「明月之家」 |
| `public/brand/logo-mark.svg` | SVG `aria-label` 品牌名替换为「明月之家」 |
| `public/brand/og-banner.svg` | OG 图片中的品牌文字替换为「明月之家」 |
| `tests/api-middleware.test.ts` | 更新登录豁免回归测试说明；蜜罐期望品牌名改为「明月之家」 |
| `.env.example` | 移除 `WXAUTH_API_BASE` 说明；新增 `LOGIN_PASSWORD` 配置说明；品牌注释改名 |
| `README.md` | 标题品牌改名；新增「设置访问密码」章节（Vercel / Cloudflare / Docker / 本地 `.env`） |
| `CLAUDE.md` | 更新架构说明：移除 wx-auth 守卫说明，补充密码登录与 `LOGIN_PASSWORD`、`STATS_API_KEY` |
| `docs/小程序接入抖音解析接口话术.md` | 更新认证要求为密码登录，补充 401 处理说明 |

---

## 四、删除文件

| 文件 | 原因 |
|------|------|
| `src/lib/wx-auth-client.ts` | 微信登录前端 SDK 封装，已停用 |
| `src/lib/wx-auth-endpoint.ts` | wx-auth 服务端出口解析与熔断，已停用 |
| `src/lib/wx-auth-guard.ts` | 微信认证守卫，已由密码登录替代 |
| `src/types/custom-elements.d.ts` | 仅用于声明 `site-navbar` 自定义元素，已移除该组件依赖 |
| `tests/wx-auth-guard.test.ts` | 对应微信认证守卫测试，随功能删除 |
| `tests/wx-auth-endpoint.test.ts` | 对应 wx-auth 出口测试，随功能删除 |

---

## 五、环境变量

| 变量 | 说明 |
|------|------|
| `LOGIN_PASSWORD` | 解析站访问密码（Vercel / Cloudflare Workers / Docker / `.env` 均可配置） |
| `ACCESS_PASSWORD` | 兼容变量名，`LOGIN_PASSWORD` 未配置时生效 |
| `STATS_API_KEY` | `GET /api/stats` 的 Bearer 鉴权密钥；未配置返回 403 |

说明：

- 未配置 `LOGIN_PASSWORD` / `ACCESS_PASSWORD` 时使用 `src/lib/password-auth.ts` 中 Base64 保存的内置默认密码。
- 已移除 `WXAUTH_API_BASE` / `WX_AUTH_API_BASE` 环境变量依赖。

---

## 六、接口变化

| 接口 | 变化 |
|------|------|
| `POST /api/auth/login` | 新增：`{ "password": "..." }` 登录，成功写入 `parse-auth` Cookie |
| `GET /api/auth/session` | 新增：返回 `{ authenticated: boolean }` |
| `POST /api/auth/logout` | 新增：清除登录 Cookie |
| `GET /api/parse` | 需要密码登录 Cookie；未登录返回 401 |
| `GET /api/stats` | 改为 `Authorization: Bearer <STATS_API_KEY>` 鉴权 |

---

## 七、原仓库升级时的合并注意事项

1. **重点冲突文件**
   - `src/lib/api-middleware.ts`：保留密码登录守卫 `enforceParseAccess()` 与 `AUTH_REQUIRED_ROUTES`
   - `src/app/api/parse/route.js`：`source+id` 分支需保留登录校验
   - `src/components/VideoParserForm.tsx`：解析前需保留 `requireLogin()`
   - `src/app/layout.tsx`：保留 `AuthProvider` 包裹与 `SiteHeader`
   - `src/app/page.tsx`、`src/config/seo-platforms.ts`、`src/lib/honeypot.ts`：合并时注意品牌名保持「明月之家」
   - `src/app/api/stats/route.js`：保留 `STATS_API_KEY` 鉴权

2. **不要重新引入**
   - 微信登录相关代码、`wx-auth` 依赖、`site-navbar` 自动微信登录头像
   - 旧的免费配额 / 广告解锁 / 积分计费门禁

3. **测试注意事项**
   - 单测环境 `VITEST=true` 时跳过登录守卫（与改造前口径一致）
   - 非测试环境必须通过 `/api/auth/login` 或携带有效 `parse-auth` Cookie 才能访问 `/api/parse`

4. **默认密码**
   - 默认密码仅以 Base64 形式存在于 `src/lib/password-auth.ts`，请勿在文档或源码中恢复明文
   - 公网部署建议务必配置自定义 `LOGIN_PASSWORD`
