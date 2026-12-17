import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'

export default function PlaceholderPage({ title }) {
  return <><PageHeader title={title} /><Card className="flex min-h-64 items-center justify-center p-8"><p className="text-sm text-slate-500">{title} page</p></Card></>
}
