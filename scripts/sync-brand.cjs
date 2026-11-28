const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const brandConfigPath = path.join(rootDir, 'config', 'brand-config.json');

if (!fs.existsSync(brandConfigPath)) {
  console.error('[sync-brand] Error: config/brand-config.json not found!');
  process.exit(1);
}

const brand = JSON.parse(fs.readFileSync(brandConfigPath, 'utf8'));
console.log(`[sync-brand] Synchronizing white-label configuration for: ${brand.appName} (${brand.companyName})`);

// 1. Sync src/brandConfig.ts for typed, zero-overhead React access
const srcBrandPath = path.join(rootDir, 'src', 'brandConfig.ts');
const brandTsContent = `// AUTO-GENERATED from config/brand-config.json - DO NOT EDIT DIRECTLY
export const brandConfig = ${JSON.stringify(brand, null, 2)} as const;

export default brandConfig;
`;
fs.writeFileSync(srcBrandPath, brandTsContent, 'utf8');
console.log(' -> Generated src/brandConfig.ts');

// 2. Sync package.json
const pkgPath = path.join(rootDir, 'package.json');
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  pkg.name = brand.appSlug || pkg.name;
  pkg.description = brand.description || pkg.description;
  pkg.author = brand.author || brand.companyName || pkg.author;
  pkg.version = brand.version || pkg.version;

  if (pkg.build) {
    pkg.build.appId = brand.appId || pkg.build.appId;
    pkg.build.productName = brand.appName || pkg.build.productName;
    if (pkg.build.win) {
      pkg.build.win.icon = brand.logoIco || pkg.build.win.icon;
    }
  }
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  console.log(' -> Updated package.json');
}

// 3. Sync installer.iss
const issPath = path.join(rootDir, 'installer.iss');
if (fs.existsSync(issPath)) {
  let iss = fs.readFileSync(issPath, 'utf8');

  // Replace defines
  iss = iss.replace(/#define MyAppName ".*?"/g, `#define MyAppName "${brand.appName}"`);
  iss = iss.replace(/#define MyAppVersion ".*?"/g, `#define MyAppVersion "${brand.version}"`);
  iss = iss.replace(/#define MyAppPublisher ".*?"/g, `#define MyAppPublisher "${brand.companyName}"`);
  iss = iss.replace(/#define MyAppExeName ".*?"/g, `#define MyAppExeName "${brand.appName}.exe"`);
  iss = iss.replace(/#define MyWebsiteUrl ".*?"/g, `#define MyWebsiteUrl "${brand.websiteUrl}"`);
  iss = iss.replace(/#define MyHelpUrl ".*?"/g, `#define MyHelpUrl "${brand.helpUrl}"`);
  iss = iss.replace(/#define MyUpdateCheckUrl ".*?"/g, `#define MyUpdateCheckUrl "${brand.updateCheckUrl}"`);
  iss = iss.replace(/#define MyUpdateDownloadUrl ".*?"/g, `#define MyUpdateDownloadUrl "${brand.updateDownloadUrl}"`);

  // Replace Setup parameters
  const cleanGuid = (brand.guid || '').replace(/[{}]/g, '');
  if (cleanGuid) {
    iss = iss.replace(/AppId=\{\{.*?\}\}/g, `AppId={{${cleanGuid}}}`);
  }
  iss = iss.replace(/DefaultDirName=\{autopf\}\\.*/g, `DefaultDirName={autopf}\\${brand.appName}`);
  iss = iss.replace(/DefaultGroupName=.*/g, `DefaultGroupName=${brand.appName}`);
  iss = iss.replace(/OutputBaseFilename=.*/g, `OutputBaseFilename=${brand.appName}-${brand.version}-InnoSetup-x64`);
  if (brand.logoIco) {
    const icoPath = brand.logoIco.replace(/\//g, '\\');
    iss = iss.replace(/SetupIconFile=.*/g, `SetupIconFile=${icoPath}`);
  }
  iss = iss.replace(/UninstallDisplayName=.*/g, `UninstallDisplayName=${brand.appName}`);

  // Replace registry subkeys
  iss = iss.replace(/Subkey: "Software\\.*?"/g, `Subkey: "Software\\${brand.appName}"`);

  fs.writeFileSync(issPath, iss, 'utf8');
  console.log(' -> Updated installer.iss');
}

// 4. Sync index.html
const indexPath = path.join(rootDir, 'index.html');
if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html.replace(/<title>.*?<\/title>/gi, `<title>${brand.appName}</title>`);
  html = html.replace(/<meta name="description" content=".*?" \/>/gi, `<meta name="description" content="${brand.appName}. ${brand.tagline || ''}" />`);
  fs.writeFileSync(indexPath, html, 'utf8');
  console.log(' -> Updated index.html');
}

// 5. Sync release/manifest.json if present
const manifestPath = path.join(rootDir, 'release', 'manifest.json');
if (fs.existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest.name = brand.appName;
    manifest.version = brand.version;
    manifest.downloadUrl = brand.updateDownloadUrl;
    manifest.publisher = brand.companyName;
    manifest.website = brand.websiteUrl;
    manifest.help = brand.helpUrl;
    manifest.fileName = `${brand.appName}-${brand.version}-InnoSetup-x64.exe`;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    console.log(' -> Updated release/manifest.json');
  } catch (err) {
    console.warn(' -> Note: could not update manifest.json:', err.message);
  }
}

console.log('[sync-brand] All files successfully synchronized with brand-config.json.');
