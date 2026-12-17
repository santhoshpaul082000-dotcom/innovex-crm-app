const endpoint = '/__innovex-error-log'

function getErrorDetails(error) {
  if (error instanceof Error) {
    return { type: error.name || 'Error', message: error.message, stack: error.stack || '', filename: error.fileName || '', functionName: error.functionName || '' }
  }
  return { type: 'Error', message: String(error), stack: '', filename: '', functionName: '' }
}

function report(level, message, context = {}) {
  const details = getErrorDetails(message)
  const payload = { ...details, level, context, filename: context.filename || details.filename, functionName: context.functionName || details.functionName }
  if (import.meta.env.DEV) {
    // Logging is best-effort: endpoint/network failures must never create another app error.
    try {
      void fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), keepalive: true }).catch((failure) => console.error('[Innovex logger] Development log delivery failed', failure))
    } catch (failure) {
      console.error('[Innovex logger] Development log delivery failed', failure)
    }
  } else {
    console.error(`[Innovex ${level}]`, message, context)
  }
}

export function logError(error, context = {}) { report('error', error, context) }
export function logWarning(message, context = {}) { report('warning', new Error(String(message)), context) }
export function logInfo(message, context = {}) { report('info', new Error(String(message)), context) }

export function installGlobalErrorHandlers() {
  window.onerror = (message, source, line, column, error) => {
    logError(error || new Error(String(message)), { filename: source || 'window', functionName: 'window.onerror', line, column, context: 'Global JavaScript error' })
    return false
  }
  window.onunhandledrejection = (event) => {
    logError(event.reason || new Error('Unhandled promise rejection'), { filename: 'window', functionName: 'window.onunhandledrejection', context: 'Unhandled promise rejection' })
  }
}
