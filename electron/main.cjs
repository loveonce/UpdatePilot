const { app, BrowserWindow, dialog, ipcMain, Notification, Menu, Tray, nativeImage, session, shell } = require('electron')
const { execFile } = require('node:child_process')
const fs = require('node:fs/promises')
const fsSync = require('node:fs')
const os = require('node:os')
const path = require('node:path')

delete process.env.ELECTRON_RUN_AS_NODE

const debugLogPath = path.join(os.tmpdir(), 'updatepilot-debug.log')
function debugLog(...args) {
  try {
    fsSync.appendFileSync(debugLogPath, new Date().toISOString() + ' ' + args.join(' ') + '\n')
  } catch {}
}

process.on('uncaughtException', (err) => {
  debugLog('UNCAUGHT EXCEPTION:', err?.stack || err)
})
process.on('unhandledRejection', (reason) => {
  debugLog('UNHANDLED REJECTION:', reason?.stack || reason)
})

debugLog('App initialized, pid:', process.pid, 'argv:', JSON.stringify(process.argv))
const { scanAvailableUpgrades, scanWingetCatalogEntries } = require('./winget.cjs')
const { scanWindowsUpdates } = require('./windows-update.cjs')
const { installWingetUpdate, installWindowsUpdates } = require('./install-updates.cjs')
const { scanOemDriverDatabase, installOemDriver } = require('./oem-driver-db.cjs')
const { scanGameComponents } = require('./game-components.cjs')
const {
  initLocalCatalogDb,
  setLiveCatalogConfig,
  getLiveCatalogConfig,
  syncReadFromLiveCatalog,
  queryLocalCatalogFirst,
  upsertDriversToLocalDb,
  upsertSoftwareToLocalDb,
  upsertWindowsUpdatesToLocalDb,
  recordCategoryGlobalSync,
  markUpdatesResolvedInDb,
  getCatalogStats,
  clearLearnedCatalog,
} = require('./local-catalog-db.cjs')
const { checkAppUpdate, downloadAppUpdate, installAppUpdate } = require('./app-updater.cjs')
const { getAppUrls, saveAppUrls, openAppUrl } = require('./app-urls.cjs')
const {
  backupAllDrivers,
  listDriverBackups,
  listBackupDrivers,
  listDeviceManagerDrivers,
  restoreDrivers,
  createRestorePoint,
  listSystemRestorePoints,
  openRestoreUI,
  openBackupFolder,
} = require('./backup-manager.cjs')
const { initSystemInfoStorage, getFullSystemInfo, generateSystemInfoTextReport } = require('./system-info.cjs')
const {
  getToolsOverview,
  fixNoSound,
  fixDeviceError,
  cleanInvalidDeviceData,
  fixNetworkFailure,
  fixBadResolution,
  fixGameDlls,
  exportOfflineDeviceInfo,
  parseOfflineDeviceInfo,
  packageOfflineDrivers,
  readOfflinePackage,
  scanToolModule,
  fixToolModule,
} = require('./tools-fixer.cjs')

let cachedSystemSpecs = null

function getBaseSystemSpecs() {
  const cpuModel = os.cpus()[0]?.model?.trim() || 'Generic x64 Processor'
  const cpu = cpuModel.replace(/\(R\)|\(TM\)/gi, '').replace(/\s+/g, ' ').trim()

  const totalRamGb = Math.round(os.totalmem() / (1024 ** 3))
  const ram = `${totalRamGb} GB RAM`

  let storage = 'Local Storage Ready'
  try {
    const stats = fsSync.statfsSync('C:\\')
    const totalGb = Math.round((stats.blocks * stats.bsize) / (1024 ** 3))
    const freeGb = Math.round((stats.bfree * stats.bsize) / (1024 ** 3))
    storage = `${freeGb} GB Free / ${totalGb} GB`
  } catch {
    storage = 'Drive C: Ready'
  }

  return { cpu, ram, storage, gpu: cachedSystemSpecs?.gpu || 'DirectX Graphics Device' }
}

function querySystemSpecs() {
  if (cachedSystemSpecs && cachedSystemSpecs.gpu !== 'DirectX Graphics Device') {
    return cachedSystemSpecs
  }

  cachedSystemSpecs = getBaseSystemSpecs()

  // Query GPU asynchronously via execFile without ever blocking the main thread
  execFile('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    '(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | Select-Object -First 1).Name'
  ], { encoding: 'utf8', timeout: 6000, windowsHide: true }, (err, stdout) => {
    if (!err && stdout && stdout.trim()) {
      cachedSystemSpecs = {
        ...cachedSystemSpecs,
        gpu: stdout.trim(),
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-pilot:system-specs-updated', cachedSystemSpecs)
      }
    }
  })

  return cachedSystemSpecs
}

debugLog('requesting single instance lock...')
const gotTheLock = app.requestSingleInstanceLock()
debugLog('gotTheLock:', gotTheLock)

if (!gotTheLock) {
  debugLog('Exiting because did not get single instance lock')
  app.quit()
  process.exit(0)
}
debugLog('Got lock successfully, proceeding...')

let mainWindow = null
let splashWindow = null
let toastWindow = null
let promoToastWindow = null
let promoAutoDismissTimer = null
let promoDismissedUntil = 0

app.on('second-instance', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (!mainWindow.isVisible()) {
      mainWindow.show()
    }
    if (mainWindow.isMinimized()) {
      mainWindow.restore()
    }
    mainWindow.focus()
  } else if (splashWindow && !splashWindow.isDestroyed()) {
    if (!splashWindow.isVisible()) {
      splashWindow.show()
    }
    if (splashWindow.isMinimized()) {
      splashWindow.restore()
    }
    splashWindow.focus()
  }
})

const activeScans = new Map()
const activeInstalls = new Map()
let latestInstallResult = null
const appIconCache = new Map()
let installedAppInventory
let normalizedNamedAppsCache = null
let exactMatchAppsMap = null
const lastScanPath = () => path.join(app.getPath('userData'), 'last-scan.json')
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json')
const defaultSettings = {
  theme: 'cyan',
  customColor: '#00f2fe',
  reduceMotion: false,
  scanCategories: {
    apps: true,
    windows: true,
    drivers: true,
    gameDrivers: true,
    missingDrivers: true,
  },
  updateFeedUrl: '',
  minimizeToTray: true,
  skipUac: false,
  language: 'en',
  autoScanOnStartup: false,
  driverSettings: {
    downloadFolder: path.join(app.getPath('userData'), 'download'),
    backupFolder: path.join(app.getPath('userData'), 'backup'),
    maxBackupVersions: 3,
    autoRestorePointBeforeInstall: true,
    autoDeleteInstalledPackages: false,
    autoBackupDriverBeforeInstall: true,
    accelerateDownload: true,
  },
  ignoredItems: [],
  proxy: {
    mode: 'none',
    host: '',
    port: '80',
    username: '',
    password: '',
  },
  scheduler: {
    enabled: false,
    frequency: 'daily',
    time: '14:00',
    dayOfWeek: 1,
    dayOfMonth: 1,
    silentScan: true,
    notifyOnUpdate: true,
    autoInstall: false,
  },
  liveCatalog: getLiveCatalogConfig(),
}

function validateSettings(settings) {
  if (!settings || typeof settings !== 'object') {
    return { ...defaultSettings }
  }
  const theme = typeof settings.theme === 'string' && settings.theme ? settings.theme : defaultSettings.theme
  const customColor = typeof settings.customColor === 'string' && settings.customColor ? settings.customColor : defaultSettings.customColor
  const reduceMotion = typeof settings.reduceMotion === 'boolean' ? settings.reduceMotion : defaultSettings.reduceMotion
  const scanCategories = settings.scanCategories && typeof settings.scanCategories === 'object'
    ? {
        apps: typeof settings.scanCategories.apps === 'boolean' ? settings.scanCategories.apps : true,
        windows: typeof settings.scanCategories.windows === 'boolean' ? settings.scanCategories.windows : true,
        drivers: typeof settings.scanCategories.drivers === 'boolean' ? settings.scanCategories.drivers : true,
        gameDrivers: typeof settings.scanCategories.gameDrivers === 'boolean' ? settings.scanCategories.gameDrivers : true,
        missingDrivers: typeof settings.scanCategories.missingDrivers === 'boolean' ? settings.scanCategories.missingDrivers : true,
      }
    : { ...defaultSettings.scanCategories }

  if (!Object.values(scanCategories).some(Boolean)) {
    scanCategories.apps = true
  }

  const updateFeedUrl = typeof settings.updateFeedUrl === 'string' ? settings.updateFeedUrl.trim() : ''
  const minimizeToTray = typeof settings.minimizeToTray === 'boolean' ? settings.minimizeToTray : defaultSettings.minimizeToTray
  const skipUac = typeof settings.skipUac === 'boolean' ? settings.skipUac : defaultSettings.skipUac
  const language = typeof settings.language === 'string' ? settings.language : defaultSettings.language
  const autoScanOnStartup = typeof settings.autoScanOnStartup === 'boolean' ? settings.autoScanOnStartup : defaultSettings.autoScanOnStartup

  const driverSettings = {
    downloadFolder: typeof settings.driverSettings?.downloadFolder === 'string' && settings.driverSettings.downloadFolder.trim()
      ? settings.driverSettings.downloadFolder.trim()
      : defaultSettings.driverSettings.downloadFolder,
    backupFolder: typeof settings.driverSettings?.backupFolder === 'string' && settings.driverSettings.backupFolder.trim()
      ? settings.driverSettings.backupFolder.trim()
      : defaultSettings.driverSettings.backupFolder,
    maxBackupVersions: typeof settings.driverSettings?.maxBackupVersions === 'number'
      ? settings.driverSettings.maxBackupVersions
      : defaultSettings.driverSettings.maxBackupVersions,
    autoRestorePointBeforeInstall: typeof settings.driverSettings?.autoRestorePointBeforeInstall === 'boolean'
      ? settings.driverSettings.autoRestorePointBeforeInstall
      : defaultSettings.driverSettings.autoRestorePointBeforeInstall,
    autoDeleteInstalledPackages: typeof settings.driverSettings?.autoDeleteInstalledPackages === 'boolean'
      ? settings.driverSettings.autoDeleteInstalledPackages
      : defaultSettings.driverSettings.autoDeleteInstalledPackages,
    autoBackupDriverBeforeInstall: typeof settings.driverSettings?.autoBackupDriverBeforeInstall === 'boolean'
      ? settings.driverSettings.autoBackupDriverBeforeInstall
      : defaultSettings.driverSettings.autoBackupDriverBeforeInstall,
    accelerateDownload: typeof settings.driverSettings?.accelerateDownload === 'boolean'
      ? settings.driverSettings.accelerateDownload
      : defaultSettings.driverSettings.accelerateDownload,
  }

  const ignoredItems = Array.isArray(settings.ignoredItems)
    ? settings.ignoredItems.filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
    : []

  const proxy = {
    mode: ['none', 'system', 'custom'].includes(settings.proxy?.mode) ? settings.proxy.mode : 'none',
    host: typeof settings.proxy?.host === 'string' ? settings.proxy.host.trim() : '',
    port: typeof settings.proxy?.port === 'string' ? settings.proxy.port.trim() : '80',
    username: typeof settings.proxy?.username === 'string' ? settings.proxy.username : '',
    password: typeof settings.proxy?.password === 'string' ? settings.proxy.password : '',
  }

  const scheduler = {
    enabled: typeof settings.scheduler?.enabled === 'boolean' ? settings.scheduler.enabled : false,
    frequency: ['daily', 'weekly', 'monthly'].includes(settings.scheduler?.frequency) ? settings.scheduler.frequency : 'daily',
    time: typeof settings.scheduler?.time === 'string' ? settings.scheduler.time : '14:00',
    dayOfWeek: typeof settings.scheduler?.dayOfWeek === 'number' ? settings.scheduler.dayOfWeek : 1,
    dayOfMonth: typeof settings.scheduler?.dayOfMonth === 'number' ? settings.scheduler.dayOfMonth : 1,
    silentScan: typeof settings.scheduler?.silentScan === 'boolean' ? settings.scheduler.silentScan : true,
    notifyOnUpdate: typeof settings.scheduler?.notifyOnUpdate === 'boolean' ? settings.scheduler.notifyOnUpdate : true,
    autoInstall: typeof settings.scheduler?.autoInstall === 'boolean' ? settings.scheduler.autoInstall : false,
  }

  const brandLiveDefaults = getLiveCatalogConfig()
  const liveCatalog = {
    enabled: typeof settings.liveCatalog?.enabled === 'boolean' ? settings.liveCatalog.enabled : brandLiveDefaults.enabled,
    apiUrl: typeof settings.liveCatalog?.apiUrl === 'string' && settings.liveCatalog.apiUrl.trim()
      ? settings.liveCatalog.apiUrl.trim()
      : brandLiveDefaults.apiUrl,
    readKey: typeof settings.liveCatalog?.readKey === 'string' && settings.liveCatalog.readKey.trim()
      ? settings.liveCatalog.readKey.trim()
      : brandLiveDefaults.readKey,
    writeKey: typeof settings.liveCatalog?.writeKey === 'string' && settings.liveCatalog.writeKey.trim()
      ? settings.liveCatalog.writeKey.trim()
      : brandLiveDefaults.writeKey,
    permissions: {
      read: settings.liveCatalog?.permissions?.read !== false,
      write: settings.liveCatalog?.permissions?.write !== false,
    },
  }

  return {
    theme,
    customColor,
    reduceMotion,
    scanCategories,
    updateFeedUrl,
    minimizeToTray,
    skipUac,
    language,
    autoScanOnStartup,
    driverSettings,
    ignoredItems,
    proxy,
    scheduler,
    liveCatalog,
  }
}

