const http = require('node:http')
const fs = require('node:fs')
const fsPromises = require('node:fs/promises')
const path = require('node:path')
const {
  CATALOG_SCHEMA_VERSION,
  deduplicateCatalogInMemory,
  upsertDriversIntoCatalog,
  upsertSoftwareIntoCatalog,
  upsertWindowsUpdatesIntoCatalog,
} = require('../electron/catalog-schema.cjs')

const DEFAULT_PORT = Number(process.env.CATALOG_PORT || 4780)
const DEFAULT_HOST = process.env.CATALOG_HOST || '0.0.0.0'

/**
 * Resolve API credentials & permissions from env or config/brand-config.json
 */
function loadServerAuthConfig() {
  let readKey = process.env.CATALOG_READ_KEY || ''
  let writeKey = process.env.CATALOG_WRITE_KEY || ''
  try {
    const brandPath = path.join(__dirname, '..', 'config', 'brand-config.json')
    if (fs.existsSync(brandPath)) {
      const brand = JSON.parse(fs.readFileSync(brandPath, 'utf8'))
      if (!readKey && brand.liveCatalog?.readKey) readKey = String(brand.liveCatalog.readKey)
      if (!writeKey && brand.liveCatalog?.writeKey) writeKey = String(brand.liveCatalog.writeKey)
    }
  } catch {}
  return {
    readKey: readKey || 'up-live-read-v1',
    writeKey: writeKey || 'up-live-write-v1',
  }
}

