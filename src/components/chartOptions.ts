import type { ApexOptions } from 'apexcharts'
import {
  SERIES_ORDER,
  SERIES,
  COST_FILL,
  COST_EDGE,
} from './theme'
import { customTooltip } from './tooltip'
import { getHoverIndex, setHoverIndex } from './hoverState'

// Colours in series feed order: Cost, ROI, Conversions, CPA.
const colors = SERIES_ORDER.map((s) => s.color)

// On hover, TWO shapes pop in (scale animation, .cr-halo) on each line/area
// series at the hovered point: a LARGE translucent circle (glow) in the series
// colour, with a SMALL white-stroked shape on top whose FORM differs per series
// — Cost: circle, ROI: diamond, Conversions: rectangle. CPA (bars) excluded.
// `fill` = the large translucent glow circle; `fgFill`/`stroke` = the small
// foreground shape. Conversions' foreground is a magenta-filled rect (it stands
// in for the hidden large rect); Cost/ROI are outline-only (transparent fill).
const HOVER_SERIES = [
  { seriesIndex: 0, fill: 'rgba(230, 212, 91, 0.30)', shape: 'circle', fgFill: 'transparent', stroke: '#ffffff' }, // Cost (yellow)
  { seriesIndex: 1, fill: 'rgba(30, 158, 84, 0.30)', shape: 'diamond', fgFill: 'transparent', stroke: '#ffffff' }, // ROI (green)
  { seriesIndex: 2, fill: 'rgba(204, 43, 166, 0.30)', shape: 'rect', fgFill: SERIES.conversions.color, stroke: '#ffffff' }, // Conversions (pink)
]

// Track which point's halos are currently shown so we don't redraw (and restart
// the animation) on every mouse event for the same point — avoids flicker.
// -1 = nothing shown. haloClearTimer holds the pending "scale-out then remove".
let activeHaloIndex = -1
let haloClearTimer: number | undefined

// Hide the Conversions (series index 2) marker at `hiddenIndex` and show the
// rest, so the hovered point's large rectangle gives way to the small white
// halo rect. -1 shows them all (used on un-hover). The change is animated by a
// CSS opacity transition on .apexcharts-marker[index='2'].
function setConvMarkerVisibility(chartContext: any, hiddenIndex: number) {
  const baseEl = chartContext?.w?.globals?.dom?.baseEl
  if (!baseEl) return
  baseEl
    .querySelectorAll('.apexcharts-marker[index="2"]')
    .forEach((m: any) => {
      m.style.opacity = m.getAttribute('j') === String(hiddenIndex) ? '0' : '1'
    })
}

// Drawn imperatively via the annotations API so it doesn't re-render the chart.
// For each series the circle is added first then the diamond, so the diamond
// renders on top of its circle.
function drawHoverHalos(chartContext: any, dataPointIndex: number) {
  if (dataPointIndex == null || dataPointIndex < 0) return
  if (dataPointIndex === activeHaloIndex) return
  activeHaloIndex = dataPointIndex
  // Cancel any in-progress scale-out so re-hovering redraws immediately.
  if (haloClearTimer) {
    clearTimeout(haloClearTimer)
    haloClearTimer = undefined
  }
  chartContext.clearAnnotations()
  HOVER_SERIES.forEach(({ seriesIndex, fill, shape, fgFill, stroke }) => {
    const point = chartContext.w.config.series[seriesIndex]?.data?.[dataPointIndex]
    if (!point) return
    const base = { x: point.x, y: point.y, yAxisIndex: seriesIndex }
    // Large translucent circle (glow)...
    chartContext.addPointAnnotation(
      {
        ...base,
        marker: {
          size: 16,
          shape: 'circle',
          fillColor: fill,
          strokeColor: 'transparent',
          strokeWidth: 0,
          cssClass: 'cr-halo',
        },
      },
      false,
    )
    // ...with a small white-stroked shape on top (circle / diamond / rect).
    chartContext.addPointAnnotation(
      {
        ...base,
        marker: {
          size: 3.75, // 0.75x of 5
          shape,
          fillColor: fgFill,
          strokeColor: stroke,
          strokeWidth: 2,
          cssClass: 'cr-halo',
        },
      },
      false,
    )
  })
  // Hide the large persistent rect at this point so the small white halo rect
  // stands in its place.
  setConvMarkerVisibility(chartContext, dataPointIndex)
  // Thin the green ROI line at the highest-CPA / lowest-ROI point.
  setRoiLineWidth(chartContext, dataPointIndex)
  // Keep the tooltip's data in sync even when ApexCharts wouldn't re-render it.
  refreshTooltipContent(chartContext)
}

