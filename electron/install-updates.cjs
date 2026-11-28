const { execFile, spawn } = require('node:child_process')

const windowsInstallScript = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$selected = @(ConvertFrom-Json -InputObject $env:UPDATEPILOT_SELECTED)
Write-Output '__UPDATEPILOT_INSTALL_PHASE__:searching'
$session = New-Object -ComObject Microsoft.Update.Session
$searcher = $session.CreateUpdateSearcher()
$available = $searcher.Search('IsInstalled=0 and IsHidden=0')
$collection = New-Object -ComObject Microsoft.Update.UpdateColl
$matched = New-Object System.Collections.Generic.List[string]
$installKeys = New-Object System.Collections.Generic.List[string]

foreach ($update in $available.Updates) {
  $id = [string]$update.Identity.UpdateID
  $revision = [int]$update.Identity.RevisionNumber
  $selection = $selected | Where-Object { $_.id -eq $id -and [int]$_.revision -eq $revision } | Select-Object -First 1
  if ($null -ne $selection) {
    if (-not $update.EulaAccepted) { $update.AcceptEula() }
    [void]$collection.Add($update)
    $matched.Add([string]$selection.key)
  }
}

if ($collection.Count -ne $selected.Count) {
  throw 'Some selected Windows updates are no longer available. Run a new scan and try again.'
}

Write-Output '__UPDATEPILOT_INSTALL_PHASE__:downloading'
$downloader = $session.CreateUpdateDownloader()
$downloader.Updates = $collection
$download = $downloader.Download()
$installable = New-Object -ComObject Microsoft.Update.UpdateColl
$downloadRows = New-Object System.Collections.Generic.List[object]
$installKeys = New-Object System.Collections.Generic.List[string]
$rebootRequired = $false

for ($index = 0; $index -lt $collection.Count; $index++) {
  $update = $collection.Item($index)
  $key = $matched[$index]
  $downloadRes = $download.GetUpdateResult($index)
  $downloadCode = [int]$downloadRes.ResultCode
  $downloadHResult = [string]$downloadRes.HResult

  if ($downloadCode -eq 2 -or $downloadCode -eq 3 -or $update.IsDownloaded) {
    [void]$installable.Add($update)
    $installKeys.Add($key)
  } else {
    $errHex = if ($downloadHResult) { " (Error 0x{0:X8})" -f [int64]$downloadHResult } else { '' }
    $downloadRows.Add([PSCustomObject]@{
      key = $key
      status = 'failed'
      message = "Windows Update CDN could not deliver driver payload$errHex. Device may be superseded, offline, or superseded by OEM package."
      rebootRequired = $false
    })
  }
}

if ($installable.Count -gt 0) {
  Write-Output '__UPDATEPILOT_INSTALL_PHASE__:installing'
  $installer = $session.CreateUpdateInstaller()
  $installer.Updates = $installable
  $install = $installer.Install()

  for ($index = 0; $index -lt $installable.Count; $index++) {
    $updateResult = $install.GetUpdateResult($index)
    $key = $installKeys[$index]
    $success = ([int]$updateResult.ResultCode -eq 2 -or [int]$updateResult.ResultCode -eq 3)
    $downloadRows.Add([PSCustomObject]@{ key = $key; status = $(if ($success) { 'installed' } else { 'failed' }); message = [string]$updateResult.HResult; rebootRequired = [bool]$updateResult.RebootRequired })
  }
  $rebootRequired = [bool]$install.RebootRequired
}

