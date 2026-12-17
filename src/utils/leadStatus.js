/** Return the user-facing lead status while accepting the legacy initial-stage value. @param {string} status @returns {string} */
export function displayLeadStatus(status) { return status === 'New / Initial' ? 'New Lead' : status }

/** Check whether either stored status label represents the initial lead stage. @param {string} status @returns {boolean} */
export function isNewLeadStatus(status) { return displayLeadStatus(status) === 'New Lead' }
