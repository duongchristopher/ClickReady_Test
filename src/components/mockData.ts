import { SERIES } from './theme'

// FIVE data points on the x-axis (matching the reference GIF), 5 days apart:
//   02.06 · 07.06 · 12.06 · 17.06 · 22.06 (2026, month index 5 = June)
// Index 2 == 12.06.2026, the reference point shown in the tooltip:
//   Cost 44.36 · Conversions 36 · CPA 1.23 · ROI confirmed 161.47
const START = Date.UTC(2026, 5, 10)
const DAY = 24 * 60 * 60 * 1000
const STEP = 1 * DAY
const POINTS = 5

// --- Primary metrics (independent, shaped to the reference curves) ---------

// Cost (area): climbs steadily left → right.
const cost = [2.04, 25.85, 44.36, 55.65, 63.75]

// Conversions (line): rises from a low start to a high right side.
const conversions = [3, 30, 36, 70, 90]

// ROI confirmed (spline, %): high on the left, descends through 12.06 to a
// valley, then recovers at the far right.
const roi = [610.78, 180.50, 161.47, 56.33, 357.25]

// --- Derived metric --------------------------------------------------------

// CPA = cost per acquisition = Cost / Conversions, consistent at EVERY point
// (44.36 / 36 = 1.23 at the reference). This ties the blue bars to real data.
const cpa = cost.map((c, i) => c / conversions[i])

const toPoints = (values: number[]) =>
  values.map((y, i) => ({ x: START + i * STEP, y }))

// CPA rendered as FLOATING bars centered on y=0: each bar spans [-c/2, +c/2] so
// its MIDDLE sits on the y=0 baseline — the grey bottom border line. Taller bar
// = higher CPA. The plot is extended a little below the border (chartOptions:
// reduced grid.padding.bottom + small negative y-axis mins) so each bar's bottom
// half shows below the border instead of being clipped.
const cpaBars = cpa.map((c, i) => ({
  x: START + i * STEP,
  y: [-c / 2, c / 2] as [number, number],
}))

// Sanity: keep arrays the same length as the date axis.
for (const arr of [cost, roi, conversions, cpa]) {
  if (arr.length !== POINTS) {
    throw new Error(`Series length ${arr.length} != ${POINTS}`)
  }
}

export const series: ApexAxisChartSeries = [
  { name: SERIES.cost.name, type: 'area', data: toPoints(cost) },
  { name: SERIES.roi.name, type: 'line', data: toPoints(roi) }, // spline via smooth curve
  { name: SERIES.conversions.name, type: 'line', data: toPoints(conversions) },
  { name: SERIES.cpa.name, type: 'column', data: cpaBars },
]
