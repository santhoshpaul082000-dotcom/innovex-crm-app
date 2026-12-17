import { createContext, useContext, useState } from 'react'
import { assignments as initialAssignments, comments as initialComments, followups as initialFollowups, leads as initialLeads } from '../../utils/mockData.js'
import { buildInitialLeadHistory } from './utils/leadWorkflows.js'

const AllLeadsDataContext = createContext(null)

/** Provide cloned All Leads collections for session-wide frontend state without mutating source JSON. @param {{children: import('react').ReactNode}} props @returns {JSX.Element} */
export function AllLeadsDataProvider({ children }) {
  const [leads, setLeads] = useState(cloneLeads)
  const [followups, setFollowups] = useState(cloneFollowups)
  const [comments, setComments] = useState(cloneComments)
  const [assignments, setAssignments] = useState(cloneAssignments)
  const [transfers, setTransfers] = useState([])
  const [history, setHistory] = useState(() => buildInitialLeadHistory({ leads, assignments, followups, comments }))
  return <AllLeadsDataContext.Provider value={{ leads, setLeads, followups, setFollowups, comments, setComments, assignments, setAssignments, transfers, setTransfers, history, setHistory }}>{children}</AllLeadsDataContext.Provider>
}

/** Read the cloned All Leads collections and state setters. @returns {object} */
// Keep the data hook beside its context provider for this feature.
// eslint-disable-next-line react-refresh/only-export-components
export function useAllLeadsData() {
  const context = useContext(AllLeadsDataContext)
  if (!context) throw new Error('useAllLeadsData must be used inside AllLeadsDataProvider.')
  return context
}

/** Clone the shared JSON lead list on the first All Leads provider mount. @returns {Array} */
function cloneLeads() { return initialLeads.map(cloneRecord) }
/** Clone the shared JSON follow-ups on the first All Leads provider mount. @returns {Array} */
function cloneFollowups() { return initialFollowups.map(cloneRecord) }
/** Clone source comments to isolate edits and additions in app state. @returns {Array} */
function cloneComments() { return initialComments.map(cloneRecord) }
/** Clone assignment records so new history remains session-local. @returns {Array} */
function cloneAssignments() { return initialAssignments.map(cloneRecord) }
/** Shallow-clone one source JSON record before exposing it to mutable application state. @param {object} record @returns {object} */
function cloneRecord(record) { return { ...record } }
