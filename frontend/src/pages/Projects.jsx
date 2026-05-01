import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { API } from '../context/AuthContext'
import { Plus, FolderKanban, Users, CheckSquare, Crown, User } from 'lucide-react'
import CreateProjectModal from '../components/CreateProjectModal'
import { format, parseISO } from 'date-fns'

export default function Projects() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const navigate = useNavigate()

  const load = () => {
    API.get('/projects').then(r => setProjects(r.data)).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  if (loading) return <div className="loading-page"><div className="spinner" /></div>

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Projects</div>
          <div className="page-sub">{projects.length} project{projects.length !== 1 ? 's' : ''} you're a part of</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={16} /> New Project
        </button>
      </div>

      <div className="page-body">
        {projects.length === 0 ? (
          <div className="empty-state">
            <FolderKanban className="empty-icon" style={{ display: 'block', margin: '0 auto 12px' }} size={48} />
            <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text2)', marginBottom: 6 }}>No projects yet</div>
            <p style={{ fontSize: '0.82rem', marginBottom: 16 }}>Create your first project to get started.</p>
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
              <Plus size={14} /> Create Project
            </button>
          </div>
        ) : (
          <div className="grid-3">
            {projects.map(p => (
              <div key={p.id} className="card card-hover" onClick={() => navigate(`/projects/${p.id}`)}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--accent-bg)', border: '1px solid var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <FolderKanban size={18} color="var(--accent2)" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 3 }} className="truncate">{p.name}</div>
                    <span className={`badge badge-${p.my_role}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      {p.my_role === 'admin' ? <Crown size={10} /> : <User size={10} />}
                      {p.my_role}
                    </span>
                  </div>
                </div>

                {p.description && (
                  <p className="text-sm text-muted" style={{ marginBottom: 14, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {p.description}
                  </p>
                )}

                <div className="divider" />

                <div style={{ display: 'flex', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--text2)' }}>
                    <Users size={13} /> {p.member_count} member{p.member_count !== 1 ? 's' : ''}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--text2)' }}>
                    <CheckSquare size={13} /> {p.task_count} task{p.task_count !== 1 ? 's' : ''}
                  </div>
                </div>

                <div style={{ marginTop: 10, fontSize: '0.7rem', color: 'var(--text3)' }}>
                  Created {format(parseISO(p.created_at), 'MMM d, yyyy')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCreate && (
        <CreateProjectModal
          onClose={() => setShowCreate(false)}
          onCreated={(p) => { load(); setShowCreate(false); navigate(`/projects/${p.id}`) }}
        />
      )}
    </>
  )
}
