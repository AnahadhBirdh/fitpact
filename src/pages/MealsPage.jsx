import { useState, useEffect, useRef } from 'react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { useAuth } from '../hooks/useAuth'
import { supabase, uploadPhoto } from '../lib/supabase'

const POINTS = { single: 3, all3: 10 }

export default function MealsPage() {
  const { profile, refreshProfile } = useAuth()
  const [meals, setMeals] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [preview, setPreview] = useState(null)
  const [file, setFile] = useState(null)
  const fileRef = useRef()
  const today = format(new Date(), 'yyyy-MM-dd')

  const [form, setForm] = useState({ meal_type: 'breakfast', name: '', calories: '', protein: '', carbs: '', fat: '', notes: '', is_public: true })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  useEffect(() => { if (profile) fetchMeals() }, [profile])

  const fetchMeals = async () => {
    const { data } = await supabase
      .from('meals').select('*')
      .eq('user_id', profile.id).eq('date', today)
      .order('created_at', { ascending: false })
    setMeals(data || [])
    setLoading(false)
  }

  const handleFile = (e) => {
    const f = e.target.files[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!file) return toast.error('Photo required — your friends need to see what you ate!')
    if (!form.name || !form.calories) return toast.error('Food name and calories required')
    const alreadyLogged = meals.find(m => m.meal_type === form.meal_type)
    if (alreadyLogged) return toast.error(`${form.meal_type} already logged today`)

    setSubmitting(true)
    try {
      const photo_url = await uploadPhoto(file, profile.id)
      await supabase.from('meals').insert({
        user_id: profile.id,
        date: today,
        meal_type: form.meal_type,
        name: form.name,
        calories: parseInt(form.calories) || 0,
        protein: parseFloat(form.protein) || 0,
        carbs: parseFloat(form.carbs) || 0,
        fat: parseFloat(form.fat) || 0,
        notes: form.notes,
        photo_url,
        is_public: form.is_public,
        created_at: new Date().toISOString(),
      })

      const newMeals = [...meals, { meal_type: form.meal_type }]
      const allDone = ['breakfast', 'lunch', 'dinner'].every(t => newMeals.some(m => m.meal_type === t))

      if (allDone) {
        const newStreak = (profile.streak || 0) + 1
        await supabase.from('profiles').update({
          total_points: (profile.total_points || 0) + POINTS.all3,
          streak: newStreak,
          longest_streak: Math.max(newStreak, profile.longest_streak || 0),
          last_meal_date: today,
        }).eq('id', profile.id)
        toast.success(`🔥 All meals done! Streak: ${newStreak} days. +${POINTS.all3} pts!`)
      } else {
        await supabase.from('profiles').update({
          total_points: (profile.total_points || 0) + POINTS.single,
          last_meal_date: today,
        }).eq('id', profile.id)
        toast.success(`Meal logged! +${POINTS.single} pts. Awaiting judgment.`)
      }

      refreshProfile()
      setForm({ meal_type: 'breakfast', name: '', calories: '', protein: '', carbs: '', fat: '', notes: '', is_public: true })
      setFile(null); setPreview(null); setShowForm(false)
      fetchMeals()
    } catch (err) {
      toast.error('Failed: ' + err.message)
    }
    setSubmitting(false)
  }

  const loggedTypes = meals.map(m => m.meal_type)
  const totalCal = meals.reduce((s, m) => s + (m.calories || 0), 0)
  const goalCal = profile?.goal_calories || 2000

  if (loading) return (
    <div className="page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}><div className="spinner" /></div>
  )

  return (
    <div className="page fade-in">
      <div className="section-hd" style={{ marginBottom: 20 }}>
        <h2>MY MEALS</h2>
        {!showForm && <button className="btn btn-lime" onClick={() => setShowForm(true)}>+ Log Meal</button>}
      </div>

      {/* Calorie Progress */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <span className="label">Today's Calories</span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ fontFamily: 'Bebas Neue', fontSize: '2rem', color: totalCal > goalCal ? 'var(--red)' : 'var(--lime)' }}>{totalCal}</span>
              <span style={{ color: 'var(--text-2)', fontSize: 14 }}>/ {goalCal} kcal</span>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span className="label">Remaining</span>
            <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.5rem', color: totalCal > goalCal ? 'var(--red)' : 'var(--text)' }}>
              {Math.max(0, goalCal - totalCal)}
            </div>
          </div>
        </div>
        <div className="progress-track">
          <div className={`progress-fill ${totalCal > goalCal ? 'progress-fill-red' : ''}`}
            style={{ width: `${Math.min((totalCal / goalCal) * 100, 100)}%` }} />
        </div>
      </div>

      {/* Log Form */}
      {showForm && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
            <h3>LOG A MEAL</h3>
            <button onClick={() => { setShowForm(false); setPreview(null); setFile(null) }}
              style={{ background: 'none', border: 'none', color: 'var(--text-2)', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>✕</button>
          </div>

          <form onSubmit={handleSubmit}>
            {/* Meal Type */}
            <div className="form-group">
              <label className="label">Meal Type</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {['breakfast', 'lunch', 'dinner', 'snack'].map(t => {
                  const done = loggedTypes.includes(t)
                  const icons = { breakfast: '🌅', lunch: '☀️', dinner: '🌙', snack: '🍎' }
                  return (
                    <button key={t} type="button" onClick={() => !done && set('meal_type', t)}
                      style={{
                        flex: 1, padding: '10px 4px', borderRadius: 8,
                        border: `2px solid ${form.meal_type === t ? 'var(--lime)' : 'var(--border-2)'}`,
                        background: form.meal_type === t ? 'var(--lime-dim)' : 'transparent',
                        color: form.meal_type === t ? 'var(--lime)' : done ? 'var(--text-3)' : 'var(--text-2)',
                        fontWeight: 700, fontSize: 11, textTransform: 'capitalize', cursor: done ? 'not-allowed' : 'pointer',
                        opacity: done ? 0.4 : 1,
                      }}>
                      <div>{icons[t]}</div>
                      <div style={{ marginTop: 2 }}>{t}</div>
                      {done && <div>✓</div>}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Photo Upload */}
            <div className="form-group">
              <label className="label">Food Photo (Required)</label>
              <div className="photo-zone" onClick={() => fileRef.current.click()}>
                {preview
                  ? <img src={preview} alt="preview" style={{ width: '100%', maxHeight: 180, objectFit: 'cover', borderRadius: 8 }} />
                  : <>
                    <div style={{ fontSize: 36, marginBottom: 8 }}>📸</div>
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>Tap to upload photo</div>
                    <div style={{ fontSize: 12, color: 'var(--text-2)' }}>Your friends will judge this</div>
                  </>}
              </div>
              <input type="file" ref={fileRef} accept="image/*" onChange={handleFile} style={{ display: 'none' }} capture="environment" />
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="label">Food Name</label>
                <input placeholder="e.g. Grilled Chicken" value={form.name} onChange={e => set('name', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="label">Calories</label>
                <div className="input-unit">
                  <input type="number" placeholder="450" value={form.calories} onChange={e => set('calories', e.target.value)} />
                  <span className="unit">kcal</span>
                </div>
              </div>
            </div>

            <div className="grid-3">
              <div className="form-group">
                <label className="label">Protein</label>
                <div className="input-unit">
                  <input type="number" placeholder="0" value={form.protein} onChange={e => set('protein', e.target.value)} />
                  <span className="unit">g</span>
                </div>
              </div>
              <div className="form-group">
                <label className="label">Carbs</label>
                <div className="input-unit">
                  <input type="number" placeholder="0" value={form.carbs} onChange={e => set('carbs', e.target.value)} />
                  <span className="unit">g</span>
                </div>
              </div>
              <div className="form-group">
                <label className="label">Fat</label>
                <div className="input-unit">
                  <input type="number" placeholder="0" value={form.fat} onChange={e => set('fat', e.target.value)} />
                  <span className="unit">g</span>
                </div>
              </div>
            </div>

            <div className="form-group">
              <label className="label">Notes (optional)</label>
              <textarea rows={2} placeholder="Any context for the judges..." value={form.notes} onChange={e => set('notes', e.target.value)} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <input type="checkbox" id="pub" checked={form.is_public} onChange={e => set('is_public', e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--lime)' }} />
              <label htmlFor="pub" style={{ fontSize: 14, color: 'var(--text-2)', cursor: 'pointer' }}>Share to community feed</label>
            </div>

            <button type="submit" className="btn btn-lime btn-full" disabled={submitting}>
              {submitting ? 'Uploading...' : 'Submit for Judgment ⚖️'}
            </button>
          </form>
        </div>
      )}

      {/* Meal List */}
      {meals.length === 0 && !showForm ? (
        <div className="empty">
          <div className="empty-icon">🍽️</div>
          <h3>Nothing logged yet</h3>
          <div>Log all 3 meals to keep your streak alive!</div>
          <button className="btn btn-lime" style={{ marginTop: 20 }} onClick={() => setShowForm(true)}>Log First Meal</button>
        </div>
      ) : (
        meals.map(meal => (
          <div key={meal.id} className="meal-card fade-in">
            {meal.photo_url && <img src={meal.photo_url} alt={meal.name} className="meal-card-img" />}
            <div className="meal-card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
                    {{ breakfast: '🌅 Breakfast', lunch: '☀️ Lunch', dinner: '🌙 Dinner', snack: '🍎 Snack' }[meal.meal_type]}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 17 }}>{meal.name}</div>
                  <div style={{ display: 'flex', gap: 14, marginTop: 8, flexWrap: 'wrap' }}>
                    <span style={{ color: 'var(--lime)', fontWeight: 700, fontSize: 15 }}>{meal.calories} kcal</span>
                    {meal.protein > 0 && <span style={{ fontSize: 13, color: 'var(--text-2)' }}>P {meal.protein}g</span>}
                    {meal.carbs > 0 && <span style={{ fontSize: 13, color: 'var(--text-2)' }}>C {meal.carbs}g</span>}
                    {meal.fat > 0 && <span style={{ fontSize: 13, color: 'var(--text-2)' }}>F {meal.fat}g</span>}
                  </div>
                  {meal.notes && <div style={{ fontSize: 13, color: 'var(--text-2)', fontStyle: 'italic', marginTop: 6 }}>"{meal.notes}"</div>}
                </div>
                <div style={{ flexShrink: 0 }}>
                  {meal.judge_result === 'approved' && <span className="badge badge-green">✓ Approved</span>}
                  {meal.judge_result === 'rejected' && <span className="badge badge-red">✗ Rejected</span>}
                  {!meal.judge_result && <span className="badge badge-gray">Awaiting</span>}
                </div>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  )
}
