/**
 * White-Label Automated Compiler Engine
 * Updates brand configuration, copies brand-specific assets, builds the app,
 * and generates the final branded Inno Setup installer directly into white-label/output/
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const whiteLabelDir = path.resolve(__dirname, '..');
const projectRoot = path.resolve(whiteLabelDir, '..');
const assetsDir = path.join(whiteLabelDir, 'assets');
const outputDir = path.join(whiteLabelDir, 'output');
const brandConfigPath = path.join(whiteLabelDir, 'brand-config.json');

console.log('\n===================================================================');
console.log('       WHITE-LABEL COMPILER & PACKAGING ENGINE');
console.log('===================================================================\n');

// 1. Verify brand-config.json
if (!fs.existsSync(brandConfigPath)) {
  console.error('[ERROR] white-label/brand-config.json not found!');
  console.error('Please create brand-config.json or copy from brand-config.template.json');
  process.exit(1);
}

const brand = JSON.parse(fs.readFileSync(brandConfigPath, 'utf8'));
console.log(`[1/6] Loaded Brand Configuration:`);
console.log(`  -> Product Name:   ${brand.appName}`);
console.log(`  -> Version:        ${brand.version}`);
console.log(`  -> Company/Author: ${brand.companyName || brand.author}`);
console.log(`  -> App GUID:       ${brand.guid}`);
console.log(`  -> Website:        ${brand.websiteUrl}\n`);

// 2. Copy brand assets to project directories
console.log('[2/6] Synchronizing Brand Assets & Configuration...');

// Copy brand-config.json to config/
fs.copyFileSync(brandConfigPath, path.join(projectRoot, 'config', 'brand-config.json'));
console.log('  -> Copied brand-config.json to config/brand-config.json');

// Ensure directories
['public', 'src', 'src/assets', 'build'].forEach((dir) => {
  const full = path.join(projectRoot, dir);
  if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
});

// Copy logo.ico
const icoSrc = path.join(assetsDir, 'logo.ico');
if (fs.existsSync(icoSrc)) {
  fs.copyFileSync(icoSrc, path.join(projectRoot, 'public', 'logo.ico'));
  fs.copyFileSync(icoSrc, path.join(projectRoot, 'src', 'logo.ico'));
  console.log('  -> Synced logo.ico (public & src)');
}

// Copy logo.png
const pngSrc = path.join(assetsDir, 'logo.png');
if (fs.existsSync(pngSrc)) {
  fs.copyFileSync(pngSrc, path.join(projectRoot, 'public', 'logo.png'));
  fs.copyFileSync(pngSrc, path.join(projectRoot, 'src', 'logo.png'));
  console.log('  -> Synced logo.png (public & src)');
}

// Copy installer-bg.png
const bgSrc = path.join(assetsDir, 'installer-bg.png');
if (fs.existsSync(bgSrc)) {
  fs.copyFileSync(bgSrc, path.join(projectRoot, 'build', 'installer-bg.png'));
  console.log('  -> Synced installer-bg.png to build/');
}

// Copy hero-laptop.png
const laptopSrc = path.join(assetsDir, 'hero-laptop.png');
if (fs.existsSync(laptopSrc)) {
  fs.copyFileSync(laptopSrc, path.join(projectRoot, 'src', 'assets', 'hero-laptop.png'));
  console.log('  -> Synced hero-laptop.png to src/assets/');
}

// Copy sidebar-wave.png
const waveSrc = path.join(assetsDir, 'sidebar-wave.png');
if (fs.existsSync(waveSrc)) {
  fs.copyFileSync(waveSrc, path.join(projectRoot, 'src', 'assets', 'sidebar-wave.png'));
  console.log('  -> Synced sidebar-wave.png to src/assets/');
}

// Sync brand config across app files
console.log('\n[3/6] Running Brand Sync Engine (scripts/sync-brand.cjs)...');
execSync('node scripts/sync-brand.cjs', { cwd: projectRoot, stdio: 'inherit' });

// Also synchronize white-label/installer.iss
const wlIssPath = path.join(whiteLabelDir, 'installer.iss');
const rootIssPath = path.join(projectRoot, 'installer.iss');
if (fs.existsSync(rootIssPath)) {
  fs.copyFileSync(rootIssPath, wlIssPath);
}

// 4. Build React Frontend
console.log('\n[4/6] Building Branded Frontend (npm run build)...');
execSync('npm run build', { cwd: projectRoot, stdio: 'inherit' });

// 5. Package Electron App
console.log('\n[5/6] Packaging Electron Unpacked Distribution...');
execSync('npx electron-builder --dir', { cwd: projectRoot, stdio: 'inherit' });

// Re-ensure build/installer-bg.png exists after electron-builder clean
if (fs.existsSync(bgSrc)) {
  const buildDir = path.join(projectRoot, 'build');
  if (!fs.existsSync(buildDir)) fs.mkdirSync(buildDir, { recursive: true });
  fs.copyFileSync(bgSrc, path.join(buildDir, 'installer-bg.png'));
}

// 6. Compile Inno Setup Installer
console.log('\n[6/6] Compiling Branded Inno Setup Installer...');

// Find ISCC.exe
const possibleIsccPaths = [
  path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Inno Setup 7', 'ISCC.exe'),
  'C:\\Program Files\\Inno Setup 7\\ISCC.exe',
  'C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe',
  'C:\\Program Files\\Inno Setup 6\\ISCC.exe'
];

let isccPath = possibleIsccPaths.find((p) => p && fs.existsSync(p));

if (!isccPath) {
  try {
    const isccWhich = execSync('where ISCC.exe', { encoding: 'utf8' }).trim().split('\n')[0].trim();
    if (isccWhich && fs.existsSync(isccWhich)) {
      isccPath = isccWhich;
    }
  } catch {}
}

if (!isccPath) {
  console.error('[ERROR] Inno Setup Compiler (ISCC.exe) not found!');
  console.error('Please install Inno Setup 7 from https://jrsoftware.org/isdl.php');
  process.exit(1);
}

console.log(`Using Inno Setup Compiler: ${isccPath}`);
execSync(`"${isccPath}" "${rootIssPath}"`, { cwd: projectRoot, stdio: 'inherit' });

// Copy resulting installer to white-label/output/
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

const releaseDir = path.join(projectRoot, 'release');
const exeFiles = fs.readdirSync(releaseDir).filter((f) => f.endsWith('.exe'));
const cleanAppName = brand.appName.replace(/[^a-zA-Z0-9_-]/g, '');
const targetExe = exeFiles.find((f) => f.includes(cleanAppName) || f.includes('InnoSetup')) || exeFiles[0];

if (targetExe) {
  const srcExe = path.join(releaseDir, targetExe);
  const destExe = path.join(outputDir, targetExe);
  fs.copyFileSync(srcExe, destExe);
  console.log(`\n -> Copied installer to: ${destExe}`);
}

console.log('\n===================================================================');
console.log('       WHITE-LABEL BUILD COMPLETED SUCCESSFULLY!');
console.log('===================================================================');
console.log(`  Product:        ${brand.appName} v${brand.version}`);
console.log(`  Company:        ${brand.companyName || brand.author}`);
console.log(`  Output Folder:  white-label\\output\\`);
if (targetExe) {
  console.log(`  Installer EXE:  white-label\\output\\${targetExe}`);
}
console.log('===================================================================\n');
