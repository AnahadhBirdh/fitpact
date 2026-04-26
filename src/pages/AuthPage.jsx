import { useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '../hooks/useAuth'

export default function AuthPage() {
  const { signIn, signUp } = useAuth()
  const [tab, setTab] = useState('login')
  const [loading, setLoading] = useState(false)

  const [login, setLogin] = useState({ email: '', password: '' })
  const [reg, setReg] = useState({ username: '', email: '', password: '', calories: '2000', targetWeight: '' })

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await signIn(login.email, login.password)
    } catch (err) {
      toast.error(err.message)
    }
    setLoading(false)
  }

  const handleSignUp = async (e) => {
    e.preventDefault()
    if (!reg.username.trim()) return toast.error('Username required')
    if (reg.password.length < 6) return toast.error('Password must be 6+ characters')
    setLoading(true)
    try {
      await signUp(reg.email, reg.password, reg.username, reg.calories, reg.targetWeight)
      toast.success('Account created! Check your email to verify.')
    } catch (err) {
      toast.error(err.message)
    }
    setLoading(false)
  }

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div className="auth-logo">FITPACT</div>
        <div className="auth-tagline">Eat right. Get judged. Win together.</div>
      </div>

      <div className="auth-form-wrap">
        <div className="auth-tabs tabs">
          <button className={`tab ${tab === 'login' ? 'active' : ''}`} onClick={() => setTab('login')}>Log In</button>
          <button className={`tab ${tab === 'signup' ? 'active' : ''}`} onClick={() => setTab('signup')}>Sign Up</button>
        </div>

        {tab === 'login' ? (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="label">Email</label>
              <input type="email" placeholder="you@email.com" value={login.email} onChange={e => setLogin(f => ({ ...f, email: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="label">Password</label>
              <input type="password" placeholder="••••••••" value={login.password} onChange={e => setLogin(f => ({ ...f, password: e.target.value }))} required />
            </div>
            <button type="submit" className="btn btn-lime btn-full" style={{ marginTop: 8 }} disabled={loading}>
              {loading ? 'Logging in...' : 'Let\'s Go'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignUp}>
            <div className="form-group">
              <label className="label">Username</label>
              <input type="text" placeholder="e.g. ironman99" value={reg.username} onChange={e => setReg(f => ({ ...f, username: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="label">Email</label>
              <input type="email" placeholder="you@email.com" value={reg.email} onChange={e => setReg(f => ({ ...f, email: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="label">Password</label>
              <input type="password" placeholder="Min. 6 characters" value={reg.password} onChange={e => setReg(f => ({ ...f, password: e.target.value }))} required />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="label">Daily Calorie Goal</label>
                <div className="input-unit">
                  <input type="number" placeholder="2000" value={reg.calories} onChange={e => setReg(f => ({ ...f, calories: e.target.value }))} />
                  <span className="unit">kcal</span>
                </div>
              </div>
              <div className="form-group">
                <label className="label">Target Weight</label>
                <div className="input-unit">
                  <input type="number" placeholder="70" step="0.1" value={reg.targetWeight} onChange={e => setReg(f => ({ ...f, targetWeight: e.target.value }))} />
                  <span className="unit">kg</span>
                </div>
              </div>
            </div>
            <button type="submit" className="btn btn-lime btn-full" style={{ marginTop: 8 }} disabled={loading}>
              {loading ? 'Creating account...' : 'Join the Pact'}
            </button>
          </form>
        )}

        <div style={{ marginTop: 32, padding: '20px', background: 'var(--surface)', borderRadius: 'var(--r)', textAlign: 'center' }}>
          <div style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.6 }}>
            Log your meals. Your friends judge them.<br />
            Get rejected → pay the penalty. Stay on track → earn points.<br />
            <span style={{ color: 'var(--lime)', fontWeight: 700 }}>No excuses. Just results.</span>
          </div>
        </div>
      </div>
    </div>
  )
}