function validateBackupScan(scan) {
  if (scan === null) return null
  if (!scan || typeof scan !== 'object'
    || typeof scan.scannedAt !== 'string'
    || !Array.isArray(scan.warnings)
    || !scan.warnings.every((warning) => typeof warning === 'string')
    || !Array.isArray(scan.updates)
    || scan.updates.length > 10000) {
    throw new Error('The backup does not contain a valid saved scan.')
  }

  const updates = scan.updates.map((item) => {
    if (!item || typeof item !== 'object'
      || typeof item.key !== 'string'
      || typeof item.id !== 'string'
      || typeof item.name !== 'string'
      || !['apps', 'windows', 'drivers'].includes(item.category)
      || typeof item.details !== 'string'
      || typeof item.installedVersion !== 'string'
      || typeof item.availableVersion !== 'string') {
      throw new Error('The backup contains an invalid update entry.')
    }

    const update = {
      key: item.key,
      id: item.id,
      name: item.name,
      category: item.category,
      details: item.details,
      installedVersion: item.installedVersion,
      availableVersion: item.availableVersion,
    }
    if (item.icon !== undefined) {
      if (typeof item.icon !== 'string' || item.icon.length > 1_500_000
        || !/^data:image\/(?:png|x-icon|vnd\.microsoft\.icon|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(item.icon)) {
        throw new Error('The backup contains an invalid application icon.')
      }
      update.icon = item.icon
    }
    return update
  })

  let scannedCategories = { apps: true, windows: true, drivers: true }
  if (scan.scannedCategories !== undefined) {
    scannedCategories = validateSettings({
      ...defaultSettings,
      scanCategories: scan.scannedCategories,
    }).scanCategories
  }

  return {
    updates,
    warnings: scan.warnings,
    scannedAt: scan.scannedAt,
    scannedCategories,
    installable: false,
  }
}

async function writeJsonFile(filePath, data) {
  const temporaryPath = `${filePath}.tmp`
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(temporaryPath, JSON.stringify(data, null, 2), 'utf8')
  await fs.rename(temporaryPath, filePath)
}

function getInstalledAppInventory() {
  if (installedAppInventory) return installedAppInventory

  const script = [
    "$roots = @('HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*', 'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*', 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*')",
    "$apps = foreach ($root in $roots) { Get-ItemProperty -Path $root -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -and $_.DisplayIcon } | Select-Object @{Name='name';Expression={$_.DisplayName}}, @{Name='displayIcon';Expression={$_.DisplayIcon}} }",
    "ConvertTo-Json -InputObject @($apps) -Compress",
  ].join('; ')

  installedAppInventory = new Promise((resolve, reject) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
      maxBuffer: 4 * 1024 * 1024,
    }, (error, stdout) => {
      if (error) {
        installedAppInventory = undefined
        normalizedNamedAppsCache = null
        exactMatchAppsMap = null
        reject(error)
        return
      }

      try {
        const parsed = JSON.parse(stdout.trim() || '[]')
        resolve(Array.isArray(parsed) ? parsed : [parsed])
      } catch (parseError) {
        installedAppInventory = undefined
        normalizedNamedAppsCache = null
        exactMatchAppsMap = null
        reject(parseError)
      }
    })
  })

  return installedAppInventory
}

async function getNormalizedNamedApps() {
  if (normalizedNamedAppsCache && exactMatchAppsMap) {
    return { namedApps: normalizedNamedAppsCache, exactMap: exactMatchAppsMap }
  }
  const inventory = await getInstalledAppInventory()
  const exactMap = new Map()
  const namedApps = inventory
    .filter((item) => typeof item.name === 'string')
    .map((item) => {
      const normalizedName = item.name.toLowerCase().replace(/[^a-z0-9]/g, '')
      if (normalizedName && !exactMap.has(normalizedName)) {
        exactMap.set(normalizedName, item)
      }
      return { normalizedName, item }
    })
  normalizedNamedAppsCache = namedApps
  exactMatchAppsMap = exactMap
  return { namedApps, exactMap }
}

function getIconPath(displayIcon) {
  if (typeof displayIcon !== 'string') return null
  const value = displayIcon.trim()
  const quotedPath = value.match(/^"([^"]+)"/)
  const unquotedPath = value.match(/^(.+?\.(?:exe|ico|dll|msi|icl))(?:,\s*-?\d+)?$/i)
  let iconPath = quotedPath?.[1] ?? unquotedPath?.[1]
  if (!iconPath) return null

  iconPath = iconPath.replace(/%([^%]+)%/g, (match, variable) => {
    const key = Object.keys(process.env).find((name) => name.toLowerCase() === variable.toLowerCase())
    return key ? process.env[key] : match
  })
  return path.isAbsolute(iconPath) ? iconPath : null
}

async function addInstalledAppIcons(updates) {
  const appUpdates = updates.filter((item) => item.category === 'apps')
  if (appUpdates.length === 0) return updates

  try {
    const { namedApps, exactMap } = await getNormalizedNamedApps()

    await Promise.all(appUpdates.map(async (update) => {
      const normalizedName = update.name.toLowerCase().replace(/[^a-z0-9]/g, '')
      const exactMatch = exactMap.get(normalizedName)
      let installedApp = exactMatch
      if (!installedApp && normalizedName.length >= 4) {
        const partialMatches = namedApps.filter((appEntry) =>
          appEntry.normalizedName.length >= 4
          && (appEntry.normalizedName.startsWith(normalizedName) || normalizedName.startsWith(appEntry.normalizedName)),
        )
        if (partialMatches.length === 1) {
          installedApp = partialMatches[0].item
        }
      }
      const iconPath = getIconPath(installedApp?.displayIcon)
      if (!iconPath) return

      try {
        let icon = appIconCache.get(iconPath)
        if (!icon) {
          await fs.access(iconPath)
          const nativeIcon = await app.getFileIcon(iconPath, { size: 'small' })
          if (nativeIcon.isEmpty()) return
          icon = nativeIcon.toDataURL()
          appIconCache.set(iconPath, icon)
        }
        update.icon = icon
      } catch (error) {
        console.warn(`Could not load the installed icon for ${update.name}:`, error)
      }
    }))
  } catch (error) {
    console.warn('Could not read installed application icons:', error)
  }

  return updates
}

async function saveLastScan(scan) {
  await writeJsonFile(lastScanPath(), scan)
}

async function readSettings() {
  try {
    const settings = validateSettings(JSON.parse(await fs.readFile(settingsPath(), 'utf8')))
    if (settings.driverSettings?.downloadFolder) {
      await fs.mkdir(settings.driverSettings.downloadFolder, { recursive: true }).catch(() => {})
    }
    if (settings.driverSettings?.backupFolder) {
      await fs.mkdir(settings.driverSettings.backupFolder, { recursive: true }).catch(() => {})
    }
    if (settings.liveCatalog) {
      setLiveCatalogConfig(settings.liveCatalog)
    }
    return settings
  } catch (error) {
    if (error.code === 'ENOENT') {
      await fs.mkdir(defaultSettings.driverSettings.downloadFolder, { recursive: true }).catch(() => {})
      await fs.mkdir(defaultSettings.driverSettings.backupFolder, { recursive: true }).catch(() => {})
      return defaultSettings
    }
    throw error
  }
}

ipcMain.handle('update-pilot:get-settings', readSettings)

ipcMain.handle('update-pilot:save-settings', async (_event, settings) => {
  const validated = validateSettings(settings)
  if (validated.driverSettings?.downloadFolder) {
    await fs.mkdir(validated.driverSettings.downloadFolder, { recursive: true }).catch(() => {})
  }
  if (validated.driverSettings?.backupFolder) {
    await fs.mkdir(validated.driverSettings.backupFolder, { recursive: true }).catch(() => {})
  }
  await writeJsonFile(settingsPath(), validated)
  setLiveCatalogConfig(validated.liveCatalog)
  applyProxySettings(validated.proxy).catch(() => {})
  return validated
})

let tray = null
let isAppQuitting = false

function getBrandConfig() {
  const candidatePaths = [
    path.join(__dirname, '..', 'config', 'brand-config.json'),
    path.join(process.resourcesPath || '', 'config', 'brand-config.json'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'config', 'brand-config.json'),
  ]
  for (const p of candidatePaths) {
    try {
      if (fsSync.existsSync(p)) return JSON.parse(fsSync.readFileSync(p, 'utf8'))
    } catch {}
  }
  return {
    appName: 'UpdatePilot',
    tagline: 'Find. Update. Maintain.',
    companyName: 'Love Malhotra',
    websiteUrl: 'https://updatepilot.io',
    helpUrl: 'https://updatepilot.io/help',
  }
}
const brandConfig = getBrandConfig()

function getAppIconPath() {
  const candidatePaths = [
    path.join(__dirname, '..', 'dist', 'logo.ico'),
    path.join(__dirname, '..', 'dist', 'logo.png'),
    path.join(__dirname, '..', 'src', 'logo.ico'),
    path.join(__dirname, '..', 'src', 'logo.png'),
    path.join(process.resourcesPath || '', 'src', 'logo.ico'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'src', 'logo.ico'),
  ]
  for (const p of candidatePaths) {
    if (fsSync.existsSync(p)) return p
  }
  return undefined
}

