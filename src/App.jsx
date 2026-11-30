import { useEffect, useState } from 'react'

export default function App() {
  const [status, setStatus] = useState('Checking...')

  useEffect(() => {
    fetch(import.meta.env.VITE_SUPABASE_URL + '/auth/v1/health', {
      headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
    })
      .then((r) => setStatus(r.ok ? 'Connected to the database' : 'Cannot connect'))
      .catch(() => setStatus('Cannot connect'))
  }, [])

  return (
    <main style={{ padding: 24, fontFamily: 'sans-serif' }}>
      <h1>Hostel360</h1>
      <p>{status}</p>
    </main>
  )
}