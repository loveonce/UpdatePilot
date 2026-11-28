import React, { useEffect, useCallback } from 'react'
import {
  X,
  Zap,
  Crown,
  ShieldCheck,
  Download,
  ArrowRight,
  Key,
  Check
} from 'lucide-react'
import { brandConfig } from '../brandConfig'
import { getTranslation } from '../i18n/translations'

export interface BatchUpdateGateModalProps {
  isOpen: boolean
  totalSelected: number
  language?: string
  onClose: () => void
  onUpgradePro: () => void
  onEnterKey: () => void
  onContinueFreeSingle: () => void
}

export const BatchUpdateGateModal: React.FC<BatchUpdateGateModalProps> = ({
  isOpen,
  totalSelected,
  language = 'en',
  onClose,
  onUpgradePro,
  onEnterKey,
  onContinueFreeSingle,
}) => {
  const t = useCallback((key: string) => getTranslation(language, key), [language])
  const handleEsc = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    },
    [isOpen, onClose]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [handleEsc])

  if (!isOpen) return null

  const marketing = brandConfig.marketing

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="batch-gate-dialog" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="batch-gate-close"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={16} />
        </button>

        {/* Header */}
        <div className="batch-gate-header">
          <div className="batch-gate-icon">
            <Zap size={22} className="text-amber" />
          </div>
          <h2 className="batch-gate-title">
            {t('gate.title') || 'Batch 1-Click Installation is a PRO Feature'}
          </h2>
          <p className="batch-gate-desc">
            You have selected <strong>{totalSelected} updates</strong>. Free Edition supports single item updates at standard speed.
            Upgrade to PRO for simultaneous 1-click batch installation and VIP 10x download acceleration.
          </p>
        </div>

        {/* Comparison Cards */}
        <div className="batch-gate-options-grid">
          {/* PRO Option (Highlighted) */}
          <div className="batch-gate-card pro-card">
            <div className="batch-card-badge">
              <Crown size={12} />
              <span>{t('gate.recommended') || 'RECOMMENDED'} • {marketing?.discountTag || '70% OFF'}</span>
            </div>
            <div className="batch-card-header">
              <span className="batch-card-tier">{t('gate.proEdition') || 'PRO Edition'}</span>
              <span className="batch-card-price">{marketing?.dealPrice || '$17.99'} <small>{t('gate.lifetime') || 'Lifetime'}</small></span>
            </div>
            <ul className="batch-benefits-list">
              <li>
                <Check size={12} className="text-emerald" />
                <span>Simultaneous 1-Click Update for all {totalSelected} items</span>
              </li>
              <li>
                <Check size={12} className="text-emerald" />
                <span>{t('gate.benefitVip') || '10x VIP Cloud Driver CDN bandwidth'}</span>
              </li>
              <li>
                <Check size={12} className="text-emerald" />
                <span>{t('gate.benefitRestore') || 'Auto System Restore Point safeguard'}</span>
              </li>
            </ul>
            <button
              type="button"
              className="batch-btn-pro"
              onClick={() => {
                onClose()
                onUpgradePro()
              }}
            >
              <span>{t('gate.unlockBtn') || 'Unlock 1-Click Updates'}</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* Free Option */}
          <div className="batch-gate-card free-card">
            <div className="batch-card-header">
              <span className="batch-card-tier">{t('gate.freeEdition') || 'Free Edition'}</span>
              <span className="batch-card-price">{t('gate.freePrice') || '$0'} <small>{t('gate.freeLabel') || 'Free'}</small></span>
            </div>
            <ul className="batch-benefits-list">
              <li>
                <Check size={12} className="text-muted" />
                <span>{t('gate.benefitSingle') || 'Update 1 item at a time'}</span>
              </li>
              <li>
                <Check size={12} className="text-muted" />
                <span>{t('gate.benefitStandard') || 'Standard download queue speed'}</span>
              </li>
              <li>
                <ShieldCheck size={12} className="text-muted" />
                <span>Basic driver verification</span>
              </li>
            </ul>
            <button
              type="button"
              className="batch-btn-free"
              onClick={() => {
                onClose()
                onContinueFreeSingle()
              }}
            >
              <Download size={13} />
              <span>{t('gate.continueSingle') || 'Update 1 Item (Free)'}</span>
            </button>
          </div>
        </div>

        {/* Footer: License Key Link */}
        <div className="batch-gate-footer">
          <span className="batch-gate-footer-text">Already purchased a PRO license?</span>
          <button
            type="button"
            className="batch-key-link"
            onClick={() => {
              onClose()
              onEnterKey()
            }}
          >
            <Key size={12} />
            <span>{t('gate.enterKey') || 'Enter License Key'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default BatchUpdateGateModal
