import { CheckCircle2, Sparkles, TrendingUp, AlertTriangle, Lightbulb, X } from 'lucide-react'
import Modal from './Modal.jsx'
import Button from './Button.jsx'

/** Display a mock AI-generated CRM performance and follow-up report. @param {{open: boolean, onClose: Function}} props @returns {JSX.Element|null} */
export default function AiAnalyzeModal({ open, onClose }) {
  if (!open) return null
  return (
    <Modal open={open} onClose={onClose} title="AI CRM Analysis" contentClassName="!max-w-5xl max-h-[82vh] overflow-y-auto pipeline-scrollbar-hidden">
      <div className="-mt-2 mb-5 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
        <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <Sparkles size={16} className="text-indigo-600 dark:text-indigo-400" />
          <span>Generated from current session CRM snapshot (mock insights)</span>
        </div>
        <button type="button" onClick={onClose} aria-label="Close AI analysis" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
          <X size={18} />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-800/60 dark:bg-indigo-950/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">Lead Performance</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">68%</p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Active engagement across Inbound &amp; Outbound queues.</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-800/60 dark:bg-amber-950/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">Follow-up Health</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">9 Overdue</p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">3 High-priority follow-ups need immediate callback today.</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800/60 dark:bg-emerald-950/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Conversion Trend</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">+14%</p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Walked-in to Registration velocity vs. prior period.</p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <TrendingUp size={16} className="text-indigo-600 dark:text-indigo-400" /> Key Insights &amp; Trends
          </h3>
          <ul className="mt-2.5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />Inbound &amp; Referral leads show the highest Walked-in conversion rate.</li>
            <li className="flex items-start gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />Peak call connection window is between 10:30 and 15:30 local time.</li>
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" /> Follow-up Analysis
          </h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Several pending follow-ups in the <span className="font-medium text-slate-800 dark:text-slate-100">Follow-up</span> stage have passed their scheduled time. Reassigning idle leads or batching morning callbacks can reduce overdue backlog by ~40%.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Lightbulb size={16} className="text-violet-600 dark:text-violet-400" /> Recommendations
          </h3>
          <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
            <li>1. Prioritize High-priority expired follow-ups before noon.</li>
            <li>2. Hand off qualified Walked-in leads to Counsellors with available capacity.</li>
            <li>3. Review Registration leads pending closure with the Center Coordinator.</li>
          </ul>
        </section>
      </div>

      <div className="mt-5 flex justify-end">
        <Button type="button" variant="primary" onClick={onClose}>Close Report</Button>
      </div>
    </Modal>
  )
}