function createCatalogServer(options = {}) {
  const dataFilePath = options.dataFilePath || path.join(__dirname, 'data', 'live-catalog-db.json')
  const authConfig = {
    readKey: options.readKey || loadServerAuthConfig().readKey,
    writeKey: options.writeKey || loadServerAuthConfig().writeKey,
  }

  let db = loadOrInitDb(dataFilePath)

  function loadOrInitDb(targetPath) {
    try {
      if (fs.existsSync(targetPath)) {
        const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'))
        if (parsed && typeof parsed === 'object') {
          const loaded = {
            schemaVersion: CATALOG_SCHEMA_VERSION,
            updatedAt: parsed.updatedAt || new Date().toISOString(),
            drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
            software: Array.isArray(parsed.software) ? parsed.software : [],
            windows: Array.isArray(parsed.windows) ? parsed.windows : [],
          }
          deduplicateCatalogInMemory(loaded)
          return loaded
        }
      }
    } catch (err) {
      console.warn('[catalog-server] Could not parse existing DB, initializing fresh DB:', err?.message || err)
    }
    return {
      schemaVersion: CATALOG_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      drivers: [],
      software: [],
      windows: [],
    }
  }

  async function saveDb() {
    db.updatedAt = new Date().toISOString()
    await fsPromises.mkdir(path.dirname(dataFilePath), { recursive: true })
    const tmpPath = `${dataFilePath}.tmp`
    await fsPromises.writeFile(tmpPath, JSON.stringify(db, null, 2), 'utf8')
    await fsPromises.rename(tmpPath, dataFilePath)
  }

  /**
   * Evaluates Read/Write access permissions based on provided API credentials & explicit scope headers.
   */
  function authorize(req, requiredPermission) {
    const authHeader = String(req.headers.authorization || '')
    const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : ''
    const apiKeyHeader = String(req.headers['x-api-key'] || '').trim()
    const readHeader = String(req.headers['x-updatepilot-read-key'] || '').trim()
    const writeHeader = String(req.headers['x-updatepilot-write-key'] || '').trim()

    const presentedKeys = [bearerToken, apiKeyHeader, readHeader, writeHeader].filter(Boolean)
    if (presentedKeys.length === 0) {
      return { ok: false, status: 401, error: 'Missing API credentials for live catalog access.' }
    }

    const hasWriteKey = presentedKeys.some((k) => k === authConfig.writeKey)
    const hasReadKey = hasWriteKey || presentedKeys.some((k) => k === authConfig.readKey)

    if (!hasReadKey && !hasWriteKey) {
      return { ok: false, status: 401, error: 'Invalid live catalog API key.' }
    }

    // Also respect explicit client permission restriction header if sent
    const scopeHeader = String(req.headers['x-updatepilot-permissions'] || 'read,write').toLowerCase()
    const granted = new Set()
    if (hasReadKey && scopeHeader.includes('read')) granted.add('read')
    if (hasWriteKey && scopeHeader.includes('write')) granted.add('write')

    if (!granted.has(requiredPermission)) {
      return {
        ok: false,
        status: 403,
        error: `Forbidden: '${requiredPermission}' permission is required for this operation.`,
        permissionsGranted: [...granted],
      }
    }

    return { ok: true, permissionsGranted: [...granted] }
  }

  function sendJson(res, statusCode, payload) {
    const body = JSON.stringify(payload)
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(body)
  }

  function readRequestBody(req, maxBytes = 4 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
      const chunks = []
      let total = 0
      req.on('data', (chunk) => {
        total += chunk.length
        if (total > maxBytes) {
          reject(new Error('Payload too large'))
          req.destroy()
          return
        }
        chunks.push(chunk)
      })
      req.on('end', () => {
        try {
          const text = Buffer.concat(chunks).toString('utf8')
          resolve(text ? JSON.parse(text) : {})
        } catch {
          reject(new Error('Invalid JSON payload'))
        }
      })
      req.on('error', reject)
    })
  }

  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    const pathname = urlObj.pathname.replace(/\/+$/, '') || '/'

    try {
      // Health probe (public read-only status)
      if (req.method === 'GET' && (pathname === '/health' || pathname === '/v1/catalog/health')) {
        return sendJson(res, 200, {
          ok: true,
          service: 'UpdatePilot Live Catalog Database Server',
          schemaVersion: db.schemaVersion,
          updatedAt: db.updatedAt,
          totals: {
            drivers: db.drivers.length,
            software: db.software.length,
            windows: db.windows.length,
          },
        })
      }

      // READ Live Catalog Database (GET /v1/catalog)
      if (req.method === 'GET' && pathname === '/v1/catalog') {
        const auth = authorize(req, 'read')
        if (!auth.ok) {
          return sendJson(res, auth.status, { success: false, error: auth.error, permissionsGranted: auth.permissionsGranted || [] })
        }

        const since = urlObj.searchParams.get('since')
        const sinceTime = since ? Date.parse(since) : NaN
        const filterBySince = (list) => (!isNaN(sinceTime)
          ? list.filter((item) => !item.lastUpdatedAt || Date.parse(item.lastUpdatedAt) >= sinceTime)
          : list)

        return sendJson(res, 200, {
          success: true,
          schemaVersion: db.schemaVersion,
          updatedAt: db.updatedAt,
          permissionsGranted: auth.permissionsGranted,
          stats: {
            totalDrivers: db.drivers.length,
            totalSoftware: db.software.length,
            totalWindows: db.windows.length,
          },
          drivers: filterBySince(db.drivers),
          software: filterBySince(db.software),
          windows: filterBySince(db.windows),
        })
      }

      // WRITE / Add New Outdated Drivers & Software to Live Database (POST /v1/catalog/entries)
      if (req.method === 'POST' && pathname === '/v1/catalog/entries') {
        const auth = authorize(req, 'write')
        if (!auth.ok) {
          return sendJson(res, auth.status, { success: false, error: auth.error, permissionsGranted: auth.permissionsGranted || [] })
        }

        const payload = await readRequestBody(req)
        const drvInput = Array.isArray(payload.drivers) ? payload.drivers : []
        const swInput = Array.isArray(payload.software) ? payload.software : []
        const winInput = Array.isArray(payload.windows) ? payload.windows : []

        const drvRes = upsertDriversIntoCatalog(db, drvInput)
        const swRes = upsertSoftwareIntoCatalog(db, swInput)
        const winRes = upsertWindowsUpdatesIntoCatalog(db, winInput)

        await saveDb()

        return sendJson(res, 200, {
          success: true,
          permissionsGranted: auth.permissionsGranted,
          updatedAt: db.updatedAt,
          added: {
            drivers: drvRes.addedCount,
            software: swRes.addedCount,
            windows: winRes.addedCount,
          },
          updated: {
            drivers: drvRes.updatedCount,
            software: swRes.updatedCount,
            windows: winRes.updatedCount,
          },
          totals: {
            drivers: db.drivers.length,
            software: db.software.length,
            windows: db.windows.length,
          },
        })
      }

      return sendJson(res, 404, { success: false, error: 'Endpoint not found' })
    } catch (err) {
      return sendJson(res, 400, { success: false, error: err?.message || 'Bad request' })
    }
  })

  return {
    server,
    getDatabase: () => db,
    getDataFilePath: () => dataFilePath,
    start: (port = DEFAULT_PORT, host = DEFAULT_HOST) =>
      new Promise((resolve) => {
        server.listen(port, host, () => {
          const addr = server.address()
          resolve({ port: addr.port, host: addr.address, dataFilePath })
        })
      }),
    stop: () => new Promise((resolve) => server.close(() => resolve())),
  }
}

if (require.main === module) {
  const instance = createCatalogServer()
  instance.start().then((info) => {
    console.log(`[catalog-server] Live Catalog Database listening on http://${info.host}:${info.port}/v1/catalog`)
    console.log(`[catalog-server] Database file: ${info.dataFilePath}`)
  })
}

module.exports = { createCatalogServer, loadServerAuthConfig }
