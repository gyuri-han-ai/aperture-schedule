# Dragonfruit Design System Tokens

Design tokens extracted from the [Dragonfruit Design System](https://www.figma.com/design/VJjnW0snUdPH22QYX5oi3l/Dragonfruit-Design-System) in Figma.

## Usage

```ts
import { colors, borders, scheduleColors, typography } from './design-tokens/dragonfruit'

// Colors
colors.background     // #1C1C1C
colors.black01       // #121212
colors.blue06        // #4499F7 - Primary blue
colors.purple06      // #7B66FF
colors.magenta06     // #C95FE8

// Borders
borders.subtle       // rgba(255, 255, 255, 0.05)

// Schedule-specific
scheduleColors.purple   // { bg, accent }
scheduleColors.magenta  // { bg, accent }

// Typography
typography.family.regular  // 'Inter'
typography.size.body       // 13
```

CSS variables are also available via `@import "./design-tokens/index.css"`:
- `--df-background`, `--df-blue-06`, etc.
