const { execFile } = require('node:child_process')
const fs = require('node:fs/promises')
const fsSync = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const http = require('node:http')
const https = require('node:https')
const {
  OEM_DRIVER_CATALOG,
  isAvailableVersionNewer,
  enumerateInstalledDevices,
  enumerateMissingDevices,
  detectSystemOem,
  sessionResolvedKeys,
} = require('./oem-driver-db.cjs')
const {
  CATALOG_SCHEMA_VERSION,
  parseVersionNumbers,
  areVersionsEqual,
  normalizeAlnum,
  extractArchTag,
  normalizeBaseTitle,
  normalizeHwidToken,
  extractHardwareIdList,
  deduplicateCatalogInMemory,
  upsertDriversIntoCatalog,
  upsertSoftwareIntoCatalog,
  upsertWindowsUpdatesIntoCatalog,
} = require('./catalog-schema.cjs')

/**
 * Software entries are populated strictly from verified live global scans (WinGet)
 * and our Live Catalog Server — never hardcoded with stale static versions.
 */
const BUNDLED_SOFTWARE_SEEDS = []

function loadDefaultLiveConfigFromBrand() {
  const fallback = {
    enabled: true,
    apiUrl: 'http://127.0.0.1:4780/v1/catalog',
    readKey: 'up-live-read-v1',
    writeKey: 'up-live-write-v1',
    permissions: { read: true, write: true },
  }
  try {
    const brandPath = path.join(__dirname, '..', 'config', 'brand-config.json')
    if (fsSync.existsSync(brandPath)) {
      const parsed = JSON.parse(fsSync.readFileSync(brandPath, 'utf8'))
      if (parsed.liveCatalog && typeof parsed.liveCatalog === 'object') {
        return {
          enabled: typeof parsed.liveCatalog.enabled === 'boolean' ? parsed.liveCatalog.enabled : fallback.enabled,
          apiUrl: typeof parsed.liveCatalog.apiUrl === 'string' && parsed.liveCatalog.apiUrl.trim() ? parsed.liveCatalog.apiUrl.trim() : fallback.apiUrl,
          readKey: typeof parsed.liveCatalog.readKey === 'string' ? parsed.liveCatalog.readKey.trim() : fallback.readKey,
          writeKey: typeof parsed.liveCatalog.writeKey === 'string' ? parsed.liveCatalog.writeKey.trim() : fallback.writeKey,
          permissions: {
            read: parsed.liveCatalog.permissions?.read !== false,
            write: parsed.liveCatalog.permissions?.write !== false,
          },
        }
      }
    }
  } catch {}
  return fallback
}

let catalogFilePath = path.join(os.tmpdir(), 'updatepilot-catalog.json')
let memoryCatalog = null
let liveConfig = loadDefaultLiveConfigFromBrand()
const liveStatus = {
  online: false,
  endpoint: liveConfig.apiUrl,
  canRead: liveConfig.permissions.read,
  canWrite: liveConfig.permissions.write,
  lastReadAt: null,
  lastWriteAt: null,
  lastError: null,
  remoteTotals: null,
  lastWriteAdded: 0,
}

function setLiveCatalogConfig(nextConfig) {
  const brandDefaults = loadDefaultLiveConfigFromBrand()
  if (!nextConfig || typeof nextConfig !== 'object') {
    liveConfig = brandDefaults
  } else {
    liveConfig = {
      enabled: typeof nextConfig.enabled === 'boolean' ? nextConfig.enabled : brandDefaults.enabled,
      apiUrl: typeof nextConfig.apiUrl === 'string' && nextConfig.apiUrl.trim() ? nextConfig.apiUrl.trim().replace(/\/+$/, '') : brandDefaults.apiUrl,
      readKey: typeof nextConfig.readKey === 'string' && nextConfig.readKey.trim() ? nextConfig.readKey.trim() : brandDefaults.readKey,
      writeKey: typeof nextConfig.writeKey === 'string' && nextConfig.writeKey.trim() ? nextConfig.writeKey.trim() : brandDefaults.writeKey,
      permissions: {
        read: nextConfig.permissions?.read !== false,
        write: nextConfig.permissions?.write !== false,
      },
    }
  }
  liveStatus.endpoint = liveConfig.apiUrl
  liveStatus.canRead = Boolean(liveConfig.enabled && liveConfig.permissions.read)
  liveStatus.canWrite = Boolean(liveConfig.enabled && liveConfig.permissions.write)
}

function getLiveCatalogConfig() {
  return {
    enabled: liveConfig.enabled,
    apiUrl: liveConfig.apiUrl,
    readKey: liveConfig.readKey,
    writeKey: liveConfig.writeKey,
    permissions: { ...liveConfig.permissions },
  }
}

function buildPermissionHeader() {
  const perms = []
  if (liveConfig.permissions?.read) perms.push('read')
  if (liveConfig.permissions?.write) perms.push('write')
  return perms.join(',')
}

