const CATALOG_SCHEMA_VERSION = 1

function parseVersionNumbers(verStr) {
  if (!verStr || typeof verStr !== 'string') return []
  const trimmed = verStr.trim()
  // Handle date-style versions such as FontForge's DD-MM-YYYY ("07-11-2020") or YYYY-MM-DD
  const dmy = trimmed.match(/^(\d{2})-(\d{2})-(\d{4})$/)
  if (dmy) {
    return [parseInt(`${dmy[3]}${dmy[2]}${dmy[1]}`, 10)]
  }
  const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (ymd) {
    return [parseInt(`${ymd[1]}${ymd[2]}${ymd[3]}`, 10)]
  }
  const clean = trimmed.replace(/^[^\d]*/, '').replace(/[^\d.]/g, '')
  return clean.split('.').map((n) => parseInt(n, 10)).filter((n) => !isNaN(n))
}

function isAvailableVersionNewer(installedVer, availableVer) {
  const instParts = parseVersionNumbers(installedVer)
  const availParts = parseVersionNumbers(availableVer)

  if (availParts.length === 0) return false
  if (instParts.length === 0) return true

  const maxLen = Math.max(instParts.length, availParts.length)
  for (let i = 0; i < maxLen; i++) {
    const a = availParts[i] ?? 0
    const b = instParts[i] ?? 0
    if (a > b) return true
    if (a < b) return false
  }
  return false
}

function normalizeAlnum(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\+\+/g, 'plusplus')
    .replace(/[^a-z0-9]/g, '')
}

function extractArchTag(value) {
  const s = String(value || '').toLowerCase()
  if (/\b(?:x64|amd64|64-bit|64bit)\b|\.(?:x64|64-bit)(?:$|[.\s_-])/i.test(s)) return 'x64'
  if (/\b(?:x86|32-bit|32bit)\b|\.(?:x86|32-bit)(?:$|[.\s_-])/i.test(s)) return 'x86'
  if (/\barm64\b|\.arm64(?:$|[.\s_-])/i.test(s)) return 'arm64'
  return null
}

function extractWindowsOsTag(title) {
  const s = String(title || '').toLowerCase()
  if (/\bwindows\s+11\b/.test(s)) return 'win11'
  if (/\bwindows\s+10\b/.test(s)) return 'win10'
  if (/\bwindows\s+server\b/.test(s)) return 'server'
  return 'generic'
}

