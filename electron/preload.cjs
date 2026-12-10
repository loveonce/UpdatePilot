const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('updatePilot', {
  getWindowState: () => ipcRenderer.invoke('update-pilot:window-state'),
  onWindowStateChanged: (callback) => {
    const listener = (_event, state) => callback(state)
    ipcRenderer.on('update-pilot:window-state-changed', listener)
    return () => ipcRenderer.removeListener('update-pilot:window-state-changed', listener)
  },
  minimizeWindow: () => ipcRenderer.invoke('update-pilot:minimize-window'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('update-pilot:toggle-maximize-window'),
  closeWindow: () => ipcRenderer.invoke('update-pilot:close-window'),
  getSettings: () => ipcRenderer.invoke('update-pilot:get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('update-pilot:save-settings', settings),
  getLastScan: () => ipcRenderer.invoke('update-pilot:get-last-scan'),
  exportBackup: () => ipcRenderer.invoke('update-pilot:export-backup'),
  restoreBackup: () => ipcRenderer.invoke('update-pilot:restore-backup'),
  backupDrivers: (tag, selectedInfs) => ipcRenderer.invoke('update-pilot:backup-drivers', tag, selectedInfs),
  listDeviceDrivers: () => ipcRenderer.invoke('update-pilot:list-device-drivers'),
  listDriverBackups: () => ipcRenderer.invoke('update-pilot:list-driver-backups'),
  listBackupDrivers: (backupPath) => ipcRenderer.invoke('update-pilot:list-backup-drivers', backupPath),
  restoreDriverBackup: (backupPath, selectedInfs) => ipcRenderer.invoke('update-pilot:restore-driver-backup', backupPath, selectedInfs),
  createRestorePoint: (description) => ipcRenderer.invoke('update-pilot:create-restore-point', description),
  listRestorePoints: () => ipcRenderer.invoke('update-pilot:list-restore-points'),
  openRestoreUI: () => ipcRenderer.invoke('update-pilot:open-restore-ui'),
  openBackupFolder: (customPath) => ipcRenderer.invoke('update-pilot:open-backup-folder', customPath),
  selectDirectory: (defaultPath) => ipcRenderer.invoke('update-pilot:select-directory', defaultPath),
  scanAvailableUpdates: (categories, options) => ipcRenderer.invoke('update-pilot:scan-available-updates', categories, options),
  getCatalogStats: () => ipcRenderer.invoke('update-pilot:get-catalog-stats'),
  syncLiveCatalog: () => ipcRenderer.invoke('update-pilot:sync-live-catalog'),
  clearLearnedCatalog: () => ipcRenderer.invoke('update-pilot:clear-learned-catalog'),
  cancelScan: () => ipcRenderer.invoke('update-pilot:cancel-scan'),
  getSystemSpecs: () => ipcRenderer.invoke('update-pilot:get-system-specs'),
  onSystemSpecsUpdated: (callback) => {
    const listener = (_event, data) => callback(data)
    ipcRenderer.on('update-pilot:system-specs-updated', listener)
    return () => ipcRenderer.removeListener('update-pilot:system-specs-updated', listener)
  },
  getFullSystemInfo: (forceRefresh) => ipcRenderer.invoke('update-pilot:get-full-system-info', forceRefresh),
  exportSystemInfo: () => ipcRenderer.invoke('update-pilot:export-system-info'),
  getToolsOverview: () => ipcRenderer.invoke('update-pilot:get-tools-overview'),
  fixNoSound: () => ipcRenderer.invoke('update-pilot:fix-no-sound'),
  fixDeviceError: (instanceId) => ipcRenderer.invoke('update-pilot:fix-device-error', instanceId),
  cleanInvalidData: () => ipcRenderer.invoke('update-pilot:clean-invalid-data'),
  fixNetwork: () => ipcRenderer.invoke('update-pilot:fix-network'),
  fixResolution: () => ipcRenderer.invoke('update-pilot:fix-resolution'),
  fixGameDlls: () => ipcRenderer.invoke('update-pilot:fix-game-dlls'),
  exportOfflineProfile: () => ipcRenderer.invoke('update-pilot:export-offline-profile'),
  browseOfflineInfoFile: () => ipcRenderer.invoke('update-pilot:offline-browse-info-file'),
  browseOfflinePackageSave: () => ipcRenderer.invoke('update-pilot:offline-browse-package-save'),
  downloadOfflinePackage: (destinationPath, options) => ipcRenderer.invoke('update-pilot:offline-download-package', destinationPath, options),
  browseOfflinePackage: () => ipcRenderer.invoke('update-pilot:offline-browse-package'),
  openPathFolder: (targetPath) => ipcRenderer.invoke('update-pilot:open-path-folder', targetPath),
  scanToolModule: (toolKey) => ipcRenderer.invoke('update-pilot:scan-tool-module', toolKey),
  fixToolModule: (toolKey, selectedIds) => ipcRenderer.invoke('update-pilot:fix-tool-module', toolKey, selectedIds),
  notifyIfMinimized: (payload) => ipcRenderer.invoke('update-pilot:notify-minimized', payload),
  showScanToast: (payload) => ipcRenderer.invoke('update-pilot:show-scan-toast', payload),
  showPromoTray: (payload) => ipcRenderer.invoke('update-pilot:show-promo-tray', payload),
  closePromoTray: () => ipcRenderer.send('update-pilot:promo-close'),
  onOpenMarketingModal: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('update-pilot:open-marketing-modal', listener)
    return () => ipcRenderer.removeListener('update-pilot:open-marketing-modal', listener)
  },
  onCheckTrayPromo: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('update-pilot:check-tray-promo', listener)
    return () => ipcRenderer.removeListener('update-pilot:check-tray-promo', listener)
  },
  onNavigateScreen: (callback) => {
    const listener = (_event, data) => callback(data)
    ipcRenderer.on('update-pilot:navigate-screen', listener)
    return () => ipcRenderer.removeListener('update-pilot:navigate-screen', listener)
  },
  installSelectedUpdates: (keys) => ipcRenderer.invoke('update-pilot:install-selected', keys),
  cancelInstall: () => ipcRenderer.invoke('update-pilot:cancel-install'),
  openUpdateLog: (customResults) => ipcRenderer.invoke('update-pilot:open-update-log', customResults),
  getUpdateLogs: () => ipcRenderer.invoke('update-pilot:get-update-logs'),
  openLogFile: (filePath) => ipcRenderer.invoke('update-pilot:open-log-file', filePath),
  restartSystem: () => ipcRenderer.invoke('update-pilot:restart-system'),
  forceForeground: () => ipcRenderer.invoke('update-pilot:force-foreground'),
  onPostRestartScan: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('update-pilot:post-restart-scan', listener)
    return () => ipcRenderer.removeListener('update-pilot:post-restart-scan', listener)
  },
  openExternal: (url) => ipcRenderer.invoke('update-pilot:open-external', url),
  getAppUrls: () => ipcRenderer.invoke('update-pilot:get-app-urls'),
  saveAppUrls: (urls) => ipcRenderer.invoke('update-pilot:save-app-urls', urls),
  openAppUrl: (keyOrUrl) => ipcRenderer.invoke('update-pilot:open-app-url', keyOrUrl),
  getAppVersion: () => ipcRenderer.invoke('update-pilot:get-app-version'),
  checkAppUpdate: (feedUrl) => ipcRenderer.invoke('update-pilot:check-app-update', feedUrl),
  downloadAppUpdate: (downloadUrl) => ipcRenderer.invoke('update-pilot:download-app-update', downloadUrl),
  installAppUpdate: (installerPath, targetVersion) => ipcRenderer.invoke('update-pilot:install-app-update', installerPath, targetVersion),
  onAppUpdateProgress: (callback) => {
    const listener = (_event, progress) => callback(progress)
    ipcRenderer.on('update-pilot:app-update-progress', listener)
    return () => ipcRenderer.removeListener('update-pilot:app-update-progress', listener)
  },
  onInstallProgress: (callback) => {
    const listener = (_event, progress) => callback(progress)
    ipcRenderer.on('update-pilot:install-progress', listener)
    return () => ipcRenderer.removeListener('update-pilot:install-progress', listener)
  },
  onScanProgress: (callback) => {
    const listener = (_event, progress) => callback(progress)
    ipcRenderer.on('update-pilot:scan-progress', listener)
    return () => ipcRenderer.removeListener('update-pilot:scan-progress', listener)
  },
  onTriggerScan: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('update-pilot:trigger-scan', listener)
    return () => ipcRenderer.removeListener('update-pilot:trigger-scan', listener)
  },
  onTriggerScheduledScan: (callback) => {
    const listener = (_event, options) => callback(options)
    ipcRenderer.on('update-pilot:trigger-scheduled-scan', listener)
    return () => ipcRenderer.removeListener('update-pilot:trigger-scheduled-scan', listener)
  },
})
