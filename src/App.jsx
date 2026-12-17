import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './layouts/AppLayout.jsx'
import PlaceholderPage from './pages/PlaceholderPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import { pageRoutes } from './routes/pageRoutes.js'
import InboundPage from './features/telecaller/pages/InboundPage.jsx'
import OutboundPage from './features/telecaller/pages/OutboundPage.jsx'
import FollowupPage from './features/telecaller/pages/FollowupPage.jsx'
import { TelecallerDataProvider } from './features/telecaller/TelecallerDataContext.jsx'
import AllLeadsPage from './features/allLeads/pages/AllLeadsPage.jsx'
import { AllLeadsDataProvider } from './features/allLeads/AllLeadsDataContext.jsx'
import CounsellorPage from './features/counsellor/pages/CounsellorPage.jsx'
import { ThemeProvider } from './context/ThemeContext.jsx'
import CoordinatorPage from './features/coordinator/pages/CoordinatorPage.jsx'
import PipelinePage from './features/pipeline/pages/PipelinePage.jsx'

export default function App() {
  return (
    <ThemeProvider>
    <BrowserRouter>
      <TelecallerDataProvider>
        <AllLeadsDataProvider><Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            {pageRoutes.map((page) => <Route key={page.path} path={page.path} element={page.path === '/dashboard' ? <DashboardPage /> : page.path === '/telecaller/inbound' ? <InboundPage /> : page.path === '/telecaller/outbound' ? <OutboundPage /> : page.path === '/telecaller/follow-up' ? <FollowupPage /> : page.path === '/leads' ? <AllLeadsPage /> : page.path === '/counsellor' ? <CounsellorPage /> : page.path === '/coordinator' ? <CoordinatorPage /> : page.path === '/pipeline' ? <PipelinePage /> : <PlaceholderPage title={page.title} />} />)}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes></AllLeadsDataProvider>
      </TelecallerDataProvider>
    </BrowserRouter>
    </ThemeProvider>
  )
}
