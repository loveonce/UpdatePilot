const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const columnNames = ['Name', 'Id', 'Version', 'Available', 'Source']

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

function parseUpgradeTable(output) {
  if (!output || typeof output !== 'string') return []
  const lines = output.replace(/\r/g, '').split('\n')
  const headerIndex = lines.findIndex((line) =>
    columnNames.every((name) => new RegExp(`\\b${name}\\b`, 'i').test(line)),
  )

  if (headerIndex === -1) {
    if (/no applicable upgrade found|no upgrades available/i.test(output)) return []
    if (/\b0\s+upgrades?\s+available\b/i.test(output)) return []
    return []
  }

  const header = lines[headerIndex]
  const starts = columnNames.map((name) => header.search(new RegExp(`\\b${name}\\b`, 'i')))
  if (starts.some((start) => start < 0)) return []

  return lines.slice(headerIndex + 2)
    .filter((line) => line.trim())
    .map((line) => starts.map((start, index) => line.slice(start, starts[index + 1] ?? undefined).trim()))
    .filter((columns) => columns[1] && columns[1] !== 'Id' && columns[3])
    .map(([name, id, installedVersion, availableVersion]) => ({
      key: `${id}|${installedVersion}|${availableVersion}`,
      id,
      name: name.replace(/[.…]+$/, '').trim() || id,
      category: 'apps',
      details: '',
      installedVersion,
      availableVersion,
    }))
}

function scanAvailableUpgrades(signal) {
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
        ['upgrade', '--disable-interactivity', '--accept-source-agreements'],
        { encoding: 'utf8', windowsHide: true, timeout: 120000, maxBuffer: 8 * 1024 * 1024, signal },
        (error, stdout) => {
          if (stdout && stdout.trim()) {
            try {
              const list = parseUpgradeTable(stdout)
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

module.exports = { parseUpgradeTable, scanAvailableUpgrades }