// On leaving a point/chart: play the scale-out by swapping each halo's inline
// `animation` to cr-halo-pop-out. Setting it to 'none' + forcing a reflow first
// guarantees the animation re-triggers even though the scale-in already ran.
// Then remove the annotations once the scale-out has played.
function clearHoverHalos(chartContext: any) {
  if (activeHaloIndex === -1) return
  activeHaloIndex = -1
  setRoiLineWidth(chartContext, -1) // restore the green line to full width
  const halos = document.querySelectorAll('.cr-halo')
  if (!halos.length) {
    chartContext.clearAnnotations()
    setConvMarkerVisibility(chartContext, -1) // restore all large rects
    return
  }
  halos.forEach((el: any) => {
    el.style.animation = 'none'
    void el.getBoundingClientRect() // force reflow so the next animation restarts
    el.style.animation = 'cr-halo-pop-out 200ms ease-in forwards'
  })
  if (haloClearTimer) clearTimeout(haloClearTimer)
  haloClearTimer = window.setTimeout(() => {
    chartContext.clearAnnotations()
    // Restore the large rect after the small white rect has scaled out.
    setConvMarkerVisibility(chartContext, -1)
    haloClearTimer = undefined
  }, 240)
}

// Make each CPA bar's stroke 3-sided (top + left + right, NO bottom): the bar
// path closes with a 'Z'/'z' along its bottom edge; removing that token leaves
// the path open, so SVG still FILLS the bar (it closes the fill implicitly) but
// the STROKE only follows the drawn edges (left, top, right). Our CPA bars are
// FLOATING columns, so their class is apexcharts-rangebar-area (not -bar-area),
// and borderRadius is 0 so the path is a clean rect whose trailing token opens
// the bottom. Re-applied on every (re)render since ApexCharts rebuilds the paths.
function openCpaBarBottoms(chartContext: any) {
  const baseEl = chartContext?.w?.globals?.dom?.baseEl
  if (!baseEl) return
  baseEl
    .querySelectorAll('.apexcharts-rangebar-area, .apexcharts-bar-area')
    .forEach((p: any) => {
      const d = p.getAttribute('d')
      if (d && /z\s*$/i.test(d)) {
        p.setAttribute('d', d.replace(/\s*z\s*$/i, ''))
      }
    })
}

// ROI series name as it appears in the .apexcharts-series[seriesName] attribute
// (spaces/specials are escaped to 'x' by ApexCharts).
const ROI_SERIES_NAME = SERIES.roi.name.replace(/[^a-zA-Z0-9]/g, 'x')

// The green ROI line is drawn FULL width while hovering the point with the
// HIGHEST CPA or the LOWEST ROI, and 0.3x width while hovering any other point
// (full again on un-hover). These indices come from the data (CPA = the floating
// bar's height; ROI = the line value). Cached.
let roiThinIndices: { maxCpa: number; minRoi: number } | null = null
function getRoiThinIndices(chartContext: any) {
  if (roiThinIndices) return roiThinIndices
  const s = chartContext?.w?.config?.series
  const roi = (s?.[1]?.data ?? []).map((d: any) => d.y)
  const cpa = (s?.[3]?.data ?? []).map((d: any) =>
    Array.isArray(d.y) ? d.y[1] - d.y[0] : d.y,
  )
  roiThinIndices = {
    maxCpa: cpa.length ? cpa.indexOf(Math.max(...cpa)) : -1,
    minRoi: roi.length ? roi.indexOf(Math.min(...roi)) : -1,
  }
  return roiThinIndices
}

// Set the ROI line's stroke width based on the hovered point (-1 = un-hover →
// full width). Done via the DOM so it doesn't re-render the chart.
function setRoiLineWidth(chartContext: any, dataPointIndex: number) {
  const baseEl = chartContext?.w?.globals?.dom?.baseEl
  const group = baseEl?.querySelector(
    `.apexcharts-series[seriesName="${ROI_SERIES_NAME}"]`,
  )
  if (!group) return
  const { maxCpa, minRoi } = getRoiThinIndices(chartContext)
  const base = chartContext?.w?.config?.stroke?.width?.[1] ?? 5.5
  // Full width on un-hover (-1) and at the highest-CPA / lowest-ROI point; 0.3x
  // while hovering any other point.
  const special = dataPointIndex === maxCpa || dataPointIndex === minRoi
  const width = dataPointIndex < 0 || special ? base : base * 0.3
  group
    .querySelectorAll('.apexcharts-line')
    .forEach((p: any) => p.setAttribute('stroke-width', String(width)))
}

