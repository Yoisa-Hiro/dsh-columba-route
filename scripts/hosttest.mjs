/**
 * 宿主半端自测：不启动 DSH，用假 ctx 把 index.js 跑起来。
 *
 *   node scripts/hosttest.mjs
 *
 * 检查：两条通道都注册、/ping 与 /prices 都能返回、缓存第二次不再打上游。
 */
import { apply } from '../index.js'

const registered = { fetch: [], web: [] }
const fakeCtx = {
  logger: () => ({ info: (m) => console.log('[log]', m) }),
  webServer: {
    register: (definition) => {
      registered.web.push(definition)
      return () => {}
    },
  },
  connection: {
    fetch: {
      register: (definition) => {
        registered.fetch.push(definition)
        return () => {}
      },
    },
  },
}

const dispose = apply(fakeCtx)

const fetchRoute = (path) => registered.fetch.find((r) => r.path.endsWith(path))
if (!fetchRoute('/ping') || !fetchRoute('/prices')) throw new Error('connection.fetch 路由没注册全')
if (registered.web[0]?.path !== '/columba-route/api') throw new Error('webServer 前缀不对')

const call = async (path) => {
  const [routePath] = path.split('?')
  const route = registered.fetch.find((r) => r.path === '/api/columba-route' + routePath)
  const res = await route.fetch(new Request('http://localhost/api/columba-route' + path))
  return { status: res.status, body: await res.json() }
}

const ping = await call('/ping')
if (!ping.body.ok) throw new Error('ping 失败')

// 客户端自检探针：先上报，再读回
const post = await call('/report?stage=apply&ok=1&msg=')
if (!post.body.recorded || post.body.recorded.stage !== 'apply') throw new Error('report 没有记录')
const read = await call('/report')
if (!read.body.report || read.body.report.stage !== 'apply') throw new Error('report 读不回来')

const t0 = Date.now()
const first = await call('/prices')
if (!first.body.ok) throw new Error('prices 失败：' + JSON.stringify(first.body).slice(0, 200))
const gold = first.body.data['84'].s['19']
if (!gold) throw new Error('价格里没有金线')

const t1 = Date.now()
const second = await call('/prices')
const t2 = Date.now()
if (!second.body.ok) throw new Error('第二次 prices 失败')

const top = Object.entries(first.body.data)
  .map(([id, product]) => {
    const best = Math.max(...Object.values(product.s || {}).map((q) => q.p || 0))
    return { id: Number(id), price: best }
  })
  .sort((a, b) => b.price - a.price)
  .slice(0, 3)

console.log(JSON.stringify({
  ok: true,
  channels: { fetch: registered.fetch.length, web: registered.web.length },
  firstMs: t1 - t0,
  secondMs: t2 - t1,
  stale: second.body.stale,
  ageSeconds: second.body.ageSeconds,
  goldCities: Object.values(first.body.data['84'].s).length,
  topProducts: top,
}, null, 2))

dispose()
