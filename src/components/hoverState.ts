// Shared current hover data-point index, computed by the chart's mouseMove
// handler (x-nearest — the same logic that drives the hover halos). The custom
// tooltip reads it so it shows the SAME point as the halos. Without this the
// tooltip uses ApexCharts' own hit-test (2D-closest), which disagreed with our
// x-only hover regions. -1 = not hovering.
let currentHoverIndex = -1

export const getHoverIndex = (): number => currentHoverIndex

export const setHoverIndex = (i: number): void => {
  currentHoverIndex = i
}
