import Card from '../../../components/common/Card.jsx'

/** Render lead conversion stages with counts, proportional widths, and conversion rates. @param {{stages: Array}} props @returns {JSX.Element} */
export default function LeadConversionFunnel({ stages, className = 'mb-6' }) {
  const firstCount = stages[0]?.count || 0
  const stageColors = ['#312e81', '#4338ca', '#6d28d9', '#8b5cf6']

  /** Render a funnel stage bar scaled to the selected lead total. @param {object} stage @param {number} index @returns {JSX.Element} */
  function renderStage(stage, index) {
    const percentage = firstCount ? Math.round((stage.count / firstCount) * 100) : 0
    const width = firstCount ? Math.max(stage.count ? 8 : 0, percentage) : 0
    return <div key={stage.stage} className="grid grid-cols-[92px_1fr_52px] items-center gap-3 sm:grid-cols-[112px_1fr_64px]">
      <span className="text-xs font-medium text-slate-600 sm:text-sm">{stage.stage}</span>
      <div className="h-9 overflow-hidden rounded-lg bg-slate-100"><div className="flex h-full items-center rounded-lg px-3 text-xs font-semibold text-white transition-all duration-500" style={{ width: `${width}%`, minWidth: stage.count ? '44px' : 0, backgroundColor: stageColors[index] }}>{percentage}%</div></div>
      <span className="text-right text-sm font-semibold tabular-nums text-slate-800">{stage.count}</span>
    </div>
  }

  return <section className={className} aria-labelledby="conversion-funnel-title">
    <div className="mb-3"><h2 id="conversion-funnel-title" className="text-lg font-semibold text-slate-900">Lead Conversion Funnel</h2><p className="mt-0.5 text-sm text-slate-500">Progression from new enquiries through closed leads</p></div>
    <Card className="space-y-3 p-4 sm:p-6">{stages.map(renderStage)}{firstCount === 0 && <p className="py-4 text-center text-sm text-slate-500">No leads were created during this date range.</p>}</Card>
  </section>
}
