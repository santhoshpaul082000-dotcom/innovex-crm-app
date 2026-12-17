import { forwardRef } from 'react'

const Input = forwardRef(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 ${className}`} {...props} />
})

export default Input
