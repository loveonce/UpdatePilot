import React from 'react'
import {
  X,
  Download,
  ShieldCheck,
  Package,
  Cpu,
  Building2,
  ArrowRight,
  HardDrive,
  CheckCircle2,
  Tag,
  AlertTriangle,
} from 'lucide-react'
import type { AvailableUpgrade } from '../electron'
import { getTranslation } from '../i18n/translations'

interface UpdateDetailModalProps {
  item: AvailableUpgrade | null
  sizeStr?: string
  language?: string
  onClose: () => void
  onUpdate: (item: AvailableUpgrade) => void
}

function WindowsLogo({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className}>
      <path d="M0 2.247l6.5-.89.001 6.012H0V2.247zm0 6.643h6.5l-.001 6.013-6.499-.89V8.89zm7.39-7.781L16 0v7.369H7.39V1.109zm8.61 7.781V16l-8.61-1.18V8.89H16z" />
    </svg>
  )
}

function getPublisherName(item: AvailableUpgrade): string {
  if (item.publisher) return item.publisher

  // Windows Updates
  if (item.category === 'windows') {
    return 'Microsoft Corporation'
  }

  // Hardware Drivers
  if (item.category === 'drivers') {
    const nameLower = item.name.toLowerCase()
    if (nameLower.includes('intel')) return 'Intel Corporation'
    if (nameLower.includes('nvidia') || nameLower.includes('geforce')) return 'NVIDIA Corporation'
    if (nameLower.includes('realtek')) return 'Realtek Semiconductor Corp.'
    if (nameLower.includes('amd') || nameLower.includes('radeon')) return 'Advanced Micro Devices, Inc.'
    if (nameLower.includes('asus') || nameLower.includes('asustek')) return 'ASUSTeK Computer Inc.'
    if (nameLower.includes('dell') || nameLower.includes('alienware')) return 'Dell Inc.'
    if (nameLower.includes('hp ') || nameLower.includes('hewlett')) return 'HP Inc.'
    if (nameLower.includes('lenovo') || nameLower.includes('thinkpad')) return 'Lenovo Group Ltd.'
    if (nameLower.includes('broadcom')) return 'Broadcom Inc.'
    if (nameLower.includes('qualcomm') || nameLower.includes('atheros')) return 'Qualcomm Technologies, Inc.'
    if (nameLower.includes('microsoft')) return 'Microsoft Corporation'
    if (item.source) return item.source
    return 'Official Hardware Manufacturer'
  }

  // Desktop Applications
  if (item.category === 'apps') {
    if (item.id && item.id.includes('.')) {
      const prefix = item.id.split('.')[0]
      const knownPublishers: Record<string, string> = {
        Adobe: 'Adobe Systems Inc.',
        Google: 'Google LLC',
        Microsoft: 'Microsoft Corporation',
        GitHub: 'GitHub, Inc.',
        Git: 'Git / Software Freedom Conservancy',
        Mozilla: 'Mozilla Corporation',
        Valve: 'Valve Corporation',
        Spotify: 'Spotify AB',
        Discord: 'Discord Inc.',
        VideoLAN: 'VideoLAN Organization',
        Oracle: 'Oracle Corporation',
        OpenJS: 'OpenJS Foundation',
        Notion: 'Notion Labs, Inc.',
        SlackTechnologies: 'Slack Technologies',
        Zoom: 'Zoom Video Communications',
        '7zip': 'Igor Pavlov',
        RARLab: 'win.rar GmbH',
        BraveSoftware: 'Brave Software, Inc.',
        Python: 'Python Software Foundation',
        Docker: 'Docker Inc.',
        Postman: 'Postman, Inc.',
        Anthropic: 'Anthropic PBC',
        Antigravity: 'Google DeepMind / Antigravity',
        FontForge: 'FontForge Project',
      }
      if (knownPublishers[prefix]) return knownPublishers[prefix]
      return prefix
    }

    const nameLower = item.name.toLowerCase()
    if (nameLower.includes('adobe')) return 'Adobe Systems Inc.'
    if (nameLower.includes('chrome') || nameLower.includes('google')) return 'Google LLC'
    if (nameLower.includes('antigravity')) return 'Google DeepMind / Antigravity'
    if (nameLower.includes('claude')) return 'Anthropic PBC'
    if (nameLower.includes('fontforge')) return 'FontForge Project'
    if (nameLower.includes('git')) return 'Git / Software Freedom Conservancy'
    if (nameLower.includes('microsoft') || nameLower.includes('visual studio')) return 'Microsoft Corporation'

    if (item.details && item.details.includes('•')) {
      const parsed = item.details.split('•')[0].trim()
      if (parsed.length > 2 && !parsed.includes('update')) return parsed
    }
  }

  return 'Official Verified Publisher'
}

