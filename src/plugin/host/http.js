/**
 * HTTP surface for the weather host plugin.
 *
 * A single prefix handler serves:
 *   /api/state, /api/preferences, /api/search, /api/city, /api/refresh,
 *   /api/location/auto            — JSON, never cached, 16 KiB body cap
 *   /assets/<path>                — plugin artwork (webp/png/…), long cache
 *
 * This module depends on Node's http types only through the handler
 * signature and is framework-free, so tests can mount it on a plain
 * `node:http` server. Every failure becomes a JSON error response; nothing
 * thrown by the service can escape the handler.
 */

import { readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { WeatherServiceError, isPlainObject } from './errors.js'

export const DEFAULT_BASE_PATH = '/dsh-weather-canopy'

/** Request bodies for JSON endpoints are capped at 16 KiB. */
export const MAX_BODY_BYTES = 16 * 1024

/** Project artwork directory, resolved from this module's location (src/plugin/host → assets/plugin). */
export const DEFAULT_ASSETS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../assets/plugin')

/** Immutable long cache for static plugin artwork. */
export const ASSET_CACHE_CONTROL = 'public, max-age=3600, must-revalidate'

export const ASSET_CONTENT_TYPES = Object.freeze(
  Object.fromEntries(
    [
      ['.webp', 'image/webp'],
      ['.png', 'image/png'],
      ['.jpg', 'image/jpeg'],
      ['.jpeg', 'image/jpeg'],
      ['.avif', 'image/avif'],
      ['.gif', 'image/gif'],
      ['.svg', 'image/svg+xml'],
    ].map(([extension, type]) => [extension, type]),
  ),
)

class HttpError extends Error {
  constructor(status, code, message, headers = {}) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.code = code
    this.headers = headers
  }
}

/** Normalize a mount prefix: absolute, no trailing slash, never the root. */
export function normalizeBase(base = DEFAULT_BASE_PATH) {
  if (typeof base !== 'string' || !base.startsWith('/')) {
    throw new TypeError('base must be an absolute path beginning with "/"')
  }
  let normalized = base
  while (normalized.length > 1 && normalized.endsWith('/')) normalized = normalized.slice(0, -1)
  if (normalized === '/' || normalized === '') throw new TypeError('base must not be the root path')
  return normalized
}

function logError(logger, message) {
  try {
    if (logger && typeof logger.error === 'function') logger.error(message)
    else if (logger && typeof logger.warn === 'function') logger.warn(message)
  } catch {
    // logging must never break a response
  }
}

function errorPayload(code, message) {
  return { error: { code, message } }
}

function errorMessage(error) {
  return error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
}

/**
 * Send a JSON response. Never throws: an aborted socket simply drops it.
 * HEAD requests receive headers only.
 */
function sendJson(req, res, status, payload, extraHeaders = {}) {
  if (!res || res.writableEnded || res.destroyed) return
  let body
  try {
    body = Buffer.from(JSON.stringify(payload), 'utf8')
  } catch (error) {
    status = 500
    body = Buffer.from(JSON.stringify(errorPayload('internal_error', '服务器内部错误')), 'utf8')
  }
  try {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': String(body.length),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    })
    if (req && req.method === 'HEAD') res.end()
    else res.end(body)
  } catch {
    try {
      res.destroy()
    } catch {
      // ignore
    }
  }
}

function methodNotAllowed(req, res, allowed) {
  sendJson(req, res, 405, errorPayload('method_not_allowed', '不支持的请求方法'), {
    Allow: allowed.join(', '),
  })
}

/**
 * Read the request body as UTF-8, enforcing the size cap both from
 * Content-Length and by counting streamed bytes (chunked uploads).
 */
function readBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const contentLengthHeader = req.headers ? req.headers['content-length'] : undefined
    if (contentLengthHeader !== undefined) {
      const declared = Number(Array.isArray(contentLengthHeader) ? contentLengthHeader[0] : contentLengthHeader)
      if (Number.isFinite(declared) && declared > maxBytes) {
        try {
          req.resume()
        } catch {
          // ignore
        }
        reject(new HttpError(413, 'payload_too_large', `请求体超过 ${maxBytes} 字节限制`, { Connection: 'close' }))
        return
      }
    }
    const chunks = []
    let total = 0
    let settled = false
    const cleanup = () => {
      req.removeListener('data', onData)
      req.removeListener('end', onEnd)
      req.removeListener('error', onError)
      req.removeListener('aborted', onAborted)
    }
    const finish = (callback, value) => {
      if (settled) return
      settled = true
      cleanup()
      callback(value)
    }
    function onData(chunk) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      total += buffer.length
      if (total > maxBytes) {
        // Stop consuming; ask the client to stop and let the socket close
        // after the 413 response.
        try {
          req.resume()
        } catch {
          // ignore
        }
        finish(reject, new HttpError(413, 'payload_too_large', `请求体超过 ${maxBytes} 字节限制`, { Connection: 'close' }))
        return
      }
      chunks.push(buffer)
    }
    function onEnd() {
      finish(resolve, Buffer.concat(chunks, total).toString('utf8'))
    }
    function onError(error) {
      finish(reject, new HttpError(400, 'invalid_body', `请求体读取失败：${errorMessage(error)}`))
    }
    function onAborted() {
      finish(reject, new HttpError(400, 'invalid_body', '请求已中止'))
    }
    req.on('data', onData)
    req.on('end', onEnd)
    req.on('error', onError)
    req.on('aborted', onAborted)
  })
}

async function readJsonObject(req) {
  let raw
  try {
    raw = await readBody(req)
  } catch (error) {
    throw error
  }
  if (raw.trim() === '') throw new HttpError(400, 'invalid_json', '请求体不能为空')
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new HttpError(400, 'invalid_json', '请求体不是有效的 JSON')
  }
  if (!isPlainObject(parsed)) throw new HttpError(400, 'invalid_body', '请求体必须是 JSON 对象')
  return parsed
}

function isFileSystemMissing(error) {
  return Boolean(error && typeof error === 'object' && 'code' in error && (error.code === 'ENOENT' || error.code === 'ENOTDIR'))
}

/**
 * Create the request handler mounted at `base`.
 *
 * @param {{
 *   service: ReturnType<import('./service.js').createWeatherService>,
 *   base?: string,
 *   assetsDir?: string,
 *   logger?: {warn?: Function, error?: Function},
 * }} options
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => Promise<void>}
 */
