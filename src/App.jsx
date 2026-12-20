import { useState, useEffect, useCallback } from 'react'
import Login from './Login.jsx'
import Dashboard from './Dashboard.jsx'
import { onAuthExpired } from './lib.js'

const KEY = 'sige_session'
const cargar = () => {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || 'null')
    return s && s.expires_at > Date.now() ? s : null
  } catch { return null }
}

export default function App() {
  const [session, setSession] = useState(cargar)
  const [aviso, setAviso] = useState('')

  const logout = useCallback((msg = '') => {
    sessionStorage.removeItem(KEY)
    setSession(null)
    setAviso(msg)
  }, [])

  useEffect(() => { onAuthExpired(() => logout('Tu sesión expiró. Inicia sesión de nuevo.')) }, [logout])

  const handleLogin = (s) => {
    sessionStorage.setItem(KEY, JSON.stringify(s))
    setAviso('')
    setSession(s)
  }

  if (!session) {
    return (
      <>
        {aviso && <div style={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, background: 'rgba(255,200,0,0.15)', border: '1px solid #ffc800', color: '#ffc800', padding: '10px 18px', borderRadius: 8, fontSize: 13 }}>{aviso}</div>}
        <Login onLogin={handleLogin} />
      </>
    )
  }
  return <Dashboard session={session} onLogout={() => logout()} />
}
