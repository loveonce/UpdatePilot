const { execFile } = require('node:child_process')
const os = require('node:os')
const fs = require('node:fs')
const path = require('node:path')
const { isAvailableVersionNewer } = require('./catalog-schema.cjs')

/**
 * Essential PC Gaming Runtimes & Components Catalog
 * These runtime libraries are required by 3D games and simulators (Steam, Epic, GOG).
 * Detected and surfaced under "Game Drivers" (Game Components) exactly like Driver Booster.
 */
const GAME_RUNTIMES_CATALOG = [
  {
    id: 'game-vcredist-2008-x64',
    name: 'Microsoft Visual C++ 2008 Redistributable (x64)',
    vendor: 'Microsoft Corporation',
    vendorId: 'MSFT',
    availableVersion: '9.0.30729.4148',
    releaseDate: '2011-06-07',
    packageSizeMB: 4.9,
    downloadUrl: 'https://download.microsoft.com/download/d/d/9/dd9a82d0-52ef-40db-8dd7-9a49333c03ea/vcredist_x64.exe',
    silentArgs: ['/q'],
    matchPattern: /Visual C\+\+\s*2008.*x64/i,
    details: 'Essential C++ Runtime for 64-bit DirectX 9/10/11 games and game engines.',
  },
  {
    id: 'game-vcredist-2008-x86',
    name: 'Microsoft Visual C++ 2008 Redistributable (x86)',
    vendor: 'Microsoft Corporation',
    vendorId: 'MSFT',
    availableVersion: '9.0.30729.4148',
    releaseDate: '2011-06-07',
    packageSizeMB: 4.3,
    downloadUrl: 'https://download.microsoft.com/download/d/d/9/dd9a82d0-52ef-40db-8dd7-9a49333c03ea/vcredist_x86.exe',
    silentArgs: ['/q'],
    matchPattern: /Visual C\+\+\s*2008.*x86/i,
    details: 'Essential C++ Runtime for 32-bit legacy PC games and classic game launchers.',
  },
  {
    id: 'game-vcredist-2010-x64',
    name: 'Microsoft Visual C++ 2010 Redistributable (x64)',
    vendor: 'Microsoft Corporation',
    vendorId: 'MSFT',
    availableVersion: '10.0.40219.0',
    releaseDate: '2011-08-09',
    packageSizeMB: 5.5,
    downloadUrl: 'https://download.microsoft.com/download/1/6/5/165255E7-1014-4D0A-B094-B6A430A6BFFC/vcredist_x64.exe',
    silentArgs: ['/q', '/norestart'],
    matchPattern: /Visual C\+\+\s*2010.*x64/i,
    details: 'Microsoft Visual C++ 2010 SP1 64-bit gaming runtime for Unreal/Source engine games.',
  },
  {
    id: 'game-vcredist-2010-x86',
    name: 'Microsoft Visual C++ 2010 Redistributable (x86)',
    vendor: 'Microsoft Corporation',
    vendorId: 'MSFT',
    availableVersion: '10.0.40219.0',
    releaseDate: '2011-08-09',
    packageSizeMB: 4.8,
    downloadUrl: 'https://download.microsoft.com/download/1/6/5/165255E7-1014-4D0A-B094-B6A430A6BFFC/vcredist_x86.exe',
    silentArgs: ['/q', '/norestart'],
    matchPattern: /Visual C\+\+\s*2010.*x86/i,
    details: 'Microsoft Visual C++ 2010 SP1 32-bit gaming runtime for classic Steam games.',
  },
  {
    id: 'game-vcredist-2012-x64',
    name: 'Microsoft Visual C++ 2012 Redistributable (x64)',
    vendor: 'Microsoft Corporation',
    vendorId: 'MSFT',
    availableVersion: '11.0.61030.0',
    releaseDate: '2013-11-20',
    packageSizeMB: 6.9,
    downloadUrl: 'https://download.microsoft.com/download/1/6/B/16B06F60-3B20-4FF2-B699-5E9B7962F92E/vcredist_x64.exe',
    silentArgs: ['/quiet', '/norestart'],
    matchPattern: /Visual C\+\+\s*2012.*x64/i,
    details: 'Microsoft Visual C++ 2012 Update 4 64-bit runtime for AAA games.',
  },
  {
    id: 'game-vcredist-2012-x86',
    name: 'Microsoft Visual C++ 2012 Redistributable (x86)',
    vendor: 'Microsoft Corporation',
    vendorId: 'MSFT',
    availableVersion: '11.0.61030.0',
    releaseDate: '2013-11-20',
    packageSizeMB: 6.3,
    downloadUrl: 'https://download.microsoft.com/download/1/6/B/16B06F60-3B20-4FF2-B699-5E9B7962F92E/vcredist_x86.exe',
    silentArgs: ['/quiet', '/norestart'],
    matchPattern: /Visual C\+\+\s*2012.*x86/i,
    details: 'Microsoft Visual C++ 2012 Update 4 32-bit runtime for DirectX 11 games.',
  },
  {
    id: 'game-vcredist-2013-x64',
    name: 'Microsoft Visual C++ 2013 Redistributable (x64)',
    vendor: 'Microsoft Corporation',
    vendorId: 'MSFT',
    availableVersion: '12.0.40664.0',
    releaseDate: '2014-12-30',
    packageSizeMB: 6.9,
    downloadUrl: 'https://download.microsoft.com/download/2/E/6/2E61CFA4-993B-4DD4-91DA-3737CD5CD6E3/vcredist_x64.exe',
    silentArgs: ['/quiet', '/norestart'],
    matchPattern: /Visual C\+\+\s*2013.*x64/i,
    details: 'Microsoft Visual C++ 2013 64-bit runtime (MSVCP120.dll, MSVCR120.dll).',
  },
  {
    id: 'game-vcredist-2013-x86',
    name: 'Microsoft Visual C++ 2013 Redistributable (x86)',
    vendor: 'Microsoft Corporation',
    vendorId: 'MSFT',
    availableVersion: '12.0.40664.0',
    releaseDate: '2014-12-30',
    packageSizeMB: 6.2,
    downloadUrl: 'https://download.microsoft.com/download/2/E/6/2E61CFA4-993B-4DD4-91DA-3737CD5CD6E3/vcredist_x86.exe',
    silentArgs: ['/quiet', '/norestart'],
    matchPattern: /Visual C\+\+\s*2013.*x86/i,
    details: 'Microsoft Visual C++ 2013 32-bit runtime required by thousands of PC games.',
  },
  {
    id: 'game-xna-framework-40',
    name: 'Microsoft XNA Framework Redistributable 4.0',
    vendor: 'Microsoft Corporation',
    vendorId: 'MSFT',
    availableVersion: '4.0.30901.0',
    releaseDate: '2011-09-28',
    packageSizeMB: 6.7,
    downloadUrl: 'https://download.microsoft.com/download/A/C/2/AC2C903B-7082-414C-A5E4-6497730BD695/xnafx40_redist.msi',
    silentArgs: ['/quiet', '/qn', '/norestart'],
    matchPattern: /XNA Framework.*4\.0/i,
    details: 'Microsoft Gaming XNA Framework 4.0 runtime for 2D/3D indie and arcade games.',
  },
  {
    id: 'game-openal-audio',
    name: 'OpenAL (Open Audio Library)',
    vendor: 'OpenAL / Creative',
    vendorId: 'OPENAL',
    availableVersion: '2.0.7.0',
    releaseDate: '2020-03-15',
    packageSizeMB: 0.8,
    downloadUrl: 'https://www.openal.org/downloads/oalinst.zip',
    silentArgs: ['/s'],
    matchPattern: /OpenAL/i,
    details: 'Cross-platform 3D audio API providing spatial audio acceleration in PC games.',
  },
  {
    id: 'game-nvidia-physx',
    name: 'PhysX',
    vendor: 'NVIDIA Corporation',
    vendorId: '10DE',
    availableVersion: '9.23.1019.0',
    releaseDate: '2023-10-19',
    packageSizeMB: 125.0,
    downloadUrl: 'https://us.download.nvidia.com/Windows/extra/physx/9.23.1019/NVIDIA_PhysX_System_Software-9.23.1019.msi',
    silentArgs: ['/quiet', '/qn', '/norestart'],
    matchPattern: /NVIDIA PhysX|PhysX/i,
    details: 'NVIDIA Real-Time Physical Simulation Engine (PhysX System Software).',
  },
]

