import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { API } from '../context/AuthContext'
import { Clock, ArrowRight } from 'lucide-react'
import { format, parseISO, isPast } from 'date-fns'

const STATUSES = ['all', 'todo', 'in_progress', 'review', 'done']
const PRIORITIES = ['all', 'urgent', 'high', 'medium', 'low']

export default function TasksPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const navigate = useNavigate()

  useEffect(() => {
    API.get('/dashboard').then(r => setData(r.data)).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="loading-page"><div className="spinner" /></div>

  let tasks = data?.myTasks || []
  if (statusFilter !== 'all') tasks = tasks.filter(t => t.status === statusFilter)
  if (priorityFilter !== 'all') tasks = tasks.filter(t => t.priority === priorityFilter)

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">My Tasks</div>
          <div className="page-sub">{tasks.length} task{tasks.length !== 1 ? 's' : ''} assigned to or created by you</div>
        </div>
      </div>

      <div className="page-body">
        <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
          <div>
            <label className="form-label">Status</label>
            <select className="select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ width: 160 }}>
              {STATUSES.map(s => <option key={s} value={s}>{s === 'all' ? 'All Statuses' : s.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Priority</label>
            <select className="select" value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} style={{ width: 160 }}>
              {PRIORITIES.map(p => <option key={p} value={p}>{p === 'all' ? 'All Priorities' : p}</option>)}
            </select>
          </div>
        </div>

        {tasks.length === 0 ? (
          <div className="empty-state">
            <div style={{ fontSize: '2rem', marginBottom: 12 }}>✅</div>
            <div style={{ fontWeight: 600, color: 'var(--text2)', marginBottom: 6 }}>
              {statusFilter === 'all' && priorityFilter === 'all' ? 'No tasks yet' : 'No tasks match filters'}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {tasks.map(task => {
              const overdue = task.due_date && isPast(parseISO(task.due_date)) && task.status !== 'done'
              return (
                <div key={task.id} className="task-card" style={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/projects/${task.project_id}`)}>
                  <span className={`priority-dot priority-${task.priority}`} style={{ marginTop: 4, flexShrink: 0 }} />
                  <div className="task-content">
                    <div className="task-title">{task.title}</div>
                    {task.description && <div className="task-desc">{task.description}</div>}
                    <div className="task-meta">
                      <span className={`badge badge-${task.status}`}>{task.status.replace('_', ' ')}</span>
                      <span className="tag">{task.project_name}</span>
                      <span className="tag" style={{ textTransform: 'capitalize' }}>{task.priority}</span>
                      {task.due_date && (
                        <span className="text-xs" style={{ color: overdue ? 'var(--red)' : 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}>
                          <Clock size={10} />{format(parseISO(task.due_date), 'MMM d, yyyy')}
                          {overdue && ' (overdue)'}
                        </span>
                      )}
                    </div>
                  </div>
                  <ArrowRight size={14} color="var(--text3)" style={{ flexShrink: 0, marginTop: 2 }} />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
