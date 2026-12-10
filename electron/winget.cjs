const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const ALL_COLUMNS = ['Name', 'Id', 'Version', 'Available', 'Source']

function resolveWingetPath() {
  const localAppData = process.env.LOCALAPPDATA || ''
  const candidates = [
    path.join(localAppData, 'Microsoft', 'WindowsApps', 'winget.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'WindowsApps', 'winget.exe'),
    'winget.exe',
  ]
  for (const candidate of candidates) {
    if (candidate === 'winget.exe' || fs.existsSync(candidate)) {
      return candidate
    }
  }
  return 'winget.exe'
}

function parseWingetTable(output, { includeUpToDate = false } = {}) {
  if (!output || typeof output !== 'string') return []
  const lines = output.replace(/\r/g, '').split('\n')
  const requiredCols = includeUpToDate ? ['Name', 'Id', 'Version'] : ['Name', 'Id', 'Version', 'Available']
  const headerIndex = lines.findIndex((line) =>
    requiredCols.every((name) => new RegExp(`\\b${name}\\b`, 'i').test(line)),
  )

  if (headerIndex === -1) {
    if (/no applicable upgrade found|no upgrades available/i.test(output)) return []
    if (/\b0\s+upgrades?\s+available\b/i.test(output)) return []
    return []
  }

  const header = lines[headerIndex]
  const activeCols = ALL_COLUMNS.filter((name) => new RegExp(`\\b${name}\\b`, 'i').test(header))
  const starts = activeCols.map((name) => header.search(new RegExp(`\\b${name}\\b`, 'i')))
  if (starts.length < 3 || starts.some((start) => start < 0)) return []

  const idxName = activeCols.indexOf('Name')
  const idxId = activeCols.indexOf('Id')
  const idxVersion = activeCols.indexOf('Version')
  const idxAvailable = activeCols.indexOf('Available')

  return lines.slice(headerIndex + 2)
    .filter((line) => line.trim() && !/^[-]+$/.test(line.trim()))
    .map((line) => starts.map((start, index) => line.slice(start, starts[index + 1] ?? undefined).trim()))
    .filter((columns) => {
      const name = columns[idxName] || ''
      const id = columns[idxId] || ''
      if (!id || id === 'Id' || /^\d+\s+package/i.test(name)) return false
      const avail = idxAvailable >= 0 ? (columns[idxAvailable] || '') : ''
      const ver = columns[idxVersion] || ''
      if (!includeUpToDate) return Boolean(avail)
      const hasValidAvail = Boolean(avail && !/^unknown$/i.test(avail))
      const hasValidVer = Boolean(ver && !/^unknown$/i.test(ver))
      return hasValidAvail || hasValidVer
    })
    .map((columns) => {
      const name = (columns[idxName] || '').replace(/[.…]+$/, '').trim()
      const id = columns[idxId]
      const rawVer = columns[idxVersion] || ''
      const rawAvail = idxAvailable >= 0 ? (columns[idxAvailable] || '') : ''
      const installedVersion = /^unknown$/i.test(rawVer) ? '' : rawVer
      const availableVersion = (rawAvail && !/^unknown$/i.test(rawAvail)) ? rawAvail : installedVersion
      return {
        key: `${id}|${installedVersion}|${availableVersion}`,
        id,
        name: name || id,
        category: 'apps',
        details: '',
        installedVersion,
        availableVersion,
      }
    })
}

function parseUpgradeTable(output) {
  return parseWingetTable(output, { includeUpToDate: false })
}

function runWingetCommand(args, signal, parser) {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve([])
      return
    }

    const wingetExe = resolveWingetPath()

    let child
    try {
      child = execFile(
        wingetExe,
        args,
        { encoding: 'utf8', windowsHide: true, timeout: 120000, maxBuffer: 8 * 1024 * 1024, signal },
        (error, stdout) => {
          if (stdout && stdout.trim()) {
            try {
              const list = parser(stdout)
              if (Array.isArray(list)) {
                return resolve(list)
              }
            } catch {}
          }
          resolve([])
        },
      )
    } catch {
      resolve([])
      return
    }

    if (child && child.pid) {
      try {
        os.setPriority(child.pid, os.constants.priority.PRIORITY_IDLE)
      } catch {}
    }

    child.on('error', () => {
      resolve([])
    })
  })
}

function scanAvailableUpgrades(signal) {
  return runWingetCommand(
    ['upgrade', '--disable-interactivity', '--accept-source-agreements'],
    signal,
    (stdout) => parseWingetTable(stdout, { includeUpToDate: false }),
  )
}

/**
 * Fetches ALL installed WinGet-managed packages and their known latest versions
 * so UpdatePilot's database continuously grows beyond currently-outdated apps.
 */
function scanWingetCatalogEntries(signal) {
  return runWingetCommand(
    ['list', '--source', 'winget', '--disable-interactivity', '--accept-source-agreements'],
    signal,
    (stdout) => parseWingetTable(stdout, { includeUpToDate: true }),
  )
}

module.exports = { parseUpgradeTable, parseWingetTable, scanAvailableUpgrades, scanWingetCatalogEntries }
