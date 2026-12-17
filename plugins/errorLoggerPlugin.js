import { appendFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const endpoint = '/__innovex-error-log'

function safe(value, limit = 4000) {
  return String(value ?? '').replace(/\0/g, '').replace(/((?:password|token|authorization|secret|credential)\s*[:=]\s*)[^\s,;]+/gi, '$1[REDACTED]').replace(/Bearer\s+[^\s,;]+/gi, 'Bearer [REDACTED]').slice(0, limit)
}

function formatContext(context) {
  if (!context || typeof context !== 'object') return safe(context || 'None', 2000)
  const scrubbed = Object.fromEntries(Object.entries(context).map(([key, value]) => [
    key,
    /password|token|authorization|auth|secret|credential/i.test(key) ? '[REDACTED]' : safe(typeof value === 'object' ? JSON.stringify(value) : value, 500),
  ]))
  return safe(JSON.stringify(scrubbed), 2000)
}

function timestamp(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return { date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, time: `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}` }
}

function errorEntry(payload) {
  const { date, time } = timestamp()
  const lines = [
    `[${date}]`, `[${time}]`, `[Level: ${safe(payload.level || 'error', 20)}]`,
    `[File: ${safe(payload.filename || 'Unknown', 200)}]`,
    `[Function: ${safe(payload.functionName || 'Unknown', 200)}]`,
    `[Type: ${safe(payload.type || 'Error', 200)}]`,
    `[Message: ${safe(payload.message || 'No message', 1000)}]`,
    `[Stack: ${safe(payload.stack || 'Unavailable', 4000)}]`,
    `[Context: ${formatContext(payload.context)}]`, '',
  ]
  return lines.join('\n')
}

/** Dev-server-only receiver for browser log reports; no production middleware is registered. */
export default function errorLoggerPlugin() {
  return {
    name: 'innovex-development-error-logger',
    apply: 'serve',
    configureServer(server) {
      const logFile = resolve(server.config.root, 'logs/application.log')
      server.middlewares.use(endpoint, (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; res.end('Method not allowed'); return }
        let body = ''
        req.on('data', (chunk) => { body += chunk; if (body.length > 20000) req.destroy() })
        req.on('end', async () => {
          try {
            const payload = JSON.parse(body)
            await mkdir(dirname(logFile), { recursive: true })
            await appendFile(logFile, errorEntry(payload), 'utf8')
            res.statusCode = 204
            res.end()
          } catch (error) {
            server.config.logger.error(`[errorLoggerPlugin] Could not append log: ${error.message}`)
            res.statusCode = 400
            res.end('Unable to record log entry')
          }
        })
      })
    },
  }
}
