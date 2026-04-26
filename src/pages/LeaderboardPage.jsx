import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'

export default function LeaderboardPage() {
  const { profile } = useAuth()
  const [tab, setTab] = useState('points')
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { fetchLeaderboard() }, [tab])

  const fetchLeaderboard = async () => {
    setLoading(true)
    const orderCol = tab === 'points' ? 'total_points' : tab === 'streak' ? 'streak' : 'penalty_balance'
    const { data } = await supabase
      .from('profiles')
      .select('id, username, streak, longest_streak, total_points, penalty_balance, goal_calories')
      .order(orderCol, { ascending: tab === 'penalty' })
      .limit(25)
    setUsers(data || [])
    setLoading(false)
  }

  const medals = ['🥇', '🥈', '🥉']
  const myRank = users.findIndex(u => u.id === profile?.id) + 1
  const topVal = users[0]
    ? tab === 'points' ? users[0].total_points : tab === 'streak' ? users[0].streak : users[0].penalty_balance
    : 1

  return (
    <div className="page fade-in">
      <h2 style={{ marginBottom: 8 }}>LEADERBOARD</h2>
      <div style={{ color: 'var(--text-2)', fontSize: 14, marginBottom: 20 }}>Who's crushing it in your squad?</div>

      {/* My Rank Card */}
      {myRank > 0 && (
        <div className="card-lime" style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
          <div style={{ fontFamily: 'Bebas Neue', fontSize: '3.5rem', color: 'var(--lime)', lineHeight: 1 }}>#{myRank}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>YOUR RANK</div>
            <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>
              {myRank === 1 ? "You're #1! Stay on top 👑" : `Keep going to reach #${myRank - 1}!`}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: 'Bebas Neue', fontSize: '2rem', color: 'var(--lime)' }}>{profile?.total_points || 0}</div>
            <div style={{ fontSize: 11, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>pts</div>
          </div>
        </div>
      )}

      <div className="tabs">
        <button className={`tab ${tab === 'points' ? 'active' : ''}`} onClick={() => setTab('points')}>Points</button>
        <button className={`tab ${tab === 'streak' ? 'active' : ''}`} onClick={() => setTab('streak')}>Streak</button>
        <button className={`tab ${tab === 'penalty' ? 'active' : ''}`} onClick={() => setTab('penalty')}>Penalties</button>
      </div>

      {loading
        ? <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 40 }}><div className="spinner" /></div>
        : (
          <div className="card">
            {users.length === 0
              ? <div className="empty"><div className="empty-icon">🏆</div><h3>No players yet</h3><div>Invite your friends!</div></div>
              : users.map((u, i) => {
                const isMe = u.id === profile?.id
                const val = tab === 'points' ? u.total_points : tab === 'streak' ? u.streak : u.penalty_balance
                const pct = topVal ? (val / topVal) * 100 : 0
                return (
                  <div key={u.id} className="lb-row" style={{ background: isMe ? 'var(--lime-dim)' : 'transparent', margin: '0 -20px', padding: '14px 20px' }}>
                    <div className={`lb-rank ${i < 3 ? 'top' : ''}`}>
                      {i < 3 ? medals[i] : `#${i + 1}`}
                    </div>
                    <div className="avatar avatar-sm">{(u.username || 'U').slice(0, 2).toUpperCase()}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                        {u.username}
                        {isMe && <span className="badge badge-lime" style={{ fontSize: 9 }}>YOU</span>}
                      </div>
                      <div className="progress-track" style={{ marginTop: 6 }}>
                        <div className={`progress-fill ${tab === 'penalty' ? 'progress-fill-red' : ''}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', minWidth: 64 }}>
                      <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.4rem', color: tab === 'penalty' ? 'var(--red)' : 'var(--lime)' }}>
                        {tab === 'penalty' ? `₹${val || 0}` : val || 0}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        {tab === 'points' ? 'pts' : tab === 'streak' ? 'days' : 'owed'}
                      </div>
                    </div>
                  </div>
                )
              })}
          </div>
        )}

      {/* Points Guide */}
      <div className="card" style={{ marginTop: 20 }}>
        <h3 style={{ marginBottom: 14 }}>HOW TO EARN POINTS</h3>
        {[
          { icon: '📸', action: 'Log a meal with photo', pts: '+3 pts' },
          { icon: '🔥', action: 'Log all 3 meals in a day', pts: '+10 pts' },
          { icon: '⚖️', action: 'Judge someone\'s meal', pts: '+5 pts' },
          { icon: '📈', action: 'Log your weight', pts: '+2 pts' },
          { icon: '💪', action: '7-day streak bonus', pts: '+25 pts' },
        ].map(item => (
          <div key={item.action} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '11px 0', borderBottom: '1px solid var(--border)' }}>
            <div style={{ fontSize: 22, width: 32, textAlign: 'center' }}>{item.icon}</div>
            <div style={{ flex: 1, fontSize: 14 }}>{item.action}</div>
            <div style={{ color: 'var(--lime)', fontWeight: 700, fontSize: 14 }}>{item.pts}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
