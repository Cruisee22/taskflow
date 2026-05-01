# TaskFlow — Team Task Manager

A full-stack web application for team collaboration with project management, task tracking, and role-based access control.

## Live Demo
Deploy on Railway → see deployment section below.

---

## Features

### Authentication
- Signup / Login with JWT authentication
- Passwords hashed with bcrypt
- Token stored in localStorage, sent via Authorization header

### Projects
- Create and manage projects
- Each project has a description, owner, and team members
- Admin can delete projects

### Team Management (Role-Based Access Control)
| Feature | Admin | Member |
|---|---|---|
| Create tasks | ✅ | ✅ |
| Assign tasks | ✅ | ✅ (own) |
| Edit any task | ✅ | ❌ |
| Change member roles | ✅ | ❌ |
| Invite members | ✅ | ❌ |
| Remove members | ✅ | ❌ |
| Delete project | ✅ | ❌ |
| Update task status | ✅ | ✅ (assigned) |

### Tasks
- Create tasks with title, description, priority, status, assignee, and due date
- Statuses: `To Do` → `In Progress` → `In Review` → `Done`
- Priorities: Low, Medium, High, Urgent
- Visual overdue indicators

### Kanban Board
- Drag-friendly column view by status
- Quick status change buttons on each task card
- Click any task to edit

### Dashboard
- Task statistics and completion percentage
- Overdue task alerts
- Status breakdown chart
- Recent activity feed

---

## Tech Stack

**Backend**
- Node.js + Express.js (REST API)
- sql.js (SQLite in-memory + file persistence)
- bcryptjs (password hashing)
- jsonwebtoken (JWT auth)
- uuid (unique IDs)

**Frontend**
- React 18 + React Router v6
- Axios (HTTP client)
- Lucide React (icons)
- date-fns (date formatting)
- Vite (build tool)

---

## API Endpoints

### Auth
```
POST /api/auth/signup     { name, email, password }
POST /api/auth/login      { email, password }
GET  /api/auth/me         (requires token)
```

### Projects
```
GET    /api/projects
POST   /api/projects      { name, description }
GET    /api/projects/:id
DELETE /api/projects/:id  (admin only)
```

### Members
```
POST   /api/projects/:id/members          { email, role }  (admin)
PATCH  /api/projects/:id/members/:userId  { role }         (admin)
DELETE /api/projects/:id/members/:userId                   (admin)
```

### Tasks
```
GET    /api/projects/:id/tasks
POST   /api/projects/:id/tasks    { title, description, assignee_id, priority, status, due_date }
PATCH  /api/projects/:id/tasks/:taskId
DELETE /api/projects/:id/tasks/:taskId
```

### Dashboard
```
GET /api/dashboard   — returns myTasks, overdue, statusCounts, recentActivity
```

---

## Local Development

### Prerequisites
- Node.js v18+
- npm

### Setup

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/taskflow.git
cd taskflow

# Install backend dependencies
cd backend && npm install && cd ..

# Install frontend dependencies  
cd frontend && npm install && cd ..

# Start backend (port 3001)
cd backend && node server.js

# In another terminal, start frontend dev server (port 5173)
cd frontend && npm run dev
```

Open http://localhost:5173

---

## Deployment on Railway

### Step 1 — Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit: TaskFlow app"
git remote add origin https://github.com/YOUR_USERNAME/taskflow.git
git push -u origin main
```

### Step 2 — Deploy on Railway
1. Go to [railway.app](https://railway.app) and sign in with GitHub
2. Click **"New Project"** → **"Deploy from GitHub repo"**
3. Select your `taskflow` repository
4. Railway auto-detects the `nixpacks.toml` config
5. Add environment variable: `JWT_SECRET` = any long random string
6. Railway builds and deploys automatically

### Step 3 — Verify
- Visit your Railway domain (e.g. `taskflow-production.up.railway.app`)
- Sign up, create a project, invite teammates, add tasks!

### Environment Variables (Railway Settings)
| Variable | Description | Required |
|---|---|---|
| `JWT_SECRET` | Secret for JWT signing | Yes |
| `PORT` | Auto-set by Railway | No |
| `NODE_ENV` | Set to `production` | Auto |

---

## Project Structure

```
taskflow/
├── backend/
│   ├── server.js          # Express app + all API routes
│   ├── package.json
│   └── taskflow.db        # SQLite database (auto-created)
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   ├── main.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── AuthPage.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Projects.jsx
│   │   │   ├── ProjectDetail.jsx
│   │   │   └── TasksPage.jsx
│   │   └── components/
│   │       ├── Layout.jsx
│   │       ├── CreateProjectModal.jsx
│   │       ├── TaskModal.jsx
│   │       └── MembersModal.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── nixpacks.toml          # Railway build config
├── railway.json
├── Procfile
└── package.json
```

---

## Database Schema

```sql
users (id, name, email, password, created_at)
projects (id, name, description, owner_id, created_at)
project_members (id, project_id, user_id, role, joined_at)
tasks (id, title, description, project_id, assignee_id, created_by, 
       status, priority, due_date, created_at, updated_at)
```

---

## Author
Built for Full-Stack Developer Assessment  
Contact: [your email]
