import { useEffect, useState } from 'react'
import { format, subDays } from 'date-fns'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'

function RingProgress({ value, max, size = 110, stroke = 9 }) {
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const pct = Math.min(value / (max || 1), 1)
  const color = pct > 1.1 ? 'var(--red)' : pct > 0.85 ? 'var(--orange)' : 'var(--lime)'
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--border-2)" strokeWidth={stroke} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${circ * pct} ${circ}`} strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 0.6s ease' }} />
    </svg>
  )
}

export default function Dashboard({ setPage }) {
  const { profile, refreshProfile } = useAuth()
  const [todayMeals, setTodayMeals] = useState([])
  const [pendingJudge, setPendingJudge] = useState(0)
  const [friendActivity, setFriendActivity] = useState([])
  const [loading, setLoading] = useState(true)
  const today = format(new Date(), 'yyyy-MM-dd')

  useEffect(() => { if (profile) fetchData() }, [profile])

  const fetchData = async () => {
    const [mealsRes, judgeRes, friendsRes] = await Promise.all([
      supabase.from('meals').select('*').eq('user_id', profile.id).eq('date', today),
      supabase.from('meals').select('id', { count: 'exact' })
        .neq('user_id', profile.id).is('judge_result', null).not('photo_url', 'is', null),
      supabase.from('friendships').select('requester_id, addressee_id')
        .or(`requester_id.eq.${profile.id},addressee_id.eq.${profile.id}`)
        .eq('status', 'accepted'),
    ])
    setTodayMeals(mealsRes.data || [])
    setPendingJudge(judgeRes.count || 0)

    const friendIds = (friendsRes.data || []).map(f =>
      f.requester_id === profile.id ? f.addressee_id : f.requester_id
    )
    if (friendIds.length) {
      const { data: activity } = await supabase
        .from('meals')
        .select('*, profiles(username)')
        .in('user_id', friendIds)
        .eq('date', today)
        .not('photo_url', 'is', null)
        .order('created_at', { ascending: false })
        .limit(3)
      setFriendActivity(activity || [])
    }
    setLoading(false)
  }

  const totalCal = todayMeals.reduce((s, m) => s + (m.calories || 0), 0)
  const goalCal = profile?.goal_calories || 2000
  const mealCount = todayMeals.length
  const initials = (profile?.username || 'U').slice(0, 2).toUpperCase()
  const streak = profile?.streak || 0

  if (loading) return (
    <div className="page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}>
      <div className="spinner" />
    </div>
  )

  return (
    <div className="page fade-in">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 28 }}>
        <div className="avatar avatar-md">{initials}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, color: 'var(--text-2)' }}>{format(new Date(), 'EEEE, MMM d')}</div>
          <h2 style={{ fontSize: '1.6rem', marginTop: 2 }}>HEY, {(profile?.username || 'CHAMP').toUpperCase()}</h2>
        </div>
        {pendingJudge > 0 && (
          <button className="badge badge-orange" onClick={() => setPage('feed')} style={{ cursor: 'pointer', border: 'none' }}>
            ⚖️ {pendingJudge} to judge
          </button>
        )}
      </div>

      {/* Streak Card */}
      <div className="card-lime" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <span className="label">Current Streak</span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
              <div className="stat-xl">{streak}</div>
              <div style={{ fontSize: '1.3rem' }}>🔥</div>
              <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.3rem', color: 'var(--lime)', letterSpacing: '0.04em' }}>DAYS</div>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 6 }}>
              {streak >= 7 ? 'On fire! Keep it up 💪' : 'Log all 3 meals daily to grow your streak'}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span className="label">Points</span>
            <div style={{ fontFamily: 'Bebas Neue', fontSize: '2rem', color: 'var(--lime)' }}>{profile?.total_points || 0}</div>
          </div>
        </div>
        <div className="streak-dots" style={{ marginTop: 14 }}>
          {[...Array(7)].map((_, i) => (
            <div key={i} className={`streak-dot ${i < Math.min(streak, 7) ? 'lit' : ''}`} />
          ))}
        </div>
      </div>

      {/* Penalty Warning */}
      {(profile?.penalty_balance || 0) > 0 && (
        <div className="card-danger" style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div style={{ fontSize: 28 }}>⚠️</div>
          <div>
            <div style={{ fontWeight: 700, color: 'var(--red)', fontSize: 15 }}>Penalty: ₹{profile.penalty_balance}</div>
            <div style={{ fontSize: 13, color: 'var(--text-2)' }}>Your meals got rejected. Pay up!</div>
          </div>
        </div>
      )}

      {/* Calorie + Meals Stats */}
      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div className="ring-wrap">
            <RingProgress value={totalCal} max={goalCal} />
            <div className="ring-label">
              <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.3rem', color: 'var(--lime)', lineHeight: 1 }}>{totalCal}</div>
              <div style={{ fontSize: 10, color: 'var(--text-2)' }}>/ {goalCal}</div>
            </div>
          </div>
          <span className="label" style={{ marginBottom: 0 }}>Calories</span>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <span className="label">Meals Today</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 10 }}>
            <div className="stat-lg">{mealCount}</div>
            <div style={{ color: 'var(--text-2)', fontFamily: 'Bebas Neue', fontSize: '1.4rem' }}>/3</div>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${(mealCount / 3) * 100}%` }} />
          </div>
          <div style={{ fontSize: 12, color: mealCount >= 3 ? 'var(--green)' : 'var(--orange)', marginTop: 8, fontWeight: 600 }}>
            {mealCount >= 3 ? '✓ All meals logged!' : `${3 - mealCount} more to keep streak`}
          </div>
        </div>
      </div>

      {/* Today's Meal Slots */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-hd">
          <h3>TODAY'S MEALS</h3>
          <button className="btn btn-lime" style={{ padding: '8px 14px', fontSize: 12 }} onClick={() => setPage('meals')}>+ LOG</button>
        </div>
        {['breakfast', 'lunch', 'dinner'].map(type => {
          const logged = todayMeals.find(m => m.meal_type === type)
          const icons = { breakfast: '🌅', lunch: '☀️', dinner: '🌙' }
          return (
            <div key={type} className="meal-slot">
              <div className={`meal-slot-icon ${logged ? 'done' : ''}`}>{icons[type]}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, textTransform: 'capitalize', fontSize: 15 }}>{type}</div>
                {logged
                  ? <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>{logged.name} · {logged.calories} kcal</div>
                  : <div style={{ fontSize: 13, color: 'var(--text-3)', marginTop: 2 }}>Not logged yet</div>}
              </div>
              {logged && (
                logged.judge_result === 'approved' ? <span className="badge badge-green">✓ Approved</span>
                : logged.judge_result === 'rejected' ? <span className="badge badge-red">✗ Penalty</span>
                : <span className="badge badge-gray">Pending</span>
              )}
            </div>
          )
        })}
      </div>

      {/* Friend Activity */}
      {friendActivity.length > 0 && (
        <div className="card">
          <div className="section-hd">
            <h3>FRIEND ACTIVITY</h3>
            <button className="btn-ghost btn" onClick={() => setPage('feed')}>See all →</button>
          </div>
          {friendActivity.map(meal => (
            <div key={meal.id} className="friend-row">
              <div className="avatar avatar-sm">{(meal.profiles?.username || 'U').slice(0, 2).toUpperCase()}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{meal.profiles?.username}</div>
                <div style={{ fontSize: 12, color: 'var(--text-2)' }}>{meal.name} · {meal.calories} kcal</div>
              </div>
              {meal.judge_result
                ? <span className={`badge ${meal.judge_result === 'approved' ? 'badge-green' : 'badge-red'}`}>{meal.judge_result}</span>
                : <span className="badge badge-orange">Needs judge</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
