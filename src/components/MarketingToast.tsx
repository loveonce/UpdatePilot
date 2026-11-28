import React, { useEffect, useState, useRef } from 'react'
import { Crown, X, ArrowRight, Flame } from 'lucide-react'
import { brandConfig } from '../brandConfig'
import { getTranslation } from '../i18n/translations'

export interface MarketingToastProps {
  isOpen: boolean
  onClose: () => void
  onOpenOffer: () => void
  language?: string
}

export const MarketingToast: React.FC<MarketingToastProps> = ({
  isOpen,
  onClose,
  onOpenOffer,
  language = 'en'
}) => {
  const t = (k: string) => getTranslation(language, k)
  const [isHovered, setIsHovered] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!isOpen) return

    // Auto-dismiss after 18 seconds unless hovered
    if (!isHovered) {
      timerRef.current = setTimeout(() => {
        onClose()
      }, 18000)
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [isOpen, isHovered, onClose])

  if (!isOpen) return null

  const marketing = brandConfig.marketing

  return (
    <div
      className="marketing-toast-container"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role="alert"
    >
      <div className="marketing-toast-glow" />

      <div className="marketing-toast-content">
        <div className="marketing-toast-header">
          <div className="marketing-toast-icon-badge">
            <Crown size={14} className="text-amber" />
          </div>
          <div className="marketing-toast-title-wrap">
            <span className="marketing-toast-title">
              {t('toast.specialDiscount') || (marketing?.toastTitle || 'Special Discount Available')}
            </span>
            <span className="marketing-toast-pill">
              <Flame size={10} className="text-orange" />
              <span>{marketing?.discountTag || '70% OFF'}</span>
            </span>
          </div>
          <button
            type="button"
            className="marketing-toast-close"
            onClick={onClose}
            aria-label="Dismiss toast"
          >
            <X size={13} />
          </button>
        </div>

        <p className="marketing-toast-body">
          {t('toast.upgradePro') || (marketing?.toastMessage || 'Upgrade to PRO for high-speed VIP driver CDN downloads and silent background updates.')}
        </p>

        <div className="marketing-toast-actions">
          <button
            type="button"
            className="marketing-toast-btn-claim"
            onClick={() => {
              onClose()
              onOpenOffer()
            }}
          >
            <span>{t('toast.claimOffer') || 'Claim Offer'}</span>
            <ArrowRight size={12} />
          </button>
          <button
            type="button"
            className="marketing-toast-btn-later"
            onClick={onClose}
          >
            {t('toast.maybeLater') || 'Maybe Later'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default MarketingToast
