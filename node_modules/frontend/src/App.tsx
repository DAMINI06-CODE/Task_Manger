import { useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { ToastContainer, toast } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import { DndContext, useDroppable, useDraggable } from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import './App.css'

type Status = 'todo' | 'in_progress' | 'done'
type View = 'todo' | 'board' | 'calendar'

type Task = {
  id: number
  title: string
  description: string
  status: Status
  dueDate?: string | null
  createdAt: string
  updatedAt: string
}

type TaskForm = { title: string; description: string; status: Status; dueDate?: string | null }

const initialForm: TaskForm = { title: '', description: '', status: 'todo' }

function App() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [form, setForm] = useState<TaskForm>(initialForm)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [view, setView] = useState<View>('todo')
  const [viewHistory, setViewHistory] = useState<View[]>([])
  const [hideDone, setHideDone] = useState(false)
  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all')
  const [sort, setSort] = useState<'created' | 'due'>('created')
  const [expanded, setExpanded] = useState<Set<number>>(new Set())

  const toastStyle = {
    base: { color: '#052e2b', borderRadius: 14, boxShadow: '0 10px 32px rgba(0,0,0,0.12)', background: '#ecfeff' },
    success: { background: 'linear-gradient(90deg,#34d399,#10b981)' },
    update: { background: 'linear-gradient(90deg,#99f6e4,#5eead4)' },
    delete: { background: 'linear-gradient(90deg,#fecaca,#fb7185)' },
    move: { background: 'linear-gradient(90deg,#f0fdf4,#bbf7d0)' },
  } as const

  const filtered = useMemo(() => {
    if (!query.trim()) return tasks
    const q = query.toLowerCase()
    return tasks.filter(t =>
      t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
    )
  }, [tasks, query])

  const listed = useMemo(() => {
    let list = filtered
    if (hideDone) list = list.filter(t => t.status !== 'done')
    if (statusFilter !== 'all') list = list.filter(t => t.status === statusFilter)
    if (sort === 'due') list = [...list].sort((a,b) => (a.dueDate? new Date(a.dueDate).getTime(): Infinity) - (b.dueDate? new Date(b.dueDate).getTime(): Infinity))
    return list
  }, [filtered, hideDone, statusFilter, sort])

  async function fetchTasks() {
    setLoading(true)
    try {
      const res = await fetch('/api/tasks')
      const data = await res.json()
      setTasks(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTasks()
  }, [])

  async function createTask() {
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    if (res.ok) {
      setForm(initialForm)
      fetchTasks()
      toast('Task created', { icon: '🎉', style: { ...toastStyle.base, ...toastStyle.success } })
    }
  }

  async function updateTask(id: number) {
    const res = await fetch(`/api/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    if (res.ok) {
      setEditingId(null)
      setForm(initialForm)
      fetchTasks()
      toast('Task updated', { icon: '🛠️', style: { ...toastStyle.base, ...toastStyle.update } })
    }
  }

  async function deleteTask(id: number) {
    const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' })
    if (res.ok) { fetchTasks(); toast('Task deleted', { icon: '🗑️', style: { ...toastStyle.base, ...toastStyle.delete } }) }
  }

  async function updateTaskStatus(id: number, status: Status) {
    const res = await fetch(`/api/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      fetchTasks()
      toast('Task moved', { icon: '↪️', style: { ...toastStyle.base, ...toastStyle.move } })
    }
  }

  function toggleExpand(id: number) {
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleDragEnd(event: DragEndEvent) {
    const taskIdStr = String(event.active.id)
    const overId = event.over?.id
    if (!overId) return
    if (!taskIdStr.startsWith('task-')) return
    const taskId = Number(taskIdStr.replace('task-', ''))
    const target = String(overId) as Status
    if (['todo','in_progress','done'].includes(target)) {
      updateTaskStatus(taskId, target)
    }
  }

  function changeView(next: View) {
    if (next !== view) {
      setViewHistory(prev => [...prev, view])
      setView(next)
    }
  }

  function handleBack() {
    setViewHistory(prev => {
      if (prev.length === 0) {
        setView('todo')
        return prev
      }
      const nextHistory = [...prev]
      const last = nextHistory.pop() as View
      setView(last)
      return nextHistory
    })
  }

  return (
    <div className="container">
      <div className="header">
        <div style={{display:'flex', alignItems:'center', gap:'.75rem'}}>
          <button className="back-btn" onClick={handleBack} disabled={viewHistory.length === 0} title="Go back" aria-label="Go back">
            <span className="arrow">‹</span>
          </button>
          <div className="title">Task Manager</div>
        </div>
        <div className="controls">
          <input
            placeholder="Search tasks..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select value={view} onChange={(e) => changeView(e.target.value as View)}>
            <option value="todo">To-do</option>
            <option value="board">Board</option>
            <option value="calendar">Calendar</option>
          </select>
          <label style={{display:'inline-flex', alignItems:'center', gap:'.35rem'}}>
            <input type="checkbox" checked={hideDone} onChange={(e)=>setHideDone(e.target.checked)} /> Hide done
          </label>
          <select value={statusFilter} onChange={(e)=>setStatusFilter(e.target.value as any)}>
            <option value="all">All</option>
            <option value="todo">Todo</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
          </select>
          <select value={sort} onChange={(e)=>setSort(e.target.value as any)}>
            <option value="created">Sort by created</option>
            <option value="due">Sort by due date</option>
          </select>
        </div>
      </div>
      <div className="card form">
        <input
          placeholder="Title"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <input
          placeholder="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <input
          type="date"
          onChange={(e) => setForm({ ...form, /* store ISO string or empty */
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            dueDate: (e.target as any).value ? new Date((e.target as any).value).toISOString() as any : (undefined as any)
          } as any)}
        />
        <select
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value as Status })}
        >
          <option value="todo">Todo</option>
          <option value="in_progress">In Progress</option>
          <option value="done">Done</option>
        </select>
        {editingId ? (
          <button className="btn btn-primary" onClick={() => updateTask(editingId)}>Update</button>
        ) : (
          <button className="btn btn-primary" onClick={createTask}>Add</button>
        )}
        {editingId && (
          <button className="btn-cancel" onClick={() => { setEditingId(null); setForm(initialForm); }}>Cancel</button>
        )}
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : view === 'todo' ? (
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Description</th>
              <th>Status</th>
              <th>Due</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {listed.map((t) => (
              <>
                <tr key={t.id} className={t.status === 'done' ? 'row-done' : ''}>
                  <td>
                    <button className="secondary" onClick={() => toggleExpand(t.id)}>{expanded.has(t.id) ? '▾' : '▸'}</button>
                    {' '} {t.title}
                  </td>
                  <td>{t.description}</td>
                  <td><span className={`status ${t.status}`}>{t.status.replace('_', ' ')}</span></td>
                  <td>
                    {t.dueDate ? <span className="status" style={{borderColor:'#f59e0b', background:'rgba(245,158,11,0.15)'}}>Due {format(new Date(t.dueDate), 'dd MMM')}</span> : '-'}
                  </td>
                  <td>
                    <div className="actions">
                      <button className="btn btn-edit" onClick={() => { setEditingId(t.id); setForm({ title: t.title, description: t.description, status: t.status, dueDate: t.dueDate ?? undefined })}}>Edit</button>
                      <button className="btn btn-danger" onClick={() => deleteTask(t.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
                {expanded.has(t.id) && (
                  <tr>
                    <td colSpan={5}>
                      <div className="card" style={{display:'flex', justifyContent:'space-between', gap:'1rem'}}>
                        <div>
                          <div><strong>Status:</strong> {t.status.replace('_',' ')}</div>
                          <div><strong>Due:</strong> {t.dueDate ? format(new Date(t.dueDate), 'EEE, dd MMM yyyy') : '—'}</div>
                        </div>
                        <div>
                          <button className="btn btn-todo btn-sm" onClick={() => updateTaskStatus(t.id, 'todo')}>📝 Todo</button>
                          <button className="btn btn-inprogress btn-sm" onClick={() => updateTaskStatus(t.id, 'in_progress')}>🔄 In Progress</button>
                          <button className="btn btn-done btn-sm" onClick={() => updateTaskStatus(t.id, 'done')}>✅ Done</button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      ) : view === 'board' ? (
        <DndContext onDragEnd={handleDragEnd}>
          <div className="board-grid card">
            {(['todo','in_progress','done'] as Status[]).map(col => (
              <Column key={col} id={col} title={col.replace('_',' ').toUpperCase()}>
                {filtered.filter(t=>t.status===col).map(t => (
                  <TaskCard key={t.id} task={t} />
                ))}
              </Column>
            ))}
          </div>
        </DndContext>
      ) : (
        <div className="card" style={{display:'grid', gap:'.5rem'}}>
          <div style={{fontWeight:700}}>Calendar (by due date)</div>
          {filtered
            .filter(t=>!!t.dueDate)
            .sort((a,b)=>new Date(a.dueDate!).getTime()-new Date(b.dueDate!).getTime())
            .map(t => (
              <div key={t.id} style={{display:'flex', justifyContent:'space-between', borderBottom:'1px solid rgba(255,255,255,0.1)', padding:'.5rem 0'}}>
                <div>
                  <div style={{fontWeight:600}}>{t.title}</div>
                  <div style={{opacity:.7, fontSize:'.9rem'}}>{t.description}</div>
                </div>
                <div>
                  <span className="status" style={{borderColor:'#f59e0b', background:'rgba(245,158,11,0.15)'}}>
                    {format(new Date(t.dueDate!), 'EEE, dd MMM')}
                  </span>
                </div>
              </div>
            ))}
        </div>
      )}
      <ToastContainer
        position="bottom-right"
        autoClose={2200}
        closeOnClick
        newestOnTop
        draggable
        toastClassName="n-toast"
        bodyClassName="n-toast__body"
        progressClassName="n-toast__progress"
      />
    </div>
  )
}

function Column({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div ref={setNodeRef} className="column">
      <div className={`column-title ${id}`}>{title}</div>
      <div className="column-body" style={{ outline: isOver ? '2px dashed rgba(255,255,255,0.3)' : 'none' }}>
        {children}
      </div>
    </div>
  )
}

function TaskCard({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: `task-${task.id}` })
  const style: React.CSSProperties = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    opacity: isDragging ? 0.6 : 1,
    cursor: 'grab',
  }
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className="card task-card" style={{ ...style }}>
      <div style={{fontWeight:600}}>{task.title}</div>
      <div style={{opacity:.8, fontSize:'.9rem'}}>{task.description || '—'}</div>
      {task.dueDate && (
        <div style={{marginTop:'.5rem'}}>
          <span className="status" style={{borderColor:'#f59e0b', background:'rgba(245,158,11,0.15)'}}>
            Due {format(new Date(task.dueDate), 'dd MMM')}
          </span>
        </div>
      )}
    </div>
  )
}

export default App
