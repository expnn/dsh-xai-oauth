/** Exact routes are admitted by DSH Connection, which authenticates the caller
 * and permits only the owner peer before dispatching registered Fetch routes. */
const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
const json = (status, value) => new Response(JSON.stringify(value), { status, headers })

// Never serialize the service object or upstream OAuth payloads wholesale.
function pick(value, fields) {
  if (!value || typeof value !== 'object') return undefined
  return Object.fromEntries(fields.filter((key) => value[key] !== null && ['string', 'number', 'boolean'].includes(typeof value[key])).map((key) => [key, value[key]]))
}
const loginFields = ['status', 'userCode', 'verificationUri', 'expiresInSeconds', 'error']
const usageFields = ['planType', 'creditUsagePercent', 'used', 'monthlyLimit', 'onDemandCap', 'onDemandUsed', 'prepaidBalance', 'minBeforeHittingSl', 'topupAmount', 'maxAmountPerMonth', 'isUnifiedBillingUser', 'onDemandEnabled', 'usedPercent', 'periodType', 'periodStart', 'periodEnd', 'userId', 'teamId', 'fetchedAt']
function publicStatus(value) {
  const result = pick(value, ['loggedIn', 'expiresAt', 'loginPending', 'loginError', 'usageError']) ?? {}
  if (value?.loginState) result.loginState = pick(value.loginState, loginFields)
  if (value?.usage) {
    result.usage = pick(value.usage, usageFields)
    if (Array.isArray(value.usage.productUsage)) result.usage.productUsage = value.usage.productUsage.map((row) => pick(row, ['product', 'usagePercent']))
    if (Array.isArray(value.usage.history)) result.usage.history = value.usage.history.map((row) => pick(row, ['year', 'month', 'totalUsed']))
  }
  return result
}

export function registerTransport(connection, service) {
  const disposers = []
  try {
    for (const action of ['status', 'start', 'logout']) {
      disposers.push(connection.fetch.register({
        path: `/api/xai-oauth/${action}`,
        methods: ['POST'],
        requestBody: 'buffered',
        async fetch(request) {
          if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') return json(415, { error: 'Content-Type must be application/json' })
          let body
          try { body = await request.json() } catch { return json(400, { error: 'Invalid JSON' }) }
          if (body === null || typeof body !== 'object' || Array.isArray(body)
            || Object.keys(body).some((key) => action !== 'status' || key !== 'refresh')
            || (Object.hasOwn(body, 'refresh') && typeof body.refresh !== 'boolean')) {
            return json(400, { error: 'Invalid request' })
          }
          try {
            if (action === 'status') return json(200, publicStatus(await service.status(body)))
            if (action === 'start') {
              const result = await service.startLogin()
              return json(200, { started: result.started, loginState: pick(result.loginState, loginFields) })
            }
            await service.logout()
            return json(200, { ok: true })
          } catch {
            return json(500, { error: 'xAI OAuth request failed' })
          }
        },
      }))
    }
  } catch (error) {
    for (const dispose of disposers.reverse()) {
      try { void Promise.resolve(dispose()).catch(() => {}) } catch { /* attempt remaining cleanup */ }
    }
    throw error
  }
  let disposed = false
  return async () => {
    if (disposed) return
    disposed = true
    const results = await Promise.allSettled(disposers.reverse().map((dispose) => Promise.resolve().then(dispose)))
    const failed = results.find((result) => result.status === 'rejected')
    if (failed) throw failed.reason
  }
}