function httpJsonRequest(targetUrl, { method = 'GET', headers = {}, body = null, timeoutMs = 8000, redirectsLeft = 2 } = {}) {
  return new Promise((resolve, reject) => {
    let parsedUrl
    try {
      parsedUrl = new URL(targetUrl)
    } catch {
      reject(new Error('Invalid live catalog URL'))
      return
    }
    const client = parsedUrl.protocol === 'https:' ? https : http
    const bodyStr = body ? JSON.stringify(body) : null
    const reqHeaders = { ...headers }
    if (bodyStr) {
      reqHeaders['Content-Type'] = 'application/json; charset=utf-8'
      reqHeaders['Content-Length'] = Buffer.byteLength(bodyStr)
    }

    const req = client.request(
      parsedUrl,
      { method, headers: reqHeaders },
      (res) => {
        const status = res.statusCode || 0
        if ([301, 302, 307, 308].includes(status) && res.headers.location && redirectsLeft > 0) {
          res.resume()
          const nextUrl = new URL(res.headers.location, parsedUrl).toString()
          const nextMethod = (status === 307 || status === 308) ? method : 'GET'
          const nextBody = nextMethod === 'GET' ? null : body
          httpJsonRequest(nextUrl, { method: nextMethod, headers, body: nextBody, timeoutMs, redirectsLeft: redirectsLeft - 1 })
            .then(resolve)
            .catch(reject)
          return
        }
        const chunks = []
        res.on('data', (c) => chunks.push(c))
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8')
          let json = null
          try {
            json = text ? JSON.parse(text) : {}
          } catch {}
          resolve({ statusCode: status, body: json, raw: text })
        })
      },
    )

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('Live catalog server request timed out'))
    })
    req.on('error', reject)
    if (bodyStr) req.write(bodyStr)
    req.end()
  })
}

function createEmptyCatalog() {
  return {
    schemaVersion: CATALOG_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    lastGlobalSyncAt: null,
    lastSoftwareGlobalSyncAt: null,
    lastDriversGlobalSyncAt: null,
    lastWindowsGlobalSyncAt: null,
    drivers: [],
    software: [],
    windows: [],
    resolvedKeys: [],
    pendingRemoteSync: {
      drivers: [],
      software: [],
      windows: [],
    },
  }
}

function seedBundledEntriesIntoCatalog(catalog) {
  const now = new Date().toISOString()

  for (const oem of OEM_DRIVER_CATALOG) {
    const uid = `oem:${String(oem.id).toLowerCase()}`
    const existing = catalog.drivers.find(
      (d) => d.uid === uid || (d.id && d.id.toLowerCase() === String(oem.id).toLowerCase()),
    )
    if (!existing) {
      catalog.drivers.push({
        uid,
        id: oem.id,
        key: `oem:${oem.vendorId}:${oem.id}`,
        name: oem.name,
        baseName: normalizeBaseTitle(oem.name),
        vendor: oem.vendor,
        vendorId: oem.vendorId,
        deviceClass: oem.deviceClass || 'Device',
        hardwareIds: [],
        infName: oem.infName || '',
        availableVersion: oem.availableVersion || '',
        releaseDate: oem.releaseDate || '',
        downloadUrl: oem.downloadUrl || '',
        mirrorUrl: oem.mirrorUrl || '',
        packageSizeMB: oem.packageSizeMB || 0,
        whqlCertified: oem.whqlCertified !== false,
        source: oem.source || `${oem.vendor} Official Database`,
        details: oem.details || '',
        isOemDbDriver: true,
        isGameDriver: Boolean(oem.isGameDriver),
        isGameReady: Boolean(oem.isGameReady),
        isSeed: true,
        firstSeenAt: now,
        lastUpdatedAt: now,
        seenCount: 1,
      })
    }
  }

  for (const sw of BUNDLED_SOFTWARE_SEEDS) {
    const uid = `sw:${String(sw.id).toLowerCase()}`
    const normName = normalizeAlnum(sw.name)
    const existing = catalog.software.find(
      (s) =>
        s.uid === uid ||
        (s.id && s.id.toLowerCase() === sw.id.toLowerCase()) ||
        normalizeAlnum(s.name) === normName,
    )
    if (!existing) {
      catalog.software.push({
        uid,
        id: sw.id,
        name: sw.name,
        normalizedName: normName,
        matchNames: sw.matchNames || [sw.name.toLowerCase()],
        publisher: sw.publisher || '',
        availableVersion: sw.availableVersion,
        details: sw.details || '',
        source: sw.source || 'UpdatePilot Live Database',
        upstreamSource: sw.upstreamSource || 'winget',
        isSeed: true,
        firstSeenAt: now,
        lastUpdatedAt: now,
        seenCount: 1,
      })
    } else if (sw.availableVersion && isAvailableVersionNewer(existing.availableVersion, sw.availableVersion)) {
      existing.availableVersion = sw.availableVersion
      existing.lastUpdatedAt = now
    }
  }
}

async function saveCatalogToDisk() {
  if (!memoryCatalog) return
  try {
    memoryCatalog.updatedAt = new Date().toISOString()
    await fs.mkdir(path.dirname(catalogFilePath), { recursive: true })
    const tmpPath = `${catalogFilePath}.tmp`
    await fs.writeFile(tmpPath, JSON.stringify(memoryCatalog, null, 2), 'utf8')
    await fs.rename(tmpPath, catalogFilePath)
  } catch (err) {
    console.warn('[local-catalog-db] Failed to save catalog:', err?.message || err)
  }
}

