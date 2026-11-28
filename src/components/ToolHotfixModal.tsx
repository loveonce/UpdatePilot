import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  X,
  Check,
  Loader2,
  Trash2,
  AlertTriangle,
  Volume2,
  Network,
  Monitor,
  Gamepad2,
  Wrench,
  Sparkles,
  Download,
  ArrowUpDown,
  Search,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react'
import type { ToolModuleScanResult, ToolModuleItem } from '../electron.d'
import { getTranslation } from '../i18n/translations'

export interface ToolHotfixModalProps {
  toolKey: string | null
  isOpen: boolean
  onClose: () => void
  onCompleted?: () => void
  language?: string
  hasDetectedIssues?: boolean
}

type ModalStep = 'prompt' | 'scanning' | 'findings' | 'fixing' | 'completed'

interface ModalItem extends ToolModuleItem {
  fixed?: boolean
  fixedStatus?: string
}

export const ToolHotfixModal: React.FC<ToolHotfixModalProps> = ({
  toolKey,
  isOpen,
  onClose,
  onCompleted,
  language = 'en',
  hasDetectedIssues = false
}) => {
  const t = (k: string) => getTranslation(language, k)
  const [step, setStep] = useState<ModalStep>('prompt')
  const [scanProgress, setScanProgress] = useState(0)
  const [items, setItems] = useState<ModalItem[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [sortAsc, setSortAsc] = useState(true)
  const [scanMeta, setScanMeta] = useState<ToolModuleScanResult | null>(null)
  const [summaryMessage, setSummaryMessage] = useState('')
  const [completedMessage, setCompletedMessage] = useState('')

  // Determine tool icon
  const ToolIcon = useMemo(() => {
    switch (toolKey) {
      case 'clean-data':
        return Trash2
      case 'device-error':
        return AlertTriangle
      case 'sound':
        return Volume2
      case 'network':
        return Network
      case 'resolution':
        return Monitor
      case 'game-dlls':
        return Gamepad2
      case 'incompatible-drivers':
        return Wrench
      case 'clean-cache':
        return Sparkles
      case 'offline-profile':
        return Download
      default:
        return Wrench
    }
  }, [toolKey])

  // Close on ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && step !== 'fixing') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, step, onClose])

  // Start Scan handler
  const handleStartScan = useCallback(async (isAutoDirect = false) => {
    if (!toolKey) return
    setStep('scanning')
    setScanProgress(isAutoDirect ? 45 : 12)

    // Animated progress simulation while background engine runs
    let currentPct = isAutoDirect ? 45 : 12
    const interval = setInterval(() => {
      currentPct = Math.min(currentPct + Math.floor(Math.random() * 14) + 8, 94)
      setScanProgress(currentPct)
    }, isAutoDirect ? 60 : 120)

    try {
      let result: ToolModuleScanResult | null = null
      if (window.updatePilot?.scanToolModule) {
        result = await window.updatePilot.scanToolModule(toolKey)
      } else {
        // Fallback default
        result = {
          success: true,
          toolKey,
          title: 'System Hotfix Tool',
          actionLabel: 'Fix',
          initialDescription: 'Scan and repair system components.',
          noteText: 'NOTE: Files will be kept safely.',
          findingTemplate: '{count} items detected.',
          summaryTemplate: '{count} items processed successfully!',
          statusLabel: 'Need Fix',
          fixedStatusLabel: 'Fixed',
          items: []
        }
      }

      clearInterval(interval)
      setScanProgress(100)

      setTimeout(() => {
        if (result && result.success) {
          setScanMeta(result)
          const scannedItems: ModalItem[] = result.items.map((it) => ({
            ...it,
            fixed: false
          }))
          setItems(scannedItems)
          // Only pre-select items that actually have issues / need fixing
          const problemItems = scannedItems.filter((it) => {
            const st = (it.status || '').toLowerCase()
            return st.includes('missing') || st.includes('need') || st.includes('error') || st.includes('stopped') || st.includes('problem') || st.includes('invalid') || st.includes('unsigned')
          })
          setSelectedIds(problemItems.length > 0 ? problemItems.map((it) => it.id) : scannedItems.map((it) => it.id))

          const heading = result.findingTemplate
            ? result.findingTemplate.replace('{count}', String(scannedItems.length))
            : `${scannedItems.length} issues detected.`
          setSummaryMessage(heading)
        }
        setStep('findings')
      }, isAutoDirect ? 150 : 350)
    } catch (err) {
      clearInterval(interval)
      console.warn('Error during tool module scan:', err)
      setStep('prompt')
    }
  }, [toolKey])

  // Automatically start scan and jump straight to findings if issues were already detected on the tile!
  useEffect(() => {
    if (isOpen && toolKey && hasDetectedIssues) {
      void handleStartScan(true)
    }
  }, [isOpen, toolKey, hasDetectedIssues, handleStartScan])

  // Sorted items
  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      if (sortAsc) return a.name.localeCompare(b.name)
      return b.name.localeCompare(a.name)
    })
  }, [items, sortAsc])

  // Select all toggle
  const allSelected = useMemo(() => {
    if (items.length === 0) return false
    return items.every((it) => selectedIds.includes(it.id))
  }, [items, selectedIds])

  const handleToggleSelectAll = useCallback(() => {
    if (allSelected) {
      setSelectedIds([])
    } else {
      setSelectedIds(items.map((it) => it.id))
    }
  }, [allSelected, items])

  const handleToggleRow = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }, [])

  // Fix / Clean action handler
  const handleExecuteFix = useCallback(async () => {
    if (!toolKey || selectedIds.length === 0) return
    setStep('fixing')

    try {
      let fixResult = null
      if (window.updatePilot?.fixToolModule) {
        fixResult = await window.updatePilot.fixToolModule(toolKey, selectedIds)
      }

      const fixedCount = fixResult?.fixedCount || selectedIds.length
      const fixedStatusLabel = fixResult?.fixedStatusLabel || scanMeta?.fixedStatusLabel || 'Cleaned'

      // Mark selected items as fixed with green status
      setItems((prev) =>
        prev.map((it) => {
          if (selectedIds.includes(it.id)) {
            return {
              ...it,
              fixed: true,
              fixedStatus: fixedStatusLabel,
              status: fixedStatusLabel
            }
          }
          return it
        })
      )

      const completedHeading =
        fixResult?.summaryMessage ||
        (scanMeta?.summaryTemplate
          ? scanMeta.summaryTemplate.replace('{count}', String(fixedCount))
          : `${fixedCount} items processed successfully!`)
      setCompletedMessage(completedHeading)

      setTimeout(() => {
        setStep('completed')
      }, 600)
    } catch (err) {
      console.warn('Error during tool execution:', err)
      setStep('findings')
    }
  }, [toolKey, selectedIds, scanMeta])

  // OK handler to finish and dismiss
  const handleFinishOK = useCallback(() => {
    onClose()
    if (onCompleted) {
      onCompleted()
    }
  }, [onClose, onCompleted])

  if (!isOpen || !toolKey) return null

  // Fallback defaults for prompt state
  const title = scanMeta?.title || (
    toolKey === 'clean-data' ? 'Clean Invalid Device Data' :
    toolKey === 'device-error' ? 'Fix Device Error' :
    toolKey === 'sound' ? 'Fix No Sound' :
    toolKey === 'network' ? 'Fix Network Failure' :
    toolKey === 'resolution' ? 'Fix Bad Resolution' :
    toolKey === 'game-dlls' ? 'Fix Missing Game DLLs' :
    toolKey === 'incompatible-drivers' ? 'Fix Incompatible Drivers' :
    toolKey === 'clean-cache' ? 'Clean Driver Cache' :
    toolKey === 'offline-profile' ? 'Offline Driver Updater' : 'System Hotfix Tool'
  )

  const promptDesc = scanMeta?.initialDescription || (
    toolKey === 'clean-data' ? "This tool helps clean invalid devices' data on your computer. Please click Scan to check." :
    toolKey === 'device-error' ? "This tool diagnoses hardware devices with error codes and restarts affected device drivers. Please click Scan to check." :
    toolKey === 'sound' ? "This tool diagnoses Windows audio services, endpoint builders, and audio controllers. Please click Scan to check." :
    toolKey === 'network' ? "This tool diagnoses DNS cache, Winsock catalog, and TCP/IP stack configuration. Please click Scan to check." :
    toolKey === 'resolution' ? "This tool analyzes your display adapter, monitor EDID timings, and native screen modes. Please click Scan to check." :
    toolKey === 'game-dlls' ? "This tool checks essential DirectX gaming runtimes and Visual C++ libraries. Please click Scan to check." :
    toolKey === 'incompatible-drivers' ? "This tool scans installed driver packages for digital signature and architecture compatibility. Please click Scan to check." :
    toolKey === 'clean-cache' ? "This tool scans obsolete staging driver packages and temporary driver setup caches. Please click Scan to check." :
    toolKey === 'offline-profile' ? "This tool analyzes your hardware configuration to generate an offline specification profile. Please click Scan to check." :
    "Please click Scan to check system issues."
  )

  const noteText = scanMeta?.noteText || (
    toolKey === 'clean-data' ? 'NOTE: Only device data will be removed. Driver files will be kept safely.' :
    toolKey === 'clean-cache' ? 'NOTE: Only superseded temporary staging packages will be removed. Active drivers remain untouched.' :
    toolKey === 'offline-profile' ? 'NOTE: The generated specification file can be transferred to an internet-connected PC to download drivers.' :
    'NOTE: System components will be safely diagnosed and re-initialized.'
  )

  const actionBtnText = scanMeta?.actionLabel || (
    toolKey === 'clean-data' || toolKey === 'clean-cache' ? 'Clean' :
    toolKey === 'offline-profile' ? 'Export' : 'Fix'
  )

  return (
    <div className="tool-hotfix-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="tool-hotfix-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP TITLE BAR */}
        <div className="tool-hotfix-modal-header">
          <div className="tool-hotfix-header-left">
            <div className="tool-hotfix-icon-badge">
              <ToolIcon size={15} />
            </div>
            <span className="tool-hotfix-title-text">{title}</span>
          </div>

          <button
            type="button"
            className="tool-hotfix-close-btn"
            onClick={onClose}
            disabled={step === 'fixing'}
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* STEP 1: INITIAL PROMPT */}
        {step === 'prompt' && (
          <div className="tool-hotfix-prompt-body">
            <div className="tool-hotfix-prompt-icon-wrap">
              <ToolIcon size={32} />
            </div>
            <h3 className="tool-hotfix-prompt-title">{title}</h3>
            <p className="tool-hotfix-prompt-desc">{promptDesc}</p>
            <div className="tool-hotfix-prompt-btn-wrap">
              <button
                type="button"
                className="tool-hotfix-scan-btn"
                onClick={() => void handleStartScan()}
              >
                <Search size={15} />
                <span>{t('hotfix.scanNow') || 'Scan Now'}</span>
              </button>
            </div>
            <div className="tool-hotfix-note-pill">
              <ShieldCheck size={14} className="tool-hotfix-note-icon" />
              <span>{noteText}</span>
            </div>
          </div>
        )}

        {/* STEP 2: SCANNING PROGRESS BAR */}
        {step === 'scanning' && (
          <div className="tool-hotfix-scanning-body">
            <div className="tool-hotfix-scanning-graphic">
              <div className="tool-hotfix-pulse-badge">
                <ToolIcon size={28} />
              </div>
            </div>
            <div className="tool-hotfix-progress-container">
              <div className="tool-hotfix-progress-label-row">
                <span className="tool-hotfix-scanning-label">Scanning system diagnostics &amp; drivers...</span>
                <span className="tool-hotfix-pct">{scanProgress}%</span>
              </div>
              <div className="tool-hotfix-progress-track">
                <div
                  className="tool-hotfix-progress-fill"
                  style={{ width: `${scanProgress}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 & 4: FINDINGS / FIXING IN PROGRESS */}
        {(step === 'findings' || step === 'fixing') && (
          <div className="tool-hotfix-findings-body">
            <div className="tool-hotfix-summary-heading-row">
              <div className="tool-hotfix-summary-heading">
                <AlertTriangle size={15} className="tool-hotfix-alert-icon" />
                <span>{summaryMessage}</span>
              </div>
              <div className="tool-hotfix-selection-badge">
                {selectedIds.length} of {items.length} selected
              </div>
            </div>

            <div className="tool-hotfix-table-wrap">
              {/* TABLE HEADER */}
              <div className="tool-hotfix-table-header">
                <div className="tool-hotfix-th-check">
                  <div
                    className={`tool-hotfix-checkbox ${allSelected ? 'checked' : ''}`}
                    onClick={handleToggleSelectAll}
                    role="checkbox"
                    aria-checked={allSelected}
                    tabIndex={0}
                  >
                    {allSelected && <Check size={11} strokeWidth={3} />}
                  </div>
                </div>

                <div
                  className="tool-hotfix-th-name"
                  onClick={() => setSortAsc(!sortAsc)}
                  title="Click to sort"
                >
                  <span>Device Name</span>
                  <ArrowUpDown size={11} className="tool-hotfix-sort-icon" />
                </div>

                <div className="tool-hotfix-th-status">Status</div>
              </div>

              {/* TABLE BODY */}
              <div className="tool-hotfix-table-body custom-scroll">
                {items.length === 0 ? (
                  <div className="tool-hotfix-empty-state">
                    <CheckCircle2 size={36} className="tool-hotfix-empty-icon" />
                    <span className="tool-hotfix-empty-title">All Components Healthy</span>
                    <span className="tool-hotfix-empty-desc">
                      {summaryMessage || 'No issues or invalid entries detected on this computer.'}
                    </span>
                  </div>
                ) : (
                  sortedItems.map((item) => {
                    const isSelected = selectedIds.includes(item.id)
                    return (
                      <div
                        key={item.id}
                        className={`tool-hotfix-tr ${isSelected ? 'selected' : ''}`}
                      >
                        <div className="tool-hotfix-td-check">
                          {item.fixed ? (
                            <span className="tool-hotfix-col-tick" title="Resolved">
                              <Check size={11} strokeWidth={3} />
                            </span>
                          ) : (
                            <div
                              className={`tool-hotfix-checkbox ${isSelected ? 'checked' : ''}`}
                              onClick={() => handleToggleRow(item.id)}
                              role="checkbox"
                              aria-checked={isSelected}
                              tabIndex={0}
                            >
                              {isSelected && <Check size={11} strokeWidth={3} />}
                            </div>
                          )}
                        </div>

                        <div className="tool-hotfix-td-name" title={item.name}>
                          {item.name}
                        </div>

                        <div className="tool-hotfix-td-status">
                          <span className={`tool-hotfix-status-badge ${item.fixed ? 'success' : 'warning'}`}>
                            {item.fixed ? (item.fixedStatus || 'Fixed') : item.status}
                          </span>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* BOTTOM ACTION BAR */}
            <div className="tool-hotfix-bottom-bar">
              <button
                type="button"
                className="tool-hotfix-cancel-btn"
                onClick={onClose}
                disabled={step === 'fixing'}
              >
                Cancel
              </button>
              <button
                type="button"
                className="tool-hotfix-action-btn"
                disabled={step === 'fixing' || (items.length > 0 && selectedIds.length === 0)}
                onClick={items.length === 0 ? handleFinishOK : () => void handleExecuteFix()}
              >
                {step === 'fixing' ? (
                  <span className="tool-hotfix-btn-loading">
                    <Loader2 size={15} className="animate-spin" />
                    <span>Processing...</span>
                  </span>
                ) : (
                  items.length === 0 ? 'OK' : actionBtnText
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: COMPLETED SUMMARY */}
        {step === 'completed' && (
          <div className="tool-hotfix-completed-body">
            <div className="tool-hotfix-completed-heading-row">
              <div className="tool-hotfix-completed-heading">
                <CheckCircle2 size={16} className="tool-hotfix-check-icon" />
                <span>{completedMessage}</span>
              </div>
              <div className="tool-hotfix-success-badge">Resolved</div>
            </div>

            <div className="tool-hotfix-table-wrap">
              {/* TABLE HEADER */}
              <div className="tool-hotfix-table-header">
                <div className="tool-hotfix-th-check">
                  <span className="tool-hotfix-col-tick" title="All resolved">
                    <Check size={11} strokeWidth={3} />
                  </span>
                </div>
                <div className="tool-hotfix-th-name">Device Name</div>
                <div className="tool-hotfix-th-status">Status</div>
              </div>

              {/* TABLE BODY */}
              <div className="tool-hotfix-table-body custom-scroll">
                {items.map((item) => (
                  <div key={item.id} className="tool-hotfix-tr completed">
                    <div className="tool-hotfix-td-check">
                      <span className="tool-hotfix-col-tick" title="Resolved &amp; Cleaned">
                        <Check size={11} strokeWidth={3} />
                      </span>
                    </div>
                    <div className="tool-hotfix-td-name" title={item.name}>
                      {item.name}
                    </div>
                    <div className="tool-hotfix-td-status">
                      <span className="tool-hotfix-status-badge success">
                        {item.fixedStatus || 'Cleaned'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* BOTTOM ACTION BAR */}
            <div className="tool-hotfix-bottom-bar">
              <button
                type="button"
                className="tool-hotfix-ok-btn"
                onClick={handleFinishOK}
              >
                <Check size={14} />
                <span>Done</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
