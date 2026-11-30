import { useCallback, useEffect, useState } from 'react'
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

export default function WardenLeave() {
  const [leaves, setLeaves] = useState(null)
  const [notes, setNotes] = useState([])
  const [remarks, setRemarks] = useState({})
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data: leaveRows } = await supabase
      .from('leaves')
      .select('*, students(full_name, auid, room)')
      .in('status', ['pending', 'awaiting_parent'])
      .order('urgent', { ascending: false })
      .order('created_at', { ascending: true })
    setLeaves(leaveRows || [])
    const { data: noteRows } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10)
    setNotes(noteRows || [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function act(name, args) {
    setError('')
    const { error } = await supabase.rpc(name, args)
    if (error) setError(error.message)
    await load()
  }

  async function markAllRead() {
    await supabase.from('notifications').update({ read: true }).eq('read', false)
    await load()
  }

  const unread = notes.filter((note) => !note.read).length

  return (
    <>
      <div className="panel">
        <div className="between">
          <h2>Notifications {unread > 0 && <span className="badge">{unread} new</span>}</h2>
          {unread > 0 && (
            <button type="button" className="plain" onClick={markAllRead}>Mark all read</button>
          )}
        </div>
        {notes.length === 0 && <p className="muted">No notifications yet.</p>}
        {notes.map((note) => (
          <div className={note.read ? 'note' : 'note new'} key={note.id}>
            <span className="muted">{formatTime(note.created_at)}</span>
            <div>{note.message}</div>
          </div>
        ))}
      </div>

      <div className="panel">
        <div className="between">
          <h2>Leave requests waiting</h2>
          <button type="button" className="plain" onClick={load}>Refresh</button>
        </div>
        {error && <div className="error">{error}</div>}
        {leaves === null && <p className="muted">Loading...</p>}
        {leaves && leaves.length === 0 && <p className="muted">Nothing is waiting.</p>}
        {leaves && leaves.map((leave) => {
          const byParent = leave.raised_by === 'parent'
          const waitingForParent = leave.status === 'awaiting_parent'
          return (
            <div className="leave" key={leave.id}>
              <div className="between">
                <strong>
                  {leave.students.full_name} · {leave.students.room}
                </strong>
                <span className={'pill ' + leave.status}>
                  {waitingForParent ? 'Waiting for parent' : 'Needs your review'}
                </span>
              </div>
              <p className="muted">
                {leave.destination} · {formatDate(leave.departure_date)} to {formatDate(leave.return_date)}
              </p>
              <p>Reason: {leave.reason}</p>
              <p className="muted">
                Raised by the {leave.raised_by}
                {leave.urgent ? ' (marked urgent)' : ''}
                {waitingForParent ? '. The parent has been asked for permission.' : ''}
              </p>
              <label>
                Remark (the student and parent will see it)
                <input
                  type="text"
                  value={remarks[leave.id] || ''}
                  onChange={(e) => setRemarks({ ...remarks, [leave.id]: e.target.value })}
                />
              </label>
              <div className="row">
                {!waitingForParent && !byParent && (
                  <button type="button" onClick={() => act('warden_inform_parent', { p_leave: leave.id })}>
                    Inform parent
                  </button>
                )}
                {!waitingForParent && byParent && (
                  <button
                    type="button"
                    onClick={() =>
                      act('warden_decide', { p_leave: leave.id, p_approve: true, p_remark: remarks[leave.id] || null })
                    }
                  >
                    Approve
                  </button>
                )}
                <button
                  type="button"
                  className="danger"
                  onClick={() =>
                    act('warden_decide', { p_leave: leave.id, p_approve: false, p_remark: remarks[leave.id] || null })
                  }
                >
                  Reject
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}