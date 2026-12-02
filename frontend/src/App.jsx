import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Spinner from './components/Spinner'
import Landing from './pages/Landing'

// Every page except the landing page is loaded on demand.
const Login = lazy(() => import('./pages/Login'))
const Signup = lazy(() => import('./pages/Signup'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const NewInspection = lazy(() => import('./pages/NewInspection'))
const Report = lazy(() => import('./pages/Report'))
const PublicReport = lazy(() => import('./pages/PublicReport'))
const NotFound = lazy(() => import('./pages/NotFound'))

export default function App() {
    return (
        <Layout>
            <Suspense fallback={<Spinner className="py-24" />}>
                <Routes>
                    <Route path="/" element={<Landing />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route path="/r/:publicId" element={<PublicReport />} />
                    <Route element={<ProtectedRoute />}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/inspections/new" element={<NewInspection />} />
                        <Route path="/reports/:id" element={<Report />} />
                    </Route>
                    <Route path="*" element={<NotFound />} />
                </Routes>
            </Suspense>
        </Layout>
    )
}
