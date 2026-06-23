import { SERIES } from './theme'
import { getHoverIndex } from './hoverState'

// Reads the four series values at the hovered point and renders the shared
// tooltip card seen in the reference GIF:
//   <date DD.MM.YYYY>
//   ● Cost: <2dp>   ● CPA: <2dp>   ● ROI confirmed: <2dp>   ● Conversions: <int>
//
// Note the display order (Cost, CPA, ROI confirmed, Conversions) differs from
// the series feed order (Cost, ROI, Conversions, CPA).

type ApexTooltipContext = {
  dataPointIndex: number
  w: {
    globals: {
      series: number[][]
      seriesX: number[][]
    }
  }
}

function formatDate(ts: number): string {
  const d = new Date(ts)
  const dd = String(d.getUTCDate()).padStart(2, '0')
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const yyyy = d.getUTCFullYear()
  return `${dd}.${mm}.${yyyy}`
}

function row(color: string, label: string, value: string): string {
  return (
    `<div class="cr-tooltip__row">` +
    `<span class="cr-tooltip__dot" style="background:${color}"></span>` +
    `<span class="cr-tooltip__label">${label}:</span>` +
    `<span class="cr-tooltip__val">${value}</span>` +
    `</div>`
  )
}

export function customTooltip({ dataPointIndex, w }: ApexTooltipContext): string {
  // Prefer our x-nearest hover index (set in the chart's mouseMove) so the
  // tooltip data matches the hovered point/halos; fall back to ApexCharts' own
  // index if it isn't set.
  const shared = getHoverIndex()
  const i = shared >= 0 ? shared : dataPointIndex
  // seriesX[0] holds the x (timestamp) values for the first series.
  const ts = w.globals.seriesX[0]?.[i]
  const dateStr = ts != null ? formatDate(ts) : ''

  // Series feed order: 0=Cost, 1=ROI, 2=Conversions, 3=CPA
  const cost = w.globals.series[0]?.[i]
  const roi = w.globals.series[1]?.[i]
  const conversions = w.globals.series[2]?.[i]
  // CPA is computed from Cost / Conversions rather than read from the CPA
  // series, because that series is rendered as floating (range) bars whose
  // raw values are not the CPA value.
  const cpa =
    cost != null && conversions ? cost / conversions : undefined

  const num = (v: number | undefined, dp: number) =>
    v == null ? '—' : v.toFixed(dp)
  const int = (v: number | undefined) =>
    v == null ? '—' : Math.round(v).toString()

  return (
    `<div class="cr-tooltip">` +
    `<div class="cr-tooltip__date">${dateStr}</div>` +
    row(SERIES.cost.color, SERIES.cost.name, num(cost, 2)) +
    row(SERIES.cpa.color, SERIES.cpa.name, num(cpa, 2)) +
    row(SERIES.roi.color, SERIES.roi.name, num(roi, 2)) +
    row(SERIES.conversions.color, SERIES.conversions.name, int(conversions)) +
    `</div>`
  )
}
