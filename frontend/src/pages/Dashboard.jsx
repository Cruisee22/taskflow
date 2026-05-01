import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { API, useAuth } from '../context/AuthContext'
import { FolderKanban, CheckSquare, AlertTriangle, Clock, TrendingUp } from 'lucide-react'
import { format, parseISO, isValid } from 'date-fns'

function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{status.replace('_', ' ')}</span>
}

function PriorityDot({ priority }) {
  return <span className={`priority-dot priority-${priority}`} title={priority} />
}

function fmtDate(d) {
  if (!d) return null
  try { return format(parseISO(d), 'MMM d') } catch { return d }
}

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    API.get('/dashboard').then(r => setData(r.data)).catch(console.error).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="loading-page"><div className="spinner" /></div>

  const statusMap = {}
  data?.statusCounts?.forEach(s => statusMap[s.status] = Number(s.count))
  const total = Object.values(statusMap).reduce((a, b) => a + b, 0)
  const done = statusMap.done || 0
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {user?.name?.split(' ')[0]} 👋</div>
          <div className="page-sub">Here's what's happening with your projects today.</div>
        </div>
      </div>

      <div className="page-body">
        {/* Stats */}
        <div className="grid-4 mb-6">
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'var(--accent-bg)' }}>
              <FolderKanban size={18} color="var(--accent2)" />
            </div>
            <div className="stat-value">{data?.projectCount || 0}</div>
            <div className="stat-label">Projects</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'var(--blue-bg)' }}>
              <CheckSquare size={18} color="var(--blue)" />
            </div>
            <div className="stat-value">{total}</div>
            <div className="stat-label">Total Tasks</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'var(--green-bg)' }}>
              <TrendingUp size={18} color="var(--green)" />
            </div>
            <div className="stat-value">{pct}%</div>
            <div className="stat-label">Completed</div>
            <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, marginTop: 4 }}>
              <div style={{ height: '100%', width: `${pct}%`, background: 'var(--green)', borderRadius: 2, transition: 'width 0.5s' }} />
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'var(--red-bg)' }}>
              <AlertTriangle size={18} color="var(--red)" />
            </div>
            <div className="stat-value">{data?.overdue?.length || 0}</div>
            <div className="stat-label">Overdue</div>
          </div>
        </div>

        <div className="grid-2" style={{ gap: 20 }}>
          {/* My Tasks */}
          <div>
            <div className="section-title">My Tasks ({data?.myTasks?.length || 0})</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data?.myTasks?.length === 0 && (
                <div className="card" style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text3)' }}>
                  No tasks yet. Join a project to get started!
                </div>
              )}
              {data?.myTasks?.slice(0, 8).map(task => (
                <div key={task.id} className="task-card" style={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/projects/${task.project_id}`)}>
                  <PriorityDot priority={task.priority} />
                  <div className="task-content">
                    <div className="task-title">{task.title}</div>
                    <div className="task-meta">
                      <StatusBadge status={task.status} />
                      <span className="text-xs text-muted">{task.project_name}</span>
                      {task.due_date && (
                        <span className="text-xs" style={{ color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}>
                          <Clock size={10} />{fmtDate(task.due_date)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Overdue */}
            {data?.overdue?.length > 0 && (
              <div>
                <div className="section-title" style={{ color: 'var(--red)' }}>
                  ⚠ Overdue ({data.overdue.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {data.overdue.map(task => (
                    <div key={task.id} className="task-card overdue" style={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/projects/${task.project_id}`)}>
                      <div className="task-content">
                        <div className="task-title">{task.title}</div>
                        <div className="task-meta">
                          <span className="text-xs text-red">{fmtDate(task.due_date)}</span>
                          <span className="text-xs text-muted">{task.project_name}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Task Status Breakdown */}
            <div>
              <div className="section-title">Status Breakdown</div>
              <div className="card" style={{ padding: '16px' }}>
                {[
                  { key: 'todo', label: 'To Do', color: 'var(--text3)' },
                  { key: 'in_progress', label: 'In Progress', color: 'var(--blue)' },
                  { key: 'review', label: 'In Review', color: 'var(--yellow)' },
                  { key: 'done', label: 'Done', color: 'var(--green)' },
                ].map(s => (
                  <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                    <span className="text-sm" style={{ flex: 1 }}>{s.label}</span>
                    <span className="font-mono text-xs" style={{ color: s.color }}>{statusMap[s.key] || 0}</span>
                    <div style={{ width: 80, height: 4, background: 'var(--border)', borderRadius: 2 }}>
                      <div style={{ height: '100%', width: total > 0 ? `${((statusMap[s.key] || 0) / total) * 100}%` : '0%', background: s.color, borderRadius: 2 }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Activity */}
            <div>
              <div className="section-title">Recent Activity</div>
              <div className="card" style={{ padding: 0 }}>
                {data?.recentActivity?.length === 0 && (
                  <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text3)', fontSize: '0.82rem' }}>No recent activity</div>
                )}
                {data?.recentActivity?.map((a, i) => (
                  <div key={i} style={{ padding: '10px 16px', borderBottom: i < data.recentActivity.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', gap: 10, alignItems: 'center' }}>
                    <StatusBadge status={a.status} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="text-sm truncate">{a.title}</div>
                      <div className="text-xs text-muted">{a.project_name}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
