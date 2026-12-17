import { normalizePhoneNumber } from './telecallerData.js'

export const IMPORT_FIELDS = [
  { key: 'fullName', label: 'Lead name', required: true },
  { key: 'phone', label: 'Phone number', required: true },
  { key: 'email', label: 'Email', required: false },
  { key: 'interestedProgram', label: 'Interested program', required: false },
  { key: 'location', label: 'Location', required: false },
  { key: 'priority', label: 'Priority', required: false },
  { key: 'notes', label: 'Notes', required: false },
]
const VALID_PRIORITIES = new Set(['High', 'Medium', 'Low'])
const MAX_FILE_SIZE = 10 * 1024 * 1024
const MAX_IMPORT_ROWS = 2000

/** Convert a matrix of spreadsheet cells to unique headers and source-row objects. @param {Array<Array<unknown>>} matrix @returns {{headers: string[], rows: Array<object>}} */
function matrixToRecords(matrix) {
  const [headerCells = [], ...dataRows] = matrix
  const headers = []
  const headerCounts = new Map()
  for (let index = 0; index < headerCells.length; index += 1) {
    const base = String(headerCells[index] ?? '').trim() || `Column ${index + 1}`
    const count = (headerCounts.get(base) || 0) + 1
    headerCounts.set(base, count)
    headers.push(count === 1 ? base : `${base} (${count})`)
  }
  if (!headers.length) throw new Error('The selected file does not contain a header row.')
  const rows = []
  for (const cells of dataRows.slice(0, MAX_IMPORT_ROWS)) {
    const record = Object.create(null)
    let hasValue = false
    for (let index = 0; index < headers.length; index += 1) {
      const value = String(cells[index] ?? '').trim()
      record[headers[index]] = value
      if (value) hasValue = true
    }
    if (hasValue) rows.push(record)
  }
  return { headers, rows }
}

/** Parse CSV text with quoted commas, escaped quotes, CRLF, and embedded line breaks. @param {string} text @returns {{headers: string[], rows: Array<object>}} */
export function parseCsvText(text) {
  const source = String(text || '').replace(/^\uFEFF/, '')
  const matrix = []
  let row = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') { cell += '"'; index += 1 }
      else if (character === '"') quoted = false
      else cell += character
    } else if (character === '"' && cell.length === 0) quoted = true
    else if (character === ',') { row.push(cell); cell = '' }
    else if (character === '\n') { row.push(cell.replace(/\r$/, '')); matrix.push(row); row = []; cell = '' }
    else cell += character
  }
  if (quoted) throw new Error('The CSV file contains an unclosed quoted field.')
  if (cell.length || row.length) { row.push(cell.replace(/\r$/, '')); matrix.push(row) }
  return matrixToRecords(matrix)
}

/** Parse a selected CSV or XLSX file in the browser without sending it to a service. @param {File} file @returns {Promise<{headers: string[], rows: Array<object>}>} */
export async function parseImportFile(file) {
  if (!file || !/\.(csv|xlsx)$/i.test(file.name || '')) throw new Error('Choose a .csv or .xlsx file.')
  if (file.size > MAX_FILE_SIZE) throw new Error('Files must be 10 MB or smaller.')
  if (/\.csv$/i.test(file.name)) return parseCsvText(await file.text())
  /** Load the spreadsheet reader only when the user selects an Excel file. @returns {Promise<object>} */
  async function loadSpreadsheetReader() { return import('xlsx') }
  const XLSX = await loadSpreadsheetReader()
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false })
  const firstSheet = workbook.SheetNames[0]
  if (!firstSheet) throw new Error('The Excel workbook does not contain a worksheet.')
  return matrixToRecords(XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { header: 1, defval: '', raw: false }))
}

/** Suggest field-to-column mappings from common spreadsheet header names. @param {string[]} headers @returns {object} */
export function suggestColumnMapping(headers) {
  const aliases = {
    fullName: ['name', 'lead name', 'full name', 'customer name'],
    phone: ['phone', 'phone number', 'mobile', 'mobile number', 'contact'],
    email: ['email', 'email address'],
    interestedProgram: ['course', 'program', 'interested program', 'course interested'],
    location: ['location', 'city', 'address'],
    priority: ['priority'],
    notes: ['notes', 'comments'],
  }
  const mapping = {}
  for (const field of IMPORT_FIELDS) {
    const normalizedAliases = aliases[field.key]
    const match = headers.find(matchesHeader)
    if (match) mapping[field.key] = match
    /** Match a spreadsheet header against aliases for the current target field. @param {string} header @returns {boolean} */
    function matchesHeader(header) { return normalizedAliases.includes(header.trim().toLowerCase()) }
  }
  return mapping
}

/** Map source values, normalize phones, detect duplicates, and report every row validation error. @param {Array<object>} sourceRows @param {object} mapping @param {Array<object>} existingLeads @returns {Array<object>} */
export function validateImportRows(sourceRows, mapping, existingLeads) {
  const existingPhones = new Set()
  const importedPhones = new Set()
  for (const lead of existingLeads) {
    const phone = normalizePhoneNumber(lead.phone)
    if (phone) existingPhones.add(phone)
  }
  const preview = []
  for (let index = 0; index < sourceRows.length; index += 1) {
    const source = sourceRows[index]
    const candidate = Object.create(null)
    for (const field of IMPORT_FIELDS) candidate[field.key] = String(mapping[field.key] ? source[mapping[field.key]] ?? '' : '').trim()
    const normalizedPhone = normalizePhoneNumber(candidate.phone)
    const errors = []
    if (!candidate.fullName) errors.push('Name is required.')
    if (!normalizedPhone) errors.push('Valid 10-digit Indian mobile number required.')
    if (candidate.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate.email)) errors.push('Email format is invalid.')
    if (candidate.priority && !VALID_PRIORITIES.has(candidate.priority)) errors.push('Priority must be High, Medium, or Low.')
    if (normalizedPhone && (existingPhones.has(normalizedPhone) || importedPhones.has(normalizedPhone))) errors.push('Duplicate phone number.')
    if (normalizedPhone && errors.length === 0) importedPhones.add(normalizedPhone)
    candidate.phone = normalizedPhone || candidate.phone
    if (!candidate.priority) candidate.priority = 'Medium'
    preview.push({ sourceRowNumber: index + 2, candidate, errors, valid: errors.length === 0 })
  }
  return preview
}