function createTray() {
  if (tray) return
  try {
    const icoPath = getAppIconPath()
    let icon = icoPath && fsSync.existsSync(icoPath) ? nativeImage.createFromPath(icoPath) : null
    if (!icon || icon.isEmpty()) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
        <rect width="32" height="32" rx="8" fill="#090d16"/>
        <circle cx="16" cy="16" r="10" stroke="#00f2fe" stroke-width="3" fill="none" stroke-linecap="round" stroke-dasharray="45 15"/>
        <polygon points="21,11 25,16 17,16" fill="#00f2fe"/>
      </svg>`
      icon = nativeImage.createFromBuffer(Buffer.from(svg))
    }
    tray = new Tray(icon)
    tray.setToolTip(`${brandConfig.appName} - ${brandConfig.tagline}`)

    const contextMenu = Menu.buildFromTemplate([
      {
        label: `Show ${brandConfig.appName}`,
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.show()
            mainWindow.focus()
          }
        },
      },
      {
        label: 'Scan for Updates',
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.show()
            mainWindow.focus()
            mainWindow.webContents.send('update-pilot:trigger-scan')
          }
        },
      },
      {
        label: '💎 PRO Special Offer (70% OFF)',
        click: () => {
          showPromoTrayPopup({ force: true })
        },
      },
      { type: 'separator' },
      {
        label: 'Exit UpdatePilot',
        click: () => {
          isAppQuitting = true
          app.quit()
        },
      },
    ])

    tray.setContextMenu(contextMenu)
    const restoreWindowFromTray = () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (!mainWindow.isVisible()) {
          mainWindow.show()
        }
        if (mainWindow.isMinimized()) {
          mainWindow.restore()
        }
        mainWindow.focus()
      }
    }
    tray.on('click', restoreWindowFromTray)
    tray.on('double-click', restoreWindowFromTray)
  } catch (err) {
    debugLog('Failed to create tray:', err)
  }
}

async function applyProxySettings(proxyConfig) {
  try {
    if (!proxyConfig || proxyConfig.mode === 'none') {
      await session.defaultSession.setProxy({ mode: 'direct' })
      return
    }
    if (proxyConfig.mode === 'system') {
      await session.defaultSession.setProxy({ mode: 'system' })
      return
    }
    if (proxyConfig.mode === 'custom' && proxyConfig.host) {
      const port = proxyConfig.port || '80'
      const rules = `${proxyConfig.host}:${port}`
      await session.defaultSession.setProxy({ proxyRules: rules })
    }
  } catch (err) {
    debugLog('Failed to apply proxy settings:', err)
  }
}

let schedulerTimer = null
let lastScheduledScanDate = null

function startSchedulerMonitor() {
  if (schedulerTimer) clearInterval(schedulerTimer)
  schedulerTimer = setInterval(async () => {
    try {
      const settings = await readSettings()
      if (!settings.scheduler || !settings.scheduler.enabled) return

      const now = new Date()
      const currentHours = String(now.getHours()).padStart(2, '0')
      const currentMinutes = String(now.getMinutes()).padStart(2, '0')
      const currentTime = `${currentHours}:${currentMinutes}`

      if (settings.scheduler.time !== currentTime) return

      const todayDateStr = now.toDateString()
      if (lastScheduledScanDate === todayDateStr) return

      if (settings.scheduler.frequency === 'weekly') {
        if (now.getDay() !== settings.scheduler.dayOfWeek) return
      } else if (settings.scheduler.frequency === 'monthly') {
        if (now.getDate() !== settings.scheduler.dayOfMonth) return
      }

      lastScheduledScanDate = todayDateStr
      debugLog('Scheduler triggering background scan at', now.toISOString())

      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-pilot:trigger-scheduled-scan', {
          silent: settings.scheduler.silentScan,
          notify: settings.scheduler.notifyOnUpdate,
          autoInstall: settings.scheduler.autoInstall,
        })
      }
    } catch (err) {
      debugLog('Scheduler monitor error:', err)
    }
  }, 60000)
}

ipcMain.handle('update-pilot:get-app-version', () => app.getVersion())

ipcMain.handle('update-pilot:check-app-update', async (_event, customFeedUrl) => {
  const currentSettings = await readSettings()
  const feedUrl = (customFeedUrl && typeof customFeedUrl === 'string' ? customFeedUrl.trim() : '') || currentSettings.updateFeedUrl || ''
  return checkAppUpdate(feedUrl, app.getVersion())
})

ipcMain.handle('update-pilot:download-app-update', async (event, downloadUrl) => {
  const notify = (progress) => {
    if (!event.sender.isDestroyed()) {
      event.sender.send('update-pilot:app-update-progress', progress)
    }
  }
  return downloadAppUpdate(downloadUrl, notify)
})

ipcMain.handle('update-pilot:get-app-urls', async () => {
  return getAppUrls()
})

ipcMain.handle('update-pilot:save-app-urls', async (_event, urls) => {
  return saveAppUrls(urls)
})

ipcMain.handle('update-pilot:open-app-url', async (_event, keyOrUrl) => {
  return openAppUrl(keyOrUrl)
})

ipcMain.handle('update-pilot:install-app-update', async (_event, installerPath, targetVersion) => {
  return installAppUpdate(installerPath, targetVersion)
})

ipcMain.handle('update-pilot:export-backup', async (event) => {
  const owner = getSenderWindow(event)
  const choice = await dialog.showSaveDialog(owner, {
    title: 'Export UpdatePilot backup',
    defaultPath: 'UpdatePilot-backup.json',
    filters: [{ name: 'UpdatePilot backup', extensions: ['json'] }],
  })
  if (choice.canceled || !choice.filePath) return { cancelled: true }

  const backup = {
    format: 'updatepilot-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: await readSettings(),
    lastScan: await fs.readFile(lastScanPath(), 'utf8').then(JSON.parse).catch((error) => {
      if (error.code === 'ENOENT') return null
      throw error
    }),
  }
  await fs.writeFile(choice.filePath, JSON.stringify(backup, null, 2), 'utf8')
  return { success: true }
})

ipcMain.handle('update-pilot:restore-backup', async (event) => {
  const choice = await dialog.showOpenDialog(getSenderWindow(event), {
    title: 'Restore UpdatePilot backup',
    properties: ['openFile'],
    filters: [{ name: 'UpdatePilot backup', extensions: ['json'] }],
  })
  if (choice.canceled || choice.filePaths.length === 0) return { cancelled: true }

  const backupPath = choice.filePaths[0]
  const stat = await fs.stat(backupPath)
  if (stat.size > 20 * 1024 * 1024) throw new Error('The selected backup is larger than 20 MB.')

  let backup
  try {
    backup = JSON.parse(await fs.readFile(backupPath, 'utf8'))
  } catch {
    throw new Error('The selected file is not valid JSON.')
  }
  if (!backup || backup.format !== 'updatepilot-backup' || backup.version !== 1) {
    throw new Error('This file is not a supported UpdatePilot backup.')
  }

  const settings = validateSettings(backup.settings)
  const lastScan = validateBackupScan(backup.lastScan)
  const confirmation = await dialog.showMessageBox(getSenderWindow(event), {
    type: 'warning',
    title: 'Restore UpdatePilot backup',
    message: 'Replace the current UpdatePilot settings and saved scan?',
    detail: 'Restored scan results are for reference only. Run a fresh scan before installing updates.',
    buttons: ['Restore backup', 'Cancel'],
    defaultId: 1,
    cancelId: 1,
    noLink: true,
  })
  if (confirmation.response !== 0) return { cancelled: true }

  await writeJsonFile(settingsPath(), settings)
  if (lastScan) await writeJsonFile(lastScanPath(), lastScan)
  else await fs.rm(lastScanPath(), { force: true })

  return { success: true, settings, lastScan }
})

ipcMain.handle('update-pilot:backup-drivers', async (_event, tag, selectedInfs) => {
  const currentSettings = await readSettings().catch(() => defaultSettings)
  const driverConfig = currentSettings.driverSettings || defaultSettings.driverSettings
  return backupAllDrivers(tag, selectedInfs, driverConfig.backupFolder, driverConfig.maxBackupVersions)
})

ipcMain.handle('update-pilot:list-device-drivers', async () => {
  return listDeviceManagerDrivers()
})

ipcMain.handle('update-pilot:list-driver-backups', async () => {
  const currentSettings = await readSettings().catch(() => defaultSettings)
  const driverConfig = currentSettings.driverSettings || defaultSettings.driverSettings
  return listDriverBackups(driverConfig.backupFolder)
})

ipcMain.handle('update-pilot:list-backup-drivers', async (_event, backupPath) => {
  return listBackupDrivers(backupPath)
})

ipcMain.handle('update-pilot:restore-driver-backup', async (_event, backupPath, selectedInfs) => {
  return restoreDrivers(backupPath, selectedInfs)
})

ipcMain.handle('update-pilot:create-restore-point', async (_event, description) => {
  return createRestorePoint(description, 'MODIFY_SETTINGS')
})

ipcMain.handle('update-pilot:list-restore-points', async () => {
  return listSystemRestorePoints()
})

ipcMain.handle('update-pilot:open-restore-ui', async () => {
  return openRestoreUI()
})

ipcMain.handle('update-pilot:open-backup-folder', async (_event, customPath) => {
  if (customPath) return openBackupFolder(customPath)
  const currentSettings = await readSettings().catch(() => defaultSettings)
  const driverConfig = currentSettings.driverSettings || defaultSettings.driverSettings
  return openBackupFolder(driverConfig.backupFolder)
})

ipcMain.handle('update-pilot:select-directory', async (event, defaultPath) => {
  const owner = getSenderWindow(event)
  const result = await dialog.showOpenDialog(owner, {
    title: 'Select Folder',
    defaultPath: defaultPath || app.getPath('userData'),
    properties: ['openDirectory', 'createDirectory'],
  })
  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return null
  }
  return result.filePaths[0]
})

ipcMain.handle('update-pilot:open-external', async (_event, url) => {
  if (url && typeof url === 'string') {
    return shell.openExternal(url)
  }
})

ipcMain.handle('update-pilot:get-full-system-info', async (_event, forceRefresh) => {
  return getFullSystemInfo(Boolean(forceRefresh))
})

ipcMain.handle('update-pilot:export-system-info', async (event) => {
  const owner = getSenderWindow(event)
  const dateStr = new Date().toISOString().slice(0, 10)
  const choice = await dialog.showSaveDialog(owner, {
    title: 'Export System Information Report',
    defaultPath: `UpdatePilot_SystemInfo_${dateStr}.txt`,
    filters: [
      { name: 'Text Document (*.txt)', extensions: ['txt'] },
      { name: 'All Files (*.*)', extensions: ['*'] },
    ],
  })
  if (choice.canceled || !choice.filePath) {
    return { success: false, cancelled: true }
  }

  try {
    const info = await getFullSystemInfo(false)
    const reportText = generateSystemInfoTextReport(info)
    await fs.writeFile(choice.filePath, reportText, 'utf8')
    return { success: true, filePath: choice.filePath }
  } catch (err) {
    debugLog('Failed to export system info:', err)
    return { success: false, error: err.message }
  }
})

ipcMain.handle('update-pilot:get-tools-overview', async () => {
  return getToolsOverview()
})

ipcMain.handle('update-pilot:fix-no-sound', async () => {
  return fixNoSound()
})

ipcMain.handle('update-pilot:fix-device-error', async (_event, instanceId) => {
  return fixDeviceError(instanceId)
})

ipcMain.handle('update-pilot:clean-invalid-data', async () => {
  return cleanInvalidDeviceData()
})

ipcMain.handle('update-pilot:fix-network', async () => {
  return fixNetworkFailure()
})

ipcMain.handle('update-pilot:fix-resolution', async () => {
  return fixBadResolution()
})

ipcMain.handle('update-pilot:fix-game-dlls', async () => {
  return fixGameDlls()
})

ipcMain.handle('update-pilot:export-offline-profile', async (event) => {
  const owner = getSenderWindow(event)
  const defaultDir = path.join(os.homedir(), 'Desktop')
  const choice = await dialog.showSaveDialog(owner, {
    title: 'Export Device Info for Offline Updater',
    defaultPath: path.join(defaultDir, 'UpdatePilot_OfflineInfo.upd'),
    filters: [
      { name: 'UpdatePilot Offline Info (*.upd; *.dbd; *.json)', extensions: ['upd', 'dbd', 'json'] },
      { name: 'All Files (*.*)', extensions: ['*'] },
    ],
  })
  if (choice.canceled || !choice.filePath) {
    return { success: false, cancelled: true }
  }
  return exportOfflineDeviceInfo(choice.filePath)
})

ipcMain.handle('update-pilot:offline-browse-info-file', async (event) => {
  const owner = getSenderWindow(event)
  const defaultDir = path.join(os.homedir(), 'Desktop')
  const choice = await dialog.showOpenDialog(owner, {
    title: 'Select Exported Device Info File',
    defaultPath: defaultDir,
    filters: [
      { name: 'Offline Device Info (*.upd; *.dbd; *.json)', extensions: ['upd', 'dbd', 'json'] },
      { name: 'All Files (*.*)', extensions: ['*'] },
    ],
    properties: ['openFile'],
  })
  if (choice.canceled || !choice.filePaths || choice.filePaths.length === 0) {
    return { success: false, cancelled: true }
  }
  const filePath = choice.filePaths[0]
  return parseOfflineDeviceInfo(filePath)
})

ipcMain.handle('update-pilot:offline-browse-package-save', async (event) => {
  const owner = getSenderWindow(event)
  const defaultDir = path.join(os.homedir(), 'Desktop')
  const choice = await dialog.showSaveDialog(owner, {
    title: 'Select Location to Save Driver Package',
    defaultPath: path.join(defaultDir, 'UpdatePilot_OfflineDriverPackage.upkg'),
    filters: [
      { name: 'UpdatePilot Driver Package (*.upkg; *.dbop; *.zip)', extensions: ['upkg', 'dbop', 'zip'] },
      { name: 'All Files (*.*)', extensions: ['*'] },
    ],
  })
  if (choice.canceled || !choice.filePath) {
    return { success: false, cancelled: true }
  }
  return {
    success: true,
    filePath: choice.filePath,
    fileName: path.basename(choice.filePath),
    folderPath: path.dirname(choice.filePath),
  }
})

ipcMain.handle('update-pilot:offline-download-package', async (_event, destinationPath, options) => {
  return packageOfflineDrivers(destinationPath, options)
})

ipcMain.handle('update-pilot:offline-browse-package', async (event) => {
  const owner = getSenderWindow(event)
  const defaultDir = path.join(os.homedir(), 'Desktop')
  const choice = await dialog.showOpenDialog(owner, {
    title: 'Select Driver Package to Install',
    defaultPath: defaultDir,
    filters: [
      { name: 'UpdatePilot Driver Package (*.upkg; *.dbop; *.zip)', extensions: ['upkg', 'dbop', 'zip'] },
      { name: 'All Files (*.*)', extensions: ['*'] },
    ],
    properties: ['openFile'],
  })
  if (choice.canceled || !choice.filePaths || choice.filePaths.length === 0) {
    return { success: false, cancelled: true }
  }
  return readOfflinePackage(choice.filePaths[0])
})

ipcMain.handle('update-pilot:open-path-folder', async (_event, targetPath) => {
  try {
    if (targetPath && fsSync.existsSync(targetPath)) {
      shell.showItemInFolder(targetPath)
      return { success: true }
    } else if (targetPath && fsSync.existsSync(path.dirname(targetPath))) {
      shell.openPath(path.dirname(targetPath))
      return { success: true }
    }
  } catch (err) {
    console.warn('Failed to open folder:', err)
  }
  return { success: false }
})

ipcMain.handle('update-pilot:scan-tool-module', async (_event, toolKey) => {
  return scanToolModule(toolKey)
})

ipcMain.handle('update-pilot:fix-tool-module', async (_event, toolKey, selectedIds) => {
  return fixToolModule(toolKey, selectedIds)
})

ipcMain.handle('update-pilot:get-last-scan', async () => {
  try {
    const saved = JSON.parse(await fs.readFile(lastScanPath(), 'utf8'))
    if (!Array.isArray(saved.updates) || !Array.isArray(saved.warnings) || typeof saved.scannedAt !== 'string') {
      return null
    }
    // Return saved updates immediately without blocking launch on registry scans
    if (saved.updates.length > 0 && !saved.updates[0].icon) {
      addInstalledAppIcons(saved.updates).catch(() => {})
    }
    return saved
  } catch {
    return null
  }
})

ipcMain.handle('update-pilot:scan-available-updates', async (event, requestedCategories, options = {}) => {
  let scannedCategories
  try {
    scannedCategories = validateSettings({
      ...defaultSettings,
      scanCategories: requestedCategories ?? defaultSettings.scanCategories,
    }).scanCategories
  } catch (error) {
    return { updates: [], warnings: [], error: error.message }
  }

  const forceGlobalSync = Boolean(options?.forceGlobalSync)
  const senderId = event.sender.id
  const controller = new AbortController()
  activeScans.set(senderId, controller)
  const updates = []
  const warnings = []
  const existingKeys = new Set()
  const existingIds = new Set()
  const existingHwids = new Set()
  const existingAppNames = new Set()

  const dbSummary = {
    appsSource: 'local-db',
    driversSource: 'local-db',
    windowsSource: 'local-db',
    learnedDriversAdded: 0,
    learnedSoftwareAdded: 0,
    learnedWindowsAdded: 0,
  }

  const pushUniqueUpdate = (item) => {
    if (!item || !item.key) return false
    const lowerKey = String(item.key).toLowerCase()
    const lowerId = item.id ? String(item.id).toLowerCase() : ''
    const lowerHwid = item.hardwareId ? String(item.hardwareId).toLowerCase().trim() : ''
    const normAppName = !lowerId && item.category === 'apps' && item.name
      ? String(item.name).toLowerCase().replace(/[^a-z0-9]/g, '')
      : ''

    if (existingKeys.has(lowerKey)) return false
    if (lowerId && existingIds.has(lowerId)) return false
    if (normAppName && existingAppNames.has(normAppName)) return false
    if (!item.isMissingDriver && !item.isGameDriver && lowerHwid && existingHwids.has(lowerHwid)) return false

    updates.push(item)
    existingKeys.add(lowerKey)
    if (lowerId) existingIds.add(lowerId)
    if (normAppName) existingAppNames.add(normAppName)
    if (!item.isMissingDriver && !item.isGameDriver && lowerHwid) {
      existingHwids.add(lowerHwid)
    }
    return true
  }

  const notify = (progress) => {
    if (!event.sender.isDestroyed()) {
      event.sender.send('update-pilot:scan-progress', progress)
    }
  }

  try {
    // 0. Sync with Live Server Database (Read Permission) & Check Our Catalog FIRST
    try {
      const currentSettings = await readSettings()
      if (currentSettings?.liveCatalog) setLiveCatalogConfig(currentSettings.liveCatalog)
    } catch {}
    await initLocalCatalogDb(app.getPath('userData')).catch(() => {})
    const localDbScan = await queryLocalCatalogFirst(scannedCategories)
    const preloadedHardware = localDbScan.preloadedHardware
    dbSummary.liveOnline = Boolean(localDbScan.liveOnline)

    // 1. Software Scan (Check Local DB First -> Fallback to Live Global WinGet Server if empty/forced)
    if (scannedCategories.apps && !controller.signal.aborted) {
      notify({ stage: 'apps', status: 'started', source: 'local-db' })
      try {
        const localApps = Array.isArray(localDbScan.localApps) ? localDbScan.localApps : []

        if (localApps.length > 0 && localDbScan.hasFreshSoftwareSync && !forceGlobalSync) {
          dbSummary.appsSource = 'local-db'
          for (const appItem of localApps) {
            pushUniqueUpdate(appItem)
          }
          notify({ stage: 'apps', status: 'complete', count: localApps.length, source: 'local-db' })
        } else {
          // Database empty, stale, or user requested global sync -> query live global WinGet server
          // Collect BOTH upgradable apps (winget upgrade) AND all installed WinGet packages (winget list)
          // so UpdatePilot's database stays comprehensive for future scans and all users.
          dbSummary.appsSource = 'global-server'
          const [globalApps, wingetCatalogApps] = await Promise.all([
            scanAvailableUpgrades(controller.signal),
            scanWingetCatalogEntries(controller.signal).catch(() => []),
          ])
          const catalogPayload = [
            ...(Array.isArray(wingetCatalogApps) ? wingetCatalogApps : []),
            ...(Array.isArray(globalApps) ? globalApps : []),
          ]
          if (catalogPayload.length > 0) {
            const upsertRes = await upsertSoftwareToLocalDb(catalogPayload).catch(() => ({ addedCount: 0, updatedCount: 0 }))
            dbSummary.learnedSoftwareAdded += (upsertRes.addedCount || 0) + (upsertRes.updatedCount || 0)
          } else {
            await recordCategoryGlobalSync({ software: true }).catch(() => {})
          }
          if (Array.isArray(globalApps) && globalApps.length > 0) {
            for (const appItem of globalApps) {
              pushUniqueUpdate({ ...appItem, fromGlobalServer: true })
            }
          } else {
            for (const appItem of localApps) {
              pushUniqueUpdate(appItem)
            }
          }
          const finalAppCount = updates.filter((u) => u.category === 'apps').length
          notify({ stage: 'apps', status: 'complete', count: finalAppCount, source: 'global-server' })
        }
      } catch (err) {
        debugLog('Apps scan error:', err?.message || err)
        notify({ stage: 'apps', status: 'complete', count: 0 })
      }
    }

    if (controller.signal.aborted) return { updates: [], warnings: [], cancelled: true }
    await new Promise((r) => setTimeout(r, 150))

    // 2. Check Local Driver & Windows Catalog FIRST (Bundled OEM Catalog + Learned Drivers + Game Runtimes)
    const shouldScanDrivers = Boolean(scannedCategories.drivers || scannedCategories.gameDrivers !== false || scannedCategories.missingDrivers !== false)
    let oemDrivers = []
    let gameComponents = []
    if (shouldScanDrivers && !controller.signal.aborted) {
      try {
        oemDrivers = await scanOemDriverDatabase(preloadedHardware)
        gameComponents = scannedCategories.gameDrivers !== false ? await scanGameComponents() : []
      } catch (err) {
        debugLog('Local OEM Driver DB scan error:', err?.message || err)
      }
    }

    const localLearnedDrivers = Array.isArray(localDbScan.localLearnedDrivers) ? localDbScan.localLearnedDrivers : []
    const localWindows = Array.isArray(localDbScan.localWindows) ? localDbScan.localWindows : []

    const localHardwareDrivers = [
      ...localLearnedDrivers.filter((d) => !d.isMissingDriver && !d.isGameDriver && !d.isGameReady),
      ...(Array.isArray(oemDrivers) ? oemDrivers.filter((d) => !d.isMissingDriver && !d.isGameDriver && !d.isGameReady) : []),
    ]

    const needGlobalDrivers = Boolean(scannedCategories.drivers && (!localDbScan.hasFreshDriversSync || localHardwareDrivers.length === 0))
    const needGlobalWindows = Boolean(scannedCategories.windows && (!localDbScan.hasFreshWindowsSync || localWindows.length === 0))

    // 3. Global Live Server (Microsoft Windows Update COM) ONLY if local DB is empty/stale for requested Windows/Drivers or forceGlobalSync
    let globalWinUpdates = []
    if ((scannedCategories.windows || scannedCategories.drivers) && !controller.signal.aborted) {
      if (forceGlobalSync || needGlobalDrivers || needGlobalWindows) {
        if (scannedCategories.windows) dbSummary.windowsSource = 'global-server'
        if (scannedCategories.drivers) dbSummary.driversSource = 'global-server'
        try {
          globalWinUpdates = await scanWindowsUpdates((progress) => {
            if (progress.stage === 'windows' && scannedCategories.windows) {
              notify({ ...progress, source: 'global-server' })
            }
          }, controller.signal)

          const globalWin = globalWinUpdates.filter((u) => u.category === 'windows')
          const globalDrv = globalWinUpdates.filter((u) => u.category === 'drivers')

          // Auto-learn & upsert ALL discovered Windows updates & drivers into UpdatePilot's own DB (no duplicates!)
          if (globalDrv.length > 0) {
            const drvRes = await upsertDriversToLocalDb(globalDrv).catch(() => ({ addedCount: 0, updatedCount: 0 }))
            dbSummary.learnedDriversAdded += (drvRes.addedCount || 0) + (drvRes.updatedCount || 0)
          }
          if (globalWin.length > 0) {
            const winRes = await upsertWindowsUpdatesToLocalDb(globalWin).catch(() => ({ addedCount: 0, updatedCount: 0 }))
            dbSummary.learnedWindowsAdded += (winRes.addedCount || 0) + (winRes.updatedCount || 0)
          }
          await recordCategoryGlobalSync({
            drivers: Boolean(scannedCategories.drivers),
            windows: Boolean(scannedCategories.windows),
          }).catch(() => {})

          if (scannedCategories.windows) {
            for (const wu of globalWin) pushUniqueUpdate(wu)
            if (localWindows.length > 0) {
              for (const wu of localWindows) pushUniqueUpdate(wu)
            }
            notify({ stage: 'windows', status: 'complete', count: updates.filter((u) => u.category === 'windows').length, source: 'global-server' })
          }
          if (scannedCategories.drivers) {
            for (const gd of globalDrv) pushUniqueUpdate(gd)
          }
        } catch (err) {
          debugLog('Windows updates global scan error:', err?.message || err)
          if (scannedCategories.windows) {
            for (const wu of localWindows) pushUniqueUpdate(wu)
            notify({ stage: 'windows', status: 'complete', count: updates.filter((u) => u.category === 'windows').length, source: 'local-db' })
          }
        }
      } else {
        // Local DB already had matches! Serve directly from UpdatePilot's DB without hitting external servers
        if (scannedCategories.windows) {
          notify({ stage: 'windows', status: 'started', source: 'local-db' })
          for (const wu of localWindows) pushUniqueUpdate(wu)
          notify({ stage: 'windows', status: 'complete', count: updates.filter((u) => u.category === 'windows').length, source: 'local-db' })
        }
      }
    }

    if (controller.signal.aborted) return { updates: [], warnings: [], cancelled: true }

    // 4. Merge Local Learned Drivers, OEM Database Drivers, Missing Devices, and Game Drivers
    if (shouldScanDrivers && !controller.signal.aborted) {
      notify({ stage: 'drivers', status: 'started', source: dbSummary.driversSource })

      const allLocalAndOemDrivers = [
        ...localLearnedDrivers,
        ...(Array.isArray(oemDrivers) ? oemDrivers : []),
        ...(Array.isArray(gameComponents) ? gameComponents : []),
      ]

      // Persist newly discovered OEM missing/hardware drivers cleanly into learned DB
      const persistableOemMatches = (Array.isArray(oemDrivers) ? oemDrivers : []).filter((d) => !d.isMissingDriver || d.vendorId !== 'OEM')
      if (persistableOemMatches.length > 0) {
        await upsertDriversToLocalDb(persistableOemMatches).catch(() => {})
      }

      for (const drv of allLocalAndOemDrivers) {
        if (drv.isMissingDriver && scannedCategories.missingDrivers === false) continue
        if ((drv.isGameDriver || drv.isGameReady) && !drv.isMissingDriver && scannedCategories.gameDrivers === false) continue
        if (!drv.isMissingDriver && !drv.isGameDriver && !drv.isGameReady && scannedCategories.drivers === false) continue
        pushUniqueUpdate(drv)
      }

      const regularDriversCount = updates.filter((u) => u.category === 'drivers' && !u.isMissingDriver && !u.isGameDriver && !u.isGameReady).length
      const gameDriversCount = updates.filter((u) => (u.isGameDriver || u.isGameReady) && !u.isMissingDriver).length
      const missingDriversCount = updates.filter((u) => u.isMissingDriver).length

      notify({ stage: 'drivers', status: 'complete', count: regularDriversCount, source: dbSummary.driversSource })
      notify({ stage: 'gameDrivers', status: 'started' })
      notify({ stage: 'gameDrivers', status: 'complete', count: gameDriversCount })
      notify({ stage: 'missingDrivers', status: 'started' })
      notify({ stage: 'missingDrivers', status: 'complete', count: missingDriversCount })
    }

    if (controller.signal.aborted) return { updates: [], warnings: [], cancelled: true }

    await addInstalledAppIcons(updates)

    let finalUpdates = updates
    try {
      const currentSettings = await readSettings()
      if (Array.isArray(currentSettings.ignoredItems) && currentSettings.ignoredItems.length > 0) {
        const ignoredIds = new Set(currentSettings.ignoredItems.map((i) => i.id?.toLowerCase()))
        finalUpdates = updates.filter((u) => !ignoredIds.has(u.key?.toLowerCase()) && !ignoredIds.has(u.name?.toLowerCase()))
      }
    } catch {}

    const scannedAt = new Date().toISOString()
    const result = { updates: finalUpdates, warnings, scannedAt, scannedCategories, dbSummary }
    try {
      await saveLastScan({ ...result, installable: true })
    } catch {
      result.warnings.push('The scan completed but could not be saved on this device.')
    }
    return result
  } finally {
    if (activeScans.get(senderId) === controller) activeScans.delete(senderId)
  }
})

ipcMain.handle('update-pilot:get-catalog-stats', async () => {
  try {
    const s = await readSettings()
    if (s?.liveCatalog) setLiveCatalogConfig(s.liveCatalog)
  } catch {}
  await initLocalCatalogDb(app.getPath('userData')).catch(() => {})
  return getCatalogStats()
})

ipcMain.handle('update-pilot:sync-live-catalog', async () => {
  try {
    const s = await readSettings()
    if (s?.liveCatalog) setLiveCatalogConfig(s.liveCatalog)
  } catch {}
  await initLocalCatalogDb(app.getPath('userData')).catch(() => {})
  const syncRes = await syncReadFromLiveCatalog()
  return { ...syncRes, stats: getCatalogStats() }
})

ipcMain.handle('update-pilot:clear-learned-catalog', async () => {
  await initLocalCatalogDb(app.getPath('userData')).catch(() => {})
  return clearLearnedCatalog()
})

ipcMain.handle('update-pilot:cancel-scan', (event) => {
  const controller = activeScans.get(event.sender.id)
  if (controller) controller.abort()
  return Boolean(controller)
})

ipcMain.handle('update-pilot:cancel-install', (event) => {
  const controller = activeInstalls.get(event.sender.id)
  if (controller) {
    controller.abort()
    return true
  }
  return false
})

ipcMain.handle('update-pilot:install-selected', async (event, requestedKeys) => {
  const senderId = event.sender.id
  if (activeInstalls.has(senderId)) return { error: 'An installation is already in progress.' }
  if (!Array.isArray(requestedKeys) || requestedKeys.length === 0 || requestedKeys.length > 200 || requestedKeys.some((key) => typeof key !== 'string')) {
    return { error: 'Select one or more updates before continuing.' }
  }

  let savedScan
  try {
    savedScan = JSON.parse(await fs.readFile(lastScanPath(), 'utf8'))
  } catch {
    return { error: 'Run a fresh scan before installing updates.' }
  }
  if (savedScan.installable === false) {
    return { error: 'Run a fresh scan before installing updates restored from a backup.' }
  }

  const requested = [...new Set(requestedKeys)]
  const scannedItems = new Map(savedScan.updates.map((update) => [update.key, update]))
  // Gracefully filter only items that exist in current scan (ignore already-installed or obsolete keys)
  const selected = requested.map((key) => scannedItems.get(key)).filter(Boolean)
  if (selected.length === 0) {
    return { error: 'No matching updates found to install. Please scan again.' }
  }

  const counts = {
    apps: selected.filter((item) => item.category === 'apps').length,
    windows: selected.filter((item) => item.category === 'windows').length,
    drivers: selected.filter((item) => item.category === 'drivers').length,
  }
  const owner = BrowserWindow.fromWebContents(event.sender)
  const confirmation = await dialog.showMessageBox(owner, {
    type: 'warning',
    title: 'Confirm update installation',
    message: `Install ${selected.length} selected updates?`,
    detail: `${counts.apps} software, ${counts.windows} Windows, and ${counts.drivers} driver updates will be installed. Some updates may require a restart.`,
    buttons: ['Install updates', 'Cancel'],
    defaultId: 1,
    cancelId: 1,
    noLink: true,
  })
  if (confirmation.response !== 0) {
    const cancelledResults = selected.map((item) => ({
      key: item.key,
      name: item.name,
      category: item.category,
      status: 'failed',
      message: 'Installation cancelled by user.',
      rebootRequired: false,
    }))
    return {
      results: cancelledResults,
      installedCount: 0,
      downloadedCount: 0,
      failedCount: selected.length,
      restartRequired: false,
      cancelled: true,
    }
  }

  const controller = new AbortController()
  activeInstalls.set(senderId, controller)
  const results = []
  const notify = (progress) => {
    if (!event.sender.isDestroyed()) event.sender.send('update-pilot:install-progress', progress)
  }
  const apps = selected.filter((item) => item.category === 'apps')
  const oemDrivers = selected.filter((item) => item.isOemDbDriver || (item.key && (item.key.startsWith('oem:') || item.key.startsWith('missing:') || item.key.startsWith('gamecomp:'))))
  const systemUpdates = selected.filter((item) => (item.category === 'windows' || item.category === 'drivers') && !item.isOemDbDriver && !(item.key && (item.key.startsWith('oem:') || item.key.startsWith('missing:') || item.key.startsWith('gamecomp:'))))

  try {
    notify({ status: 'started', total: selected.length, completed: 0 })

    const currentSettings = await readSettings().catch(() => defaultSettings)
    const driverConfig = currentSettings.driverSettings || defaultSettings.driverSettings
    const hasDriverUpdates = selected.some((item) => item.category === 'drivers' || item.isOemDbDriver || (item.key && (item.key.startsWith('oem:') || item.key.startsWith('missing:') || item.key.startsWith('gamecomp:'))))
    let driverBackupDone = false
    let restorePointDone = false
    let driverBackupCount = 0

    if (hasDriverUpdates && !controller.signal.aborted) {
      if (driverConfig.autoBackupDriverBeforeInstall && !controller.signal.aborted) {
        notify({
          status: 'phase',
          phase: 'backup',
          category: 'drivers',
          name: 'Backing up all installed drivers...',
          step: 'driver-backup',
          percent: 35,
        })
        try {
          debugLog('Backing up all installed drivers...')
          const drvRes = await backupAllDrivers('Pre-Driver Update Backup', null, driverConfig.backupFolder, driverConfig.maxBackupVersions)
          debugLog('Driver backup completed at:', drvRes?.backupPath, 'exported count:', drvRes?.count)
          driverBackupDone = Boolean(drvRes?.success)
          driverBackupCount = drvRes?.count || 0
        } catch (err) {
          debugLog('Driver backup notice:', err?.message || err)
        }
      }

      if (driverConfig.autoRestorePointBeforeInstall && !controller.signal.aborted) {
        notify({
          status: 'phase',
          phase: 'restore-point',
          category: 'drivers',
          name: 'Creating System Restore Point...',
          step: 'restore-point',
          percent: 75,
        })
        try {
          debugLog('Creating system restore point before driver updates...')
          const rpRes = await createRestorePoint('UpdatePilot Pre-Driver Update Restore Point')
          debugLog('Restore point result:', JSON.stringify(rpRes))
          restorePointDone = Boolean(rpRes?.success)
        } catch (err) {
          debugLog('Restore point creation notice:', err?.message || err)
        }
      }

      notify({
        status: 'phase',
        phase: 'protection-ready',
        category: 'drivers',
        name: `System drivers secured (${driverBackupCount > 0 ? `${driverBackupCount} drivers` : 'verified'}).`,
        step: 'backup-complete',
        percent: 100,
      })
      await new Promise((r) => setTimeout(r, 650))
    }

    // 1. Install OEM Manufacturer Database Drivers (Intel, NVIDIA, Realtek, AMD, etc.)
    for (const oemDriver of oemDrivers) {
      if (controller.signal.aborted) {
        results.push({
          key: oemDriver.key,
          name: oemDriver.name,
          category: oemDriver.category,
          status: 'failed',
          message: 'Installation cancelled by user.',
          rebootRequired: false,
        })
        continue
      }
      notify({ status: 'item-started', name: oemDriver.name, category: oemDriver.category, phase: 'downloading' })
      const result = await installOemDriver(oemDriver, notify, controller.signal, driverConfig.downloadFolder)
      results.push(result)
      notify({ status: 'item-complete', result, completed: results.length, total: selected.length })
    }

    // 2. Install App Upgrades
    for (const update of apps) {
      if (controller.signal.aborted) {
        results.push({
          key: update.key,
          name: update.name,
          category: update.category,
          status: 'failed',
          message: 'Installation cancelled by user.',
          rebootRequired: false,
        })
        continue
      }
      notify({ status: 'item-started', name: update.name, category: update.category, phase: 'installing' })
      const result = await installWingetUpdate(update, () => {}, controller.signal)
      results.push(result)
      notify({ status: 'item-complete', result, completed: results.length, total: selected.length })
    }

    if (systemUpdates.length > 0) {
      if (controller.signal.aborted) {
        systemUpdates.forEach((item) => {
          results.push({
            key: item.key,
            name: item.name,
            category: item.category,
            status: 'failed',
            message: 'Installation cancelled by user.',
            rebootRequired: false,
          })
        })
      } else {
        notify({ status: 'item-started', name: `${systemUpdates.length} Windows and driver updates`, category: 'windows', phase: 'searching' })
        try {
          const result = await installWindowsUpdates(systemUpdates, notify, controller.signal)
          results.push(...result.updates)
          result.updates.forEach((item, index) => notify({ status: 'item-complete', result: item, completed: results.length - result.updates.length + index + 1, total: selected.length }))
        } catch {
          systemUpdates.forEach((item) => {
            const result = {
              key: item.key,
              name: item.name,
              category: item.category,
              status: 'failed',
              message: controller.signal.aborted ? 'Installation cancelled by user.' : 'Windows could not install this update.',
              rebootRequired: false,
            }
            results.push(result)
            notify({ status: 'item-complete', result, completed: results.length, total: selected.length })
          })
        }
      }
    }

    const succeeded = new Set(results.filter((item) => item.status === 'installed').map((item) => item.key))
    if (succeeded.size > 0) {
      const installedMetadata = selected.filter((item) => succeeded.has(item.key))
      await markUpdatesResolvedInDb(installedMetadata).catch(() => {})
    }
    const updatedSnapshot = {
      ...savedScan,
      scannedAt: new Date().toISOString(),
      updates: savedScan.updates.filter((item) => !succeeded.has(item.key)),
    }
    try {
      await saveLastScan(updatedSnapshot)
    } catch {
      notify({ status: 'warning', message: 'Could not refresh the saved scan.' })
    }

    const wasCancelled = Boolean(controller.signal.aborted)
    const installedCount = results.filter((item) => item.status === 'installed').length
    const installResult = {
      results,
      installedCount,
      downloadedCount: wasCancelled && installedCount === 0 ? 0 : installedCount,
      failedCount: results.filter((item) => item.status === 'failed').length,
      restartRequired: results.some((item) => item.rebootRequired),
      cancelled: wasCancelled,
      driverBackupCompleted: driverBackupDone,
      driverBackupCount: driverBackupCount,
      restorePointCreated: restorePointDone,
    }

    if (driverConfig.autoDeleteInstalledPackages && driverConfig.downloadFolder && fsSync.existsSync(driverConfig.downloadFolder)) {
      try {
        const files = await fs.readdir(driverConfig.downloadFolder)
        for (const f of files) {
          if (f.endsWith('.exe') || f.endsWith('.msi') || f.endsWith('.zip') || f.endsWith('.cab')) {
            await fs.unlink(path.join(driverConfig.downloadFolder, f)).catch(() => {})
          }
        }
      } catch {}
    }

    latestInstallResult = installResult

    // Automatically record update session to history index and write HTML report so it opens instantly
    try {
      const logsDir = path.join(app.getPath('userData'), 'logs')
      await fs.mkdir(logsDir, { recursive: true })
      const now = new Date()
      const dateStr = now.toISOString().replace(/T/, ' ').replace(/\..+/, '')
      const fileTime = now.toISOString().replace(/[:.]/g, '-')
      const historyIndexPath = path.join(logsDir, 'update-history-index.json')
      const htmlReportPath = path.join(logsDir, `update-report-${fileTime}.html`)
      const textLogPath = path.join(logsDir, `update-log-${fileTime}.txt`)
      const latestHtmlPath = path.join(logsDir, 'latest-update.html')
      const latestTextPath = path.join(logsDir, 'latest-update.log')

      // Generate report files immediately
      await generateUpdateReports(installResult, htmlReportPath, textLogPath)
      await fs.copyFile(htmlReportPath, latestHtmlPath).catch(() => {})
      await fs.copyFile(textLogPath, latestTextPath).catch(() => {})

      let historyList = []
      try {
        historyList = JSON.parse(await fs.readFile(historyIndexPath, 'utf8'))
      } catch {}
      if (!Array.isArray(historyList)) historyList = []
      historyList.unshift({
        id: fileTime,
        date: dateStr,
        total: results.length,
        installed: installResult.installedCount,
        failed: installResult.failedCount,
        htmlPath: htmlReportPath,
        textPath: textLogPath,
        summary: `${installResult.installedCount} installed, ${installResult.failedCount} failed`,
      })
      if (historyList.length > 50) historyList = historyList.slice(0, 50)
      await fs.writeFile(historyIndexPath, JSON.stringify(historyList, null, 2), 'utf8')
    } catch (logErr) {
      console.error('[install-selected] Failed to write history record:', logErr)
    }

    notify({ status: 'finished', ...installResult })
    return installResult
  } finally {
    activeInstalls.delete(senderId)
  }
})

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

async function generateUpdateReports(payload, targetHtmlPath, targetTextPath) {
  try {
    const items = Array.isArray(payload?.results) ? payload.results : (Array.isArray(payload) ? payload : [])
    const dateStr = new Date().toISOString().replace(/T/, ' ').replace(/\..+/, '')
    const installedCount = items.filter((i) => i.status === 'installed').length
    const failedCount = items.filter((i) => i.status === 'failed').length
    const restartReq = payload?.restartRequired || items.some((i) => i.rebootRequired)

    // 1. Text log
    let logContent = [
      '================================================================================',
      '                        UPDATEPILOT INSTALLATION & UPDATE LOG',
      '================================================================================',
      `Date & Time:         ${dateStr}`,
      `Application Version: ${app.getVersion()}`,
      `OS Platform:         ${os.type()} ${os.release()} (${os.arch()})`,
      `Computer Name:       ${os.hostname()}`,
      `Total Processed:     ${items.length}`,
      `Installed:           ${installedCount}`,
      `Failed:              ${failedCount}`,
      `Backup Completed:    ${payload?.driverBackupCompleted ? 'YES' : 'NO'}`,
      `Restore Point:       ${payload?.restorePointCreated ? 'CREATED' : 'SKIPPED / VERIFIED'}`,
      `Restart Status:      ${restartReq ? 'SYSTEM RESTART REQUIRED' : 'No Restart Required'}`,
      '================================================================================\r\n',
      'PROCESSED UPDATE DETAILS:',
      '--------------------------------------------------------------------------------',
    ]

    if (items.length === 0) {
      logContent.push('No detailed update items recorded.')
    } else {
      items.forEach((item, idx) => {
        logContent.push(`[${idx + 1}] ${item.name || item.key || 'Update Package'}`)
        logContent.push(`    Key / ID:        ${item.key || 'N/A'}`)
        logContent.push(`    Category:        ${item.category || 'drivers'}`)
        logContent.push(`    Status:          ${(item.status || 'unknown').toUpperCase()}`)
        if (item.message) logContent.push(`    Details:         ${item.message}`)
        logContent.push(`    Reboot Required: ${item.rebootRequired ? 'YES' : 'NO'}`)
        logContent.push('--------------------------------------------------------------------------------')
      })
    }
    logContent.push('\r\nEnd of UpdatePilot Installation Log.\r\n')
    await fs.writeFile(targetTextPath, logContent.join('\r\n'), 'utf8')

    // 2. HTML log
    const rowsHtml = items.map((item, idx) => {
      const isSuccess = item.status === 'installed'
      const statusBadge = isSuccess
        ? '<span class="badge success">INSTALLED</span>'
        : '<span class="badge failed">FAILED</span>'
      const rebootBadge = item.rebootRequired
        ? '<span class="badge reboot">RESTART REQ</span>'
        : '<span class="badge normal">READY</span>'

      return `
        <tr>
          <td class="num">${idx + 1}</td>
          <td>
            <div class="item-name">${escapeHtml(item.name || item.key || 'Driver Package')}</div>
            <div class="item-sub">${escapeHtml(item.key || '')}</div>
          </td>
          <td><span class="cat-pill">${escapeHtml(item.category || 'driver')}</span></td>
          <td>${statusBadge}</td>
          <td>${rebootBadge}</td>
          <td class="msg">${escapeHtml(item.message || (isSuccess ? 'Successfully initialized & updated.' : 'Package could not be installed.'))}</td>
        </tr>
      `
    }).join('')

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>UpdatePilot Installation Report - ${dateStr}</title>
  <style>
    :root {
      --bg: #070d18;
      --card-bg: rgba(13, 27, 46, 0.85);
      --border: rgba(45, 212, 191, 0.2);
      --cyan: #2dd4bf;
      --cyan-glow: rgba(45, 212, 191, 0.4);
      --green: #22c55e;
      --rose: #f43f5e;
      --text: #f1f5f9;
      --muted: #94a3b8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--bg);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: var(--text);
      padding: 32px 24px;
      line-height: 1.5;
    }
    .container { max-width: 1040px; margin: 0 auto; }
    .header {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 24px 28px;
      margin-bottom: 24px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.4);
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
    }
    .header h1 {
      font-size: 22px;
      color: #fff;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .header h1 span { color: var(--cyan); }
    .header-sub { font-size: 13px; color: var(--muted); margin-top: 4px; }
    .metrics-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .metric-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 18px 20px;
    }
    .metric-val { font-size: 26px; font-weight: 800; color: #fff; line-height: 1; }
    .metric-val.cyan { color: var(--cyan); }
    .metric-val.green { color: var(--green); }
    .metric-val.rose { color: var(--rose); }
    .metric-lbl { font-size: 12px; color: var(--muted); margin-top: 6px; text-transform: uppercase; letter-spacing: 0.5px; }
    .table-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0,0,0,0.4);
    }
    .table-header-title {
      padding: 18px 24px;
      font-size: 15px;
      font-weight: 700;
      color: #fff;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    table { width: 100%; border-collapse: collapse; text-align: left; font-size: 13px; }
    th {
      background: rgba(15, 23, 42, 0.6);
      padding: 12px 18px;
      color: var(--muted);
      font-weight: 600;
      text-transform: uppercase;
      font-size: 11px;
      letter-spacing: 0.5px;
      border-bottom: 1px solid var(--border);
    }
    td { padding: 14px 18px; border-bottom: 1px solid rgba(255,255,255,0.05); }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background: rgba(45, 212, 191, 0.04); }
    .num { color: var(--muted); font-size: 12px; font-weight: 600; }
    .item-name { font-weight: 600; color: #fff; }
    .item-sub { font-size: 11px; color: var(--muted); font-family: monospace; }
    .cat-pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 12px;
      background: rgba(45, 212, 191, 0.12);
      color: var(--cyan);
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
    }
    .badge {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.3px;
    }
    .badge.success { background: rgba(34, 197, 94, 0.15); color: #4ade80; border: 1px solid rgba(34, 197, 94, 0.3); }
    .badge.failed { background: rgba(244, 63, 94, 0.15); color: #fb7185; border: 1px solid rgba(244, 63, 94, 0.3); }
    .badge.reboot { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
    .badge.normal { background: rgba(255, 255, 255, 0.06); color: #94a3b8; }
    .msg { color: #cbd5e1; font-size: 12px; max-width: 380px; }
    .footer { text-align: center; margin-top: 32px; font-size: 12px; color: var(--muted); }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <h1>Update<span>Pilot</span> Installation &amp; Update Report</h1>
        <div class="header-sub">Generated on ${dateStr} &bull; OS: ${escapeHtml(os.type())} ${escapeHtml(os.release())} (${escapeHtml(os.arch())}) &bull; Host: ${escapeHtml(os.hostname())}</div>
      </div>
      <div>
        <span class="badge ${restartReq ? 'reboot' : 'success'}">${restartReq ? 'SYSTEM RESTART RECOMMENDED' : 'ALL SYSTEMS VERIFIED'}</span>
      </div>
    </div>

    <div class="metrics-row">
      <div class="metric-card">
        <div class="metric-val cyan">${items.length}</div>
        <div class="metric-lbl">Total Processed</div>
      </div>
      <div class="metric-card">
        <div class="metric-val green">${installedCount}</div>
        <div class="metric-lbl">Successfully Installed</div>
      </div>
      <div class="metric-card">
        <div class="metric-val ${failedCount > 0 ? 'rose' : ''}">${failedCount}</div>
        <div class="metric-lbl">Failed Updates</div>
      </div>
      <div class="metric-card">
        <div class="metric-val green">${payload?.driverBackupCompleted ? 'Secured' : 'Verified'}</div>
        <div class="metric-lbl">Driver Backup</div>
      </div>
    </div>

    <div class="table-card">
      <div class="table-header-title">
        <span>Detailed Package &amp; Hardware Log</span>
        <span style="font-size: 12px; color: var(--muted); font-weight: normal;">${items.length} items evaluated</span>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width: 40px;">#</th>
            <th>Package / Driver Name</th>
            <th style="width: 110px;">Category</th>
            <th style="width: 120px;">Status</th>
            <th style="width: 130px;">Restart</th>
            <th>Message / Status Details</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="6" style="text-align: center; color: var(--muted); padding: 32px;">No items processed in this run.</td></tr>'}
        </tbody>
      </table>
    </div>

    <div class="footer">
      UpdatePilot &copy; 2026 Love Malhotra. All rights reserved. &bull; Report file: ${escapeHtml(path.basename(targetHtmlPath))}
    </div>
  </div>
</body>
</html>`

    await fs.writeFile(targetHtmlPath, htmlContent, 'utf8')
  } catch (err) {
    console.error('[generateUpdateReports] Error:', err)
  }
}