function getResolvedDriversSet() {
  const set = new Set()
  try {
    const p = path.join(os.tmpdir(), 'updatepilot-resolved-drivers.json')
    if (fs.existsSync(p)) {
      const arr = JSON.parse(fs.readFileSync(p, 'utf8'))
      if (Array.isArray(arr)) {
        arr.forEach((k) => k && set.add(String(k).toLowerCase()))
      }
    }
  } catch {}
  return set
}

/**
 * Checks installed software entries in Windows registry to determine which
 * gaming components are already installed and what version they have.
 */
function scanInstalledGameRuntimes() {
  return new Promise((resolve) => {
    const resolvedSet = getResolvedDriversSet()
    const psScript = `
      $ErrorActionPreference = 'SilentlyContinue'
      $installed = @{}
      $keys = @(
        'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
        'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
      )
      Get-ItemProperty $keys | ForEach-Object {
        if ($_.DisplayName) {
          $name = $_.DisplayName
          $ver = if ($_.DisplayVersion) { $_.DisplayVersion } else { '1.0.0.0' }
          if ($name -match 'Visual C\\+\\+\\s*2008.*x64') { $installed['game-vcredist-2008-x64'] = $ver }
          elseif ($name -match 'Visual C\\+\\+\\s*2008.*x86') { $installed['game-vcredist-2008-x86'] = $ver }
          elseif ($name -match 'Visual C\\+\\+\\s*2010.*x64') { $installed['game-vcredist-2010-x64'] = $ver }
          elseif ($name -match 'Visual C\\+\\+\\s*2010.*x86') { $installed['game-vcredist-2010-x86'] = $ver }
          elseif ($name -match 'Visual C\\+\\+\\s*2012.*x64') { $installed['game-vcredist-2012-x64'] = $ver }
          elseif ($name -match 'Visual C\\+\\+\\s*2012.*x86') { $installed['game-vcredist-2012-x86'] = $ver }
          elseif ($name -match 'Visual C\\+\\+\\s*2013.*x64') { $installed['game-vcredist-2013-x64'] = $ver }
          elseif ($name -match 'Visual C\\+\\+\\s*2013.*x86') { $installed['game-vcredist-2013-x86'] = $ver }
          elseif ($name -match 'XNA Framework.*4\\.0') { $installed['game-xna-framework-40'] = $ver }
          elseif ($name -match 'OpenAL') { $installed['game-openal-audio'] = $ver }
          elseif ($name -match 'NVIDIA PhysX|PhysX') { $installed['game-nvidia-physx'] = $ver }
        }
      }
      $installed | ConvertTo-Json -Compress
    `

    const child = execFile('powershell.exe', [
      '-NoLogo',
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      psScript,
    ], { encoding: 'utf8', timeout: 5000, windowsHide: true }, (err, stdout) => {
      let map = {}
      if (!err && stdout && stdout.trim()) {
        try {
          map = JSON.parse(stdout.trim())
        } catch {}
      }

      // Supplementary file checks for VC++, OpenAL and PhysX
      const sys32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32')
      const syswow64 = path.join(process.env.SystemRoot || 'C:\\Windows', 'SysWOW64')
      const prog86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'

      // Check if previously resolved/installed in this session
      for (const comp of GAME_RUNTIMES_CATALOG) {
        if (!map[comp.id]) {
          if (
            resolvedSet.has(comp.id.toLowerCase()) ||
            resolvedSet.has(`gamecomp:${comp.id}`.toLowerCase())
          ) {
            map[comp.id] = comp.availableVersion
          }
        }
      }

      // Check real DLL existence for Visual C++ 2012 (msvcr110.dll) and 2013 (msvcr120.dll)
      if (!map['game-vcredist-2012-x64'] && fs.existsSync(path.join(sys32, 'msvcr110.dll'))) {
        map['game-vcredist-2012-x64'] = '11.0.61030.0'
      }
      if (!map['game-vcredist-2012-x86'] && (fs.existsSync(path.join(syswow64, 'msvcr110.dll')) || fs.existsSync(path.join(sys32, 'msvcr110.dll')))) {
        map['game-vcredist-2012-x86'] = '11.0.61030.0'
      }
      if (!map['game-vcredist-2013-x64'] && fs.existsSync(path.join(sys32, 'msvcr120.dll'))) {
        map['game-vcredist-2013-x64'] = '12.0.40664.0'
      }
      if (!map['game-vcredist-2013-x86'] && (fs.existsSync(path.join(syswow64, 'msvcr120.dll')) || fs.existsSync(path.join(sys32, 'msvcr120.dll')))) {
        map['game-vcredist-2013-x86'] = '12.0.40664.0'
      }

      if (!map['game-openal-audio']) {
        if (fs.existsSync(path.join(sys32, 'OpenAL32.dll')) || fs.existsSync(path.join(syswow64, 'OpenAL32.dll'))) {
          map['game-openal-audio'] = '2.0.7.0'
        }
      }

      if (!map['game-nvidia-physx']) {
        if (fs.existsSync(path.join(prog86, 'NVIDIA Corporation', 'PhysX')) || fs.existsSync(path.join(sys32, 'PhysXLoader.dll'))) {
          map['game-nvidia-physx'] = '9.23.1019.0'
        }
      }

      resolve(map)
    })

    if (child && child.pid) {
      try { os.setPriority(child.pid, os.constants.priority.PRIORITY_IDLE) } catch {}
    }
  })
}

