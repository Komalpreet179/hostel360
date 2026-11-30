import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import StudentLeave from './StudentLeave'
import WardenLeave from './WardenLeave'
import ParentLeave from './ParentLeave'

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
    <div className="page">
      <div className="panel between">
        <div>
          <h1>Hostel360</h1>
          {profile === undefined && <p className="muted">Loading...</p>}
          {profile === null && (
            <p className="muted">Your account has no role yet. Please ask the warden to set it up.</p>
          )}
          {profile && (
            <p className="muted">
              {profile.full_name} · {ROLE_NAMES[profile.role]}
            </p>
          )}
        </div>
        <button className="plain" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>

      {profile && profile.role === 'student' && <StudentLeave />}
      {profile && (profile.role === 'warden' || profile.role === 'admin') && <WardenLeave />}
      {profile && profile.role === 'parent' && <ParentLeave />}
      {profile && profile.role === 'guard' && (
        <div className="panel">
          <p>The security guard screen is coming in a later step.</p>
        </div>
      )}
    </div>
  )
}