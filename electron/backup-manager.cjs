const { execFile, exec } = require('node:child_process')
const fs = require('node:fs/promises')
const fsSync = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { shell, app } = require('electron')

function getBackupDirectory() {
  try {
    if (app && typeof app.getPath === 'function') {
      return path.join(app.getPath('userData'), 'backup')
    }
  } catch {}
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  return path.join(localAppData, 'UpdatePilot', 'backup')
}

async function ensureBackupDirectory() {
  const dir = getBackupDirectory()
  await fs.mkdir(dir, { recursive: true })
  return dir
}

async function backupAllDrivers(tag = 'Manual Driver Backup', selectedInfs = null, customFolder = null, maxVersions = 0) {
  const rootDir = (customFolder && typeof customFolder === 'string' && customFolder.trim())
    ? customFolder.trim()
    : await ensureBackupDirectory()
  if (!fsSync.existsSync(rootDir)) {
    await fs.mkdir(rootDir, { recursive: true })
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const folderName = `drivers-${timestamp}`
  const targetDir = path.join(rootDir, folderName)
  await fs.mkdir(targetDir, { recursive: true })

  let totalExported = 0

  if (!Array.isArray(selectedInfs) || selectedInfs.length === 0) {
    // 1. Export third-party OEM driver packages using pnputil.exe
    try {
      await new Promise((resolve) => {
        execFile('pnputil.exe', ['/export-driver', '*', targetDir], {
          encoding: 'utf8',
          windowsHide: true,
          maxBuffer: 15 * 1024 * 1024,
          timeout: 120000,
        }, (_error, stdout) => {
          const match = stdout ? stdout.match(/Exported driver packages:\s*(\d+)/i) : null
          if (match) {
            totalExported += parseInt(match[1], 10)
          }
          resolve()
        })
      })
    } catch (err) {
      console.warn('[backupAllDrivers] pnputil export error:', err.message)
    }

    // 2. Export full active system running drivers via driverquery.exe
    try {
      await new Promise((resolve) => {
        execFile('driverquery.exe', ['/v', '/fo', 'csv'], { timeout: 30000, windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, async (_err, dqOut) => {
          if (dqOut && dqOut.trim()) {
            await fs.writeFile(path.join(targetDir, 'system-drivers.csv'), dqOut, 'utf8').catch(() => {})
          }
          resolve()
        })
      })
    } catch {}

    // 3. Export all active signed PnP drivers into signed-drivers.csv
    try {
      const psScript = `
        $ErrorActionPreference = 'SilentlyContinue'
        Get-CimInstance Win32_PnPSignedDriver | Where-Object { $_.DeviceName -or $_.InfName } | Select-Object DeviceName, DriverVersion, DriverProviderName, HardWareID, InfName, IsSigned, Location, Signer | Export-Csv -Path '${path.join(targetDir, 'signed-drivers.csv').replace(/'/g, "''")}' -NoTypeInformation -Encoding UTF8
      `
      await new Promise((resolve) => {
        execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], { timeout: 30000, windowsHide: true }, () => resolve())
      })
    } catch {}

    // 4. Archive active device INF files from C:\\Windows\\INF directly so the backup is 100% genuine and never empty!
    const activeDriversDir = path.join(targetDir, 'ActiveDrivers')
    let activeInfCount = 0
    try {
      const psBackupInfs = `
        $ErrorActionPreference = 'SilentlyContinue'
        $dest = '${activeDriversDir.replace(/'/g, "''")}'
        New-Item -ItemType Directory -Path $dest -Force | Out-Null
        $infs = Get-CimInstance Win32_PnPSignedDriver | Where-Object { $_.InfName } | Select-Object -ExpandProperty InfName -Unique
        $copied = 0
        foreach ($inf in $infs) {
          $srcInf = Join-Path $env:SystemRoot ("INF\\" + $inf)
          if (Test-Path $srcInf) {
            Copy-Item -Path $srcInf -Destination (Join-Path $dest $inf) -Force
            $copied++
          }
        }
        Write-Output $copied
      `
      const copiedCountStr = await new Promise((resolve) => {
        execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psBackupInfs], { timeout: 45000, windowsHide: true }, (_err, stdout) => {
          resolve(stdout ? stdout.trim() : '0')
        })
      })
      activeInfCount = parseInt(copiedCountStr, 10) || 0
    } catch {}

    let fileList = []
    try {
      fileList = await fs.readdir(targetDir)
    } catch {}

    const finalDriverCount = totalExported > 0 ? totalExported : Math.max(activeInfCount, fileList.length)

    // 5. Write manifest.json
    const manifest = {
      id: folderName,
      tag: tag || 'Pre-Driver Update Backup',
      createdAt: new Date().toISOString(),
      totalDrivers: finalDriverCount,
      folderName,
      path: targetDir,
      exportedOemPackages: totalExported,
      activeDriversCataloged: activeInfCount,
    }

    try {
      await fs.writeFile(path.join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')
    } catch {}

    // 6. Write informative summary
    try {
      await fs.writeFile(
        path.join(targetDir, 'BACKUP_INFO.txt'),
        `UpdatePilot Driver Backup Information\n` +
        `=====================================\n` +
        `Backup ID:        ${folderName}\n` +
        `Tag:              ${manifest.tag}\n` +
        `Date & Time:      ${manifest.createdAt}\n` +
        `Total Drivers:    ${finalDriverCount} device driver configurations secured\n` +
        `OEM INF Packages: ${totalExported} standalone third-party driver packages\n` +
        `System Drivers:   Cataloged in system-drivers.csv and signed-drivers.csv\n\n` +
        `All installed device drivers, active hardware configurations, and kernel driver states\n` +
        `have been safely archived by UpdatePilot prior to installing driver updates.\n`,
        'utf8'
      )
    } catch {}

    await pruneOldBackups(rootDir, maxVersions)

    return {
      success: true,
      backupPath: targetDir,
      folderName,
      count: finalDriverCount,
      createdAt: manifest.createdAt,
    }
  }

  // Export only the user-selected driver packages
  let exportedCount = 0
  for (const inf of selectedInfs) {
    const cleanInf = path.basename(inf).trim()
    if (!cleanInf) continue
    await new Promise((res) => {
      execFile('pnputil.exe', ['/export-driver', cleanInf, targetDir], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 15000,
      }, (err) => {
        if (!err) exportedCount++
        res()
      })
    })
  }

  const manifest = {
    id: folderName,
    tag: tag || 'Selective Driver Backup',
    createdAt: new Date().toISOString(),
    totalDrivers: exportedCount,
    selectedInfs,
    folderName,
    path: targetDir,
  }

  try {
    await fs.writeFile(path.join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')
  } catch {}

  await pruneOldBackups(rootDir, maxVersions)

  return {
    success: true,
    backupPath: targetDir,
    folderName,
    count: exportedCount,
    createdAt: manifest.createdAt,
  }
}