function normalizeBaseTitle(title) {
  return String(title || '')
    .replace(/\+\+/g, 'plusplus')
    .replace(/(?:\.\.\.|…)+$/g, '')
    .replace(/\((?:Version\s+)?[\d.]+\)/gi, '')
    .replace(/\bVersion\s+[\d.-]+/gi, '')
    .replace(/\((?:x64|x86|64-bit|32-bit|en-us|arm64)(?:\s+edition)?\)/gi, '')
    .replace(/\s*-\s*\d+(?:\.\d+)*(?:…|\.\.\.)?$/gi, '')
    .replace(/\s+\d+\.\d+(?:\.\d+)*(?:-\d+)?(?:…|\.\.\.)?$/gi, '')
    .replace(/\bKB\d+\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function normalizeHwidToken(hwid) {
  return String(hwid || '').trim().toLowerCase()
}

function extractHardwareIdList(raw) {
  if (!raw) return []
  const parts = Array.isArray(raw) ? raw : String(raw).split(/[\r\n,;]+/)
  const out = []
  const seen = new Set()
  for (const part of parts) {
    const clean = normalizeHwidToken(part)
    if (clean && clean.length >= 4 && !seen.has(clean)) {
      seen.add(clean)
      out.push(clean)
    }
  }
  return out
}

function extractKbId(text) {
  const m = String(text || '').match(/\b(KB\d{5,9})\b/i)
  return m ? m[1].toUpperCase() : ''
}

function extractVersionFromTitle(title) {
  const m = String(title || '').match(/\b(?:Version\s+)?(\d+\.\d+\.\d+(?:\.\d+)?)\b/i)
  return m ? m[1] : ''
}

function areVersionsEqual(v1, v2) {
  const a = String(v1 || '').trim().toLowerCase()
  const b = String(v2 || '').trim().toLowerCase()
  if (!a || !b) return false
  if (a === b) return true
  const pa = parseVersionNumbers(a)
  const pb = parseVersionNumbers(b)
  if (pa.length === 0 || pb.length === 0) return false
  const len = Math.max(pa.length, pb.length)
  for (let i = 0; i < len; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return false
  }
  return true
}

function findMatchingDriverEntry(list, candidate) {
  const candId = String(candidate.id || '').toLowerCase()
  const candKey = String(candidate.key || '').toLowerCase()
  const candBaseName = normalizeBaseTitle(candidate.name)
  const candHwids = extractHardwareIdList(candidate.hardwareIds || candidate.hardwareId)
  const candInf = String(candidate.infName || '').toLowerCase()

  return list.find((existing) => {
    if (candId && existing.id && existing.id.toLowerCase() === candId) return true
    if (candKey && existing.key && existing.key.toLowerCase() === candKey) return true

    if (candHwids.length > 0 && Array.isArray(existing.hardwareIds) && existing.hardwareIds.length > 0) {
      const hwidOverlap = candHwids.some((h) => existing.hardwareIds.includes(h))
      if (hwidOverlap && (!candBaseName || !existing.baseName || existing.baseName === candBaseName)) {
        return true
      }
    }

    if (candBaseName && existing.baseName === candBaseName) {
      if (candInf && existing.infName && candInf === existing.infName.toLowerCase()) return true
      if (candidate.vendor && existing.vendor && candidate.vendor.toLowerCase() === existing.vendor.toLowerCase()) {
        return true
      }
    }
    return false
  })
}

function mergeDriverEntryInPlace(target, incoming) {
  const now = new Date().toISOString()
  const incomingHwids = extractHardwareIdList(incoming.hardwareIds || incoming.hardwareId)
  const existingHwids = new Set(Array.isArray(target.hardwareIds) ? target.hardwareIds : [])
  for (const h of incomingHwids) existingHwids.add(h)
  target.hardwareIds = [...existingHwids]

  const shouldUpgradeVersion =
    (incoming.availableVersion && isAvailableVersionNewer(target.availableVersion, incoming.availableVersion)) ||
    (!target.availableVersion && incoming.availableVersion) ||
    ((incoming.revisionNumber || 0) > (target.revisionNumber || 0))

  if (shouldUpgradeVersion) {
    target.availableVersion = incoming.availableVersion || target.availableVersion
    target.name = incoming.name || target.name
    target.key = incoming.key || target.key
    target.id = incoming.id || target.id
    target.revisionNumber = Math.max(target.revisionNumber || 0, incoming.revisionNumber || 0)
  }

  if (!target.key && incoming.key) target.key = incoming.key
  if (!target.infName && incoming.infName) target.infName = incoming.infName
  if (!target.downloadUrl && incoming.downloadUrl) target.downloadUrl = incoming.downloadUrl
  if (!target.vendor && incoming.vendor) target.vendor = incoming.vendor
  if (!target.deviceDescription && incoming.deviceDescription) target.deviceDescription = incoming.deviceDescription
  if (incoming.lastKnownInstalledVersion) target.lastKnownInstalledVersion = incoming.lastKnownInstalledVersion
  target.isSeed = Boolean(target.isSeed)
  target.lastUpdatedAt = now
  target.seenCount = (target.seenCount || 1) + 1
}

function deduplicateCatalogInMemory(catalog) {
  const swMap = new Map()
  for (const sw of catalog.software || []) {
    if (!sw || (!sw.id && !sw.name)) continue
    const key = sw.id ? `id:${sw.id.toLowerCase()}` : `name:${normalizeAlnum(sw.name)}`
    const existing = swMap.get(key)
    if (!existing) {
      swMap.set(key, sw)
    } else {
      if (isAvailableVersionNewer(existing.availableVersion, sw.availableVersion)) {
        existing.availableVersion = sw.availableVersion
      }
      if (!existing.publisher && sw.publisher) existing.publisher = sw.publisher
      existing.isSeed = Boolean(existing.isSeed && sw.isSeed)
      existing.seenCount = Math.max(existing.seenCount || 1, sw.seenCount || 1)
    }
  }
  catalog.software = [...swMap.values()]

  const drvList = []
  for (const drv of catalog.drivers || []) {
    if (!drv || (!drv.id && !drv.name)) continue
    const match = findMatchingDriverEntry(drvList, drv)
    if (!match) {
      drvList.push(drv)
    } else {
      mergeDriverEntryInPlace(match, drv)
    }
  }
  catalog.drivers = drvList

  const winList = []
  for (const wu of catalog.windows || []) {
    if (!wu || (!wu.id && !wu.name)) continue
    const existing = winList.find(
      (e) =>
        (e.id && wu.id && e.id.toLowerCase() === wu.id.toLowerCase()) ||
        (e.kbId && wu.kbId && e.kbId === wu.kbId && e.baseName === wu.baseName),
    )
    if (!existing) {
      winList.push(wu)
    } else {
      if (isAvailableVersionNewer(existing.availableVersion, wu.availableVersion) || (wu.revisionNumber || 0) > (existing.revisionNumber || 0)) {
        existing.key = wu.key || existing.key
        existing.id = wu.id || existing.id
        existing.name = wu.name || existing.name
        existing.availableVersion = wu.availableVersion || existing.availableVersion
        existing.revisionNumber = Math.max(existing.revisionNumber || 0, wu.revisionNumber || 0)
      }
      existing.seenCount = Math.max(existing.seenCount || 1, wu.seenCount || 1)
    }
  }
  catalog.windows = winList
}

function buildDriverRecord(item, now = new Date().toISOString()) {
  const availVer = item.availableVersion || extractVersionFromTitle(item.name)
  const hwids = extractHardwareIdList(item.hardwareIds || item.hardwareId)
  return {
    uid: item.uid || (hwids.length > 0 ? `drv:${hwids[0]}` : `drv:${String(item.id || item.key || item.name).toLowerCase()}`),
    id: item.id || item.key,
    key: item.key,
    revisionNumber: item.revisionNumber || 0,
    name: item.name,
    baseName: normalizeBaseTitle(item.name),
    vendor: item.vendor || item.source || 'Hardware Vendor',
    vendorId: item.vendorId || 'OEM',
    deviceClass: item.deviceClass || 'Device',
    hardwareIds: hwids,
    infName: item.infName || '',
    availableVersion: availVer,
    lastKnownInstalledVersion: item.installedVersion || item.lastKnownInstalledVersion || '',
    releaseDate: item.releaseDate || now.slice(0, 10),
    downloadUrl: item.downloadUrl || '',
    mirrorUrl: item.mirrorUrl || '',
    packageSizeMB: item.packageSizeMB || 0,
    whqlCertified: item.whqlCertified !== false,
    source: item.source || 'Microsoft Windows Update',
    details: item.details || '',
    deviceDescription: item.deviceDescription || '',
    isOemDbDriver: Boolean(item.isOemDbDriver),
    isGameDriver: Boolean(item.isGameDriver),
    isGameReady: Boolean(item.isGameReady),
    isMissingDriver: Boolean(item.isMissingDriver),
    isSeed: Boolean(item.isSeed),
    firstSeenAt: item.firstSeenAt || now,
    lastUpdatedAt: now,
    seenCount: item.seenCount || 1,
  }
}

function upsertDriversIntoCatalog(catalog, driverItems) {
  if (!Array.isArray(driverItems) || driverItems.length === 0) {
    return { addedCount: 0, updatedCount: 0, touchedRecords: [] }
  }
  const now = new Date().toISOString()
  let addedCount = 0
  let updatedCount = 0
  const touchedRecords = []

  for (const item of driverItems) {
    if (!item || (!item.id && !item.name)) continue
    const candidate = buildDriverRecord(item, now)
    const existing = findMatchingDriverEntry(catalog.drivers, candidate)
    if (existing) {
      mergeDriverEntryInPlace(existing, candidate)
      updatedCount++
      touchedRecords.push(existing)
    } else {
      catalog.drivers.push(candidate)
      addedCount++
      touchedRecords.push(candidate)
    }
  }

  deduplicateCatalogInMemory(catalog)
  return { addedCount, updatedCount, touchedRecords }
}

function upsertSoftwareIntoCatalog(catalog, appItems) {
  if (!Array.isArray(appItems) || appItems.length === 0) {
    return { addedCount: 0, updatedCount: 0, touchedRecords: [] }
  }
  const now = new Date().toISOString()
  let addedCount = 0
  let updatedCount = 0
  const touchedRecords = []

  for (const item of appItems) {
    if (!item || !item.id || !item.availableVersion) continue
    const lowerId = String(item.id).toLowerCase()
    const itemArch = extractArchTag(item.id) || extractArchTag(item.name)
    const normName = normalizeAlnum(item.name)

    const existing = catalog.software.find((s) => {
      if (s.id && s.id.toLowerCase() === lowerId) return true
      if (!normName || normName.length < 4 || s.normalizedName !== normName) return false
      const existingArch = extractArchTag(s.id) || extractArchTag(s.name)
      return !itemArch || !existingArch || itemArch === existingArch
    })

    if (existing) {
      if (isAvailableVersionNewer(existing.availableVersion, item.availableVersion)) {
        existing.availableVersion = item.availableVersion
      }
      const existingTruncated = /(?:\.\.\.|…)$/.test(existing.name || '')
      const incomingTruncated = /(?:\.\.\.|…)$/.test(item.name || '')
      if (item.name && ((existingTruncated && !incomingTruncated) || (!incomingTruncated && item.name.length > (existing.name || '').length))) {
        existing.name = item.name
      }
      if (normName) {
        const set = new Set(Array.isArray(existing.matchNames) ? existing.matchNames : [])
        set.add(String(item.name || item.id).toLowerCase())
        const base = normalizeBaseTitle(item.name || '')
        if (base) set.add(base)
        existing.matchNames = [...set]
      }
      existing.lastKnownInstalledVersion = item.installedVersion || item.lastKnownInstalledVersion || existing.lastKnownInstalledVersion
      existing.isSeed = Boolean(existing.isSeed && item.isSeed)
      existing.lastUpdatedAt = now
      existing.seenCount = (existing.seenCount || 1) + 1
      updatedCount++
      touchedRecords.push(existing)
    } else {
      const rec = {
        uid: item.uid || `sw:${lowerId}`,
        id: item.id,
        name: item.name || item.id,
        normalizedName: normName,
        matchNames: Array.isArray(item.matchNames) && item.matchNames.length > 0
          ? item.matchNames
          : [String(item.name || item.id).toLowerCase()],
        publisher: item.publisher || (item.id.includes('.') ? item.id.split('.')[0] : ''),
        availableVersion: item.availableVersion,
        lastKnownInstalledVersion: item.installedVersion || item.lastKnownInstalledVersion || '',
        details: item.details || '',
        source: item.source || 'UpdatePilot Live Database',
        upstreamSource: item.upstreamSource || 'winget',
        isSeed: Boolean(item.isSeed),
        firstSeenAt: item.firstSeenAt || now,
        lastUpdatedAt: now,
        seenCount: item.seenCount || 1,
      }
      catalog.software.push(rec)
      addedCount++
      touchedRecords.push(rec)
    }
  }

  deduplicateCatalogInMemory(catalog)
  return { addedCount, updatedCount, touchedRecords }
}

function upsertWindowsUpdatesIntoCatalog(catalog, winItems) {
  if (!Array.isArray(winItems) || winItems.length === 0) {
    return { addedCount: 0, updatedCount: 0, touchedRecords: [] }
  }
  const now = new Date().toISOString()
  let addedCount = 0
  let updatedCount = 0
  const touchedRecords = []

  for (const item of winItems) {
    if (!item || !item.id) continue
    const kbId = item.kbId || extractKbId(item.name) || extractKbId(item.details)
    const baseName = normalizeBaseTitle(item.name)
    const availVer = item.availableVersion || extractVersionFromTitle(item.name)
    const osTag = item.osTag || extractWindowsOsTag(item.name)
    const arch = item.arch || extractArchTag(item.name) || ''

    const existing = catalog.windows.find(
      (w) =>
        (w.id && w.id.toLowerCase() === String(item.id).toLowerCase()) ||
        (kbId && w.kbId === kbId && w.baseName === baseName && (w.osTag || 'generic') === osTag),
    )

    if (existing) {
      existing.key = item.key
      existing.id = item.id
      existing.name = item.name
      existing.osTag = osTag
      existing.arch = arch || existing.arch || ''
      existing.details = item.details || existing.details
      if (availVer && isAvailableVersionNewer(existing.availableVersion, availVer)) {
        existing.availableVersion = availVer
      }
      existing.revisionNumber = Math.max(existing.revisionNumber || 0, item.revisionNumber || 0)
      existing.lastUpdatedAt = now
      existing.seenCount = (existing.seenCount || 1) + 1
      updatedCount++
      touchedRecords.push(existing)
    } else {
      const rec = {
        uid: item.uid || `wu:${String(item.id).toLowerCase()}`,
        key: item.key,
        id: item.id,
        kbId,
        baseName,
        osTag,
        arch,
        name: item.name,
        category: 'windows',
        details: item.details || 'Windows system update',
        availableVersion: availVer,
        revisionNumber: item.revisionNumber || 0,
        source: item.source || 'Microsoft Windows Update',
        upstreamSource: item.upstreamSource || 'windows-update',
        isSeed: Boolean(item.isSeed),
        firstSeenAt: item.firstSeenAt || now,
        lastUpdatedAt: now,
        seenCount: item.seenCount || 1,
      }
      catalog.windows.push(rec)
      addedCount++
      touchedRecords.push(rec)
    }
  }

  deduplicateCatalogInMemory(catalog)
  return { addedCount, updatedCount, touchedRecords }
}

module.exports = {
  CATALOG_SCHEMA_VERSION,
  parseVersionNumbers,
  isAvailableVersionNewer,
  areVersionsEqual,
  normalizeAlnum,
  extractArchTag,
  extractWindowsOsTag,
  normalizeBaseTitle,
  normalizeHwidToken,
  extractHardwareIdList,
  extractKbId,
  extractVersionFromTitle,
  findMatchingDriverEntry,
  mergeDriverEntryInPlace,
  deduplicateCatalogInMemory,
  buildDriverRecord,
  upsertDriversIntoCatalog,
  upsertSoftwareIntoCatalog,
  upsertWindowsUpdatesIntoCatalog,
}
