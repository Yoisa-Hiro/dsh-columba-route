/**
 * 渲染冒烟测试：用最小 React 壳把面板函数跑一遍，确认没有运行期异常、关键文案在。
 *
 *   node scripts/rendertest.mjs
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const code = readFileSync(join(root, 'client.js'), 'utf8')

let captured = null
const store = { values: [] }
const React = {
  createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat() }),
  useState: (init) => {
    const value = typeof init === 'function' ? init() : init
    store.values.push(value)
    return [value, () => {}]
  },
  useEffect: () => {},
  useMemo: (fn) => fn(),
  useCallback: (fn) => fn,
  useRef: (value) => ({ current: value }),
}
const windowStub = {
  __ModuleLoader__: { load: (d) => { captured = d } },
  localStorage: { getItem: () => null, setItem: () => {} },
  setInterval: () => 0,
  clearInterval: () => {},
}

new Function('window', code)(windowStub)
const definition = captured.factory((name) => {
  if (name === 'react') return React
  throw new Error(`不该 require ${name}`)
})
const { Panel, GoldTable, RouteCard, goldQuotes, computeRoutes, DEFAULTS, DATA } = definition.__test

function render(node) {
  if (node == null || node === false || node === true) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(render).join('')
  if (typeof node.type === 'function') return render(node.type({ ...node.props, children: node.children }))
  return render(node.children || [])
}

// 1. 空数据时的骨架（Panel 首帧）
const skeleton = render(Panel())
if (!skeleton.includes('科伦巴跑商')) throw new Error('骨架里没有标题')
if (!skeleton.includes('正在获取行情') && !skeleton.includes('等待行情')) throw new Error('骨架里没有加载文案')

// 2. 假数据下的金线榜与路线卡
const prices = {}
for (const product of DATA.products) {
  const sell = {}
  const buy = {}
  DATA.cities.forEach((_city, index) => {
    sell[String(index + 1)] = { p: 900 + index * 20, v: 100, t: 1 }
    buy[String(index + 1)] = { p: 500 + (product.i % 3) * 10, v: 100, t: 1 }
  })
  prices[String(product.i)] = { s: sell, b: buy }
}
const byIndex = {}
DATA.cities.forEach((city, index) => { byIndex[String(index + 1)] = { p: 9000 + index * 80, v: 100, t: 1 } })
prices['84'] = { s: byIndex, b: {} }

const gold = goldQuotes(prices)
const maxIndex = DATA.cities.length - 2 // 末位武林源被排除
if (gold[0].price !== 9000 + maxIndex * 80) throw new Error('金线排序不对')

const goldHtml = render(GoldTable({ rows: gold, threshold: 20000, limit: 3 }))
if (!goldHtml.includes('距阈值')) throw new Error('金线榜缺差额')
if (!goldHtml.includes(gold[0].city)) throw new Error('金线榜缺城市')

const routes = computeRoutes(prices, DEFAULTS)
const route = routes[0]
const routeHtml = render(RouteCard({ route, index: 0, open: true, onToggle: () => {} }))
if (!routeHtml.includes(route.from) || !routeHtml.includes(route.to)) throw new Error('路线卡缺城市')
if (!routeHtml.includes('去程') || !routeHtml.includes('回程')) throw new Error('路线卡缺两程')
if (!routeHtml.includes('体力')) throw new Error('路线卡缺体力')

console.log(JSON.stringify({
  ok: true,
  skeletonChars: skeleton.length,
  goldChars: goldHtml.length,
  routeChars: routeHtml.length,
  goldTop: gold.slice(0, 3).map((row) => row.city),
  routeTop: routes.slice(0, 3).map((r) => `${r.from}→${r.to} ${r.total}`),
}, null, 2))



