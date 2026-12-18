import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { filterLeads, findLeadById, findUserById, getCommentsByLeadId, getFollowupsByLeadId } from '../src/utils/mockData.js'

const dataDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data')
const readData = (file) => JSON.parse(readFileSync(resolve(dataDirectory, file), 'utf8'))
const users = readData('users.json')
const leads = readData('leads.json')
const comments = readData('comments.json')
const followups = readData('followups.json')
const assignments = readData('assignments.json')
const notifications = readData('notifications.json')
const dashboard = readData('dashboard.json')
const userIds = new Set(users.map((user) => user.userId))
const leadIds = new Set(leads.map((lead) => lead.leadId))
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
const validTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

function assertUniqueIds(records, key) {
  const ids = records.map((record) => record[key])
  assert.ok(ids.every((id) => typeof id === 'string' && id.length > 0), `${key} values must be present`)
  assert.equal(new Set(ids).size, ids.length, `${key} values must be unique`)
}

test('all required JSON datasets parse and have unique collection IDs', () => {
  assert.equal(users.length, 8)
  assert.ok(leads.length >= 30)
  for (const [records, key] of [[users,'userId'],[leads,'leadId'],[comments,'commentId'],[followups,'followUpId'],[assignments,'assignmentId'],[notifications,'notificationId']]) {
    assertUniqueIds(records, key)
  }
  assert.ok(Array.isArray(dashboard.callActivity))
})

test('users and leads have complete fields and valid fictional contact details', () => {
  const roles = new Set(['Telecaller', 'Counsellor', 'Center Coordinator'])
  const sources = new Set(['Inbound', 'Outbound', 'Meta', 'Website', 'Referral'])
  const statuses = new Set(['New / Initial', 'New Lead', 'Follow-up', 'Walked-in', 'Registration', 'Closed'])
  const priorities = new Set(['High', 'Medium', 'Low'])
  for (const user of users) {
    for (const field of ['fullName','email','phone','role','avatar']) assert.ok(user[field], `User ${user.userId} missing ${field}`)
    assert.ok(roles.has(user.role))
    assert.equal(typeof user.active, 'boolean')
    assert.match(user.email, /^[^\s@]+@[^\s@]+\.example$/)
    assert.match(user.phone.replace(/[\s-]/g, ''), /^\+91[6-9]\d{9}$/)
  }
  for (const lead of leads) {
    for (const field of ['fullName','phone','email','leadSource','leadStatus','priority','assignedSalespersonId','createdDate','followUpDate','followUpTime','interestedProgram','location','notes']) assert.ok(lead[field], `Lead ${lead.leadId} missing ${field}`)
    assert.match(lead.phone.replace(/[\s-]/g, ''), /^\+91[6-9]\d{9}$/)
    assert.match(lead.email, /^[^\s@]+@[^\s@]+\.example$/)
    assert.ok(sources.has(lead.leadSource))
    assert.ok(statuses.has(lead.leadStatus))
    assert.ok(priorities.has(lead.priority))
    assert.ok(userIds.has(lead.assignedSalespersonId))
    assert.ok(['Telecaller', 'Counsellor'].includes(findUserById(lead.assignedSalespersonId).role))
    assert.ok(validDate(lead.createdDate) && validDate(lead.followUpDate))
    assert.ok(validTime(lead.followUpTime))
  }
})

test('comments, follow-ups, assignments, and notifications reference valid records', () => {
  for (const comment of comments) {
    assert.ok(leadIds.has(comment.leadId) && userIds.has(comment.userId))
    assert.ok(comment.commentText && validDate(comment.createdDate) && validTime(comment.createdTime))
  }
  const followupStatuses = new Set(['Pending', 'Completed', 'Expired'])
  for (const followup of followups) {
    assert.ok(leadIds.has(followup.leadId) && userIds.has(followup.assignedUserId))
    assert.ok(followupStatuses.has(followup.status))
    assert.ok(followup.notes && validDate(followup.followUpDate) && validTime(followup.followUpTime))
  }
  assert.ok(followups.some((item) => item.followUpDate === '2026-12-17' && item.status === 'Pending'))
  assert.ok(followups.some((item) => item.followUpDate < '2026-12-17' && item.status === 'Expired'))
  for (const assignment of assignments) {
    assert.ok(leadIds.has(assignment.leadId))
    for (const field of ['assignedFromUserId','assignedToUserId','assignedByUserId']) assert.ok(userIds.has(assignment[field]))
    assert.ok(assignment.reason && validDate(assignment.assignmentDate))
  }
  for (const notification of notifications) {
    assert.ok(userIds.has(notification.recipientUserId))
    assert.ok(notification.title && notification.message && notification.notificationType)
    assert.equal(typeof notification.read, 'boolean')
    assert.ok(Number.isFinite(Date.parse(notification.createdAt)))
    assert.match(notification.createdAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/)
  }
})

test('dashboard totals match daily calls and lead status counts', () => {
  const sum = (key) => dashboard.callActivity.reduce((total, day) => total + day[key], 0)
  for (const key of ['inboundCalls','outboundCalls','followUpCalls','totalCalls']) assert.equal(sum(key), dashboard.callTotals[key])
  for (const day of dashboard.callActivity) {
    assert.ok(validDate(day.date))
    assert.equal(day.totalCalls, day.inboundCalls + day.outboundCalls + day.followUpCalls)
  }
  const funnel = Object.fromEntries(dashboard.leadConversionFunnel.map(({ stage, count }) => [stage, count]))
  assert.equal(funnel['All Leads'], leads.length)
  assert.equal(funnel.Contacted, leads.filter((lead) => lead.leadStatus !== 'New / Initial').length)
  assert.equal(funnel['Walked-in'], leads.filter((lead) => ['Walked-in','Registration','Closed'].includes(lead.leadStatus)).length)
  assert.equal(funnel.Registration, leads.filter((lead) => ['Registration','Closed'].includes(lead.leadStatus)).length)
  assert.equal(funnel.Closed, leads.filter((lead) => lead.leadStatus === 'Closed').length)
})

test('mock data access helpers find and filter the shared datasets', () => {
  assert.equal(findLeadById(leads[0].leadId).leadId, leads[0].leadId)
  assert.equal(findLeadById('missing'), null)
  assert.equal(findUserById(users[0].userId).userId, users[0].userId)
  assert.equal(findUserById('missing'), null)
  assert.ok(filterLeads({ status: leads[0].leadStatus }).every((lead) => lead.leadStatus === leads[0].leadStatus))
  assert.ok(filterLeads({ priority: 'High', source: 'Inbound', assignedUserId: 'U001' }).every((lead) => lead.priority === 'High' && lead.leadSource === 'Inbound' && lead.assignedSalespersonId === 'U001'))
  assert.equal(getCommentsByLeadId(comments[0].leadId).every((comment) => comment.leadId === comments[0].leadId), true)
  assert.equal(getFollowupsByLeadId(followups[0].leadId).every((item) => item.leadId === followups[0].leadId), true)
})