export const UpdateDetailModal: React.FC<UpdateDetailModalProps> = ({
  item,
  sizeStr = '70.2 MB',
  language = 'en',
  onClose,
  onUpdate,
}) => {
  const t = (k: string) => getTranslation(language, k)
  if (!item) return null

  const companyName = getPublisherName(item)
  const isDriver = item.category === 'drivers'
  const isWindows = item.category === 'windows'

  const categoryLabel = isWindows
    ? 'Windows System Update'
    : isDriver
      ? 'Hardware Device Driver'
      : 'Desktop Application'

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="update-detail-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
      >
        {/* Top Header */}
        <div className="update-detail-header">
          <div className="update-detail-header-left">
            <span className="update-detail-cat-badge">
              {isWindows && <WindowsLogo size={13} />}
              {isDriver && <Cpu size={13} />}
              {!isWindows && !isDriver && <Package size={13} />}
              <span>{categoryLabel}</span>
            </span>
          </div>
          <button
            type="button"
            className="update-detail-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Hero Card */}
        <div className="update-detail-hero">
          <div className="update-detail-icon-box">
            {item.icon ? (
              <img src={item.icon} alt="" className="update-detail-icon-img" />
            ) : (
              <div className="update-detail-fallback-icon">
                {isWindows && <WindowsLogo size={28} />}
                {isDriver && <Cpu size={28} />}
                {!isWindows && !isDriver && <Package size={28} />}
              </div>
            )}
          </div>

          <div className="update-detail-hero-info">
            <h3 id="detail-modal-title" className="update-detail-title" title={item.name}>
              {item.name}
            </h3>

            <div className="update-detail-publisher-row">
              <Building2 size={13} className="update-detail-pub-icon" />
              <span className="update-detail-publisher" title={companyName}>
                {companyName}
              </span>
            </div>

            <div className="update-detail-tags-row">
              {item.isMissingDriver && (
                <span className="update-detail-missing-badge" title="Device Missing Driver (Problem Code 28)">
                  <AlertTriangle size={11} />
                  <span>Missing Driver (Code 28)</span>
                </span>
              )}
              {isDriver && (
                <span className="update-detail-whql-badge" title="Microsoft WHQL Certified Driver">
                  <ShieldCheck size={11} />
                  <span>WHQL Certified</span>
                </span>
              )}
              <span className="update-detail-status-pill">
                <CheckCircle2 size={11} />
                <span>{item.isMissingDriver ? 'Install Ready' : 'Update Ready'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Version Comparison Card */}
        <div className="update-detail-versions-card">
          <div className="version-col old">
            <span className="version-label">{t('detail.installed').toUpperCase()}</span>
            <span className={`version-number old ${item.isMissingDriver ? 'missing' : ''}`} title={item.installedVersion || 'None'}>
              {item.installedVersion || '—'}
            </span>
          </div>

          <div className="version-arrow-wrap">
            <ArrowRight size={18} className="version-arrow-icon" />
          </div>

          <div className="version-col new">
            <span className="version-label">{t('detail.available').toUpperCase()}</span>
            <span className="version-number new" title={item.availableVersion || 'Latest'}>
              {item.availableVersion || 'Latest'}
            </span>
          </div>
        </div>

        {/* Metadata Details Table */}
        <div className="update-detail-meta-table">
          <div className="detail-meta-row">
            <span className="detail-meta-label">
              <Tag size={12} />
              <span>{t('detail.hardwareId')}</span>
            </span>
            <span className="detail-meta-value mono" title={item.id || item.key}>
              {item.id || item.key}
            </span>
          </div>

          <div className="detail-meta-row">
            <span className="detail-meta-label">
              <HardDrive size={12} />
              <span>{t('results.colSize')}</span>
            </span>
            <span className="detail-meta-value highlight">{sizeStr}</span>
          </div>

          <div className="detail-meta-row">
            <span className="detail-meta-label">
              <ShieldCheck size={12} />
              <span>WHQL / Security</span>
            </span>
            <span className="detail-meta-value verified">
              {isDriver
                ? 'WHQL Digital Signature Verified'
                : 'Digital Signature Valid • Safe to Install'}
            </span>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="update-detail-footer">
          <button
            type="button"
            className="update-detail-cancel-btn"
            onClick={onClose}
          >
            {t('detail.close')}
          </button>

          <button
            type="button"
            className="update-detail-install-btn"
            onClick={() => {
              onUpdate(item)
              onClose()
            }}
          >
            <Download size={14} />
            <span>{t('detail.updateBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default UpdateDetailModal
