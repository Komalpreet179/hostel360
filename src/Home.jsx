import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

const ROLE_NAMES = {
  student: 'Student',
  parent: 'Parent',
  warden: 'Warden',
  guard: 'Security guard',
  admin: 'Administration',
}

export default function Home({ session }) {
  const [profile, setProfile] = useState(undefined)

  useEffect(() => {
    supabase
      .from('profiles')
      .select('full_name, role')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data))
  }, [session])

  return (
    <div className="card">
      <h1>Hostel360</h1>
      {profile === undefined && <p>Loading...</p>}
      {profile === null && (
        <p>Your account has no role yet. Please ask the warden to set it up.</p>
      )}
      {profile && (
        <>
          <p>Welcome, {profile.full_name}</p>
          <p>You are signed in as: <strong>{ROLE_NAMES[profile.role]}</strong></p>
        </>
      )}
      <button className="plain" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </div>
  )
}