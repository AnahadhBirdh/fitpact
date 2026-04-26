import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'

const items = [
  { id: 'home', icon: '🏠', label: 'Home' },
  { id: 'meals', icon: '📸', label: 'Meals' },
  { id: 'feed', icon: '⚖️', label: 'Judge' },
  { id: 'ranks', icon: '🏆', label: 'Ranks' },
  { id: 'me', icon: '👤', label: 'Me' },
]

export default function Nav({ page, setPage }) {
  const { profile } = useAuth()
  const [pendingCount, setPendingCount] = useState(0)

  useEffect(() => {
    if (!profile) return
    checkPending()
  }, [profile])

  const checkPending = async () => {
    const { count } = await supabase
      .from('meals')
      .select('id', { count: 'exact' })
      .neq('user_id', profile.id)
      .is('judge_result', null)
      .not('photo_url', 'is', null)
    setPendingCount(count || 0)
  }

  return (
    <nav className="bottom-nav">
      <div className="bottom-nav-inner">
        {items.map(item => (
          <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => setPage(item.id)}>
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <span className="nav-icon">{item.icon}</span>
              {item.id === 'feed' && pendingCount > 0 && <div className="nav-dot" />}
            </div>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}
