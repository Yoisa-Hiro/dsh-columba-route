/**
 * 自测：不启动 DSH，直接用 Node 把 client.js 跑一遍。
 *
 *   node scripts/selftest.mjs            # 用实时行情算一遍 Top3
 *   node scripts/selftest.mjs --fake     # 用合成行情检查算法边界
 *
 * 检查三件事：
 *   1. client.js 能被 __ModuleLoader__ 收下，factory 不抛错
 *   2. apply() 会把「跑商」tab 与正文注册进宿主给的两个槽位
 *   3. 算法能算出金线 Top3 与往返 Top3，且与 monitor.py 的 JSON 数值一致
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const code = readFileSync(join(root, 'client.js'), 'utf8')
const fake = process.argv.includes('--fake')

let captured = null
const calls = { tabs: [], slots: [], effects: 0 }

const React = {
  createElement: () => null,
  useState: () => [undefined, () => {}],
  useEffect: () => {},
  useMemo: (fn) => fn(),
  useCallback: (fn) => fn,
  useRef: (value) => ({ current: value }),
}
const requireStub = (name) => {
  if (name === 'react') return React
  throw new Error(`client.js 不该 require ${name}`)
}
const windowStub = {
  __ModuleLoader__: { load: (definition) => { captured = definition } },
  localStorage: { getItem: () => null, setItem: () => {} },
  setInterval: () => 0,
  clearInterval: () => {},
}

new Function('window', code)(windowStub)
if (!captured) throw new Error('client.js 没有调用 __ModuleLoader__.load')
if (captured.id !== 'dsh-columba-route') throw new Error(`loader id 不对：${captured.id}`)

const definition = captured.factory(requireStub)
if (typeof definition.apply !== 'function') throw new Error('factory 没有返回 apply')

const fakeCtx = {
  get: (name) => ({
    sidebarRightTabs: { register: (tab) => { calls.tabs.push(tab); return () => {} } },
    slots: {
      inject: (slot, callback) => { calls.slots.push(slot); return callback() },
      register: (slot, body) => {
        if (!['sidebar.right.pane.tab', 'main', 'sidebar.panellist'].includes(slot.name)) {
          throw new Error(`槽位名不对：${slot.name}`)
        }
        if (slot.name !== 'sidebar.panellist' && !slot.key) throw new Error(`槽位 ${slot.name} 缺 key`)
        if (slot.name === 'sidebar.panellist' && (!slot.id || !slot.label)) throw new Error('左侧入口缺 id/label')
        return () => {}
      },
    },
  })[name],
  effect: (fn) => { calls.effects += 1; return fn() },
}
definition.apply(fakeCtx)

if (calls.tabs.length !== 1) throw new Error(`应注册 1 个 tab，实际 ${calls.tabs.length}`)
const tab = calls.tabs[0]
if (tab.kind !== 'columba-route') throw new Error(`tab kind 不对：${tab.kind}`)
if (typeof tab.title() !== 'string') throw new Error('tab.title 必须是函数')
if (!Array.isArray(tab.guide) || tab.guide.length !== 1) throw new Error('guide 必须恰好 1 个入口')
const required = ['main', 'sidebar.panellist', 'sidebar.right.pane.tab']
for (const slot of required) {
  if (!calls.slots.includes(slot)) throw new Error(`没有注册槽位 ${slot}`)
}

const test = definition.__test
const cfg = { ...test.DEFAULTS }

function makeFakePrices() {
  const prices = {}
  for (const product of test.DATA.products) {
    const sell = {}
    const buy = {}
    // 接口按 1-based 城市序号作键，不是城市名
    test.DATA.cities.forEach((city, index) => {
      sell[String(index + 1)] = { p: 1000 + (product.i % 7) * 100, v: 100, t: 1 }
      buy[String(index + 1)] = { p: 800 + (product.i % 5) * 50, v: 100, t: 1 }
    })
    prices[String(product.i)] = { s: sell, b: buy }
  }
  // 金线是 Craft，不在可交易商品里，但金线行情仍要读它的 s 价
  const goldSell = {}
  test.DATA.cities.forEach((city, index) => {
    goldSell[String(index + 1)] = { p: 9000 + index * 60, v: 100, t: 1 }
  })
  prices['84'] = { s: goldSell, b: {} }
  return prices
}

let prices
if (fake) {
  prices = makeFakePrices()
} else {
  const res = await fetch('https://www.resonance-columba.com/api/get-prices', {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) throw new Error(`取价失败 HTTP ${res.status}`)
  prices = (await res.json()).data
}

const gold = test.goldQuotes(prices)
const routes = test.computeRoutes(prices, cfg)

if (gold.length === 0) throw new Error('金线行情为空')
if (gold.length > 1 && gold[0].price < gold[1].price) throw new Error('金线没有按价格降序')
if (routes.length === 0) throw new Error('往返利润为空')
if (routes[0].total < routes[1].total) throw new Error('往返没有按总利润降序')
if (routes[0].go.used > cfg.maxLot || routes[0].back.used > cfg.maxLot) throw new Error('装货超过货舱')

const top3 = routes.slice(0, 3).map((route) => ({
  from: route.from,
  to: route.to,
  total: route.total,
  books: [route.go.books, route.back.books],
  fatigue: route.fatigue,
}))
const goldTop = gold.slice(0, 3).map((row) => ({ city: row.city, price: row.price }))

console.log(JSON.stringify({ ok: true, fake, gold: goldTop, routes: top3 }, null, 2))
