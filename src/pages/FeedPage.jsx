import { useState, useEffect } from 'react'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'

const PENALTY = 50
const JUDGE_PTS = 5

export default function FeedPage() {
  const { profile, refreshProfile } = useAuth()
  const [tab, setTab] = useState('friends')
  const [subTab, setSubTab] = useState('judge')
  const [feed, setFeed] = useState([])
  const [loading, setLoading] = useState(true)
  const [judging, setJudging] = useState({})

  // Friends tab
  const [friendRequests, setFriendRequests] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [myFriends, setMyFriends] = useState([])

  // Community tab
  const [communities, setCommunities] = useState([])
  const [myComms, setMyComms] = useState([])
  const [showCreateComm, setShowCreateComm] = useState(false)
  const [commForm, setCommForm] = useState({ name: '', description: '', is_public: true })
  const [joinCode, setJoinCode] = useState('')
  const [commFeed, setCommFeed] = useState([])
  const [selectedComm, setSelectedComm] = useState(null)

  useEffect(() => { if (profile) init() }, [profile, tab, subTab])

  const init = async () => {
    setLoading(true)
    if (tab === 'friends') {
      await Promise.all([fetchFriendFeed(), fetchFriendRequests(), fetchFriends()])
    } else {
      await Promise.all([fetchMyComms(), fetchPublicComms()])
    }
    setLoading(false)
  }

  // ---- FRIENDS FEED ----
  const fetchFriendFeed = async () => {
    const { data: fs } = await supabase
      .from('friendships')
      .select('requester_id, addressee_id')
      .or(`requester_id.eq.${profile.id},addressee_id.eq.${profile.id}`)
      .eq('status', 'accepted')

    const ids = (fs || []).map(f => f.requester_id === profile.id ? f.addressee_id : f.requester_id)
    if (!ids.length) { setFeed([]); return }

    let query = supabase
      .from('meals')
      .select('*, profiles(username, streak, total_points)')
      .in('user_id', ids)
      .not('photo_url', 'is', null)
      .order('created_at', { ascending: false })
      .limit(30)

    if (subTab === 'judge') query = query.is('judge_result', null)
    else query = query.not('judge_result', 'is', null)

    const { data } = await query
    setFeed(data || [])
  }

  const fetchFriendRequests = async () => {
    const { data } = await supabase
      .from('friendships')
      .select('*, profiles!friendships_requester_id_fkey(username)')
      .eq('addressee_id', profile.id)
      .eq('status', 'pending')
    setFriendRequests(data || [])
  }

  const fetchFriends = async () => {
    const { data } = await supabase
      .from('friendships')
      .select('requester_id, addressee_id, profiles!friendships_requester_id_fkey(username), profiles!friendships_addressee_id_fkey(username)')
      .or(`requester_id.eq.${profile.id},addressee_id.eq.${profile.id}`)
      .eq('status', 'accepted')
    setMyFriends(data || [])
  }

  const searchUsers = async () => {
    if (!searchQuery.trim()) return
    setSearching(true)
    const { data } = await supabase
      .from('profiles')
      .select('id, username')
      .ilike('username', `%${searchQuery}%`)
      .neq('id', profile.id)
      .limit(10)
    setSearchResults(data || [])
    setSearching(false)
  }

  const sendRequest = async (userId) => {
    const { error } = await supabase.from('friendships').insert({ requester_id: profile.id, addressee_id: userId })
    if (error) return toast.error('Already sent or already friends')
    toast.success('Friend request sent!')
    setSearchResults(r => r.filter(u => u.id !== userId))
  }

  const respondRequest = async (id, status) => {
    await supabase.from('friendships').update({ status }).eq('id', id)
    setFriendRequests(r => r.filter(req => req.id !== id))
    if (status === 'accepted') { toast.success('Friend added! 💪'); fetchFriends() }
    else toast('Request declined')
  }

  // ---- JUDGING ----
  const judge = async (meal, result) => {
    if (judging[meal.id]) return
    setJudging(j => ({ ...j, [meal.id]: true }))
    try {
      await supabase.from('meals').update({
        judge_result: result,
        judged_by: profile.id,
        judged_at: new Date().toISOString(),
      }).eq('id', meal.id)

      if (result === 'rejected') {
        await supabase.from('profiles')
          .update({ penalty_balance: (meal.profiles?.penalty_balance || 0) + PENALTY })
          .eq('id', meal.user_id)
        toast.success(`Rejected! ${meal.profiles?.username} owes ₹${PENALTY}. You got +${JUDGE_PTS} pts!`)
      } else {
        toast.success(`Approved! +${JUDGE_PTS} pts for judging!`)
      }

      await supabase.from('profiles')
        .update({ total_points: (profile.total_points || 0) + JUDGE_PTS })
        .eq('id', profile.id)
      refreshProfile()
      setFeed(f => f.filter(m => m.id !== meal.id))
    } catch (err) {
      toast.error('Failed: ' + err.message)
    }
    setJudging(j => ({ ...j, [meal.id]: false }))
  }

  // ---- COMMUNITIES ----
  const fetchMyComms = async () => {
    const { data } = await supabase
      .from('community_members')
      .select('community_id, communities(id, name, description, invite_code)')
      .eq('user_id', profile.id)
    setMyComms((data || []).map(d => d.communities).filter(Boolean))
  }

  const fetchPublicComms = async () => {
    const { data } = await supabase
      .from('communities')
      .select('*')
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .limit(20)
    setCommunities(data || [])
  }

  const fetchCommFeed = async (commId) => {
    const { data } = await supabase
      .from('meals')
      .select('*, profiles(username)')
      .eq('community_id', commId)
      .not('photo_url', 'is', null)
      .order('created_at', { ascending: false })
      .limit(20)
    setCommFeed(data || [])
  }

  const createCommunity = async (e) => {
    e.preventDefault()
    if (!commForm.name.trim()) return toast.error('Name required')
    const { data, error } = await supabase.from('communities').insert({
      name: commForm.name.trim(),
      description: commForm.description,
      is_public: commForm.is_public,
      created_by: profile.id,
    }).select().single()
    if (error) return toast.error(error.message)
    await supabase.from('community_members').insert({ community_id: data.id, user_id: profile.id, role: 'admin' })
    toast.success('Community created!')
    setCommForm({ name: '', description: '', is_public: true })
    setShowCreateComm(false)
    fetchMyComms(); fetchPublicComms()
  }

  const joinCommunity = async (commId) => {
    const { error } = await supabase.from('community_members').insert({ community_id: commId, user_id: profile.id })
    if (error) return toast.error('Already a member')
    toast.success('Joined!')
    fetchMyComms()
  }

  const joinByCode = async () => {
    if (!joinCode.trim()) return
    const { data } = await supabase.from('communities').select('*').eq('invite_code', joinCode.trim()).single()
    if (!data) return toast.error('Invalid invite code')
    await joinCommunity(data.id)
    setJoinCode('')
  }

  const openComm = async (comm) => {
    setSelectedComm(comm)
    fetchCommFeed(comm.id)
  }

  const getInitials = (name) => (name || 'U').slice(0, 2).toUpperCase()

  return (
    <div className="page fade-in">
      <h2 style={{ marginBottom: 20 }}>FEED</h2>

      <div className="tabs">
        <button className={`tab ${tab === 'friends' ? 'active' : ''}`} onClick={() => { setTab('friends'); setSelectedComm(null) }}>Friends</button>
        <button className={`tab ${tab === 'community' ? 'active' : ''}`} onClick={() => { setTab('community'); setSelectedComm(null) }}>Community</button>
      </div>

      {/* ---- FRIENDS TAB ---- */}
      {tab === 'friends' && (
        <>
          {/* Friend Requests */}
          {friendRequests.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h3 style={{ marginBottom: 12 }}>FRIEND REQUESTS</h3>
              {friendRequests.map(req => (
                <div key={req.id} className="friend-row">
                  <div className="avatar avatar-sm">{getInitials(req.profiles?.username)}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{req.profiles?.username}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-2)' }}>wants to be your pact buddy</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-success" style={{ padding: '7px 12px', fontSize: 12 }} onClick={() => respondRequest(req.id, 'accepted')}>Accept</button>
                    <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => respondRequest(req.id, 'declined')}>Decline</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add Friend */}
          <div className="card" style={{ marginBottom: 16 }}>
            <h3 style={{ marginBottom: 12 }}>ADD FRIEND</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <input placeholder="Search by username..." value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && searchUsers()} />
              <button className="btn btn-lime" style={{ flexShrink: 0 }} onClick={searchUsers} disabled={searching}>
                {searching ? '...' : 'Search'}
              </button>
            </div>
            {searchResults.map(u => (
              <div key={u.id} className="friend-row">
                <div className="avatar avatar-sm">{getInitials(u.username)}</div>
                <div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>{u.username}</div></div>
                <button className="btn btn-outline" style={{ padding: '7px 14px', fontSize: 12 }} onClick={() => sendRequest(u.id)}>Add</button>
              </div>
            ))}
          </div>

          {/* Judge / All Tabs */}
          <div className="tabs">
            <button className={`tab ${subTab === 'judge' ? 'active' : ''}`} onClick={() => setSubTab('judge')}>To Judge</button>
            <button className={`tab ${subTab === 'all' ? 'active' : ''}`} onClick={() => setSubTab('all')}>All Meals</button>
          </div>

          {subTab === 'judge' && (
            <div className="card-lime" style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16, padding: 14 }}>
              <div style={{ fontSize: 24 }}>⚖️</div>
              <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
                Approve = they stay on track. Reject = <span style={{ color: 'var(--red)', fontWeight: 700 }}>₹{PENALTY} penalty</span> for them + <span style={{ color: 'var(--lime)', fontWeight: 700 }}>+{JUDGE_PTS} pts</span> for you.
              </div>
            </div>
          )}

          {loading ? <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 40 }}><div className="spinner" /></div>
            : feed.length === 0 ? (
              <div className="empty">
                <div className="empty-icon">{subTab === 'judge' ? '🎉' : '🍽️'}</div>
                <h3>{subTab === 'judge' ? 'All caught up!' : 'No meals yet'}</h3>
                <div>{subTab === 'judge' ? 'No meals to judge right now.' : 'Add friends to see their meals.'}</div>
              </div>
            ) : feed.map(meal => <MealCard key={meal.id} meal={meal} onJudge={subTab === 'judge' ? judge : null} judging={judging} />)}
        </>
      )}

      {/* ---- COMMUNITY TAB ---- */}
      {tab === 'community' && (
        <>
          {selectedComm ? (
            <>
              <button className="btn btn-ghost" onClick={() => setSelectedComm(null)} style={{ marginBottom: 16 }}>← Back</button>
              <div style={{ marginBottom: 20 }}>
                <h3>{selectedComm.name}</h3>
                {selectedComm.description && <div style={{ color: 'var(--text-2)', fontSize: 14, marginTop: 4 }}>{selectedComm.description}</div>}
                <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="badge badge-lime">Code: {selectedComm.invite_code}</span>
                </div>
              </div>
              {commFeed.length === 0
                ? <div className="empty"><div className="empty-icon">🍽️</div><h3>No meals yet</h3><div>Be the first to post!</div></div>
                : commFeed.map(meal => <MealCard key={meal.id} meal={meal} onJudge={meal.user_id !== profile.id && !meal.judge_result ? judge : null} judging={judging} />)}
            </>
          ) : (
            <>
              {/* Join by code */}
              <div className="card" style={{ marginBottom: 16 }}>
                <h3 style={{ marginBottom: 12 }}>JOIN BY CODE</h3>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input placeholder="Enter invite code..." value={joinCode} onChange={e => setJoinCode(e.target.value)} />
                  <button className="btn btn-lime" style={{ flexShrink: 0 }} onClick={joinByCode}>Join</button>
                </div>
              </div>

              {/* My Communities */}
              {myComms.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div className="section-hd">
                    <h3>MY COMMUNITIES</h3>
                  </div>
                  {myComms.map(c => (
                    <div key={c.id} className="comm-card" onClick={() => openComm(c)} style={{ cursor: 'pointer' }}>
                      <div className="comm-icon">👥</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{c.name}</div>
                        {c.description && <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>{c.description}</div>}
                        <div style={{ marginTop: 8 }}><span className="badge badge-lime">Code: {c.invite_code}</span></div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Create Community */}
              <div className="section-hd">
                <h3>EXPLORE</h3>
                <button className="btn btn-lime" style={{ padding: '8px 14px', fontSize: 12 }} onClick={() => setShowCreateComm(v => !v)}>
                  {showCreateComm ? 'Cancel' : '+ Create'}
                </button>
              </div>

              {showCreateComm && (
                <div className="card" style={{ marginBottom: 16 }}>
                  <form onSubmit={createCommunity}>
                    <div className="form-group">
                      <label className="label">Community Name</label>
                      <input placeholder="e.g. Weight Loss Squad" value={commForm.name} onChange={e => setCommForm(f => ({ ...f, name: e.target.value }))} />
                    </div>
                    <div className="form-group">
                      <label className="label">Description</label>
                      <textarea rows={2} placeholder="What's this community about?" value={commForm.description} onChange={e => setCommForm(f => ({ ...f, description: e.target.value }))} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                      <input type="checkbox" id="pub" checked={commForm.is_public} onChange={e => setCommForm(f => ({ ...f, is_public: e.target.checked }))}
                        style={{ width: 18, height: 18, accentColor: 'var(--lime)' }} />
                      <label htmlFor="pub" style={{ fontSize: 14, color: 'var(--text-2)', cursor: 'pointer' }}>Public community</label>
                    </div>
                    <button type="submit" className="btn btn-lime btn-full">Create Community</button>
                  </form>
                </div>
              )}

              {communities.map(c => {
                const isMember = myComms.some(m => m.id === c.id)
                return (
                  <div key={c.id} className="comm-card">
                    <div className="comm-icon">🌍</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{c.name}</div>
                      {c.description && <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>{c.description}</div>}
                    </div>
                    {isMember
                      ? <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => openComm(c)}>View</button>
                      : <button className="btn btn-outline" style={{ padding: '7px 14px', fontSize: 12 }} onClick={() => joinCommunity(c.id)}>Join</button>}
                  </div>
                )
              })}
            </>
          )}
        </>
      )}
    </div>
  )
}

