// Single source of truth for series identity, colors and render types.
// Series order here is the order ApexCharts receives them — colors, curves,
// markers and y-axes all align to this order.

export const SERIES = {
  cost: { name: 'Cost', color: '#E6D45B' }, // soft yellow → area (line + tooltip dot)
  roi: { name: 'ROI confirmed', color: '#1E9E54' }, // green   → spline (smooth line)
  conversions: { name: 'Conversions', color: '#B501FE' }, // magenta → line (straight)
  cpa: { name: 'CPA', color: '#376ffe' }, // blue    → bar (column)
} as const

// Pale lemon fill for the Cost area (kept separate from the line/dot colour so
// the fill reads as a soft pastel while the line stays a touch more golden).
export const COST_FILL = '#F4E9A6'

// The Cost area's top EDGE line — a bright, saturated yellow (matching the
// reference's vivid area border, not the muted golden it used to be).
export const COST_EDGE = '#fdeeae'

// Lighter "highlight" green used for the mask/glow on the ROI spline at its
// valley point in the reference.
export const ROI_HIGHLIGHT = '#86DE5C'

// Order in which series are fed to the chart.
export const SERIES_ORDER = [
  SERIES.cost,
  SERIES.roi,
  SERIES.conversions,
  SERIES.cpa,
] as const

// Marker colour used for the square points on the area + line series.
// In the reference GIF these squares read as magenta regardless of the line
// colour, so we reuse the conversions colour for both.
export const MARKER_COLOR = SERIES.conversions.color

export const PLOT_BG = '#F9DDDE' // soft pink plot background
