import Card from '../../../components/common/Card.jsx'

const SERIES = [
  { key: 'inboundCalls', label: 'Inbound calls', color: '#4338ca' },
  { key: 'outboundCalls', label: 'Outbound calls', color: '#7c3aed' },
  { key: 'followUpCalls', label: 'Follow-up calls', color: '#c4b5fd' },
]
const CHART = { width: 900, height: 330, left: 48, top: 20, plotWidth: 828, plotHeight: 220 }

/** Format an ISO calendar date for the chart's local date labels. @param {string} value @returns {string} */
function formatDayLabel(value) {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`))
}

/** Render a responsive grouped bar chart for the selected daily call activity. @param {{activity: Array}} props @returns {JSX.Element} */
export default function CallActivityChart({ activity, className = 'mb-6' }) {
  let maxValue = 1
  const seriesTotals = { inboundCalls: 0, outboundCalls: 0, followUpCalls: 0 }
  for (const day of activity) {
    for (const series of SERIES) {
      maxValue = Math.max(maxValue, day[series.key])
      seriesTotals[series.key] += day[series.key]
    }
  }
  const roundedMax = Math.ceil(maxValue / 5) * 5 || 5
  const groupWidth = CHART.plotWidth / Math.max(activity.length, 1)
  const barWidth = Math.min(22, groupWidth * 0.19)

  /** Render one horizontal grid line and its call-count label. @param {number} tick @returns {JSX.Element} */
  function renderGridLine(tick) {
    const y = CHART.top + CHART.plotHeight - (tick / roundedMax) * CHART.plotHeight
    return <g key={tick}><line x1={CHART.left} x2={CHART.left + CHART.plotWidth} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray={tick === 0 ? undefined : '3 5'} /><text x={CHART.left - 10} y={y + 4} textAnchor="end" className="fill-slate-400" fontSize="11">{tick}</text></g>
  }
  /** Render one evenly spaced call-count value on the chart axis. @param {number} step @returns {JSX.Element} */
  function renderAxisTick(step) {
    return renderGridLine(Math.round((roundedMax * step) / 5))
  }

  /** Render the three colored series bars for one date group. @param {object} day @param {number} dayIndex @returns {JSX.Element} */
  function renderDay(day, dayIndex) {
    const center = CHART.left + groupWidth * (dayIndex + 0.5)
    const firstX = center - (barWidth * SERIES.length) / 2
    /** Render one call-type bar with a value in its accessible title. @param {object} series @param {number} seriesIndex @returns {JSX.Element} */
    function renderBar(series, seriesIndex) {
      const value = day[series.key]
      const height = (value / roundedMax) * CHART.plotHeight
      const x = firstX + seriesIndex * barWidth
      const y = CHART.top + CHART.plotHeight - height
      return <rect key={series.key} x={x} y={y} width={Math.max(3, barWidth - 3)} height={height} rx="3" fill={series.color}><title>{`${series.label}: ${value} calls on ${day.date}`}</title></rect>
    }
    return <g key={day.date}>{SERIES.map(renderBar)}<text x={center} y={CHART.top + CHART.plotHeight + 23} textAnchor="middle" className="fill-slate-500" fontSize="11">{formatDayLabel(day.date)}</text></g>
  }

  /** Render one legend key for the matching call type. @param {object} series @returns {JSX.Element} */
  function renderLegendItem(series) {
    return <span key={series.key} className="flex items-center gap-2 text-xs text-slate-600"><span aria-hidden="true" className="size-2.5 rounded-sm" style={{ backgroundColor: series.color }} />{series.label}<strong className="font-semibold text-slate-800">{seriesTotals[series.key]}</strong></span>
  }

  return <section className={className} aria-labelledby="call-activity-title">
    <div className="mb-3"><h2 id="call-activity-title" className="text-lg font-semibold text-slate-900">Call Activity by Type</h2><p className="mt-0.5 text-sm text-slate-500">Daily calls across the selected date range</p></div>
    <Card className="p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2">{SERIES.map(renderLegendItem)}</div>
      {activity.length === 0 ? <p className="py-16 text-center text-sm text-slate-500">No call activity is available for this date range.</p> : <div className="w-full overflow-x-auto"><svg role="img" aria-label="Grouped bar chart of inbound, outbound, and follow-up calls by date" viewBox={`0 0 ${CHART.width} ${CHART.height}`} className="h-auto min-w-[560px] w-full"><title>Daily call activity by type</title>{[0, 1, 2, 3, 4, 5].map(renderAxisTick)}{activity.map(renderDay)}</svg></div>}
    </Card>
  </section>
}