export function createRequestHandler({ service, base = DEFAULT_BASE_PATH, assetsDir = DEFAULT_ASSETS_DIR, logger = console } = {}) {
  if (!service || typeof service.getState !== 'function') {
    throw new TypeError('createRequestHandler requires a weather service')
  }
  const mount = normalizeBase(base)
  const assetsRoot = path.resolve(typeof assetsDir === 'string' && assetsDir !== '' ? assetsDir : DEFAULT_ASSETS_DIR)

  async function handleAsset(req, res, rel) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return methodNotAllowed(req, res, ['GET', 'HEAD'])
    const encoded = rel === '/assets' ? '' : rel.slice('/assets/'.length)
    if (encoded === '') throw new HttpError(404, 'not_found', '资源不存在')
    let decoded
    try {
      decoded = decodeURIComponent(encoded)
    } catch {
      throw new HttpError(404, 'not_found', '资源不存在')
    }
    if (decoded === '' || decoded.includes('\0') || decoded.includes('\\') || decoded.startsWith('/')) {
      throw new HttpError(404, 'not_found', '资源不存在')
    }
    const segments = decoded.split('/')
    if (segments.some((segment) => segment === '' || segment === '.' || segment === '..' || segment.startsWith('.'))) {
      throw new HttpError(404, 'not_found', '资源不存在')
    }
    const contentType = ASSET_CONTENT_TYPES[path.extname(decoded).toLowerCase()]
    if (!contentType) throw new HttpError(404, 'not_found', '资源不存在')

    const candidate = path.resolve(assetsRoot, ...segments)
    if (candidate !== assetsRoot && !candidate.startsWith(assetsRoot + path.sep)) {
      throw new HttpError(404, 'not_found', '资源不存在')
    }

    let rootReal
    try {
      rootReal = await realpath(assetsRoot)
    } catch {
      throw new HttpError(404, 'not_found', '资源不存在')
    }
    let fileReal
    try {
      fileReal = await realpath(candidate)
    } catch (error) {
      if (isFileSystemMissing(error)) throw new HttpError(404, 'not_found', '资源不存在')
      logError(logger, `[dsh-weather-canopy] cannot resolve asset ${candidate}: ${errorMessage(error)}`)
      throw new HttpError(500, 'internal_error', '素材读取失败')
    }
    // Symlinks may not lead outside the artwork directory.
    if (fileReal !== rootReal && !fileReal.startsWith(rootReal + path.sep)) {
      throw new HttpError(404, 'not_found', '资源不存在')
    }
    let data
    try {
      const info = await stat(fileReal)
      if (!info.isFile()) throw new HttpError(404, 'not_found', '资源不存在')
      data = await readFile(fileReal)
    } catch (error) {
      if (error instanceof HttpError) throw error
      if (isFileSystemMissing(error)) throw new HttpError(404, 'not_found', '资源不存在')
      logError(logger, `[dsh-weather-canopy] cannot read asset ${fileReal}: ${errorMessage(error)}`)
      throw new HttpError(500, 'internal_error', '素材读取失败')
    }
    if (res.writableEnded || res.destroyed) return
    try {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': String(data.length),
        'Cache-Control': ASSET_CACHE_CONTROL,
        'X-Content-Type-Options': 'nosniff',
      })
      if (req.method === 'HEAD') res.end()
      else res.end(data)
    } catch {
      try {
        res.destroy()
      } catch {
        // ignore
      }
    }
  }

  async function handleApi(req, res, method, pathname, url) {
    switch (pathname) {
      case '/api/state': {
        if (method !== 'GET') return methodNotAllowed(req, res, ['GET'])
        const flag = url.searchParams.get('refresh')
        const force = flag === '1' || flag === 'true'
        const state = force ? await service.refresh() : await service.getState()
        return sendJson(req, res, 200, state)
      }
      case '/api/search': {
        if (method !== 'GET') return methodNotAllowed(req, res, ['GET'])
        if (!url.searchParams.has('q')) throw new HttpError(400, 'missing_query', '缺少 q 参数')
        const query = url.searchParams.get('q') ?? ''
        const result = await service.searchCities(query)
        return sendJson(req, res, 200, result)
      }
      case '/api/preferences': {
        if (method !== 'POST') return methodNotAllowed(req, res, ['POST'])
        const body = await readJsonObject(req)
        const state = await service.updatePreferences(body)
        return sendJson(req, res, 200, state)
      }
      case '/api/city': {
        if (method !== 'POST') return methodNotAllowed(req, res, ['POST'])
        const body = await readJsonObject(req)
        if (body.city !== undefined && body.city !== null) {
          const state = await service.chooseCity(body.city)
          return sendJson(req, res, 200, state)
        }
        if (body.auto === true) {
          const state = await service.useAutoLocation()
          return sendJson(req, res, 200, state)
        }
        throw new HttpError(400, 'invalid_body', '请求体需为 {"city": {...}} 或 {"auto": true}')
      }
      case '/api/location/auto': {
        if (method !== 'POST') return methodNotAllowed(req, res, ['POST'])
        await readBody(req)
        const state = await service.useAutoLocation()
        return sendJson(req, res, 200, state)
      }
      case '/api/refresh': {
        if (method !== 'POST') return methodNotAllowed(req, res, ['POST'])
        await readBody(req)
        const state = await service.refresh()
        return sendJson(req, res, 200, state)
      }
      default:
        throw new HttpError(404, 'not_found', '接口不存在')
    }
  }

  async function handle(req, res) {
    const method = typeof req.method === 'string' ? req.method.toUpperCase() : 'GET'
    let url
    try {
      url = new URL(typeof req.url === 'string' ? req.url : '/', 'http://localhost')
    } catch {
      throw new HttpError(400, 'bad_request', '请求地址无效')
    }
    const pathname = url.pathname
    let rel = null
    if (pathname === mount) rel = '/'
    else if (pathname.startsWith(`${mount}/`)) rel = pathname.slice(mount.length)
    if (rel === null) throw new HttpError(404, 'not_found', '资源不存在')
    if (rel === '/assets' || rel.startsWith('/assets/')) return handleAsset(req, res, rel)
    if (rel.startsWith('/api/')) return handleApi(req, res, method, rel, url)
    throw new HttpError(404, 'not_found', '资源不存在')
  }

  return async function handleRequest(req, res) {
    try {
      await handle(req, res)
    } catch (error) {
      if (error instanceof HttpError) {
        return sendJson(req, res, error.status, errorPayload(error.code, error.message), error.headers)
      }
      if (error instanceof WeatherServiceError) {
        const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600 ? error.status : 400
        return sendJson(req, res, status, errorPayload(error.code || 'bad_request', error.message))
      }
      logError(logger, `[dsh-weather-canopy] unhandled request error: ${errorMessage(error)}`)
      return sendJson(req, res, 500, errorPayload('internal_error', '服务器内部错误'))
    }
  }
}
