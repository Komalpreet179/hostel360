import { useCallback, useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { supabase } from './supabaseClient'

function formatDate(text) {
  return new Date(text + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

function formatTime(text) {
  return new Date(text).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function Scanner({ onCode }) {
  const [problem, setProblem] = useState('')
  const handler = useRef(onCode)

  useEffect(() => {
    handler.current = onCode
  }, [onCode])

  useEffect(() => {
    const scanner = new Html5Qrcode('reader')
    let started = false
    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: 220 },
        (text) => handler.current(text),
        () => {}
      )
      .then(() => {
        started = true
      })
      .catch(() => setProblem('The camera could not start. Allow camera access, or type the pass code instead.'))
    return () => {
      if (started) scanner.stop().then(() => scanner.clear()).catch(() => {})
    }
  }, [])

  return (
    <div>
      <div id="reader" className="reader" />
      {problem && <div className="error">{problem}</div>}
    </div>
  )
}

export default function GuardGate() {
  const [code, setCode] = useState('')
  const [result, setResult] = useState(null)
  const [outside, setOutside] = useState([])
  const [camera, setCamera] = useState(false)
  const [message, setMessage] = useState({ kind: '', text: '' })
  const [busy, setBusy] = useState(false)

  const loadOutside = useCallback(async () => {
    const { data } = await supabase.rpc('guard_outside')
    setOutside(data || [])
  }, [])

  useEffect(() => {
    loadOutside()
  }, [loadOutside])

  async function lookup(raw) {
    const token = String(raw).replace('HOSTEL360:', '').trim().toUpperCase()
    if (!token) return
    setCode(token)
    setMessage({ kind: '', text: '' })
    const { data, error } = await supabase.rpc('guard_lookup_pass', { p_token: token })
    if (error) {
      setResult(null)
      setMessage({ kind: 'error', text: error.message })
    } else if (!data || data.length === 0) {
      setResult(null)
      setMessage({ kind: 'error', text: 'No such pass. Do not let the student out.' })
    } else {
      setResult(data[0])
    }
  }

  async function record(name) {
    setBusy(true)
    const { error } = await supabase.rpc(name, { p_leave: result.leave_id })
    if (error) {
      setMessage({ kind: 'error', text: error.message })
    } else {
      const what = name === 'guard_record_exit' ? 'Exit' : 'Return'
      setMessage({ kind: 'ok', text: what + ' recorded for ' + result.full_name + '.' })
      setResult(null)
      setCode('')
      await loadOutside()
    }
    setBusy(false)
  }

  function checkTyped(event) {
    event.preventDefault()
    lookup(code)
  }

  function scanned(text) {
    setCamera(false)
    lookup(text)
  }

  const tone = result ? (result.can_exit || (result.can_return && !result.is_late) ? 'ok' : 'error') : ''

  return (
    <>
      <div className="panel">
        <h2>Gate pass check</h2>
        <p className="muted">Scan the student's QR code, or type the pass code.</p>
        {message.text && <div className={message.kind === 'error' ? 'error' : 'ok'}>{message.text}</div>}
        <form onSubmit={checkTyped}>
          <label>
            Pass code
            <input type="text" value={code} onChange={(e) => setCode(e.target.value)} placeholder="HL..." />
          </label>
          <div className="row">
            <button type="submit">Check pass</button>
            <button type="button" className="plain" onClick={() => setCamera(!camera)}>
              {camera ? 'Close camera' : 'Scan with camera'}
            </button>
          </div>
        </form>
        {camera && <Scanner onCode={scanned} />}
      </div>

      {result && (
        <div className="panel">
          <h2>{result.full_name}</h2>
          <p className="muted">
            AUID {result.auid} · Room {result.room} · Leave {formatDate(result.departure_date)} to{' '}
            {formatDate(result.return_date)}
          </p>
          <div className={tone === 'ok' ? 'ok' : 'error'}>{result.message}</div>
          <div className="row">
            {result.can_exit && (
              <button type="button" disabled={busy} onClick={() => record('guard_record_exit')}>
                Record exit
              </button>
            )}
            {result.can_return && (
              <button type="button" disabled={busy} onClick={() => record('guard_record_return')}>
                Record return
              </button>
            )}
            <button type="button" className="plain" onClick={() => setResult(null)}>Clear</button>
          </div>
        </div>
      )}

      <div className="panel">
        <div className="between">
          <h2>Currently outside ({outside.length})</h2>
          <button type="button" className="plain" onClick={loadOutside}>Refresh</button>
        </div>
        {outside.length === 0 && <p className="muted">Nobody is outside.</p>}
        {outside.map((row) => (
          <div className="leave" key={row.auid}>
            <div className="between">
              <strong>{row.full_name} · {row.room}</strong>
              {row.overdue && <span className="pill rejected">Overdue</span>}
            </div>
            <p className="muted">Left {formatTime(row.exit_at)} · Due back {formatTime(row.due_back)}</p>
          </div>
        ))}
      </div>
    </>
  )
}