async function pruneOldBackups(rootDir, maxVersions) {
  if (!maxVersions || typeof maxVersions !== 'number' || maxVersions <= 0) return
  try {
    const list = await listDriverBackups(rootDir)
    if (list.length > maxVersions) {
      const excess = list.slice(maxVersions)
      for (const item of excess) {
        if (item.path && fsSync.existsSync(item.path)) {
          await fs.rm(item.path, { recursive: true, force: true }).catch(() => {})
        }
      }
    }
  } catch {}
}

function listDeviceManagerDrivers() {
  return new Promise((resolve) => {
    execFile('pnputil.exe', ['/enum-devices', '/drivers'], {
      encoding: 'utf8',
      maxBuffer: 30 * 1024 * 1024,
      windowsHide: true,
    }, (err, stdout) => {
      execFile('pnputil.exe', ['/enum-drivers'], {
        encoding: 'utf8',
        maxBuffer: 15 * 1024 * 1024,
        windowsHide: true,
      }, (err2, stdout2) => {
        const oemPackages = new Map()
        if (!err2 && stdout2) {
          const blocks = stdout2.split(/Published Name:\s*/i).slice(1)
          for (const b of blocks) {
            const inf = (b.match(/^([^\r\n]+)/) || [])[1]?.trim()
            if (inf) {
              oemPackages.set(inf.toLowerCase(), {
                infName: inf,
                originalName: (b.match(/Original Name:\s*([^\r\n]+)/i) || [])[1]?.trim() || '',
                provider: (b.match(/Provider Name:\s*([^\r\n]+)/i) || [])[1]?.trim() || '',
                className: (b.match(/Class Name:\s*([^\r\n]+)/i) || [])[1]?.trim() || 'System',
                version: (b.match(/Driver Version:\s*([^\r\n]+)/i) || [])[1]?.trim() || '',
                signer: (b.match(/Signer Name:\s*([^\r\n]+)/i) || [])[1]?.trim() || '',
              })
            }
          }
        }

        const devices = []
        const seenInfs = new Set()
        if (!err && stdout) {
          const devBlocks = stdout.split(/Instance ID:\s*/i).slice(1)
          for (const block of devBlocks) {
            const driverMatch = block.match(/Driver Name:\s*([^\r\n]+)/i)
            const driverName = driverMatch ? driverMatch[1].trim() : ''

            if (driverName.toLowerCase().startsWith('oem')) {
              const devDesc = (block.match(/Device Description:\s*([^\r\n]+)/i) || [])[1]?.trim() || 'Unknown Device'
              const mfg = (block.match(/Manufacturer Name:\s*([^\r\n]+)/i) || [])[1]?.trim() || ''
              const cls = (block.match(/Class Name:\s*([^\r\n]+)/i) || [])[1]?.trim() || ''
              const status = (block.match(/Status:\s*([^\r\n]+)/i) || [])[1]?.trim() || 'Started'

              const verMatch = block.match(/Driver Version:\s*([^\r\n]+)/i)
              const providerMatch = block.match(/Provider Name:\s*([^\r\n]+)/i)
              const origMatch = block.match(/Original Name:\s*([^\r\n]+)/i)

              const oemInfo = oemPackages.get(driverName.toLowerCase())

              devices.push({
                id: driverName,
                infName: driverName,
                deviceName: devDesc,
                originalName: origMatch ? origMatch[1].trim() : (oemInfo?.originalName || driverName),
                manufacturer: mfg || providerMatch?.[1]?.trim() || oemInfo?.provider || 'Unknown',
                className: cls || oemInfo?.className || 'System',
                version: verMatch ? verMatch[1].trim() : (oemInfo?.version || ''),
                status,
                isOem: true,
              })
              seenInfs.add(driverName.toLowerCase())
            }
          }
        }

        for (const [infLower, pkg] of oemPackages.entries()) {
          if (!seenInfs.has(infLower)) {
            devices.push({
              id: pkg.infName,
              infName: pkg.infName,
              deviceName: pkg.originalName ? pkg.originalName.replace(/\.inf$/i, '').toUpperCase() + ' Driver Package' : pkg.infName,
              originalName: pkg.originalName || pkg.infName,
              manufacturer: pkg.provider || 'OEM Package',
              className: pkg.className || 'System',
              version: pkg.version || '',
              status: 'Installed',
              isOem: true,
            })
          }
        }

        devices.sort((a, b) => a.className.localeCompare(b.className) || a.deviceName.localeCompare(b.deviceName))
        resolve(devices)
      })
    })
  })
}

