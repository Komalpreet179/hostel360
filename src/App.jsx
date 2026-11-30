import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Login from './Login'
import Home from './Home'

export default function App() {
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return <div className="card"><p>Loading...</p></div>
  return session ? <Home session={session} /> : <Login />
}