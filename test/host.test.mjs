import assert from 'node:assert/strict'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

// Do not mask syntax errors or other failures: only absent package dependencies
// make this optional in a source checkout that has not installed its peers.
let XaiOAuth
let missingDependency
try {
  ;({ XaiOAuth } = await import('../lib/index.js'))
} catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND' || !/Cannot find package ['"]@deepseek-ai\//.test(error.message)) throw error
  missingDependency = error.message.split('\n')[0]
}
const skip = missingDependency ? `host dependencies not installed: ${missingDependency}` : false

function deferred() {
  let resolve
  const promise = new Promise((done) => { resolve = done })
  return { promise, resolve }
}

async function fixture(t, expires = Date.now() + 3600_000) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-xai-host-test-'))
  t.after(async () => {
    const root = await realpath(tmpdir())
    const target = await realpath(dir)
    assert.ok(target.startsWith(join(root, 'dsh-xai-host-test-')))
    await rm(target, { recursive: true, force: true })
  })
  const filename = join(dir, 'credential.json')
  await writeFile(filename, JSON.stringify({ version: 1, credential: { access: 'old-access', refresh: 'old-refresh', expires } }))
  const effects = []
  const setCalls = []
  const unsetCalls = []
  const ctx = {
    llm: { registerAdapter(routes, adapter) { this.routes = routes; this.adapter = adapter } },
    reflect: { provide() {} },
    on() {},
    effect(effect) { effects.push(effect) },
    logger: { warn() {} },
    credentials: {
      async set(...args) { setCalls.push(args) },
      async unset(...args) { unsetCalls.push(args) },
    },
    connection: { fetch: { register() { return async () => {} } } },
  }
  const service = new XaiOAuth(ctx, { path: filename })
  // Register the routes lifecycle, but not initialization or the periodic timer.
  const dispose = effects[2]()
  t.after(dispose)
  return { service, dispose, setCalls, unsetCalls }
}

test('a pending usage result cannot resurrect login or cache after logout', { skip }, async (t) => {
  const { service, unsetCalls } = await fixture(t)
  const entered = deferred()
  const finish = deferred()
  service.fetchUsage = async () => { entered.resolve(); return finish.promise }
  const pending = service.status({ refresh: true })
  await entered.promise
  await service.logout()
  finish.resolve({ planType: 'old-account', fetchedAt: Date.now() })
  const result = await pending
  assert.equal(result.loggedIn, false)
  assert.equal(service.usageCache, undefined)
  assert.equal(service.usageError, undefined)
  assert.equal((await service.status()).loggedIn, false)
  assert.equal(unsetCalls.length, 1)
})

test('a refresh in flight at logout cannot restore credentials', { skip }, async (t) => {
  const { service, setCalls, unsetCalls } = await fixture(t, Date.now() - 1)
  const entered = deferred()
  const finish = deferred()
  t.mock.method(globalThis, 'fetch', async () => { entered.resolve(); return finish.promise })
  const refresh = service.bearerToken()
  await entered.promise
  const logout = service.logout()
  finish.resolve(Response.json({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600 }))
  await Promise.all([refresh, logout])
  assert.equal(await service.readCredential(), undefined)
  assert.deepEqual(setCalls, [])
  assert.equal(unsetCalls.length, 1)
})

test('a refresh in flight at disposal cannot write credentials', { skip }, async (t) => {
  const { service, dispose, setCalls } = await fixture(t, Date.now() - 1)
  const entered = deferred()
  const finish = deferred()
  t.mock.method(globalThis, 'fetch', async () => { entered.resolve(); return finish.promise })
  const refresh = service.bearerToken()
  await entered.promise
  await dispose()
  finish.resolve(Response.json({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600 }))
  await refresh
  assert.equal((await service.readCredential()).access, 'old-access')
  assert.deepEqual(setCalls, [])
})

test('subscription models use a separate route and disappear on logout', { skip }, async () => {
  const { subscriptionAdapter, route } = await import('../lib/models.js')
  let loggedIn = true
  const adapter = subscriptionAdapter({}, {
    readCredential: async () => loggedIn ? {} : undefined,
    bearerToken: async () => loggedIn ? 'test-only' : undefined,
  })
  const models = await adapter.listModels(route)
  assert.ok(models.length > 0)
  for (const model of models) {
    assert.equal(model.provider, 'xai-subscription')
    assert.equal((await adapter.resolveModel(route, model.id)).id, model.id)
  }
  loggedIn = false
  assert.deepEqual(await adapter.listModels(route), [])
})
