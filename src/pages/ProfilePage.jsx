import { useState, useEffect } from 'react'
import { format, subDays } from 'date-fns'
import toast from 'react-hot-toast'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'

function LineChart({ data, height = 100 }) {
  if (!data || data.length < 2) return null
  const vals = data.map(d => d.val)
  const min = Math.min(...vals) - 0.5
  const max = Math.max(...vals) + 0.5
  const range = max - min || 1
  const W = 400, H = height
  const pts = vals.map((v, i) => {
    const x = (i / (vals.length - 1)) * W
    const y = H - ((v - min) / range) * (H - 16) - 8
    return `${x},${y}`
  }).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}>
      <polyline points={pts} className="chart-line" />
      {data.map((d, i) => {
        const x = (i / (vals.length - 1)) * W
        const y = H - ((d.val - min) / range) * (H - 16) - 8
        return <circle key={i} cx={x} cy={y} r="4" className="chart-dot" />
      })}
    </svg>
  )
}

export default function ProfilePage({ setPage }) {
  const { profile, signOut, updateProfile, refreshProfile } = useAuth()
  const [tab, setTab] = useState('progress')
  const [weightLogs, setWeightLogs] = useState([])
  const [friends, setFriends] = useState([])
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ username: '', bio: '', goal_calories: '', target_weight: '' })
  const [newWeight, setNewWeight] = useState('')
  const [savingWeight, setSavingWeight] = useState(false)
  const [loading, setLoading] = useState(true)
  const today = format(new Date(), 'yyyy-MM-dd')

  useEffect(() => { if (profile) { init(); setForm({ username: profile.username, bio: profile.bio || '', goal_calories: profile.goal_calories || 2000, target_weight: profile.target_weight || '' }) } }, [profile])

  const init = async () => {
    await Promise.all([fetchWeightLogs(), fetchFriends()])
    setLoading(false)
  }

  const fetchWeightLogs = async () => {
    const { data } = await supabase
      .from('weight_logs')
      .select('*')
      .eq('user_id', profile.id)
      .gte('date', format(subDays(new Date(), 29), 'yyyy-MM-dd'))
      .order('date', { ascending: true })
    setWeightLogs(data || [])
  }

  const fetchFriends = async () => {
    const { data } = await supabase
      .from('friendships')
      .select('requester_id, addressee_id, profiles!friendships_requester_id_fkey(id,username,streak,total_points), profiles!friendships_addressee_id_fkey(id,username,streak,total_points)')
      .or(`requester_id.eq.${profile.id},addressee_id.eq.${profile.id}`)
      .eq('status', 'accepted')
    setFriends((data || []).map(f => f.requester_id === profile.id
      ? { ...f['profiles!friendships_addressee_id_fkey'], fid: f.addressee_id }
      : { ...f['profiles!friendships_requester_id_fkey'], fid: f.requester_id }
    ).filter(Boolean))
  }

  const logWeight = async () => {
    if (!newWeight) return toast.error('Enter your weight')
    setSavingWeight(true)
    try {
      await supabase.from('weight_logs').upsert({ user_id: profile.id, weight_kg: parseFloat(newWeight), date: today }, { onConflict: 'user_id,date' })
      await supabase.from('profiles').update({ total_points: (profile.total_points || 0) + 2 }).eq('id', profile.id)
      refreshProfile()
      setNewWeight('')
      fetchWeightLogs()
      toast.success('Weight logged! +2 pts')
    } catch (err) { toast.error(err.message) }
    setSavingWeight(false)
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    try {
      await updateProfile({ username: form.username.trim(), bio: form.bio, goal_calories: parseInt(form.goal_calories), target_weight: form.target_weight ? parseFloat(form.target_weight) : null })
      setEditing(false)
      toast.success('Profile updated!')
    } catch (err) { toast.error(err.message) }
  }

  const removeFriend = async (friendId) => {
    await supabase.from('friendships').delete()
      .or(`and(requester_id.eq.${profile.id},addressee_id.eq.${friendId}),and(requester_id.eq.${friendId},addressee_id.eq.${profile.id})`)
    setFriends(f => f.filter(fr => fr.fid !== friendId))
    toast('Friend removed')
  }

  const chartData = weightLogs.map(w => ({ val: w.weight_kg, label: format(new Date(w.date), 'MMM d') }))
  const latestWeight = weightLogs[weightLogs.length - 1]?.weight_kg
  const firstWeight = weightLogs[0]?.weight_kg
  const weightDiff = latestWeight && firstWeight ? (latestWeight - firstWeight).toFixed(1) : null
  const initials = (profile?.username || 'U').slice(0, 2).toUpperCase()

  if (loading) return <div className="page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}><div className="spinner" /></div>

  return (
    <div className="page fade-in">
      {/* Profile Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <div className="avatar avatar-lg">{initials}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.8rem', letterSpacing: '0.03em' }}>{profile?.username}</div>
          {profile?.bio && <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>{profile.bio}</div>}
        </div>
        <button className="btn btn-outline" style={{ padding: '8px 14px', fontSize: 12 }} onClick={() => setEditing(v => !v)}>
          {editing ? 'Cancel' : 'Edit'}
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="card-sm prof-stat">
          <div className="val">{profile?.streak || 0}</div>
          <div className="lbl">Streak</div>
        </div>
        <div className="card-sm prof-stat">
          <div className="val">{profile?.total_points || 0}</div>
          <div className="lbl">Points</div>
        </div>
        <div className="card-sm prof-stat">
          <div className="val" style={{ color: (profile?.penalty_balance || 0) > 0 ? 'var(--red)' : 'var(--lime)' }}>
            ₹{profile?.penalty_balance || 0}
          </div>
          <div className="lbl">Penalty</div>
        </div>
      </div>

      {/* Longest Streak */}
      {(profile?.longest_streak || 0) > 0 && (
        <div className="card" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ fontSize: 32 }}>🏅</div>
          <div>
            <div style={{ fontWeight: 700 }}>Best Streak: {profile.longest_streak} days</div>
            <div style={{ fontSize: 13, color: 'var(--text-2)' }}>Goal: {profile.goal_calories} kcal/day · Target: {profile.target_weight ? `${profile.target_weight}kg` : 'Not set'}</div>
          </div>
        </div>
      )}

      {/* Edit Form */}
      {editing && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h3 style={{ marginBottom: 14 }}>EDIT PROFILE</h3>
          <form onSubmit={saveProfile}>
            <div className="form-group">
              <label className="label">Username</label>
              <input value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="label">Bio</label>
              <textarea rows={2} placeholder="Tell your crew about yourself..." value={form.bio} onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="label">Daily Calorie Goal</label>
                <div className="input-unit">
                  <input type="number" value={form.goal_calories} onChange={e => setForm(f => ({ ...f, goal_calories: e.target.value }))} />
                  <span className="unit">kcal</span>
                </div>
              </div>
              <div className="form-group">
                <label className="label">Target Weight</label>
                <div className="input-unit">
                  <input type="number" step="0.1" value={form.target_weight} onChange={e => setForm(f => ({ ...f, target_weight: e.target.value }))} />
                  <span className="unit">kg</span>
                </div>
              </div>
            </div>
            <button type="submit" className="btn btn-lime btn-full">Save Changes</button>
          </form>
        </div>
      )}

      {/* Tabs */}
      <div className="tabs">
        <button className={`tab ${tab === 'progress' ? 'active' : ''}`} onClick={() => setTab('progress')}>Progress</button>
        <button className={`tab ${tab === 'friends' ? 'active' : ''}`} onClick={() => setTab('friends')}>Friends ({friends.length})</button>
      </div>

      {/* Progress Tab */}
      {tab === 'progress' && (
        <>
          {/* Log Weight */}
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="section-hd">
              <div>
                <h3>WEIGHT</h3>
                {latestWeight && <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>Latest: {latestWeight} kg
                  {weightDiff && <span style={{ color: parseFloat(weightDiff) < 0 ? 'var(--green)' : 'var(--red)', marginLeft: 6, fontWeight: 700 }}>
                    {parseFloat(weightDiff) < 0 ? '▼' : '▲'} {Math.abs(weightDiff)}kg (30d)
                  </span>}
                </div>}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <div className="input-unit" style={{ flex: 1 }}>
                <input type="number" step="0.1" placeholder="Enter weight..." value={newWeight} onChange={e => setNewWeight(e.target.value)} />
                <span className="unit">kg</span>
              </div>
              <button className="btn btn-lime" onClick={logWeight} disabled={savingWeight}>
                {savingWeight ? '...' : 'Log +2pts'}
              </button>
            </div>

            {chartData.length > 1 ? (
              <div style={{ background: 'var(--card-2)', borderRadius: 10, padding: '12px 8px 4px' }}>
                <LineChart data={chartData} height={100} />
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 4px 0', fontSize: 11, color: 'var(--text-2)' }}>
                  <span>{chartData[0].label}</span>
                  <span>{chartData[chartData.length - 1].label}</span>
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: 'var(--text-2)', padding: '16px 0', fontSize: 13 }}>
                Log 2+ days of weight to see your chart
              </div>
            )}

            {profile?.target_weight && latestWeight && (
              <div style={{ marginTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 13, color: 'var(--text-2)' }}>Goal: {profile.target_weight}kg</span>
                  <span style={{ fontSize: 13, color: 'var(--text-2)' }}>
                    {Math.abs(latestWeight - profile.target_weight).toFixed(1)}kg to go
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill progress-fill-green"
                    style={{ width: `${Math.min(100, Math.max(0, 100 - Math.abs(latestWeight - profile.target_weight) / Math.max(latestWeight, profile.target_weight) * 100))}%` }} />
                </div>
              </div>
            )}
          </div>

          {/* Streak visualization */}
          <div className="card" style={{ marginBottom: 16 }}>
            <h3 style={{ marginBottom: 14 }}>STREAK HISTORY</h3>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 4 }}>
              {[...Array(7)].map((_, i) => {
                const active = i < Math.min(profile?.streak || 0, 7)
                return (
                  <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-2)' }}>{['M','T','W','T','F','S','S'][i]}</div>
                    <div style={{ width: '100%', height: 36, borderRadius: 6, background: active ? 'var(--lime)' : 'var(--border-2)', transition: 'background 0.3s' }} />
                  </div>
                )
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Current</div>
                <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.6rem', color: 'var(--lime)' }}>{profile?.streak || 0} days</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Best</div>
                <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.6rem' }}>{profile?.longest_streak || 0} days</div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Friends Tab */}
      {tab === 'friends' && (
        <div className="card">
          {friends.length === 0 ? (
            <div className="empty" style={{ padding: '32px 0' }}>
              <div className="empty-icon">👥</div>
              <h3>No friends yet</h3>
              <div>Add friends in the Feed tab</div>
              <button className="btn btn-lime" style={{ marginTop: 16 }} onClick={() => setPage('feed')}>Add Friends</button>
            </div>
          ) : (
            friends.map(f => (
              <div key={f.fid} className="friend-row">
                <div className="avatar avatar-sm">{(f.username || 'U').slice(0, 2).toUpperCase()}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{f.username}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-2)' }}>🔥 {f.streak || 0} streak · {f.total_points || 0} pts</div>
                </div>
                <button className="btn-ghost btn" style={{ fontSize: 12, color: 'var(--red)' }} onClick={() => removeFriend(f.fid)}>Remove</button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sign Out */}
      <button className="btn btn-outline btn-full" style={{ marginTop: 24 }} onClick={signOut}>Sign Out</button>
    </div>
  )
}
