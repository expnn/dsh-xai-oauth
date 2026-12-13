# dsh-xai-oauth

Native xAI（Grok / X 订阅）OAuth 登录插件 for DeepSeek Harness。

用 SuperGrok 或 X Premium 订阅登录 xAI，**不需要 API key**。插件完成 xAI
设备码（RFC 8628 device-code）授权，把 access token 注入 DSH 凭据
（`XAI_OAUTH_TOKEN`），并在 token 接近过期时用 refresh token 自动续期，
让 `llm-pi-ai` 的 `xai` provider 路由每次请求都能拿到有效令牌。

## 安装

远程访问支持来自本仓库当前源码；已发布的旧版 npm 包不一定包含此改动。发布新版后可从 npm 安装：

```sh
dsh plugin --profile web add dsh-xai-oauth
```

或从 GitHub 安装：

```sh
dsh plugin --profile web add github:tonylee2022/dsh-xai-oauth
```

本地源码安装（开发调试用）：

```sh
dsh plugin --profile web add file:/absolute/path/to/dsh-xai-oauth
```

然后重启 web profile（`dsh --profile web`）。重启后在 **设置 → 模型提供方**
旁会出现 **xAI（Grok/X）** 设置页：点击“登录 xAI”→ 复制用户码 →
点“打开授权页”在 xAI 官方页面登录并批准 → 自动完成授权。

## 兼容性

- 需要 DSH **0.2.2-rc.5 至 0.3.x**（`engines.dsh: ">=0.2.2-rc.5 <0.4.0-0"`），以及提供 Connection `/api` 通道的 Web 或 Desktop profile。
- 设置页通过 DSH 通道与 Host 通信，支持本地和经过正确配置的远程 Web 入口；不再要求浏览器连接 Host 的回环端口。
- 旧版 `controlPort` 配置不再使用，升级后可从 profile 配置中删除。

## 原理

1. 插件向 `https://auth.x.ai/oauth2/device/code` 申请设备码（客户端 id 与
   scope 与 xAI CLI / pi-ai 一致，scope 含 `grok-cli:access api:access`）。
2. 轮询 `https://auth.x.ai/oauth2/token` 直到用户批准，得到
   access token + refresh token，原子写入 `$DSH_HOME/xai-oauth.json`
   （0600 / 0700）。
3. 通过 `ctx.credentials` 把当前 access token 写入 `XAI_OAUTH_TOKEN`；
   bundle patch 给 `llm-pi-ai` 的 `xai` 路由配置
   `apiKeyEnv: XAI_OAUTH_TOKEN`，每次请求解析最新值。
4. 每 60 秒检查一次，距过期不足 5 分钟时用 refresh token 续期并重新写入。

## 配置（可选）

```yaml
- id: xai-oauth
  config:
    path: /secure/path/xai-oauth.json   # 默认 $DSH_HOME/xai-oauth.json
```

## 安全边界

- 令牌只保存在 Host 侧文件（owner-only 权限）；Web 页面不接触令牌。
- 登录、状态和登出操作经过 DSH Connection 的 `/api` 通道；不再开放独立的本机 HTTP 控制服务。DSH 负责连接认证与来源检查，插件还会校验请求内容。
- 远程使用依赖 DSH 入口及反向代理的正确认证、可信 Host 和 HTTPS 配置；不要向不可信用户开放 DSH。
- access token 等效于该订阅的 API 凭据，请勿外泄。

## License

MIT

## 变更记录

### 0.1.6

- 适配 DSH 0.3：新增 `engines.dsh`，并把三个 `@deepseek-ai/dsh-*` peer
  范围扩到 `^0.3.0-rc.1`，不再被 0.3.0-rc.1 的兼容性门禁拒绝。
- 移除 `system-prompt/assemble` 里针对 `grok-4.20-multi-agent` 的工具剥离。
  自 DSH 0.2.1-rc.2 起该瀑布不再携带工具声明（工具由步骤准入决定），返回的
  `tools` 会被忽略；而 0.3 随附的 pi-ai 模型目录里已没有该模型，留着的过滤
  只会悄悄删掉工具指引文本。需要“无工具请求”的模型请改用模型目录或
  Agent 预设侧的准入配置。