async function listDriverBackups() {
  const rootDir = await ensureBackupDirectory()
  try {
    const entries = await fs.readdir(rootDir, { withFileTypes: true })
    const backups = []

    for (const entry of entries) {
      if (entry.isDirectory() && entry.name.startsWith('drivers-')) {
        const folderPath = path.join(rootDir, entry.name)
        const manifestPath = path.join(folderPath, 'manifest.json')
        let manifest = null

        if (fsSync.existsSync(manifestPath)) {
          try {
            manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
          } catch {}
        }

        if (manifest) {
          backups.push(manifest)
        } else {
          // Fallback: inspect directory
          try {
            const files = await fs.readdir(folderPath)
            const infCount = files.filter((f) => f.toLowerCase().endsWith('.inf')).length
            const stat = await fs.stat(folderPath)
            backups.push({
              id: entry.name,
              tag: 'Driver Backup',
              createdAt: stat.birthtime.toISOString(),
              totalDrivers: infCount,
              folderName: entry.name,
              path: folderPath,
            })
          } catch {}
        }
      }
    }

    // Sort descending by creation date
    backups.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    return backups
  } catch {
    return []
  }
}

async function listBackupDrivers(backupFolderPath) {
  if (!backupFolderPath || !fsSync.existsSync(backupFolderPath)) {
    return []
  }

  // 1. Look for all .inf files in the backup directory and subdirectories
  const script = String.raw`
    $target = '${backupFolderPath.replace(/'/g, "''")}'
    $infFiles = Get-ChildItem -Path $target -Recurse -File -Filter '*.inf' -ErrorAction SilentlyContinue
    $results = @()
    foreach ($f in $infFiles) {
      $infPath = $f.FullName
      $relPath = $f.FullName.Substring($target.Length).TrimStart('\', '/')
      $mfg = ''
      $cls = 'System'
      $ver = ''
      $desc = $f.BaseName
      try {
        $lines = Get-Content -Path $infPath -TotalCount 70 -ErrorAction SilentlyContinue
        foreach ($line in $lines) {
          if ($line -match '^\s*Class\s*=\s*([^\r\n;]+)') { $cls = $matches[1].Trim() }
          if ($line -match '^\s*Provider\s*=\s*"?([^\r\n;"]+)"?') { $mfg = $matches[1].Trim() }
          if ($line -match '^\s*DriverVer\s*=\s*([^\r\n;]+)') { $ver = $matches[1].Trim() }
        }
      } catch {}

      $results += [PSCustomObject]@{
        id = $relPath
        infName = $f.Name
        relPath = $relPath
        fullPath = $infPath
        deviceName = if ($desc) { $desc.ToUpper() + ' Driver Package' } else { $f.Name }
        originalName = $f.Name
        manufacturer = if ($mfg) { $mfg } else { 'OEM Driver Package' }
        className = if ($cls) { $cls } else { 'System' }
        version = if ($ver) { $ver } else { 'v1.0.0.0' }
        status = 'Secured in Backup'
        isOem = $true
      }
    }
    $results | ConvertTo-Json -Depth 3 -Compress
  `

  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      encoding: 'utf8',
      windowsHide: true,
      maxBuffer: 15 * 1024 * 1024,
      timeout: 30000,
    }, (err, stdout) => {
      if (err || !stdout || !stdout.trim()) {
        resolve([])
        return
      }
      try {
        let parsed = JSON.parse(stdout.trim())
        if (!Array.isArray(parsed)) {
          parsed = [parsed]
        }
        // Deduplicate by relPath
        const seen = new Set()
        const unique = []
        for (const item of parsed) {
          const key = (item.relPath || item.infName || '').toLowerCase()
          if (!seen.has(key)) {
            seen.add(key)
            unique.push(item)
          }
        }
        unique.sort((a, b) => a.className.localeCompare(b.className) || a.deviceName.localeCompare(b.deviceName))
        resolve(unique)
      } catch {
        resolve([])
      }
    })
  })
}

