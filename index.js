/**
 * dsh-columba-route —— 科伦巴商会跑商面板（宿主半端）
 * ============================================================================
 * 只干一件事：把站点的价格接口转成插件自己的 /api/columba-route/prices，
 * 带 90 秒缓存 + 失败时回退上一份好数据（界面不至于整块空白）。
 *
 * 两条通道（与 dsh-pixiv-scroll 同款）：
 *   ① connection.fetch.register  —— 桌面 / Web 通用，路径必须在 /api 下
 *   ② ctx.webServer.register 前缀 —— 源码模式 / 旧宿主兜底
 *
 * 算法全在浏览器半端（client.js），这里不碰利润计算，避免两份逻辑漂移。
 * ============================================================================
 */

const API_BASE = '/api/columba-route'
const LEGACY_PREFIX = '/columba-route/api'
const UPSTREAM = 'https://www.resonance-columba.com/api/get-prices'
const TTL_MS = 90_000
const MAX_BODY = 1024 * 1024
const VERSION = '0.2.0'

export const name = 'columba-route'
export const inject = ['webServer']

let cache = null // { at, fetchedAt, data }
let inflight = null
let lastReport = null // 客户端自检上报：{ stage, ok, msg, at }

function logOf(ctx) {
  return (message) => {
    try {
      ctx.logger?.('columba-route')?.info?.(message)
    } catch {
      /* 日志失败不影响主流程 */
    }
  }
}

/** 拉一次上游价格；并发请求共用同一个 inflight promise。 */
function fetchUpstream(log) {
  if (inflight) return inflight
  inflight = (async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 20_000)
    try {
      const res = await fetch(UPSTREAM, {
        headers: {
          accept: 'application/json',
          'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) dsh-columba-route/0.1',
          referer: 'https://www.resonance-columba.com/route',
        },
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(`上游 HTTP ${res.status}`)
      const body = await res.json()
      const data = body && body.data
      if (!data || typeof data !== 'object' || !data['84']) {
        throw new Error('上游返回结构不对（缺少 data 或金线）')
      }
      cache = { at: Date.now(), fetchedAt: Date.now(), data }
      log(`已更新行情 ${Object.keys(data).length} 个商品`)
      return cache
    } finally {
      clearTimeout(timer)
      inflight = null
    }
  })()
  return inflight
}

async function prices(log) {
  if (cache && Date.now() - cache.at < TTL_MS) return { ...cache, stale: false }
  try {
    const fresh = await fetchUpstream(log)
    return { ...fresh, stale: false }
  } catch (error) {
    if (cache) {
      log(`上游失败，回退旧行情：${error?.message ?? error}`)
      return { ...cache, stale: true, error: String(error?.message ?? error) }
    }
    throw error
  }
}

function createApi(ctx) {
  const log = logOf(ctx)

  const routes = {
    '/ping': {
      methods: ['GET'],
      handler: async () => ({ status: 200, body: { ok: true, plugin: 'columba-route', version: VERSION } }),
    },
    '/prices': {
      methods: ['GET'],
      handler: async () => {
        try {
          const result = await prices(log)
          return {
            status: 200,
            body: {
              ok: true,
              stale: result.stale,
              fetchedAt: result.fetchedAt,
              ageSeconds: Math.max(0, Math.round((Date.now() - result.at) / 1000)),
              error: result.error || null,
              data: result.data,
            },
          }
        } catch (error) {
          return { status: 502, body: { ok: false, error: String(error?.message ?? error) } }
        }
      },
    },
    '/report': {
      methods: ['GET'],
      handler: async (query) => {
        const stage = query.get('stage')
        if (stage) {
          lastReport = {
            stage,
            ok: query.get('ok') !== '0',
            msg: (query.get('msg') || '').slice(0, 600),
            at: Date.now(),
            iso: new Date().toISOString(),
          }
          log(`客户端上报：${stage}${lastReport.ok ? '' : ' 失败'} ${lastReport.msg}`)
          return { status: 200, body: { ok: true, recorded: lastReport } }
        }
        return { status: 200, body: { ok: true, report: lastReport } }
      },
    },
  }

  return {
    routes,
    async handle(method, path, query = new URLSearchParams()) {
      const route = routes[path]
      if (!route) return { status: 404, body: { ok: false, error: `没有这个接口：${method} ${path}` } }
      if (!route.methods.includes(method)) return { status: 405, body: { ok: false, error: `${path} 不支持 ${method}` } }
      return route.handler(query)
    },
  }
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function sendNode(res, status, value) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(value))
}

function serviceOf(ctx, name) {
  try {
    const viaGet = typeof ctx.get === 'function' ? ctx.get(name) : undefined
    if (viaGet) return viaGet
  } catch {
    /* 没 inject 时属性访问会抛，继续试属性 */
  }
  try {
    return ctx[name]
  } catch {
    return undefined
  }
}

export function apply(ctx) {
  const api = createApi(ctx)
  const disposers = []

  // ① connection.fetch：桌面 / Web 通用
  const connection = serviceOf(ctx, 'connection')
  const fetchHost = connection?.fetch
  if (fetchHost?.register) {
    for (const [path, route] of Object.entries(api.routes)) {
      try {
        const dispose = fetchHost.register({
          path: API_BASE + path,
          methods: route.methods,
          requestBody: 'none',
          fetch: async (request) => {
            try {
              const query = new URL(request.url, 'http://localhost').searchParams
              const result = await api.handle(request.method, path, query)
              return jsonResponse(result.body, result.status)
            } catch (error) {
              return jsonResponse({ ok: false, error: String(error?.message ?? error) }, 500)
            }
          },
        })
        disposers.push(dispose)
      } catch (error) {
        logOf(ctx)(`注册 fetch 路由 ${path} 失败：${error?.message ?? error}`)
      }
    }
  }

  // ② webServer 前缀：源码模式兜底
  if (ctx.webServer?.register) {
    try {
      const dispose = ctx.webServer.register({
        kind: 'prefix',
        path: LEGACY_PREFIX,
        handler: async (req, res) => {
          const url = new URL(req.url || '/', 'http://localhost')
          const path = url.pathname.startsWith(LEGACY_PREFIX)
            ? url.pathname.slice(LEGACY_PREFIX.length) || '/'
            : url.pathname
          try {
            const result = await api.handle((req.method || 'GET').toUpperCase(), path, url.searchParams)
            sendNode(res, result.status, result.body)
          } catch (error) {
            sendNode(res, 500, { ok: false, error: String(error?.message ?? error) })
          }
        },
      })
      disposers.push(dispose)
    } catch (error) {
      logOf(ctx)(`注册 webServer 路由失败：${error?.message ?? error}`)
    }
  }

  return () => {
    for (const dispose of disposers) {
      try {
        dispose?.()
      } catch {
        /* 忽略 */
      }
    }
  }
}
