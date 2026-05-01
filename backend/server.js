const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'taskflow-secret-key-2024';
const DB_PATH = path.join(__dirname, 'taskflow.db');

app.use(cors());
app.use(express.json());

// Serve frontend in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../frontend/dist')));
}

// ─── Database Setup ────────────────────────────────────────────────────────────
let db;
let SQL;

async function initDB() {
  SQL = await initSqlJs();

  // Load existing DB if present
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    owner_id TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY(owner_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS project_members (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    joined_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY(project_id) REFERENCES projects(id),
    FOREIGN KEY(user_id) REFERENCES users(id),
    UNIQUE(project_id, user_id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    project_id TEXT NOT NULL,
    assignee_id TEXT,
    created_by TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'todo',
    priority TEXT NOT NULL DEFAULT 'medium',
    due_date TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY(project_id) REFERENCES projects(id),
    FOREIGN KEY(assignee_id) REFERENCES users(id),
    FOREIGN KEY(created_by) REFERENCES users(id)
  )`);

  saveDB();
  console.log('Database initialized');
}

function saveDB() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function dbRun(sql, params = []) {
  db.run(sql, params);
  saveDB();
}

function dbGet(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return row;
  }
  stmt.free();
  return null;
}

function dbAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

// ─── Middleware ────────────────────────────────────────────────────────────────
function authenticate(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

function requireProjectAdmin(req, res, next) {
  const { projectId } = req.params;
  const member = dbGet(
    'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, req.user.id]
  );
  if (!member || member.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// ─── Auth Routes ───────────────────────────────────────────────────────────────
app.post('/api/auth/signup', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: 'All fields required' });
  if (password.length < 6)
    return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const existing = dbGet('SELECT id FROM users WHERE email = ?', [email]);
  if (existing) return res.status(409).json({ error: 'Email already in use' });

  const id = uuidv4();
  const hashed = await bcrypt.hash(password, 10);
  dbRun('INSERT INTO users (id, name, email, password) VALUES (?, ?, ?, ?)', [id, name, email, hashed]);

  const token = jwt.sign({ id, name, email }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, user: { id, name, email } });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password required' });

  const user = dbGet('SELECT * FROM users WHERE email = ?', [email]);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
});

app.get('/api/auth/me', authenticate, (req, res) => {
  const user = dbGet('SELECT id, name, email FROM users WHERE id = ?', [req.user.id]);
  res.json(user);
});

// ─── Project Routes ────────────────────────────────────────────────────────────
app.get('/api/projects', authenticate, (req, res) => {
  const projects = dbAll(`
    SELECT p.*, u.name as owner_name,
      (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = p.id) as member_count,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
      pm.role as my_role
    FROM projects p
    JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    JOIN users u ON u.id = p.owner_id
    ORDER BY p.created_at DESC
  `, [req.user.id]);
  res.json(projects);
});

app.post('/api/projects', authenticate, (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name required' });

  const id = uuidv4();
  dbRun('INSERT INTO projects (id, name, description, owner_id) VALUES (?, ?, ?, ?)',
    [id, name, description || '', req.user.id]);
  dbRun('INSERT INTO project_members (id, project_id, user_id, role) VALUES (?, ?, ?, ?)',
    [uuidv4(), id, req.user.id, 'admin']);

  const project = dbGet('SELECT * FROM projects WHERE id = ?', [id]);
  res.status(201).json({ ...project, my_role: 'admin', member_count: 1, task_count: 0 });
});

app.get('/api/projects/:projectId', authenticate, (req, res) => {
  const { projectId } = req.params;
  const member = dbGet('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, req.user.id]);
  if (!member) return res.status(403).json({ error: 'Not a member' });

  const project = dbGet(`
    SELECT p.*, u.name as owner_name, pm.role as my_role
    FROM projects p
    JOIN users u ON u.id = p.owner_id
    JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    WHERE p.id = ?
  `, [req.user.id, projectId]);

  const members = dbAll(`
    SELECT u.id, u.name, u.email, pm.role, pm.joined_at
    FROM project_members pm
    JOIN users u ON u.id = pm.user_id
    WHERE pm.project_id = ?
  `, [projectId]);

  res.json({ ...project, members });
});

app.delete('/api/projects/:projectId', authenticate, requireProjectAdmin, (req, res) => {
  const { projectId } = req.params;
  dbRun('DELETE FROM tasks WHERE project_id = ?', [projectId]);
  dbRun('DELETE FROM project_members WHERE project_id = ?', [projectId]);
  dbRun('DELETE FROM projects WHERE id = ?', [projectId]);
  res.json({ message: 'Project deleted' });
});

// ─── Member Routes ─────────────────────────────────────────────────────────────
app.post('/api/projects/:projectId/members', authenticate, requireProjectAdmin, (req, res) => {
  const { projectId } = req.params;
  const { email, role = 'member' } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required' });

  const user = dbGet('SELECT id, name, email FROM users WHERE email = ?', [email]);
  if (!user) return res.status(404).json({ error: 'User not found. Ask them to sign up first.' });

  const existing = dbGet('SELECT id FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, user.id]);
  if (existing) return res.status(409).json({ error: 'User already a member' });

  dbRun('INSERT INTO project_members (id, project_id, user_id, role) VALUES (?, ?, ?, ?)',
    [uuidv4(), projectId, user.id, role]);
  res.status(201).json({ ...user, role });
});

app.patch('/api/projects/:projectId/members/:userId', authenticate, requireProjectAdmin, (req, res) => {
  const { projectId, userId } = req.params;
  const { role } = req.body;
  if (!['admin', 'member'].includes(role)) return res.status(400).json({ error: 'Invalid role' });

  dbRun('UPDATE project_members SET role = ? WHERE project_id = ? AND user_id = ?',
    [role, projectId, userId]);
  res.json({ message: 'Role updated' });
});

app.delete('/api/projects/:projectId/members/:userId', authenticate, requireProjectAdmin, (req, res) => {
  const { projectId, userId } = req.params;
  // Can't remove yourself if you're the only admin
  const admins = dbAll('SELECT user_id FROM project_members WHERE project_id = ? AND role = ?',
    [projectId, 'admin']);
  if (admins.length === 1 && admins[0].user_id === userId) {
    return res.status(400).json({ error: 'Cannot remove the only admin' });
  }
  dbRun('DELETE FROM tasks WHERE project_id = ? AND assignee_id = ?', [projectId, userId]);
  dbRun('DELETE FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, userId]);
  res.json({ message: 'Member removed' });
});

// ─── Task Routes ───────────────────────────────────────────────────────────────
app.get('/api/projects/:projectId/tasks', authenticate, (req, res) => {
  const { projectId } = req.params;
  const member = dbGet('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, req.user.id]);
  if (!member) return res.status(403).json({ error: 'Not a member' });

  const tasks = dbAll(`
    SELECT t.*, 
      u1.name as assignee_name, u1.email as assignee_email,
      u2.name as created_by_name
    FROM tasks t
    LEFT JOIN users u1 ON u1.id = t.assignee_id
    LEFT JOIN users u2 ON u2.id = t.created_by
    WHERE t.project_id = ?
    ORDER BY t.created_at DESC
  `, [projectId]);
  res.json(tasks);
});

app.post('/api/projects/:projectId/tasks', authenticate, (req, res) => {
  const { projectId } = req.params;
  const member = dbGet('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, req.user.id]);
  if (!member) return res.status(403).json({ error: 'Not a member' });

  const { title, description, assignee_id, priority = 'medium', due_date, status = 'todo' } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });
  if (!['todo', 'in_progress', 'review', 'done'].includes(status))
    return res.status(400).json({ error: 'Invalid status' });
  if (!['low', 'medium', 'high', 'urgent'].includes(priority))
    return res.status(400).json({ error: 'Invalid priority' });

  if (assignee_id) {
    const isProjectMember = dbGet('SELECT id FROM project_members WHERE project_id = ? AND user_id = ?',
      [projectId, assignee_id]);
    if (!isProjectMember) return res.status(400).json({ error: 'Assignee is not a project member' });
  }

  const id = uuidv4();
  dbRun(`INSERT INTO tasks (id, title, description, project_id, assignee_id, created_by, status, priority, due_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, title, description || '', projectId, assignee_id || null, req.user.id, status, priority, due_date || null]);

  const task = dbGet(`
    SELECT t.*, u1.name as assignee_name, u2.name as created_by_name
    FROM tasks t
    LEFT JOIN users u1 ON u1.id = t.assignee_id
    LEFT JOIN users u2 ON u2.id = t.created_by
    WHERE t.id = ?
  `, [id]);
  res.status(201).json(task);
});