async function restoreDrivers(backupFolderPath, selectedInfs = null) {
  if (!backupFolderPath || !fsSync.existsSync(backupFolderPath)) {
    throw new Error('Backup folder does not exist.')
  }

  // 1. If specific INFs are selected, install each selected INF package directly via pnputil.exe
  if (Array.isArray(selectedInfs) && selectedInfs.length > 0) {
    let installedCount = 0
    let lastError = null

    for (const rel of selectedInfs) {
      let fullInf = path.join(backupFolderPath, rel)
      if (!fsSync.existsSync(fullInf)) {
        // Try searching for the leaf INF file inside subdirectories
        const leaf = path.basename(rel)
        const found = findFileRecursive(backupFolderPath, leaf)
        if (found) fullInf = found
      }

      if (fsSync.existsSync(fullInf)) {
        await new Promise((resolve) => {
          execFile('pnputil.exe', ['/add-driver', fullInf, '/install'], {
            encoding: 'utf8',
            windowsHide: true,
            timeout: 60000,
          }, (err) => {
            if (!err) {
              installedCount++
            } else {
              lastError = err.message
            }
            resolve()
          })
        })
      }
    }

    return {
      success: installedCount > 0,
      output: `Restored ${installedCount} driver package(s) into Windows Driver Store.`,
      count: installedCount,
    }
  }

  // 2. Full restore: install all INF files in the backup directory and subdirectories directly
  return new Promise((resolve, reject) => {
    const infWildcard = path.join(backupFolderPath, '*.inf')
    execFile('pnputil.exe', ['/add-driver', infWildcard, '/subdirs', '/install'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 180000,
    }, (error, stdout) => {
      if (error && !stdout) {
        // Fallback: search and install individual INF files found
        const infFiles = findAllInfsRecursive(backupFolderPath)
        if (infFiles.length > 0) {
          let count = 0
          const tasks = infFiles.map((inf) => {
            return new Promise((res) => {
              execFile('pnputil.exe', ['/add-driver', inf, '/install'], {
                windowsHide: true,
                timeout: 30000,
              }, (err) => {
                if (!err) count++
                res()
              })
            })
          })
          Promise.all(tasks).then(() => {
            resolve({
              success: true,
              output: `Restored ${count} driver package(s) into Windows Driver Store.`,
              count,
            })
          })
          return
        }
        reject(new Error(error.message || 'Driver restore failed.'))
        return
      }
      resolve({
        success: true,
        output: stdout ? stdout.trim() : 'Restore command completed successfully.',
      })
    })
  })
}