// Force the custom tooltip's CONTENT to match our hover index. ApexCharts only
// re-renders the tooltip when ITS own (2D-closest) index changes, so when our
// x-nearest index changes but ApexCharts' does not (e.g. moving onto the first
// point), the tooltip would otherwise keep showing the previous point's data.
function refreshTooltipContent(chartContext: any) {
  const ttEl = chartContext?.w?.globals?.dom?.baseEl?.querySelector(
    '.apexcharts-tooltip',
  )
  if (!ttEl) return
  ttEl.innerHTML = customTooltip({
    dataPointIndex: getHoverIndex(),
    w: chartContext.w,
  } as any)
}

export const options: ApexOptions = {
  chart: {
    type: 'line',
    // Chart height drives EVERYTHING: the rail's 7 flex:1 tabs each take
    // (height-4)/7, so 270 -> ~38px tabs. Shrinking this shrinks the tabs.
    // If you change it, also update: .chart-card width (keep ~1.717 aspect),
    // .chart-plot::before bottom, and grid.padding.bottom below. Keep this in
    // sync with the height prop in MixedChart.tsx.
    height: 270,
    background: 'transparent',
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    toolbar: { show: false },
    zoom: { enabled: false },
    animations: { enabled: true, speed: 400 },
    // ApexCharts adds 15px of slack below the plot by default; drop it so the
    // data baseline can reach the grey bottom border.
    parentHeightOffset: 0,
    events: {
      // Activate the point whose X is NEAREST the cursor — so each point owns
      // the x-range up to the midpoint with its neighbours (point 1: left
      // edge..mid(1,2); point 2: mid(1,2)..mid(2,3); ...; point 5:
      // mid(4,5)..right). We compute this from X only (ApexCharts' own capture
      // also weighs Y, which gave the wrong hover area). seriesXvalues are the
      // points' grid-relative pixel X; we scale them to screen via the grid
      // rect. drawHoverHalos' guard keeps the halos stable within a range and
      // only switches them when the cursor crosses a midpoint.
      mouseMove(event, chartContext) {
        const w = chartContext?.w
        const grid = w?.globals?.dom?.baseEl?.querySelector('.apexcharts-grid')
        const xs = w?.globals?.seriesXvalues?.[0]
        const gridWidth = w?.globals?.gridWidth
        if (!grid || !xs || !xs.length || !gridWidth) return
        const rect = grid.getBoundingClientRect()
        const clientX = event?.clientX ?? event?.touches?.[0]?.clientX
        if (!rect.width || clientX == null) return
        // NOTE: the hover background swap now lives in CSS (.chart-card:hover /
        // body:has(.chart-card:hover) in styles.css), so the WHOLE card — rail
        // labels, edit button and plot — counts as the hover zone. This handler
        // only drives the x-nearest hover halos + tooltip.
        const scale = rect.width / gridWidth
        let nearest = -1
        let min = Infinity
        for (let i = 0; i < xs.length; i++) {
          if (typeof xs[i] !== 'number') continue
          const dist = Math.abs(clientX - (rect.left + xs[i] * scale))
          if (dist < min) {
            min = dist
            nearest = i
          }
        }
        // Share this index so the tooltip shows the SAME point as the halos.
        setHoverIndex(nearest)
        drawHoverHalos(chartContext, nearest)
      },
      // Scale the halos out when the cursor leaves the chart.
      mouseLeave(_event, chartContext) {
        // Left the chart → drop the hover halos/tooltip. (The background colours
        // are handled in CSS off .chart-card:hover.)
        setHoverIndex(-1)
        clearHoverHalos(chartContext)
      },
      // Open the CPA bars' bottom edge (3-sided stroke) after each (re)render.
      // animationEnd covers the initial grow animation; mounted/updated cover
      // renders without animation.
      mounted(chartContext) {
        openCpaBarBottoms(chartContext)
      },
      updated(chartContext) {
        openCpaBarBottoms(chartContext)
      },
      animationEnd(chartContext) {
        openCpaBarBottoms(chartContext)
      },
    },
  },

  colors,

  // Per-series render shape:
  //   Cost  → straight area
  //   ROI   → monotone-cubic spline. NOT 'smooth': ApexCharts' smooth eases the
  //           tangents at the first/last points (rounded top, flattened end),
  //           whereas the reference plunges steeply out of the first point and
  //           keeps rising steeply into the last. monotoneCubic hugs the data
  //           with tight, steep endpoints and no overshoot.
  //   Conv  → straight line
  //   CPA   → column (width ignored)
  stroke: {
    // Cost area edge is smooth/curved (reference rounds it at point 3) but uses
    // monotoneCubic, NOT 'smooth' — 'smooth' overshoots and makes the edge wavy;
    // monotoneCubic gives a clean smooth concave edge with no bumps.
    // ROI is the monotone-cubic spline, Conversions stays a straight line.
    curve: ['monotoneCubic', 'monotoneCubic', 'straight', 'straight'],
    // Cost line 2, ROI bold 7, Conversions 2.5, CPA columns get a thin border.
    width: [2, 5.5, 2.5, 1.0],
    // Round the line endpoints so the bold green ROI curve gets the rounded
    // start/end caps from the reference. lineCap is global (all lines), but it's
    // really only visible on the thick green line.
    lineCap: 'round',
    // Line colours per series; the CPA column border is white (reference look).
    colors: [COST_EDGE, SERIES.roi.color, SERIES.conversions.color, '#ffffff'],
  },

  fill: {
    // Cost area gets a dedicated pale-lemon fill; others keep their colour.
    type: ['solid', 'solid', 'solid', 'solid'],
    colors: [COST_FILL, SERIES.roi.color, SERIES.conversions.color, SERIES.cpa.color],
    opacity: [0.6, 1, 1, 0.9],
  },

  // Conversions shows a LARGE persistent magenta rectangle with NO stroke in the
  // normal state. On hover that point's marker is hidden (hover.size 0) and the
  // animated hover halo draws a small white-stroked magenta rect in its place —
  // so it reads as the large rect shrinking to a small white-stroked one (and
  // restoring on un-hover). Cost/ROI have no persistent marker.
  markers: {
    size: [0, 0, 6.4, 0], // 0.8x of 8
    colors,
    strokeColors: '#ffffff',
    strokeWidth: 0,
    shape: 'square',
    // Keep hover size == base so ApexCharts doesn't resize the marker on hover;
    // we hide/show the active one ourselves via opacity (setConvMarkerVisibility).
    hover: { size: 6.4 },
  },

  states: {
    hover: { filter: { type: 'none' } },
    active: { filter: { type: 'none' } },
  },

  plotOptions: {
    bar: {
      // Narrow with only 5 categories so the columns read as short dashes.
      columnWidth: '40%',
      // 0 so the bar path is a clean rect — needed for openCpaBarBottoms to
      // reliably open the bottom edge (rounded corners rewrite the path).
      borderRadius: 4.5,
    },
  },

  dataLabels: { enabled: false },

  legend: { show: false },

  // The gray rectangle framing the plot is drawn with a CSS border on the
  // chart container (.chart-plot, ::before bottom = 40px). Baseline math: the
  // y=0 line sits at padding.bottom + 13px above the container bottom, so 27+13
  // = 40 would put it on the border. We instead drop padding by ~10px (27 -> 17)
  // so the PLOT extends ~10px BELOW the border, giving room for the bottom half
  // of the floating CPA bars. Every y-axis min is then nudged negative by the
  // same 10px-worth (see yaxis) so y=0 — and the yellow/green/pink curves — stay
  // exactly on the border. Plot height ≈ 220px, so 10px ≈ max/22 in axis units.
  grid: {
    show: false,
    padding: { top: 10, right: 10, bottom: 17, left: 10 },
  },

  xaxis: {
    type: 'datetime',
    labels: { show: false },
    axisBorder: { show: false },
    axisTicks: { show: false },
    tooltip: { enabled: false },
    // No crosshair: the grey vertical line that used to appear on hover is
    // hidden (the tooltip + coloured hover circle are enough).
    crosshairs: { show: false },
  },

  // One independent y-axis per series so the wildly different scales each
  // render at a sensible height. Ranges MUST contain the full data range of
  // their series (mockData.ts) or the line clips and the spline flies off
  // screen. All hidden to keep the clean look of the reference.
  //   Cost        data ~2 .. 64
  //   ROI         data ~56 .. 611  (min pushed negative so the valley lifts
  //                                 off the baseline like the reference)
  //   Conversions data ~3 .. 90
  //   CPA = Cost/Conversions ~0.7 .. 1.2
  // Each min is nudged negative by ~10px-worth (= -max * 10 / 220) so that, with
  // the plot now extending ~10px below the grey border (grid.padding above),
  // every series' y=0 — and therefore the yellow/green/pink curves — stays on
  // the exact same pixels as before. The extra room below y=0 is where the CPA
  // bars' bottom halves render.
  yaxis: [
    { seriesName: 'Cost', show: false, min: -3.18, max: 70 },
    // ROI max chosen so 180.5 maps to the same height as Conversions 30
    // (30/112), making the green spline cross the magenta line AT point 2.
    { seriesName: 'ROI confirmed', show: false, min: -30.6, max: 674 },
    { seriesName: 'Conversions', show: false, min: -5.1, max: 112 },
    // CPA bars are FLOATING, centered on y=0 (the border). min just needs to sit
    // below the deepest bar bottom (-cpa/2 ≈ -0.62); the large max keeps bars short.
    { seriesName: 'CPA', show: false, min: -0.77, max: 17 },
  ],

  tooltip: {
    shared: true,
    intersect: false,
    followCursor: true,
    custom: customTooltip,
  },
}
