# Complete White-Label Setup & Compiler Guide
## किसी भी नए ब्रांड / क्लाइंट के लिए White-Label वर्शन बनाने की पूरी गाइड

यह डॉक्यूमेंट आपको स्टेप-बाय-स्टेप गाइड करता है कि इस सॉफ्टवेयर को किसी भी नए नाम, कंपनी, लोगो, वेबसाइट और डिज़ाइन के साथ एक बिल्कुल नए **White-Label** प्रोडक्ट में कैसे बदलें।

> [!IMPORTANT]
> **कोर सोर्स कोड (`src/`, `electron/`) को बदलने की कोई ज़रूरत नहीं है!**
> हर ब्रांड के लिए बदलने वाली सभी फाइलें, लोगोज़, आइकन्स, Inno Setup स्क्रिप्ट और **1-Click ऑटोमैटिक कंपाइलर** इसी **`white-label/`** फ़ोल्डर में व्यवस्थित हैं।

---

## 📑 विषय सूची (Table of Contents)
1. [White-Label फ़ोल्डर स्ट्रक्चर](#1-white-label-फ़ोल्डर-स्ट्रक्चर)
2. [सिर्फ 3 आसान स्टेप्स में नया White-Label बनाएँ](#2-सिर्फ-3-आसान-स्टेप्स-में-नया-white-label-बनाएँ)
3. [स्टेप 1: ब्रांड कॉन्फ़िग फ़ाइल अपडेट करें (`brand-config.json`)](#3-स्टेप-1-brand-configjson-अपडेट-करें)
4. [स्टेप 2: नया GUID कैसे बनाएँ](#4-स्टेप-2-नया-guid-कैसे-बनाएँ)
5. [स्टेप 3: लोगो और इमेजेस बदलें (`assets/`)](#5-स्टेप-3-लोगो-और-इमेजेस-बदलें)
6. [1-Click कंपाइलर कैसे काम करता है](#6-1-click-कंपाइलर-कैसे-काम-करता-है)
7. [White-Label टेस्टिंग और चेकलिस्ट](#7-चेकलिस्ट-checklist)
8. [अक्सर पूछे जाने वाले सवाल (FAQ & Common Mistakes)](#8-faq--सावधानियाँ)

---

## 1. White-Label फ़ोल्डर स्ट्रक्चर

```
white-label/
├── brand-config.json              <-- [मुख्य] नए ब्रांड का नाम, GUID, कंपनी, लिंक्स
├── brand-config.template.json     <-- नया ब्रांड बनाने के लिए रेडीमेड टेम्पलेट
├── installer.iss                  <-- White-Label Inno Setup इंस्टॉलर स्क्रिप्ट
├── compile-whitelabel.bat         <-- [1-Click] डबल-क्लिक करके पूरा White-Label बिल्ड करें!
├── compile-whitelabel.ps1         <-- PowerShell कंपाइलर स्क्रिप्ट
├── assets/                        <-- [ब्रांड एसेट्स]
│   ├── logo.ico                   <-- Windows App & Setup Icon (256x256 multi-layer)
│   ├── logo.png                   <-- App UI Logo (512x512 transparent PNG)
│   ├── installer-bg.png           <-- Setup Welcome Screen Artwork (800x480)
│   ├── hero-laptop.png            <-- Main Screen 3D Hero Laptop Illustration
│   └── sidebar-wave.png           <-- Sidebar Ambient Wave Graphic
├── output/                        <-- [आउटपुट] फ़ाइनल ब्रांडेड Installer EXE यहाँ मिलेगा!
│   └── .gitkeep
├── scripts/
│   └── build-engine.cjs          <-- ऑटो-सिंक, एसेट कॉपी, बिल्ड और पैकेजिंग इंजन
├── README.md                      <-- फ़ोल्डर ओवरव्यू
└── WHITE_LABEL_SETUP_GUIDE.md     <-- यह मास्टर गाइड
```

---

## 2. सिर्फ 3 आसान स्टेप्स में नया White-Label बनाएँ

```mermaid
flowchart TD
    Step1["1. Edit white-label/brand-config.json\n(Name, GUID, Company, URLs)"] --> Step2["2. Place New Brand Icons in white-label/assets/\n(logo.ico, logo.png, installer-bg.png)"]
    Step2 --> Step3["3. Double-Click compile-whitelabel.bat\n(Automated 1-Click Compiler)"]
    Step3 --> Output["Done! Branded Installer Generated:\nwhite-label/output/YourBrand-1.0.0-Setup.exe"]
```

---

## 3. स्टेप 1: `brand-config.json` अपडेट करें

फ़ाइल लोकेशन: `white-label/brand-config.json`  
(एक रेडीमेड टेम्पलेट `white-label/brand-config.template.json` में भी उपलब्ध है)

### मुख्य फ़ील्ड्स और उनका मतलब:

```json
{
  "appName": "FleetPilot",
  "appSlug": "fleetpilot",
  "appId": "com.fleetpilot.app",
  "version": "1.0.0",
  "guid": "{B74E5A89-32D1-4E88-A630-8D63B519C145}",
  "tagline": "Modern Driver & System Care",
  "description": "Enterprise-grade Windows driver and software maintenance suite.",
  "companyName": "Acme Technologies",
  "author": "Acme Dev Team",
  "copyright": "© 2026 Acme Technologies. All rights reserved.",
  "supportEmail": "support@fleetpilot.com",
  "logoIco": "src/logo.ico",
  "logoPng": "src/logo.png",
  "registrySubKey": "Software\\FleetPilot",
  "websiteUrl": "https://fleetpilot.com",
  "helpUrl": "https://fleetpilot.com/help",
  "privacyPolicyUrl": "https://fleetpilot.com/privacy",
  "termsUrl": "https://fleetpilot.com/terms",
  "documentationUrl": "https://fleetpilot.com/docs",
  "updateCheckUrl": "https://raw.githubusercontent.com/acme/fleetpilot/main/release/manifest.json",
  "updateDownloadUrl": "https://github.com/acme/fleetpilot/releases/latest"
}
```

| फ़ील्ड नाम | उदाहरण | काम |
| :--- | :--- | :--- |
| `appName` | `"FleetPilot"` | ऐप का डिस्प्ले नाम (Title bar, Header, Installer). |
| `appSlug` | `"fleetpilot"` | लोअरकेस सुरक्षित नाम (npm name, executable folder). |
| `appId` | `"com.fleetpilot.app"` | यूनिक पैकेज बंडल ID (Electron Builder). |
| `version` | `"1.0.0"` | ऐप का रिलीज़ वर्शन। |
| `guid` | `"{B74E5A89-...}"` | Windows Registry और इनस्टॉल की पहचान (नीचे स्टेप 2 देखें)। |
| `companyName` | `"Acme Technologies"` | कंपनी / पब्लिशर का नाम। |
| `author` | `"Acme Dev Team"` | फ़ूटर और क्रेडिट्स में दिखने वाला नाम। |
| `registrySubKey` | `"Software\\FleetPilot"` | Windows Registry पाथ `HKCU\Software\...` |
| `websiteUrl` | `"https://..."` | मुख्य वेबसाइट लिंक। |
| `helpUrl` | `"https://.../help"` | हेल्प मेनू और सपोर्ट लिंक। |
| `updateCheckUrl` | `"https://.../manifest.json"` | ऑटोमैटिक अपडेट चेक करने का URL। |

---

## 4. स्टेप 2: नया GUID कैसे बनाएँ

हर नए White-Label प्रोडक्ट के लिए एक **नया GUID** बनाना ज़रूरी है ताकि वह पुराने प्रोडक्ट के साथ Windows रजिस्ट्री में क्लैश न करे।

### तरीका A: PowerShell से (1 सेकंड में)
PowerShell में यह कमांड चलाएँ:
```powershell
[guid]::NewGuid().ToString("B").ToUpper()
```
**आउटपुट:**
```text
{C34F98E2-51A6-45E9-9BC5-D3C8A9772F41}
```
इसे कॉपी करके `white-label/brand-config.json` की `"guid"` में पेस्ट कर दें।

### तरीका B: Inno Setup Compiler से
- Inno Setup खोलें $\rightarrow$ ऊपर मेनू में **Tools** $\rightarrow$ **Generate GUID** (या `Ctrl + Shift + G` दबाएँ)।

---

## 5. स्टेप 3: लोगो और इमेजेस बदलें (`assets/`)

`white-label/assets/` फ़ोल्डर में अपनी नई ब्रांड इमेजेस रखें:

| इमेज का नाम | साइज़ / फॉर्मेट | विवरण |
| :--- | :--- | :--- |
| **`logo.ico`** | `.ico` (256x256 multi-layer) | टास्कबार, इंस्टॉलर और `.exe` का मुख्य आइकन। |
| **`logo.png`** | `.png` (512x512 transparent) | टाइटल बार और About मोडल का लोगो। |
| **`installer-bg.png`** | `.png` (800x480) | Inno Setup इंस्टॉलर की वेलकम स्क्रीन का बैकग्राउंड। |
| **`hero-laptop.png`** | `.png` (ट्रांसपेरेंट बैकग्राउंड) | Overview & Tools पेज का 3D ग्राफिक। |
| **`sidebar-wave.png`** | `.png` (साइबर वेव) | साइडबार का बॉटम वेव ग्राफिक। |

---

## 6. 1-Click कंपाइलर कैसे काम करता है

जब आप `white-label/compile-whitelabel.bat` रन करते हैं:
1. **ऑटो-सिंक**: यह `white-label/assets/` से सभी लोगोज़ को कोर ऐप में इंजेक्ट करता है और `brand-config.json` से `package.json`, `installer.iss`, `index.html` को अपडेट करता है।
2. **फ़्रंटएंड बिल्ड**: `npm run build` रन करके नया ऑप्टिमाइज़्ड कोड बंडल बनाता है।
3. **Electron पैकेजिंग**: `npx electron-builder --dir` रन करके अनपैक्ड `.exe` तैयार करता है।
4. **Inno Setup कम्पाइलेशन**: `ISCC.exe` से ब्रांडेड Windows इंस्टॉलर बनाता है।
5. **आउटपुट डिलीवरी**: तैयार इंस्टॉलर को सीधे **`white-label/output/`** में कॉपी कर देता है।

---

## 7. चेकलिस्ट (Checklist)

नया White-Label रिलीज़ करने से पहले यह चेक कर लें:
- [ ] `white-label/brand-config.json` में नया `appName`, `companyName`, `urls` सेट हैं।
- [ ] नया `guid` जनरेट करके डाला हुआ है।
- [ ] `white-label/assets/logo.ico` और `logo.png` नए लोगो से रिप्लेस हो चुके हैं।
- [ ] कहीं भी किसी पुराने ब्रांड या थर्ड-पार्टी टूल का नाम यूज़र-फेसिंग टेक्स्ट में नहीं दिख रहा है।
- [ ] **`white-label/output/`** में नई `.exe` जनरेट हो गई है।

---

## 8. FAQ & सावधानियाँ

### प्र: क्या मुझे मुख्य ऐप (`src/`, `electron/`) में जाकर कुछ बदलना पड़ेगा?
**उ:** **बिल्कुल नहीं!** मुख्य कोड कॉमन रहेगा। सिर्फ `white-label/` फ़ोल्डर में अपनी ब्रांड फ़ाइलें रखें और `compile-whitelabel.bat` रन करें।

### प्र: क्या `guid` को बार-बार बदलना चाहिए?
**उ:** **नहीं!** एक ब्रांड के लिए एक ही GUID हमेशा रहेगा ताकि भविष्य में जब आप वर्शन 1.1 या 2.0 दें, तो Windows उसी ऐप को अपग्रेड करे। GUID सिर्फ तब नया बनाएँ जब आप बिल्कुल **नया ब्रांड / अलग सॉफ्टवेयर** बना रहे हों।
