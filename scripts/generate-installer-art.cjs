delete process.env.ELECTRON_RUN_AS_NODE;
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const projectRoot = path.resolve(__dirname, '..');
const outDir = path.join(projectRoot, 'build');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}
const outPath = path.join(outDir, 'installer-bg.png');

const brandConfigPath = path.join(projectRoot, 'config', 'brand-config.json');
let appVersion = '0.5.1';
try {
  if (fs.existsSync(brandConfigPath)) {
    const brand = JSON.parse(fs.readFileSync(brandConfigPath, 'utf8'));
    if (brand.version) appVersion = brand.version;
  }
} catch {}

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  try {
    const win = new BrowserWindow({
      width: 720,
      height: 480,
      show: false,
      frame: false,
      webPreferences: {
        offscreen: true,
      },
    });

  const htmlContent = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        width: 720px;
        height: 480px;
        background: radial-gradient(circle at 80% 20%, #0e2a3d 0%, #081726 45%, #050b14 100%);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #f1f5f9;
        position: relative;
        overflow: hidden;
      }
      
      /* Subtle Cyberpunk Grid */
      .bg-grid {
        position: absolute;
        inset: 0;
        background-image: 
          linear-gradient(rgba(45, 212, 191, 0.04) 1px, transparent 1px),
          linear-gradient(90deg, rgba(45, 212, 191, 0.04) 1px, transparent 1px);
        background-size: 32px 32px;
        pointer-events: none;
      }

      /* Glowing tech waves */
      .glow-orb {
        position: absolute;
        width: 320px;
        height: 320px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(45, 212, 191, 0.15) 0%, rgba(6, 182, 212, 0.05) 50%, transparent 70%);
        top: -60px;
        right: -40px;
        filter: blur(40px);
        pointer-events: none;
      }

      .glow-orb-2 {
        position: absolute;
        width: 280px;
        height: 280px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(14, 165, 233, 0.12) 0%, transparent 70%);
        bottom: -50px;
        left: -30px;
        filter: blur(35px);
        pointer-events: none;
      }

      .top-decor-bar {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 3px;
        background: linear-gradient(90deg, #2dd4bf 0%, #06b6d4 50%, #3b82f6 100%);
      }

      /* Hero Header */
      .header-container {
        padding: 30px 40px 10px;
        display: flex;
        align-items: center;
        gap: 16px;
      }

      .logo-box {
        width: 52px;
        height: 52px;
        border-radius: 14px;
        background: rgba(13, 24, 41, 0.85);
        border: 1.5px solid rgba(45, 212, 191, 0.4);
        box-shadow: 0 0 20px rgba(45, 212, 191, 0.25);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .logo-icon {
        width: 34px;
        height: 34px;
      }

      .title-group {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .app-title-row {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .app-name {
        font-size: 26px;
        font-weight: 800;
        letter-spacing: -0.5px;
        color: #ffffff;
      }

      .app-name span {
        color: #2dd4bf;
        text-shadow: 0 0 14px rgba(45, 212, 191, 0.5);
      }

      .app-ver-badge {
        font-size: 11px;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 6px;
        background: rgba(45, 212, 191, 0.12);
        border: 1px solid rgba(45, 212, 191, 0.3);
        color: #2dd4bf;
      }

      .app-tagline {
        font-size: 12.5px;
        color: #94a3b8;
        font-weight: 500;
        letter-spacing: 0.2px;
      }

      /* Feature Showcase Row */
      .features-row {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 14px;
        padding: 16px 40px;
      }

      .feature-card {
        background: rgba(15, 23, 42, 0.65);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        backdrop-filter: blur(8px);
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
      }

      .feature-icon-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12.5px;
        font-weight: 700;
        color: #f1f5f9;
      }

      .feature-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #2dd4bf;
        box-shadow: 0 0 8px #2dd4bf;
      }

      .feature-desc {
        font-size: 11px;
        color: #94a3b8;
        line-height: 1.35;
      }

      /* Bottom Brand Info */
      .footer-strip {
        position: absolute;
        bottom: 14px;
        left: 36px;
        display: flex;
        align-items: center;
        font-size: 11px;
        color: #64748b;
        pointer-events: none;
      }

      .windows-badge {
        display: flex;
        align-items: center;
        gap: 6px;
        color: #64748b;
      }
    </style>
  </head>
  <body>
    <div class="top-decor-bar"></div>
    <div class="bg-grid"></div>
    <div class="glow-orb"></div>
    <div class="glow-orb-2"></div>

    <div class="header-container">
      <div class="logo-box">
        <svg class="logo-icon" viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9" stroke="rgba(45, 212, 191, 0.25)" stroke-width="2"></circle>
          <path d="M12 3a9 9 0 0 1 9 9"></path>
          <path d="M21 12a9 9 0 0 1-9 9"></path>
          <polyline points="21 7 21 12 16 12"></polyline>
          <polyline points="3 17 3 12 8 12"></polyline>
        </svg>
      </div>
      <div class="title-group">
        <div class="app-title-row">
          <h1 class="app-name">Update<span>Pilot</span></h1>
          <span class="app-ver-badge">v${appVersion}</span>
        </div>
        <p class="app-tagline">Find. Update. Maintain. • All-in-One Windows Suite</p>
      </div>
    </div>

    <div class="features-row">
      <div class="feature-card">
        <div class="feature-icon-title">
          <span class="feature-dot"></span>
          <span>Third-Party Apps</span>
        </div>
        <p class="feature-desc">Scan and batch upgrade installed desktop packages from verified cloud repositories.</p>
      </div>

      <div class="feature-card">
        <div class="feature-icon-title">
          <span class="feature-dot" style="background: #38bdf8; box-shadow: 0 0 8px #38bdf8;"></span>
          <span>Windows OS &amp; Drivers</span>
        </div>
        <p class="feature-desc">Install essential Windows security updates and official hardware drivers.</p>
      </div>

      <div class="feature-card">
        <div class="feature-icon-title">
          <span class="feature-dot" style="background: #a855f7; box-shadow: 0 0 8px #a855f7;"></span>
          <span>System Hotfix Suite</span>
        </div>
        <p class="feature-desc">1-click automated repairs for audio dropouts, device errors, and network issues.</p>
      </div>
    </div>

    <div class="footer-strip">
      <div class="windows-badge">
        <span>Windows 11 / 10 Ready • 64-bit Architecture • Love Malhotra</span>
      </div>
    </div>
  </body>
  </html>
  `;

  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);
  await new Promise(resolve => setTimeout(resolve, 800));

    const image = await win.webContents.capturePage();
    fs.writeFileSync(outPath, image.toPNG());
    console.log('Successfully generated designer installer background:', outPath, '(', image.toPNG().length, 'bytes)');
  } catch (err) {
    console.warn('Warning: could not regenerate designer installer background:', err?.message || err);
  } finally {
    app.quit();
  }
});
