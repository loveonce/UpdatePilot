const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// Ensure all white-label configuration and files are synchronized before compiling
require('./sync-brand.cjs');

const rootDir = path.resolve(__dirname, '..');
const issFile = path.join(rootDir, 'installer.iss');

// Ensure installer designer background graphic is up-to-date with current brand version
const electronBin = path.join(rootDir, 'node_modules', 'electron', 'dist', 'electron.exe');
if (fs.existsSync(electronBin)) {
  console.log('Generating designer installer background artwork...');
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  spawnSync(electronBin, [path.join(rootDir, 'scripts', 'generate-installer-art.cjs')], {
    cwd: rootDir,
    stdio: 'inherit',
    env: cleanEnv,
    timeout: 15000,
  });
}

function findIscc() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const programFiles = process.env['ProgramFiles'] || 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

  const candidatePaths = [
    path.join(localAppData, 'Programs', 'Inno Setup 7', 'ISCC.exe'),
    path.join(localAppData, 'Programs', 'Inno Setup 6', 'ISCC.exe'),
    path.join(programFiles, 'Inno Setup 7', 'ISCC.exe'),
    path.join(programFiles, 'Inno Setup 6', 'ISCC.exe'),
    path.join(programFilesX86, 'Inno Setup 7', 'ISCC.exe'),
    path.join(programFilesX86, 'Inno Setup 6', 'ISCC.exe'),
  ];

  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      return p;
    }
  }

  // Fallback to system PATH
  const whereResult = spawnSync('where', ['iscc'], { encoding: 'utf8' });
  if (whereResult.status === 0 && whereResult.stdout) {
    const firstMatch = whereResult.stdout.trim().split(/\r?\n/)[0];
    if (firstMatch && fs.existsSync(firstMatch)) {
      return firstMatch;
    }
  }

  return null;
}

const isccPath = findIscc();
if (!isccPath) {
  console.error('Error: Inno Setup command-line compiler (ISCC.exe) was not found on this system.');
  process.exit(1);
}

console.log(`Using Inno Setup compiler: ${isccPath}`);
console.log(`Compiling script: ${issFile}`);

// Clean up existing installer binaries in release folder to prevent antivirus file-lock conflicts during compilation
const releaseDir = path.join(rootDir, 'release');
['UpdatePilot-0.5.5-InnoSetup-x64.exe', 'UpdatePilot-Setup.exe'].forEach((f) => {
  const p = path.join(releaseDir, f);
  if (fs.existsSync(p)) {
    try { fs.unlinkSync(p); } catch {}
  }
});

const result = spawnSync(isccPath, [issFile], {
  cwd: rootDir,
  stdio: 'inherit',
});

if (result.status !== 0) {
  console.error(`Inno Setup compilation failed with exit code ${result.status}`);
  process.exit(result.status || 1);
}

// Clean up any builder debug config/yaml in release directory
['builder-debug.yml', 'builder-effective-config.yaml'].forEach((f) => {
  const p = path.join(releaseDir, f);
  if (fs.existsSync(p)) {
    try { fs.unlinkSync(p); } catch {}
  }
});

// Also create convenient alias in release directory: UpdatePilot-Setup.exe
const brand = JSON.parse(fs.readFileSync(path.join(rootDir, 'config', 'brand-config.json'), 'utf8'));
const setupName = `${brand.appName}-${brand.version}-InnoSetup-x64.exe`;
const srcSetup = path.join(releaseDir, setupName);
if (fs.existsSync(srcSetup)) {
  const aliasSetup = path.join(releaseDir, `${brand.appName}-Setup.exe`);
  fs.copyFileSync(srcSetup, aliasSetup);
  console.log(`Created installer alias:\n  -> ${aliasSetup}`);
}

// Remove legacy installer copy named UpdatePilot.exe from release directory to avoid confusing installer with application
const legacyExe = path.join(releaseDir, `${brand.appName}.exe`);
if (fs.existsSync(legacyExe)) {
  try { fs.unlinkSync(legacyExe); } catch {}
}

console.log('Inno Setup build completed successfully.');
