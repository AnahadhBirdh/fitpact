import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const Ctx = createContext({})

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchProfile(session.user.id)
      else setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchProfile(session.user.id)
      else { setProfile(null); setLoading(false) }
    })
    return () => subscription.unsubscribe()
  }, [])

  const fetchProfile = async (id) => {
    const { data } = await supabase.from('profiles').select('*').eq('id', id).single()
    setProfile(data)
    setLoading(false)
  }

  const signUp = async (email, password, username, goalCalories, targetWeight) => {
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) throw error
    if (data.user) {
      const { error: pErr } = await supabase.from('profiles').insert({
        id: data.user.id,
        email,
        username: username.trim(),
        goal_calories: Number(goalCalories) || 2000,
        target_weight: targetWeight ? Number(targetWeight) : null,
        streak: 0,
        longest_streak: 0,
        total_points: 0,
        penalty_balance: 0,
      })
      if (pErr) throw pErr
    }
    return data
  }

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    return data
  }

  const signOut = () => supabase.auth.signOut()

  const refreshProfile = () => { if (user) fetchProfile(user.id) }

  const updateProfile = async (updates) => {
    await supabase.from('profiles').update(updates).eq('id', user.id)
    refreshProfile()
  }

  return (
    <Ctx.Provider value={{ user, profile, loading, signUp, signIn, signOut, refreshProfile, updateProfile }}>
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)