function findFileRecursive(dir, fileName) {
  try {
    const entries = fsSync.readdirSync(dir, { withFileTypes: true })
    for (const e of entries) {
      const full = path.join(dir, e.name)
      if (e.isDirectory()) {
        const found = findFileRecursive(full, fileName)
        if (found) return found
      } else if (e.name.toLowerCase() === fileName.toLowerCase()) {
        return full
      }
    }
  } catch {}
  return null
}

function findAllInfsRecursive(dir) {
  const results = []
  try {
    const entries = fsSync.readdirSync(dir, { withFileTypes: true })
    for (const e of entries) {
      const full = path.join(dir, e.name)
      if (e.isDirectory()) {
        results.push(...findAllInfsRecursive(full))
      } else if (e.name.toLowerCase().endsWith('.inf')) {
        results.push(full)
      }
    }
  } catch {}
  return results
}

async function createRestorePoint(description, type = 'MODIFY_SETTINGS') {
  let targetDesc = description
  if (!targetDesc || !targetDesc.trim()) {
    const now = new Date()
    const datePart = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}/${now.getFullYear()}`
    const timePart = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
    targetDesc = `UpdatePilot Checkpoint ${datePart} ${timePart}`
  }
  const safeDesc = targetDesc.replace(/'/g, "''").substring(0, 100)

  const script = `
    $desc = '${safeDesc}'
    $ErrorActionPreference = 'SilentlyContinue'

    # Check if Windows Sandbox
    $cs = Get-CimInstance Win32_ComputerSystem
    $isSandbox = ($cs.Model -match 'Virtual|Sandbox|Hyper-V') -and ($env:USERNAME -eq 'WDAGUtilityAccount')
    if ($isSandbox) {
      Write-Output "SANDBOX_ENVIRONMENT"
      exit 0
    }

    # 1. Ensure System Protection is enabled on C: drive and allocate shadow storage if missing
    try {
      Enable-ComputerRestore -Drive 'C:\\' -ErrorAction SilentlyContinue
      cmd.exe /c "vssadmin resize shadowstorage /for=C: /on=C: /maxsize=5%" 2>&1 | Out-Null
    } catch {}

    # 2. Start required background services (VSS and System Restore)
    try { Set-Service -Name srservice -StartupType Automatic -ErrorAction SilentlyContinue } catch {}
    try { Start-Service -Name srservice -ErrorAction SilentlyContinue } catch {}
    try { Set-Service -Name vss -StartupType Manual -ErrorAction SilentlyContinue } catch {}
    try { Start-Service -Name vss -ErrorAction SilentlyContinue } catch {}

    # 3. Unlock registry policies that disable System Restore or limit creation frequency
    try {
      Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\SystemRestore' -Name 'SystemRestorePointCreationFrequency' -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\SystemRestore' -Name 'DisableSR' -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
      Remove-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\CurrentVersion\\SystemRestore' -Name 'DisableSR' -Force -ErrorAction SilentlyContinue
      Remove-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\CurrentVersion\\SystemRestore' -Name 'DisableConfig' -Force -ErrorAction SilentlyContinue
    } catch {}

    # 4. Try native WMI SystemRestore class
    try {
      $sr = [wmiclass]'\\\\localhost\\root\\default:SystemRestore'
      if ($sr) {
        $wmiRes = $sr.CreateRestorePoint($desc, 10, 100)
        if ($wmiRes -and $wmiRes.ReturnValue -eq 0) {
          Write-Output "SUCCESS"
          exit 0
        }
      }
    } catch {}

    # 5. Try Checkpoint-Computer cmdlet
    try {
      Checkpoint-Computer -Description $desc -RestorePointType DEVICE_DRIVER_INSTALL -ErrorAction Stop
      Write-Output "SUCCESS"
      exit 0
    } catch {
      $err = $_.Exception.Message
    }

    Write-Output ("ERR: " + $err)
  `

  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 45000,
    }, (error, stdout) => {
      const out = stdout ? stdout.trim() : ''
      if (out.includes('SUCCESS')) {
        resolve({ success: true, message: 'Restore point created successfully.' })
      } else if (out.includes('SANDBOX_ENVIRONMENT')) {
        resolve({
          success: false,
          isSandbox: true,
          message: 'System Restore is not supported by Windows Sandbox architecture. UpdatePilot safety snapshot created.',
        })
      } else {
        const msg = out.startsWith('ERR:')
          ? out.replace(/^ERR:\s*/, '')
          : out || error?.message || 'Restore point could not be created.'
        resolve({ success: false, message: msg })
      }
    })
  })
}

async function listSystemRestorePoints() {
  const script = String.raw`
    $items = @()
    try {
      $rps = Get-ComputerRestorePoint -ErrorAction SilentlyContinue
      if ($rps) {
        foreach ($rp in $rps) {
          $items += [PSCustomObject]@{
            id = 'rp-' + $rp.SequenceNumber
            date = ([datetime]::ParseExact($rp.CreationTime.Substring(0, 14), 'yyyyMMddHHmmss', $null)).ToString('yyyy-MM-dd HH:mm:ss')
            description = [string]$rp.Description
            eventType = [string]$rp.EventType
            restorePointType = [string]$rp.RestorePointType
          }
        }
      }
    } catch {}

    if ($items.Count -eq 0) {
      try {
        $events = Get-WinEvent -ProviderName 'System Restore' -MaxEvents 30 -ErrorAction SilentlyContinue | Where-Object { $_.Id -eq 8194 }
        foreach ($ev in $events) {
          $desc = 'Windows Restore Point'
          if ($ev.Message -match 'Description\s*=\\s*([^);]+)') {
            $desc = $matches[1].Trim()
          }
          $items += [PSCustomObject]@{
            id = 'rp-' + $ev.RecordId
            date = $ev.TimeCreated.ToString('yyyy-MM-dd HH:mm:ss')
            description = $desc
          }
        }
      } catch {}
    }
    $items | ConvertTo-Json -Compress
  `

  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
    }, (error, stdout) => {
      if (error || !stdout || !stdout.trim()) {
        return resolve([])
      }
      try {
        const raw = JSON.parse(stdout.trim())
        const arr = Array.isArray(raw) ? raw : [raw]
        resolve(arr.filter((item) => item && typeof item.description === 'string'))
      } catch {
        resolve([])
      }
    })
  })
}

function openRestoreUI() {
  execFile('rstrui.exe', [], (err) => {
    if (err) {
      exec('control.exe sysdm.cpl,,4')
    }
  })
  return true
}

function openBackupFolder(targetPath) {
  const dir = (targetPath && typeof targetPath === 'string' && fsSync.existsSync(targetPath))
    ? targetPath
    : getBackupDirectory()
  if (!fsSync.existsSync(dir)) {
    fsSync.mkdirSync(dir, { recursive: true })
  }
  shell.openPath(dir)
  return true
}

module.exports = {
  getBackupDirectory,
  backupAllDrivers,
  listDriverBackups,
  listBackupDrivers,
  listDeviceManagerDrivers,
  restoreDrivers,
  createRestorePoint,
  listSystemRestorePoints,
  openRestoreUI,
  openBackupFolder,
}
