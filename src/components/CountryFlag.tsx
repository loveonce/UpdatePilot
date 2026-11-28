import React from 'react'

interface CountryFlagProps {
  code: string
  className?: string
  width?: number
  height?: number
}

export const CountryFlag: React.FC<CountryFlagProps> = ({
  code,
  className = '',
  width = 22,
  height = 15,
}) => {
  const normCode = (code || 'en').toLowerCase().trim()

  const renderSvg = () => {
    switch (normCode) {
      case 'en':
      case 'us':
        // United States of America
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#b22234" />
            <rect y="3.08" width="60" height="3.08" fill="#ffffff" />
            <rect y="9.23" width="60" height="3.08" fill="#ffffff" />
            <rect y="15.38" width="60" height="3.08" fill="#ffffff" />
            <rect y="21.54" width="60" height="3.08" fill="#ffffff" />
            <rect y="27.69" width="60" height="3.08" fill="#ffffff" />
            <rect y="33.85" width="60" height="3.08" fill="#ffffff" />
            <rect width="26" height="21.54" fill="#3c3b6e" />
            {[
              [4, 4], [10, 4], [16, 4], [22, 4],
              [7, 8], [13, 8], [19, 8],
              [4, 12], [10, 12], [16, 12], [22, 12],
              [7, 16], [13, 16], [19, 16],
            ].map(([cx, cy], idx) => (
              <polygon
                key={idx}
                fill="#ffffff"
                points={`${cx},${cy - 1.6} ${cx + 0.45},${cy - 0.5} ${cx + 1.6},${cy - 0.5} ${cx + 0.75},${cy + 0.2} ${cx + 1.1},${cy + 1.3} ${cx},${cy + 0.65} ${cx - 1.1},${cy + 1.3} ${cx - 0.75},${cy + 0.2} ${cx - 1.6},${cy - 0.5} ${cx - 0.45},${cy - 0.5}`}
              />
            ))}
          </svg>
        )

      case 'zh':
      case 'zh-cn':
      case 'cn':
        // China (Simplified)
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#de2910" />
            <polygon fill="#ffde00" points="12,5 13.5,9.5 18,9.5 14.5,12.2 16,17 12,14 8,17 9.5,12.2 6,9.5 10.5,9.5" />
            {[
              [21, 6], [24, 10], [24, 15], [21, 19],
            ].map(([cx, cy], idx) => (
              <polygon
                key={idx}
                fill="#ffde00"
                points={`${cx},${cy - 1.5} ${cx + 0.45},${cy - 0.45} ${cx + 1.5},${cy - 0.45} ${cx + 0.7},${cy + 0.2} ${cx + 1},${cy + 1.2} ${cx},${cy + 0.6} ${cx - 1},${cy + 1.2} ${cx - 0.7},${cy + 0.2} ${cx - 1.5},${cy - 0.45} ${cx - 0.45},${cy - 0.45}`}
              />
            ))}
          </svg>
        )

      case 'zh-tw':
      case 'tw':
        // Taiwan (Traditional Chinese)
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#fe0000" />
            <rect width="30" height="20" fill="#000095" />
            <circle cx="15" cy="10" r="4.2" fill="#ffffff" />
            <circle cx="15" cy="10" r="3.2" fill="#000095" />
            <circle cx="15" cy="10" r="2.4" fill="#ffffff" />
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <polygon
                key={deg}
                fill="#ffffff"
                points="15,4.5 16,8.5 14,8.5"
                transform={`rotate(${deg} 15 10)`}
              />
            ))}
          </svg>
        )

      case 'da':
      case 'dk':
        // Denmark
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#c60c30" />
            <rect x="18" width="6" height="40" fill="#ffffff" />
            <rect y="17" width="60" height="6" fill="#ffffff" />
          </svg>
        )

      case 'nl':
        // Netherlands
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="13.33" fill="#ae1c28" />
            <rect y="13.33" width="60" height="13.34" fill="#ffffff" />
            <rect y="26.67" width="60" height="13.33" fill="#21468b" />
          </svg>
        )

      case 'fi':
        // Finland
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#ffffff" />
            <rect x="18" width="7" height="40" fill="#002f6c" />
            <rect y="16.5" width="60" height="7" fill="#002f6c" />
          </svg>
        )

      case 'fr':
        // France
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="20" height="40" fill="#002395" />
            <rect x="20" width="20" height="40" fill="#ffffff" />
            <rect x="40" width="20" height="40" fill="#ed2939" />
          </svg>
        )

      case 'de':
        // Germany
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="13.33" fill="#000000" />
            <rect y="13.33" width="60" height="13.34" fill="#dd0000" />
            <rect y="26.67" width="60" height="13.33" fill="#ffce00" />
          </svg>
        )

      case 'el':
      case 'gr':
        // Greece
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#0d5eaf" />
            <rect y="4.44" width="60" height="4.44" fill="#ffffff" />
            <rect y="13.33" width="60" height="4.44" fill="#ffffff" />
            <rect y="22.22" width="60" height="4.44" fill="#ffffff" />
            <rect y="31.11" width="60" height="4.44" fill="#ffffff" />
            <rect width="22" height="22.22" fill="#0d5eaf" />
            <rect x="8.5" width="5" height="22.22" fill="#ffffff" />
            <rect y="8.6" width="22" height="5" fill="#ffffff" />
          </svg>
        )

      case 'it':
        // Italy
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="20" height="40" fill="#009246" />
            <rect x="20" width="20" height="40" fill="#ffffff" />
            <rect x="40" width="20" height="40" fill="#ce2b37" />
          </svg>
        )

      case 'ja':
      case 'jp':
        // Japan
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#ffffff" />
            <circle cx="30" cy="20" r="11" fill="#bc002d" />
          </svg>
        )

      case 'ko':
      case 'kr':
        // South Korea
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#ffffff" />
            {/* Taegeuk circle */}
            <circle cx="30" cy="20" r="8.5" fill="#cd2e3a" />
            <path d="M 30 11.5 A 8.5 8.5 0 0 0 30 28.5 A 4.25 4.25 0 0 0 30 20 A 4.25 4.25 0 0 1 30 11.5 Z" fill="#0047a0" />
            {/* 4 Trigrams */}
            <rect x="10" y="8" width="5" height="1.3" fill="#000000" transform="rotate(-34 12 9)" />
            <rect x="10" y="10.5" width="5" height="1.3" fill="#000000" transform="rotate(-34 12 11)" />
            <rect x="45" y="8" width="5" height="1.3" fill="#000000" transform="rotate(34 47 9)" />
            <rect x="45" y="10.5" width="5" height="1.3" fill="#000000" transform="rotate(34 47 11)" />
          </svg>
        )

      case 'no':
        // Norway
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#ba0c2f" />
            <rect x="16" width="8" height="40" fill="#ffffff" />
            <rect y="16" width="60" height="8" fill="#ffffff" />
            <rect x="18" width="4" height="40" fill="#00205b" />
            <rect y="18" width="60" height="4" fill="#00205b" />
          </svg>
        )

      case 'pl':
        // Poland
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="20" fill="#ffffff" />
            <rect y="20" width="60" height="20" fill="#dc143c" />
          </svg>
        )

      case 'pt':
      case 'pt-pt':
        // Portugal
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="24" height="40" fill="#046a38" />
            <rect x="24" width="36" height="40" fill="#da291c" />
            {/* Armillary sphere emblem */}
            <circle cx="24" cy="20" r="6" fill="#fedd00" />
            <rect x="21.5" y="17.5" width="5" height="5" rx="1.5" fill="#da291c" />
            <rect x="22.5" y="18.5" width="3" height="3" fill="#ffffff" />
          </svg>
        )

      case 'pt-br':
      case 'br':
        // Brazil
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#009739" />
            <polygon points="30,5 54,20 30,35 6,20" fill="#fedd00" />
            <circle cx="30" cy="20" r="7.8" fill="#012169" />
            <path d="M 23 20.8 Q 30 18.2 37 21.2 Q 30 19.8 23 20.8 Z" fill="#ffffff" />
            <circle cx="28" cy="23" r="0.6" fill="#ffffff" />
            <circle cx="32" cy="24" r="0.5" fill="#ffffff" />
            <circle cx="30" cy="25" r="0.5" fill="#ffffff" />
          </svg>
        )

      case 'ru':
        // Russia
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="13.33" fill="#ffffff" />
            <rect y="13.33" width="60" height="13.34" fill="#0039a6" />
            <rect y="26.67" width="60" height="13.33" fill="#d52b1e" />
          </svg>
        )

      case 'es':
        // Spain
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="10" fill="#aa151b" />
            <rect y="10" width="60" height="20" fill="#f1bf00" />
            <rect y="30" width="60" height="10" fill="#aa151b" />
            <g transform="translate(14, 15)">
              <rect x="0" y="2" width="7" height="6.5" rx="1.5" fill="#aa151b" stroke="#000000" strokeWidth="0.3" />
              <rect x="1.2" y="3.2" width="4.6" height="4.5" fill="#f1bf00" />
              <path d="M 1 1.8 Q 3.5 0 6 1.8 Z" fill="#aa151b" stroke="#f1bf00" strokeWidth="0.4" />
              <line x1="-1.5" y1="1" x2="-1.5" y2="9.5" stroke="#ffffff" strokeWidth="0.7" />
              <line x1="8.5" y1="1" x2="8.5" y2="9.5" stroke="#ffffff" strokeWidth="0.7" />
            </g>
          </svg>
        )

      case 'sv':
      case 'se':
        // Sweden
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#005293" />
            <rect x="18" width="6" height="40" fill="#fecb00" />
            <rect y="17" width="60" height="6" fill="#fecb00" />
          </svg>
        )

      case 'tr':
        // Turkey
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#e30a17" />
            <circle cx="25" cy="20" r="9.5" fill="#ffffff" />
            <circle cx="28" cy="20" r="7.6" fill="#e30a17" />
            <polygon fill="#ffffff" points="36,16 38,19 41.5,19 38.5,21 39.5,24 36.5,22.2 33.5,24 34.5,21 31.5,19 35,19" />
          </svg>
        )

      case 'hu':
        // Hungary
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="13.33" fill="#ce2939" />
            <rect y="13.33" width="60" height="13.34" fill="#ffffff" />
            <rect y="26.67" width="60" height="13.33" fill="#477050" />
          </svg>
        )

      case 'ro':
        // Romania
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="20" height="40" fill="#002b7f" />
            <rect x="20" width="20" height="40" fill="#fcd116" />
            <rect x="40" width="20" height="40" fill="#ce1126" />
          </svg>
        )

      case 'cs':
      case 'cz':
        // Czech Republic
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="20" fill="#ffffff" />
            <rect y="20" width="60" height="20" fill="#d7141a" />
            <polygon points="0,0 30,20 0,40" fill="#11457e" />
          </svg>
        )

      case 'ar':
      case 'sa':
        // Arabic / Saudi Arabia
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#006c35" />
            {/* Arabic Script & Sword Symbol */}
            <path d="M 16 16 Q 30 13 44 16 Q 30 14 16 16 Z" fill="#ffffff" />
            <rect x="18" y="24" width="24" height="1.8" rx="0.9" fill="#ffffff" />
            <polygon points="18,24 14,24.9 18,25.8" fill="#ffffff" />
            <rect x="37" y="22" width="2" height="5.8" fill="#ffffff" />
          </svg>
        )

      case 'hi':
      case 'in':
        // India
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="13.33" fill="#ff9933" />
            <rect y="13.33" width="60" height="13.34" fill="#ffffff" />
            <rect y="26.67" width="60" height="13.33" fill="#138808" />
            <circle cx="30" cy="20" r="5.2" fill="none" stroke="#000080" strokeWidth="0.8" />
            <circle cx="30" cy="20" r="1.1" fill="#000080" />
            {[0, 30, 60, 90, 120, 150].map((deg) => (
              <line
                key={deg}
                x1={30 + 4.9 * Math.cos((deg * Math.PI) / 180)}
                y1={20 + 4.9 * Math.sin((deg * Math.PI) / 180)}
                x2={30 - 4.9 * Math.cos((deg * Math.PI) / 180)}
                y2={20 - 4.9 * Math.sin((deg * Math.PI) / 180)}
                stroke="#000080"
                strokeWidth="0.45"
              />
            ))}
          </svg>
        )

      default:
        return (
          <svg viewBox="0 0 60 40" width={width} height={height} xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="40" fill="#334155" />
            <text x="30" y="24" fill="#ffffff" fontSize="13" textAnchor="middle" fontWeight="bold">
              {normCode.toUpperCase().slice(0, 3)}
            </text>
          </svg>
        )
    }
  }

  return (
    <span
      className={`country-flag-icon ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: `${width}px`,
        height: `${height}px`,
        borderRadius: '2.5px',
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.45)',
        border: '1px solid rgba(255, 255, 255, 0.22)',
        flexShrink: 0,
        verticalAlign: 'middle',
      }}
      title={normCode.toUpperCase()}
    >
      {renderSvg()}
    </span>
  )
}
