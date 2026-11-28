const https = require('node:https')
const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { app } = require('electron')
const { getAppUrls } = require('./app-urls.cjs')

/**
 * Compare two semver-like version strings.
 * Returns:
 *   1 if v1 > v2
 *  -1 if v1 < v2
 *   0 if v1 == v2
 */
function compareVersions(v1, v2) {
  const normalize = (v) => v.replace(/^v/i, '').trim().split('.').map((n) => parseInt(n, 10) || 0)
  const parts1 = normalize(v1 || '0.0.0')
  const parts2 = normalize(v2 || '0.0.0')
  const maxLen = Math.max(parts1.length, parts2.length)

  for (let i = 0; i < maxLen; i++) {
    const num1 = parts1[i] ?? 0
    const num2 = parts2[i] ?? 0
    if (num1 > num2) return 1
    if (num1 < num2) return -1
  }
  return 0
}

/**
 * Fetch a URL with automatic redirect handling (up to 5 hops).
 */
function fetchWithRedirects(targetUrl, options = {}, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    if (maxRedirects < 0) {
      reject(new Error('Too many redirects while checking for updates.'))
      return
    }

    let parsedUrl
    try {
      parsedUrl = new URL(targetUrl)
    } catch {
      reject(new Error(`Invalid update URL: ${targetUrl}`))
      return
    }

    const client = parsedUrl.protocol === 'http:' ? http : https
    const requestOptions = {
      headers: {
        'User-Agent': 'UpdatePilot-AppUpdater/1.0',
        Accept: 'application/json, application/octet-stream, */*',
        ...(options.headers || {}),
      },
      timeout: options.timeout || 20000,
    }

    const req = client.get(parsedUrl, requestOptions, (res) => {
      // Handle HTTP redirects (301, 302, 303, 307, 308)
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        const nextUrl = new URL(res.headers.location, parsedUrl).href
        res.resume() // Discard data
        resolve(fetchWithRedirects(nextUrl, options, maxRedirects - 1))
        return
      }

      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume()
        reject(new Error(`Server returned HTTP status ${res.statusCode}`))
        return
      }

      resolve(res)
    })

    req.on('timeout', () => {
      req.destroy()
      reject(new Error('Update check request timed out.'))
    })

    req.on('error', (err) => {
      reject(err)
    })
  })
}

/**
 * Check for application updates against an update manifest URL or GitHub Releases API.
 *
 * Supported formats:
 * 1. UpdatePilot Manifest JSON:
 *    { "version": "0.2.0", "releaseDate": "...", "releaseNotes": "...", "downloadUrl": "..." }
 * 2. GitHub Releases API JSON:
 *    { "tag_name": "v0.2.0", "published_at": "...", "body": "...", "assets": [ { "name": "...exe", "browser_download_url": "..." } ] }
 */
async function checkAppUpdate(feedUrl, currentVersion = app.getVersion()) {
  let targetFeed = feedUrl
  if (!targetFeed || typeof targetFeed !== 'string' || !targetFeed.trim()) {
    try {
      targetFeed = getAppUrls().updateCheckUrl
    } catch {
      // ignore
    }
  }

  if (!targetFeed || typeof targetFeed !== 'string') {
    throw new Error('Please configure a valid update feed URL.')
  }

  const responseStream = await fetchWithRedirects(targetFeed.trim(), {
    headers: { Accept: 'application/json' },
    timeout: 15000,
  })

  let rawData = ''
  responseStream.setEncoding('utf8')
  for await (const chunk of responseStream) {
    rawData += chunk
    if (rawData.length > 2 * 1024 * 1024) {
      throw new Error('Update manifest response exceeded size limit.')
    }
  }

  let data
  try {
    data = JSON.parse(rawData)
  } catch {
    throw new Error('Could not parse update feed response as JSON.')
  }

  // Parse according to schema
  let latestVersion = ''
  let downloadUrl = ''
  let releaseNotes = ''
  let releaseDate = ''
  let sha256 = ''

  // Format 1: UpdatePilot Manifest
  if (data.version && typeof data.version === 'string') {
    latestVersion = data.version.replace(/^v/i, '').trim()
    downloadUrl = data.downloadUrl || data.url || ''
    releaseNotes = data.releaseNotes || data.notes || data.changelog || ''
    releaseDate = data.releaseDate || data.date || ''
    sha256 = data.sha256 || ''
  }
  // Format 2: GitHub Releases API
  else if (data.tag_name && typeof data.tag_name === 'string') {
    latestVersion = data.tag_name.replace(/^v/i, '').trim()
    releaseNotes = data.body || ''
    releaseDate = data.published_at || ''
    if (Array.isArray(data.assets)) {
      const exeAsset = data.assets.find((asset) => asset.name && asset.name.endsWith('.exe'))
      if (exeAsset && exeAsset.browser_download_url) {
        downloadUrl = exeAsset.browser_download_url
      }
    }
  } else {
    throw new Error('Update feed response does not match supported update formats.')
  }

  if (!latestVersion) {
    throw new Error('Version information missing in update feed.')
  }

  const updateAvailable = compareVersions(latestVersion, currentVersion) > 0

  return {
    updateAvailable,
    currentVersion,
    latestVersion,
    releaseDate,
    releaseNotes,
    downloadUrl,
    sha256,
  }
}

