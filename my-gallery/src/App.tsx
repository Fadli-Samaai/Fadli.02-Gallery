import { lazy, Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import Gallery from './components/Gallery'
import UploadPage from './components/UploadPage'
import Navbar from './components/Navbar'
import { HOME_VIEW } from './config'

// Showroom is loaded lazily so the 3D engine never delays the grid or upload pages.
const Showroom = lazy(() => import('./components/showroom/Showroom'))

function Spinner() {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-gray-50">
      <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
    </div>
  )
}

function App() {
  const homeElement =
    HOME_VIEW === 'showroom' ? (
      <Suspense fallback={<Spinner />}>
        <Showroom />
      </Suspense>
    ) : (
      <Gallery />
    )

  return (
    <Router>
      <div className="min-h-screen bg-gray-50 text-gray-900">
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={homeElement} />
            <Route path="/grid" element={<Gallery />} />
            <Route
              path="/showroom"
              element={
                <Suspense fallback={<Spinner />}>
                  <Showroom />
                </Suspense>
              }
            />
            <Route path="/upload" element={<UploadPage />} />
            {/* Legacy redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </Router>
  )
}

export default App
