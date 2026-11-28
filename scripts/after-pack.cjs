const fs = require('node:fs')
const path = require('node:path')

exports.default = async function (context) {
  const appOutDir = context.appOutDir

  // 1. Prune unused Chromium locales (keep en-US)
  const localesDir = path.join(appOutDir, 'locales')
  if (fs.existsSync(localesDir)) {
    const files = fs.readdirSync(localesDir)
    let removedCount = 0
    for (const file of files) {
      if (file !== 'en-US.pak') {
        try {
          fs.unlinkSync(path.join(localesDir, file))
          removedCount++
        } catch {
          // ignore
        }
      }
    }
    console.log(`[afterPack] Pruned ${removedCount} unused locale pak files`)
  }

  // 2. Remove large Chromium licenses HTML file (~19.5 MB)
  const licensesFile = path.join(appOutDir, 'LICENSES.chromium.html')
  if (fs.existsSync(licensesFile)) {
    try {
      fs.unlinkSync(licensesFile)
      console.log('[afterPack] Removed LICENSES.chromium.html (~19.5 MB saved)')
    } catch {
      // ignore
    }
  }

  // 3. Remove default_app.asar so Electron correctly identifies app.isPackaged
  const defaultAppAsar = path.join(appOutDir, 'resources', 'default_app.asar')
  if (fs.existsSync(defaultAppAsar)) {
    try {
      fs.unlinkSync(defaultAppAsar)
      console.log('[afterPack] Removed default_app.asar')
    } catch {
      // ignore
    }
  }

  // 4. Prune unused WebGPU DirectX shader compiler binaries (~27.3 MB saved)
  // Standard Electron apps run on Direct3D 11 / ANGLE and do not use WebGPU HLSL compiler
  const unusedGraphicsBinaries = [
    'dxcompiler.dll',          // ~25.7 MB (DirectX Shader Compiler for WebGPU)
    'dxil.dll',                // ~1.5 MB (DirectX Intermediate Language validator)
    'vk_swiftshader.dll',      // ~5.5 MB (Vulkan SwiftShader CPU rasterizer)
    'vk_swiftshader_icd.json', // SwiftShader ICD manifest
    'vulkan-1.dll',            // ~0.9 MB (Vulkan loader)
  ]

  let graphicsPruned = 0
  for (const binName of unusedGraphicsBinaries) {
    const binPath = path.join(appOutDir, binName)
    if (fs.existsSync(binPath)) {
      try {
        fs.unlinkSync(binPath)
        graphicsPruned++
      } catch (err) {
        console.warn(`[afterPack] Could not remove ${binName}:`, err.message)
      }
    }
  }
  if (graphicsPruned > 0) {
    console.log(`[afterPack] Pruned ${graphicsPruned} unused WebGPU/Vulkan binaries (~33.7 MB saved)`)
  }
}
