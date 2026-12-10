const { execSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { shell } = require('electron')

// Single Source of Truth configuration file
const CONFIG_PATH = path.join(__dirname, '..', 'config', 'brand-config.json')

// Fallback defaults if brand config is unavailable
const DEFAULT_URLS = {
  websiteUrl: 'https://updatepilot.io',
  helpUrl: 'https://updatepilot.io/help',
  updateCheckUrl: 'https://api.github.com/repos/loveonce/UpdatePilot/releases/latest',
  updateDownloadUrl: 'https://github.com/loveonce/UpdatePilot/releases/latest',
  supportEmail: 'support@updatepilot.io',
  privacyPolicyUrl: 'https://updatepilot.io/privacy',
  termsUrl: 'https://updatepilot.io/terms',
  documentationUrl: 'https://updatepilot.io/docs',
}

/**
 * Load default URLs from config/brand-config.json.
 */
function getDefaultUrls() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8')
      const parsed = JSON.parse(raw)
      return {
        websiteUrl: parsed.websiteUrl || DEFAULT_URLS.websiteUrl,
        helpUrl: parsed.helpUrl || DEFAULT_URLS.helpUrl,
        updateCheckUrl: parsed.updateCheckUrl || DEFAULT_URLS.updateCheckUrl,
        updateDownloadUrl: parsed.updateDownloadUrl || DEFAULT_URLS.updateDownloadUrl,
        supportEmail: parsed.supportEmail || DEFAULT_URLS.supportEmail,
        privacyPolicyUrl: parsed.privacyPolicyUrl || DEFAULT_URLS.privacyPolicyUrl,
        termsUrl: parsed.termsUrl || DEFAULT_URLS.termsUrl,
        documentationUrl: parsed.documentationUrl || DEFAULT_URLS.documentationUrl,
      }
    }
  } catch (err) {
    console.warn('[app-urls] Could not read config/brand-config.json, using defaults:', err.message)
  }
  return { ...DEFAULT_URLS }
}

function getRegistrySubKey() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))
      if (parsed.registrySubKey) return parsed.registrySubKey
      if (parsed.appName) return `Software\\${parsed.appName}`
    }
  } catch {}
  return 'Software\\UpdatePilot'
}

/**
 * Query a specific registry value from HKCU\Software\<AppName> or HKLM\Software\<AppName>.
 */
function queryRegistryValue(valueName) {
  const subkey = getRegistrySubKey()
  const hives = [`HKCU\\${subkey}`, `HKLM\\${subkey}`]
  for (const hive of hives) {
    try {
      const cmd = `reg query "${hive}" /v "${valueName}" 2>nul`
      const stdout = execSync(cmd, { encoding: 'utf8', windowsHide: true })
      // Output format: "    ValueName    REG_SZ    https://..."
      const match = stdout.match(new RegExp(`${valueName}\\s+REG_SZ\\s+(.+)`, 'i'))
      if (match && match[1]) {
        const val = match[1].trim()
        if (val) return val
      }
    } catch {
      // Key or value not found in this hive, continue
    }
  }
  return null
}

/**
 * Save a value into HKCU\Software\<AppName> in Windows Registry.
 */
function setRegistryValue(valueName, valueData) {
  const subkey = getRegistrySubKey()
  try {
    const cmd = `reg add "HKCU\\${subkey}" /v "${valueName}" /t REG_SZ /d "${valueData}" /f`
    execSync(cmd, { windowsHide: true, stdio: 'ignore' })
    return true
  } catch (err) {
    console.warn(`[app-urls] Failed to write registry value ${valueName}:`, err.message)
    return false
  }
}

/**
 * Get all application URLs, checking Windows Registry first, then falling back to config/brand-config.json.
 * If registry entries do not exist, they are automatically written to HKCU for persistence.
 */
function isLegacyBrokenUrl(urlStr) {
  return !urlStr || /lovemalhotra\/UpdatePilot/i.test(urlStr)
}

