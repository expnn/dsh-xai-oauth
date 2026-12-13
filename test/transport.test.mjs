import assert from 'node:assert/strict'
import test from 'node:test'
import { registerTransport } from '../lib/transport.js'

const base = 'https://dsh.example'
const paths = ['status', 'start', 'logout'].map((name) => `/api/xai-oauth/${name}`)

function setup(overrides = {}) {
  const routes = new Map()
  const disposed = []
  const calls = []
  const connection = {
    fetch: {
      register(route) {
        assert.ok(!routes.has(route.path), `duplicate route ${route.path}`)
        routes.set(route.path, route)
        return async () => { disposed.push(route.path); routes.delete(route.path) }
      },
    },
  }
  const service = {
    async status(options) { calls.push(['status', options]); return { loggedIn: false, loginPending: false } },
    async startLogin() { calls.push(['start']); return { started: true, loginState: { status: 'pending', userCode: 'ABCD', verificationUri: 'https://x.ai/activate', expiresInSeconds: 600 } } },
    async logout() { calls.push(['logout']) },
    ...overrides,
  }
  const dispose = registerTransport(connection, service)
  return { routes, calls, dispose, disposed }
}

function request(path, body = '{}', contentType = 'application/json') {
  const headers = contentType === null ? {} : { 'content-type': contentType }
  const result = new Request(`${base}${path}`, { method: 'POST', headers, body })
  if (contentType === null) result.headers.delete('content-type')
  return result
}

async function invoke(routes, operation, body = '{}', type = 'application/json') {
  return routes.get(`/api/xai-oauth/${operation}`).fetch(request(`/api/xai-oauth/${operation}`, body, type))
}

async function json(response, expectedStatus) {
  assert.equal(response.status, expectedStatus)
  assert.match(response.headers.get('content-type') ?? '', /^application\/json\b/i)
  assert.match(response.headers.get('cache-control') ?? '', /\bno-store\b/i)
  return response.json()
}

test('registers only exact POST buffered Connection routes and disposes them', async () => {
  const { routes, dispose, disposed } = setup()
  assert.deepEqual([...routes.keys()].sort(), [...paths].sort())
  for (const route of routes.values()) {
    assert.deepEqual(route.methods, ['POST'])
    assert.equal(route.requestBody, 'buffered')
    assert.equal(typeof route.fetch, 'function')
  }
  await dispose()
  await dispose()
  assert.deepEqual(disposed.sort(), [...paths].sort())
  assert.equal(routes.size, 0)
})

test('cleans up routes already registered if registration fails', async () => {
  const registered = []
  const disposed = []
  const connection = { fetch: { register(route) {
    if (registered.length === 1) throw new Error('registration failed')
    registered.push(route.path)
    return async () => { disposed.push(route.path) }
  } } }
  assert.throws(() => registerTransport(connection, {}), /registration failed/)
  assert.deepEqual(disposed, registered)
})

test('status passes only the requested refresh option and returns the public status', async () => {
  const { routes, calls, dispose } = setup()
  try {
    assert.deepEqual(await json(await invoke(routes, 'status'), 200), { loggedIn: false, loginPending: false })
    assert.deepEqual(await json(await invoke(routes, 'status', '{"refresh":true}', 'application/json; charset=utf-8'), 200), { loggedIn: false, loginPending: false })
    assert.deepEqual(await json(await invoke(routes, 'status', '{"refresh":false}'), 200), { loggedIn: false, loginPending: false })
    assert.equal(calls.length, 3)
    assert.notEqual(calls[0][1]?.refresh, true)
    assert.equal(calls[1][1]?.refresh, true)
    assert.equal(calls[2][1]?.refresh, false)
  } finally { await dispose() }
})

test('start and logout call the service and return their JSON results', async () => {
  const { routes, calls, dispose } = setup()
  try {
    const start = await json(await invoke(routes, 'start'), 200)
    assert.equal(start.started, true)
    assert.deepEqual(start.loginState, { status: 'pending', userCode: 'ABCD', verificationUri: 'https://x.ai/activate', expiresInSeconds: 600 })
    assert.deepEqual(await json(await invoke(routes, 'logout'), 200), { ok: true })
    assert.deepEqual(calls, [['start'], ['logout']])
  } finally { await dispose() }
})

test('rejects malformed JSON, non-objects, extra fields and invalid refresh types without calling service', async () => {
  const { routes, calls, dispose } = setup()
  try {
    for (const operation of ['status', 'start', 'logout']) {
      for (const body of ['', '{', 'null', '[]', 'true', '"text"', '42', '{"extra":1}']) {
        const result = await json(await invoke(routes, operation, body), 400)
        assert.equal(typeof result.error, 'string', `${operation}: ${body}`)
      }
    }
    for (const value of [null, 0, 1, 'true', {}, []]) {
      const result = await json(await invoke(routes, 'status', JSON.stringify({ refresh: value })), 400)
      assert.equal(typeof result.error, 'string')
    }
    for (const operation of ['start', 'logout']) {
      assert.equal(typeof (await json(await invoke(routes, operation, '{"refresh":true}'), 400)).error, 'string')
    }
    assert.deepEqual(calls, [])
  } finally { await dispose() }
})

test('rejects missing and non-JSON content types without invoking service', async () => {
  const { routes, calls, dispose } = setup()
  try {
    for (const operation of ['status', 'start', 'logout']) {
      for (const type of [null, '', 'text/plain', 'application/x-www-form-urlencoded', 'application/jsonp']) {
        const response = await invoke(routes, operation, '{}', type)
        assert.equal(typeof (await json(response, 415)).error, 'string')
      }
    }
    assert.deepEqual(calls, [])
  } finally { await dispose() }
})

test('does not expose credential or device secrets in successful responses', async () => {
  const secret = 'NEVER-EXPOSE-TEST-SECRET'
  const loginState = { status: 'pending', userCode: 'ABCD', verificationUri: 'https://x.ai/activate', expiresInSeconds: 600, deviceCode: secret, access_token: secret }
  const { routes, dispose } = setup({
    async status() { return { loggedIn: true, loginPending: true, loginState, csrf: secret, access: secret, refresh: secret, access_token: secret, refresh_token: secret, usage: { planType: 'test', access_token: secret, productUsage: [{ product: 'grok', usagePercent: 25, token: secret }], history: [{ year: 2026, month: 1, totalUsed: 2, token: secret }] } } },
    async startLogin() { return { started: true, loginState, access_token: secret } },
  })
  try {
    for (const operation of ['status', 'start']) {
      const body = await json(await invoke(routes, operation), 200)
      assert.ok(!JSON.stringify(body).includes(secret), `${operation} leaked a secret`)
      assert.equal(body.loginState.userCode, 'ABCD')
      if (operation === 'status') assert.deepEqual(body.usage, { planType: 'test', productUsage: [{ product: 'grok', usagePercent: 25 }], history: [{ year: 2026, month: 1, totalUsed: 2 }] })
    }
  } finally { await dispose() }
})

test('internal errors use safe JSON and never expose exception contents', async () => {
  const secret = 'NEVER-EXPOSE-ERROR-SECRET'
  const fail = async () => { throw new Error(secret) }
  const { routes, dispose } = setup({ status: fail, startLogin: fail, logout: fail })
  try {
    for (const operation of ['status', 'start', 'logout']) {
      const body = await json(await invoke(routes, operation), 500)
      assert.equal(typeof body.error, 'string')
      assert.ok(!JSON.stringify(body).includes(secret))
    }
  } finally { await dispose() }
})
