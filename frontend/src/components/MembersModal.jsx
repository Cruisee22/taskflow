import { useState } from 'react'
import { API } from '../context/AuthContext'
import { X, UserPlus, Crown, User, Trash2, ChevronDown } from 'lucide-react'

function getInitials(n = '') { return n.split(' ').map(x => x[0]).join('').toUpperCase().slice(0, 2) }

export default function MembersModal({ project, isAdmin, onClose, onUpdated }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('member')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const handleInvite = async e => {
    e.preventDefault()
    if (!email.trim()) return setError('Email required')
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      await API.post(`/projects/${project.id}/members`, { email: email.trim(), role })
      setSuccess(`${email} added as ${role}!`)
      setEmail('')
      onUpdated()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add member')
    } finally {
      setLoading(false)
    }
  }

  const handleRoleChange = async (userId, newRole) => {
    try {
      await API.patch(`/projects/${project.id}/members/${userId}`, { role: newRole })
      onUpdated()
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update role')
    }
  }

  const handleRemove = async (userId, name) => {
    if (!confirm(`Remove ${name} from this project?`)) return
    try {
      await API.delete(`/projects/${project.id}/members/${userId}`)
      onUpdated()
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to remove member')
    }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <div className="modal-title">Team Members — {project.name}</div>
          <button className="btn-icon" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">
          {isAdmin && (
            <div style={{ marginBottom: 20 }}>
              <div className="section-title">Invite Member</div>
              {error && <div className="alert alert-error">{error}</div>}
              {success && <div className="alert alert-success">{success}</div>}
              <form onSubmit={handleInvite} style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                  <input className="input" type="email" placeholder="teammate@example.com" value={email} onChange={e => setEmail(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <select className="select" value={role} onChange={e => setRole(e.target.value)} style={{ width: 130 }}>
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading} style={{ flexShrink: 0 }}>
                  {loading ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <><UserPlus size={14} /> Add</>}
                </button>
              </form>
              <div className="divider" />
            </div>
          )}

          <div className="section-title">Members ({project.members?.length || 0})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {project.members?.map(m => (
              <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', background: 'var(--bg3)', borderRadius: 8, border: '1px solid var(--border)' }}>
                <div className="avatar">{getInitials(m.name)}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{m.name}</div>
                  <div className="text-xs text-muted">{m.email}</div>
                </div>
                {isAdmin ? (
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <select className="select" value={m.role} onChange={e => handleRoleChange(m.id, e.target.value)}
                      style={{ width: 120, padding: '4px 28px 4px 8px', fontSize: '0.78rem' }}>
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button className="btn-icon" onClick={() => handleRemove(m.id, m.name)} title="Remove">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ) : (
                  <span className={`badge badge-${m.role}`}>
                    {m.role === 'admin' ? <Crown size={10} /> : <User size={10} />}
                    {m.role}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