function loadCatalogSync() {
  if (memoryCatalog) return memoryCatalog
  let loaded = null
  try {
    if (fsSync.existsSync(catalogFilePath)) {
      const parsed = JSON.parse(fsSync.readFileSync(catalogFilePath, 'utf8'))
      if (parsed && typeof parsed === 'object') {
        loaded = {
          schemaVersion: CATALOG_SCHEMA_VERSION,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          lastGlobalSyncAt: parsed.lastGlobalSyncAt || null,
          lastSoftwareGlobalSyncAt: parsed.lastSoftwareGlobalSyncAt || null,
          lastDriversGlobalSyncAt: parsed.lastDriversGlobalSyncAt || null,
          lastWindowsGlobalSyncAt: parsed.lastWindowsGlobalSyncAt || null,
          drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
          // Purge any legacy hardcoded seed entries so only real learned WinGet/Live entries remain
          software: Array.isArray(parsed.software) ? parsed.software.filter((sw) => sw && !sw.isSeed) : [],
          windows: Array.isArray(parsed.windows) ? parsed.windows : [],
          resolvedKeys: Array.isArray(parsed.resolvedKeys) ? parsed.resolvedKeys : [],
          pendingRemoteSync: {
            drivers: Array.isArray(parsed.pendingRemoteSync?.drivers) ? parsed.pendingRemoteSync.drivers : [],
            software: Array.isArray(parsed.pendingRemoteSync?.software) ? parsed.pendingRemoteSync.software : [],
            windows: Array.isArray(parsed.pendingRemoteSync?.windows) ? parsed.pendingRemoteSync.windows : [],
          },
        }
      }
    }
  } catch {}

  memoryCatalog = loaded || createEmptyCatalog()
  seedBundledEntriesIntoCatalog(memoryCatalog)
  deduplicateCatalogInMemory(memoryCatalog)
  return memoryCatalog
}

async function initLocalCatalogDb(userDataDir) {
  if (userDataDir) {
    catalogFilePath = path.join(userDataDir, 'updatepilot-catalog.json')
  }
  memoryCatalog = null
  const catalog = loadCatalogSync()
  await saveCatalogToDisk()
  return catalog
}

/**
 * Flush any pending offline entries to the Live Server Database if Write permission is enabled.
 */
async function flushPendingRemoteSync(catalog) {
  const pending = catalog.pendingRemoteSync || { drivers: [], software: [], windows: [] }
  const totalPending = (pending.drivers?.length || 0) + (pending.software?.length || 0) + (pending.windows?.length || 0)
  if (totalPending === 0) return { flushed: 0 }
  if (!liveConfig.enabled || !liveConfig.apiUrl || !liveConfig.permissions?.write) {
    return { flushed: 0, skipped: true }
  }

  const res = await pushPayloadToLiveServer({
    drivers: pending.drivers || [],
    software: pending.software || [],
    windows: pending.windows || [],
  })
  if (res.success) {
    catalog.pendingRemoteSync = { drivers: [], software: [], windows: [] }
    await saveCatalogToDisk()
  }
  return res
}

/**
 * Push new entries (drivers, software, windows) to our Live Server Catalog Database with WRITE permission.
 * If offline or server unreachable, queues entries cleanly for automatic upload once online.
 */
