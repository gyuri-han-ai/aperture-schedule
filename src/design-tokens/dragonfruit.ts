/**
 * Dragonfruit Design System Tokens
 * Source: https://www.figma.com/design/VJjnW0snUdPH22QYX5oi3l/Dragonfruit-Design-System
 */

export const colors = {
  // Backgrounds
  black01: '#121212',
  black02: '#1A1A1A',
  black05: '#333333',
  background: '#1C1C1C',
  black: '#000000',

  // Neutrals
  white: '#FFFFFF',
  white100: '#FFFFFF',
  white05: 'rgba(255, 255, 255, 0.05)',
  white25: 'rgba(255, 255, 255, 0.25)',
  white50: 'rgba(255, 255, 255, 0.5)',
  white50hex: '#ffffff80',
  white80: 'rgba(255, 255, 255, 0.8)',

  // Primary palette
  blue06: '#4499F7',
  blue07: '#127EF5',
  blueActive: '#0964C9', // Active button/tab background
  primaryBlue: '#0038FF',

  red06: '#F96E4C',
  orange06: '#FFA439',
  orange07: '#FF8C05',
  green06: '#62CD9F',
  green07: '#3DC087',
  yellow06: '#FDC73E',
  turquoise06: '#4BD7CE',
  turquoise09: '#1A7771',
  turquoise10: '#124F4B',
  purple01: '#E4E0FF',
  purple05: '#9180FF',
  purple06: '#7B66FF',
  magenta06: '#C95FE8',

  // Semantic
  highlight: '#FFFFFF',

  // Surfaces (common in FMS design)
  surfaceElevated: '#262626',
} as const

/** Schedule bar colors - Purple/06 and Magenta/06 at 50% opacity (legacy) */
export const scheduleColors = {
  purple: { bg: 'rgba(201, 95, 232, 0.5)', accent: '#C95FE8' },
  magenta: { bg: 'rgba(75, 215, 206, 0.5)', accent: '#4BD7CE' },
  indigo: { bg: 'rgba(123, 102, 255, 0.5)', accent: '#7B66FF' },
} as const

/** Operator assignment colors - bar bg #5764AD, stroke #6B79CB */
export const operatorAssignmentColors = {
  single: { bg: '#5764AD', accent: '#6B79CB', stroke: '#6B79CB' },
  firstOfMultiple: { bg: '#5764AD', accent: '#6B79CB', stroke: '#6B79CB' },
  secondOfMultiple: { bg: '#5764AD', accent: '#6B79CB', stroke: '#6B79CB' },
} as const

export const typography = {
  family: {
    regular: 'Inter',
    code: 'JetBrains Mono',
  },
  size: {
    body: 13,
    caption: 12,
    h2: 16,
    code: 11,
  },
  lineHeight: {
    body: 19,
    caption: 18,
    h2: '100%',
    code: '100%',
  },
  weight: {
    regular: 400,
    medium: 500,
    semibold: 600,
  },
} as const

export const borders = {
  subtle: 'rgba(255, 255, 255, 0.05)',
} as const
