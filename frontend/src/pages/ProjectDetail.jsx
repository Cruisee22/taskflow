import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { API, useAuth } from '../context/AuthContext'
import { Plus, Users, Settings, Trash2, Crown, User, ChevronLeft, Clock, ArrowRight } from 'lucide-react'
import TaskModal from '../components/TaskModal'
import MembersModal from '../components/MembersModal'
import { format, parseISO, isPast, isValid } from 'date-fns'

const COLUMNS = [
  { key: 'todo', label: 'To Do', color: 'var(--text3)' },
  { key: 'in_progress', label: 'In Progress', color: 'var(--blue)' },
  { key: 'review', label: 'In Review', color: 'var(--yellow)' },
  { key: 'done', label: 'Done', color: 'var(--green)' },
]

function getInitials(n = '') { return n.split(' ').map(x => x[0]).join('').toUpperCase().slice(0, 2) }

function PriorityDot({ p }) {
  return <span className={`priority-dot priority-${p}`} style={{ flexShrink: 0 }} />
}

export default function ProjectDetail() {
  const { projectId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('kanban')
  const [editTask, setEditTask] = useState(null)
  const [createCol, setCreateCol] = useState(null)
  const [showMembers, setShowMembers] = useState(false)

  const loadProject = useCallback(() => {
    return Promise.all([
      API.get(`/projects/${projectId}`),
      API.get(`/projects/${projectId}/tasks`)
    ]).then(([pr, tr]) => {
      setProject(pr.data)
      setTasks(tr.data)
    }).catch(() => navigate('/projects'))
  }, [projectId])

  useEffect(() => {
    loadProject().finally(() => setLoading(false))
  }, [loadProject])

  const isAdmin = project?.my_role === 'admin'

  const handleDelete = async () => {
    if (!confirm(`Delete project "${project.name}"? This cannot be undone.`)) return
    await API.delete(`/projects/${projectId}`)
    navigate('/projects')
  }

  const handleStatusChange = async (task, newStatus) => {
    await API.patch(`/projects/${projectId}/tasks/${task.id}`, { status: newStatus })
    setTasks(ts => ts.map(t => t.id === task.id ? { ...t, status: newStatus } : t))
  }

  const handleDeleteTask = async (taskId) => {
    if (!confirm('Delete this task?')) return
    await API.delete(`/projects/${projectId}/tasks/${taskId}`)
    setTasks(ts => ts.filter(t => t.id !== taskId))
  }

  if (loading) return <div className="loading-page"><div className="spinner" /></div>
  if (!project) return null

  const tasksByStatus = {}
  COLUMNS.forEach(c => { tasksByStatus[c.key] = tasks.filter(t => t.status === c.key) })

  return (
    <>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn-icon" onClick={() => navigate('/projects')}>
            <ChevronLeft size={16} />
          </button>
          <div>
            <div className="page-title">{project.name}</div>
            <div className="page-sub">{project.description || 'No description'} · {project.members?.length} member{project.members?.length !== 1 ? 's' : ''}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowMembers(true)}>
            <Users size={14} /> Members
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setCreateCol('todo')}>
            <Plus size={14} /> Add Task
          </button>
          {isAdmin && (
            <button className="btn btn-danger btn-sm" onClick={handleDelete}>
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="page-body" style={{ paddingTop: 0 }}>
        <div className="tabs">
          <button className={`tab ${tab === 'kanban' ? 'active' : ''}`} onClick={() => setTab('kanban')}>Kanban Board</button>
          <button className={`tab ${tab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>List View</button>
        </div>

        {tab === 'kanban' ? (
          <div className="kanban-board">
            {COLUMNS.map(col => (
              <div key={col.key} className="kanban-col">
                <div className="kanban-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: col.color }} />
                    <span className="kanban-title" style={{ color: col.color }}>{col.label}</span>
                  </div>
                  <span className="kanban-count">{tasksByStatus[col.key].length}</span>
                </div>
                <div className="kanban-body">
                  {tasksByStatus[col.key].map(task => {
                    const overdue = task.due_date && isPast(parseISO(task.due_date)) && task.status !== 'done'
                    return (
                      <div key={task.id} className="kanban-task" onClick={() => setEditTask(task)}
                        style={{ borderLeft: overdue ? '3px solid var(--red)' : undefined }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, marginBottom: 4 }}>
                          <PriorityDot p={task.priority} />
                          <div className="kanban-task-title" style={{ flex: 1 }}>{task.title}</div>
                        </div>
                        {task.description && (
                          <div className="text-xs text-muted" style={{ marginBottom: 6, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{task.description}</div>
                        )}
                        <div className="kanban-task-footer">
                          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                            {task.due_date && (
                              <span className="text-xs" style={{ color: overdue ? 'var(--red)' : 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}>
                                <Clock size={10} />
                                {format(parseISO(task.due_date), 'MMM d')}
                              </span>
                            )}
                          </div>
                          {task.assignee_name && (
                            <div className="avatar sm" title={task.assignee_name}>{getInitials(task.assignee_name)}</div>
                          )}
                        </div>
                        {col.key !== 'done' && (
                          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', gap: 6 }}>
                            {COLUMNS.filter(c => c.key !== col.key).map(c => (
                              <button key={c.key} onClick={e => { e.stopPropagation(); handleStatusChange(task, c.key) }}
                                className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: '0.65rem', color: c.color }}>
                                {c.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                  <button className="btn btn-secondary btn-sm" style={{ width: '100%', justifyContent: 'center', borderStyle: 'dashed' }}
                    onClick={() => setCreateCol(col.key)}>
                    <Plus size={13} /> Add Task
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div>
            {tasks.length === 0 ? (
              <div className="empty-state">No tasks yet. <button className="btn btn-primary btn-sm" onClick={() => setCreateCol('todo')} style={{ marginLeft: 8 }}>Add Task</button></div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Assignee</th>
                    <th>Due Date</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map(task => {
                    const overdue = task.due_date && isPast(parseISO(task.due_date)) && task.status !== 'done'
                    return (
                      <tr key={task.id} style={{ cursor: 'pointer' }} onClick={() => setEditTask(task)}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <PriorityDot p={task.priority} />
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{task.title}</div>
                              {task.description && <div className="text-xs text-muted">{task.description.slice(0, 60)}{task.description.length > 60 ? '...' : ''}</div>}
                            </div>
                          </div>
                        </td>
                        <td><span className={`badge badge-${task.status}`}>{task.status.replace('_', ' ')}</span></td>
                        <td><span style={{ fontSize: '0.8rem', textTransform: 'capitalize' }}>{task.priority}</span></td>
                        <td>
                          {task.assignee_name ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <div className="avatar sm">{getInitials(task.assignee_name)}</div>
                              <span className="text-sm">{task.assignee_name}</span>
                            </div>
                          ) : <span className="text-xs text-muted">—</span>}
                        </td>
                        <td>
                          {task.due_date
                            ? <span className="text-sm" style={{ color: overdue ? 'var(--red)' : undefined }}>{format(parseISO(task.due_date), 'MMM d, yyyy')}</span>
                            : <span className="text-xs text-muted">—</span>}
                        </td>
                        <td>
                          <button className="btn-icon" onClick={e => { e.stopPropagation(); handleDeleteTask(task.id) }}>
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {(editTask || createCol) && (
        <TaskModal
          projectId={projectId}
          task={editTask}
          defaultStatus={createCol}
          members={project.members || []}
          isAdmin={isAdmin}
          currentUser={user}
          onClose={() => { setEditTask(null); setCreateCol(null) }}
          onSaved={() => { loadProject(); setEditTask(null); setCreateCol(null) }}
          onDeleted={(id) => { setTasks(ts => ts.filter(t => t.id !== id)); setEditTask(null) }}
        />
      )}

      {showMembers && (
        <MembersModal
          project={project}
          isAdmin={isAdmin}
          onClose={() => setShowMembers(false)}
          onUpdated={loadProject}
        />
      )}
    </>
  )
}
