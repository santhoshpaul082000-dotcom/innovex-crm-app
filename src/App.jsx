import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './layouts/AppLayout.jsx'
import PlaceholderPage from './pages/PlaceholderPage.jsx'
import { pageRoutes } from './routes/pageRoutes.js'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          {pageRoutes.map((page) => <Route key={page.path} path={page.path} element={<PlaceholderPage title={page.title} />} />)}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