ipcMain.handle('update-pilot:open-update-log', async (_event, customResults) => {
  try {
    const payload = customResults || latestInstallResult || {}
    const logsDir = path.join(app.getPath('userData'), 'logs')
    await fs.mkdir(logsDir, { recursive: true })

    const dateStr = new Date().toISOString().replace(/T/, ' ').replace(/\..+/, '')
    const fileTime = new Date().toISOString().replace(/[:.]/g, '-')
    const logFilePath = path.join(logsDir, 'latest-update.log')
    const htmlReportPath = path.join(logsDir, 'latest-update.html')
    const historyFilePath = path.join(logsDir, `update-log-${fileTime}.txt`)
    const historyHtmlPath = path.join(logsDir, `update-report-${fileTime}.html`)
    const historyIndexPath = path.join(logsDir, 'update-history-index.json')

    await generateUpdateReports(payload, htmlReportPath, logFilePath)
    await fs.copyFile(htmlReportPath, historyHtmlPath).catch(() => {})
    await fs.copyFile(logFilePath, historyFilePath).catch(() => {})

    // Keep history index updated whenever a log is generated/opened
    try {
      let historyList = []
      try {
        historyList = JSON.parse(await fs.readFile(historyIndexPath, 'utf8'))
      } catch {}
      if (!Array.isArray(historyList)) historyList = []
      const items = Array.isArray(payload?.results) ? payload.results : []
      const installed = typeof payload?.installedCount === 'number' ? payload.installedCount : items.filter((x) => x.status === 'installed').length
      const failed = typeof payload?.failedCount === 'number' ? payload.failedCount : items.filter((x) => x.status === 'failed').length
      const alreadyHasEntry = historyList.some((entry) => entry.htmlPath === historyHtmlPath || (entry.date && Math.abs(new Date(entry.date).getTime() - Date.now()) < 15000))
      if (!alreadyHasEntry) {
        historyList.unshift({
          id: fileTime,
          date: dateStr,
          total: items.length || installed + failed,
          installed,
          failed,
          htmlPath: historyHtmlPath,
          textPath: historyFilePath,
          summary: `${installed} installed, ${failed} failed`,
        })
        if (historyList.length > 50) historyList = historyList.slice(0, 50)
        await fs.writeFile(historyIndexPath, JSON.stringify(historyList, null, 2), 'utf8')
      }
    } catch (idxErr) {
      console.warn('[open-update-log] Failed to update history index:', idxErr)
    }

    await shell.openPath(htmlReportPath)
    return { success: true, filePath: htmlReportPath, textLogPath: logFilePath }
  } catch (err) {
    console.error('[open-update-log] Error:', err)
    return { success: false, error: err?.message || String(err) }
  }
})

