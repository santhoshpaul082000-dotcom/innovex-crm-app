import { Component } from 'react'
import { logError } from '../../utils/logger.js'

export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() { return { hasError: true } }

  componentDidCatch(error, info) {
    logError(error, { filename: 'ErrorBoundary.jsx', functionName: 'componentDidCatch', componentStack: info.componentStack, context: 'React component rendering' })
  }

  render() {
    if (this.state.hasError) {
      return <main className="grid min-h-screen place-items-center bg-slate-50 p-6"><section role="alert" className="max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"><div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-rose-50 text-xl font-bold text-rose-600">!</div><h1 className="text-xl font-semibold text-slate-900">Something went wrong</h1><p className="mt-2 text-sm text-slate-600">An unexpected error occurred. Please reload the page and try again.</p><button onClick={() => window.location.reload()} className="mt-6 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-800">Reload page</button></section></main>
    }
    return this.props.children
  }
}
