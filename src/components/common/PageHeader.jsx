import Breadcrumb from './Breadcrumb.jsx'
export default function PageHeader({ title }) {
  return <div className="mb-6"><Breadcrumb /><h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1></div>
}
