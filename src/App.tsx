import MixedChart from './components/MixedChart'

// Left "today" rail from the reference: a bold "Tdy" header tab followed by
// per-axis value tabs (percent / currency / count), then a trailing dash.
const RAIL_TABS = ['0%', '$0', '$0', '0', '0', '—']

export default function App() {
  return (
    <div className="page">
      {/* One pink card containing the rail (left) AND the plot (right). */}
      <div className="chart-card">
        {/* Decorative edit affordance from the reference (non-functional). */}
        <button className="edit-btn" type="button" aria-label="Edit chart">
          <span className="edit-btn__icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
            </svg>
          </span>
          <span className="edit-btn__caret">▾</span>
        </button>

        <aside className="rail">
          <div className="rail__tab rail__tab--head">Tdy</div>
          {RAIL_TABS.map((label, i) => (
            <div
              className={
                'rail__tab' + (label === '—' ? ' rail__tab--dash' : '')
              }
              key={i}
            >
              {label}
            </div>
          ))}
        </aside>

        <div className="plot-col">
          <MixedChart />
        </div>
      </div>
    </div>
  )
}
