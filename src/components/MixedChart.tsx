import ReactApexChart from 'react-apexcharts'
import { options } from './chartOptions'
import { series } from './mockData'

export default function MixedChart() {
  return (
    <div className="chart-plot">
      <ReactApexChart
        options={options}
        series={series}
        type="line"
        height={270}
      />
    </div>
  )
}
