import { useRef, useState } from 'react'
import { Bot, FileText, Mic, MicOff, Minus, Paperclip, Send, Sparkles, Volume2, X } from 'lucide-react'

const INITIAL_MESSAGES = [
  { id: 'm1', sender: 'ai', text: 'Hi! I am your Innovex CRM Assistant. Ask me about leads, follow-ups, pipeline stages, or conversion tips.' },
]

/** Generate a helpful mock AI response based on user prompt keywords. @param {string} prompt @returns {string} */
function getMockReply(prompt) {
  const q = prompt.toLowerCase()
  if (q.includes('follow')) return 'You have 3 follow-ups scheduled today and 9 overdue. Focus on High-priority callbacks first.'
  if (q.includes('pipeline') || q.includes('stage')) return 'Leads move from New Lead → Follow-up → Walked-in (Counsellor) → Registration (Center Coordinator) → Closed.'
  if (q.includes('lead') || q.includes('priority')) return 'High-priority leads are sorted at the top of Inbound, Outbound, Counsellor, and Coordinator queues.'
  return 'Based on your current CRM snapshot, Inbound and Referral leads are converting fastest. Try using AI Analyze on the Dashboard for a full breakdown!'
}

/** Floating AI chatbot widget fixed inward from the bottom-right corner. @returns {JSX.Element} */
export default function AiChatbot() {
  const [open, setOpen] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState(INITIAL_MESSAGES)
  const [voiceMode, setVoiceMode] = useState(false)
  const [voiceState, setVoiceState] = useState('listening')
  const [attachments, setAttachments] = useState([])
  const [size, setSize] = useState({ width: 420, height: 520 })
  const fileInputRef = useRef(null)

  /** Start cursor-based resizing from the left edge, top edge, or top-left corner. @param {'left'|'top'|'corner'} direction @param {PointerEvent} event @returns {void} */
  function startResize(direction, event) {
    event.preventDefault()
    const startX = event.clientX
    const startY = event.clientY
    const startWidth = size.width
    const startHeight = size.height

    function onPointerMove(moveEvent) {
      const nextWidth =
        direction === 'left' || direction === 'corner'
          ? Math.min(720, Math.max(300, startWidth + (startX - moveEvent.clientX)))
          : startWidth
      const nextHeight =
        direction === 'top' || direction === 'corner'
          ? Math.min(Math.floor(window.innerHeight * 0.85), Math.max(360, startHeight + (startY - moveEvent.clientY)))
          : startHeight
      setSize({ width: nextWidth, height: nextHeight })
    }

    function onPointerUp() {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

  /** Send a user message (and any attached files) and append a mock AI reply. @param {Event} event @returns {void} */
  function handleSend(event) {
    event.preventDefault()
    const trimmed = input.trim()
    if (!trimmed && attachments.length === 0) return
    const fileNote = attachments.length ? ` [Attached: ${attachments.map((f) => f.name).join(', ')}]` : ''
    const userMsg = { id: `u-${Date.now()}`, sender: 'user', text: `${trimmed}${fileNote}`.trim() }
    const aiMsg = { id: `a-${Date.now() + 1}`, sender: 'ai', text: getMockReply(trimmed || 'file') }
    setMessages((prev) => [...prev, userMsg, aiMsg])
    setInput('')
    setAttachments([])
  }

  /** Add selected files to the pending attachment list. @param {Event} event @returns {void} */
  function handleFileChange(event) {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    const mapped = files.map((file) => ({
      id: `${file.name}-${file.size}-${Date.now()}`,
      name: file.name,
      type: file.name.includes('.') ? file.name.split('.').pop().toUpperCase() : 'FILE',
    }))
    setAttachments((prev) => [...prev, ...mapped])
    event.target.value = ''
  }

  /** Remove one pending attachment by ID. @param {string} id @returns {void} */
  function removeAttachment(id) {
    setAttachments((prev) => prev.filter((item) => item.id !== id))
  }

  /** Toggle mock voice conversation mode. @returns {void} */
  function toggleVoiceMode() {
    setVoiceMode((prev) => !prev)
    setVoiceState('listening')
  }

  return (
    <div className="fixed bottom-8 right-8 z-40 sm:bottom-10 sm:right-10">
      {!open ? (
        <button
          type="button"
          onClick={() => { setOpen(true); setMinimized(false) }}
          aria-label="Open AI Chatbot"
          className="flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-indigo-700"
        >
          <Sparkles size={18} />
          <span className="hidden sm:inline">AI Assistant</span>
        </button>
      ) : (
        <section
          aria-label="AI Chatbot"
          style={!minimized ? { width: `min(calc(100vw - 2.5rem), ${size.width}px)`, height: `min(85vh, ${size.height}px)` } : { width: 'min(calc(100vw - 2.5rem), 23rem)' }}
          className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        >
          {!minimized && (
            <>
              <div onPointerDown={(e) => startResize('top', e)} aria-hidden="true" className="absolute inset-x-3 top-0 z-10 h-1.5 cursor-ns-resize" />
              <div onPointerDown={(e) => startResize('left', e)} aria-hidden="true" className="absolute inset-y-3 left-0 z-10 w-1.5 cursor-ew-resize" />
              <div onPointerDown={(e) => startResize('corner', e)} aria-hidden="true" className="absolute left-0 top-0 z-20 size-3 cursor-nwse-resize" />
            </>
          )}
          <header className="flex items-center justify-between bg-indigo-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Bot size={18} />
              <span className="text-sm font-semibold">Innovex AI Assistant</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMinimized(!minimized)}
                aria-label={minimized ? 'Expand chat' : 'Minimize chat'}
                className="rounded-md p-1 hover:bg-indigo-500"
              >
                <Minus size={16} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="rounded-md p-1 hover:bg-indigo-500"
              >
                <X size={16} />
              </button>
            </div>
          </header>

          {!minimized && (
            <>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
                {messages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
              </div>

              {voiceMode && (
                <div className="flex items-center justify-between border-t border-indigo-100 bg-indigo-50/80 px-3 py-2 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/40">
                  <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
                    <span className="size-2 animate-pulse rounded-full bg-indigo-600 dark:bg-indigo-400" />
                    {voiceState === 'listening' ? (
                      <span className="font-medium">Listening...</span>
                    ) : (
                      <span className="flex items-center gap-1 font-medium"><Volume2 size={13} /> Speaking...</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVoiceState((prev) => (prev === 'listening' ? 'speaking' : 'listening'))}
                      className="rounded bg-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-900/60 dark:text-indigo-200"
                    >
                      {voiceState === 'listening' ? 'Simulate Reply' : 'Listen'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceMode(false)}
                      aria-label="Stop voice mode"
                      className="text-slate-500 hover:text-slate-700 dark:text-slate-400"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              )}

              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-slate-200 px-3 py-2 dark:border-slate-700">
                  {attachments.map((file) => (
                    <span
                      key={file.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <FileText size={12} className="text-indigo-600 dark:text-indigo-400" />
                      <span className="max-w-28 truncate">{file.name}</span>
                      <span className="rounded bg-slate-200 px-1 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">{file.type}</span>
                      <button type="button" onClick={() => removeAttachment(file.id)} aria-label={`Remove ${file.name}`} className="text-slate-400 hover:text-rose-500">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <form onSubmit={handleSend} className="flex items-center gap-1.5 border-t border-slate-200 p-2.5 dark:border-slate-700">
                <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileChange} aria-label="Attach files" />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach file"
                  title="Attach file"
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Paperclip size={16} />
                </button>
                <button
                  type="button"
                  onClick={toggleVoiceMode}
                  aria-label={voiceMode ? 'Disable voice mode' : 'Enable voice mode'}
                  title={voiceMode ? 'Disable voice mode' : 'Voice chat'}
                  className={`grid size-9 shrink-0 place-items-center rounded-lg transition ${
                    voiceMode
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
                      : 'text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {voiceMode ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about leads, follow-ups..."
                  aria-label="Chat message"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-600 text-white transition hover:bg-indigo-700"
                >
                  <Send size={15} />
                </button>
              </form>
            </>
          )}
        </section>
      )}
    </div>
  )
}