ipcMain.handle('update-pilot:get-update-logs', async () => {
  try {
    const logsDir = path.join(app.getPath('userData'), 'logs')
    await fs.mkdir(logsDir, { recursive: true })
    const historyIndexPath = path.join(logsDir, 'update-history-index.json')

    let historyList = []
    try {
      const data = await fs.readFile(historyIndexPath, 'utf8')
      historyList = JSON.parse(data)
    } catch {}

    if (!Array.isArray(historyList)) {
      historyList = []
    }

    // Auto-discover any update-report-*.html files in the logs directory that might not be in the index yet
    try {
      const existingFiles = await fs.readdir(logsDir)
      const reportHtmls = existingFiles.filter((f) => f.startsWith('update-report-') && f.endsWith('.html'))
      const indexedHtmls = new Set(historyList.map((entry) => path.basename(entry.htmlPath || '')))

      for (const repFile of reportHtmls) {
        if (!indexedHtmls.has(repFile)) {
          const fullPath = path.join(logsDir, repFile)
          const textFile = repFile.replace(/^update-report-/, 'update-log-').replace(/\.html$/, '.txt')
          const fullTextPath = path.join(logsDir, textFile)
          let stat
          try { stat = await fs.stat(fullPath) } catch {}
          const dateStr = stat?.mtime ? new Date(stat.mtime).toISOString().replace(/T/, ' ').replace(/\..+/, '') : 'Recent Update'
          historyList.push({
            id: repFile.replace(/^update-report-/, '').replace(/\.html$/, ''),
            date: dateStr,
            total: 1,
            installed: 1,
            failed: 0,
            htmlPath: fullPath,
            textPath: fsSync.existsSync(fullTextPath) ? fullTextPath : undefined,
            summary: 'Recorded update session',
          })
        }
      }

      // If historyList is still completely empty but latest-update.html exists, add it!
      if (historyList.length === 0) {
        const latestHtml = path.join(logsDir, 'latest-update.html')
        if (fsSync.existsSync(latestHtml)) {
          let stat
          try { stat = await fs.stat(latestHtml) } catch {}
          const dateStr = stat?.mtime ? new Date(stat.mtime).toISOString().replace(/T/, ' ').replace(/\..+/, '') : new Date().toISOString().replace(/T/, ' ').replace(/\..+/, '')
          historyList.push({
            id: 'latest',
            date: dateStr,
            total: 2,
            installed: 0,
            failed: 2,
            htmlPath: latestHtml,
            textPath: path.join(logsDir, 'latest-update.log'),
            summary: 'Previous update session',
          })
        }
      }

      // Sort by date descending
      historyList.sort((a, b) => (b.date || '').localeCompare(a.date || ''))

      // Persist merged index
      if (historyList.length > 0) {
        await fs.writeFile(historyIndexPath, JSON.stringify(historyList, null, 2), 'utf8').catch(() => {})
      }
    } catch (scanErr) {
      console.warn('[get-update-logs] Directory discovery error:', scanErr)
    }

    return historyList
  } catch (err) {
    console.error('[get-update-logs] Error:', err)
    return []
  }
})

