import React, { useState, useRef, useEffect, useCallback } from 'react'
import { ChevronDown, Check } from 'lucide-react'
import { LANGUAGES, type LanguageOption } from '../i18n/translations'
import { CountryFlag } from './CountryFlag'

interface LanguageDropdownProps {
  currentLanguage: string
  onSelectLanguage: (code: string) => void
  className?: string
}

export const LanguageDropdown: React.FC<LanguageDropdownProps> = ({
  currentLanguage,
  onSelectLanguage,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const selectedItemRef = useRef<HTMLDivElement>(null)

  const currentOption: LanguageOption =
    LANGUAGES.find((lang) => lang.code === currentLanguage) || LANGUAGES[0]

  // Auto-scroll selected language into view when dropdown opens
  useEffect(() => {
    if (isOpen && selectedItemRef.current) {
      selectedItemRef.current.scrollIntoView({ block: 'nearest' })
    }
  }, [isOpen])

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        return
      }

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        setIsOpen((prev) => !prev)
        return
      }

      if (isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault()
        const currentIndex = LANGUAGES.findIndex((l) => l.code === currentLanguage)
        let nextIndex = currentIndex

        if (e.key === 'ArrowDown') {
          nextIndex = (currentIndex + 1) % LANGUAGES.length
        } else if (e.key === 'ArrowUp') {
          nextIndex = (currentIndex - 1 + LANGUAGES.length) % LANGUAGES.length
        }

        onSelectLanguage(LANGUAGES[nextIndex].code)
      }
    },
    [isOpen, currentLanguage, onSelectLanguage],
  )

  const handleSelect = (code: string) => {
    onSelectLanguage(code)
    setIsOpen(false)
  }

  return (
    <div
      ref={containerRef}
      className={`language-dropdown-container ${isOpen ? 'is-open' : ''} ${className}`}
      onKeyDown={handleKeyDown}
    >
      <button
        type="button"
        className="language-dropdown-trigger"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <CountryFlag code={currentOption.code} width={22} height={15} />
        <span className="language-dropdown-current-text">
          <span className="language-dropdown-name">{currentOption.name}</span>
          <span className="language-dropdown-native">({currentOption.nativeName})</span>
        </span>
        <ChevronDown
          size={15}
          className={`language-dropdown-chevron ${isOpen ? 'rotated' : ''}`}
        />
      </button>

      {isOpen && (
        <div className="language-dropdown-menu" role="listbox">
          {LANGUAGES.map((lang) => {
            const isSelected = lang.code === currentLanguage
            return (
              <div
                key={lang.code}
                ref={isSelected ? selectedItemRef : undefined}
                role="option"
                aria-selected={isSelected}
                className={`language-dropdown-item ${isSelected ? 'selected' : ''}`}
                onClick={() => handleSelect(lang.code)}
              >
                <CountryFlag code={lang.code} width={22} height={15} />
                <span className="language-item-text">
                  <span className="language-item-name">{lang.name}</span>
                  <span className="language-item-native">({lang.nativeName})</span>
                </span>
                {isSelected && <Check size={14} className="language-item-check" />}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
