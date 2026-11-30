import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

const STATUS = {
  pending: 'Waiting for the warden',
  awaiting_parent: 'Your permission is needed',
  approved: 'Approved',
  out: 'Outside the hostel',
  returned: 'Returned',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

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

const EMPTY_FORM = { departure: '', ret: '', destination: '', reason: '', urgent: false }

export default function ParentLeave() {
  const [children, setChildren] = useState(null)
  const [childId, setChildId] = useState(null)
  const [leaves, setLeaves] = useState([])
  const [notes, setNotes] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [message, setMessage] = useState({ kind: '', text: '' })
  const [busy, setBusy] = useState(false)

  const loadNotes = useCallback(async () => {
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(8)
    setNotes(data || [])
  }, [])

  const loadChildren = useCallback(async () => {
    await supabase.rpc('claim_children')
    const { data } = await supabase
      .from('students')
      .select('id, full_name, auid, room, department')
      .order('full_name')
    const list = data || []
    setChildren(list)
    if (list.length === 1) setChildId(list[0].id)
  }, [])

  const loadLeaves = useCallback(async (id) => {
    const { data } = await supabase
      .from('leaves')
      .select('*')
      .eq('student_id', id)
      .order('created_at', { ascending: false })
    setLeaves(data || [])
  }, [])

  useEffect(() => {
    loadChildren()
    loadNotes()
  }, [loadChildren, loadNotes])

  useEffect(() => {
    if (childId) loadLeaves(childId)
  }, [childId, loadLeaves])

  async function act(name, args) {
    setMessage({ kind: '', text: '' })
    const { error } = await supabase.rpc(name, args)
    if (error) setMessage({ kind: 'error', text: error.message })
    await loadLeaves(childId)
    await loadNotes()
  }

  async function requestLeave(event) {
    event.preventDefault()
    setBusy(true)
    setMessage({ kind: '', text: '' })
    const { error } = await supabase.rpc('request_parent_leave', {
      p_student: childId,
      p_departure: form.departure,
      p_return: form.ret,
      p_destination: form.destination,
      p_reason: form.reason,
      p_urgent: form.urgent,
    })
    if (error) {
      setMessage({ kind: 'error', text: error.message })
    } else {
      setMessage({ kind: 'ok', text: 'Your request was sent to the warden.' })
      setForm(EMPTY_FORM)
      await loadLeaves(childId)
    }
    setBusy(false)
  }

  async function markAllRead() {
    await supabase.from('notifications').update({ read: true }).eq('read', false)
    await loadNotes()
  }

  function change(field) {
    return (event) => setForm({ ...form, [field]: event.target.value })
  }

  function switchChild() {
    setLeaves([])
    setMessage({ kind: '', text: '' })
    setChildId(null)
  }

  const unread = notes.filter((note) => !note.read).length
  const child = children && children.find((item) => item.id === childId)
  const outside = leaves.find((leave) => leave.status === 'out')

  const notesPanel = (
    <div className="panel">
      <div className="between">
        <h2>Messages {unread > 0 && <span className="badge">{unread} new</span>}</h2>
        {unread > 0 && (
          <button type="button" className="plain" onClick={markAllRead}>Mark all read</button>
        )}
      </div>
      {notes.length === 0 && <p className="muted">No messages yet.</p>}
      {notes.map((note) => (
        <div className={note.read ? 'note' : 'note new'} key={note.id}>
          <span className="muted">{formatTime(note.created_at)}</span>
          <div>{note.message}</div>
        </div>
      ))}
    </div>
  )

  if (children === null) return <div className="panel"><p className="muted">Loading...</p></div>

  if (children.length === 0) {
    return (
      <>
        <div className="panel">
          <p>No children are linked to your account yet.</p>
          <p className="muted">
            Please check that you signed up with the same email address you gave the hostel at admission.
          </p>
        </div>
        {notesPanel}
      </>
    )
  }

  if (!child) {
    return (
      <>
        <div className="panel">
          <h2>Whose information do you want to see?</h2>
          <p className="muted">Choose your child. You can switch at any time.</p>
          <div className="choices">
            {children.map((item) => (
              <button type="button" className="choice" key={item.id} onClick={() => setChildId(item.id)}>
                <strong>{item.full_name}</strong>
                <span>Room {item.room || 'not allocated yet'} · {item.department}</span>
              </button>
            ))}
          </div>
        </div>
        {notesPanel}
      </>
    )
  }

  return (
    <>
      <div className="panel">
        <div className="between">
          <div>
            <h2>{child.full_name}</h2>
            <p className="muted">
              AUID {child.auid} · Room {child.room || 'not allocated yet'} · {child.department}
            </p>
          </div>
          {children.length > 1 && (
            <button type="button" className="plain" onClick={switchChild}>Switch child</button>
          )}
        </div>
        <span className={'pill ' + (outside ? 'pending' : 'approved')}>
          {outside ? 'Outside the hostel since ' + formatTime(outside.exit_at) : 'In the hostel'}
        </span>
      </div>

      {notesPanel}

      <div className="panel">
        <div className="between">
          <h2>Leave for {child.full_name}</h2>
          <button type="button" className="plain" onClick={() => loadLeaves(childId)}>Refresh</button>
        </div>
        {message.text && <div className={message.kind === 'error' ? 'error' : 'ok'}>{message.text}</div>}
        {leaves.length === 0 && <p className="muted">No leave yet.</p>}
        {leaves.map((leave) => {
          const mine = leave.raised_by === 'parent'
          const late = leave.status === 'returned' && leave.is_late
          return (
            <div className="leave" key={leave.id}>
              <div className="between">
                <strong>{leave.destination}</strong>
                <span className={'pill ' + leave.status}>{late ? 'Returned late' : STATUS[leave.status]}</span>
              </div>
              <p className="muted">
                {formatDate(leave.departure_date)} to {formatDate(leave.return_date)} · {leave.reason}
              </p>
              {leave.remark && <p>Remark: {leave.remark}</p>}
              {leave.status === 'awaiting_parent' && (
                <>
                  <p>
                    The warden has told you that {child.full_name} applied for this leave. Do you give permission?
                  </p>
                  <div className="row">
                    <button type="button" onClick={() => act('parent_respond', { p_leave: leave.id, p_permit: true })}>
                      Give permission
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => act('parent_respond', { p_leave: leave.id, p_permit: false })}
                    >
                      Decline
                    </button>
                  </div>
                </>
              )}
              {mine && (leave.status === 'pending' || leave.status === 'approved') && (
                <div className="row">
                  <button type="button" className="danger" onClick={() => act('parent_cancel', { p_leave: leave.id })}>
                    Cancel this request
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <form className="panel" onSubmit={requestLeave}>
        <h2>Request leave for {child.full_name}</h2>
        <p className="muted">There is no time limit for parents. The warden will approve the request.</p>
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
          Destination
          <input type="text" value={form.destination} onChange={change('destination')} required />
        </label>
        <label>
          Reason
          <input type="text" value={form.reason} onChange={change('reason')} required />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={form.urgent}
            onChange={(e) => setForm({ ...form, urgent: e.target.checked })}
          />
          This is urgent
        </label>
        <button type="submit" disabled={busy}>{busy ? 'Sending...' : 'Send request'}</button>
      </form>
    </>
  )
}