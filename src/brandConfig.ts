// AUTO-GENERATED from config/brand-config.json - DO NOT EDIT DIRECTLY
export const brandConfig = {
  "appName": "UpdatePilot",
  "appSlug": "updatepilot",
  "appId": "com.updatepilot.app",
  "version": "1.0.5",
  "guid": "{9AF3A363-AF0D-4BF1-94A6-6242849119EB}",
  "tagline": "Find. Update. Maintain.",
  "description": "All-in-one high performance Windows driver, system software, and package update suite.",
  "companyName": "Love Malhotra",
  "author": "Love Malhotra",
  "copyright": "© 2026 Love Malhotra. All rights reserved.",
  "supportEmail": "support@updatepilot.io",
  "logoIco": "src/logo.ico",
  "logoPng": "src/logo.png",
  "registrySubKey": "Software\\UpdatePilot",
  "websiteUrl": "https://updatepilot.io",
  "helpUrl": "https://updatepilot.io/help",
  "privacyPolicyUrl": "https://updatepilot.io/privacy",
  "termsUrl": "https://updatepilot.io/terms",
  "documentationUrl": "https://updatepilot.io/docs",
  "updateCheckUrl": "https://raw.githubusercontent.com/lovemalhotra/UpdatePilot/main/release/manifest.json",
  "updateDownloadUrl": "https://github.com/lovemalhotra/UpdatePilot/releases/latest",
  "liveCatalog": {
    "enabled": true,
    "apiUrl": "http://127.0.0.1:4780/v1/catalog",
    "readKey": "up-live-read-v1",
    "writeKey": "up-live-write-v1",
    "permissions": {
      "read": true,
      "write": true
    }
  },
  "marketing": {
    "enabled": true,
    "badgeText": "70% OFF",
    "offerTitle": "Unlock UpdatePilot PRO",
    "offerSubtitle": "Supercharge your PC with high-speed VIP driver CDN servers, automatic silent updates, and one-click rollback protection.",
    "discountTag": "70% OFF",
    "regularPrice": "$59.99",
    "dealPrice": "$17.99",
    "dealUrl": "https://updatepilot.io/pro-deal",
    "showToast": true,
    "toastTitle": "Special Discount Available",
    "toastMessage": "Save 70% today on Lifetime PRO License with VIP CDN downloads."
  }
} as const;

export default brandConfig;
