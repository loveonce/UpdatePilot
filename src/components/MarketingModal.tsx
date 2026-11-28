import React, { useState, useEffect, useId, useCallback } from 'react'
import {
  X,
  Zap,
  Sparkles,
  ShieldCheck,
  Flame,
  Clock,
  ArrowRight,
  Crown,
  Gamepad2,
  RefreshCw
} from 'lucide-react'
import { brandConfig } from '../brandConfig'
import { getTranslation } from '../i18n/translations'

export interface MarketingModalProps {
  isOpen: boolean
  onClose: () => void
  onEnterKey?: () => void
  language?: string
}

export const MarketingModal: React.FC<MarketingModalProps> = ({ isOpen, onClose, onEnterKey, language = 'en' }) => {
  const t = (k: string) => getTranslation(language, k)
  const checkboxId = useId()
  // Countdown timer: 7 hours, 45 minutes, 30 seconds down-counter
  const [timeLeft, setTimeLeft] = useState<{ hours: number; minutes: number; seconds: number }>({
    hours: 7,
    minutes: 45,
    seconds: 30
  })
  const [suppressDays, setSuppressDays] = useState(false)

  const handleDismiss = useCallback(() => {
    if (suppressDays) {
      try {
        localStorage.setItem('updatepilot_promo_suppress', String(Date.now() + 7 * 86400000))
      } catch {
        // ignore local storage errors
      }
    }
    onClose()
  }, [suppressDays, onClose])

  // Timer interval
  useEffect(() => {
    if (!isOpen) return
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 }
        }
        if (prev.minutes > 0) {
          return { ...prev, minutes: prev.minutes - 1, seconds: 59 }
        }
        if (prev.hours > 0) {
          return { hours: prev.hours - 1, minutes: 59, seconds: 59 }
        }
        return { hours: 0, minutes: 0, seconds: 0 }
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [isOpen])

  // ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleDismiss()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, handleDismiss])

  if (!isOpen) return null

  const marketing = brandConfig.marketing
  const dealUrl = marketing?.dealUrl || 'https://updatepilot.io/pro-deal'

  const handleClaim = () => {
    try {
      localStorage.setItem('updatepilot_promo_suppress', String(Date.now() + 14 * 86400000))
    } catch {
      // ignore
    }
    if (window.updatePilot?.openExternal) {
      void window.updatePilot.openExternal(dealUrl)
    } else {
      window.open(dealUrl, '_blank')
    }
    onClose()
  }

  const formatPad = (num: number) => String(num).padStart(2, '0')

  return (
    <div className="modal-overlay marketing-modal-overlay" onClick={handleDismiss}>
      <div className="marketing-modal-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Glow ambient background effects */}
        <div className="marketing-ambient-glow" />

        {/* Close Button */}
        <button
          type="button"
          className="marketing-close-btn"
          onClick={handleDismiss}
          aria-label="Close offer"
        >
          <X size={16} />
        </button>

        {/* Modal Top Header */}
        <div className="marketing-modal-header">
          <div className="marketing-badge-row">
            <span className="marketing-deal-pill">
              <Flame size={12} className="marketing-flame-icon animate-pulse" />
              <span>{t('market.exclusiveSave') || ('LIMITED TIME EXCLUSIVE • SAVE ' + (marketing?.discountTag || '70%'))}</span>
            </span>
          </div>

          <h2 className="marketing-modal-title">
            {t('market.unlockPro') || (marketing?.offerTitle || `Unlock ${brandConfig.appName} PRO`)}
          </h2>

          <p className="marketing-modal-subtitle">
            {t('market.offerSubtitle') || (marketing?.offerSubtitle || 'Upgrade to Lifetime PRO today to unlock high-speed VIP driver CDN servers, automatic silent updates, and one-click rollback protection.')}
          </p>

          {/* Countdown Clock */}
          <div className="marketing-timer-bar">
            <Clock size={13} className="text-amber" />
            <span className="marketing-timer-label">{t('market.saleEndsIn') || 'Flash Sale Ends In:'}</span>
            <div className="marketing-timer-digits">
              <span className="time-block">{formatPad(timeLeft.hours)}<small>h</small></span>
              <span className="time-sep">:</span>
              <span className="time-block">{formatPad(timeLeft.minutes)}<small>m</small></span>
              <span className="time-sep">:</span>
              <span className="time-block">{formatPad(timeLeft.seconds)}<small>s</small></span>
            </div>
          </div>
        </div>

        {/* Feature Comparison Matrix Grid */}
        <div className="marketing-features-grid">
          <div className="marketing-feature-card">
            <div className="marketing-feat-icon feat-zap">
              <Zap size={16} />
            </div>
            <div className="marketing-feat-text">
              <span className="feat-title">{t('market.feat1Title') || '1-Click Auto Updates'}</span>
              <span className="feat-desc">{t('market.feat1Desc') || 'Scans and applies WHQL drivers & apps silently in background.'}</span>
            </div>
          </div>

          <div className="marketing-feature-card">
            <div className="marketing-feat-icon feat-speed">
              <Sparkles size={16} />
            </div>
            <div className="marketing-feat-text">
              <span className="feat-title">{t('market.feat2Title') || '10x Faster VIP Driver CDN'}</span>
              <span className="feat-desc">{t('market.feat2Desc') || 'Priority multi-stream cloud pipelines with zero bandwidth throttling.'}</span>
            </div>
          </div>

          <div className="marketing-feature-card">
            <div className="marketing-feat-icon feat-game">
              <Gamepad2 size={16} />
            </div>
            <div className="marketing-feat-text">
              <span className="feat-title">{t('market.feat3Title') || 'Game Ready Driver Priority'}</span>
              <span className="feat-desc">{t('market.feat3Desc') || 'Day-1 updates for NVIDIA, AMD, and Intel graphics + game components.'}</span>
            </div>
          </div>

          <div className="marketing-feature-card">
            <div className="marketing-feat-icon feat-shield">
              <ShieldCheck size={16} />
            </div>
            <div className="marketing-feat-text">
              <span className="feat-title">{t('market.feat4Title') || 'Zero-Risk Auto Backup'}</span>
              <span className="feat-desc">{t('market.feat4Desc') || 'Creates Windows system restore checkpoints before every operation.'}</span>
            </div>
          </div>

          <div className="marketing-feature-card">
            <div className="marketing-feat-icon feat-refresh">
              <RefreshCw size={16} />
            </div>
            <div className="marketing-feat-text">
              <span className="feat-title">{t('market.feat5Title') || 'Deep Hardware Cleaner'}</span>
              <span className="feat-desc">{t('market.feat5Desc') || 'Purges disconnected obsolete hardware registry entries safely.'}</span>
            </div>
          </div>

          <div className="marketing-feature-card">
            <div className="marketing-feat-icon feat-crown">
              <Crown size={16} />
            </div>
            <div className="marketing-feat-text">
              <span className="feat-title">{t('market.feat6Title') || '24/7 VIP Priority Support'}</span>
              <span className="feat-desc">{t('market.feat6Desc') || 'Direct technical assistance for hardware and driver incompatibility issues.'}</span>
            </div>
          </div>
        </div>

        {/* Pricing & Checkout Banner */}
        <div className="marketing-pricing-card">
          <div className="pricing-info-col">
            <div className="pricing-tier-label">{t('market.proLifetimePass') || 'PRO LIFETIME PASS (3 PCs)'}</div>
            <div className="pricing-numbers">
              <span className="price-old">{marketing?.regularPrice || '$59.99'}</span>
              <span className="price-new">{marketing?.dealPrice || '$17.99'}</span>
              <span className="price-discount-badge">{marketing?.discountTag || '70% OFF'}</span>
            </div>
            <span className="pricing-microcopy">
              {t('market.pricingMicrocopy') || 'One-time payment • Lifetime updates • 30-day money-back guarantee'}
            </span>
          </div>

          <div className="pricing-cta-col">
            <button
              type="button"
              className="marketing-cta-btn"
              onClick={handleClaim}
            >
              <Crown size={15} />
              <span>{t('market.claimDiscount') || 'Claim Discount Now'}</span>
              <ArrowRight size={15} />
            </button>
            <div className="pricing-security-guarantee">
              <ShieldCheck size={11} className="text-emerald" />
              <span>{t('market.securityGuarantee') || 'Instant Key Delivery • 256-Bit SSL Secure'}</span>
            </div>
            {onEnterKey && (
              <button
                type="button"
                className="marketing-enter-key-link"
                onClick={() => {
                  onClose()
                  onEnterKey()
                }}
              >
                {t('market.haveKey') || 'Already have a license key? Enter Key'}
              </button>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="marketing-modal-footer">
          <label htmlFor={checkboxId} className="marketing-suppress-checkbox">
            <input
              id={checkboxId}
              type="checkbox"
              checked={suppressDays}
              onChange={(e) => setSuppressDays(e.target.checked)}
            />
            <span>{t('market.suppressDays') || "Don't show this offer again for 7 days"}</span>
          </label>

          <button
            type="button"
            className="marketing-dismiss-btn"
            onClick={handleDismiss}
          >
            {t('market.maybeLater') || 'Maybe Later'}
          </button>
        </div>
      </div>
    </div>
  )
}
export default MarketingModal
