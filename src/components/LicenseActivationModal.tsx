import React, { useState, useEffect, useId } from 'react'
import {
  X,
  ShieldCheck,
  Key,
  Crown,
  CheckCircle2,
  Zap,
  Check,
  Search,
  Copy,
  Clock,
  RefreshCw,
  Wrench,
  Settings,
  Layers,
  Rocket,
  Gem,
  ChevronRight
} from 'lucide-react'
import { brandConfig } from '../brandConfig'
import { getTranslation } from '../i18n/translations'
import type { LicenseState } from '../services/licenseManager'
import {
  getStoredLicense,
  activateLicenseKey,
  deactivateLicense
} from '../services/licenseManager'
import heroLaptopImg from '../assets/hero-laptop.png'
import logoImg from '../logo.png'

export interface LicenseActivationModalProps {
  isOpen: boolean
  onClose: () => void
  currentLicense?: LicenseState
  onLicenseChange?: (state: LicenseState) => void
  onUpgradePro?: () => void
  language?: string
}

export const LicenseActivationModal: React.FC<LicenseActivationModalProps> = ({
  isOpen,
  onClose,
  currentLicense,
  onLicenseChange,
  onUpgradePro,
  language = 'en'
}) => {
  const t = (k: string) => getTranslation(language, k)
  const licenseInputId = useId()
  const [internalLicense, setInternalLicense] = useState<LicenseState>(getStoredLicense)
  const licenseState = currentLicense || internalLicense
  const [inputKey, setInputKey] = useState('')
  const [copiedKey, setCopiedKey] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // ESC to close
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const marketing = brandConfig.marketing
  const dealUrl = marketing?.dealUrl || 'https://updatepilot.io/pro-deal'
  const demoKey = 'UP26-PRO-LIFE-TIME-2026'

  const handleActivate = () => {
    const res = activateLicenseKey(inputKey)
    if (res.success && res.state) {
      setInternalLicense(res.state)
      setFeedback({ type: 'success', message: res.message })
      setInputKey('')
      if (onLicenseChange) onLicenseChange(res.state)
    } else {
      setFeedback({ type: 'error', message: res.message })
    }
  }

  const handleFillDemoKey = () => {
    setInputKey(demoKey)
    setFeedback(null)
  }

  const handleCopyDemoKey = async () => {
    try {
      await navigator.clipboard.writeText(demoKey)
      setCopiedKey(true)
      setInputKey(demoKey)
      setTimeout(() => setCopiedKey(false), 2000)
    } catch {
      setInputKey(demoKey)
    }
  }

  const handleDeactivate = () => {
    const fresh = deactivateLicense()
    setInternalLicense(fresh)
    setFeedback({ type: 'success', message: 'License deactivated. Reverted to Free Edition.' })
    if (onLicenseChange) onLicenseChange(fresh)
  }

  const handleBuyOnline = () => {
    if (onUpgradePro) {
      onClose()
      onUpgradePro()
    } else {
      if (window.updatePilot?.openExternal) {
        void window.updatePilot.openExternal(dealUrl)
      } else {
        window.open(dealUrl, '_blank')
      }
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className={`license-modal-dialog license-no-scroll-dialog ${!licenseState.isPro ? 'free-mode' : 'pro-mode'}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="license-dialog-title"
      >
        {/* Top Window Bar (Brand Logo + Close Button) */}
        <div className="license-dialog-topbar">
          <div className="license-brand-identity">
            <img src={logoImg} alt="UpdatePilot" className="license-brand-logo" />
            <div className="license-brand-titles">
              <span className="license-brand-name">UpdatePilot</span>
              <span className="license-brand-sub">Find. Update. Maintain.</span>
            </div>
          </div>

          <button
            type="button"
            className="license-modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* IF FREE: 2-COLUMN SALES & ACTIVATION LAYOUT (MATCHING USER SCREENSHOT) */}
        {!licenseState.isPro ? (
          <div className="license-split-layout">
            {/* LEFT COLUMN: Header, Key Input, Features Table */}
            <div className="license-split-left">
              {/* Header: Key Badge + Title & Subtitle */}
              <div className="license-header-block">
                <div className="license-key-badge-icon">
                  <Key size={22} className="text-cyan" />
                </div>
                <div className="license-header-texts">
                  <h2 id="license-dialog-title" className="license-split-title">{t('license.title') || 'License & Upgrade'}</h2>
                  <p className="license-split-subtitle">{t('license.subtitle')}</p>
                </div>
              </div>

              {/* License Key Input Row */}
              <div className="license-input-action-row">
                <div className="license-search-input-wrapper">
                  <Search size={15} className="license-search-icon" />
                  <input
                    id={licenseInputId}
                    type="text"
                    className="license-main-key-input"
                    placeholder={t('license.enterKeyPlaceholder') || "Enter 20-character license key (UP26-XXXX-XXXX-XXXX)"}
                    value={inputKey}
                    onChange={(e) => setInputKey(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleActivate()
                    }}
                    maxLength={25}
                  />
                </div>

                <button
                  type="button"
                  className="license-activate-teal-btn"
                  disabled={!inputKey.trim()}
                  onClick={handleActivate}
                >
                  <CheckCircle2 size={16} />
                  <span>{t('license.activateBtn') || 'Activate'}</span>
                </button>
              </div>

              {/* Demo QA Key Pill with Copy Button */}
              <div className="license-demo-key-row">
                <span className="demo-key-label">{t('license.demoKeyLabel') || 'Demo QA Key:'}</span>
                <button
                  type="button"
                  className="demo-key-tag-chip"
                  onClick={handleFillDemoKey}
                  title="Click to paste demo key"
                >
                  {demoKey}
                </button>
                <button
                  type="button"
                  className="demo-key-copy-btn"
                  onClick={handleCopyDemoKey}
                  title={copiedKey ? 'Copied!' : 'Copy to clipboard'}
                >
                  {copiedKey ? <Check size={13} className="text-emerald" /> : <Copy size={13} />}
                </button>

                {feedback && (
                  <span className={`license-feedback-inline ${feedback.type}`}>
                    {feedback.message}
                  </span>
                )}
              </div>

              {/* Capability Features Table (7 Rows matching screenshot) */}
              <div className="license-features-table-card">
                <div className="features-table-grid">
                  {/* Table Header */}
                  <div className="ft-row ft-header-row">
                    <div className="ft-col-feature">{t('license.features') || 'Features'}</div>
                    <div className="ft-col-free">{t('license.freeEdition') || 'Free Edition'}</div>
                    <div className="ft-col-pro ft-pro-col-wrap">
                      <div className="pro-recommended-badge">{t('license.recommended') || 'Recommended'}</div>
                      <div className="pro-header-label">
                        <Crown size={14} className="text-amber" />
                        <span>{t('license.proEdition') || 'PRO Edition'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Row 1: Full Hardware & App Scanning */}
                  <div className="ft-row">
                    <div className="ft-col-feature">
                      <Settings size={15} className="ft-icon text-cyan" />
                      <div className="ft-texts">
                        <strong>Full Hardware &amp; App Scanning</strong>
                        <span>Detects missing or outdated drivers &amp; software</span>
                      </div>
                    </div>
                    <div className="ft-col-free">
                      <Check size={13} className="ft-check-muted" />
                      <span>Included</span>
                    </div>
                    <div className="ft-col-pro">
                      <Check size={14} className="ft-check-emerald" />
                      <span className="ft-pro-val">Full Speed</span>
                    </div>
                  </div>

                  {/* Row 2: Verified / WHQL-Certified Sources */}
                  <div className="ft-row">
                    <div className="ft-col-feature">
                      <ShieldCheck size={15} className="ft-icon text-cyan" />
                      <div className="ft-texts">
                        <strong>Verified / WHQL-Certified Sources</strong>
                        <span>Ensures safe and compatible driver updates</span>
                      </div>
                    </div>
                    <div className="ft-col-free">Standard</div>
                    <div className="ft-col-pro">
                      <Check size={14} className="ft-check-emerald" />
                      <span className="ft-pro-val">100% WHQL + VIP CDN</span>
                    </div>
                  </div>

                  {/* Row 3: Batch "Update All" (1-Click) */}
                  <div className="ft-row">
                    <div className="ft-col-feature">
                      <Layers size={15} className="ft-icon text-cyan" />
                      <div className="ft-texts">
                        <strong>Batch "Update All" (1-Click)</strong>
                        <span>Update entire system without manual steps</span>
                      </div>
                    </div>
                    <div className="ft-col-free">1-by-1 Manual</div>
                    <div className="ft-col-pro">
                      <Check size={14} className="ft-check-emerald" />
                      <span className="ft-pro-val">Unlimited 1-Click</span>
                    </div>
                  </div>

                  {/* Row 4: VIP Download Acceleration */}
                  <div className="ft-row">
                    <div className="ft-col-feature">
                      <Zap size={15} className="ft-icon text-cyan" />
                      <div className="ft-texts">
                        <strong>VIP Download Acceleration</strong>
                        <span>High-bandwidth driver delivery</span>
                      </div>
                    </div>
                    <div className="ft-col-free">Standard CDN</div>
                    <div className="ft-col-pro">
                      <Check size={14} className="ft-check-emerald" />
                      <span className="ft-pro-val">10x VIP Speed</span>
                    </div>
                  </div>

                  {/* Row 5: Automatic Restore Point Checkpoint */}
                  <div className="ft-row">
                    <div className="ft-col-feature">
                      <Clock size={15} className="ft-icon text-cyan" />
                      <div className="ft-texts">
                        <strong>Automatic Restore Point Checkpoint</strong>
                        <span>Creates safety snapshot before updates</span>
                      </div>
                    </div>
                    <div className="ft-col-free">Manual Only</div>
                    <div className="ft-col-pro">
                      <Check size={14} className="ft-check-emerald" />
                      <span className="ft-pro-val">Automatic</span>
                    </div>
                  </div>

                  {/* Row 6: Silent Background Auto-Patching */}
                  <div className="ft-row">
                    <div className="ft-col-feature">
                      <RefreshCw size={15} className="ft-icon text-cyan" />
                      <div className="ft-texts">
                        <strong>Silent Background Auto-Patching</strong>
                        <span>Keeps critical drivers updated in background</span>
                      </div>
                    </div>
                    <div className="ft-col-free">Scan Only</div>
                    <div className="ft-col-pro">
                      <Check size={14} className="ft-check-emerald" />
                      <span className="ft-pro-val">Auto-Install</span>
                    </div>
                  </div>

                  {/* Row 7: System Hotfix & Driver Cache Cleanup */}
                  <div className="ft-row ft-last-row">
                    <div className="ft-col-feature">
                      <Wrench size={15} className="ft-icon text-cyan" />
                      <div className="ft-texts">
                        <strong>System Hotfix &amp; Driver Cache Cleanup</strong>
                        <span>Resolve Windows audio, network, and registry issues</span>
                      </div>
                    </div>
                    <div className="ft-col-free">Diagnostic</div>
                    <div className="ft-col-pro">
                      <Check size={14} className="ft-check-emerald" />
                      <span className="ft-pro-val">1-Click Automated Repair</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: 3D Laptop, Bullets, 70% OFF Offer Card, Upgrade Button */}
            <div className="license-split-right">
              {/* 3D Laptop Visual */}
              <div className="license-right-laptop-wrap">
                <div className="license-laptop-ambient-glow" />
                <img
                  src={heroLaptopImg}
                  alt="UpdatePilot PRO 3D Visual"
                  className="license-right-laptop-img"
                />
                <div className="license-laptop-shield-badge" title="Verified WHQL & System Protection">
                  <ShieldCheck size={22} className="shield-badge-svg" />
                </div>
              </div>

              {/* Headline */}
              <h3 className="license-right-headline">
                {t('license.upgradeToPro') || 'Upgrade to PRO'}
              </h3>

              {/* 5 Feature Bullets */}
              <div className="license-right-bullets">
                <div className="right-bullet-item">
                  <Rocket size={15} className="right-bullet-icon text-cyan" />
                  <span>{t('license.bullet1') || '10× Faster Driver Downloads'}</span>
                </div>
                <div className="right-bullet-item">
                  <Layers size={15} className="right-bullet-icon text-cyan" />
                  <span>{t('license.bullet2') || 'One-Click All Updates'}</span>
                </div>
                <div className="right-bullet-item">
                  <ShieldCheck size={15} className="right-bullet-icon text-cyan" />
                  <span>{t('license.bullet3') || 'Auto Restore Point (Safety)'}</span>
                </div>
                <div className="right-bullet-item">
                  <RefreshCw size={15} className="right-bullet-icon text-cyan" />
                  <span>{t('license.bullet4') || 'Automatic Background Updates'}</span>
                </div>
                <div className="right-bullet-item">
                  <Gem size={15} className="right-bullet-icon text-cyan" />
                  <span>{t('license.bullet5') || 'Priority Support'}</span>
                </div>
              </div>

              {/* Limited Time Offer Card */}
              <div className="license-right-offer-card">
                <div className="offer-limited-badge">{t('license.limitedTimeOffer') || 'Limited Time Offer'}</div>
                <div className="offer-content-row">
                  <div className="offer-text-block">
                    <span className="offer-up-to">{t('license.upTo') || 'UP TO'}</span>
                    <span className="offer-discount-percent">{t('license.discount70') || '70% OFF'}</span>
                  </div>
                  <Crown size={28} className="offer-crown-icon text-amber" />
                </div>
              </div>

              {/* Large Golden Upgrade Button */}
              <button
                type="button"
                className="license-upgrade-golden-btn"
                onClick={handleBuyOnline}
              >
                <Crown size={17} className="btn-crown-dark" />
                <span>{t('license.upgradeProNow') || 'Upgrade to PRO Now'}</span>
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        ) : (
          /* IF PRO: VIP MEMBER CARD */
          <div className="license-pro-active-view">
            <div className="license-pro-active-header">
              <div className="license-pro-active-icon">
                <ShieldCheck size={28} className="text-emerald" />
              </div>
              <div>
                <h3 className="license-pro-active-title">{t('license.proActiveTitle') || 'PRO License Active & Verified'}</h3>
                <p className="license-pro-active-sub">{t('license.proActiveSub')}</p>
              </div>
            </div>

            <div className="license-pro-details-grid">
              <div className="license-pro-detail-cell">
                <span className="pro-cell-label">{t('license.currentPlan') || 'Current Plan'}</span>
                <span className="pro-cell-value text-emerald">{licenseState.planName}</span>
              </div>
              <div className="pro-detail-cell">
                <span className="pro-cell-label">{t('license.licensedUser') || 'Licensed User'}</span>
                <span className="pro-cell-value">{licenseState.licensedTo || 'Valued Customer'}</span>
              </div>
              <div className="pro-detail-cell">
                <span className="pro-cell-label">{t('license.licenseKey') || 'License Key'}</span>
                <span className="pro-cell-value mono">
                  {licenseState.licenseKey
                    ? licenseState.licenseKey.replace(/(.{4})-(.{4})-(.{4})-(.{4})/, '$1-****-****-$4')
                    : 'UP26-PRO-••••-••••'}
                </span>
              </div>
              <div className="pro-detail-cell">
                <span className="pro-cell-label">{t('license.expiration') || 'Expiration'}</span>
                <span className="pro-cell-value">{licenseState.expiresAt || t('license.lifetimeNever') || 'Lifetime (Never)'}</span>
              </div>
            </div>

            <div className="license-pro-unlocked-grid">
              <div className="pro-unlocked-card">
                <Zap size={18} className="text-amber" />
                <div>
                  <strong>10x VIP Speed Active</strong>
                  <span>High-speed dedicated driver CDN delivery</span>
                </div>
              </div>
              <div className="pro-unlocked-card">
                <Layers size={18} className="text-cyan" />
                <div>
                  <strong>1-Click Bulk Updates</strong>
                  <span>Simultaneous patching for all hardware &amp; software</span>
                </div>
              </div>
              <div className="pro-unlocked-card">
                <ShieldCheck size={18} className="text-emerald" />
                <div>
                  <strong>Automatic Restore Safeguard</strong>
                  <span>System recovery point created before any change</span>
                </div>
              </div>
              <div className="pro-unlocked-card">
                <RefreshCw size={18} className="text-cyan" />
                <div>
                  <strong>Silent Background Updating</strong>
                  <span>Scheduled driver and software auto-maintenance</span>
                </div>
              </div>
            </div>

            <div className="license-pro-footer-bar">
              <div className="license-pro-commercial-tag">
                <CheckCircle2 size={16} className="text-emerald" />
                <span>{t('license.verifiedCommercial') || 'Verified Commercial License • Zero Limitations'}</span>
              </div>
              <button
                type="button"
                className="settings-deactivate-btn"
                onClick={handleDeactivate}
              >
                {t('license.deactivate') || 'Deactivate License'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default LicenseActivationModal