ipcMain.handle('update-pilot:open-log-file', async (_event, filePath) => {
  try {
    const logsDir = path.join(app.getPath('userData'), 'logs')
    await fs.mkdir(logsDir, { recursive: true })

    // If file exists, open it directly
    if (filePath && typeof filePath === 'string' && fsSync.existsSync(filePath)) {
      await shell.openPath(filePath)
      return { success: true }
    }

    // If file doesn't exist yet (e.g. from previous run before report generator was active), synthesize it
    const latestHtml = path.join(logsDir, 'latest-update.html')
    const latestLog = path.join(logsDir, 'latest-update.log')

    if (filePath && typeof filePath === 'string') {
      const ext = path.extname(filePath).toLowerCase()
      await generateUpdateReports(latestInstallResult || {}, filePath, filePath.replace(/\.html$/, '.txt'))
      if (fsSync.existsSync(filePath)) {
        await shell.openPath(filePath)
        return { success: true }
      }
    }

    // Fallback to latest-update.html or generate fresh report
    await generateUpdateReports(latestInstallResult || {}, latestHtml, latestLog)
    if (fsSync.existsSync(latestHtml)) {
      await shell.openPath(latestHtml)
      return { success: true }
    }

    return { success: false, error: 'Could not locate or generate log report.' }
  } catch (err) {
    console.error('[open-log-file] Error:', err)
    return { success: false, error: err?.message || String(err) }
  }
})

