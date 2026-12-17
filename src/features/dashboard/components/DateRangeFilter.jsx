import { useState } from 'react'
import { CalendarDays, RotateCcw } from 'lucide-react'
import Button from '../../../components/common/Button.jsx'
import Input from '../../../components/common/Input.jsx'
import { getDefaultDateRange, isValidDateRange } from '../utils/dashboardData.js'

/** Collect and validate inclusive dashboard date filters before applying them. @param {{value: {from: string, to: string}, onApply: Function, onReset: Function}} props @returns {JSX.Element} */
export default function DateRangeFilter({ value, onApply, onReset, className = 'mb-6' }) {
  const [draft, setDraft] = useState(value)
  const [error, setError] = useState('')

  /** Update one draft date endpoint without applying the range yet. @param {string} key @param {string} nextValue @returns {void} */
  function handleChange(key, nextValue) {
    setDraft({ ...draft, [key]: nextValue })
    setError('')
  }
  /** Read the from-date input and update the range draft. @param {Event} event @returns {void} */
  function handleFromChange(event) { handleChange('from', event.target.value) }
  /** Read the to-date input and update the range draft. @param {Event} event @returns {void} */
  function handleToChange(event) { handleChange('to', event.target.value) }
  /** Validate the draft range and report a helpful message for invalid dates. @returns {void} */
  function handleApply() {
    if (!isValidDateRange(draft)) {
      setError('Enter valid dates and make sure the start date is not after the end date.')
      return
    }
    setError('')
    onApply(draft)
  }
  /** Restore the current month's default reporting period. @returns {void} */
  function handleReset() {
    const nextRange = getDefaultDateRange()
    setDraft(nextRange)
    setError('')
    onReset(nextRange)
  }

  return <section aria-label="Dashboard date range" className={`${className} rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex sm:flex-wrap sm:items-end sm:gap-4 sm:p-5`}>
    <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700 sm:mb-0 sm:mr-auto"><CalendarDays size={17} className="text-indigo-600" />Filter dashboard data</div>
    <label className="mb-3 block text-xs font-medium text-slate-600 sm:mb-0">From date<Input type="date" aria-label="From date" value={draft.from} onChange={handleFromChange} className="mt-1.5 h-10 sm:w-40" /></label>
    <label className="mb-4 block text-xs font-medium text-slate-600 sm:mb-0">To date<Input type="date" aria-label="To date" value={draft.to} onChange={handleToChange} className="mt-1.5 h-10 sm:w-40" /></label>
    <div className="flex gap-2"><Button variant="primary" onClick={handleApply}>Apply filter</Button><Button onClick={handleReset}><RotateCcw size={15} />Reset</Button></div>
    {error && <p role="alert" className="mt-3 basis-full text-sm text-rose-700">{error}</p>}
  </section>
}