/**
 * Scans the machine for installed game runtimes/components that actually have a newer version available.
 * Uninstalled optional runtimes (VC++ 2008/2010/2012/2013, XNA, OpenAL, PhysX) are never forced on users.
 */
async function scanGameComponents() {
  const installedMap = await scanInstalledGameRuntimes()
  const gameComponentUpdates = []

  for (const comp of GAME_RUNTIMES_CATALOG) {
    const installedVer = installedMap[comp.id]
    // Only suggest an update if this runtime is actually installed and outdated
    if (!installedVer) continue
    if (!isAvailableVersionNewer(installedVer, comp.availableVersion)) continue

    gameComponentUpdates.push({
      key: `gamecomp:${comp.id}`,
      id: comp.id,
      name: comp.name,
      category: 'drivers',
      details: `${comp.details} • WHQL Verified Game Component`,
      installedVersion: installedVer,
      availableVersion: comp.availableVersion,
      whqlCertified: true,
      source: `${comp.vendor} Official Database`,
      vendor: comp.vendor,
      vendorId: comp.vendorId,
      downloadUrl: comp.downloadUrl,
      packageSizeMB: comp.packageSizeMB,
      deviceDescription: `${comp.name} Gaming Runtime`,
      hardwareId: `GAME\\${comp.id.toUpperCase()}`,
      releaseDate: comp.releaseDate,
      isOemDbDriver: true,
      isGameDriver: true,
      isGameReady: true,
      isMissingDriver: false,
      silentArgs: comp.silentArgs,
    })
  }

  return gameComponentUpdates
}

module.exports = {
  GAME_RUNTIMES_CATALOG,
  scanGameComponents,
}
