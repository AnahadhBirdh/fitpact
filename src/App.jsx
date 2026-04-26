import { useState } from 'react'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './hooks/useAuth'
import Nav from './components/Nav'
import AuthPage from './pages/AuthPage'
import Dashboard from './pages/Dashboard'
import MealsPage from './pages/MealsPage'
import FeedPage from './pages/FeedPage'
import LeaderboardPage from './pages/LeaderboardPage'
import ProfilePage from './pages/ProfilePage'

function AppInner() {
  const { user, loading } = useAuth()
  const [page, setPage] = useState('home')

  if (loading) return (
    <div className="loading-screen">
      <div className="logo-big">FITPACT</div>
      <div className="spinner" />
    </div>
  )

  if (!user) return <AuthPage />

  const renderPage = () => {
    switch (page) {
      case 'home': return <Dashboard setPage={setPage} />
      case 'meals': return <MealsPage />
      case 'feed': return <FeedPage />
      case 'ranks': return <LeaderboardPage />
      case 'me': return <ProfilePage setPage={setPage} />
      default: return <Dashboard setPage={setPage} />
    }
  }

  return (
    <>
      {renderPage()}
      <Nav page={page} setPage={setPage} />
    </>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster
        position="top-center"
        toastOptions={{
          style: { background: '#1E1E1E', color: '#fff', border: '1px solid #333', fontFamily: 'Inter', fontSize: 14 },
          success: { iconTheme: { primary: '#CCFF00', secondary: '#000' } },
        }}
      />
      <AppInner />
    </AuthProvider>
  )
}