@{ updates = @($downloadRows.ToArray()); rebootRequired = $rebootRequired } | ConvertTo-Json -Depth 4 -Compress
`

function installWingetUpdate(update, onProgress = () => {}, signal) {
  if (!/^[\w.-]{1,128}$/.test(update.id)) {
    return Promise.reject(new Error('The selected app identifier is invalid.'))
  }

  onProgress({ status: 'item-started', key: update.key, name: update.name, category: update.category })
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve({ key: update.key, name: update.name, category: update.category, status: 'failed', message: 'Installation cancelled by user.', rebootRequired: false })
      return
    }

    execFile(
      'winget.exe',
      [
        'upgrade', '--id', update.id, '--exact', '--silent',
        '--accept-source-agreements', '--accept-package-agreements', '--disable-interactivity',
      ],
      { encoding: 'utf8', windowsHide: true, timeout: 1800000, maxBuffer: 4 * 1024 * 1024, signal },
      (error) => {
        if (error) {
          const isCancelled = signal?.aborted || error.name === 'AbortError' || error.code === 'ABORT_ERR'
          resolve({
            key: update.key,
            name: update.name,
            category: update.category,
            status: 'failed',
            message: isCancelled ? 'Installation cancelled by user.' : error.code === 'ETIMEDOUT' ? 'Installation timed out.' : 'The package manager could not install this update.',
            rebootRequired: Number(error.code) === 3010,
          })
          return
        }
        resolve({ key: update.key, name: update.name, category: update.category, status: 'installed', message: '', rebootRequired: false })
      },
    )
  })
}

function installWindowsUpdates(updates, onProgress = () => {}, signal) {
  const selected = updates.map((update) => {
    const match = update.key.match(/^wu:([0-9a-f-]{36}):(\d+)$/i)
    if (!match || !/^[0-9a-f-]{36}$/i.test(update.id)) {
      throw new Error('A selected Windows update identifier is invalid.')
    }
    return { key: update.key, id: update.id, revision: Number(match[2]) }
  })

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      resolve({
        rebootRequired: false,
        updates: updates.map((item) => ({ ...item, status: 'failed', message: 'Installation cancelled by user.', rebootRequired: false })),
      })
      return
    }

    const child = spawn(
      'powershell.exe',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', windowsInstallScript],
      {
        windowsHide: true,
        env: { ...process.env, UPDATEPILOT_SELECTED: JSON.stringify(selected) },
      },
    )

    if (signal) {
      signal.addEventListener('abort', () => {
        try { child.kill() } catch {}
      }, { once: true })
    }

    let buffer = ''
    let output = ''
    const timeout = setTimeout(() => child.kill(), 1800000)

    function processLine(line) {
      const phase = line.match(/^__UPDATEPILOT_INSTALL_PHASE__:(searching|downloading|installing)$/)
      if (phase) {
        onProgress({ status: 'phase', phase: phase[1], category: 'windows' })
        return
      }
      output += `${line}\n`
    }

    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      buffer += chunk
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop() ?? ''
      lines.forEach(processLine)
    })
    child.on('error', (error) => {
      clearTimeout(timeout)
      if (signal?.aborted) {
        resolve({
          rebootRequired: false,
          updates: updates.map((item) => ({ ...item, status: 'failed', message: 'Installation cancelled by user.', rebootRequired: false })),
        })
        return
      }
      reject(error)
    })
    child.on('close', (code) => {
      clearTimeout(timeout)
      if (signal?.aborted) {
        resolve({
          rebootRequired: false,
          updates: updates.map((item) => ({ ...item, status: 'failed', message: 'Installation cancelled by user.', rebootRequired: false })),
        })
        return
      }
      if (buffer.trim()) processLine(buffer.trim())
      if (code !== 0) {
        reject(new Error(output.trim() || 'Windows Update could not install the selected updates.'))
        return
      }
      try {
        const result = JSON.parse(output.trim())
        const detailsByKey = new Map(updates.map((update) => [update.key, update]))
        resolve({
          rebootRequired: result.rebootRequired,
          updates: result.updates.map((item) => ({ ...detailsByKey.get(item.key), ...item, category: detailsByKey.get(item.key)?.category ?? 'windows' })),
        })
      } catch {
        reject(new Error('Windows Update returned an unreadable install result.'))
      }
    })
  })
}

module.exports = { installWingetUpdate, installWindowsUpdates }