/**
 * Download the update installer to a temporary file with progress events.
 */
async function downloadAppUpdate(downloadUrl, onProgress = () => {}) {
  if (!downloadUrl || typeof downloadUrl !== 'string') {
    throw new Error('Valid download URL is required.')
  }

  const res = await fetchWithRedirects(downloadUrl.trim(), { timeout: 60000 })
  const totalBytes = parseInt(res.headers['content-length'] || '0', 10)
  let transferredBytes = 0

  const tempDir = (app && typeof app.getPath === 'function' ? app.getPath('temp') : null) || os.tmpdir()
  const tempFilePath = path.join(tempDir, `UpdatePilot-Setup-${Date.now()}.exe`)
  const fileStream = fs.createWriteStream(tempFilePath)

  onProgress({
    status: 'downloading',
    percent: 0,
    transferred: 0,
    total: totalBytes,
  })

  await new Promise((resolve, reject) => {
    res.on('data', (chunk) => {
      transferredBytes += chunk.length
      fileStream.write(chunk)
      const percent = totalBytes > 0 ? Math.min(100, Math.round((transferredBytes / totalBytes) * 100)) : 0
      onProgress({
        status: 'downloading',
        percent,
        transferred: transferredBytes,
        total: totalBytes,
      })
    })

    res.on('end', () => {
      fileStream.end()
      onProgress({
        status: 'downloaded',
        percent: 100,
        transferred: transferredBytes,
        total: totalBytes,
        filePath: tempFilePath,
      })
      resolve()
    })

    res.on('error', (err) => {
      fileStream.close()
      fs.rm(tempFilePath, { force: true }, () => {})
      reject(err)
    })

    fileStream.on('error', (err) => {
      fileStream.close()
      fs.rm(tempFilePath, { force: true }, () => {})
      reject(err)
    })
  })

  return {
    success: true,
    filePath: tempFilePath,
    totalBytes: transferredBytes,
  }
}

/**
 * Execute the downloaded installer with a sleek companion toaster popup and cleanly exit the current application instance.
 */
function installAppUpdate(installerPath, targetVersion = '') {
  if (!installerPath || typeof installerPath !== 'string' || !installerPath.endsWith('.exe')) {
    throw new Error('Invalid installer path.')
  }

  if (!fs.existsSync(installerPath)) {
    throw new Error('Installer file not found on disk.')
  }

  const toasterScript = path.join(__dirname, 'installer-toaster.ps1')
  const appExe = process.execPath || app.getPath('exe')

  // If the PowerShell WPF toaster script exists, launch it detached
  if (fs.existsSync(toasterScript)) {
    const psArgs = [
      '-ExecutionPolicy', 'Bypass',
      '-NoProfile',
      '-NonInteractive',
      '-WindowStyle', 'Hidden',
      '-File', toasterScript,
      '-InstallerPath', installerPath,
      '-TargetVersion', targetVersion || 'Latest',
      '-AppExePath', appExe,
    ]

    const child = spawn('powershell.exe', psArgs, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    })

    child.unref()
  } else {
    // Fallback direct silent installer launch
    const silentFlags = installerPath.toLowerCase().includes('inno')
      ? ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART']
      : ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/S']

    const child = spawn(installerPath, silentFlags, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    })

    child.unref()
  }

  // Gracefully quit current app instance so file locks on UpdatePilot.exe are completely released
  setTimeout(() => {
    app.quit()
  }, 350)

  return { success: true }
}

module.exports = {
  compareVersions,
  checkAppUpdate,
  downloadAppUpdate,
  installAppUpdate,
}
