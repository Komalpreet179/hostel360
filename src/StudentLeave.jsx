import { useCallback, useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from './supabaseClient'

const STATUS = {
  pending: { label: 'Waiting for the warden', note: 'The warden will review your request.' },
  awaiting_parent: { label: 'Waiting for your parent', note: 'Your parent has been asked for permission.' },
  approved: { label: 'Approved', note: 'Show the pass below to the guard at the gate.' },
  out: { label: 'You are outside the hostel', note: 'Return by 6:00 PM on your return date.' },
  returned: { label: 'Returned', note: '' },
  rejected: { label: 'Rejected', note: '' },
  cancelled: { label: 'Cancelled', note: '' },
}

function formatDate(text) {
  return new Date(text + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export default function StudentLeave() {
  const [leaves, setLeaves] = useState(null)
  const [form, setForm] = useState({ departure: '', ret: '', destination: '', reason: '' })
  const [message, setMessage] = useState({ kind: '', text: '' })
  const [busy, setBusy] = useState(false)

  const loadLeaves = useCallback(async () => {
    const { data } = await supabase
      .from('leaves')
      .select('*')
      .order('created_at', { ascending: false })
    setLeaves(data || [])
  }, [])

  useEffect(() => {
    loadLeaves()
  }, [loadLeaves])

  function change(field) {
    return (event) => setForm({ ...form, [field]: event.target.value })
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setMessage({ kind: '', text: '' })
    const { error } = await supabase.rpc('apply_student_leave', {
      p_departure: form.departure,
      p_return: form.ret,
      p_destination: form.destination,
      p_reason: form.reason,
    })
    if (error) {
      setMessage({ kind: 'error', text: error.message })
    } else {
      setMessage({ kind: 'ok', text: 'Your application was sent to the warden.' })
      setForm({ departure: '', ret: '', destination: '', reason: '' })
      loadLeaves()
    }
    setBusy(false)
  }

  return (
    <>
      <form className="panel" onSubmit={submit}>
        <h2>Apply for leave</h2>
        <p className="muted">
          Applications are accepted from 6:00 AM to 12:00 PM, at least two days before you leave.
        </p>
        {message.text && <div className={message.kind === 'error' ? 'error' : 'ok'}>{message.text}</div>}
        <div className="row">
          <label>
            Leaving on
            <input type="date" value={form.departure} onChange={change('departure')} required />
          </label>
          <label>
            Returning on
            <input type="date" value={form.ret} onChange={change('ret')} required />
          </label>
        </div>
        <label>
          Where are you going?
          <input type="text" value={form.destination} onChange={change('destination')} required />
        </label>
        <label>
          Reason
          <input type="text" value={form.reason} onChange={change('reason')} required />
        </label>
        <button type="submit" disabled={busy}>{busy ? 'Sending...' : 'Send application'}</button>
      </form>

      <div className="panel">
        <div className="between">
          <h2>My leaves</h2>
          <button type="button" className="plain" onClick={loadLeaves}>Refresh</button>
        </div>
        {leaves === null && <p className="muted">Loading...</p>}
        {leaves && leaves.length === 0 && <p className="muted">You have no leave yet.</p>}
        {leaves && leaves.map((leave) => {
          const info = STATUS[leave.status]
          const late = leave.status === 'returned' && leave.is_late
          return (
            <div className="leave" key={leave.id}>
              <div className="between">
                <strong>{leave.destination}</strong>
                <span className={'pill ' + leave.status}>{late ? 'Returned late' : info.label}</span>
              </div>
              <p className="muted">
                {formatDate(leave.departure_date)} to {formatDate(leave.return_date)} · {leave.reason}
              </p>
              {leave.remark && <p>Remark: {leave.remark}</p>}
              {info.note && <p className="muted">{info.note}</p>}
              {leave.pass_token && (leave.status === 'approved' || leave.status === 'out') && (
                <div className="pass">
                  <QRCodeSVG value={'HOSTEL360:' + leave.pass_token} size={120} />
                  <div>
                    <p className="muted">Pass code</p>
                    <p className="code">{leave.pass_token}</p>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