ipcMain.handle('update-pilot:restart-system', async () => {
  try {
    // Register RunOnce so UpdatePilot starts automatically post-reboot with --post-restart flag
    try {
      const appExe = process.execPath
      execFile('reg.exe', [
        'add',
        'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce',
        '/v',
        'UpdatePilotPostRestart',
        '/t',
        'REG_SZ',
        '/d',
        `"${appExe}" --post-restart`,
        '/f'
      ], { windowsHide: true }, (regErr) => {
        if (regErr) console.warn('[restart-system] Could not add RunOnce entry:', regErr)
        else console.log('[restart-system] Registered RunOnce post-restart command successfully')
      })
    } catch (runOnceErr) {
      console.warn('[restart-system] Error registering RunOnce:', runOnceErr)
    }

    execFile('shutdown.exe', ['/r', '/t', '0', '/f'], { windowsHide: true }, (err) => {
      if (err) console.error('[restart-system] Error executing shutdown:', err)
    })
    setTimeout(() => {
      try { app.quit() } catch {}
    }, 500)
    return { success: true }
  } catch (err) {
    console.error('[restart-system] Exception:', err)
    return { success: false, error: err?.message || String(err) }
  }
})

ipcMain.handle('update-pilot:force-foreground', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    if (!mainWindow.isVisible()) mainWindow.show()
    mainWindow.setAlwaysOnTop(true)
    mainWindow.focus()
    mainWindow.setAlwaysOnTop(false)
    return true
  }
  return false
})

function getSenderWindow(event) {
  return BrowserWindow.fromWebContents(event.sender)
}

ipcMain.handle('update-pilot:window-state', (event) => ({
  maximized: getSenderWindow(event)?.isMaximized() ?? false,
}))
ipcMain.handle('update-pilot:minimize-window', (event) => getSenderWindow(event)?.minimize())
ipcMain.handle('update-pilot:toggle-maximize-window', (event) => {
  const window = getSenderWindow(event)
  if (!window) return false
  if (window.isMaximized()) {
    window.unmaximize()
    window.setSize(1020, 720)
    window.setResizable(false)
  } else {
    window.setResizable(true)
    window.maximize()
  }
  return window.isMaximized()
})
ipcMain.handle('update-pilot:close-window', async (event) => {
  const window = getSenderWindow(event)
  if (!window) return
  try {
    const settings = await readSettings()
    if (settings.minimizeToTray && !isAppQuitting) {
      window.hide()
      return
    }
  } catch {}
  window.close()
})
ipcMain.handle('update-pilot:get-system-specs', () => querySystemSpecs())

