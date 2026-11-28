// Master Internationalization Index for UpdatePilot
// Auto-generated supporting 24 native languages

export interface LanguageOption {
  code: string
  name: string
  nativeName: string
  flag: string
}

export const LANGUAGES: LanguageOption[] = [
  {
    "code": "zh-cn",
    "name": "Chinese (Simplified)",
    "nativeName": "简体中文",
    "flag": "🇨🇳"
  },
  {
    "code": "zh-tw",
    "name": "Chinese (Traditional)",
    "nativeName": "繁體中文",
    "flag": "🇹🇼"
  },
  {
    "code": "da",
    "name": "Danish",
    "nativeName": "Dansk",
    "flag": "🇩🇰"
  },
  {
    "code": "nl",
    "name": "Dutch",
    "nativeName": "Nederlands",
    "flag": "🇳🇱"
  },
  {
    "code": "en",
    "name": "English (US)",
    "nativeName": "English",
    "flag": "🇺🇸"
  },
  {
    "code": "fi",
    "name": "Finnish",
    "nativeName": "Suomi",
    "flag": "🇫🇮"
  },
  {
    "code": "fr",
    "name": "French",
    "nativeName": "Français",
    "flag": "🇫🇷"
  },
  {
    "code": "de",
    "name": "German",
    "nativeName": "Deutsch",
    "flag": "🇩🇪"
  },
  {
    "code": "el",
    "name": "Greek",
    "nativeName": "Ελληνικά",
    "flag": "🇬🇷"
  },
  {
    "code": "it",
    "name": "Italian",
    "nativeName": "Italiano",
    "flag": "🇮🇹"
  },
  {
    "code": "ja",
    "name": "Japanese",
    "nativeName": "日本語",
    "flag": "🇯🇵"
  },
  {
    "code": "ko",
    "name": "Korean",
    "nativeName": "한국어",
    "flag": "🇰🇷"
  },
  {
    "code": "no",
    "name": "Norwegian",
    "nativeName": "Norsk",
    "flag": "🇳🇴"
  },
  {
    "code": "pl",
    "name": "Polish",
    "nativeName": "Polski",
    "flag": "🇵🇱"
  },
  {
    "code": "pt-pt",
    "name": "Portuguese (Portugal)",
    "nativeName": "Português (PT)",
    "flag": "🇵🇹"
  },
  {
    "code": "pt-br",
    "name": "Portuguese (Brazil)",
    "nativeName": "Português (BR)",
    "flag": "🇧🇷"
  },
  {
    "code": "ru",
    "name": "Russian",
    "nativeName": "Русский",
    "flag": "🇷🇺"
  },
  {
    "code": "es",
    "name": "Spanish",
    "nativeName": "Español",
    "flag": "🇪🇸"
  },
  {
    "code": "sv",
    "name": "Swedish",
    "nativeName": "Svenska",
    "flag": "🇸🇪"
  },
  {
    "code": "tr",
    "name": "Turkish",
    "nativeName": "Türkçe",
    "flag": "🇹🇷"
  },
  {
    "code": "hu",
    "name": "Hungarian",
    "nativeName": "Magyar",
    "flag": "🇭🇺"
  },
  {
    "code": "ro",
    "name": "Romanian",
    "nativeName": "Română",
    "flag": "🇷🇴"
  },
  {
    "code": "cs",
    "name": "Czech",
    "nativeName": "Čeština",
    "flag": "🇨🇿"
  },
  {
    "code": "ar",
    "name": "Arabic",
    "nativeName": "العربية",
    "flag": "🇸🇦"
  }
];

export type TranslationKey = string

// Import all 24 modular locale dictionaries
import { en } from './locales/en'
import { de } from './locales/de'
import { es } from './locales/es'
import { fr } from './locales/fr'
import { it } from './locales/it'
import { ja } from './locales/ja'
import { ru } from './locales/ru'
import { hi } from './locales/hi'
import { zh_cn } from './locales/zh-cn'
import { zh_tw } from './locales/zh-tw'
import { pt_pt } from './locales/pt-pt'
import { pt_br } from './locales/pt-br'
import { da } from './locales/da'
import { nl } from './locales/nl'
import { fi } from './locales/fi'
import { el } from './locales/el'
import { ko } from './locales/ko'
import { no } from './locales/no'
import { pl } from './locales/pl'
import { sv } from './locales/sv'
import { tr } from './locales/tr'
import { hu } from './locales/hu'
import { ro } from './locales/ro'
import { cs } from './locales/cs'
import { ar } from './locales/ar'

export const translations: Record<string, Record<string, string>> = {
  'en': en,
  'de': de,
  'es': es,
  'fr': fr,
  'it': it,
  'ja': ja,
  'ru': ru,
  'hi': hi,
  'zh-cn': zh_cn,
  'zh': zh_cn,
  'zh-tw': zh_tw,
  'pt-pt': pt_pt,
  'pt-br': pt_br,
  'pt': pt_br,
  'da': da,
  'nl': nl,
  'fi': fi,
  'el': el,
  'ko': ko,
  'no': no,
  'pl': pl,
  'sv': sv,
  'tr': tr,
  'hu': hu,
  'ro': ro,
  'cs': cs,
  'ar': ar,
}

export function getTranslation(lang: string, key: string): string {
  let l = (lang || 'en').toLowerCase().trim()
  if (l === 'zh') l = 'zh-cn'
  if (l === 'pt') l = 'pt-br'
  const dict = translations[l] || translations.en
  if (dict && dict[key]) return dict[key]
  if (translations.en && translations.en[key]) return translations.en[key]
  if (key === 'settings.title') return 'System Settings'
  return ''
}