async function pushPayloadToLiveServer(payload) {
  const drivers = Array.isArray(payload?.drivers) ? payload.drivers : []
  const software = Array.isArray(payload?.software) ? payload.software : []
  const windows = Array.isArray(payload?.windows) ? payload.windows : []
  if (drivers.length === 0 && software.length === 0 && windows.length === 0) {
    return { success: true, added: 0, updated: 0 }
  }

  const catalog = loadCatalogSync()
  if (!liveConfig.enabled || !liveConfig.apiUrl) {
    return { success: false, offline: true, error: 'Live server disabled' }
  }
  if (!liveConfig.permissions?.write) {
    liveStatus.canWrite = false
    liveStatus.lastError = 'Write permission disabled in application settings'
    return { success: false, forbidden: true, error: liveStatus.lastError }
  }

  const entriesUrl = `${liveConfig.apiUrl.replace(/\/+$/, '')}/entries`
  try {
    const res = await httpJsonRequest(entriesUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${liveConfig.writeKey}`,
        'X-UpdatePilot-Read-Key': liveConfig.readKey,
        'X-UpdatePilot-Write-Key': liveConfig.writeKey,
        'X-UpdatePilot-Permissions': buildPermissionHeader(),
      },
      body: { drivers, software, windows },
      timeoutMs: 8000,
    })

    if (res.statusCode >= 200 && res.statusCode < 300 && res.body?.success) {
      const addedTotal = (res.body.added?.drivers || 0) + (res.body.added?.software || 0) + (res.body.added?.windows || 0)
      const updatedTotal = (res.body.updated?.drivers || 0) + (res.body.updated?.software || 0) + (res.body.updated?.windows || 0)
      liveStatus.online = true
      liveStatus.lastWriteAt = new Date().toISOString()
      liveStatus.lastWriteAdded = addedTotal
      liveStatus.lastError = null
      if (res.body.totals) liveStatus.remoteTotals = res.body.totals
      return { success: true, added: addedTotal, updated: updatedTotal, totals: res.body.totals }
    }

    if (res.statusCode === 401 || res.statusCode === 403) {
      liveStatus.online = true
      liveStatus.lastError = res.body?.error || `HTTP ${res.statusCode} permission denied`
      return { success: false, forbidden: true, statusCode: res.statusCode, error: liveStatus.lastError }
    }

    throw new Error(res.body?.error || `HTTP ${res.statusCode}`)
  } catch (err) {
    liveStatus.online = false
    liveStatus.lastError = err?.message || 'Live server unreachable'
    const tempQueue = {
      drivers: catalog.pendingRemoteSync?.drivers || [],
      software: catalog.pendingRemoteSync?.software || [],
      windows: catalog.pendingRemoteSync?.windows || [],
    }
    upsertDriversIntoCatalog(tempQueue, drivers)
    upsertSoftwareIntoCatalog(tempQueue, software)
    upsertWindowsUpdatesIntoCatalog(tempQueue, windows)
    catalog.pendingRemoteSync = tempQueue
    await saveCatalogToDisk()
    return { success: false, queued: true, error: liveStatus.lastError }
  }
}

/**
 * Sync READ from our Live Server Catalog Database BEFORE scanning the user's PC.
 * Requires Read permission. Respects Read-Only or Read+Write permission settings.
 */
async function syncReadFromLiveCatalog() {
  const catalog = loadCatalogSync()
  liveStatus.endpoint = liveConfig.apiUrl
  liveStatus.canRead = Boolean(liveConfig.enabled && liveConfig.permissions?.read)
  liveStatus.canWrite = Boolean(liveConfig.enabled && liveConfig.permissions?.write)

  if (!liveConfig.enabled || !liveConfig.apiUrl) {
    return { success: false, skipped: true }
  }
  if (!liveConfig.permissions?.read) {
    liveStatus.lastError = 'Read permission disabled in application settings'
    return { success: false, forbidden: true, error: liveStatus.lastError }
  }

  try {
    const res = await httpJsonRequest(liveConfig.apiUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${liveConfig.readKey}`,
        'X-UpdatePilot-Read-Key': liveConfig.readKey,
        'X-UpdatePilot-Permissions': buildPermissionHeader(),
      },
      timeoutMs: 8000,
    })

    if (res.statusCode >= 200 && res.statusCode < 300 && res.body?.success) {
      const remoteDrv = Array.isArray(res.body.drivers) ? res.body.drivers : []
      const remoteSw = Array.isArray(res.body.software) ? res.body.software : []
      const remoteWin = Array.isArray(res.body.windows) ? res.body.windows : []

      upsertDriversIntoCatalog(catalog, remoteDrv)
      upsertSoftwareIntoCatalog(catalog, remoteSw)
      upsertWindowsUpdatesIntoCatalog(catalog, remoteWin)
      await saveCatalogToDisk()

      liveStatus.online = true
      liveStatus.lastReadAt = new Date().toISOString()
      liveStatus.lastError = null
      liveStatus.remoteTotals = res.body.stats || {
        drivers: remoteDrv.length,
        software: remoteSw.length,
        windows: remoteWin.length,
      }

      if (liveConfig.permissions?.write) {
        await flushPendingRemoteSync(catalog).catch(() => {})

        // Bidirectional sync: share any locally learned entries missing or newer on the Live Server
        const remoteSwMap = new Map(remoteSw.filter((s) => s?.id).map((s) => [s.id.toLowerCase(), s]))
        const remoteDrvMap = new Map(remoteDrv.filter((d) => d?.id).map((d) => [d.id.toLowerCase(), d]))
        const remoteWinMap = new Map(remoteWin.filter((w) => w?.id).map((w) => [w.id.toLowerCase(), w]))

        const deltaSoftware = catalog.software.filter((s) => {
          if (!s || s.isSeed || !s.id) return false
          const r = remoteSwMap.get(s.id.toLowerCase())
          return !r || isAvailableVersionNewer(r.availableVersion, s.availableVersion)
        })
        const deltaDrivers = catalog.drivers.filter((d) => {
          if (!d || d.isSeed || !d.id) return false
          const r = remoteDrvMap.get(d.id.toLowerCase())
          return !r || isAvailableVersionNewer(r.availableVersion, d.availableVersion)
        })
        const deltaWindows = catalog.windows.filter((w) => {
          if (!w || w.isSeed || !w.id) return false
          const r = remoteWinMap.get(w.id.toLowerCase())
          return !r || (w.availableVersion && isAvailableVersionNewer(r.availableVersion, w.availableVersion))
        })

        if (deltaDrivers.length > 0 || deltaSoftware.length > 0 || deltaWindows.length > 0) {
          await pushPayloadToLiveServer({
            drivers: deltaDrivers,
            software: deltaSoftware,
            windows: deltaWindows,
          }).catch(() => {})
        }
      }

      return {
        success: true,
        online: true,
        fetched: { drivers: remoteDrv.length, software: remoteSw.length, windows: remoteWin.length },
      }
    }

    if (res.statusCode === 401 || res.statusCode === 403) {
      liveStatus.online = true
      liveStatus.lastError = res.body?.error || `HTTP ${res.statusCode} read permission denied`
      return { success: false, forbidden: true, error: liveStatus.lastError }
    }

    throw new Error(res.body?.error || `HTTP ${res.statusCode}`)
  } catch (err) {
    liveStatus.online = false
    liveStatus.lastError = err?.message || 'Live server unreachable (using local mirror)'
    return { success: false, online: false, error: liveStatus.lastError }
  }
}

async function upsertDriversToLocalDb(driverItems) {
  const catalog = loadCatalogSync()
  const res = upsertDriversIntoCatalog(catalog, driverItems)
  const now = new Date().toISOString()
  catalog.lastGlobalSyncAt = now
  catalog.lastDriversGlobalSyncAt = now
  await saveCatalogToDisk()
  if (res.touchedRecords.length > 0) {
    await pushPayloadToLiveServer({ drivers: res.touchedRecords }).catch(() => {})
  }
  return { addedCount: res.addedCount, updatedCount: res.updatedCount }
}

async function upsertSoftwareToLocalDb(appItems) {
  const catalog = loadCatalogSync()
  const res = upsertSoftwareIntoCatalog(catalog, appItems)
  const now = new Date().toISOString()
  catalog.lastGlobalSyncAt = now
  catalog.lastSoftwareGlobalSyncAt = now
  await saveCatalogToDisk()
  if (res.touchedRecords.length > 0) {
    await pushPayloadToLiveServer({ software: res.touchedRecords }).catch(() => {})
  }
  return { addedCount: res.addedCount, updatedCount: res.updatedCount }
}

