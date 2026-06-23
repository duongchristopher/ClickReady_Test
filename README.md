# ClickReady Mixed Chart

A React + Vite + TypeScript replica of the ClickReady reference chart, rendered
with [ApexCharts](https://apexcharts.com/) (via `react-apexcharts`). It draws a
single mixed chart that overlays **four data sequences** on one plot.

## Quick start

```bash
npm install
npm run dev      # start the Vite dev server
npm run build    # type-check + production build
npm run preview  # preview the production build
```

## The four data sequences

The chart is initialized from four parallel sequences, each rendered with its
own shape and color:

| # | Sequence         | Render type        | Color           | Source            |
|---|------------------|--------------------|-----------------|-------------------|
| 1 | `Cost`           | area               | soft yellow     | raw values        |
| 2 | `ROI confirmed`  | spline (smooth line) | green         | raw values        |
| 3 | `Conversions`    | line (straight)    | magenta         | raw values        |
| 4 | `CPA`            | column (floating bars) | blue        | **derived** (`Cost / Conversions`) |

All four are assembled into the `series` array in
[`src/components/mockData.ts`](src/components/mockData.ts), which is what the
chart component consumes. Their names and colors live in
[`src/components/theme.ts`](src/components/theme.ts).

### How to initialize / change the data

Edit the value arrays at the top of
[`src/components/mockData.ts`](src/components/mockData.ts). There is **one number
per x-axis point**, and every array must have the same length (`POINTS`, default
`5`) — a runtime guard throws if they don't.

```ts
// src/components/mockData.ts

const POINTS = 5 // number of x-axis points

// 1. Cost (area)
const cost = [2.04, 25.85, 44.36, 55.65, 63.75]

// 2. ROI confirmed (spline, %)
const roi = [610.78, 180.50, 161.47, 56.33, 357.25]

// 3. Conversions (line)
const conversions = [3, 30, 36, 70, 90]

// 4. CPA (column) — DERIVED, do not hand-edit:
//    cost per acquisition = Cost / Conversions, at every point.
const cpa = cost.map((c, i) => c / conversions[i])
```

To change the chart's data you typically only touch `cost`, `roi`, and
`conversions`; `cpa` recomputes itself from `cost` and `conversions`.

### The x-axis (time)

Points are spaced along a time axis. Adjust the start date and spacing here:

```ts
const START = Date.UTC(2026, 5, 10) // first point (month is 0-based; 5 = June)
const DAY = 24 * 60 * 60 * 1000
const STEP = 1 * DAY                // distance between points
const POINTS = 5                    // must match the value-array lengths
```

`toPoints()` zips each value array with these dates into `{ x, y }` points. CPA
is special: it is rendered as **floating bars centered on `y = 0`**, so each bar
is built as `{ x, y: [-c/2, c/2] }` instead of a single value.

### Adding or removing points

To use a different number of points (e.g. 7), set `POINTS` and give every value
array exactly that many entries. The guard at the bottom of the file enforces
this:

```ts
for (const arr of [cost, roi, conversions, cpa]) {
  if (arr.length !== POINTS) {
    throw new Error(`Series length ${arr.length} != ${POINTS}`)
  }
}
```

### The assembled series

The four sequences are handed to ApexCharts in this order (order drives colors,
curves, markers, and axis alignment):

```ts
export const series: ApexAxisChartSeries = [
  { name: SERIES.cost.name,        type: 'area',   data: toPoints(cost) },
  { name: SERIES.roi.name,         type: 'line',   data: toPoints(roi) },        // spline via smooth curve
  { name: SERIES.conversions.name, type: 'line',   data: toPoints(conversions) },
  { name: SERIES.cpa.name,         type: 'column', data: cpaBars },
]
```

### Renaming / recoloring a sequence

Names and colors are centralized in
[`src/components/theme.ts`](src/components/theme.ts):

```ts
export const SERIES = {
  cost:        { name: 'Cost',          color: '#E6D45B' },
  roi:         { name: 'ROI confirmed', color: '#1E9E54' },
  conversions: { name: 'Conversions',  color: '#B501FE' },
  cpa:         { name: 'CPA',           color: '#376ffe' },
} as const
```

## Project structure

```
src/
  App.tsx                  # page layout: pink card + left "Tdy" rail + plot
  main.tsx                 # React entry point
  styles.css               # card / rail / hover styling
  components/
    MixedChart.tsx         # renders <ReactApexChart> with options + series
    chartOptions.ts        # ApexCharts options, hover halos, custom tooltip wiring
    mockData.ts            # the four data sequences  ← start here to change data
    theme.ts               # series names, colors, render order
    tooltip.ts             # custom tooltip markup
    hoverState.ts          # shared hovered-point index
```