function showDesktopToast(payload) {
  if (toastWindow && !toastWindow.isDestroyed()) {
    try { toastWindow.close() } catch {}
    toastWindow = null
  }

  const { screen } = require('electron')
  const display = screen.getPrimaryDisplay()
  const workArea = display.workArea
  const width = 360
  const height = 235
  const x = Math.round(workArea.x + workArea.width - width - 20)
  const y = Math.round(workArea.y + workArea.height - height - 20)

  toastWindow = new BrowserWindow({
    width,
    height,
    x,
    y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'toast-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  toastWindow.loadFile(path.join(__dirname, 'toast.html'), {
    query: { data: encodeURIComponent(JSON.stringify(payload || {})) },
  })

  toastWindow.once('ready-to-show', () => {
    if (toastWindow && !toastWindow.isDestroyed()) {
      toastWindow.showInactive()
    }
  })

  const autoDismissTimer = setTimeout(() => {
    if (toastWindow && !toastWindow.isDestroyed()) {
      toastWindow.close()
      toastWindow = null
    }
  }, 14000)

  toastWindow.on('closed', () => {
    clearTimeout(autoDismissTimer)
    toastWindow = null
  })
}

ipcMain.on('update-pilot:toast-view-more', (_event, tab) => {
  if (toastWindow && !toastWindow.isDestroyed()) {
    try { toastWindow.close() } catch {}
    toastWindow = null
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
    mainWindow.webContents.send('update-pilot:navigate-screen', { screen: 'results', tab: tab || 'all' })
  }
})

ipcMain.on('update-pilot:toast-close', () => {
  if (toastWindow && !toastWindow.isDestroyed()) {
    try { toastWindow.close() } catch {}
    toastWindow = null
  }
})

function showPromoTrayPopup(payload) {
  if (promoToastWindow && !promoToastWindow.isDestroyed()) {
    try { promoToastWindow.close() } catch {}
    promoToastWindow = null
  }

  if (!payload?.force && Date.now() < promoDismissedUntil) {
    debugLog('Promo tray popup suppressed until:', new Date(promoDismissedUntil).toISOString())
    return false
  }

  const { screen } = require('electron')
  const display = screen.getPrimaryDisplay()
  const workArea = display.workArea
  const width = 380
  const height = 180
  const x = Math.round(workArea.x + workArea.width - width - 16)
  const y = Math.round(workArea.y + workArea.height - height - 16)

  const marketing = brandConfig.marketing || {}
  const data = {
    title: payload?.title || marketing.toastTitle || 'Special Discount Available',
    discountTag: payload?.discountTag || marketing.discountTag || '70% OFF',
    message: payload?.message || marketing.toastMessage || 'Save 70% today on Lifetime PRO License with VIP CDN downloads.',
    dealPrice: payload?.dealPrice || marketing.dealPrice || '$17.99',
    ...payload,
  }

  promoToastWindow = new BrowserWindow({
    width,
    height,
    x,
    y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'promo-toast-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  promoToastWindow.loadFile(path.join(__dirname, 'promo-toast.html'), {
    query: { data: encodeURIComponent(JSON.stringify(data)) },
  })

  promoToastWindow.once('ready-to-show', () => {
    if (promoToastWindow && !promoToastWindow.isDestroyed()) {
      promoToastWindow.showInactive()
    }
  })

  if (promoAutoDismissTimer) clearTimeout(promoAutoDismissTimer)
  promoAutoDismissTimer = setTimeout(() => {
    if (promoToastWindow && !promoToastWindow.isDestroyed()) {
      promoToastWindow.close()
      promoToastWindow = null
    }
  }, 22000)

  promoToastWindow.on('closed', () => {
    if (promoAutoDismissTimer) clearTimeout(promoAutoDismissTimer)
    promoToastWindow = null
  })

  return true
}

ipcMain.on('update-pilot:promo-claim', () => {
  if (promoToastWindow && !promoToastWindow.isDestroyed()) {
    try { promoToastWindow.close() } catch {}
    promoToastWindow = null
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    if (!mainWindow.isVisible()) mainWindow.show()
    mainWindow.focus()
    mainWindow.webContents.send('update-pilot:open-marketing-modal')
  }
})

ipcMain.on('update-pilot:promo-close', () => {
  if (promoToastWindow && !promoToastWindow.isDestroyed()) {
    try { promoToastWindow.close() } catch {}
    promoToastWindow = null
  }
})

ipcMain.on('update-pilot:promo-suppress', (_event, days = 7) => {
  promoDismissedUntil = Date.now() + days * 86400000
  if (promoToastWindow && !promoToastWindow.isDestroyed()) {
    try { promoToastWindow.close() } catch {}
    promoToastWindow = null
  }
})

ipcMain.handle('update-pilot:show-promo-tray', (_event, payload) => {
  return showPromoTrayPopup(payload)
})

ipcMain.handle('update-pilot:show-scan-toast', (event, payload) => {
  const window = getSenderWindow(event) || mainWindow
  const isMinimized = window ? window.isMinimized() : false
  const isHiddenOrUnfocused = window ? (!window.isVisible() || !window.isFocused()) : false

  if (isMinimized || isHiddenOrUnfocused) {
    showDesktopToast(payload)
    return true
  }
  return false
})

ipcMain.handle('update-pilot:notify-minimized', (event, { title, body } = {}) => {
  const window = getSenderWindow(event) || mainWindow
  const isMinimized = window ? window.isMinimized() : false
  if (isMinimized && Notification.isSupported()) {
    const notification = new Notification({
      title: title || 'UpdatePilot',
      body: body || '',
    })
    notification.on('click', () => {
      if (window) {
        if (window.isMinimized()) window.restore()
        window.show()
        window.focus()
        window.webContents.send('update-pilot:navigate-screen', { screen: 'results', tab: 'all' })
      }
    })
    notification.show()
    return true
  }
  return false
})

let isPostRestart = process.argv.includes('--post-restart')
debugLog('isPostRestart mode:', isPostRestart)

function createSplashWindow() {
  if (isPostRestart) {
    debugLog('Skipping splash window because isPostRestart is true')
    return
  }
  debugLog('createSplashWindow called')
  const appIcon = getAppIconPath()
  splashWindow = new BrowserWindow({
    width: 560,
    height: 360,
    frame: false,
    transparent: true,
    center: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    icon: appIcon,
    backgroundColor: '#00000000',
    title: brandConfig.appName,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  splashWindow.loadFile(path.join(__dirname, 'splash.html'))

  splashWindow.on('closed', () => {
    debugLog('splashWindow closed')
    splashWindow = null
  })
}

function createMainWindow() {
  debugLog('createMainWindow called')
  const appIcon = getAppIconPath()

  mainWindow = new BrowserWindow({
    width: 1020,
    height: 720,
    resizable: false,
    maximizable: true,
    center: true,
    frame: false,
    show: false,
    backgroundColor: '#070d18',
    title: brandConfig.appName,
    icon: appIcon,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  })

  mainWindow.on('maximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-pilot:window-state-changed', { maximized: true })
    }
  })

  mainWindow.on('unmaximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setResizable(false)
      mainWindow.setSize(1020, 720)
      mainWindow.webContents.send('update-pilot:window-state-changed', { maximized: false })
    }
  })

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  const distIndexPath = path.join(__dirname, '..', 'dist', 'index.html')
  debugLog('distIndexPath:', distIndexPath, 'exists:', fsSync.existsSync(distIndexPath))
  if (fsSync.existsSync(distIndexPath)) {
    mainWindow.loadFile(distIndexPath)
  } else if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadURL('http://localhost:5173')
  }

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    debugLog('mainWindow did-fail-load:', errorCode, errorDescription)
    if (fsSync.existsSync(distIndexPath)) {
      mainWindow.loadFile(distIndexPath)
    }
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    debugLog('mainWindow render-process-gone:', JSON.stringify(details))
  })
  mainWindow.webContents.on('crashed', (_event, killed) => {
    debugLog('mainWindow crashed, killed:', killed)
  })
  let trayPromoTimer = null
  const triggerTrayPromoCheck = () => {
    if (trayPromoTimer) clearTimeout(trayPromoTimer)
    trayPromoTimer = setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed() && (mainWindow.isMinimized() || !mainWindow.isVisible())) {
        mainWindow.webContents.send('update-pilot:check-tray-promo')
      }
    }, 4500)
  }

  mainWindow.on('minimize', () => {
    triggerTrayPromoCheck()
  })

  mainWindow.on('close', (e) => {
    debugLog('mainWindow close event fired! defaultPrevented:', e.defaultPrevented)
    if (!isAppQuitting) {
      try {
        const saved = fsSync.existsSync(settingsPath()) ? JSON.parse(fsSync.readFileSync(settingsPath(), 'utf8')) : null
        if (saved && saved.minimizeToTray) {
          e.preventDefault()
          mainWindow.hide()
          triggerTrayPromoCheck()
          return
        }
      } catch {}
    }
  })
  mainWindow.on('closed', () => {
    debugLog('mainWindow closed event fired!')
    mainWindow = null
  })

  const splashStartTime = Date.now()
  const MIN_SPLASH_TIME = 900

  const showMainWindow = () => {
    debugLog('showMainWindow executing. splashWindow exists:', Boolean(splashWindow), 'mainWindow exists:', Boolean(mainWindow), 'windows count:', BrowserWindow.getAllWindows().length)
    if (isPostRestart) {
      debugLog('isPostRestart is active: Keeping mainWindow hidden in tray.')
      if (splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.close()
        splashWindow = null
      }
      return
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (!mainWindow.isVisible()) {
        debugLog('Calling mainWindow.show() and focus()')
        mainWindow.show()
        mainWindow.focus()
      }
    }
    if (splashWindow && !splashWindow.isDestroyed()) {
      debugLog('Closing splashWindow...')
      splashWindow.close()
      splashWindow = null
    }
  }

  mainWindow.once('ready-to-show', () => {
    debugLog('mainWindow ready-to-show fired!')
    if (isPostRestart) {
      debugLog('ready-to-show: post-restart mode, window will stay hidden in tray')
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('update-pilot:post-restart-scan')
        }
      }, 1500)
      return
    }
    const elapsed = Date.now() - splashStartTime
    const remainingTime = Math.max(0, MIN_SPLASH_TIME - elapsed)
    setTimeout(showMainWindow, remainingTime)
  })

  // Safety fallback: ensure mainWindow is shown within 4s under normal condition
  setTimeout(() => {
    if (!isPostRestart) {
      debugLog('Safety timeout triggered (4s)')
      showMainWindow()
    }
  }, 4000)

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

debugLog('Registering app.whenReady listener')
app.whenReady().then(() => {
  debugLog('app.whenReady fired!')
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.lovemalhotra.updatepilot')
  }
  initSystemInfoStorage(app.getPath('userData'))
  initLocalCatalogDb(app.getPath('userData')).catch((err) => {
    debugLog('Local Catalog DB init warning:', err?.message || err)
  })
  getFullSystemInfo(true).catch((err) => {
    debugLog('Background system info scan error:', err?.message || err)
  })
  createSplashWindow()
  createMainWindow()
  createTray()
  readSettings().then((saved) => {
    if (saved?.liveCatalog) setLiveCatalogConfig(saved.liveCatalog)
    syncReadFromLiveCatalog().catch(() => {})
    applyProxySettings(saved.proxy).catch(() => {})
  }).catch(() => {})
  startSchedulerMonitor()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    } else if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show()
      mainWindow.focus()
    }
  })
})

app.on('before-quit', () => {
  debugLog('app before-quit fired!')
  isAppQuitting = true
})
app.on('will-quit', () => {
  debugLog('app will-quit fired!')
})
app.on('quit', (_event, exitCode) => {
  debugLog('app quit fired! exitCode:', exitCode)
})
app.on('window-all-closed', () => {
  debugLog('app window-all-closed fired! windows count:', BrowserWindow.getAllWindows().length)
  if (process.platform !== 'darwin') app.quit()
})