async function upsertWindowsUpdatesToLocalDb(winItems) {
  const catalog = loadCatalogSync()
  const res = upsertWindowsUpdatesIntoCatalog(catalog, winItems)
  const now = new Date().toISOString()
  catalog.lastGlobalSyncAt = now
  catalog.lastWindowsGlobalSyncAt = now
  await saveCatalogToDisk()
  if (res.touchedRecords.length > 0) {
    await pushPayloadToLiveServer({ windows: res.touchedRecords }).catch(() => {})
  }
  return { addedCount: res.addedCount, updatedCount: res.updatedCount }
}

async function recordCategoryGlobalSync({ software = false, drivers = false, windows = false } = {}) {
  const catalog = loadCatalogSync()
  const now = new Date().toISOString()
  catalog.lastGlobalSyncAt = now
  if (software) catalog.lastSoftwareGlobalSyncAt = now
  if (drivers) catalog.lastDriversGlobalSyncAt = now
  if (windows) catalog.lastWindowsGlobalSyncAt = now
  await saveCatalogToDisk()
}

function getInstalledSoftwareAndHotfixes() {
  return new Promise((resolve) => {
    const psScript = `
      $ErrorActionPreference = 'SilentlyContinue'
      try {
        [System.Threading.Thread]::CurrentThread.Priority = [System.Threading.ThreadPriority]::Lowest
        [System.Diagnostics.Process]::GetCurrentProcess().PriorityClass = [System.Diagnostics.ProcessPriorityClass]::Idle
      } catch {}

      $roots = @(
        'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
        'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
        'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
      )
      $regApps = foreach ($root in $roots) {
        Get-ItemProperty -Path $root | Where-Object { $_.DisplayName -and $_.DisplayVersion } | Select-Object @{n='name';e={$_.DisplayName}}, @{n='version';e={$_.DisplayVersion}}, @{n='publisher';e={$_.Publisher}}, @{n='source';e={'reg'}}
      }
      $appxApps = Get-AppxPackage | Where-Object { $_.Name -and $_.Version -and -not $_.IsFramework } | Select-Object @{n='name';e={$_.Name}}, @{n='version';e={[string]$_.Version}}, @{n='publisher';e={$_.Publisher}}, @{n='source';e={'appx'}}
      $apps = @($regApps) + @($appxApps)
      $hotfixes = @(Get-HotFix | Select-Object -ExpandProperty HotFixID)
      @{ apps = @($apps); hotfixes = $hotfixes } | ConvertTo-Json -Depth 3 -Compress
    `
    const child = execFile(
      'powershell.exe',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', psScript],
      { encoding: 'utf8', timeout: 10000, maxBuffer: 6 * 1024 * 1024, windowsHide: true },
      (err, stdout) => {
        if (err || !stdout || !stdout.trim()) {
          resolve({ apps: [], hotfixes: [] })
          return
        }
        try {
          const parsed = JSON.parse(stdout.trim())
          resolve({
            apps: Array.isArray(parsed.apps) ? parsed.apps : parsed.apps ? [parsed.apps] : [],
            hotfixes: Array.isArray(parsed.hotfixes) ? parsed.hotfixes : parsed.hotfixes ? [parsed.hotfixes] : [],
          })
        } catch {
          resolve({ apps: [], hotfixes: [] })
        }
      },
    )
    if (child && child.pid) {
      try { os.setPriority(child.pid, os.constants.priority.PRIORITY_IDLE) } catch {}
    }
  })
}

function isItemResolvedInCatalog(catalog, key, id, hwids = []) {
  const resolved = new Set([
    ...(Array.isArray(catalog.resolvedKeys) ? catalog.resolvedKeys : []),
    ...sessionResolvedKeys,
  ])
  if (key && resolved.has(String(key).toLowerCase())) return true
  if (id && resolved.has(String(id).toLowerCase())) return true
  for (const h of hwids) {
    if (h && resolved.has(String(h).toLowerCase())) return true
  }
  return false
}

function getCurrentOsProfile() {
  const parts = String(os.release() || '').split('.').map((n) => parseInt(n, 10))
  const build = parts[2] || 0
  const osTag = build >= 22000 ? 'win11' : 'win10'
  const arch = process.arch === 'arm64' ? 'arm64' : process.arch === 'ia32' ? 'x86' : 'x64'
  return { osTag, arch }
}

function getPinnedBranchFromId(pkgId, availVer) {
  const m = String(pkgId || '').match(/\.(\d{1,4}(?:\.\d{1,3})?)$/)
  if (!m) return ''
  const branch = m[1]
  return String(availVer || '').startsWith(`${branch}.`) ? branch : ''
}

