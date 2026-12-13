import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const flush = () => new Promise((resolve) => setImmediate(resolve))
const json = (value, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => value })
const deferred = () => {
  let resolve
  const promise = new Promise((done) => { resolve = done })
  return { promise, resolve }
}

// Minimal component/hook runner: enough to observe the actual registered UI,
// invoke its buttons, and deliver controlled out-of-order transport responses.
function mount({ baseURI, carrier, browserFetch }) {
  const hooks = []
  let cursor = 0
  let effect
  let timer
  let component
  let tree
  const React = {
    Fragment: Symbol('fragment'),
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useState(initial) {
      const index = cursor++
      if (!(index in hooks)) hooks[index] = initial
      return [hooks[index], (value) => { hooks[index] = typeof value === 'function' ? value(hooks[index]) : value }]
    },
    useRef(initial) {
      const index = cursor++
      if (!(index in hooks)) hooks[index] = { current: initial }
      return hooks[index]
    },
    useCallback(callback) {
      const index = cursor++
      if (!(index in hooks)) hooks[index] = callback
      return hooks[index]
    },
    useEffect(callback) { cursor++; if (!effect) effect = callback },
  }
  const document = { baseURI, querySelector: () => ({}), createElement: () => ({ dataset: {} }), head: { appendChild() {} } }
  const window = {
    __ModuleLoader__: { load(spec) {
      const plugin = spec.factory((name) => { assert.equal(name, 'react'); return React })
      plugin.apply({ slots: { inject(_name, run) { run() }, register(_options, value) { component = value } } })
    } },
    setInterval(callback) { timer = callback; return 1 },
    clearInterval() {},
  }
  const context = { window, document, URL, fetch: browserFetch || (() => { throw new Error('unexpected browser fetch') }) }
  if (carrier) context.__DSH_TRANSPORT__ = { fetch: carrier }
  vm.runInNewContext(source, context, { filename: 'client.js' })
  function render() { cursor = 0; tree = component(); return tree }
  function button(label) {
    function find(node) {
      if (!node || typeof node !== 'object') return undefined
      if (node.type === 'button' && node.children.includes(label)) return node
      return node.children?.flat(Infinity).map(find).find(Boolean)
    }
    const result = find(tree)
    assert.ok(result, `button ${label} not found`)
    return result
  }
  render()
  const cleanup = effect()
  return { render, button, tick: () => timer(), dispose: cleanup }
}

function assertPost(call, url, body) {
  assert.equal(call.url, url)
  assert.equal(call.init.method, 'POST')
  assert.equal(call.init.headers['content-type'], 'application/json')
  assert.deepEqual(JSON.parse(call.init.body), body)
  assert.equal(call.init.cache, 'no-store')
}

test('browser fetch resolves status and actions under the DSH mount path', async () => {
  const calls = []
  const page = mount({ baseURI: 'https://dsh.example/mount/', browserFetch: async (url, init) => {
    calls.push({ url, init })
    return json(url.endsWith('/status') ? { loggedIn: false, loginPending: false } : { ok: true })
  } })
  await flush()
  assertPost(calls[0], 'https://dsh.example/mount/api/xai-oauth/status', { refresh: false })
  page.render()
  page.button('登录 xAI').props.onClick()
  await flush()
  assertPost(calls[1], 'https://dsh.example/mount/api/xai-oauth/start', {})
  assertPost(calls[2], 'https://dsh.example/mount/api/xai-oauth/status', { refresh: false })
  page.dispose()
})

test('Desktop carrier receives absolute URL and refresh request', async () => {
  const calls = []
  const page = mount({ baseURI: 'http://desktop.local/nested/', carrier: async (url, init) => {
    calls.push({ url, init })
    return json({ loggedIn: true, loginPending: false })
  } })
  await flush()
  assertPost(calls[0], 'http://desktop.local/nested/api/xai-oauth/status', { refresh: false })
  page.render()
  page.button('刷新用量').props.onClick()
  await flush()
  assertPost(calls[1], 'http://desktop.local/nested/api/xai-oauth/status', { refresh: true })
  page.dispose()
})

test('an older status response cannot overwrite the post-logout status', async () => {
  const calls = []
  const old = deferred()
  const page = mount({ baseURI: 'https://dsh.example/app/', carrier: async (url, init) => {
    calls.push({ url, init })
    if (calls.length === 2) return old.promise
    if (url.endsWith('/logout')) return json({ ok: true })
    return json({ loggedIn: calls.length === 1, loginPending: false })
  } })
  await flush()
  page.render()
  page.tick() // Start an old status request and leave it pending.
  page.button('退出登录').props.onClick()
  await flush()
  assertPost(calls[1], 'https://dsh.example/app/api/xai-oauth/status', { refresh: false })
  assertPost(calls[2], 'https://dsh.example/app/api/xai-oauth/logout', {})
  assertPost(calls[3], 'https://dsh.example/app/api/xai-oauth/status', { refresh: false })
  page.render()
  page.button('登录 xAI')
  old.resolve(json({ loggedIn: true, loginPending: false }))
  await flush()
  page.render()
  page.button('登录 xAI')
  page.dispose()
})