app.patch('/api/projects/:projectId/tasks/:taskId', authenticate, (req, res) => {
  const { projectId, taskId } = req.params;
  const member = dbGet('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, req.user.id]);
  if (!member) return res.status(403).json({ error: 'Not a member' });

  const task = dbGet('SELECT * FROM tasks WHERE id = ? AND project_id = ?', [taskId, projectId]);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  // Members can only update status of their own tasks; admins can update everything
  const { title, description, assignee_id, priority, due_date, status } = req.body;

  if (member.role === 'member' && (title || description || assignee_id || priority || due_date)) {
    if (task.created_by !== req.user.id && task.assignee_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only update your own tasks' });
    }
  }

  const updates = {};
  if (title !== undefined) updates.title = title;
  if (description !== undefined) updates.description = description;
  if (assignee_id !== undefined) updates.assignee_id = assignee_id || null;
  if (priority !== undefined) updates.priority = priority;
  if (due_date !== undefined) updates.due_date = due_date || null;
  if (status !== undefined) updates.status = status;
  updates.updated_at = new Date().toISOString();

  const fields = Object.keys(updates).map(k => `${k} = ?`).join(', ');
  const values = [...Object.values(updates), taskId];
  dbRun(`UPDATE tasks SET ${fields} WHERE id = ?`, values);

  const updated = dbGet(`
    SELECT t.*, u1.name as assignee_name, u1.email as assignee_email, u2.name as created_by_name
    FROM tasks t
    LEFT JOIN users u1 ON u1.id = t.assignee_id
    LEFT JOIN users u2 ON u2.id = t.created_by
    WHERE t.id = ?
  `, [taskId]);
  res.json(updated);
});

app.delete('/api/projects/:projectId/tasks/:taskId', authenticate, (req, res) => {
  const { projectId, taskId } = req.params;
  const member = dbGet('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, req.user.id]);
  if (!member) return res.status(403).json({ error: 'Not a member' });

  const task = dbGet('SELECT * FROM tasks WHERE id = ? AND project_id = ?', [taskId, projectId]);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  if (member.role !== 'admin' && task.created_by !== req.user.id) {
    return res.status(403).json({ error: 'Only admins or task creators can delete tasks' });
  }

  dbRun('DELETE FROM tasks WHERE id = ?', [taskId]);
  res.json({ message: 'Task deleted' });
});

// ─── Dashboard Route ───────────────────────────────────────────────────────────
app.get('/api/dashboard', authenticate, (req, res) => {
  const userId = req.user.id;
  const today = new Date().toISOString().split('T')[0];

  const myTasks = dbAll(`
    SELECT t.*, p.name as project_name, u.name as assignee_name
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    LEFT JOIN users u ON u.id = t.assignee_id
    WHERE t.assignee_id = ? OR t.created_by = ?
    ORDER BY t.due_date ASC, t.created_at DESC
    LIMIT 20
  `, [userId, userId]);

  const overdue = dbAll(`
    SELECT t.*, p.name as project_name
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    WHERE (t.assignee_id = ? OR t.created_by = ?)
      AND t.due_date < ? AND t.status != 'done'
    ORDER BY t.due_date ASC
  `, [userId, userId, today]);

  const statusCounts = dbAll(`
    SELECT t.status, COUNT(*) as count
    FROM tasks t
    JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
    GROUP BY t.status
  `, [userId]);

  const projectCount = dbGet(`
    SELECT COUNT(*) as count FROM project_members WHERE user_id = ?
  `, [userId]);

  const recentActivity = dbAll(`
    SELECT t.title, t.status, t.updated_at, p.name as project_name
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
    ORDER BY t.updated_at DESC LIMIT 8
  `, [userId]);

  res.json({
    myTasks,
    overdue,
    statusCounts,
    projectCount: projectCount?.count || 0,
    recentActivity
  });
});

// ─── Users search (for member invite) ─────────────────────────────────────────
app.get('/api/users/search', authenticate, (req, res) => {
  const { q } = req.query;
  if (!q || q.length < 2) return res.json([]);
  const users = dbAll(
    'SELECT id, name, email FROM users WHERE (email LIKE ? OR name LIKE ?) AND id != ? LIMIT 5',
    [`%${q}%`, `%${q}%`, req.user.id]
  );
  res.json(users);
});

// Frontend fallback
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
  });
}

// ─── Start ─────────────────────────────────────────────────────────────────────
initDB().then(() => {
  app.listen(PORT, () => console.log(`TaskFlow server running on port ${PORT}`));
});