function matchInstalledSoftware(swEntry, installedApps) {
  const swArch = extractArchTag(swEntry.id) || extractArchTag(swEntry.name)
  const isTruncated = /(?:\.\.\.|…)$/.test(String(swEntry.name || '').trim())
  const idStr = String(swEntry.id || '')
  const idAlnum = normalizeAlnum(idStr)
  const idSuffixAlnum = idStr.includes('.') ? normalizeAlnum(idStr.split('.').slice(1).join(' ')) : ''
  const rawEntryAlnum = normalizeAlnum(swEntry.name)
  const pinnedBranch = getPinnedBranchFromId(idStr, swEntry.availableVersion)

  const candidates = [
    swEntry.name,
    ...(Array.isArray(swEntry.matchNames) ? swEntry.matchNames : []),
  ]
    .filter(Boolean)
    .map((n) => normalizeBaseTitle(n))
    .filter(Boolean)

  const alnumCandidates = [...new Set([
    ...candidates.map((c) => normalizeAlnum(c)).filter((c) => c.length >= 3),
    ...(idAlnum.length >= 4 ? [idAlnum] : []),
    ...(idSuffixAlnum.length >= 4 ? [idSuffixAlnum] : []),
  ])]

  // Pass 1: Scored strict match (raw name exact match beats stripped base title)
  let bestMatch = null
  let bestScore = 0
  for (const regApp of installedApps) {
    const regArch = extractArchTag(regApp.name)
    if (swArch && regArch && swArch !== regArch) continue
    if (pinnedBranch && !String(regApp.version || '').trim().startsWith(`${pinnedBranch}.`)) continue

    const regBase = normalizeBaseTitle(regApp.name)
    const regAlnum = normalizeAlnum(regBase)
    const regRawAlnum = normalizeAlnum(regApp.name)
    const regAppxShort =
      regApp.source === 'appx' && String(regApp.name || '').includes('.')
        ? normalizeAlnum(String(regApp.name).split('.').slice(1).join(' '))
        : ''
    if (!regAlnum) continue

    let score = 0
    if (rawEntryAlnum && (regRawAlnum === rawEntryAlnum || (regAppxShort && regAppxShort === rawEntryAlnum))) {
      score = 3
    } else if (alnumCandidates.some((c) => c === regAlnum || c === regRawAlnum)) {
      score = 2
    } else if (regAppxShort && alnumCandidates.some((c) => c === regAppxShort)) {
      score = 1
    }

    if (score > bestScore) {
      bestScore = score
      bestMatch = regApp
      if (score === 3) return regApp
    }
  }
  if (bestMatch) return bestMatch

  // Pass 2: Controlled prefix match ONLY for WinGet-truncated names ("...") or Store Appx names
  if (isTruncated || idAlnum.length >= 6) {
    for (const regApp of installedApps) {
      const regArch = extractArchTag(regApp.name)
      if (swArch && regArch && swArch !== regArch) continue
      if (pinnedBranch && !String(regApp.version || '').trim().startsWith(`${pinnedBranch}.`)) continue

      const regBase = normalizeBaseTitle(regApp.name)
      const regAlnum = normalizeAlnum(regBase)
      const regRawAlnum = normalizeAlnum(regApp.name)
      if (!regAlnum) continue

      if (regApp.source === 'appx' && idAlnum.length >= 6 && regRawAlnum.startsWith(idAlnum)) {
        return regApp
      }
      if (isTruncated) {
        for (const cand of alnumCandidates) {
          if (cand.length >= 8 && regAlnum.startsWith(cand)) {
            return regApp
          }
        }
      }
    }
  }

  return null
}

/**
 * Step 1 of Scan:
 * 1) Sync READ from Live Server Catalog Database (if online & Read permitted).
 * 2) Query UpdatePilot's database against installed PC Software & Hardware FIRST.
 */