function MealCard({ meal, onJudge, judging }) {
  const getInitials = (name) => (name || 'U').slice(0, 2).toUpperCase()
  return (
    <div className="meal-card fade-in">
      {meal.photo_url && <img src={meal.photo_url} alt={meal.name} className="meal-card-img" />}
      <div className="meal-card-body">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div className="avatar avatar-sm">{getInitials(meal.profiles?.username)}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{meal.profiles?.username}</div>
            <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
              {formatDistanceToNow(new Date(meal.created_at), { addSuffix: true })} · {meal.meal_type}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {meal.profiles?.streak > 0 && <span className="badge badge-lime">🔥{meal.profiles.streak}</span>}
            {meal.judge_result === 'approved' && <span className="badge badge-green">✓</span>}
            {meal.judge_result === 'rejected' && <span className="badge badge-red">✗</span>}
          </div>
        </div>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>{meal.name}</div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <span style={{ color: 'var(--lime)', fontWeight: 700 }}>{meal.calories} kcal</span>
          {meal.protein > 0 && <span style={{ fontSize: 13, color: 'var(--text-2)' }}>P {meal.protein}g</span>}
          {meal.carbs > 0 && <span style={{ fontSize: 13, color: 'var(--text-2)' }}>C {meal.carbs}g</span>}
          {meal.fat > 0 && <span style={{ fontSize: 13, color: 'var(--text-2)' }}>F {meal.fat}g</span>}
        </div>
        {meal.notes && <div style={{ fontSize: 13, color: 'var(--text-2)', fontStyle: 'italic', marginTop: 6 }}>"{meal.notes}"</div>}
        {onJudge && (
          <div className="judge-row">
            <button className="judge-btn judge-approve" onClick={() => onJudge(meal, 'approved')} disabled={judging[meal.id]}>
              ✓ Approve
            </button>
            <button className="judge-btn judge-reject" onClick={() => onJudge(meal, 'rejected')} disabled={judging[meal.id]}>
              ✗ Reject ₹{50}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
