import assert from 'node:assert/strict'
import * as XLSX from 'xlsx'
import test from 'node:test'
import { leads } from '../src/utils/mockData.js'
import { parseCsvText, parseImportFile, suggestColumnMapping, validateImportRows } from '../src/features/telecaller/utils/importParser.js'

/** Verify CSV parsing handles escaped quotes, quoted commas, embedded newlines, and repeated headers. */
test('CSV parser reads quoted fields, multiline values, and unique column names', function testCsvParser() {
  const parsed = parseCsvText('\uFEFFName,Phone,Notes,Notes\r\n"Riya, Shah",9000112345,"Called ""after lunch""\nNeeds brochure",second\r\n')
  assert.deepEqual(parsed.headers, ['Name', 'Phone', 'Notes', 'Notes (2)'])
  assert.equal(parsed.rows[0].Name, 'Riya, Shah')
  assert.equal(parsed.rows[0].Notes, 'Called "after lunch"\nNeeds brochure')
  assert.equal(parsed.rows[0]['Notes (2)'], 'second')
  assert.throws(() => parseCsvText('Name,Phone\n"No closing quote,9000012345'), /unclosed quoted field/)
})

/** Verify header suggestions and preview validation include errors and normalized duplicate detection. */
test('column mapping validates required values and detects existing and imported duplicate phones', function testImportValidation() {
  const sourceRows = [
    { 'Lead Name': 'Nila Verma', Mobile: '9876543210', Email: 'nila@mail.example', Priority: 'High' },
    { 'Lead Name': 'Existing Lead', Mobile: leads[0].phone, Email: '' },
    { 'Lead Name': 'Duplicate Import', Mobile: '+91 98765 43210', Email: '' },
    { 'Lead Name': '', Mobile: '123', Email: 'broken' },
  ]
  const mapping = suggestColumnMapping(['Lead Name', 'Mobile', 'Email', 'Priority'])
  const preview = validateImportRows(sourceRows, mapping, leads)
  assert.equal(mapping.fullName, 'Lead Name')
  assert.equal(mapping.phone, 'Mobile')
  assert.equal(preview[0].valid, true)
  assert.equal(preview[0].candidate.phone, '+91 98765 43210')
  assert.equal(preview[0].candidate.priority, 'High')
  assert.equal(preview[1].valid, false)
  assert.equal(preview[2].valid, false)
  assert.equal(preview[3].valid, false)
  assert.ok(preview[1].errors.some(isDuplicateError))
  assert.ok(preview[2].errors.some(isDuplicateError))

  /** Identify duplicate phone messages in a validation result. @param {string} message @returns {boolean} */
  function isDuplicateError(message) { return message.includes('Duplicate phone') }
})

/** Verify local CSV and XLSX files both use the same header/record parsing contract. */
test('local CSV and Excel file parsing return mapped source rows', async function testLocalFileParsing() {
  const csvBlob = new Blob(['Name,Phone\nMina Rao,9876511111'], { type: 'text/csv' })
  Object.defineProperty(csvBlob, 'name', { value: 'leads.csv' })
  const csv = await parseImportFile(csvBlob)
  assert.deepEqual(csv.headers, ['Name', 'Phone'])
  assert.equal(csv.rows[0].Name, 'Mina Rao')

  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet([['Full Name', 'Mobile'], ['Tara Bose', '9876522222']])
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Outbound')
  const workbookBytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
  const excelBlob = new Blob([workbookBytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  Object.defineProperty(excelBlob, 'name', { value: 'leads.xlsx' })
  const excel = await parseImportFile(excelBlob)
  assert.deepEqual(excel.headers, ['Full Name', 'Mobile'])
  assert.equal(excel.rows[0].Name, undefined)
  assert.equal(excel.rows[0]['Full Name'], 'Tara Bose')
  await assert.rejects(parseImportFile(Object.assign(new Blob([]), { name: 'leads.xls' })), /Choose a \.csv or \.xlsx/)
})