async function queryLocalCatalogFirst(scanCategories = {}) {
  await syncReadFromLiveCatalog().catch(() => {})
  const catalog = loadCatalogSync()

  const shouldCheckApps = Boolean(scanCategories.apps)
  const shouldCheckDrivers = Boolean(
    scanCategories.drivers || scanCategories.gameDrivers !== false || scanCategories.missingDrivers !== false,
  )
  const shouldCheckWindows = Boolean(scanCategories.windows)

  const [swAndHotfix, installedDevices, missingDevices, systemOemInfo] = await Promise.all([
    shouldCheckApps || shouldCheckWindows ? getInstalledSoftwareAndHotfixes() : Promise.resolve({ apps: [], hotfixes: [] }),
    shouldCheckDrivers ? enumerateInstalledDevices() : Promise.resolve([]),
    shouldCheckDrivers ? enumerateMissingDevices() : Promise.resolve([]),
    shouldCheckDrivers ? detectSystemOem() : Promise.resolve(''),
  ])

  const installedApps = swAndHotfix.apps || []
  const hotfixSet = new Set((swAndHotfix.hotfixes || []).map((k) => String(k).toUpperCase()))

  const localApps = []
  const localLearnedDrivers = []
  const localWindows = []
  const sourceLabel = liveStatus.online ? 'UpdatePilot Live Database' : 'UpdatePilot Local Database'

  if (shouldCheckApps && installedApps.length > 0) {
    const seenAppIds = new Set()
    for (const sw of catalog.software) {
      if (!sw.id || !sw.availableVersion) continue
      const lowerId = sw.id.toLowerCase()
      if (seenAppIds.has(lowerId)) continue

      const matchedInstalled = matchInstalledSoftware(sw, installedApps)
      if (!matchedInstalled || !matchedInstalled.version) continue

      const installedVer = String(matchedInstalled.version).trim()
      if (areVersionsEqual(installedVer, sw.availableVersion)) continue
      if (!isAvailableVersionNewer(installedVer, sw.availableVersion)) continue

      const instParts = parseVersionNumbers(installedVer)
      const availParts = parseVersionNumbers(sw.availableVersion)
      if (
        instParts.length >= 3 &&
        availParts.length > instParts.length &&
        instParts.every((p, idx) => p === availParts[idx]) &&
        areVersionsEqual(sw.lastKnownInstalledVersion, sw.availableVersion)
      ) {
        continue
      }

      seenAppIds.add(lowerId)
      localApps.push({
        key: `${sw.id}|${installedVer}|${sw.availableVersion}`,
        id: sw.id,
        name: sw.name,
        category: 'apps',
        details: sw.details || `${sw.publisher || 'Verified'} • ${sourceLabel}`,
        installedVersion: installedVer,
        availableVersion: sw.availableVersion,
        publisher: sw.publisher || matchedInstalled.publisher || '',
        source: sourceLabel,
        fromLocalDatabase: true,
        fromLiveCatalog: liveStatus.online,
      })
    }
  }

  if (shouldCheckDrivers) {
    for (const drv of catalog.drivers) {
      if (drv.isSeed) continue
      if (isItemResolvedInCatalog(catalog, drv.key, drv.id, drv.hardwareIds)) continue

      let matchedDev = null
      for (const dev of installedDevices) {
        const devHwid = normalizeHwidToken(dev.hwid)
        const devInst = normalizeHwidToken(dev.instanceId)
        const devInf = String(dev.driverName || '').toLowerCase()
        const devDescBase = normalizeBaseTitle(dev.desc)

        const hwidMatch = Array.isArray(drv.hardwareIds) && drv.hardwareIds.some(
          (h) =>
            h &&
            h.length >= 4 &&
            ((devHwid.length >= 4 && (devHwid === h || devHwid.includes(h) || h.includes(devHwid))) ||
              (devInst.length >= 4 && (devInst === h || devInst.includes(h) || h.includes(devInst)))),
        )
        const infMatch = drv.infName && devInf && !devInf.startsWith('oem') && drv.infName.toLowerCase() === devInf
        const descMatch = drv.deviceDescription && devDescBase && normalizeBaseTitle(drv.deviceDescription) === devDescBase
        let vendorFallbackMatch = false
        if (!hwidMatch && !infMatch && !descMatch && (!Array.isArray(drv.hardwareIds) || drv.hardwareIds.length === 0)) {
          const titleLower = String(drv.name || '').toLowerCase()
          const firstWord = titleLower.split(/\s+/)[0] || ''
          const devText = `${dev.desc || ''} ${dev.manufacturer || ''} ${dev.provider || ''}`.toLowerCase()
          if (firstWord.length >= 4 && devText.includes(firstWord)) {
            vendorFallbackMatch = true
          }
        }

        if (hwidMatch || infMatch || descMatch || vendorFallbackMatch) {
          matchedDev = dev
          break
        }
      }

      let matchedMissing = null
      if (!matchedDev) {
        for (const mDev of missingDevices) {
          const mHwid = normalizeHwidToken(mDev.hwid)
          const mInst = normalizeHwidToken(mDev.instanceId)
          const hwidMatch = Array.isArray(drv.hardwareIds) && drv.hardwareIds.some(
            (h) =>
              h &&
              h.length >= 4 &&
              ((mHwid.length >= 4 && (mHwid.includes(h) || h.includes(mHwid))) ||
                (mInst.length >= 4 && (mInst.includes(h) || h.includes(mInst)))),
          )
          if (hwidMatch) {
            matchedMissing = mDev
            break
          }
        }
      }

      if (!matchedDev && !matchedMissing) continue

      const liveInstalledVer = matchedDev?.driverVersion || drv.lastKnownInstalledVersion || ''
      if (matchedDev && drv.availableVersion && liveInstalledVer) {
        if (areVersionsEqual(liveInstalledVer, drv.availableVersion)) continue
        if (!isAvailableVersionNewer(liveInstalledVer, drv.availableVersion)) continue
      }

      localLearnedDrivers.push({
        key: drv.key || `local:${drv.id}`,
        id: drv.id,
        revisionNumber: drv.revisionNumber || 0,
        name: drv.name,
        category: 'drivers',
        details: drv.details || `${drv.vendor || 'Verified'} • ${sourceLabel}`,
        installedVersion: matchedMissing ? 'Missing Driver' : (liveInstalledVer || ''),
        availableVersion: drv.availableVersion || '',
        whqlCertified: drv.whqlCertified !== false,
        source: sourceLabel,
        upstreamSource: drv.source,
        vendor: drv.vendor,
        vendorId: drv.vendorId,
        hardwareId: matchedDev?.hwid || matchedMissing?.hwid || (drv.hardwareIds?.[0] || ''),
        deviceDescription: matchedDev?.desc || drv.deviceDescription || drv.name,
        releaseDate: drv.releaseDate,
        downloadUrl: drv.downloadUrl,
        packageSizeMB: drv.packageSizeMB,
        infName: matchedDev?.driverName || drv.infName,
        isOemDbDriver: Boolean(drv.isOemDbDriver),
        isGameDriver: Boolean(drv.isGameDriver),
        isGameReady: Boolean(drv.isGameReady),
        isMissingDriver: Boolean(matchedMissing),
        fromLocalDatabase: true,
        fromLiveCatalog: liveStatus.online,
      })
    }
  }

  const { osTag: currentOsTag, arch: currentArch } = getCurrentOsProfile()
  if (shouldCheckWindows) {
    for (const wu of catalog.windows) {
      if (isItemResolvedInCatalog(catalog, wu.key, wu.id)) continue
      if (wu.kbId && hotfixSet.has(wu.kbId)) continue
      if (wu.osTag && wu.osTag !== 'generic' && wu.osTag !== currentOsTag) continue
      if (wu.arch && wu.arch !== currentArch) continue

      if (wu.lastUpdatedAt) {
        const ageMs = Date.now() - new Date(wu.lastUpdatedAt).getTime()
        if (ageMs > 7 * 24 * 60 * 60 * 1000) continue
      }

      localWindows.push({
        key: wu.key,
        id: wu.id,
        revisionNumber: wu.revisionNumber || 0,
        name: wu.name,
        category: 'windows',
        details: wu.details || 'Windows system update',
        installedVersion: '',
        availableVersion: wu.availableVersion || '',
        whqlCertified: false,
        source: sourceLabel,
        fromLocalDatabase: true,
        fromLiveCatalog: liveStatus.online,
      })
    }
  }

  const TTL_MS = 24 * 60 * 60 * 1000
  const nowMs = Date.now()
  const isCategoryFresh = (lastSyncIso, items) => {
    const syncAge = lastSyncIso ? nowMs - new Date(lastSyncIso).getTime() : Infinity
    if (syncAge >= 0 && syncAge < TTL_MS) return true
    if (liveStatus.online) {
      return items.some((item) => {
        if (!item || item.isSeed) return false
        const age = item.lastUpdatedAt ? nowMs - new Date(item.lastUpdatedAt).getTime() : Infinity
        return age >= 0 && age < TTL_MS
      })
    }
    return false
  }

  const hasFreshSoftwareSync = isCategoryFresh(catalog.lastSoftwareGlobalSyncAt, catalog.software)
  const hasFreshDriversSync = isCategoryFresh(catalog.lastDriversGlobalSyncAt, catalog.drivers)
  const hasFreshWindowsSync = isCategoryFresh(catalog.lastWindowsGlobalSyncAt, catalog.windows)

  return {
    localApps,
    localLearnedDrivers,
    localWindows,
    hasFreshSoftwareSync,
    hasFreshDriversSync,
    hasFreshWindowsSync,
    preloadedHardware: {
      installedDevices,
      missingDevices,
      systemOemInfo,
    },
    liveOnline: liveStatus.online,
  }
}