function getAppUrls() {
  const defaults = getDefaultUrls()

  const rawWebsite = queryRegistryValue('WebsiteUrl')
  const rawHelp = queryRegistryValue('HelpUrl')
  const rawCheck = queryRegistryValue('UpdateCheckUrl')
  const rawDownload = queryRegistryValue('UpdateDownloadUrl')

  const websiteUrl = rawWebsite || defaults.websiteUrl
  const helpUrl = rawHelp || defaults.helpUrl
  const updateCheckUrl = isLegacyBrokenUrl(rawCheck) ? defaults.updateCheckUrl : rawCheck
  const updateDownloadUrl = isLegacyBrokenUrl(rawDownload) ? defaults.updateDownloadUrl : rawDownload

  // Ensure registry is seeded or migrated from legacy broken URLs
  if (!rawWebsite) setRegistryValue('WebsiteUrl', websiteUrl)
  if (!rawHelp) setRegistryValue('HelpUrl', helpUrl)
  if (rawCheck !== updateCheckUrl) setRegistryValue('UpdateCheckUrl', updateCheckUrl)
  if (rawDownload !== updateDownloadUrl) setRegistryValue('UpdateDownloadUrl', updateDownloadUrl)

  return {
    websiteUrl,
    helpUrl,
    updateCheckUrl,
    updateDownloadUrl,
    supportEmail: defaults.supportEmail,
    privacyPolicyUrl: defaults.privacyPolicyUrl,
    termsUrl: defaults.termsUrl,
    documentationUrl: defaults.documentationUrl,
  }
}

/**
 * Save updated application URLs to Windows Registry and update config/brand-config.json.
 */
function saveAppUrls(newUrls) {
  const current = getAppUrls()
  const updated = {
    websiteUrl: newUrls.websiteUrl || current.websiteUrl,
    helpUrl: newUrls.helpUrl || current.helpUrl,
    updateCheckUrl: newUrls.updateCheckUrl || current.updateCheckUrl,
    updateDownloadUrl: newUrls.updateDownloadUrl || current.updateDownloadUrl,
  }

  setRegistryValue('WebsiteUrl', updated.websiteUrl)
  setRegistryValue('HelpUrl', updated.helpUrl)
  setRegistryValue('UpdateCheckUrl', updated.updateCheckUrl)
  setRegistryValue('UpdateDownloadUrl', updated.updateDownloadUrl)

  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8')
      const brandData = JSON.parse(raw)
      brandData.websiteUrl = updated.websiteUrl
      brandData.helpUrl = updated.helpUrl
      brandData.updateCheckUrl = updated.updateCheckUrl
      brandData.updateDownloadUrl = updated.updateDownloadUrl
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(brandData, null, 2) + '\n', 'utf8')
    }
  } catch (err) {
    console.warn('[app-urls] Could not write config/brand-config.json:', err.message)
  }

  return { ...current, ...updated }
}

/**
 * Open an application URL by key ('website', 'help', 'check', 'download') or direct web address in the default browser.
 */
async function openAppUrl(keyOrUrl) {
  const urls = getAppUrls()
  let target = keyOrUrl

  if (keyOrUrl === 'website' || keyOrUrl === 'websiteUrl') {
    target = urls.websiteUrl
  } else if (keyOrUrl === 'help' || keyOrUrl === 'helpUrl') {
    target = urls.helpUrl
  } else if (keyOrUrl === 'check' || keyOrUrl === 'updateCheckUrl') {
    target = urls.updateCheckUrl
  } else if (keyOrUrl === 'download' || keyOrUrl === 'updateDownloadUrl') {
    target = urls.updateDownloadUrl
  } else if (keyOrUrl === 'privacy' || keyOrUrl === 'privacyPolicyUrl') {
    target = urls.privacyPolicyUrl
  } else if (keyOrUrl === 'terms' || keyOrUrl === 'termsUrl') {
    target = urls.termsUrl
  } else if (keyOrUrl === 'docs' || keyOrUrl === 'documentationUrl') {
    target = urls.documentationUrl
  }

  if (target && (target.startsWith('http://') || target.startsWith('https://'))) {
    try {
      await shell.openExternal(target)
    } catch (err) {
      console.warn(`[app-urls] Failed to open external URL ${target}:`, err.message)
    }
  }
}

module.exports = {
  getAppUrls,
  saveAppUrls,
  openAppUrl,
}
