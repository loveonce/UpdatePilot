# White-Label Workspace & 1-Click Compiler

इस फ़ोल्डर में White-Label के लिए ज़रूरी सभी फ़ाइलें, ब्रांड एसेट्स, Inno Setup स्क्रिप्ट और **1-Click ऑटोमैटिक कंपाइलर** रखा गया है।

> [!IMPORTANT]
> **कोर सोर्स कोड को छूने की ज़रूरत नहीं है!**
> हर बार जब आपको एक नया White-Label प्रोडक्ट बनाना हो, तो सिर्फ **इसी फ़ोल्डर** की फ़ाइलें बदलें और **`compile-whitelabel.bat`** रन करें। बाकी सारा काम ऑटोमैटिक हो जाएगा!

---

## 📁 फ़ोल्डर स्ट्रक्चर (Folder Structure)

```
white-label/
├── brand-config.json              <-- [ज़रूरी] हर White-Label का नाम, GUID, कंपनी, लिंक्स
├── brand-config.template.json     <-- नया ब्रांड बनाने के लिए रेडीमेड टेम्पलेट
├── installer.iss                  <-- White-Label Inno Setup इंस्टॉलर स्क्रिप्ट
├── compile-whitelabel.bat         <-- [1-Click] डबल-क्लिक करके पूरा White-Label बिल्ड करें!
├── compile-whitelabel.ps1         <-- PowerShell कंपाइलर स्क्रिप्ट
├── assets/                        <-- [ज़रूरी] ब्रांड इमेजेस और आइकन्स
│   ├── logo.ico                   <-- Windows App & Setup Icon (256x256)
│   ├── logo.png                   <-- App UI Logo (512x512 transparent PNG)
│   ├── installer-bg.png           <-- Setup Welcome Screen Artwork (800x480)
│   ├── hero-laptop.png            <-- Main Screen 3D Hero Laptop Illustration
│   └── sidebar-wave.png           <-- Sidebar Ambient Wave Graphic
├── output/                        <-- [आउटपुट] फ़ाइनल ब्रांडेड Installer EXE यहाँ मिलेगा!
│   └── .gitkeep
├── scripts/
│   └── build-engine.cjs          <-- ऑटो-सिंक, एसेट कॉपी, बिल्ड और पैकेजिंग इंजन
├── README.md                      <-- यह फ़ाइल
└── WHITE_LABEL_SETUP_GUIDE.md     <-- पूरी A-to-Z विस्तृत गाइड
```

---

## 🚀 नया White-Label बनाने का 3-स्टेप प्रोसेस

### 1. `white-label/brand-config.json` में डिटेल्स बदलें
- नया ऐप नाम (`appName`), नया GUID (`guid`), कंपनी (`companyName`), वेबसाइट (`websiteUrl`), आदि लिखें।

### 2. `white-label/assets/` में अपने आइकन्स रखें
- `logo.ico`: आपका नया Windows ऐप आइकन
- `logo.png`: आपका नया पारदर्शी PNG लोगो
- `installer-bg.png`: इंस्टॉलर की वेलकम स्क्रीन का बैकग्राउंड आर्ट

### 3. `compile-whitelabel.bat` पर डबल-क्लिक करें!
- यह स्क्रिप्ट ऑटोमैटिक:
  1. सभी ब्रांड फाइल्स को सिंक करेगी।
  2. फ़्रंटएंड और Electron कोर को बिल्ड करेगी।
  3. Inno Setup से ब्रांडेड सेटअप जनरेट करेगी।
  4. फ़ाइनल रेडी-टू-डिस्ट्रिब्यूट इंस्टॉलर को **`white-label/output/`** में रख देगी!

---

विस्तृत स्टेप्स, नया GUID जनरेट करने का तरीका और चेकलिस्ट के लिए **[WHITE_LABEL_SETUP_GUIDE.md](file:///e:/AI_Technology/My%20Tools/SoftwareUpdater/white-label/WHITE_LABEL_SETUP_GUIDE.md)** देखें।
