window.__ModuleLoader__.load({
  id: 'dsh-xai-oauth',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    const React = require('react')
    const { createElement: h, useCallback, useEffect, useRef, useState } = React
    const PLUGIN_ID = 'dsh-xai-oauth'

    async function post(action, body) {
      // Like the DSH Connection HTTP carrier, resolve under the document mount.
      // A shell may supply its own fetch carrier instead of browser networking.
      const transport = globalThis.__DSH_TRANSPORT__
      const send = transport && transport.fetch ? transport.fetch : globalThis.fetch.bind(globalThis)
      const url = new URL('api/xai-oauth/' + action, document.baseURI)
      const response = await send(url.href, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        cache: 'no-store',
      })
      let value
      try {
        value = await response.json()
      } catch (error) {
        if (!response.ok) throw new Error('HTTP ' + response.status)
        throw error
      }
      if (!response.ok) throw new Error(value && typeof value.error === 'string' ? value.error : 'HTTP ' + response.status)
      return value
    }

    const css = `
      .xaiSection{max-width:760px;padding:24px 28px 40px;color:var(--text-primary,#202124)}
      .xaiTitle{margin:0 0 6px;font-size:22px;line-height:1.3;font-weight:650}
      .xaiIntro{margin:0 0 20px;color:var(--text-secondary,#6b7280);font-size:14px;line-height:1.65}
      .xaiCard{overflow:hidden;border:1px solid var(--border-primary,#e5e7eb);border-radius:16px;background:var(--background-primary,#fff);box-shadow:0 8px 30px rgba(15,23,42,.05)}
      .xaiHero{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;padding:22px 22px 18px;background:linear-gradient(135deg,rgba(236,72,153,.10),rgba(168,85,247,.07))}
      .xaiBrand{display:flex;align-items:center;gap:12px;min-width:0}
      .xaiLogo{display:grid;place-items:center;width:42px;height:42px;flex:0 0 auto;border-radius:12px;background:#0f0f0f;color:#fff;font:700 14px/1 ui-monospace,SFMono-Regular,Consolas,monospace}
      .xaiName{margin:0;font-size:17px;font-weight:650}.xaiMeta{margin:4px 0 0;color:var(--text-secondary,#667085);font-size:12px;overflow-wrap:anywhere}
      .xaiBadge{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;border-radius:999px;padding:6px 10px;font-size:12px;font-weight:600;background:rgba(107,114,128,.12);color:#667085}
      .xaiBadge.connected{background:rgba(16,185,129,.13);color:#07835d}.xaiBadge.pending{background:rgba(245,158,11,.14);color:#a35f00}
      .xaiDot{width:7px;height:7px;border-radius:50%;background:currentColor}
      .xaiBody{padding:20px 22px 22px}.xaiActions{display:flex;flex-wrap:wrap;gap:9px;margin-top:18px}
      .xaiButton{appearance:none;border:1px solid var(--border-primary,#d7dce2);border-radius:9px;background:var(--background-primary,#fff);color:var(--text-primary,#202124);padding:8px 13px;font:600 13px/1.2 inherit;cursor:pointer;transition:.15s ease}
      .xaiButton:hover{border-color:#8b96a5;background:var(--background-secondary,#f7f8fa)}.xaiButton:disabled{opacity:.5;cursor:not-allowed}
      .xaiButton.primary{border-color:#111827;background:#111827;color:#fff}.xaiButton.primary:hover{background:#2a3443}.xaiButton.danger{color:#c23b3b}
      .xaiCode{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:16px;border:1px solid var(--border-primary,#e5e7eb);border-radius:12px;padding:14px 16px;background:var(--background-secondary,#fafafa)}
      .xaiCodeValue{font:700 24px/1.2 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:2px;color:var(--text-primary,#202124)}
      .xaiCodeHint{margin:8px 0 0;color:var(--text-secondary,#667085);font-size:12px;line-height:1.55}
      .xaiPlan{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:4px}.xaiPlan strong{font-size:14px}.xaiPlan span{font-size:12px;color:var(--text-secondary,#667085)}
      .xaiGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:17px}
      .xaiUsage{border:1px solid var(--border-primary,#e5e7eb);border-radius:12px;padding:14px;background:var(--background-secondary,#fafafa)}
      .xaiUsageHead{display:flex;align-items:baseline;justify-content:space-between;gap:12px}.xaiUsageName{font-size:13px;font-weight:600}.xaiUsageValue{font-size:12px;color:var(--text-secondary,#667085)}
      .xaiBar{display:flex;height:8px;margin:11px 0 9px;overflow:hidden;border-radius:999px;background:rgba(107,114,128,.16)}.xaiBarFill{height:100%;border-radius:inherit;background:linear-gradient(90deg,#ec4899,#a855f7);transition:width .25s ease}.xaiBarFill.high{background:linear-gradient(90deg,#f59e0b,#ef4444)}
      .xaiBarSegment{height:100%;flex:0 0 auto;border-right:2px solid var(--background-secondary,#fafafa);transition:width .25s ease}.xaiBarSegment:last-child{border-right:0}.xaiLegend{display:flex;flex-wrap:wrap;gap:5px 12px;margin:0 0 10px}.xaiLegendItem{display:inline-flex;align-items:center;gap:5px;color:var(--text-secondary,#667085);font-size:11px;white-space:nowrap}.xaiLegendDot{width:7px;height:7px;border-radius:50%;flex:0 0 auto}.xaiLegendItem strong{color:var(--text-primary,#202124);font-weight:650}
      .xaiReset{font-size:12px;color:var(--text-secondary,#667085)}
      .xaiNotice{margin:15px 0 0;border-radius:10px;padding:10px 12px;background:rgba(59,130,246,.08);color:var(--text-secondary,#526071);font-size:12px;line-height:1.55}
      .xaiError{margin:14px 0 0;border-radius:10px;padding:10px 12px;background:rgba(239,68,68,.09);color:#b42318;font-size:12px;line-height:1.55;overflow-wrap:anywhere}
      .xaiEmpty{padding:6px 0;color:var(--text-secondary,#667085);font-size:13px;line-height:1.6}.xaiSkeleton{height:9px;margin:10px 0;border-radius:99px;background:linear-gradient(90deg,#eee,#f7f7f7,#eee);background-size:200% 100%;animation:xaiPulse 1.2s infinite}
      @keyframes xaiPulse{to{background-position:-200% 0}}@media(max-width:620px){.xaiSection{padding:18px 15px 30px}.xaiHero{padding:18px;flex-direction:column}.xaiBody{padding:17px 18px 20px}.xaiCode{flex-direction:column;align-items:flex-start}.xaiGrid{grid-template-columns:1fr}}
    `
    if (typeof document !== 'undefined' && document.querySelector('style[data-plugin="' + PLUGIN_ID + '"]') === null) {
      const style = document.createElement('style')
      style.dataset.plugin = PLUGIN_ID
      style.textContent = css
      document.head.appendChild(style)
    }

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function formatExpiry(ms) {
      if (!Number.isFinite(ms)) return '未知'
      const date = new Date(ms)
      const remaining = date.getTime() - Date.now()
      if (remaining <= 0) return '即将过期'
      const minutes = Math.max(1, Math.floor(remaining / 60000))
      const relative = minutes >= 60 ? Math.floor(minutes / 60) + ' 小时 ' + (minutes % 60) + ' 分后' : minutes + ' 分后'
      return relative + ' · ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }

    function formatPeriodEnd(iso) {
      if (!iso) return '重置时间未知'
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return '重置时间未知'
      const remaining = date.getTime() - Date.now()
      if (remaining <= 0) return '即将重置'
      const days = Math.floor(remaining / 86400000)
      const hours = Math.floor((remaining % 86400000) / 3600000)
      const relative = days > 0 ? days + ' 天后' : hours > 0 ? hours + ' 小时后' : '即将重置'
      return relative + ' · ' + date.toLocaleString([], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    }

    function formatCredits(value) {
      if (!Number.isFinite(value)) return '—'
      return Math.round(value).toLocaleString()
    }

    function shortId(value) {
      if (!value) return ''
      return value.length > 22 ? value.slice(0, 10) + '…' + value.slice(-8) : value
    }

    function productPresentation(product, index) {
      const normalized = String(product || '').toLowerCase()
      if (normalized === 'grokbuild') return { label: 'Grok Build', color: '#ec4899' }
      if (normalized === 'grokimagine') return { label: 'Imagine', color: '#a855f7' }
      if (normalized === 'grokchat') return { label: '聊天', color: '#6366f1' }
      if (normalized === 'api') return { label: 'API', color: '#3b82f6' }
      const palette = ['#ec4899', '#a855f7', '#6366f1', '#3b82f6', '#0ea5e9']
      return { label: String(product || '其他').replace(/^Grok/i, 'Grok '), color: palette[index % palette.length] }
    }

    function UsageCard(props) {
      const used = Math.max(0, Math.min(100, Number(props.usedPercent) || 0))
      const hasBar = Number.isFinite(Number(props.usedPercent))
      const segments = Array.isArray(props.segments) ? props.segments.filter((item) => Number.isFinite(item.usagePercent) && item.usagePercent > 0) : []
      return h('div', { className: 'xaiUsage' },
        h('div', { className: 'xaiUsageHead' },
          h('span', { className: 'xaiUsageName' }, props.name),
          h('span', { className: 'xaiUsageValue' }, props.value),
        ),
        hasBar
          ? h('div', { className: 'xaiBar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': used },
              segments.length > 0
                ? segments.map((item, index) => h('span', { key: item.product + '-' + index, className: 'xaiBarSegment', title: item.label + ' ' + Math.round(item.usagePercent) + '%', style: { width: Math.min(100, item.usagePercent) + '%', background: item.color } }))
                : h('div', { className: 'xaiBarFill' + (used >= 80 ? ' high' : ''), style: { width: used + '%' } }),
            )
          : h('div', { className: 'xaiBar' }, h('div', { className: 'xaiBarFill', style: { width: '0%' } })),
        segments.length > 0
          ? h('div', { className: 'xaiLegend' }, segments.map((item, index) => h('span', { key: item.product + '-legend-' + index, className: 'xaiLegendItem' },
              h('span', { className: 'xaiLegendDot', style: { background: item.color }, 'aria-hidden': true }),
              item.label,
              h('strong', null, Math.round(item.usagePercent) + '%'),
            )))
          : null,
        h('div', { className: 'xaiReset' }, props.footer),
      )
    }

    function XaiSection() {
      const [status, setStatus] = useState(null)
      const [error, setError] = useState('')
      const [busy, setBusy] = useState(false)
      const [pending, setPending] = useState(false)
      const loadGeneration = useRef(0)

      const load = useCallback(async (refresh) => {
        const generation = ++loadGeneration.current
        try {
          const value = await post('status', { refresh: Boolean(refresh) })
          if (generation !== loadGeneration.current) return
          setStatus(value)
          setError('')
          setPending(Boolean(value.loginPending))
        } catch (loadError) {
          if (generation !== loadGeneration.current) return
          setError('无法连接 xAI 插件服务。请检查 DSH 连接后再试。' + (messageOf(loadError) ? ' (' + messageOf(loadError) + ')' : ''))
        }
      }, [])

      useEffect(() => {
        void load(false)
        const timer = window.setInterval(() => { void load(false) }, pending ? 2000 : 30000)
        return () => { window.clearInterval(timer); ++loadGeneration.current }
      }, [load, pending])

      const login = async () => {
        ++loadGeneration.current
        setBusy(true)
        try {
          await post('start', {})
          setPending(true)
          setError('')
          void load(false)
        } catch (loginError) {
          setError(messageOf(loginError))
        } finally {
          setBusy(false)
        }
      }

      const openVerification = (uri) => {
        window.open(uri, 'dsh-xai-verification', 'noopener,noreferrer')
      }

      const logout = async () => {
        ++loadGeneration.current
        setBusy(true)
        try {
          await post('logout', {})
          await load(false)
        } catch (logoutError) {
          setError(messageOf(logoutError))
        } finally {
          setBusy(false)
        }
      }

      const refreshUsage = async () => {
        setBusy(true)
        await load(true)
        setBusy(false)
      }

      const loginState = status && status.loginState
      const loading = status === null && !error
      const connected = Boolean(status && status.loggedIn)
      const waiting = pending || Boolean(loginState && loginState.status === 'pending')
      const loginError = status && status.loginError
      const usage = status && status.usage
      const plan = usage && usage.planType ? String(usage.planType) : 'xAI 订阅'
      const periodLabel = usage && usage.periodType === 'weekly' ? '本周额度' : usage && usage.periodType === 'monthly' ? '本月额度' : '本周期额度'
      const hasLimit = usage && Number.isFinite(usage.monthlyLimit) && usage.monthlyLimit > 0
      const used = usage && Number.isFinite(usage.used) ? usage.used : undefined
      const limit = usage && Number.isFinite(usage.monthlyLimit) ? usage.monthlyLimit : undefined
      const usedPercent = usage && Number.isFinite(usage.usedPercent) ? usage.usedPercent : (hasLimit && used !== undefined ? (used / limit) * 100 : undefined)
      const percentKnown = Number.isFinite(usedPercent)
      const productSegments = usage && Array.isArray(usage.productUsage)
        ? usage.productUsage.flatMap((item, index) => {
            if (!item || !Number.isFinite(item.usagePercent) || typeof item.product !== 'string') return []
            return [{ ...item, ...productPresentation(item.product, index) }]
          })
        : []
      const periodFooter = (usage && usage.periodType === 'weekly' ? '每周重置 · ' : usage && usage.periodType === 'monthly' ? '每月重置 · ' : '') + formatPeriodEnd(usage && usage.periodEnd)
      const prepaid = usage && Number.isFinite(usage.prepaidBalance) && usage.prepaidBalance > 0
        ? ' · 预付余额 ' + formatCredits(usage.prepaidBalance)
        : ''
      const onDemand = usage && usage.onDemandEnabled === true
        ? '按需额度已开启' + (Number.isFinite(usage.onDemandCap) && usage.onDemandCap > 0 ? ' · 上限 ' + formatCredits(usage.onDemandCap) : '') + prepaid
        : usage && Number.isFinite(usage.onDemandCap) && usage.onDemandCap > 0
          ? '按需上限 ' + formatCredits(usage.onDemandCap) + prepaid
          : prepaid
            ? '预付余额 ' + formatCredits(usage.prepaidBalance)
            : '按需额度未开启'

      return h('section', { className: 'xaiSection' },
        h('h2', { className: 'xaiTitle' }, 'xAI（Grok/X 订阅）'),
        h('p', { className: 'xaiIntro' }, '使用 SuperGrok 或 X Premium 订阅登录，无需 API key。登录后自动向“模型提供方”中的 xai 路由提供有效访问令牌，并自动续期。'),
        h('div', { className: 'xaiCard' },
          h('div', { className: 'xaiHero' },
            h('div', { className: 'xaiBrand' },
              h('div', { className: 'xaiLogo', 'aria-hidden': true }, 'xAI'),
              h('div', null,
                h('h3', { className: 'xaiName' }, 'xAI 订阅'),
                h('p', { className: 'xaiMeta', title: connected && usage && usage.userId ? usage.userId : '' },
                  loading ? '正在读取 xAI 登录状态'
                    : connected ? (usage && usage.userId ? shortId(usage.userId) : '已连接 xAI 订阅账号')
                      : waiting ? '等待授权…' : '尚未连接 xAI 账号'),
              ),
            ),
            h('span', { className: 'xaiBadge ' + (connected ? 'connected' : loading || waiting ? 'pending' : '') },
              h('span', { className: 'xaiDot', 'aria-hidden': true }), loading ? '刷新中…' : connected ? '已连接' : waiting ? '等待授权' : '未登录',
            ),
          ),
          h('div', { className: 'xaiBody' },
            status === null && !error
              ? h('div', { 'aria-label': '加载中' }, h('div', { className: 'xaiSkeleton' }), h('div', { className: 'xaiSkeleton', style: { width: '72%' } }))
              : waiting && loginState && loginState.status === 'pending'
                ? h(React.Fragment, null,
                    h('p', { className: 'xaiEmpty' }, '请在 xAI 授权页登录并批准访问（使用下方用户码）：'),
                    h('div', { className: 'xaiCode' },
                      h('div', null,
                        h('div', { className: 'xaiCodeValue' }, loginState.userCode),
                        h('p', { className: 'xaiCodeHint' }, '用户码约 ' + Math.round(loginState.expiresInSeconds / 60) + ' 分钟内有效，过期后请重新登录。'),
                      ),
                      h('button', { type: 'button', className: 'xaiButton primary', onClick: () => openVerification(loginState.verificationUri) }, '打开授权页'),
                    ),
                  )
                : connected
                  ? h(React.Fragment, null,
                      h('div', { className: 'xaiPlan' },
                        h('strong', null, plan),
                        h('span', null, usage && usage.fetchedAt
                          ? '更新于 ' + new Date(usage.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : '用量信息待更新'),
                      ),
                      h('div', { className: 'xaiGrid' },
                        h(UsageCard, {
                          name: periodLabel,
                          usedPercent: usedPercent,
                          segments: productSegments,
                          value: hasLimit && used !== undefined
                            ? '已用 ' + formatCredits(used) + ' / ' + formatCredits(limit) + (percentKnown ? ' · ' + Math.round(usedPercent) + '%' : '')
                            : percentKnown
                              ? '已用 ' + Math.round(usedPercent) + '%'
                              : used !== undefined
                                ? '已用 ' + formatCredits(used) + '（上限未披露）'
                                : '额度未披露',
                          footer: periodFooter,
                        }),
                        h(UsageCard, {
                          name: '按需计费',
                          usedPercent: undefined,
                          value: onDemand,
                          footer: '访问令牌 ' + formatExpiry(status.expiresAt),
                        }),
                      ),
                      !percentKnown && !hasLimit
                        ? h('p', { className: 'xaiNotice' }, 'xAI 当前未披露本周期用量。计划档位与账单周期仍会显示；实际限额以 xAI 账户页为准。')
                        : null,
                      status.usageError ? h('p', { className: 'xaiError', role: 'status' }, '用量读取失败：' + status.usageError) : null,
                    )
                  : h('p', { className: 'xaiEmpty' }, '点击登录会向 xAI 申请设备码。插件仅在 Host 侧保存和刷新令牌，Web 页面不会读取令牌。'),
            loginError ? h('p', { className: 'xaiError', role: 'alert' }, '登录失败：' + loginError) : null,
            error ? h('p', { className: 'xaiError', role: 'alert' }, error) : null,
            h('div', { className: 'xaiActions' },
              h('button', { type: 'button', className: 'xaiButton primary', disabled: busy || waiting || loading, onClick: () => { void login() } },
                loading ? '读取状态…' : connected ? '重新登录' : waiting ? '等待授权…' : '登录 xAI'),
              connected ? h('button', { type: 'button', className: 'xaiButton', disabled: busy, onClick: () => { void refreshUsage() } }, busy ? '刷新中…' : '刷新用量') : null,
              connected ? h('button', { type: 'button', className: 'xaiButton danger', disabled: busy, onClick: () => { void logout() } }, '退出登录') : null,
            ),
          ),
        ),
        h('p', { className: 'xaiNotice' }, '此页面通过 DSH 连接管理登录；请确保仅可信用户能够访问 DSH。'),
      )
    }

    const inject = ['slots']
    function apply(ctx) {
      ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: 'xai-oauth',
        order: 12,
        label: () => 'xAI（Grok/X）',
      }, XaiSection))
    }

    exports.inject = inject
    exports.apply = apply
    return module.exports
  },
})
