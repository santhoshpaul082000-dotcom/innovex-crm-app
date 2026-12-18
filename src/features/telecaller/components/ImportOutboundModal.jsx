import { useState } from 'react'
import Button from '../../../components/common/Button.jsx'
import Modal from '../../../components/common/Modal.jsx'
import { logError } from '../../../utils/logger.js'
import { IMPORT_FIELDS, parseImportFile, suggestColumnMapping, validateImportRows } from '../utils/importParser.js'

/** Guide local CSV/XLSX parsing, column mapping, validation, preview, and in-memory import. @param {{open: boolean, existingLeads: Array, onClose: Function, onImport: Function}} props @returns {JSX.Element|null} */
export default function ImportOutboundModal({ open, existingLeads, onClose, onImport }) {
  const [parsed, setParsed] = useState(null)
  const [mapping, setMapping] = useState({})
  const [isParsing, setIsParsing] = useState(false)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState(null)

  /** Parse a local CSV/XLSX file and infer initial field mappings. @param {Event} event @returns {Promise<void>} */
  async function handleFileChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setIsParsing(true)
    setError('')
    setSummary(null)
    try {
      const result = await parseImportFile(file)
      setParsed({ ...result, fileName: file.name })
      setMapping(suggestColumnMapping(result.headers))
    } catch (failure) {
      logError(failure, { filename: 'ImportOutboundModal.jsx', functionName: 'handleFileChange', context: 'Parsing selected outbound import file' })
      setError(failure instanceof Error ? failure.message : 'The selected file could not be read.')
      setParsed(null)
      setMapping({})
    } finally {
      setIsParsing(false)
    }
  }
  /** Map one CRM field to a spreadsheet header selected by the user. @param {string} key @param {string} value @returns {void} */
  function handleMappingChange(key, value) {
    setMapping({ ...mapping, [key]: value })
    setSummary(null)
  }
  /** Read the selected source column for one mapped CRM field. @param {string} key @returns {Function} */
  function createMappingChangeHandler(key) {
    /** Forward the select's chosen source header. @param {Event} event @returns {void} */
    function handleChange(event) { handleMappingChange(key, event.target.value) }
    return handleChange
  }
  /** Import validated preview rows and report accepted and skipped counts. @returns {void} */
  function handleImport() {
    const validRecords = []
    let skipped = 0
    for (const item of preview) {
      if (item.valid) validRecords.push(item.candidate)
      else skipped += 1
    }
    if (!validRecords.length) return
    try {
      const imported = onImport(validRecords)
      setSummary({ imported, skipped })
    } catch (failure) {
      logError(failure, { filename: 'ImportOutboundModal.jsx', functionName: 'handleImport', context: 'Adding validated outbound leads to in-memory state' })
      setError('The leads could not be added. Please try the import again.')
    }
  }
  /** Clear this dialog's file and mapping state when the user closes it. @returns {void} */
  function handleClose() {
    setParsed(null)
    setMapping({})
    setError('')
    setSummary(null)
    onClose()
  }
  /** Render one source column in the mapping selector. @param {string} header @returns {JSX.Element} */
  function renderHeaderOption(header) { return <option key={header} value={header}>{header}</option> }
  /** Render one CRM-to-file mapping control. @param {object} field @returns {JSX.Element} */
  function renderMappingField(field) {
    return <label key={field.key} className="block text-xs font-medium text-slate-600">{field.label}{field.required && <span className="ml-1 text-rose-600">*</span>}<select aria-label={`Map ${field.label}`} required={field.required} value={mapping[field.key] || ''} onChange={createMappingChangeHandler(field.key)} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="">{field.required ? 'Choose a column' : 'Skip this field'}</option>{parsed.headers.map(renderHeaderOption)}</select></label>
  }
  /** Render one validated row in the import preview. @param {object} item @returns {JSX.Element} */
  function renderPreviewRow(item) {
    return <tr key={item.sourceRowNumber} className="border-t border-slate-100"><td className="px-3 py-2 text-xs text-slate-500">{item.sourceRowNumber}</td><td className="px-3 py-2 text-sm text-slate-700">{item.candidate.fullName || '—'}</td><td className="whitespace-nowrap px-3 py-2 text-sm text-slate-700">{item.candidate.phone || '—'}</td><td className="px-3 py-2 text-xs"><span className={item.valid ? 'font-medium text-emerald-700' : 'font-medium text-rose-700'}>{item.valid ? 'Ready' : item.errors.join(' ')}</span></td></tr>
  }
  const preview = parsed ? validateImportRows(parsed.rows, mapping, existingLeads) : []
  let validCount = 0
  let duplicateCount = 0
  for (const item of preview) {
    if (item.valid) validCount += 1
    if (item.errors.some(isDuplicateError)) duplicateCount += 1
  }
  /** Check whether a preview row contains a duplicate phone error. @param {string} errorText @returns {boolean} */
  function isDuplicateError(errorText) { return errorText.includes('Duplicate phone') }
  if (!open) return null

  return <Modal open onClose={handleClose} title="Import outbound leads" contentClassName="min-h-[30rem] max-h-[94vh] max-w-3xl overflow-hidden flex flex-col">
    <div className="max-h-[84vh] space-y-5 overflow-y-auto pr-1">
      <p className="-mt-2 text-sm text-slate-500">Select a CSV or Excel file, map its columns, and review the rows before adding them to this session.</p>
      <label className="block text-sm font-medium text-slate-700">Choose file<input type="file" accept=".csv,.xlsx" aria-label="Choose CSV or XLSX file" onChange={handleFileChange} className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700" /></label>
      {isParsing && <p role="status" className="text-sm text-slate-500">Reading file locally…</p>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {parsed && <>
        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600"><strong className="font-semibold text-slate-800">{parsed.fileName}</strong><span className="mx-2 text-slate-300">·</span>{parsed.rows.length} data rows</div>
        <section><h3 className="mb-3 text-sm font-semibold text-slate-800">Map file columns</h3><div className="grid gap-3 sm:grid-cols-2">{IMPORT_FIELDS.map(renderMappingField)}</div><p className="mt-2 text-xs text-slate-500">Name and phone are required. Imported leads are assigned to your outbound queue.</p></section>
        <section><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-slate-800">Preview</h3><div className="flex gap-3 text-xs"><span className="text-emerald-700">{validCount} ready</span><span className="text-rose-700">{preview.length - validCount} invalid</span><span className="text-amber-700">{duplicateCount} duplicate phones</span></div></div><div className="overflow-x-auto rounded-lg border border-slate-200"><table className="w-full min-w-[520px] text-left"><thead className="bg-slate-50"><tr><th scope="col" className="px-3 py-2 text-[10px] uppercase text-slate-500">Row</th><th scope="col" className="px-3 py-2 text-[10px] uppercase text-slate-500">Name</th><th scope="col" className="px-3 py-2 text-[10px] uppercase text-slate-500">Phone</th><th scope="col" className="px-3 py-2 text-[10px] uppercase text-slate-500">Validation</th></tr></thead><tbody>{preview.slice(0, 8).map(renderPreviewRow)}</tbody></table></div>{preview.length > 8 && <p className="mt-1 text-xs text-slate-400">Showing the first 8 of {preview.length} rows.</p>}</section>
      </>}
      {summary && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-900/40 dark:text-white">Import complete: {summary.imported} leads added, {summary.skipped} invalid or duplicate rows skipped.</p>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><Button onClick={handleClose}>Close</Button>{parsed && <Button variant="primary" disabled={!validCount || isParsing} onClick={handleImport}>Import {validCount} valid leads</Button>}</div>
    </div>
  </Modal>
}
