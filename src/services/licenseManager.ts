import { brandConfig } from '../brandConfig'

export interface LicenseState {
  isPro: boolean
  plan: 'free' | 'pro_annual' | 'pro_lifetime'
  planName: string
  licenseKey?: string
  licensedTo?: string
  activatedAt?: string
  expiresAt?: string
}

const STORAGE_KEY = 'updatepilot_license_data'

// Master demo/test keys for QA & instant activation
const MASTER_TEST_KEYS = [
  'UP26-PRO-LIFE-TIME-2026',
  'UP26-VIP-GOLD-PASS-2026',
  'UPDATEPILOT-PRO-2026',
  'PRO-LIFETIME-VIP-KEY',
]

export function getStoredLicense(): LicenseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as LicenseState
      if (typeof parsed.isPro === 'boolean') {
        return parsed
      }
    }
  } catch {
    // fallback
  }

  return {
    isPro: false,
    plan: 'free',
    planName: 'Free Edition',
    licensedTo: 'Standard User',
    expiresAt: 'Never',
  }
}

export function activateLicenseKey(
  inputKey: string,
  licensedName = 'Valued Customer'
): { success: boolean; message: string; state: LicenseState } {
  const cleanKey = inputKey.trim().toUpperCase()

  if (!cleanKey) {
    return {
      success: false,
      message: 'Please enter a valid license key.',
      state: getStoredLicense(),
    }
  }

  // Check master test keys or standard 4-block key format: XXXX-XXXX-XXXX-XXXX
  const isMasterKey = MASTER_TEST_KEYS.includes(cleanKey)
  const isKeyFormat = /^[A-Z0-9]{4,5}-[A-Z0-9]{4,5}-[A-Z0-9]{4,5}-[A-Z0-9]{4,5}(-[A-Z0-9]{4,5})?$/.test(cleanKey)

  if (isMasterKey || isKeyFormat) {
    const isLifetime = cleanKey.includes('LIFE') || cleanKey.includes('GOLD') || isMasterKey
    const newState: LicenseState = {
      isPro: true,
      plan: isLifetime ? 'pro_lifetime' : 'pro_annual',
      planName: isLifetime ? `${brandConfig.appName} PRO (Lifetime)` : `${brandConfig.appName} PRO (1-Year)`,
      licenseKey: cleanKey,
      licensedTo: licensedName || 'Registered User',
      activatedAt: new Date().toLocaleDateString(),
      expiresAt: isLifetime ? 'Lifetime (No Expiration)' : new Date(Date.now() + 365 * 86400000).toLocaleDateString(),
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newState))
    } catch {
      // ignore
    }

    return {
      success: true,
      message: `Congratulations! ${newState.planName} has been activated successfully.`,
      state: newState,
    }
  }

  return {
    success: false,
    message: 'Invalid license key format. Expected format: UP26-XXXX-XXXX-XXXX',
    state: getStoredLicense(),
  }
}

export function deactivateLicense(): LicenseState {
  const freeState: LicenseState = {
    isPro: false,
    plan: 'free',
    planName: 'Free Edition',
    licensedTo: 'Standard User',
    expiresAt: 'Never',
  }

  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }

  return freeState
}
