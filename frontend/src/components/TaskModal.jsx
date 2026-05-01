import { useState, useEffect } from 'react'
import { API } from '../context/AuthContext'
import { X, Trash2 } from 'lucide-react'

export default function TaskModal({ projectId, task, defaultStatus, members, isAdmin, currentUser, onClose, onSaved, onDeleted }) {
  const isEdit = !!task
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    assignee_id: task?.assignee_id || '',
    priority: task?.priority || 'medium',
    status: task?.status || defaultStatus || 'todo',
    due_date: task?.due_date ? task.due_date.split('T')[0] : '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const canEdit = isAdmin || !isEdit || task.created_by === currentUser?.id || task.assignee_id === currentUser?.id

  const submit = async e => {
    e.preventDefault()
    if (!form.title.trim()) return setError('Title is required')
    setLoading(true)
    try {
      const payload = {
        ...form,
        assignee_id: form.assignee_id || null,
        due_date: form.due_date || null,
      }
      if (isEdit) {
        await API.patch(`/projects/${projectId}/tasks/${task.id}`, payload)
      } else {
        await API.post(`/projects/${projectId}/tasks`, payload)
      }
      onSaved()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save task')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('Delete this task?')) return
    await API.delete(`/projects/${projectId}/tasks/${task.id}`)
    onDeleted(task.id)
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <div className="modal-title">{isEdit ? 'Edit Task' : 'New Task'}</div>
          <div style={{ display: 'flex', gap: 6 }}>
            {isEdit && (isAdmin || task.created_by === currentUser?.id) && (
              <button className="btn btn-danger btn-sm" onClick={handleDelete}><Trash2 size={13} /></button>
            )}
            <button className="btn-icon" onClick={onClose}><X size={16} /></button>
          </div>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label className="form-label">Title *</label>
              <input className="input" placeholder="What needs to be done?" value={form.title} onChange={set('title')} autoFocus disabled={!canEdit} />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="input" placeholder="Add more details..." value={form.description} onChange={set('description')} rows={3} disabled={!canEdit} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="select" value={form.status} onChange={set('status')}>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="review">In Review</option>
                  <option value="done">Done</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Priority</label>
                <select className="select" value={form.priority} onChange={set('priority')} disabled={!canEdit}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Assignee</label>
                <select className="select" value={form.assignee_id} onChange={set('assignee_id')} disabled={!isAdmin && !(!isEdit)}>
                  <option value="">Unassigned</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Due Date</label>
                <input className="input" type="date" value={form.due_date} onChange={set('due_date')} disabled={!canEdit} />
              </div>
            </div>
            {isEdit && (
              <div style={{ fontSize: '0.72rem', color: 'var(--text3)', marginTop: 4 }}>
                Created by {task.created_by_name || 'Unknown'}
                {task.assignee_name && ` · Assigned to ${task.assignee_name}`}
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <span className="spinner" style={{ width: 14, height: 14 }} /> : (isEdit ? 'Save Changes' : 'Create Task')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