async function markUpdatesResolvedInDb(installedItems) {
  if (!Array.isArray(installedItems) || installedItems.length === 0) return
  const catalog = loadCatalogSync()
  const resolved = new Set(Array.isArray(catalog.resolvedKeys) ? catalog.resolvedKeys : [])

  for (const item of installedItems) {
    if (!item) continue
    if (item.key) resolved.add(String(item.key).toLowerCase())
    if (item.id) resolved.add(String(item.id).toLowerCase())
    if (item.hardwareId) {
      for (const h of extractHardwareIdList(item.hardwareId)) {
        resolved.add(h)
      }
    }
  }

  catalog.resolvedKeys = [...resolved].slice(-500)
  await saveCatalogToDisk()
}

function getCatalogStats() {
  const catalog = loadCatalogSync()
  const learnedDrivers = catalog.drivers.filter((d) => !d.isSeed).length
  const learnedSoftware = catalog.software.filter((s) => !s.isSeed).length
  const learnedWindows = catalog.windows.length
  const pendingQueueCount =
    (catalog.pendingRemoteSync?.drivers?.length || 0) +
    (catalog.pendingRemoteSync?.software?.length || 0) +
    (catalog.pendingRemoteSync?.windows?.length || 0)

  return {
    schemaVersion: catalog.schemaVersion,
    dbFilePath: catalogFilePath,
    updatedAt: catalog.updatedAt,
    lastGlobalSyncAt: catalog.lastGlobalSyncAt,
    totalDrivers: catalog.drivers.length,
    totalSoftware: catalog.software.length,
    totalWindows: catalog.windows.length,
    learnedDrivers,
    learnedSoftware,
    learnedWindows,
    pendingQueueCount,
    liveStatus: { ...liveStatus },
    liveConfig: getLiveCatalogConfig(),
    recentLearnedDrivers: catalog.drivers
      .filter((d) => !d.isSeed)
      .slice(-20)
      .reverse()
      .map((d) => ({
        id: d.id,
        name: d.name,
        vendor: d.vendor,
        availableVersion: d.availableVersion,
        source: d.source,
        lastUpdatedAt: d.lastUpdatedAt,
      })),
    recentLearnedSoftware: catalog.software
      .filter((s) => !s.isSeed)
      .slice(-20)
      .reverse()
      .map((s) => ({
        id: s.id,
        name: s.name,
        publisher: s.publisher,
        availableVersion: s.availableVersion,
        lastUpdatedAt: s.lastUpdatedAt,
      })),
  }
}

async function clearLearnedCatalog() {
  const catalog = loadCatalogSync()
  catalog.drivers = catalog.drivers.filter((d) => d.isSeed)
  catalog.software = catalog.software.filter((s) => s.isSeed)
  catalog.windows = []
  catalog.resolvedKeys = []
  catalog.pendingRemoteSync = { drivers: [], software: [], windows: [] }
  catalog.lastGlobalSyncAt = null
  catalog.lastSoftwareGlobalSyncAt = null
  catalog.lastDriversGlobalSyncAt = null
  catalog.lastWindowsGlobalSyncAt = null
  await saveCatalogToDisk()
  return getCatalogStats()
}

module.exports = {
  initLocalCatalogDb,
  setLiveCatalogConfig,
  getLiveCatalogConfig,
  syncReadFromLiveCatalog,
  pushPayloadToLiveServer,
  queryLocalCatalogFirst,
  upsertDriversToLocalDb,
  upsertSoftwareToLocalDb,
  upsertWindowsUpdatesToLocalDb,
  recordCategoryGlobalSync,
  markUpdatesResolvedInDb,
  getCatalogStats,
  clearLearnedCatalog,
  getCatalogFilePath: () => catalogFilePath,
}
