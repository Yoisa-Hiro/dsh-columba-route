/**
 * dsh-columba-route —— 科伦巴商会跑商面板（浏览器半端）
 * ============================================================================
 * 自注册脚本，不是 ESM：
 *
 *     window.__ModuleLoader__.load({ id: '<包名>', factory: (require) => ({ inject, apply }) })
 *
 * 面板挂在右侧 Sidebar 的一个 tab 里：
 *   · ctx.sidebarRightTabs.register(...)  声明 tab 类型 + 引导页入口
 *   · ctx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, Body)
 *
 * 数据走宿主半端注册的 /api/columba-route/prices（含 90 秒缓存），
 * 算法与 columba_monitor/monitor.py 同口径：实时买价、两道税、单件小数利润、按件装满货舱。
 * ============================================================================
 */
window.__ModuleLoader__.load({
  id: 'dsh-columba-route',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useCallback, useRef } = React

    const DATA = __DATA__

    // ---------------------------------------------------------------- 常量
    const TAB_ID = 'dsh-columba-route'
    const TAB_KIND = 'columba-route'
    const PANEL_ID = 'columba-route' // 左侧导航「跑商」与 main 面板共用的 id
    const GOLD_ID = 84 // 纯金线材：PRODUCTS 数组 1-based 第 84 号
    const EXCLUDED = ['武林源'] // 活动地图，暂时没有复刻
    const SETTINGS_KEY = 'dsh.columba-route.settings.v1'
    const API_BASES = ['/api/columba-route', '/columba-route/api']
    const POLL_MS = 180000

    const DEFAULTS = {
      threshold: 10000,
      booksGo: 5,
      booksBack: 5,
      maxLot: 1043,
      prestige: 20,
      showGold: 3,
      showRoutes: 3,
    }

    const CITY_INDEX = Object.create(null)
    DATA.cities.forEach((name, i) => { CITY_INDEX[name] = i + 1 })
    const PRESTIGE_SET = new Set(DATA.prestigeCities)
    const ATTACH = DATA.attach || {}
    const LEVELS = DATA.levels
    const FATIGUE = DATA.fatigue
    const PRODUCTS = DATA.products

    // ---------------------------------------------------------------- 算法
    const jsRound = (x) => Math.floor(x + 0.5)

    /** 城市 → 声望主城 → 等级；找不到等级就跳过该城（与站点一致）。 */
    function prestigeLevel(city, cfg) {
      const main = ATTACH[city] || city
      if (!PRESTIGE_SET.has(main)) return null
      const level = Number(cfg.prestige)
      return Number.isFinite(level) ? Math.max(1, Math.min(20, Math.trunc(level))) : null
    }

    /** 该城税率：卫星城沿用主城的特殊税率（七号自由港 / 能源研究所更低）。 */
    function taxRate(city, level) {
      const main = ATTACH[city] || city
      const row = LEVELS[level - 1]
      const special = row.specialTax || {}
      return typeof special[main] === 'number' ? special[main] : row.generalTax
    }

    function fatigueOf(a, b) {
      return FATIGUE[a + '|' + b] ?? FATIGUE[b + '|' + a] ?? 0
    }

    function priceOf(prices, productId, kind, city) {
      const product = prices[String(productId)]
      if (!product) return 0
      const byCity = product[kind]
      if (!byCity) return 0
      const quote = byCity[String(CITY_INDEX[city])]
      if (!quote) return 0
      return Number(quote.p) || 0
    }

    /**
     * 单程：origin 买、dest 卖，用 books 本进货书。
     * 与 columba_monitor/monitor.py 的 leg_profit 同口径：
     * 买价用实时 b 价、卖价用实时 s 价、两道税、单件利润保留小数、整腿最后取整。
     */
    function legProfit(origin, dest, books, prices, cfg) {
      const empty = { profit: 0, picks: [], used: 0, fatigue: 0, books }
      const level = prestigeLevel(origin, cfg)
      const destLevel = prestigeLevel(dest, cfg)
      if (level === null || destLevel === null) return empty

      const row = LEVELS[level - 1]
      const extraBuy = Number(row.extraBuy) || 0
      const originTax = taxRate(origin, level)
      const destTax = taxRate(dest, destLevel)
      const maxLot = Math.max(1, Math.trunc(Number(cfg.maxLot) || 1043))
      const bargain = 0
      const raisePct = 0

      const candidates = []
      for (const product of PRODUCTS) {
        const baseLot = (product.bl || {})[origin]
        if (!baseLot) continue
        const marketSell = priceOf(prices, product.i, 's', dest)
        const marketBuy = priceOf(prices, product.i, 'b', origin)
        if (!(marketSell > 0) || !(marketBuy > 0)) continue

        const buyPrice = marketBuy * (1 - bargain / 100)
        const sellPrice = jsRound(marketSell * (1 + raisePct / 100))
        let unit = sellPrice - buyPrice
        unit -= unit * destTax
        unit -= buyPrice * originTax
        if (!(unit > 0)) continue

        const buyLot = jsRound(Number(baseLot) * (100 + 100 * extraBuy) / 100)
        if (!(buyLot > 0)) continue

        candidates.push({ name: product.n, unit, buyPrice, sellPrice, buyLot, available: buyLot * (books + 1) })
      }

      candidates.sort((a, b) => b.unit - a.unit)

      let remaining = maxLot
      let raw = 0
      const picks = []
      for (const item of candidates) {
        if (remaining <= 0) break
        const qty = Math.min(remaining, item.available)
        if (qty <= 0) continue
        picks.push({
          name: item.name,
          qty,
          unit: item.unit,
          profit: jsRound(item.unit * qty),
          buyPrice: jsRound(item.buyPrice),
          sellPrice: item.sellPrice,
        })
        remaining -= qty
        raw += item.unit * qty
      }

      return {
        profit: jsRound(raw),
        picks,
        used: maxLot - remaining,
        fatigue: fatigueOf(origin, dest),
        books,
      }
    }

    const activeCities = () => DATA.cities.filter((c) => !EXCLUDED.includes(c))

    /** 所有无序城市对的往返收益；固定「去程 / 回程」本数，双向都试，取更赚的方向当去程。 */
    function computeRoutes(prices, cfg) {
      const booksGo = Math.max(0, Math.min(50, Math.trunc(Number(cfg.booksGo) || 0)))
      const booksBack = Math.max(0, Math.min(50, Math.trunc(Number(cfg.booksBack) || 0)))
      const cities = activeCities()
      const cache = new Map()

      const leg = (a, b, n) => {
        const key = a + '|' + b + '|' + n
        let value = cache.get(key)
        if (!value) {
          value = legProfit(a, b, n, prices, cfg)
          cache.set(key, value)
        }
        return value
      }

      const routes = []
      for (let i = 0; i < cities.length; i += 1) {
        for (let j = i + 1; j < cities.length; j += 1) {
          const a = cities[i]
          const b = cities[j]
          let best = null
          for (const [x, y] of [[a, b], [b, a]]) {
            const go = leg(x, y, booksGo)
            const back = leg(y, x, booksBack)
            const total = go.profit + back.profit
            if (!best || total > best.total) {
              best = { from: x, to: y, total, go, back, fatigue: go.fatigue + back.fatigue }
            }
          }
          if (best && best.total > 0) routes.push(best)
        }
      }

      routes.sort((a, b) => (b.total - a.total) || (a.fatigue - b.fatigue))
      return routes
    }

    /** 金线各城现价，按价格降序。 */
    function goldQuotes(prices) {
      const rows = []
      for (const city of DATA.cities) {
        if (EXCLUDED.includes(city)) continue
        const quote = prices[String(GOLD_ID)] && prices[String(GOLD_ID)].s
          ? prices[String(GOLD_ID)].s[String(CITY_INDEX[city])]
          : null
        if (!quote || !(Number(quote.p) > 0)) continue
        rows.push({ city, price: Number(quote.p), trend: Number(quote.v) || 0 })
      }
      rows.sort((a, b) => b.price - a.price)
      return rows
    }

    // ---------------------------------------------------------------- 数据
    let resolvedBase = null
    async function resolveBase() {
      if (resolvedBase) return resolvedBase
      for (const base of API_BASES) {
        try {
          const res = await fetch(base + '/ping', {
            credentials: 'same-origin',
            signal: AbortSignal.timeout ? AbortSignal.timeout(3000) : undefined,
          })
          if (res.ok) {
            resolvedBase = base
            return base
          }
        } catch (error) {
          // 换下一条通道（桌面走 connection.fetch，Web 走 webServer 前缀）
        }
      }
      resolvedBase = API_BASES[0]
      return resolvedBase
    }

    async function requestPrices() {
      const base = await resolveBase()
      const res = await fetch(base + '/prices?ts=' + Date.now(), {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined,
      })
      const body = await res.json().catch(() => null)
      if (!res.ok || !body || !body.ok) {
        throw new Error((body && body.error) || ('HTTP ' + res.status))
      }
      return { data: body.data, fetchedAt: body.fetchedAt }
    }

    function loadSettings() {
      try {
        const raw = window.localStorage.getItem(SETTINGS_KEY)
        if (!raw) return { ...DEFAULTS }
        const parsed = JSON.parse(raw)
        const merged = { ...DEFAULTS }
        for (const key of Object.keys(DEFAULTS)) {
          const value = Number(parsed[key])
          if (Number.isFinite(value)) merged[key] = value
        }
        return merged
      } catch (error) {
        return { ...DEFAULTS }
      }
    }

    function saveSettings(settings) {
      try {
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
      } catch (error) {
        // 隐私模式写不进去也不该炸面板
      }
    }

    // ---------------------------------------------------------------- 展示工具
    const fmt = (n) => Math.round(n).toLocaleString('en-US')
    const ink = 'var(--dsw-alias-label-primary, #1f2328)'
    const inkSoft = 'var(--dsw-alias-label-secondary, #5f6672)'
    const inkFaint = 'var(--dsw-alias-label-tertiary, #8a919c)'
    const line = 'var(--dsw-alias-border-l2, rgba(0,0,0,0.10))'
    const layer = 'var(--dsw-alias-bg-layer-1, rgba(255,255,255,0.62))'
    const hover = 'var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,0.04))'
    const accent = 'var(--dsw-alias-brand-primary, #4d6bfe)'
    const danger = 'var(--dsw-alias-state-error-primary, #d1242f)'
    const good = 'var(--dsw-alias-state-success-primary, #1a7f37)'

    const sectionTitle = (text, aside) => h('div', {
      style: {
        display: 'flex', alignItems: 'baseline', justifyContent: 'space-between',
        gap: 8, margin: '14px 0 8px',
      },
    }, [
      h('div', { key: 't', style: { fontSize: 12, fontWeight: 600, letterSpacing: 0.4, color: inkSoft } }, text),
      aside ? h('div', { key: 'a', style: { fontSize: 11, color: inkFaint } }, aside) : null,
    ])

    const chipStyle = (active) => ({
      fontSize: 11,
      lineHeight: '18px',
      padding: '2px 8px',
      borderRadius: 999,
      border: '0.5px solid ' + (active ? 'transparent' : line),
      background: active ? accent : 'transparent',
      color: active ? '#fff' : inkSoft,
      cursor: 'pointer',
    })

    function NumberField({ label, value, min, max, step, onChange }) {
      return h('label', {
        style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
      }, [
        h('span', { key: 'l', style: { fontSize: 12, color: inkSoft } }, label),
        h('input', {
          key: 'i',
          type: 'number',
          value,
          min,
          max,
          step: step || 1,
          onChange: (event) => {
            const next = Number(event.target.value)
            if (Number.isFinite(next)) onChange(next)
          },
          style: {
            width: 92,
            fontSize: 12,
            padding: '3px 6px',
            borderRadius: 6,
            border: '0.5px solid ' + line,
            background: 'transparent',
            color: ink,
            textAlign: 'right',
            outline: 'none',
          },
        }),
      ])
    }

    function GoldTable({ rows, threshold, limit }) {
      const shown = rows.slice(0, Math.max(1, limit))
      return h('div', { style: { border: '0.5px solid ' + line, borderRadius: 10, overflow: 'hidden' } },
        shown.map((row, index) => {
          const hot = row.price > threshold
          const delta = row.trend - 100
          return h('div', {
            key: row.city,
            style: {
              display: 'grid',
              gridTemplateColumns: '18px 1fr auto',
              alignItems: 'center',
              gap: 8,
              padding: '7px 10px',
              borderTop: index === 0 ? 'none' : '0.5px solid ' + line,
              background: hot ? 'rgba(209,36,47,0.07)' : 'transparent',
            },
          }, [
            h('div', { key: 'n', style: { fontSize: 11, color: inkFaint } }, String(index + 1)),
            h('div', { key: 'c', style: { minWidth: 0 } }, [
              h('div', { key: 'name', style: { fontSize: 12.5, color: ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, row.city),
              h('div', { key: 'gap', style: { fontSize: 10.5, color: hot ? danger : inkFaint, marginTop: 1 } },
                hot ? ('超出阈值 ' + fmt(row.price - threshold)) : ('距阈值 ' + fmt(threshold - row.price))),
            ]),
            h('div', { key: 'p', style: { textAlign: 'right' } }, [
              h('div', { key: 'v', style: { fontSize: 13.5, fontWeight: 600, color: hot ? danger : ink, fontVariantNumeric: 'tabular-nums' } }, fmt(row.price)),
              h('div', { key: 'd', style: { fontSize: 10.5, color: delta >= 0 ? good : inkFaint } }, (delta >= 0 ? '↑' : '↓') + Math.abs(delta) + '%'),
            ]),
          ])
        }),
      )
    }

    function LegBlock({ title, leg }) {
      const picks = leg.picks.slice(0, 3)
      return h('div', { style: { marginTop: 8 } }, [
        h('div', { key: 'h', style: { display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: inkSoft } }, [
          h('span', { key: 't' }, title + ' · ' + leg.books + ' 本'),
          h('span', { key: 'p', style: { color: ink, fontVariantNumeric: 'tabular-nums' } }, fmt(leg.profit)),
        ]),
        picks.length === 0
          ? h('div', { key: 'e', style: { fontSize: 11, color: inkFaint, marginTop: 4 } }, '这一程没有正利润商品')
          : h('div', { key: 'l', style: { marginTop: 4 } }, picks.map((pick) => h('div', {
            key: pick.name,
            style: { display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11.5, color: inkSoft, padding: '1px 0' },
          }, [
            h('span', { key: 'n', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, pick.name + ' ×' + pick.qty),
            h('span', { key: 'v', style: { color: ink, fontVariantNumeric: 'tabular-nums' } }, fmt(pick.profit)),
          ]))),
      ])
    }

    function RouteCard({ route, index, open, onToggle }) {
      const ratio = route.fatigue > 0 ? route.total / route.fatigue : null
      return h('div', {
        style: { border: '0.5px solid ' + line, borderRadius: 10, overflow: 'hidden', marginBottom: 8, background: layer },
      }, [
        h('button', {
          key: 'head',
          type: 'button',
          onClick: onToggle,
          style: {
            width: '100%', textAlign: 'left', cursor: 'pointer', border: 'none',
            background: 'transparent', color: ink, padding: '9px 10px', display: 'block',
          },
        }, [
          h('div', { key: 'row1', style: { display: 'flex', alignItems: 'baseline', gap: 8 } }, [
            h('span', { key: 'n', style: { fontSize: 11, color: inkFaint, width: 14 } }, String(index + 1)),
            h('span', { key: 'c', style: { flex: 1, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
              route.from + ' → ' + route.to),
            h('span', { key: 'p', style: { fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums' } }, fmt(route.total)),
          ]),
          h('div', { key: 'row2', style: { display: 'flex', gap: 10, marginTop: 3, fontSize: 10.5, color: inkFaint, paddingLeft: 22 } }, [
            h('span', { key: 'b' }, '去 ' + route.go.books + ' / 回 ' + route.back.books + ' 本'),
            h('span', { key: 'f' }, '体力 ' + route.fatigue),
            ratio === null ? null : h('span', { key: 'r' }, '比 ' + fmt(ratio)),
            h('span', { key: 'x', style: { marginLeft: 'auto' } }, open ? '收起' : '展开'),
          ]),
        ]),
        open ? h('div', {
          key: 'body',
          style: { padding: '0 10px 10px', borderTop: '0.5px solid ' + line },
        }, [
          h(LegBlock, { key: 'go', title: '去程 ' + route.from + ' → ' + route.to, leg: route.go }),
          h(LegBlock, { key: 'back', title: '回程 ' + route.to + ' → ' + route.from, leg: route.back }),
        ]) : null,
      ])
    }

    // ---------------------------------------------------------------- 面板
    function Panel() {
      const [settings, setSettings] = useState(loadSettings)
      const [payload, setPayload] = useState(null)
      const [loading, setLoading] = useState(false)
      const [error, setError] = useState('')
      const [openIndex, setOpenIndex] = useState(-1)
      const [showSettings, setShowSettings] = useState(false)

      const mounted = useRef(true)

      const refresh = useCallback(async () => {
        setLoading(true)
        try {
          const next = await requestPrices()
          if (!mounted.current) return
          setPayload(next)
          setError('')
        } catch (error) {
          if (mounted.current) setError(String((error && error.message) || error))
        } finally {
          if (mounted.current) setLoading(false)
        }
      }, [])

      useEffect(() => {
        mounted.current = true
        refresh()
        const timer = window.setInterval(refresh, POLL_MS)
        return () => {
          mounted.current = false
          window.clearInterval(timer)
        }
      }, [refresh])

      useEffect(() => { saveSettings(settings) }, [settings])

      const prices = payload ? payload.data : null
      const gold = useMemo(() => (prices ? goldQuotes(prices) : []), [prices])
      const routes = useMemo(() => (prices ? computeRoutes(prices, settings) : []), [prices, settings])

      const hot = gold.filter((row) => row.price > settings.threshold)
      const dataTime = payload && payload.fetchedAt
        ? new Date(payload.fetchedAt).toLocaleTimeString('zh-CN', { hour12: false })
        : '—'

      const set = (key) => (value) => setSettings((prev) => ({ ...prev, [key]: value }))

      if (!prices) {
        return h('div', { style: { padding: 16, color: inkSoft, fontSize: 12.5 } }, [
          h('div', { key: 'title', style: { fontSize: 14, fontWeight: 600, color: ink, marginBottom: 10 } }, '科伦巴跑商'),
          error
            ? h('div', { key: 'err' }, [
              h('div', { key: 'm', style: { color: danger, marginBottom: 8 } }, '取价失败：' + error),
              h('button', { key: 'r', type: 'button', onClick: refresh, style: chipStyle(true) }, '重试'),
            ])
            : h('div', { key: 'load' }, loading ? '正在获取行情…' : '等待行情…'),
        ])
      }

      return h('div', {
        style: {
          padding: '12px 12px 20px',
          fontSize: 12.5,
          color: ink,
          overflowY: 'auto',
          height: '100%',
          boxSizing: 'border-box',
        },
      }, [
        // 头部
        h('div', { key: 'head', style: { display: 'flex', alignItems: 'center', gap: 8 } }, [
          h('div', { key: 't', style: { fontSize: 15, fontWeight: 600, flex: 1 } }, '科伦巴跑商'),
          h('div', { key: 'time', style: { fontSize: 10.5, color: inkFaint } }, dataTime),
          h('button', {
            key: 'refresh',
            type: 'button',
            title: '立即刷新',
            onClick: refresh,
            disabled: loading,
            style: {
              border: '0.5px solid ' + line, background: 'transparent', color: loading ? inkFaint : inkSoft,
              borderRadius: 6, fontSize: 11.5, padding: '3px 8px', cursor: loading ? 'default' : 'pointer',
            },
          }, loading ? '刷新中' : '刷新'),
          h('button', {
            key: 'gear',
            type: 'button',
            title: '参数设置',
            onClick: () => setShowSettings((v) => !v),
            style: {
              border: '0.5px solid ' + line, background: showSettings ? accent : 'transparent',
              color: showSettings ? '#fff' : inkSoft, borderRadius: 6, fontSize: 11.5,
              padding: '3px 8px', cursor: 'pointer',
            },
          }, '设置'),
        ]),

        hot.length > 0
          ? h('div', {
            key: 'alert',
            style: {
              marginTop: 10, padding: '7px 10px', borderRadius: 8, fontSize: 12,
              background: 'rgba(209,36,47,0.10)', color: danger, border: '0.5px solid rgba(209,36,47,0.35)',
            },
          }, '⚠ 金线破万：' + hot.map((row) => row.city + ' ' + fmt(row.price)).join('、'))
          : null,

        showSettings ? h('div', {
          key: 'settings',
          style: {
            marginTop: 10, padding: '10px 12px', border: '0.5px solid ' + line,
            borderRadius: 10, background: layer,
          },
        }, [
          h(NumberField, { key: 'th', label: '提醒阈值', value: settings.threshold, min: 1, step: 100, onChange: set('threshold') }),
          h(NumberField, { key: 'go', label: '去程进货书', value: settings.booksGo, min: 0, max: 50, onChange: set('booksGo') }),
          h(NumberField, { key: 'back', label: '回程进货书', value: settings.booksBack, min: 0, max: 50, onChange: set('booksBack') }),
          h(NumberField, { key: 'lot', label: '货舱容量', value: settings.maxLot, min: 1, step: 1, onChange: set('maxLot') }),
          h(NumberField, { key: 'pre', label: '贸易等级 / 声望', value: settings.prestige, min: 1, max: 20, onChange: set('prestige') }),
          h('div', { key: 'note', style: { fontSize: 10.5, color: inkFaint, marginTop: 4 } }, '已排除活动地图：' + EXCLUDED.join('、')),
        ]) : null,

        sectionTitle('金线行情', '阈值 ' + fmt(settings.threshold)),
        h(GoldTable, { key: 'gold', rows: gold, threshold: settings.threshold, limit: settings.showGold }),

        sectionTitle('往返利润 Top ' + settings.showRoutes, '去 ' + settings.booksGo + ' / 回 ' + settings.booksBack + ' 本 · 货舱 ' + settings.maxLot),
        routes.slice(0, settings.showRoutes).map((route, index) => h(RouteCard, {
          key: route.from + '|' + route.to,
          route,
          index,
          open: openIndex === index,
          onToggle: () => setOpenIndex((value) => (value === index ? -1 : index)),
        })),

        error
          ? h('div', { key: 'err', style: { marginTop: 10, fontSize: 11, color: danger } }, '上一次刷新失败：' + error)
          : null,

        h('div', { key: 'foot', style: { marginTop: 14, fontSize: 10.5, color: inkFaint, lineHeight: 1.6 } },
          '数据来自科伦巴商会价格接口，每 3 分钟自动刷新。算法与本地 monitor.py 同口径；仅供跑商参考。'),
      ])
    }

    // 左侧导航图标（props: size / active）
    function PanelIcon({ size = 18, active = false }) {
      const stroke = active ? accent : 'currentColor'
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke,
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      }, [
        h('path', { key: 'line', d: 'M3.5 17.5 8.8 11.6l3.7 3.4L20.5 5.6' }),
        h('path', { key: 'dot', d: 'M16.4 5.6h4.1v4.1' }),
        h('circle', { key: 'coin', cx: 6.4, cy: 18.2, r: 2.1 }),
      ])
    }

    // 左侧「跑商」主面板：比右侧栏宽，居中限宽更好读
    function MainView() {
      return h('div', {
        style: {
          height: '100%',
          overflowY: 'auto',
          background: 'var(--dsw-alias-bg-base, transparent)',
        },
      }, [
        h('div', {
          key: 'wrap',
          style: { maxWidth: 760, margin: '0 auto', padding: '18px 20px 32px' },
        }, h(Panel)),
      ])
    }

    // ---------------------------------------------------------------- 自检探针
    // 客户端有没有被加载、apply 有没有跑，从浏览器控制台看不到时用这个上报：
    // 宿主半端的 /report 记住最后一次上报，终端 GET 一下就知道。
    function report(stage, error) {
      try {
        const query = new URLSearchParams({
          stage: String(stage),
          ok: error ? '0' : '1',
          msg: error ? String((error && (error.stack || error.message)) || error).slice(0, 600) : '',
          t: String(Date.now()),
        })
        fetch('/api/columba-route/report?' + query.toString(), { credentials: 'same-origin' }).catch(() => {})
      } catch {
        /* 探针失败不影响面板 */
      }
    }

    // ---------------------------------------------------------------- 注册
    function apply(ctx) {
      report('apply')
      const tabs = ctx.get('sidebarRightTabs')
      const slots = ctx.get('slots')

      // 左侧导航「跑商」：main 面板 + sidebar.panellist 图标（与 插件/自动化任务 同级）
      if (slots && typeof slots.inject === 'function') {
        try {
          ctx.effect(() => slots.inject('main', () => slots.register({
            name: 'main',
            key: PANEL_ID,
          }, () => h(MainView))), 'columba-route: main panel')
          report('main-ok')
        } catch (error) {
          report('main-fail', error)
        }
        try {
          ctx.effect(() => slots.inject('sidebar.panellist', () => slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 12,
            label: '跑商',
          }, PanelIcon)), 'columba-route: sidebar entry')
          report('nav-ok')
        } catch (error) {
          report('nav-fail', error)
        }
      }

      if (tabs && typeof tabs.register === 'function') {
        ctx.effect(() => tabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          priority: 'extension',
          title: () => '跑商',
          keepMounted: true,
          guide: [{
            id: TAB_ID,
            title: () => '科伦巴跑商',
            description: () => '金线行情与往返利润前三',
            order: 60,
          }],
        }), 'columba-route: tab type')
      }

      if (slots && typeof slots.inject === 'function') {
        ctx.effect(() => slots.inject('sidebar.right.pane.tab', () => slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
          order: 5,
        }, () => h(Panel))), 'columba-route: pane body')
      }
    }

    return {
      inject: ['slots', 'sidebarRightTabs'],
      apply,
      __test: { legProfit, computeRoutes, goldQuotes, DEFAULTS, DATA, Panel, GoldTable, RouteCard },
    }
  },
})
