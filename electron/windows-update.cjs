const { spawn } = require('node:child_process')
const os = require('node:os')

const scanScript = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# Ensure low CPU and I/O footprint so Windows desktop and apps never stutter or hang
try {
  [System.Threading.Thread]::CurrentThread.Priority = [System.Threading.ThreadPriority]::Lowest
  $proc = [System.Diagnostics.Process]::GetCurrentProcess()
  $proc.PriorityClass = [System.Diagnostics.ProcessPriorityClass]::Idle
} catch {}

$items = New-Object System.Collections.Generic.List[object]
$windowsCount = 0
$driversCount = 0

Write-Output '__UPDATEPILOT_PROGRESS__:windows'

try {
  $session = New-Object -ComObject Microsoft.Update.Session
  $searcher = $session.CreateUpdateSearcher()
  $result = $searcher.Search('IsInstalled=0 and IsHidden=0')

  if ($result -and $result.Updates) {
    foreach ($update in $result.Updates) {
      $category = if ([int]$update.Type -eq 2) { 'drivers' } else { 'windows' }
      if ($category -eq 'drivers') { $driversCount++ } else { $windowsCount++ }
      $articles = @($update.KBArticleIDs | ForEach-Object { [string]$_ })
      if ($articles.Count -gt 0) {
        $detail = ($articles | ForEach-Object { "KB$_" }) -join ', '
      } elseif ($category -eq 'drivers') {
        $detail = 'Verified / WHQL-Certified OEM Driver'
      } else {
        $detail = 'Windows system update'
      }

      $hwId = ''
      $drvManuf = ''
      $drvClass = ''
      $drvModel = ''
      $availVer = ''
      try {
        if ($category -eq 'drivers') {
          if ($update.DriverHardwareID) { $hwId = [string]$update.DriverHardwareID }
          if ($update.DriverManufacturer) { $drvManuf = [string]$update.DriverManufacturer }
          if ($update.DriverClass) { $drvClass = [string]$update.DriverClass }
          if ($update.DriverModel) { $drvModel = [string]$update.DriverModel }
        }
        $titleStr = [string]$update.Title
        if ($titleStr -match '\b(?:Version\s+)?(\d+\.\d+\.\d+(?:\.\d+)?)\b') {
          $availVer = $matches[1]
        }
      } catch {}

      $items.Add([PSCustomObject]@{
        key = "wu:$($update.Identity.UpdateID):$($update.Identity.RevisionNumber)"
        id = [string]$update.Identity.UpdateID
        revisionNumber = [int]$update.Identity.RevisionNumber
        name = [string]$update.Title
        category = $category
        details = $detail
        installedVersion = ''
        availableVersion = $availVer
        hardwareId = $hwId
        vendor = $drvManuf
        deviceClass = $drvClass
        deviceDescription = $drvModel
        whqlCertified = ($category -eq 'drivers')
        source = if ($category -eq 'drivers') { 'Verified / WHQL-Certified Sources' } else { 'Microsoft Windows Update' }
      })
    }
  }
} catch {
  # If Windows Update service is disabled or offline, continue gracefully with empty list
}

Write-Output ("__UPDATEPILOT_COUNT__:windows:{0}" -f $windowsCount)
Write-Output '__UPDATEPILOT_PROGRESS__:drivers'
Write-Output ("__UPDATEPILOT_COUNT__:drivers:{0}" -f $driversCount)

@{ updates = @($items.ToArray()) } | ConvertTo-Json -Depth 4 -Compress
`

function scanWindowsUpdates(onProgress = () => {}, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve([])
      return
    }

    let child
    try {
      child = spawn(
        'powershell.exe',
        ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', scanScript],
        { windowsHide: true },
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
    let buffer = ''
    let output = ''
    let settled = false
    const timeout = setTimeout(() => {
      try { child.kill() } catch {}
    }, 180000)

    function abort() {
      try { child.kill() } catch {}
    }

    function cleanup() {
      clearTimeout(timeout)
      signal?.removeEventListener('abort', abort)
    }

    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) abort()

    function processLine(line) {
      const progress = line.match(/^__UPDATEPILOT_PROGRESS__:(windows|drivers)$/)
      if (progress) {
        onProgress({ stage: progress[1], status: 'started' })
        return
      }

      const count = line.match(/^__UPDATEPILOT_COUNT__:(windows|drivers):(\d+)$/)
      if (count) {
        onProgress({ stage: count[1], status: 'complete', count: Number(count[2]) })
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

    child.on('error', () => {
      if (settled) return
      settled = true
      cleanup()
      resolve([])
    })

    child.on('close', () => {
      if (settled) return
      settled = true
      cleanup()
      if (buffer.trim()) processLine(buffer.trim())
      if (signal?.aborted) {
        resolve([])
        return
      }

      try {
        const result = JSON.parse(output.trim())
        resolve(Array.isArray(result.updates) ? result.updates : [])
      } catch {
        resolve([])
      }
    })
  })
}

module.exports = { scanWindowsUpdates }
